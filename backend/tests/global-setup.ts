/**
 * Vitest global setup (runs once per `vitest run` invocation).
 *
 * Creates a fresh, file-backed SQLite test database (`prisma/test.db`) by
 * pushing the Prisma schema. Tests intentionally use the same engine the
 * production app uses (SQLite), just with an isolated file.
 */
import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { resolve } from 'node:path';

// Vitest is always launched from the backend/ package (npm scripts), so the
// working directory is the package root.
const backendRoot = process.cwd();

export function setup(): void {
  const testDb = resolve(backendRoot, 'prisma/test.db');
  rmSync(testDb, { force: true });
  rmSync(`${testDb}-journal`, { force: true });

  execSync('npx prisma db push --skip-generate --accept-data-loss', {
    cwd: backendRoot,
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: 'file:./test.db' },
  });
}
