/**
 * Shared PrismaClient singleton.
 *
 * The `config/env` import guarantees DATABASE_URL is defined before the client
 * is constructed, even when no .env file is present (local dev convenience).
 */
import { PrismaClient } from '@prisma/client';
import { env } from '../config/env';

export const prisma = new PrismaClient({
  log: env.nodeEnv === 'development' ? ['warn', 'error'] : ['error'],
});
