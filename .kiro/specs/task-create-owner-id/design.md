# Design: set owner_id on task creation

## Overview
Add a `get_current_user` FastAPI dependency that reads the Bearer token and returns the active `User`. `create_task` depends on it and passes `owner_id=current_user.id` to `Task(...)`. The frontend board sends the stored access token on the POST. Stack is unchanged: FastAPI 0.115.6, SQLAlchemy 2.0 sync, python-jose, React/CRA. No new dependencies.

## Decisions
**Owner source.** Alternatives: (a) client sends `owner_id`, which is spoofable; (b) default to the seeded user, which is wrong for any other user; (c) take it from the JWT. Choose (c). `TaskCreate` stays unchanged, so extra `owner_id` in the body is ignored by Pydantic (default `extra="ignore"`).

**Scope of auth.** Only POST is protected, to fix the bug without breaking the open read/update/delete behavior the board and e2e cleanup rely on. This is a deliberate behavior change: unauthenticated POST now returns 401.

**Dependency location.** `backend/app/auth/dependencies.py` (new), using `fastapi.security.HTTPBearer(auto_error=False)` so the missing-header case raises our `AppException` (envelope `{message, status, data}`) rather than FastAPI's default body.

## Backend
`get_current_user(credentials = Depends(HTTPBearer(auto_error=False)), db = Depends(get_db)) -> User`:
- No credentials: `AppException("Not authenticated", 401)`.
- `verify_token` raises `JWTError`: `AppException("Invalid or expired token", 401)`.
- Payload has `type == "refresh"`, or `sub` missing or not an int string: 401 "Invalid or expired token".
- User not found or `is_active` false: 401 "Invalid or expired token" (same message, so it does not reveal which users exist).
All are recoverable client errors, not logged (no tokens in logs). DB errors propagate to the existing 500 handler.

`routers/tasks.py::create_task(task, db, current_user = Depends(get_current_user))`: `Task(**task.model_dump(), owner_id=current_user.id)`. No other route changes.

Validation: `Authorization` header is required for POST, format `Bearer <jwt>`. Body unchanged (title required string; description and status optional). Invariant "every task has an owner" is enforced by the DB `NOT NULL` constraint, and the router guarantees it by always setting it from the authenticated user.

## Frontend
`frontend/src/KanbanBoard.js` `addTask`: read the token with `getAccessToken()` from `./utils/tokenStorage`, add `Authorization: Bearer <token>` to the POST headers. If `!res.ok`, `console.error` with the status and do not clear the form or refetch. (No new inline API module; the file is plain JS and conversion is out of scope.)
Edge case: an expired token yields 401, and the board logs it and keeps the form content. Redirect on expiry is out of scope (ProtectedRoute already checks expiry on navigation).

## Files to change
- new `backend/app/auth/dependencies.py`
- `backend/app/routers/tasks.py`
- `frontend/src/KanbanBoard.js`
- new `backend/tests/test_task_create.py`
- `e2e/tests/board.spec.ts` (add a test)
- `.kiro/steering/product.md` Known gaps: remove the owner_id gap and note that POST requires a token.

## Tests
Unit (pytest, no Postgres): build a small `FastAPI()` with only the tasks router, the `AppException` handler copied from `main.py` if it is importable without a DB connection (otherwise register a local equivalent), and override `get_db` with in-memory SQLite (`StaticPool`, as in `test_seed.py`). Do not import `app.main`. Seed a user, mint tokens with `create_access_token`. Cases map to criteria 1 to 7: valid create sets owner; body `owner_id` ignored; response has no `owner_id`; no header, garbage token, expired token (`expires_delta=timedelta(seconds=-1)`), refresh token, deleted user, inactive user each return 401 with the envelope and zero rows; GET list works without a token.
Playwright (`e2e/tests/board.spec.ts`): existing `addTask` helper asserts 201; add a test that a task added by the logged-in user stays visible after `page.reload()` (proves it was persisted). Add a test that a POST with no token via `request` returns 401.
