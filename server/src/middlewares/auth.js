import { verifyAccessToken } from '../utils/jwt.js';
import { UnauthorizedError, ForbiddenError } from '../utils/errors.js';
import prisma from '../config/prisma.js';

export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    const token =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7)
        : req.cookies?.accessToken;

    if (!token) {
      throw new UnauthorizedError('Access token is missing');
    }

    const decoded = verifyAccessToken(token);
    const user = await prisma.user.findUnique({
      where: { id: decoded.sub },
      select: {
        id: true,
        email: true,
        phone: true,
        fullName: true,
        role: true,
        registeringAs: true,
        isEmailVerified: true,
        isPhoneVerified: true,
        isActive: true,
        isSuspended: true,
        deletedAt: true,
      },
    });

    if (!user || user.deletedAt || !user.isActive) {
      throw new UnauthorizedError('Account is inactive or no longer exists');
    }

    if (user.isSuspended) {
      throw new ForbiddenError('Your account has been suspended. Please contact the Church Administrator.');
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      return next(new UnauthorizedError('Invalid or expired access token'));
    }
    return next(err);
  }
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new UnauthorizedError());
    }
    if (!roles.includes(req.user.role)) {
      return next(new ForbiddenError('Insufficient role permissions'));
    }
    return next();
  };
}

export function requireAdmin(req, res, next) {
  return requireRole('PASTOR_ADMIN')(req, res, next);
}

export async function requireActiveMembership(req, _res, next) {
  try {
    if (!req.user) {
      return next(new UnauthorizedError());
    }
    if (req.user.role === 'PASTOR_ADMIN') {
      return next();
    }

    const activeMembership = await prisma.membership.findFirst({
      where: {
        userId: req.user.id,
        status: 'ACTIVE',
        expiryDate: { gt: new Date() },
      },
    });

    if (!activeMembership) {
      return next(
        new ForbiddenError(
          'An active, Pastor-approved membership is required to access this feature.'
        )
      );
    }

    req.membership = activeMembership;
    return next();
  } catch (err) {
    return next(err);
  }
}
