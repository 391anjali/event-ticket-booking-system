/**
 * Zod schemas for auth request bodies.
 * Parsed values replace req.body, so controllers receive trusted data.
 */
import { z } from 'zod';

export const registerSchema = z.object({
  name: z
    .string({ required_error: 'name is required' })
    .trim()
    .min(1, 'name is required')
    .max(100, 'name must be at most 100 characters'),
  email: z
    .string({ required_error: 'email is required' })
    .trim()
    .toLowerCase()
    .email('A valid email is required'),
  password: z
    .string({ required_error: 'password is required' })
    .min(8, 'password must be at least 8 characters')
    .max(72, 'password must be at most 72 characters'),
});

export const loginSchema = z.object({
  email: z
    .string({ required_error: 'email is required' })
    .trim()
    .toLowerCase()
    .email('A valid email is required'),
  password: z.string({ required_error: 'password is required' }).min(1, 'password is required'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
