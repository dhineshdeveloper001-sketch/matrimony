import { verifyAccessToken } from '../utils/jwt.js';
import { UnauthorizedError, ForbiddenError } from '../utils/errors.js';
import { env } from '../config/env.js';
import prisma from '../config/prisma.js';

// A very short cache avoids a database round-trip for the burst of API calls
// made by a single page load. Suspensions/deactivations still take effect
// within a few seconds, and the JWT itself is verified on every request.
const AUTH_CACHE_TTL_MS = 10_000;
const AUTH_CACHE_MAX_ENTRIES = 1000;
const authCache = new Map();
const membershipCache = new Map();

function readCachedUser(token) {
  if (env.nodeEnv === 'test') return null;
  const entry = authCache.get(token);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    authCache.delete(token);
    return null;
  }
  return entry.user;
}

function cacheUser(token, user) {
  if (env.nodeEnv === 'test') return;
  authCache.set(token, { user, expiresAt: Date.now() + AUTH_CACHE_TTL_MS });
  if (authCache.size > AUTH_CACHE_MAX_ENTRIES) {
    authCache.delete(authCache.keys().next().value);
  }
}

function readCachedMembership(userId) {
  if (env.nodeEnv === 'test') return null;
  const entry = membershipCache.get(userId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now() || !entry.membership.expiryDate || entry.membership.expiryDate <= new Date()) {
    membershipCache.delete(userId);
    return null;
  }
  return entry.membership;
}

function cacheMembership(userId, membership) {
  if (env.nodeEnv === 'test') return;
  membershipCache.set(userId, {
    membership,
    expiresAt: Date.now() + AUTH_CACHE_TTL_MS,
  });
  if (membershipCache.size > AUTH_CACHE_MAX_ENTRIES) {
    membershipCache.delete(membershipCache.keys().next().value);
  }
}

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
    const cachedUser = readCachedUser(token);
    if (cachedUser) {
      req.user = cachedUser;
      return next();
    }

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

    cacheUser(token, user);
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

    let activeMembership = readCachedMembership(req.user.id);
    if (!activeMembership) {
      activeMembership = await prisma.membership.findFirst({
        where: {
          userId: req.user.id,
          status: 'ACTIVE',
          expiryDate: { gt: new Date() },
        },
        select: { id: true, expiryDate: true },
      });
      if (activeMembership) cacheMembership(req.user.id, activeMembership);
    }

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
