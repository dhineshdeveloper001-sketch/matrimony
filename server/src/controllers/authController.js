import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import prisma from '../config/prisma.js';
import { env } from '../config/env.js';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
} from '../utils/jwt.js';
import {
  ConflictError,
  UnauthorizedError,
  NotFoundError,
  ForbiddenError,
} from '../utils/errors.js';
import { sendEmailOtp, verifyEmailOtp } from '../services/otpService.js';
import { verifyGoogleIdToken } from '../services/googleAuthService.js';
import { createNotification, notifyAllAdmins } from '../services/notificationService.js';

function normalizePhone(phone) {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return phone;
}

/**
 * Self-service deletion is a soft deactivation. If the member later signs in
 * with valid credentials, restore the account and its profile so paid members
 * do not lose access permanently by accident.
 */
async function restoreSelfDeletedAccount(user) {
  if (!user?.deletedAt) return user;
  const now = new Date();
  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { isActive: true, deletedAt: null },
    }),
    prisma.memberProfile.updateMany({
      where: { userId: user.id },
      data: { deletedAt: null, visibilityMode: 'MEMBERS_ONLY', lastActiveAt: now },
    }),
  ]);
  return { ...user, isActive: true, deletedAt: null };
}

function setRefreshCookie(res, refreshToken) {
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: env.nodeEnv === 'production' ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/api/auth',
  });
}

export async function register(req, res, next) {
  try {
    const {
      fullName,
      email,
      phone: rawPhone,
      password,
      registeringAs,
      parentName,
      parentRelationship,
      wardName,
      parentConsentGiven,
    } = req.body;

    const phone = normalizePhone(rawPhone);

    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [{ email }, { phone }],
      },
    });

    if (existingUser) {
      if (existingUser.deletedAt) {
        throw new ConflictError(
          'This email or mobile number belongs to a deactivated account. Sign in again to restore it, or contact the Church Administrator.'
        );
      }
      if (existingUser.email === email) {
        throw new ConflictError('An account with this email address already exists.');
      }
      throw new ConflictError('An account with this mobile number already exists.');
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const role = registeringAs === 'PARENT_GUARDIAN' ? 'PARENT_GUARDIAN' : 'MEMBER';

    const user = await prisma.user.create({
      data: {
        fullName,
        email,
        phone,
        passwordHash,
        role,
        registeringAs,
        parentName: registeringAs === 'PARENT_GUARDIAN' ? parentName : null,
        parentRelationship: registeringAs === 'PARENT_GUARDIAN' ? parentRelationship : null,
        wardName: registeringAs === 'PARENT_GUARDIAN' ? wardName : null,
        parentConsentGiven: registeringAs === 'PARENT_GUARDIAN' ? Boolean(parentConsentGiven) : false,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        registeringAs: true,
        isEmailVerified: true,
        isPhoneVerified: true,
        createdAt: true,
      },
    });

    if (registeringAs === 'PARENT_GUARDIAN' && parentConsentGiven) {
      await prisma.userConsent.create({
        data: {
          userId: user.id,
          consentType: 'PARENT_CONSENT',
          granted: true,
          ipAddress: req.ip,
        },
      });
    }

    let otpResult;
    try {
      otpResult = await sendEmailOtp({
        userId: user.id,
        email,
        purpose: 'EMAIL_VERIFY',
      });
    } catch (otpErr) {
      await prisma.user.delete({ where: { id: user.id } }).catch(() => {});
      throw otpErr;
    }

    const accessToken = signAccessToken({ sub: user.id, role: user.role });
    const familyId = uuidv4();
    const refreshToken = signRefreshToken({ sub: user.id, familyId });

    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        familyId,
        userAgent: req.get('user-agent') || null,
        ipAddress: req.ip,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    setRefreshCookie(res, refreshToken);

    await createNotification({
      userId: user.id,
      type: 'REGISTRATION_SUCCESS',
      title: 'Welcome to Grace Christian Matrimony',
      message: 'Your account has been created. Please verify your email and complete your matrimonial profile.',
      link: '/register/wizard',
      sendMail: false,
    });

    await notifyAllAdmins({
      type: 'ADMIN_NEW_REGISTRATION',
      title: 'New Member Registration',
      message: `${user.fullName} (${user.registeringAs}) has registered on the platform.`,
      link: '/admin/members',
    });

    return res.status(201).json({
      success: true,
      message: 'Registration successful. A verification code has been sent to your email.',
      data: {
        user,
        accessToken,
        otp: otpResult,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function verifyOtp(req, res, next) {
  try {
    const { target, purpose, otp } = req.body;
    const result = await verifyEmailOtp({ email: target, otp, purpose });
    return res.json({
      success: true,
      message: 'Email verified successfully.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function resendOtp(req, res, next) {
  try {
    const { target, purpose } = req.body;
    const email = target.toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      throw new NotFoundError('No account found for the provided email.');
    }

    const result = await sendEmailOtp({ userId: user.id, email, purpose });
    return res.json({
      success: true,
      message: 'A new verification code has been sent to your email.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { identifier, password } = req.body;
    const normalizedPhone = normalizePhone(identifier);
    const normalizedEmail = identifier.toLowerCase();

    let user = await prisma.user.findFirst({
      where: {
        OR: [{ email: normalizedEmail }, { phone: normalizedPhone }],
      },
    });

    if (!user) {
      throw new UnauthorizedError('Invalid credentials.');
    }

    if (user.isSuspended) {
      throw new ForbiddenError('Your account has been suspended. Please contact the Church Administrator.');
    }

    if (!user.passwordHash) {
      throw new UnauthorizedError('This account uses Google Sign-In. Please click "Continue with Google".');
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      throw new UnauthorizedError('Invalid credentials.');
    }

    if (user.deletedAt) {
      user = await restoreSelfDeletedAccount(user);
    } else if (!user.isActive) {
      throw new ForbiddenError(
        'Your account has been deactivated. Please contact the Church Administrator.'
      );
    }

    const accessToken = signAccessToken({ sub: user.id, role: user.role });
    const familyId = uuidv4();
    const refreshToken = signRefreshToken({ sub: user.id, familyId });

    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        familyId,
        userAgent: req.get('user-agent') || null,
        ipAddress: req.ip,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    setRefreshCookie(res, refreshToken);

    return res.json({
      success: true,
      message: 'Login successful',
      data: {
        user: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          phone: user.phone,
          role: user.role,
          registeringAs: user.registeringAs,
          isEmailVerified: user.isEmailVerified,
          isPhoneVerified: user.isPhoneVerified,
        },
        accessToken,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function refresh(req, res, next) {
  try {
    const token = req.cookies?.refreshToken || req.body?.refreshToken;
    if (!token) {
      throw new UnauthorizedError('Refresh token is missing');
    }

    let decoded;
    try {
      decoded = verifyRefreshToken(token);
    } catch {
      throw new UnauthorizedError('Invalid or expired refresh token');
    }

    const tokenHash = hashToken(token);
    const existing = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!existing) {
      throw new UnauthorizedError('Refresh token not recognized');
    }

    // Reuse detection: if a revoked token is presented, revoke entire family
    if (existing.isRevoked) {
      await prisma.refreshToken.updateMany({
        where: { familyId: existing.familyId },
        data: { isRevoked: true },
      });
      throw new UnauthorizedError('Refresh token reuse detected. Please log in again.');
    }

    if (existing.expiresAt < new Date()) {
      throw new UnauthorizedError('Refresh token expired');
    }

    const newRefreshToken = signRefreshToken({
      sub: existing.userId,
      familyId: existing.familyId,
    });
    const newTokenHash = hashToken(newRefreshToken);

    await prisma.$transaction([
      prisma.refreshToken.update({
        where: { id: existing.id },
        data: { isRevoked: true, replacedBy: newTokenHash },
      }),
      prisma.refreshToken.create({
        data: {
          userId: existing.userId,
          tokenHash: newTokenHash,
          familyId: existing.familyId,
          userAgent: req.get('user-agent') || null,
          ipAddress: req.ip,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      }),
    ]);

    const accessToken = signAccessToken({
      sub: existing.user.id,
      role: existing.user.role,
    });

    setRefreshCookie(res, newRefreshToken);

    return res.json({
      success: true,
      data: { accessToken },
    });
  } catch (err) {
    return next(err);
  }
}

export async function logout(req, res, next) {
  try {
    const token = req.cookies?.refreshToken;
    if (token) {
      await prisma.refreshToken.updateMany({
        where: { tokenHash: hashToken(token) },
        data: { isRevoked: true },
      });
    }
    res.clearCookie('refreshToken', {
      path: '/api/auth',
      httpOnly: true,
      secure: env.nodeEnv === 'production',
      sameSite: env.nodeEnv === 'production' ? 'none' : 'lax',
    });
    return res.json({ success: true, message: 'Logged out successfully' });
  } catch (err) {
    return next(err);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    const { email } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });

    // Deactivated (self-deleted) accounts can still recover their password.
    // Signing in afterwards restores the account and profile.
    if (user) {
      await sendEmailOtp({
        userId: user.id,
        email,
        purpose: 'PASSWORD_RESET',
      });
    }

    return res.json({
      success: true,
      message: 'If an account exists with this email, a password reset code has been sent.',
    });
  } catch (err) {
    return next(err);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const { email, otp, newPassword } = req.body;
    await verifyEmailOtp({ email, otp, purpose: 'PASSWORD_RESET' });

    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user) {
      throw new NotFoundError('Account not found.');
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { passwordHash },
      }),
      prisma.refreshToken.updateMany({
        where: { userId: user.id },
        data: { isRevoked: true },
      }),
    ]);

    return res.json({
      success: true,
      message: 'Password has been reset successfully. Please log in with your new password.',
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMe(req, res, next) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        registeringAs: true,
        parentName: true,
        parentRelationship: true,
        wardName: true,
        isEmailVerified: true,
        isPhoneVerified: true,
        createdAt: true,
        profile: {
          select: {
            id: true,
            matrimonyId: true,
            profileStatus: true,
            submittedAt: true,
            completionPercentage: true,
            isPastorVerified: true,
            isIdVerified: true,
            isChurchVerified: true,
          },
        },
        memberships: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    const hasCompletedRegistration = Boolean(
      user?.profile && user.profile.profileStatus !== 'DRAFT' && user.profile.submittedAt
    );

    return res.json({
      success: true,
      data: user ? { ...user, hasCompletedRegistration } : null,
    });
  } catch (err) {
    return next(err);
  }
}

export async function googleAuth(req, res, next) {
  try {
    const { credential } = req.body;
    const { googleId, email, fullName } = await verifyGoogleIdToken(credential);

    let user = await prisma.user.findFirst({
      where: {
        OR: [{ googleId }, { email }],
      },
      include: {
        profile: {
          select: {
            id: true,
            matrimonyId: true,
            profileStatus: true,
            submittedAt: true,
            completionPercentage: true,
          },
        },
      },
    });

    let isNewUser = false;

    if (user) {
      if (user.isSuspended) {
        throw new ForbiddenError('Your account has been suspended. Please contact the Church Administrator.');
      }

      if (user.deletedAt) {
        user = await restoreSelfDeletedAccount(user);
      } else if (!user.isActive) {
        throw new ForbiddenError(
          'Your account has been deactivated. Please contact the Church Administrator.'
        );
      }

      if (user.googleId && user.googleId !== googleId) {
        throw new ConflictError('This email is already linked to a different Google account.');
      }

      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          googleId: user.googleId || googleId,
          isEmailVerified: true,
          lastLoginAt: new Date(),
        },
        include: {
          profile: {
            select: {
              id: true,
              matrimonyId: true,
              profileStatus: true,
              submittedAt: true,
              completionPercentage: true,
            },
          },
        },
      });
    } else {
      isNewUser = true;
      user = await prisma.user.create({
        data: {
          email,
          fullName,
          googleId,
          authProvider: 'GOOGLE',
          role: 'MEMBER',
          isEmailVerified: true,
          lastLoginAt: new Date(),
        },
        include: {
          profile: {
            select: {
              id: true,
              matrimonyId: true,
              profileStatus: true,
              submittedAt: true,
              completionPercentage: true,
            },
          },
        },
      });
    }

    const accessToken = signAccessToken({ sub: user.id, role: user.role });
    const familyId = uuidv4();
    const refreshToken = signRefreshToken({ sub: user.id, familyId });

    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        familyId,
        userAgent: req.get('user-agent') || null,
        ipAddress: req.ip,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    setRefreshCookie(res, refreshToken);

    const hasCompletedRegistration = Boolean(
      user.profile && user.profile.profileStatus !== 'DRAFT' && user.profile.submittedAt
    );

    return res.status(isNewUser ? 201 : 200).json({
      success: true,
      message: isNewUser ? 'Google account connected.' : 'Signed in with Google.',
      data: {
        user: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          phone: user.phone,
          role: user.role,
          isEmailVerified: user.isEmailVerified,
          profile: user.profile,
          hasCompletedRegistration,
        },
        accessToken,
        hasCompletedRegistration,
        isNewUser,
      },
    });
  } catch (err) {
    return next(err);
  }
}
