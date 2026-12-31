import { execFileSync } from 'child_process';
import path from 'path';

// The backend seeds this login on its first start (backend/app/seed.py).
const SEEDED_EMAIL = 'user@yopmail.com';
const SEEDED_PASSWORD = 'Welcome@123';

export default async function globalSetup(): Promise<void> {
  const email = process.env.E2E_USER_EMAIL;
  const password = process.env.E2E_USER_PASSWORD;

  if (!email && !password) {
    // No dedicated test user configured: use the login the backend seeds itself.
    // Tests read these from process.env, which the workers inherit.
    process.env.E2E_USER_EMAIL = SEEDED_EMAIL;
    process.env.E2E_USER_PASSWORD = SEEDED_PASSWORD;
    return;
  }
  if (!email || !password) {
    throw new Error('Set both E2E_USER_EMAIL and E2E_USER_PASSWORD, or neither to use the seeded login (see .env.example).');
  }

  const python = process.env.PYTHON ?? 'python';
  execFileSync(python, [path.resolve(__dirname, 'seed_user.py')], {
    stdio: 'inherit',
    env: process.env,
  });
}
