# SkillFlow AI — Backend (Phase 2)

> **Status:** placeholder. The full Flask + MongoDB backend is built in **Phase 2** of the project plan.

## Why this folder exists now

Phase 1 ships a complete frontend that talks to JSON content files in `frontend/public/data/`. This folder reserves the layout for the production backend so Phase 2 can drop straight in without restructuring imports.

## Planned structure (Phase 2)

```
backend/
├── app.py                     # Flask entry-point + CORS + blueprint registration
├── config.py                  # Settings (env-driven; never hard-code secrets)
├── requirements.txt           # flask, flask-cors, pymongo, bcrypt, python-dotenv, pytest
├── .env.example               # MONGO_URI, JWT_SECRET, FLASK_ENV
├── auth/
│   ├── routes.py              # /api/auth/{register,login,me}
│   └── service.py             # bcrypt password hashing, JWT issuance
├── content/
│   ├── routes.py              # /api/content/{skills,careers,resources}
│   └── seed.py                # one-shot seeding from frontend/public/data/*.json
├── analysis/
│   ├── routes.py              # /api/analysis/skill-gap
│   └── engine.py              # mirrors frontend lib/content.ts:analyzeSkillGap
├── chatbot/
│   ├── routes.py              # /api/chat
│   └── counselor.py           # Phase 3: rule-based career counselor with LLM swap-in
├── models/
│   ├── user.py                # User schema (matches SRS Users table)
│   ├── learning_path.py
│   ├── module.py
│   └── quiz.py
├── tests/
│   └── test_auth.py
└── Dockerfile
```

## Endpoints planned (matches SRS FR-01..FR-12)

| Method | Path                                    | Notes                                                  |
| ------ | --------------------------------------- | ------------------------------------------------------ |
| POST   | `/api/auth/register`                    | bcrypt hash; returns JWT                               |
| POST   | `/api/auth/login`                       | Verify hash; returns JWT                               |
| GET    | `/api/auth/me`                          | Current user from JWT                                  |
| GET    | `/api/content/skills`                   | All skills (i18n-keyed payload — UI translates)        |
| GET    | `/api/content/careers`                  | All careers                                            |
| GET    | `/api/content/resources?skill_id=…`     | Filterable; supports `?lang=ur` preference             |
| POST   | `/api/analysis/skill-gap`               | Body: `{career_id, known_skill_ids[]}` → gap result    |
| POST   | `/api/chat`                             | Body: `{messages[]}` → counselor response (Phase 3)    |
| GET    | `/api/admin/stats`                      | FR-11: total users, paths, completion stats           |
| POST   | `/api/admin/resources/blacklist`        | FR-12: admin can blacklist resources                   |

## Frontend integration

The frontend already loads content from `/data/*.json`. To switch to this backend, the only change is `frontend/src/lib/content.ts` — replace the static `fetch('/data/*.json')` with `fetch('/api/content/*')`. Component code stays untouched because the response shapes are identical.
