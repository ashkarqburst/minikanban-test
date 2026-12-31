---
inclusion: always
---

# MiniKanban: Product

MiniKanban is a single-board Kanban app. A logged-in user sees three columns (To Do, In Progress, Done) and can add, move and delete task cards.

This file describes what the code does today. Where the code falls short of the intended product, it is listed under "Known gaps" so new work does not assume behavior that is not there.

## What works

- **Login.** `POST /api/auth/login` takes `email` and `password` and returns `access_token` and `refresh_token` (JWT, HS256). The frontend stores both in `localStorage` (`minikanban_access_token`, `minikanban_refresh_token`).
- **Protected board.** `/` renders the board only for a valid, unexpired access token. Otherwise the user is redirected to `/login`. "Log Out" clears the tokens.
- **Board.** Tasks have `title`, `description` and `status`. Valid statuses used by the UI: `todo`, `in_progress`, `done`.
  - Add: the form sits in the To Do column. Title is required, description is optional. New tasks start in `todo`.
  - Move: "Move Forward" and "Move Back" shift a card one column. There is no skipping a column.
  - Delete: "Delete" removes the card immediately, with no confirmation.
- **Board state is shared.** `GET /api/tasks` returns every task. There is one board per deployment.

## Known gaps (verify before relying on them)

- No registration endpoint. The first start seeds one dev login, `user@yopmail.com` (`backend/app/seed.py`). Any other user must be inserted into the `users` table directly. The seeded password is public in the repo, so set `SEED_DEFAULT_USER=false` outside local development.
- `User.role` (`user` by default) exists but no code checks it. There is no admin behavior.
- `POST /api/tasks` requires a Bearer access token and sets `owner_id` from it. GET, PUT and DELETE on `/api/tasks` do not require a token.
- `assignee_id` exists on the model but is not exposed by any schema.
- Task `status` is a free string. The API does not reject values other than the three above.
- `refresh_token` is issued but there is no refresh endpoint.

## Non-goals

No real-time sync (the board refetches after each action), attachments, multiple boards, or notifications.
