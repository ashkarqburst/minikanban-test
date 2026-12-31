---
inclusion: always
---

# MiniKanban: API Guidelines

## Base URL

All endpoints are under `/api`. Current endpoints:

| Method | Path | Notes |
|--------|------|-------|
| GET | `/api/health` | `{"status": "ok"}` |
| POST | `/api/auth/login` | body `{email, password}`; returns `{access_token, refresh_token, token_type}` |
| GET, POST | `/api/tasks` | list, create (201) |
| GET, PUT, DELETE | `/api/tasks/{task_id}` | DELETE returns 204 with no body |

## Resource naming and methods

- Plural nouns, IDs in the path, shallow nesting.
- GET returns 200. POST creates with 201. PUT updates (partial payloads allowed, applied with `exclude_unset=True`) with 200. DELETE returns 204.
- JSON only. Every route declares `response_model` and uses Pydantic schemas.

## Error responses

Every error uses one envelope, produced by the handlers in `backend/app/main.py`:

```json
{ "message": "Task not found", "status": 404, "data": [] }
```

- Raise `AppException(message, status_code, data=None)` for expected errors.
- Validation errors (422) fill `data` with `{"location": "body.email", "message": "..."}` items.
- Unhandled errors return 500 with `"Internal server error"` and an empty `data`.
- Codes in use: 401 invalid credentials or deactivated account, 404 not found, 422 validation, 500 server error.

The frontend (`authApi.ts`) still reads `detail`, which the API no longer sends, so it falls back to its own messages. Fix this when touching that file.

## Authentication

- Login validates the email format and a password of 8 to 128 characters, then returns JWTs (HS256). Access tokens last 30 minutes. Refresh tokens last 7 days and carry `type: "refresh"`.
- Not implemented: registration, a token refresh endpoint, and any role check. `get_current_user` (`auth/dependencies.py`) protects `POST /api/tasks` only; GET, PUT and DELETE on `/api/tasks` are still open.
- When protecting routes, add a `get_current_user` dependency that reads `Authorization: Bearer <token>`, and return 401 for a missing or invalid token and 403 for a missing role.

## Pagination (future)

When lists grow, support `GET /api/tasks?skip=0&limit=20`. Pick one response shape (plain array or `{items, total, skip, limit}`) and keep it.

## Versioning

No URL versioning. If a breaking change is needed, add `/api/v2` next to `/api`.
