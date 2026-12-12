/**
 * Authentication & authorisation middleware.
 *
 * - `requireAuth`:  rejects requests without a valid `Authorization: Bearer <jwt>`.
 * - `requireAdmin`: requires a valid token *and* the "admin" role.
 */
import type { NextFunction, Request, Response } from 'express';
import { verifyToken } from '../lib/jwt';
import { forbidden, unauthorized } from '../lib/httpError';

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return next(unauthorized('Authentication required. Please log in and provide a Bearer token.'));
  }

  try {
    const payload = verifyToken(header.slice('Bearer '.length));
    req.user = { id: payload.sub, email: payload.email, role: payload.role };
    next();
  } catch {
    next(unauthorized('Invalid or expired token. Please log in again.'));
  }
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (req.user?.role !== 'admin') {
    return next(forbidden('Admin privileges are required for this action.'));
  }
  next();
}
