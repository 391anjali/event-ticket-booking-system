/**
 * Centralised, validated application configuration.
 *
 * Every environment variable the app needs is read exactly once, here.
 * Sensible development defaults keep the local setup frictionless; production
 * deployments should always provide real values via the environment.
 */
import 'dotenv/config';

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 4001),

  /** Secret used to sign JWTs. Override in production! */
  jwtSecret: process.env.JWT_SECRET ?? 'dev-only-secret-change-me-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',

  /** Comma-separated list of allowed CORS origins ("*" = allow all, dev only). */
  corsOrigin: process.env.CORS_ORIGIN ?? '*',

  /** bcrypt cost factor for password hashing. */
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS ?? 10),
};

/**
 * The Prisma client resolves its SQLite location from `process.env.DATABASE_URL`
 * at client construction time. We make sure it is always defined so that a
 * missing .env file cannot break a local dev session.
 */
process.env.DATABASE_URL ??= 'file:./dev.db';

/** The resolved SQLite connection string (mainly for logging at boot). */
export const databaseUrl: string = process.env.DATABASE_URL;
