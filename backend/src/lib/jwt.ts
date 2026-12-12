/**
 * JWT helpers.
 *
 * The token payload carries the minimum identity the API needs on every
 * request: the user id (`sub`), email and role.
 */
import jwt from 'jsonwebtoken';
import { env } from '../config/env';

export interface TokenPayload {
  sub: string;
  email: string;
  role: string;
}

/** Sign a JWT for the given user identity. */
export function signToken(payload: Omit<TokenPayload, 'iat' | 'exp'>): string {
  return jwt.sign(payload, env.jwtSecret, { expiresIn: env.jwtExpiresIn as never });
}

/** Verify a JWT. Throws `TokenExpiredError`/`JsonWebTokenError` for bad tokens. */
export function verifyToken(token: string): TokenPayload {
  return jwt.verify(token, env.jwtSecret) as TokenPayload;
}
