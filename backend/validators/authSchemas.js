'use strict';
const { z } = require('zod');

// bcrypt only uses the first 72 bytes, so longer passwords add nothing and can mislead.
const password = z
  .string({ required_error: 'Password is required' })
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), 'Password must include a letter and a number');

const email = z
  .string({ required_error: 'Email is required' })
  .trim()
  .toLowerCase()
  .email('Enter a valid email address')
  .max(254);

const name = z
  .string({ required_error: 'Name is required' })
  .trim()
  .min(2, 'Name must be at least 2 characters')
  .max(80, 'Name must be at most 80 characters');

const registerSchema = z.object({ name, email, password });

// For login we do not apply password strength rules: we only check it was provided.
const loginSchema = z.object({
  email,
  password: z.string({ required_error: 'Password is required' }).min(1, 'Password is required').max(200),
});

const updateProfileSchema = z
  .object({
    name: name.optional(),
    currency: z.string().trim().toUpperCase().length(3, 'Currency must be a 3-letter code').optional(),
  })
  .refine((v) => v.name !== undefined || v.currency !== undefined, 'Provide a name or currency to update');

const changePasswordSchema = z.object({
  currentPassword: z.string({ required_error: 'Current password is required' }).min(1, 'Current password is required'),
  newPassword: password,
});

module.exports = { registerSchema, loginSchema, updateProfileSchema, changePasswordSchema };
