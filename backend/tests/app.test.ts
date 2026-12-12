/**
 * Smoke tests for the application shell:
 * the liveness probe and the JSON 404 contract for unknown API routes.
 */
import { api } from './helpers';
import { resetDatabase } from './helpers';

describe('GET /health', () => {
  it('returns 200 with { status: "ok" }', async () => {
    const res = await api.get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});

describe('unknown API routes', () => {
  it('respond with a JSON 404 that mentions the failed path', async () => {
    const res = await api.get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error.message).toContain('/does-not-exist');
  });

  it('do not leak stack traces or HTML', async () => {
    const res = await api.get('/api/does-not-exist');
    expect(typeof res.body.error.message).toBe('string');
    expect(res.body.error.message).not.toMatch(/<!DOCTYPE|at\s+/i);
  });
});

// Keep the database clean even for the smoke suite.
beforeEach(resetDatabase);
