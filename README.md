# SkillFlow AI

> CS619 Final Year Project — adaptive, multilingual learning-path generator that closes individual skill gaps using AI-curated free resources.

**Group:** F25PROJECTAFE2F (BC220413800)
**Supervisor:** Dr. Arif Husen

---

## What's in this repo

```
SkillFlowAI_Prototype/
├── frontend/           ← React 19 + Vite + TypeScript + Tailwind v4 + i18next   (Phase 1)
├── backend/            ← Flask + MongoDB + bcrypt + JWT                         (Phase 2)
├── docker-compose.yml  ← full stack: mongo + flask + vite                       (Phase 2)
└── README.md           ← this file
```

The frontend works in two modes:
- **Standalone** (`cd frontend && npm run dev`) — serves content from JSON files in `frontend/public/data/`. No backend required.
- **Full stack** (`docker compose up`) — connects to the Flask API. Content comes from MongoDB; auth uses bcrypt + JWT.

The frontend probes `/api/health` at boot and switches automatically — same code, same URLs, no flags to flip.

## Phase plan

| Phase | Focus | Status |
| ----- | ----- | ------ |
| 1     | Foundation: data layer, i18n (EN+UR), RTL, auth shim, expanded ontology | ✅ shipped |
| 2     | Flask backend + MongoDB, bcrypt + JWT, gap-analysis API, Docker Compose | ✅ shipped |
| 3     | Career-counselor chatbot, provider adapters (YouTube/Coursera/DigiSkills/FCC), admin endpoints | ✅ shipped |
| 4     | Job market trends ("Market Pulse"), 5-question quiz engine + remedial, admin UI, gamification | ✅ shipped |
| 5     | Code-splitting, Framer Motion polish, skeletons, a11y pass, PDF export, demo script | ✅ shipped |

## Quick start — full stack with Docker

Requirements: Docker Desktop (or Docker Engine + Compose).

```bash
docker compose up --build         # builds api image, pulls mongo + node
docker compose run --rm api python seed.py --force   # one-shot content seed
```

Then open:
- Frontend: http://localhost:5173
- API health: http://localhost:5000/api/health
- MongoDB: `mongodb://localhost:27017/skillflow`

## Quick start — frontend only (no backend)

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173
```

The app works fully in this mode — content from JSON, auth from `localStorage` with SHA-256-hashed passwords.

## Quick start — backend without Docker

Requirements: Python 3.11+ and a running MongoDB on `localhost:27017`.

```bash
cd backend
python -m pip install -r requirements.txt
cp .env.example .env                                  # then set JWT_SECRET_KEY
python seed.py --force                                # load content into Mongo
python -m flask --app app run --debug --port 5000
```

If you don't have MongoDB but want to demo the API anyway, use the in-memory smoke runner:

```bash
cd backend
python smoke_serve.py     # mongomock, auto-seeded, runs on :5000
```

## Phase 5 — what's built (submission polish)

- **PDF export** ([frontend/src/lib/pdfExport.ts](frontend/src/lib/pdfExport.ts)) — one-click "Export PDF roadmap" button on the Dashboard generates a multi-page jsPDF with header, career summary, stat boxes, module list with quiz scores, and clickable resource links. Works offline (no server round-trip), keeps the file small (~30-60 KB) by drawing primitives instead of capturing the DOM.
- **Code-splitting**: `MarketPulse` and `AdminPanel` are now `React.lazy(...)` imports — recharts (~480 KB raw) only ships when the user visits Market Pulse. Initial load stays around the original 350 KB gzipped instead of 770 KB.
- **Framer Motion** page transitions in `App.tsx` (fade + slight slide on every route change) and scroll-reveal on the HeroPage feature cards. Respects `prefers-reduced-motion`.
- **Skeleton loaders** ([frontend/src/components/Skeletons.tsx](frontend/src/components/Skeletons.tsx)) — shimmer placeholders for lazy routes; `role="status"` + `aria-busy` so screen readers announce loading.
- **Accessibility pass:** skip-to-main-content link, `<main id="main-content">` landmark, `aria-current="page"` on active nav items, `aria-modal` + `aria-labelledby` on the chat panel, Escape closes the chat, focus rings via `:focus-visible` for every interactive element, alt text for icon-only buttons, `prefers-reduced-motion` honoured.
- **Supervisor demo script** ([DEMO.md](DEMO.md)) — 10-minute walkthrough mapping every step to an SRS requirement, with recovery tips and talking points.

## Phase 4 — what's built

**Job Market Pulse** ([backend/market/routes.py](backend/market/routes.py) + [frontend/src/components/MarketPulse.tsx](frontend/src/components/MarketPulse.tsx)):
- New `/market` page with charts powered by Recharts: top 5-year growing careers, top 12-month trending skills, declining-skills line chart, region toggle (Global / Pakistan)
- Sortable career outlook table with demand bar, growth %, openings count, and inline 5-year salary sparkline
- Click "Plan path" on any row → jumps straight into Skill Analysis with that career pre-selected
- 28 careers + 75 skills tracked with realistic demand index (0-100), 5-year growth %, openings (Global + Pakistan), 5-year salary trend, remote-friendly score, outlook label (`hot` / `rising` / `stable` / `cooling`)
- Top growing identified by smoke test: `prompt-engineer +75%`, `genai-engineer +65%`, `ml-engineer +40%`. Top trending skill: `prompt-engineering +110% YoY`.

**5-question quiz engine (FR-09 + FR-10)**:
- Every skill in [quizzes.json](frontend/public/data/quizzes.json) now has **5 questions**
- New sequential quiz UI in the Dashboard: progress dots, running score across 5 questions, pass threshold ≥ 60% (3/5), 100% triggers a perfect-score bonus
- Failure path: status → `remedial`, learner sees the FR-10 remedial banner with retry CTA

**Gamification** ([backend/gamification/](backend/gamification/) + [frontend/src/lib/gamification.ts](frontend/src/lib/gamification.ts)):
- XP table: module_started 25, module_completed 100, quiz_passed 50, quiz_perfect 75, resource_clicked 5, career_chosen 20, daily_login 10
- Levels via `floor(sqrt(xp / 100)) + 1` so leveling slows naturally
- Streaks computed off `last_activity_date` (consecutive UTC-day check)
- 10 badges: First Steps, Pathfinder, Marathoner, Perfect Score, Week Warrior, Habit Hero, Polyglot, Career Explorer, Halfway There, Completionist
- Persists to MongoDB (in `users.gamification`) when logged in; falls back to a localStorage shim with the same scoring when the backend is offline
- Live panel at the top of the Dashboard with level circle, XP-to-next-level bar, streak counter, and badge tray

**Admin Panel UI** ([frontend/src/components/AdminPanel.tsx](frontend/src/components/AdminPanel.tsx)):
- Wraps the Phase 3 admin endpoints in a clean page: live system stats, provider-refresh form (multi-select adapters with credential indicator), and a resource search → blacklist tool
- Login-gated; gracefully says "backend offline" when API is down (because admin actions fundamentally require it)

**New endpoints summary:**

| Method | Path                                      | Notes                                                   |
| ------ | ----------------------------------------- | ------------------------------------------------------- |
| GET    | `/api/market/overview`                    | Top growing careers + top/declining skills              |
| GET    | `/api/market/careers?region=global\|pakistan` | Career trends with regional openings                |
| GET    | `/api/market/careers/<id>`                | Single-career detail (5y salary trend, etc.)            |
| GET    | `/api/market/skills`                      | Skills sorted by demand index                           |
| GET    | `/api/gamification/me` (auth)             | Current user's XP, level, streak, badges                |
| POST   | `/api/gamification/event` (auth)          | Record an event (module_completed, quiz_perfect, …)     |

**Tests:** 35/35 backend pytest tests pass — 5 new for market endpoints, 7 for gamification (engine + endpoints).

## Phase 3 — what's built

**Career-counselor chatbot** ([backend/chatbot/](backend/chatbot/) + [frontend/src/components/ChatWidget.tsx](frontend/src/components/ChatWidget.tsx)):
- Floating chat button on every page; expands into a conversational counselor that asks 5 questions (interests / goal / work-style / experience / time commitment) and returns the **top 3 careers ranked by affinity score**
- **Stateless protocol**: client sends full answer history, server replies with the next question or recommendations. Easy to swap the rule-based engine for an LLM later.
- **Same engine on both sides**: Python implementation in `backend/chatbot/counselor.py`, TypeScript mirror in `frontend/src/lib/counselor.ts`. Frontend tries the API first, falls back to the local engine if the backend is offline.
- Full multilingual UX (EN + UR) with RTL layout
- Conversation persists in localStorage so users can close and reopen
- Recommendations link straight into Skill Analysis or Career Explorer with the chosen career pre-selected

**Provider aggregation framework** ([backend/providers/](backend/providers/)):
- Common `ContentProvider` base class with `fetch(skill_id) -> list[ResourceDoc]`
- Four adapters shipped: **YouTube** (Data API v3 with key, mock fallback), **Coursera** (mock), **DigiSkills.pk** (curated catalog of Pakistani Urdu courses), **freeCodeCamp** (real curriculum URLs by certification)
- Stable per-resource IDs (`provider-sha1(url)[:16]`) so refreshes upsert idempotently
- Real APIs activate automatically when credentials are present in env (`YOUTUBE_API_KEY`); otherwise the mocks keep the demo working offline

**Admin endpoints** ([backend/admin/routes.py](backend/admin/routes.py)) — implements SRS FR-11 + FR-12:
- `GET /api/admin/stats` — user count, active/completed paths, modules, blacklisted resources (FR-11)
- `GET /api/admin/providers` — public list of adapters and their credential status
- `POST /api/admin/providers/refresh` — pull new resources from selected providers/skills
- `PATCH /api/admin/resources/<id>/blacklist` — flag/unflag a resource (FR-12). Default listings hide blacklisted resources; admins can opt in via `?include_blacklisted=true`
- All write endpoints require a JWT (Phase 4 adds proper RBAC)

**New endpoints summary:**

| Method | Path                                            | Notes                                       |
| ------ | ----------------------------------------------- | ------------------------------------------- |
| GET    | `/api/chat/config`                              | Counselor questions + affinity matrix       |
| POST   | `/api/chat`                                     | Stateless: send answers, get next step      |
| GET    | `/api/admin/providers`                          | Available adapters + has_credentials        |
| POST   | `/api/admin/providers/refresh` (auth)           | Pull resources from providers into Mongo    |
| PATCH  | `/api/admin/resources/<id>/blacklist` (auth)    | FR-12 blacklist                             |
| GET    | `/api/admin/stats` (auth)                       | FR-11 system statistics                     |

**Tests:** 23/23 backend pytest tests pass — 7 new ones cover the chatbot scoring engine and 5 cover provider/admin endpoints.

## Phase 2 — what's built

**Flask backend** ([backend/](backend/)):
- `POST /api/auth/register`, `POST /api/auth/login` — bcrypt password hashing (NFR-03), JWT issued via `flask-jwt-extended`
- `GET /api/auth/me`, `PATCH /api/auth/me` — JWT-protected current-user reads/updates
- `GET /api/content/{skills,careers,resources,quizzes}` — read endpoints matching the JSON shape so the frontend can swap transparently
- `GET /api/content/resources?skill_id=…&lang=ur` — language-aware sort (Urdu/Hindi-medium first)
- `POST /api/analysis/skill-gap` — pure gap-analysis (mirrors the frontend topological sort)
- `POST /api/analysis/learning-paths` — JWT-protected; persists path + modules in Mongo
- `GET /api/analysis/learning-paths/active` — fetch current user's active path with modules
- `PATCH /api/analysis/modules/<id>` — mark complete / fail; auto-unlocks the next module and recomputes progress
- `GET /api/health` — liveness probe
- 11/11 pytest tests passing — covers auth flow, JWT enforcement, content endpoints, gap-analysis correctness, prerequisite ordering, language preference, persisted-path round-trip
- `mongomock`-backed test fixtures so tests run with **no** database installed

**Database (Mongo collections, matches SRS §6.2):**

| Collection         | Purpose                          | Indexed on                   |
| ------------------ | -------------------------------- | ---------------------------- |
| `users`            | name, email, password_hash, etc. | `email` (unique)             |
| `learning_paths`   | one ACTIVE path per user         | `user_id`                    |
| `modules`          | sequence_order, status, scores   | `path_id`                    |
| `skills`           | seeded from `skills.json`        | `_id` (skill id)             |
| `careers`          | seeded from `careers.json`       | `_id` (career id)            |
| `resources`        | curated free learning resources  | `skill_id`                   |
| `quizzes`          | per-skill question bank          | `_id` (skill id)             |

**Frontend integration ([frontend/src/lib/api.ts](frontend/src/lib/api.ts)):**
- Health-probes the API on boot; switches to JSON fallback if unreachable
- JWT stored in `localStorage` and attached to authenticated requests
- Vite dev server proxies `/api → http://localhost:5000` (configured in `vite.config.ts`)

**Containers:**
- `mongo:7` (data persisted to a named volume)
- Custom `python:3.12-slim` image for Flask (gunicorn in prod, `flask run --debug` in compose)
- `node:20-alpine` runs the Vite dev server with hot reload

## Project layout

```
SkillFlowAI_Prototype/
├── docker-compose.yml
├── .gitignore
├── README.md
├── frontend/
│   ├── public/data/                  ← skills, careers, resources, quizzes, locales
│   ├── src/
│   │   ├── lib/
│   │   │   ├── api.ts                ← API base URL, health probe, JWT helpers
│   │   │   ├── auth.ts               ← register/login/me with shim fallback
│   │   │   ├── content.ts            ← loads from /api or /data, language-aware sort
│   │   │   └── quizzes.ts
│   │   ├── stores/                   ← AuthContext, ContentContext
│   │   ├── i18n/index.ts             ← react-i18next + RTL handling
│   │   └── components/               ← Navbar, HeroPage, AuthPages, CareerExplorer,
│   │                                    SkillAnalysis, Dashboard, LanguageSwitcher
│   ├── vite.config.ts                ← /api proxy to localhost:5000
│   └── package.json
└── backend/
    ├── app.py                        ← Flask factory + blueprint registration
    ├── config.py                     ← env-driven, dev/prod/test variants
    ├── extensions.py                 ← cors, jwt, mongo singletons
    ├── auth/routes.py                ← /api/auth/{register,login,me}
    ├── content/routes.py             ← /api/content/{skills,careers,resources,quizzes}
    ├── analysis/
    │   ├── engine.py                 ← pure gap-analysis function (mirrors frontend)
    │   └── routes.py                 ← /api/analysis/{skill-gap,learning-paths,modules}
    ├── chatbot/
    │   ├── counselor.py              ← stateless rule-based counselor (LLM-swappable)
    │   └── routes.py                 ← /api/chat + /api/chat/config
    ├── providers/
    │   ├── base.py                   ← ContentProvider interface + normalize() helper
    │   ├── youtube.py                ← Data API v3 + mock fallback
    │   ├── coursera.py               ← mock catalog
    │   ├── digiskills.py             ← curated DigiSkills.pk Urdu courses
    │   └── freecodecamp.py           ← real FCC certification URLs
    ├── admin/routes.py                ← /api/admin/{stats,providers,resources/.../blacklist}
    ├── market/routes.py               ← /api/market/{overview,careers,skills}
    ├── gamification/
    │   ├── engine.py                 ← XP/streak/badges scoring (pure)
    │   └── routes.py                 ← /api/gamification/{me,event}
    ├── models/__init__.py            ← TypedDict schema documentation
    ├── seed.py                       ← idempotent content loader from frontend JSON
    ├── smoke_serve.py                ← mongomock-backed dev server (no DB needed)
    ├── tests/                        ← pytest + mongomock + pytest-flask
    ├── requirements.txt
    ├── .env.example
    ├── .dockerignore
    └── Dockerfile
```

## Mapping to the SRS

| SRS Requirement                                       | Status      | Where                                                          |
| ----------------------------------------------------- | ----------- | -------------------------------------------------------------- |
| FR-01 Register/login                                  | ✅          | `backend/auth/routes.py` + `frontend/src/lib/auth.ts`          |
| FR-02 Skill set + career goal input                   | ✅          | `frontend/src/components/SkillAnalysis.tsx`                    |
| FR-03 Profile with saved paths                        | ✅          | `PATCH /api/auth/me` + `POST /api/analysis/learning-paths`     |
| FR-04 Backend gap analysis                            | ✅          | `backend/analysis/engine.py`                                   |
| FR-05 Resource search                                 | ✅          | `GET /api/content/resources?skill_id=…&lang=…`                 |
| FR-06 Quality scoring                                 | ✅          | `quality_score` on every resource                              |
| FR-07 Sequential learning path                        | ✅          | Topological sort in `engine.py`                                |
| FR-08 Mark module complete                            | ✅          | `PATCH /api/analysis/modules/<id>`                             |
| FR-09 5-question quiz per module                      | ✅          | `quizzes.json` (5 Qs per skill) + sequential Dashboard quiz UI |
| FR-10 Remedial on score < 60%                         | ✅          | Sequential quiz scores it; status → `remedial` on fail         |
| FR-11 Admin stats                                     | ✅          | `GET /api/admin/stats` + Admin Panel UI                        |
| FR-12 Admin blacklist resources                       | ✅          | `PATCH /admin/resources/<id>/blacklist` + Admin Panel UI       |
| NFR-01 Path generated < 5s                            | ✅          | ~5–20ms server-side                                            |
| NFR-03 Bcrypt password hashing                        | ✅          | `auth/routes.py:register`                                      |
| NFR-04 Responsive 1920×1080 + 360×640                 | ✅          | Tailwind responsive utilities                                  |
| NFR-05 Sharding-ready schema                          | ✅          | Pure document schema, indexed by user_id / path_id / skill_id  |
| Multilingual support (new requirement)                | ✅          | `react-i18next` + RTL + per-resource `language` field          |
| Career counselor chatbot (new)                        | ✅          | `backend/chatbot/` + `frontend/src/components/ChatWidget.tsx`  |
| Job market trends (new)                               | ✅          | `/api/market/*` + `/market` page with charts (Recharts)        |
| Gamification (new bonus)                              | ✅          | XP / level / streak / 10 badges                                |
| Admin dashboard UI (new)                              | ✅          | `frontend/src/components/AdminPanel.tsx`                       |
| Provider integrations (DigiSkills/Coursera/YouTube/FCC)| ✅          | `backend/providers/` adapters + `/api/admin/providers/refresh` |

## Tests

```bash
# Backend (mongomock — no DB needed)
cd backend && python -m pytest -v

# Frontend (typecheck + production build)
cd frontend && npm run typecheck && npm run build
```

## Submission checklist

When you're packaging this for the supervisor:

- [ ] `cd backend && python -m pytest -v` shows **35/35 passed**
- [ ] `cd frontend && npm run typecheck` shows **0 errors**
- [ ] `cd frontend && npm run build` succeeds
- [ ] One of the run modes works on a clean machine (Option 1, 2, or 3 in the Quick start sections)
- [ ] [DEMO.md](DEMO.md) script runs end-to-end without errors
- [ ] Generated PDF roadmap downloads cleanly from the Dashboard
- [ ] Language toggle flips UI to RTL Urdu and surfaces Urdu/Hindi-medium courses
- [ ] Career counselor returns top-3 recommendations after the 5-question intake
- [ ] Market Pulse charts render in both Global and Pakistan views
- [ ] Admin panel shows live stats and the provider refresh updates the resource count
- [ ] No `.env` file or other secrets in the submission archive

## License & academic note

Built for educational purposes as part of CS619 Final Year Project. Resources linked are publicly available free content from their respective providers (YouTube, Coursera audit, freeCodeCamp, MDN, DigiSkills.pk, CodeWithHarry, etc.) — SkillFlow AI is an aggregator and curator, not a host.
