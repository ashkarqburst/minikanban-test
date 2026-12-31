---
inclusion: always
---

# MiniKanban: Tech

## Layout

```
backend/    FastAPI app (app/main.py, routers/, models/, schemas/, auth/, exceptions.py)
frontend/   Create React App + TypeScript (src/App.tsx, pages/, context/, utils/, KanbanBoard.js)
e2e/        Playwright tests (own package.json)
docker-compose.yml   db, backend, frontend
```

## Backend (Python 3.12, `backend/requirements.txt`)

FastAPI 0.115.6, Uvicorn 0.34.0, SQLAlchemy 2.0.36 (sync, `Mapped[...]` style), Pydantic 2.10.3, psycopg2-binary, python-jose (JWT), passlib + bcrypt 4.1.3 (pinned: newer bcrypt breaks passlib 1.7.4).

- Tables are created with `Base.metadata.create_all` when `app.main` is imported. There are no migrations.
- On start, `app/seed.py` creates the dev login `user@yopmail.com` if it is missing (password in the file). It never overwrites an existing user. Set `SEED_DEFAULT_USER=false` to disable it.
- `DATABASE_URL` defaults to `postgresql://kanban:kanban@db:5432/kanban` (host `db` only resolves inside Docker Compose or the dev container).
- `SECRET_KEY` signs JWTs and defaults to a dev placeholder. Access tokens last 30 minutes, refresh tokens 7 days.
- Routers use the prefix `/api/<resource>`. `GET /api/health` returns `{"status": "ok"}`.
- Raise `AppException(message, status_code, data=None)` for expected errors. `HTTPException` and validation errors are also reshaped by handlers in `main.py`.
- Every error response has the shape `{"message": str, "status": int, "data": list}`. Validation errors (422) put `{"location", "message"}` items in `data`. Note that `frontend/src/utils/authApi.ts` still reads `detail`, so it falls back to its own generic messages.
- CORS allows all origins.

## Frontend (Node 20, `frontend/package.json`)

React 18.3, react-router-dom 6, react-scripts 5.0.1 (CRA), TypeScript 4.9 (`strict`), Tailwind 3.4 for the login and dashboard shell. The board (`KanbanBoard.js`) is plain JS styled by `index.css`.

- API base URL comes from `REACT_APP_API_URL`. `authApi.ts` defaults to `''` (same origin) and `KanbanBoard.js` defaults to `http://localhost:8000`. There is no dev proxy, so set `REACT_APP_API_URL=http://localhost:8000` for any local run.
- Auth state lives in `context/AuthContext.tsx`. Token helpers are in `utils/tokenStorage.ts`.
- Both `src/index.js` and `src/index.tsx` exist. CRA picks `index.js`.

## Database

PostgreSQL 16 (`postgres:16-alpine`). Compose publishes 5432 and keeps data in the `pgdata` volume. Defaults for user, password and database are all `kanban` (dev only).

## Ports

Frontend 3000, backend 8000, PostgreSQL 5432.

## Environment variables

Names only. See `.env.example`. Never commit values. `.env` is git-ignored.

`POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL`, `SECRET_KEY`, `SEED_DEFAULT_USER`, `REACT_APP_API_URL`, `E2E_USER_EMAIL`, `E2E_USER_PASSWORD`, `E2E_BASE_URL`, `E2E_API_URL`, `E2E_DB`, `E2E_CHROME_PATH`, `E2E_BROWSER`, `PYTHON`.

## Commands

| Task | Command |
|------|---------|
| Run everything | `docker compose up --build` |
| Backend unit tests | `cd backend && python -m pytest tests -q` |
| E2E tests | `cd e2e && npx playwright test` |
| Frontend build check | `cd frontend && npm run build` |

There is no linter or formatter configured in the repo.
