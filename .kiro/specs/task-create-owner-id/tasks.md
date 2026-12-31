# Tasks
- [x] 1. Add `backend/app/auth/dependencies.py` with `get_current_user` (401 cases per design).
- [x] 2. Update `create_task` in `backend/app/routers/tasks.py` to depend on it and set `owner_id`.
- [ ] 3. Write `backend/tests/test_task_create.py` covering acceptance criteria 1 to 7.
- [x] 4. Update `frontend/src/KanbanBoard.js` `addTask`: send Bearer token, handle non-2xx without clearing the form.
- [ ] 5. Add Playwright tests in `e2e/tests/board.spec.ts` (persists after reload; unauthenticated POST returns 401).
- [ ] 6. Update `.kiro/steering/product.md` Known gaps.
- [ ] 7. Run `cd backend && python -m pytest tests -q`, `cd frontend && npm run build`, `cd e2e && npx playwright test`.
