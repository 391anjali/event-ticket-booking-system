/**
 * Auth controllers: thin HTTP adapters over the auth service.
 */
import type { Request, Response } from 'express';
import * as authService from './auth.service';
import type { LoginInput, RegisterInput } from './auth.schema';

/** POST /api/auth/register */
export async function register(req: Request, res: Response): Promise<void> {
  const session = await authService.register(req.body as RegisterInput);
  res.status(201).json(session);
}

/** POST /api/auth/login */
export async function login(req: Request, res: Response): Promise<void> {
  const session = await authService.login(req.body as LoginInput);
  res.json(session);
}
