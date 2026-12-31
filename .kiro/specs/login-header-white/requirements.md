# Requirements: White "Log In" heading on the login screen

## Summary
The "Log In" heading (`h1`) on `/login` currently renders dark gray (`text-gray-900`) on a white card. It must render white. A white heading is unreadable on the white card, so the heading gets a dark background banner at the top of the card. The user chose this option (A) and confirmed "header" means only the `h1`, not the submit button.

## Functional Requirements
1. The `h1` with text "Log In" on the login page has computed text color white.
2. The `h1` has a dark background (Tailwind `gray-900`) spanning the full width of the card at its top edge, so the text stays readable. The banner follows the card's rounded top corners.
3. No other element changes: the submit button, labels, inputs, error alert, page background and the rest of the card keep their current styling.
4. Behavior is unchanged: validation, login, redirects and the heading's accessible name ("Log In", level 1).

## Non-Functional Requirements
- Contrast between heading text and banner is at least 4.5:1 (white on `gray-900` is about 17:1).
- Tailwind utility classes only. No new CSS, dependency or env variable.

## Assumptions
- Banner color is `gray-900` (`rgb(17, 24, 39)`), the color the heading text had before, which fits the existing palette.
- The banner is full card width and bleeds to the card edges (cancels the card's `p-8` padding on top and sides).

## Acceptance Criteria
1. On `/login`, `getByRole('heading', { name: 'Log In' })` has computed `color` `rgb(255, 255, 255)`.
2. The same heading has computed `background-color` `rgb(17, 24, 39)`.
3. The heading's bounding box left and right edges equal the form card's left and right edges (full-width banner).
4. The heading is still visible and has accessible name "Log In" at level 1.
5. The submit button still has white text on `bg-blue-600` and the page and card backgrounds are unchanged.
6. Existing Playwright tests in `e2e/tests/auth.spec.ts` still pass.
7. `cd frontend && npm run build` succeeds.

## Out of Scope
- The submit button, other login fields, the dashboard/board, dark mode, theming.
- Converting any file or adding frontend unit tests (none exist in the repo).
- Backend changes.
