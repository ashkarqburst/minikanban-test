import { test, expect, credentials, COLUMNS, addTask, boardColumn, taskCard, uniqueTitle } from '../support/board';

test.describe('board', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Mini Kanban Board' })).toBeVisible();
  });

  test('shows the three columns', async ({ page }) => {
    for (const name of COLUMNS) {
      await expect(boardColumn(page, name)).toBeVisible();
    }
  });

  test('adds a task to To Do and clears the form', async ({ page }) => {
    const title = uniqueTitle('add');
    await addTask(page, title, 'written by Playwright');

    const todo = boardColumn(page, 'To Do');
    const card = taskCard(todo, title);
    await expect(card).toBeVisible();
    await expect(card.getByText('written by Playwright')).toBeVisible();
    await expect(page.getByLabel('Task title')).toHaveValue('');
    await expect(page.getByLabel('Task description')).toHaveValue('');
  });

  test('does not submit a task without a title', async ({ page }) => {
    let posted = false;
    page.on('request', (r) => {
      if (r.method() === 'POST' && new URL(r.url()).pathname === '/api/tasks') posted = true;
    });
    await page.getByRole('button', { name: 'Add Task' }).click();
    const missing = await page
      .getByLabel('Task title')
      .evaluate((el) => (el as HTMLInputElement).validity.valueMissing);
    expect(missing).toBe(true);
    expect(posted).toBe(false);
  });

  test('moves a task forward through every column and back', async ({ page }) => {
    const title = uniqueTitle('move');
    await addTask(page, title);

    const todo = boardColumn(page, 'To Do');
    const inProgress = boardColumn(page, 'In Progress');
    const done = boardColumn(page, 'Done');

    await expect(taskCard(todo, title)).toBeVisible();
    await expect(taskCard(todo, title).getByRole('button', { name: /Move Back/ })).toHaveCount(0);

    await taskCard(todo, title).getByRole('button', { name: /Move Forward/ }).click();
    await expect(taskCard(inProgress, title)).toBeVisible();
    await expect(taskCard(todo, title)).toHaveCount(0);

    await taskCard(inProgress, title).getByRole('button', { name: /Move Forward/ }).click();
    await expect(taskCard(done, title)).toBeVisible();
    await expect(taskCard(inProgress, title)).toHaveCount(0);
    await expect(taskCard(done, title).getByRole('button', { name: /Move Forward/ })).toHaveCount(0);

    await taskCard(done, title).getByRole('button', { name: /Move Back/ }).click();
    await expect(taskCard(inProgress, title)).toBeVisible();
    await expect(taskCard(done, title)).toHaveCount(0);

    await taskCard(inProgress, title).getByRole('button', { name: /Move Back/ }).click();
    await expect(taskCard(todo, title)).toBeVisible();
  });

  test('keeps a moved task in its column after a reload', async ({ page }) => {
    const title = uniqueTitle('persist');
    await addTask(page, title);
    await taskCard(boardColumn(page, 'To Do'), title).getByRole('button', { name: /Move Forward/ }).click();
    await expect(taskCard(boardColumn(page, 'In Progress'), title)).toBeVisible();

    await page.reload();
    await expect(taskCard(boardColumn(page, 'In Progress'), title)).toBeVisible();
  });

  test('deletes a task', async ({ page }) => {
    const title = uniqueTitle('delete');
    await addTask(page, title);

    const todo = boardColumn(page, 'To Do');
    await expect(taskCard(todo, title)).toBeVisible();
    await taskCard(todo, title).getByRole('button', { name: 'Delete' }).click();
    await expect(taskCard(todo, title)).toHaveCount(0);

    await page.reload();
    await expect(taskCard(boardColumn(page, 'To Do'), title)).toHaveCount(0);
  });

  test('keeps a new task after a reload', async ({ page }) => {
    const title = uniqueTitle('created');
    await addTask(page, title);
    await expect(taskCard(boardColumn(page, 'To Do'), title)).toBeVisible();

    await page.reload();
    await expect(taskCard(boardColumn(page, 'To Do'), title)).toBeVisible();
  });

  test('sends the access token when adding a task', async ({ page }) => {
    const title = uniqueTitle('auth-header');
    await page.getByLabel('Task title').fill(title);
    const request = page.waitForRequest(
      (r) => r.method() === 'POST' && new URL(r.url()).pathname === '/api/tasks',
    );
    await page.getByRole('button', { name: 'Add Task' }).click();
    expect((await request).headers()['authorization']).toMatch(/^Bearer \S+$/);
    await expect(taskCard(boardColumn(page, 'To Do'), title)).toBeVisible();
  });

  test('shows no card, keeps the form and logs the error when adding fails', async ({ page }) => {
    const title = uniqueTitle('fails');
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.route(
      (url) => url.pathname === '/api/tasks',
      (route) =>
        route.request().method() === 'POST'
          ? route.fulfill({
              status: 500,
              contentType: 'application/json',
              headers: { 'access-control-allow-origin': '*' },
              body: JSON.stringify({ message: 'Internal server error', status: 500, data: [] }),
            })
          : route.continue(),
    );

    await page.getByLabel('Task title').fill(title);
    await page.getByRole('button', { name: 'Add Task' }).click();

    await expect.poll(() => errors.some((e) => e.includes('Failed to create task'))).toBe(true);
    await expect(page.getByLabel('Task title')).toHaveValue(title);
    await expect(taskCard(boardColumn(page, 'To Do'), title)).toHaveCount(0);
  });
});

test.describe('task API ownership', () => {
  const API_URL = process.env.E2E_API_URL ?? 'http://localhost:8000';

  test('rejects creating a task without a token', async ({ request }) => {
    const title = uniqueTitle('no-token');
    const res = await request.post(`${API_URL}/api/tasks`, { data: { title } });
    expect(res.status()).toBe(401);
    expect(await res.json()).toMatchObject({ status: 401, data: [] });

    const list = await (await request.get(`${API_URL}/api/tasks`)).json();
    expect(list.filter((t: { title: string }) => t.title === title)).toHaveLength(0);
  });

  test('creates a task with a token and returns no owner_id', async ({ request }) => {
    const { email, password } = credentials();
    const login = await request.post(`${API_URL}/api/auth/login`, { data: { email, password } });
    expect(login.status()).toBe(200);
    const { access_token } = await login.json();

    const title = uniqueTitle('api-create');
    const res = await request.post(`${API_URL}/api/tasks`, {
      data: { title, owner_id: 999999 },
      headers: { Authorization: `Bearer ${access_token}` },
    });
    expect(res.status()).toBe(201);
    const body = await res.json();
    expect(body).toMatchObject({ title, status: 'todo' });
    expect(body).not.toHaveProperty('owner_id');
  });
});
