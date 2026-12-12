/**
 * Zod-powered request validation middleware.
 *
 * On success the parsed (and coerced/stripped) value replaces `req.body` /
 * `req.query`, so downstream handlers work with trusted, typed data.
 * On failure the first zod issue becomes a 400 with a clear message.
 */
import type { NextFunction, Request, Response } from 'express';
import type { z } from 'zod';
import { badRequest } from '../lib/httpError';

function firstIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return 'Invalid request';
  const where = issue.path.length > 0 ? `${issue.path.join('.')}: ` : '';
  return `${where}${issue.message}`;
}

export const validateBody =
  <S extends z.ZodTypeAny>(schema: S) =>
  (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) return next(badRequest(firstIssue(result.error)));
    req.body = result.data;
    next();
  };

export const validateQuery =
  <S extends z.ZodTypeAny>(schema: S) =>
  (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.query);
    if (!result.success) return next(badRequest(firstIssue(result.error)));
    // Express 5 exposes req.query as a getter, so the parsed value is
    // attached to res.locals for the controller to consume.
    res.locals.query = result.data;
    next();
  };
