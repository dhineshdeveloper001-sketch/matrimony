import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

const mockVerifyGoogleIdToken = vi.hoisted(() => vi.fn());
const mockPrisma = vi.hoisted(() => {
  const store = { users: [] };
  return {
    _store: store,
    user: {
      findFirst: vi.fn(({ where }) => {
        const match = store.users.find((u) => {
          if (where.OR) {
            return where.OR.some(
              (cond) => (cond.googleId && u.googleId === cond.googleId) || (cond.email && u.email === cond.email)
            );
          }
          return false;
        });
        return Promise.resolve(match || null);
      }),
      create: vi.fn(({ data }) => {
        const row = {
          id: `user-${store.users.length + 1}`,
          role: 'MEMBER',
          isActive: true,
          isSuspended: false,
          deletedAt: null,
          profile: null,
          ...data,
        };
        store.users.push(row);
        return Promise.resolve(row);
      }),
      update: vi.fn(({ where, data }) => {
        const idx = store.users.findIndex((u) => u.id === where.id);
        if (idx >= 0) {
          store.users[idx] = { ...store.users[idx], ...data };
          return Promise.resolve(store.users[idx]);
        }
        return Promise.resolve(null);
      }),
    },
    memberProfile: {
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    refreshToken: {
      create: vi.fn().mockResolvedValue({ id: 'rt-1' }),
    },
    $transaction: vi.fn((operations) => Promise.all(operations)),
  };
});

vi.mock('../src/config/prisma.js', () => ({
  default: mockPrisma,
  prisma: mockPrisma,
}));

vi.mock('../src/services/googleAuthService.js', () => ({
  verifyGoogleIdToken: mockVerifyGoogleIdToken,
}));

import app from '../src/app.js';

describe('Google OAuth Authentication Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma._store.users = [];
  });

  it('creates a new Google user with hasCompletedRegistration=false', async () => {
    mockVerifyGoogleIdToken.mockResolvedValue({
      googleId: 'google-sub-123',
      email: 'newbride@example.com',
      fullName: 'Grace Mary',
    });

    const res = await request(app)
      .post('/api/auth/google')
      .send({ credential: 'valid_google_token' });

    expect(res.status).toBe(201);
    expect(res.body.data.isNewUser).toBe(true);
    expect(res.body.data.hasCompletedRegistration).toBe(false);
    expect(res.body.data.user.email).toBe('newbride@example.com');
    expect(res.body.data.accessToken).toBeTruthy();
  });

  it('links Google ID to existing email account without creating duplicate and returns hasCompletedRegistration=true when profile submitted', async () => {
    mockPrisma._store.users.push({
      id: 'existing-1',
      email: 'returning@example.com',
      fullName: 'Returning Groom',
      googleId: null,
      role: 'MEMBER',
      isActive: true,
      isSuspended: false,
      deletedAt: null,
      profile: {
        id: 'prof-1',
        matrimonyId: 'CM2026-100001',
        profileStatus: 'APPROVED',
        submittedAt: new Date(),
        completionPercentage: 100,
      },
    });

    mockVerifyGoogleIdToken.mockResolvedValue({
      googleId: 'google-sub-999',
      email: 'returning@example.com',
      fullName: 'Returning Groom',
    });

    const res = await request(app)
      .post('/api/auth/google')
      .send({ credential: 'valid_google_token' });

    expect(res.status).toBe(200);
    expect(res.body.data.isNewUser).toBe(false);
    expect(res.body.data.hasCompletedRegistration).toBe(true);
    expect(mockPrisma._store.users.length).toBe(1);
    expect(mockPrisma._store.users[0].googleId).toBe('google-sub-999');
  });

  it('returns hasCompletedRegistration=false for Google user with DRAFT profile', async () => {
    mockPrisma._store.users.push({
      id: 'draft-1',
      email: 'draft@example.com',
      fullName: 'Draft Member',
      googleId: 'google-sub-draft',
      role: 'MEMBER',
      isActive: true,
      isSuspended: false,
      deletedAt: null,
      profile: {
        id: 'prof-draft',
        matrimonyId: 'CM2026-100002',
        profileStatus: 'DRAFT',
        submittedAt: null,
        completionPercentage: 40,
      },
    });

    mockVerifyGoogleIdToken.mockResolvedValue({
      googleId: 'google-sub-draft',
      email: 'draft@example.com',
      fullName: 'Draft Member',
    });

    const res = await request(app)
      .post('/api/auth/google')
      .send({ credential: 'valid_google_token' });

    expect(res.status).toBe(200);
    expect(res.body.data.hasCompletedRegistration).toBe(false);
  });

  it('restores a self-deleted Google account when the member signs in again', async () => {
    mockPrisma._store.users.push({
      id: 'deleted-google-1',
      email: 'deletedgoogle@example.com',
      fullName: 'Deleted Google Member',
      googleId: 'google-sub-deleted',
      role: 'MEMBER',
      isActive: false,
      isSuspended: false,
      deletedAt: new Date(),
      profile: {
        id: 'prof-deleted',
        matrimonyId: 'CM2026-100003',
        profileStatus: 'APPROVED',
        submittedAt: new Date(),
        completionPercentage: 100,
      },
    });

    mockVerifyGoogleIdToken.mockResolvedValue({
      googleId: 'google-sub-deleted',
      email: 'deletedgoogle@example.com',
      fullName: 'Deleted Google Member',
    });

    const res = await request(app)
      .post('/api/auth/google')
      .send({ credential: 'valid_google_token' });

    expect(res.status).toBe(200);
    expect(mockPrisma._store.users[0].isActive).toBe(true);
    expect(mockPrisma._store.users[0].deletedAt).toBeNull();
    expect(res.body.data.hasCompletedRegistration).toBe(true);
  });

  it('rejects invalid Google ID token with 401', async () => {
    const err = new Error('Invalid or expired Google credential.');
    err.statusCode = 401;
    err.isOperational = true;
    mockVerifyGoogleIdToken.mockRejectedValue(err);

    const res = await request(app)
      .post('/api/auth/google')
      .send({ credential: 'tampered_token' });

    expect(res.status).toBe(401);
  });
});
