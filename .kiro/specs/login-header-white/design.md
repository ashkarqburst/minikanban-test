# Design: White "Log In" heading

## Overview
One-line Tailwind class change in `frontend/src/pages/LoginPage.tsx`, plus one Playwright test. Stack is unchanged: React 18, TypeScript, Tailwind 3.4 (login shell uses Tailwind per conventions). No new dependencies, no backend change.

## Key decisions
White text needs a dark surface, so the heading becomes a banner. Alternatives: darken the whole card (changes labels and inputs, too large) or wrap the heading in a new div (extra markup). Chosen: style the `h1` itself, so the DOM and accessible name stay the same.

The form is `bg-white p-8 space-y-6` and the `h1` is its first child. Change the `h1` classes from
`text-2xl font-bold text-center text-gray-900`
to
`-mx-8 -mt-8 rounded-t-lg bg-gray-900 py-4 text-2xl font-bold text-center text-white`.

- `-mx-8 -mt-8` cancels the card padding so the banner reaches the card edges. `space-y-6` does not add a top margin to the first child, so the negative top margin is not overridden. The next child still gets its `mt-6` gap below the banner.
- `rounded-t-lg` matches the form's `rounded-lg` so the banner does not poke past the card corners (the form has no `overflow-hidden`; adding it would clip the focus rings of the inputs, so it is not used).
- `py-4` gives vertical padding inside the banner.

## Files to change
- `frontend/src/pages/LoginPage.tsx`: the `h1` className only.
- `e2e/tests/auth.spec.ts`: add one test in `describe('login')`.

## Error handling and validation
No new inputs, operations or failure modes. Nothing is logged. The invariant "heading is readable" is owned by the component's classes (text-white paired with bg-gray-900 on the same element) and enforced by the Playwright test.

## Edge cases
- Narrow screens: card is `w-full max-w-[400px]` inside `px-4`; negative margins track the card's padding, so no horizontal overflow.
- Error alert and validation messages sit below the banner and are unaffected.
- The submit button's text "Log In" is not a heading, so the heading locator only matches the `h1`.

## Tests
- Unit: none. The repo has no frontend unit test setup (testing.md) and adding one is out of scope. No backend change, so no pytest.
- Playwright (`e2e/tests/auth.spec.ts`, logged-out project state already set in that file). New test "shows the Log In heading in white on a dark banner":
  1. `page.goto('/login')`.
  2. `const heading = page.getByRole('heading', { name: 'Log In', level: 1 })`; `await expect(heading).toBeVisible()`.
  3. `await expect(heading).toHaveCSS('color', 'rgb(255, 255, 255)')`.
  4. `await expect(heading).toHaveCSS('background-color', 'rgb(17, 24, 39)')`.
  5. Compare `heading.boundingBox()` x and width with `page.locator('form').boundingBox()`; expect equal (allow 1px tolerance).
  No fixed sleeps, no credentials.
- Manual/CI: `cd frontend && npm run build`; `cd e2e && npx playwright test`.
