/**
 * Auth routes: POST /api/auth/register, POST /api/auth/login
 */
import { Router } from 'express';
import * as authController from './auth.controller';
import { loginSchema, registerSchema } from './auth.schema';
import { validateBody } from '../../middleware/validate';

export const authRouter = Router();

authRouter.post('/register', validateBody(registerSchema), authController.register);
authRouter.post('/login', validateBody(loginSchema), authController.login);
