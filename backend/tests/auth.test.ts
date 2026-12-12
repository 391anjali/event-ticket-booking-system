/**
 * Auth feature tests: registration and login behaviour, including
 * duplicate-email rejection, input validation and password hashing.
 */
import { api, registerUser, resetDatabase } from './helpers';
import { prisma } from '../src/lib/prisma';

describe('POST /api/auth/register', () => {
  beforeEach(resetDatabase);

  it('creates a user and returns a token plus safe user data', async () => {
    const res = await api
      .post('/api/auth/register')
      .send({ name: 'Alice', email: 'alice@example.com', password: 'Password@123' });

    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({
      name: 'Alice',
      email: 'alice@example.com',
      role: 'user',
    });
    expect(res.body.user.id).toEqual(expect.any(String));
    // Security: no password material may ever leak in responses.
    expect(res.body).not.toHaveProperty('password');
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });

  it('stores a bcrypt hash, never the plaintext password', async () => {
    await api
      .post('/api/auth/register')
      .send({ name: 'Alice', email: 'alice@example.com', password: 'Password@123' });

    const user = await prisma.user.findUnique({ where: { email: 'alice@example.com' } });
    expect(user).not.toBeNull();
    expect(user?.passwordHash).not.toBe('Password@123');
    expect(user?.passwordHash.startsWith('$2')).toBe(true); // bcrypt format
  });

  it('rejects a duplicate email with 409 and a clear message', async () => {
    await api
      .post('/api/auth/register')
      .send({ name: 'Alice', email: 'alice@example.com', password: 'Password@123' });

    const res = await api
      .post('/api/auth/register')
      .send({ name: 'Alice The Second', email: 'alice@example.com', password: 'Password@123' });

    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/exist/i);
  });

  it('treats emails as case-insensitive for uniqueness', async () => {
    await api
      .post('/api/auth/register')
      .send({ name: 'Alice', email: 'alice@example.com', password: 'Password@123' });

    const res = await api
      .post('/api/auth/register')
      .send({ name: 'Bob', email: 'ALICE@example.com', password: 'Password@123' });

    expect(res.status).toBe(409);
  });

  it('rejects an invalid email with 400', async () => {
    const res = await api
      .post('/api/auth/register')
      .send({ name: 'Alice', email: 'not-an-email', password: 'Password@123' });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/email/i);
  });

  it('rejects a password shorter than 8 characters with 400', async () => {
    const res = await api
      .post('/api/auth/register')
      .send({ name: 'Alice', email: 'alice@example.com', password: 'short' });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/8/);
  });

  it('rejects a missing name with 400', async () => {
    const res = await api
      .post('/api/auth/register')
      .send({ email: 'alice@example.com', password: 'Password@123' });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/name/i);
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(resetDatabase);

  it('returns a token and user for valid credentials', async () => {
    await registerUser({ name: 'Alice', email: 'alice@example.com', password: 'Password@123' });

    const res = await api
      .post('/api/auth/login')
      .send({ email: 'alice@example.com', password: 'Password@123' });

    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ name: 'Alice', email: 'alice@example.com' });
  });

  it('matches the registered email case-insensitively', async () => {
    await registerUser({ email: 'alice@example.com', password: 'Password@123' });

    const res = await api
      .post('/api/auth/login')
      .send({ email: 'ALICE@example.com', password: 'Password@123' });

    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
  });

  it('rejects a wrong password with 401', async () => {
    await registerUser({ email: 'alice@example.com', password: 'Password@123' });

    const res = await api
      .post('/api/auth/login')
      .send({ email: 'alice@example.com', password: 'WrongPassword!' });

    expect(res.status).toBe(401);
    expect(res.body.error.message).toMatch(/invalid email or password/i);
  });

  it('rejects an unknown email with 401 (no user enumeration)', async () => {
    const res = await api
      .post('/api/auth/login')
      .send({ email: 'ghost@example.com', password: 'Password@123' });

    expect(res.status).toBe(401);
    expect(res.body.error.message).toMatch(/invalid email or password/i);
  });

  it('rejects missing fields with 400', async () => {
    const res = await api.post('/api/auth/login').send({ email: 'alice@example.com' });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/password/i);
  });
});
