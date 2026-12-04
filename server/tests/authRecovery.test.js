import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';

const mockPrisma = vi.hoisted(() => {
  const store = { users: [], profiles: [] };
  return {
    _store: store,
    user: {
      findFirst: vi.fn(({ where }) => {
        const match = store.users.find((u) => {
          if (!where.OR) return false;
          return where.OR.some(
            (cond) =>
              (cond.email && u.email === cond.email) ||
              (cond.phone && u.phone === cond.phone)
          );
        });
        return Promise.resolve(match ? { ...match } : null);
      }),
      update: vi.fn(({ where, data }) => {
        const idx = store.users.findIndex((u) => u.id === where.id);
        if (idx < 0) return Promise.resolve(null);
        store.users[idx] = { ...store.users[idx], ...data };
        return Promise.resolve(store.users[idx]);
      }),
    },
    memberProfile: {
      updateMany: vi.fn(({ where, data }) => {
        let count = 0;
        store.profiles = store.profiles.map((p) => {
          if (p.userId !== where.userId) return p;
          count += 1;
          return { ...p, ...data };
        });
        return Promise.resolve({ count });
      }),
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

import app from '../src/app.js';

describe('Self-deleted account recovery', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma._store.users = [];
    mockPrisma._store.profiles = [];
  });

  it('restores a self-deleted account and profile after a valid password login', async () => {
    const passwordHash = await bcrypt.hash('Secret@123', 4);
    mockPrisma._store.users.push({
      id: 'deleted-user',
      fullName: 'Deleted Member',
      email: 'deleted@example.com',
      phone: '+919876543210',
      passwordHash,
      role: 'MEMBER',
      registerAs: 'BRIDE',
      isActive: false,
      isSuspended: false,
      isEmailVerified: true,
      isPhoneVerified: true,
      deletedAt: new Date(),
    });
    mockPrisma._store.profiles.push({
      id: 'profile-1',
      userId: 'deleted-user',
      profileStatus: 'APPROVED',
      visibilityMode: 'HIDDEN',
      deletedAt: new Date(),
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ identifier: 'deleted@example.com', password: 'Secret@123' });

    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toBeTruthy();
    expect(mockPrisma._store.users[0].isActive).toBe(true);
    expect(mockPrisma._store.users[0].deletedAt).toBeNull();
    expect(mockPrisma._store.profiles[0].deletedAt).toBeNull();
    expect(mockPrisma._store.profiles[0].visibilityMode).toBe('MEMBERS_ONLY');
  });

  it('still rejects an admin-deactivated account', async () => {
    const passwordHash = await bcrypt.hash('Secret@123', 4);
    mockPrisma._store.users.push({
      id: 'inactive-user',
      fullName: 'Inactive Member',
      email: 'inactive@example.com',
      phone: '+919876543211',
      passwordHash,
      role: 'MEMBER',
      isActive: false,
      isSuspended: false,
      isEmailVerified: true,
      isPhoneVerified: true,
      deletedAt: null,
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ identifier: 'inactive@example.com', password: 'Secret@123' });

    expect(res.status).toBe(403);
    expect(mockPrisma._store.users[0].isActive).toBe(false);
  });

  it('rejects an invalid password for a self-deleted account without restoring it', async () => {
    const passwordHash = await bcrypt.hash('Secret@123', 4);
    mockPrisma._store.users.push({
      id: 'deleted-user-2',
      fullName: 'Deleted Member',
      email: 'deleted2@example.com',
      phone: '+919876543212',
      passwordHash,
      role: 'MEMBER',
      isActive: false,
      isSuspended: false,
      isEmailVerified: true,
      isPhoneVerified: true,
      deletedAt: new Date(),
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ identifier: 'deleted2@example.com', password: 'WrongPassword' });

    expect(res.status).toBe(401);
    expect(mockPrisma._store.users[0].isActive).toBe(false);
    expect(mockPrisma._store.users[0].deletedAt).not.toBeNull();
  });
});
