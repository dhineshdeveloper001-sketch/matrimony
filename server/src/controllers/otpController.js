import { z } from 'zod';
import prisma from '../config/prisma.js';
import { sendEmailOtp, verifyEmailOtp } from '../services/otpService.js';

export const sendEmailOtpSchema = z.object({
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
});

export const verifyEmailOtpSchema = z.object({
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit number'),
});

export async function handleSendEmailOtp(req, res, next) {
  try {
    const { email } = req.body;
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    const result = await sendEmailOtp({
      email,
      purpose: 'EMAIL_VERIFY',
      userId: user?.id || null,
    });

    return res.json({
      success: true,
      message: 'Verification code sent to your email.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function handleVerifyEmailOtp(req, res, next) {
  try {
    const { email, otp } = req.body;
    const result = await verifyEmailOtp({
      email,
      otp,
      purpose: 'EMAIL_VERIFY',
    });

    return res.json({
      success: true,
      message: 'Email verified successfully.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}
