import { z } from 'zod';

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter a valid work email address.'));

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password.'),
  next: z.string().optional(),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(10, 'Password must be at least 10 characters.')
      .regex(/[a-z]/, 'Include at least one lowercase letter.')
      .regex(/[A-Z]/, 'Include at least one uppercase letter.')
      .regex(/[0-9]/, 'Include at least one number.'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const acceptInviteSchema = z
  .object({
    token: z.string().min(20, 'Invalid invitation link.'),
    fullName: z.string().trim().min(2, 'Enter your full name.').max(120),
    displayName: z.string().trim().max(60).optional(),
    password: z
      .string()
      .min(10, 'Password must be at least 10 characters.')
      .regex(/[a-z]/, 'Include at least one lowercase letter.')
      .regex(/[A-Z]/, 'Include at least one uppercase letter.')
      .regex(/[0-9]/, 'Include at least one number.'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const resetPasswordWithTokenSchema = z
  .object({
    token: z.string().min(20, 'Invalid password reset link.'),
    password: z
      .string()
      .min(10, 'Password must be at least 10 characters.')
      .regex(/[a-z]/, 'Include at least one lowercase letter.')
      .regex(/[A-Z]/, 'Include at least one uppercase letter.')
      .regex(/[0-9]/, 'Include at least one number.'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type ResetPasswordWithTokenInput = z.infer<typeof resetPasswordWithTokenSchema>;
export type AcceptInviteInput = z.infer<typeof acceptInviteSchema>;
