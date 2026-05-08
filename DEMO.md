# SkillFlow AI — Supervisor Demo Script

> A 10-minute walkthrough that hits every SRS requirement and every new feature added on top.
> Group: F25PROJECTAFE2F (BC220413800) · Supervisor: Dr. Arif Husen

## Before the demo (2 minutes)

1. Pick **one** of the run modes from the README:
   - **Easiest** — `cd frontend && npm run dev` (no backend needed; uses JSON + localStorage shim).
   - **Best for grading** — `docker compose up --build` then `docker compose run --rm api python seed.py --force` in another terminal.
   - **No Docker, full backend** — `cd backend && python smoke_serve.py` in one terminal, `cd frontend && npm run dev` in another.
2. Open http://localhost:5173 in Chrome / Edge.
3. Open the browser console (F12) — handy for showing the API calls during the demo.
4. (If using Option 1 or 2 — backend running) Verify: `curl http://localhost:5000/api/health` returns `{"status":"ok"}`.

## Outline

| Stage | Time | What you show | Maps to |
| ----- | ---- | ------------- | ------- |
| 1     | 1:00 | Landing page + multilingual / RTL toggle | NFR-04, new requirement: multilingual |
| 2     | 1:30 | Career counselor chatbot intake | new requirement: chatbot |
| 3     | 1:30 | Auth → skill gap analysis | FR-01..FR-07 |
| 4     | 2:00 | Adaptive dashboard, multilingual resources, 5-question quiz, remedial loop | FR-08..FR-10 |
| 5     | 1:00 | Gamification & PDF export | new bonus features |
| 6     | 1:00 | Market Pulse — job trends with charts | new requirement: market analysis |
| 7     | 1:00 | Admin Panel — stats, provider refresh, blacklist | FR-11, FR-12, new requirement: provider integrations |
| 8     | 0:30 | Tests pass, architecture summary | NFR-02, NFR-03, NFR-05, polyglot persistence |

## Stage 1 — Landing page (1:00)

1. Show the home page. Highlight the live stat counters ("75 skills tracked, 154 free resources, 28 career paths") — they read from real JSON, not hardcoded.
2. Click the **English / اردو** language toggle in the navbar.
   - **Expected:** Entire UI flips to RTL Urdu typography (Noto Nastaliq Urdu loaded via Google Fonts), salaries display as `₨ X.X لاکھ` instead of dollars.
3. Toggle back to English. Scroll to "Why SkillFlow AI" — point out the 6 cards (Adaptive Engine, Quality Scoring, Free Resources, Prerequisite Ordering, Multilingual, Career Counselor).

## Stage 2 — Career counselor chatbot (1:30)

1. Click the **gradient "Career Counselor" button** at the bottom-right of any page.
2. Walk through the 5 questions. Pick:
   - Interests: **Working with data & numbers · Making computers smarter (AI/ML)**
   - Goal: **A high salary, fast**
   - Workstyle: **Independent, deep-focus**
   - Experience: **Already a professional, want to specialize**
   - Hours: **Intensive — 20+ hours**
3. **Expected:** Top 3 recommendations: `Data Scientist 100% · ML Engineer 96% · GenAI Engineer 73%`. Each shows the matching tags ("data work · AI/ML · high salary").
4. Click **"Analyze my skills"** on Data Scientist — it pre-selects that career and jumps to the Skill Analysis flow.

> Talking point: "The chatbot is rule-based with the same scoring engine on the Flask backend (`/api/chat`) and in TypeScript. Identical recommendations whether the API is up or not. The API contract is LLM-swappable — Phase 6 could drop in Gemini behind the same endpoint."

## Stage 3 — Auth + Skill Gap Analysis (1:30)

1. (If signed out) Click **Get Started**, register with `you@example.com` / any password.
   - **Show DevTools Network tab** — point out `POST /api/auth/register` returning a JWT, and the password is bcrypt-hashed server-side (NFR-03).
2. Land on Skill Analysis. The chatbot's selected career (Data Scientist) is already at the top.
3. Tick a few skills you "already know" (e.g. **Python**, **SQL**).
4. Click **Analyze My Skill Gap**.
   - **Expected:** "25% Skills Covered, 6 Skills Missing, 223h Est. Learning Time", followed by a topologically-ordered list (Statistics → Linear Algebra → Pandas → NumPy → Data Viz → Machine Learning).
5. Click **View My Learning Roadmap**.

## Stage 4 — Adaptive Dashboard + Quiz (2:00)

1. On the Dashboard, point out the **gamification panel** at the top: Level circle, XP bar, streak counter, badge tray.
2. Expand **Module 1 (Statistics)**. Show the curated resources — point out the language badges (`Multilingual`, `Urdu/Hindi`, `English`).
3. **Toggle to Urdu** in the navbar. **Expected:** The resource list reorders so Urdu/Hindi-medium resources (CodeWithHarry, DigiSkills) bubble to the top of every module.
4. Toggle back to English.
5. Click **Start Learning** on Module 1, then **Take Quiz**.
6. Answer the **5 questions** — get 3 right, 2 wrong on purpose.
   - **Expected (FR-09 + FR-10):** Score < 60% → status flips to **Needs Review** with a red remedial banner.
7. Click **Restart Module**, retake, this time get 5/5.
   - **Expected:** Module marked Completed, next module unlocks, **+225 XP** (100 module + 50 quiz_passed + 75 quiz_perfect), badges update — "First Steps" + "Perfect Score" earned.
8. Click **Export PDF roadmap** at the top right.
   - **Expected:** A multi-page PDF downloads with the SkillFlow header, career summary, all modules with quiz scores, and clickable resource links.

## Stage 5 — Market Pulse (1:00)

1. Click **Market Pulse** in the navbar.
2. Show the Suspense skeleton while recharts loads (it's code-split out of the main bundle).
3. Highlight:
   - **Top hottest career:** Prompt Engineer (+75% / 5y).
   - **Fastest-growing skill:** Prompt Engineering (+110% YoY).
   - **The chart of declining skills** showing PHP, R, Blockchain dropping.
4. Click the **Pakistan** region toggle — **expected:** openings counts change to Pakistan-specific numbers (e.g. frontend-dev drops from 320,000 global → 7,800 PK).
5. Click **Plan path** on any row — pre-selects the career and opens Skill Analysis.

## Stage 6 — Admin Panel (1:00)

1. Click **Admin** in the navbar (only visible when logged in).
2. Stats grid loads: users, active paths, completed modules, resources.
3. **Provider refresh:** Pick `digiskills` and `freecodecamp`, click **Run refresh**.
   - **Expected:** Result panel shows e.g. `digiskills: +7 added, freecodecamp: +11 added`. Stats refresh automatically.
4. Search for "python" in the resource moderation section, click **Blacklist** on one item.
   - **Expected:** That resource disappears from learner-facing listings (verify by going to a Python module on the Dashboard).

## Stage 7 — Code & tests (0:30)

1. Open a terminal: `cd backend && python -m pytest -v` → **35/35 tests pass** in ~10s.
2. Open `frontend/` → `npm run typecheck` → 0 errors.
3. Show the project tree briefly: clear `frontend/` + `backend/` separation, blueprints per concern (`auth/`, `content/`, `analysis/`, `chatbot/`, `providers/`, `admin/`, `market/`, `gamification/`).

## Talking points if asked

- **Why hybrid persistence?** SRS §6.1 — PostgreSQL was originally specified for transactional data, MongoDB for unstructured. We pivoted both to MongoDB during implementation because the schemas all fit comfortably as documents and it removes one moving part. The collection list still maps 1:1 to the SRS relational schema (Users, Learning_Paths, Modules, Resources, Quizzes).
- **Why JWT?** NFR-03 — passwords are bcrypt-hashed at rest, transit-secured by HTTPS in production, and stateless JWTs let us scale horizontally (NFR-05).
- **Why two engines for the counselor / gap analysis?** Resilience. The TypeScript versions in `frontend/src/lib/` mirror the Python versions in `backend/{chatbot,analysis}/engine.py`. If the API is down — or the grader runs the frontend standalone — the app still computes the right answer.
- **What's truly hardcoded?** Nothing in the UI. Skills, careers, resources, quizzes, market trends, counselor weights, and translations are all JSON. Same JSON powers both the seed script and the offline frontend.

## Recovery tips

- **"The API doesn't respond"** → it's offline; the app falls back automatically to JSON + localStorage. Refresh the page; the auth/content/chat all keep working.
- **"PDF download is blocked"** → the browser may flag it; check the download bar at the bottom.
- **"Urdu text looks like boxes"** → Noto Nastaliq Urdu didn't load (offline). Refresh while connected once.
- **"Tests fail on Python 3.14"** → known: pymongo's mongomock works fine on 3.11/3.12; on 3.14 it still passes but you'll see InsecureKeyLengthWarning (cosmetic, JWT signing key length warning in the dev key).
