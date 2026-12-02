import crypto from 'crypto';
import prisma from '../config/prisma.js';
import { env } from '../config/env.js';
import { AppError, ValidationError } from '../utils/errors.js';
import { buildOtpEmailTemplate, sendEmail } from './emailService.js';

export function generateSecureOtp(length = env.otpLength) {
  let otp = '';
  for (let i = 0; i < length; i += 1) {
    otp += String(crypto.randomInt(0, 10));
  }
  return otp;
}

export function hashOtp(email, otp) {
  return crypto
    .createHmac('sha256', env.jwtAccessSecret)
    .update(`${email.trim().toLowerCase()}:${otp}`)
    .digest('hex');
}

export function verifyOtpHash(email, otp, storedHash) {
  const candidateHash = hashOtp(email, otp);
  const candidateBuf = Buffer.from(candidateHash, 'hex');
  const storedBuf = Buffer.from(storedHash, 'hex');
  if (candidateBuf.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(candidateBuf, storedBuf);
}

export async function cleanupExpiredOtps() {
  return prisma.otpVerification.deleteMany({
    where: {
      expiresAt: { lt: new Date() },
    },
  });
}

export async function sendEmailOtp({ email, purpose = 'EMAIL_VERIFY', userId = null }) {
  const normalizedEmail = email.trim().toLowerCase();
  const now = new Date();

  await cleanupExpiredOtps();

  // Check 60-second resend cooldown
  const recentOtp = await prisma.otpVerification.findFirst({
    where: {
      target: normalizedEmail,
      purpose,
    },
    orderBy: { lastSentAt: 'desc' },
  });

  if (recentOtp) {
    const elapsedSeconds = Math.floor((now.getTime() - new Date(recentOtp.lastSentAt).getTime()) / 1000);
    if (elapsedSeconds < env.otpResendCooldownSeconds) {
      const retryAfter = env.otpResendCooldownSeconds - elapsedSeconds;
      throw new AppError(
        `Please wait ${retryAfter} seconds before requesting another OTP.`,
        429,
        'OTP_COOLDOWN',
        { retryAfter }
      );
    }
  }

  // Generate OTP and send via Resend BEFORE persisting/invalidating
  const otp = generateSecureOtp(env.otpLength);
  const otpHash = hashOtp(normalizedEmail, otp);
  const expiresAt = new Date(now.getTime() + env.otpExpiryMinutes * 60 * 1000);

  const subject =
    purpose === 'PASSWORD_RESET'
      ? 'Password Reset Code - Grace Christian Matrimony'
      : 'Verify Your Email - Grace Christian Matrimony';

  const { html, text } = buildOtpEmailTemplate({
    otp,
    expiryMinutes: env.otpExpiryMinutes,
  });

  const emailResult = await sendEmail({
    to: normalizedEmail,
    subject,
    html,
    text,
  });

  // Invalidate previous unused OTPs and store new hashed OTP
  await prisma.$transaction([
    prisma.otpVerification.updateMany({
      where: {
        target: normalizedEmail,
        purpose,
        isUsed: false,
      },
      data: { isUsed: true },
    }),
    prisma.otpVerification.create({
      data: {
        userId,
        target: normalizedEmail,
        purpose,
        otpHash,
        lastSentAt: now,
        expiresAt,
      },
    }),
  ]);

  return {
    emailId: emailResult.id,
    expiresInSeconds: env.otpExpiryMinutes * 60,
    cooldownSeconds: env.otpResendCooldownSeconds,
  };
}

export async function verifyEmailOtp({ email, otp, purpose = 'EMAIL_VERIFY' }) {
  const normalizedEmail = email.trim().toLowerCase();
  const now = new Date();

  const record = await prisma.otpVerification.findFirst({
    where: {
      target: normalizedEmail,
      purpose,
      isUsed: false,
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!record) {
    throw new ValidationError('No active OTP found. Please request a new verification code.');
  }

  if (new Date(record.expiresAt) <= now) {
    await prisma.otpVerification.update({
      where: { id: record.id },
      data: { isUsed: true },
    });
    throw new ValidationError('Verification code has expired. Please request a new one.');
  }

  if (record.attempts >= env.otpMaxAttempts) {
    await prisma.otpVerification.update({
      where: { id: record.id },
      data: { isUsed: true },
    });
    throw new ValidationError('Maximum verification attempts exceeded. Please request a new OTP.');
  }

  const isMatch = verifyOtpHash(normalizedEmail, otp.trim(), record.otpHash);
  if (!isMatch) {
    const updated = await prisma.otpVerification.update({
      where: { id: record.id },
      data: { attempts: { increment: 1 } },
    });
    const remaining = Math.max(0, env.otpMaxAttempts - updated.attempts);
    throw new ValidationError(
      remaining > 0
        ? `Invalid verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
        : 'Maximum verification attempts exceeded. Please request a new OTP.'
    );
  }

  const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });

  await prisma.$transaction([
    prisma.otpVerification.update({
      where: { id: record.id },
      data: { isUsed: true, verifiedAt: now },
    }),
    ...(user && purpose === 'EMAIL_VERIFY'
      ? [
          prisma.user.update({
            where: { id: user.id },
            data: { isEmailVerified: true },
          }),
        ]
      : []),
  ]);

  return {
    verified: true,
    email: normalizedEmail,
    verifiedAt: now,
  };
}
