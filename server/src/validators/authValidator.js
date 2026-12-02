import { z } from 'zod';

const phoneRegex = /^(\+91)?[6-9]\d{9}$/;

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required').max(120),
    email: z.string().trim().email('Valid email address is required').toLowerCase(),
    phone: z.string().trim().regex(phoneRegex, 'Enter a valid 10-digit Indian mobile number'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(100)
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
    confirmPassword: z.string(),
    registeringAs: z.enum(['BRIDE', 'GROOM', 'PARENT_GUARDIAN']),
    parentName: z.string().trim().optional(),
    parentRelationship: z.string().trim().optional(),
    wardName: z.string().trim().optional(),
    parentConsentGiven: z.boolean().optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })
  .refine(
    (data) => {
      if (data.registeringAs === 'PARENT_GUARDIAN') {
        return (
          Boolean(data.parentName) &&
          Boolean(data.parentRelationship) &&
          Boolean(data.wardName) &&
          data.parentConsentGiven === true
        );
      }
      return true;
    },
    {
      message: 'Parent/Guardian name, relationship, ward name, and consent are required',
      path: ['parentConsentGiven'],
    }
  );

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'Email or mobile number is required'),
  password: z.string().min(1, 'Password is required'),
});

export const verifyOtpSchema = z.object({
  target: z.string().trim().min(3),
  purpose: z.enum(['MOBILE_VERIFY', 'EMAIL_VERIFY', 'PASSWORD_RESET']),
  otp: z.string().trim().length(6, 'OTP must be 6 digits'),
});

export const resendOtpSchema = z.object({
  target: z.string().trim().min(3),
  purpose: z.enum(['MOBILE_VERIFY', 'EMAIL_VERIFY', 'PASSWORD_RESET']),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
});

export const resetPasswordSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  otp: z.string().trim().length(6, 'OTP must be 6 digits'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});
