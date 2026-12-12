/**
 * Per-file test setup: runs before every test file, before any application
 * module is imported. Point the whole stack at the test database and make
 * crypto cheap so the suite stays fast.
 */
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'file:./test.db';
process.env.JWT_SECRET = 'test-only-secret';
process.env.JWT_EXPIRES_IN = '1h';
process.env.BCRYPT_ROUNDS = '4';
