# Tasks

- [x] 1. In `frontend/src/pages/LoginPage.tsx`, change the `h1` className to `-mx-8 -mt-8 rounded-t-lg bg-gray-900 py-4 text-2xl font-bold text-center text-white`.
- [ ] 2. Add the Playwright test "shows the Log In heading in white on a dark banner" to `e2e/tests/auth.spec.ts` (color, background-color, full card width, visible level-1 heading).
- [x] 3. Run `cd frontend && npm run build` and confirm it succeeds.
- [ ] 4. Run `cd e2e && npx playwright test` and confirm all tests pass, including the existing login tests.
- [ ] 5. Check the login page visually at desktop and ~375px width: banner flush with card edges, no horizontal scroll.
