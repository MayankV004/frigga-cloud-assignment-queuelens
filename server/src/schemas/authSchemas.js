import { z } from 'zod';

function hasAtLeastTwoCharacterClasses(value) {
  let classes = 0;
  if (/[a-z]/.test(value)) classes += 1;
  if (/[A-Z]/.test(value)) classes += 1;
  if (/[0-9]/.test(value)) classes += 1;
  if (/[^A-Za-z0-9]/.test(value)) classes += 1;
  return classes >= 2;
}

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, 'Email must be at most 254 characters.')
  .email('Valid email address is required.');

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters.')
      .max(80, 'Name must be at most 80 characters.'),
    email: emailSchema,
    password: z
      .string()
      .min(10, 'Password must be at least 10 characters.')
      .max(72, 'Password must be at most 72 characters.')
      .refine(
        hasAtLeastTwoCharacterClasses,
        'Password must include at least two of: lowercase, uppercase, digit, or symbol.'
      ),
  })
  .strict();

export const loginSchema = z
  .object({
    email: emailSchema,
    password: z
      .string()
      .min(1, 'Password is required.')
      .max(72, 'Password must be at most 72 characters.'),
  })
  .strict();
