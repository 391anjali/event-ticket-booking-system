/** Password hashing helpers (bcrypt). */
import bcrypt from 'bcryptjs';
import { env } from '../config/env';

/** Hash a plaintext password with the configured bcrypt cost factor. */
export function hashPassword(plaintext: string): Promise<string> {
  return bcrypt.hash(plaintext, env.bcryptRounds);
}

/** Constant-time-ish comparison of a plaintext password against a stored hash. */
export function verifyPassword(plaintext: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plaintext, hash);
}
