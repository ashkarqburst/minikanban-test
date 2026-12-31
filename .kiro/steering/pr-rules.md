---
inclusion: manual
---

# MiniKanban: Pull request rules

Reference with `#pr-rules` when preparing or reviewing a pull request.

## Before opening

- Branch from the current `main`. Name it `feature/<ticket-id or short-name>`, for example `feature/KAN-12` or `feature/task-delete-confirmation`. Use `feature/` for every change, including bug fixes.
- Commit messages follow `<type>: <short description>` (for example `feat: add task delete confirmation`).
- `python -m pytest tests -q` (in `backend/`) and `npx playwright test` (in `e2e/`) pass. State in the PR what you ran and what you could not run.
- One concern per PR. Do not mix refactors with behavior changes.

## Content checks

- No secrets, tokens or real credentials in code, config, logs, screenshots or test output. Environment variables are referenced by name only, and `.env.example` lists names without values.
- New environment variables are added to `.env.example` and the table in `.kiro/steering/tech.md`.
- Backend errors use `AppException` and keep the `{message, status, data}` response shape.
- New API behavior has a unit test. New board behavior has a Playwright test.
- Dependencies stay pinned. Say why when you add one.
- Schema changes: there are no migrations, so describe how existing databases are updated.

## PR description

Use this structure:

```
## Summary
What changed and why, in two or three sentences. Link the Jira issue if there is one.

## Changes
- Bullet per notable change

## Testing
Commands run and results. Anything not run, and why.

## Risks
Behavior, data or deployment risk. "None" is acceptable if true.
```

## Review

- Open as a draft until tests pass in CI.
- At least one human approval before merge. Agents may review and comment but do not approve or merge.
- Resolve every review comment with a change or a written reason.
- Squash merge with a title in commit-message format.
