import { test, expect, credentials, login } from '../support/board';

// These tests start logged out.
test.use({ storageState: { cookies: [], origins: [] } });

test.describe('login', () => {
  test('redirects an unauthenticated visitor to the login page', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'Log In' })).toBeVisible();
  });

  test('shows the Log In heading in white on a dark banner', async ({ page }) => {
    await page.goto('/login');
    const heading = page.getByRole('heading', { name: 'Log In', level: 1 });
    await expect(heading).toBeVisible();
    await expect(heading).toHaveCSS('color', 'rgb(255, 255, 255)');
    await expect(heading).toHaveCSS('background-color', 'rgb(17, 24, 39)');

    const headingBox = await heading.boundingBox();
    const formBox = await page.locator('form').boundingBox();
    expect(headingBox).not.toBeNull();
    expect(formBox).not.toBeNull();
    expect(Math.abs(headingBox!.x - formBox!.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(headingBox!.width - formBox!.width)).toBeLessThanOrEqual(1);
    // The banner starts at the top edge of the card.
    expect(Math.abs(headingBox!.y - formBox!.y)).toBeLessThanOrEqual(1);
  });

  test('keeps the submit button and card styling unchanged', async ({ page }) => {
    await page.goto('/login');
    const submit = page.getByRole('button', { name: 'Log In' });
    await expect(submit).toHaveCSS('color', 'rgb(255, 255, 255)');
    await expect(submit).toHaveCSS('background-color', 'rgb(37, 99, 235)');
    await expect(page.locator('form')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  });

  test('keeps the banner flush with the card on a narrow screen', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await page.goto('/login');
    const heading = page.getByRole('heading', { name: 'Log In', level: 1 });
    await expect(heading).toBeVisible();
    const headingBox = await heading.boundingBox();
    const formBox = await page.locator('form').boundingBox();
    expect(Math.abs(headingBox!.x - formBox!.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(headingBox!.width - formBox!.width)).toBeLessThanOrEqual(1);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('asks for email and password when the form is empty', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Log In' }).click();
    await expect(page.getByText('Email is required.')).toBeVisible();
    await expect(page.getByText('Password is required.')).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test('shows an error for a wrong password', async ({ page }) => {
    const { email } = credentials();
    await login(page, email, 'not-the-right-password');
    await expect(page.getByRole('alert')).toHaveText('Invalid email or password.');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('logs in, shows the board, and logs out', async ({ page }) => {
    const { email, password } = credentials();
    await login(page, email, password);
    await expect(page.getByRole('heading', { name: 'Mini Kanban Board' })).toBeVisible();
    await expect(page.getByText(/^Welcome,/)).toBeVisible();

    await page.getByRole('button', { name: 'Log Out' }).click();
    await expect(page).toHaveURL(/\/login$/);

    // The session is gone: the board is no longer reachable.
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
  });
});
