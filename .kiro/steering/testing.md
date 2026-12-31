---
inclusion: fileMatch
fileMatchPattern: ["backend/tests/**", "e2e/**", "**/*.spec.ts", "**/*.test.*", ".github/workflows/**"]
---

# MiniKanban: Testing

## Layers

| Layer | Tool | Location | Needs |
|-------|------|----------|-------|
| Backend unit | pytest | `backend/tests/` | No database. Import only modules that do not open a connection (for example `app.auth.utils`). |
| End to end | Playwright (`@playwright/test`, Chromium) | `e2e/tests/` | Nothing to start by hand. The config starts the backend (:8000) and frontend (:3000) and uses a temporary SQLite database when PostgreSQL is not reachable. |

There are no frontend unit tests and no backend API tests yet. `create_all` runs when `app.main` is imported, so importing it requires a reachable database. Keep unit tests away from `app.main` unless a database is available.

## Backend unit tests

- Run from `backend/` so `app` is importable: `python -m pytest tests -q`.
- Name files `test_<module>.py`. Use plain functions and `pytest.mark.parametrize`.
- Dev-only dependencies go in `backend/requirements-dev.txt`, pinned.
- Tokens: pass `expires_delta` to `create_access_token` to test expiry instead of sleeping.

## Playwright

- Config: `e2e/playwright.config.ts`. It starts the backend and frontend itself and reuses them if they are already running (not in CI).
- A `setup` project logs in once and saves `e2e/.auth/user.json`. The `chromium` project reuses it. Tests that need a logged-out browser reset storage with `test.use({ storageState: { cookies: [], origins: [] } })`.
- Database (`e2e/support/database.ts`), chosen once per run: an API already running at `E2E_API_URL` is reused as is; otherwise `DATABASE_URL` is used if a PostgreSQL accepts it; otherwise a throwaway SQLite file is used. SQLite is not PostgreSQL, so it is good enough for UI behavior but not for database-specific checks. `E2E_DB=sqlite` or `E2E_DB=postgres` forces a mode. CI (`CI` is set) never falls back.
- Login: if `E2E_USER_EMAIL` and `E2E_USER_PASSWORD` are both set, `e2e/support/seed_user.py` creates that user. If neither is set, the tests use the login the backend seeds itself (`backend/app/seed.py`). Never hard-code credentials in specs.
- Browser (`e2e/support/browser.js`): Playwright's own Chromium when installed, otherwise a Chrome already on the machine. The system Chrome is looked up in `E2E_CHROME_PATH`, `CHROME_BIN`, `CHROME_PATH`, the first line of `e2e/.chrome-path` (git-ignored), well-known install paths, then `PATH`. `E2E_BROWSER=bundled|system` forces a choice. Check what will be used with `cd e2e && node support/check-browser.js`. A system Chrome can be a few versions away from Playwright's Chromium, which is fine for these UI tests.
- Kiro Web: the repo is a subfolder of the workspace, so `cd` into it before running commands. The sandbox has a headless Chrome but blocks the Playwright browser download (HTTP 403) and has no `apt-get`, so never run `npx playwright install` there. The `deliver-change` workflow's `setup` step installs the dependencies and checks the browser.
- The board is shared by all users and tests. Give every task a unique title through `uniqueTitle()` in `e2e/support/board.ts` (prefix `e2e-`). The `cleanup` fixture deletes leftover `e2e-` tasks through the API.
- Locate by role and label first: `getByRole('button', { name: 'Add Task' })`, `getByLabel('Task title')`. Columns have no test ids, so use `boardColumn(page, 'To Do')` from the helper file.
- Do not use fixed sleeps. Rely on web-first assertions (`expect(locator).toBeVisible()`).
- Run one file: `npx playwright test tests/board.spec.ts`. Debug: `npx playwright test --ui`.

## What counts as done

- New backend logic has a pytest unit test. New user-visible board behavior has a Playwright test.
- `python -m pytest tests -q` and `npx playwright test` pass locally. CI (`.github/workflows/tests.yml`) runs both against PostgreSQL.
- A failing test is never skipped or deleted to get green. Fix the code or report the defect.
