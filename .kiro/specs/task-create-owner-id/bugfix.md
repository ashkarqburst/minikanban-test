# Bugfix: creating a task fails because owner_id is never set

## Summary
`POST /api/tasks` builds `Task(**task.model_dump())` from `TaskCreate`, which has no `owner_id`. The column `tasks.owner_id` is `NOT NULL`, so the insert raises an IntegrityError and the client gets a 500. The board ignores the response status, so the card silently never appears.

## Expected behavior
A task created through the API is owned by the authenticated user who created it.

## Assumptions
- The owner is taken from the Bearer token (`sub` claim = user id), never from the request body, so a client cannot create tasks as someone else.
- Only `POST /api/tasks` requires a token. Other task routes stay open (protecting them is a separate change).
- No schema migration: `owner_id` stays `NOT NULL`.
- `TaskResponse` is unchanged (no `owner_id` exposed).

## Acceptance criteria
1. `POST /api/tasks` with a valid access token and `{"title": "x"}` returns 201, and the stored task has `owner_id` equal to the token's user id.
2. The 201 body contains `id`, `title`, `description`, `status` (`todo` by default), `created_at`, `updated_at`, and no `owner_id`.
3. An `owner_id` sent in the request body is ignored; the stored owner is the token's user.
4. `POST /api/tasks` with no `Authorization` header returns 401 with `{"message": ..., "status": 401, "data": []}` and creates no row.
5. A malformed, expired, or refresh-type token returns 401 in the same envelope and creates no row.
6. A valid token whose user does not exist or is inactive returns 401 and creates no row.
7. `GET`, `PUT`, `DELETE` on `/api/tasks` behave as before without a token.
8. In the browser, adding a task from the board while logged in shows the card in To Do (Playwright `adds a task to To Do` passes, POST returns 201).
9. The board shows no card and logs the error when the POST fails (non-2xx), instead of clearing the form as if it succeeded.
10. `python -m pytest tests -q` and `npx playwright test` pass.

## Out of scope
Protecting GET/PUT/DELETE, role checks, a refresh endpoint, exposing `owner_id` or `assignee_id`, per-user boards, status validation, migrations.
