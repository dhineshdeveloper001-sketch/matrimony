import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { signAccessToken } from '../src/utils/jwt.js';

const mockEnv = vi.hoisted(() => ({
  nodeEnv: 'production',
  port: 5000,
  clientUrl: 'http://localhost:5173',
  allowedOrigins: ['http://localhost:5173', 'http://localhost:5174'],
  jwtAccessSecret: 'test_access_secret_32_chars_minimum',
  jwtRefreshSecret: 'test_refresh_secret_32_chars_minimum',
  jwtAccessExpiresIn: '15m',
  jwtRefreshExpiresIn: '7d',
  cookieSecret: 'test_cookie_secret',
  privateUploadDir: './private_uploads',
  publicUploadDir: './public_uploads',
  annualMembershipAmountInr: 1000,
  annualMembershipDays: 365,
}));

const mockPrisma = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
  },
  memberProfile: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    findMany: vi.fn().mockResolvedValue([]),
    count: vi.fn().mockResolvedValue(0),
  },
  blockedUser: { findMany: vi.fn().mockResolvedValue([]), findFirst: vi.fn() },
  membership: {
    count: vi.fn().mockResolvedValue(0),
    findFirst: vi.fn().mockResolvedValue({
      id: 'membership-1',
      userId: 'member-1',
      status: 'ACTIVE',
      expiryDate: new Date(Date.now() + 86400000),
    }),
  },
  paymentTransaction: {
    count: vi.fn().mockResolvedValue(0),
    aggregate: vi.fn().mockResolvedValue({ _sum: { amountInr: 0 } }),
  },
  spiritualDetails: { groupBy: vi.fn().mockResolvedValue([]) },
  profileReport: { count: vi.fn().mockResolvedValue(0) },
  interest: {
    count: vi.fn().mockResolvedValue(0),
    groupBy: vi.fn().mockResolvedValue([]),
    findMany: vi.fn().mockResolvedValue([]),
    findFirst: vi.fn(),
  },
  match: { findMany: vi.fn().mockResolvedValue([]) },
  adminAuditLog: { create: vi.fn() },
}));

vi.mock('../src/config/env.js', () => ({ env: mockEnv }));
vi.mock('../src/config/prisma.js', () => ({ default: mockPrisma, prisma: mockPrisma }));

import app from '../src/app.js';

describe('Single-Service Production, Profile, Search & Admin Checks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('serves React index.html for frontend routes (/) and (/dashboard) in production', async () => {
    const rootRes = await request(app).get('/');
    expect(rootRes.status).toBe(200);
    expect(rootRes.headers['content-type']).toContain('text/html');

    const spaRes = await request(app).get('/dashboard');
    expect(spaRes.status).toBe(200);
    expect(spaRes.headers['content-type']).toContain('text/html');
  });

  it('never returns index.html for missing API endpoints (/api/nonexistent -> 404 JSON)', async () => {
    const res = await request(app).get('/api/nonexistent');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe('ROUTE_NOT_FOUND');
  });

  it('creates/updates member profile via PUT /api/profiles/me', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'member-1',
      email: 'member@example.com',
      phone: '+919876543210',
      fullName: 'Rachel Thomas',
      role: 'MEMBER',
      isActive: true,
      isSuspended: false,
      deletedAt: null,
    });

    const createdProfile = {
      id: 'prof-1',
      userId: 'member-1',
      matrimonyId: 'CM2026-123456',
      fullName: 'Rachel Thomas',
      displayName: 'Rachel T.',
      gender: 'FEMALE',
      dateOfBirth: new Date('1999-05-15'),
      heightCm: 162,
      maritalStatus: 'NEVER_MARRIED',
      motherTongue: 'Tamil',
      nativePlace: 'Chennai',
      currentLocation: 'Chennai',
      district: 'Chennai',
      state: 'Tamil Nadu',
      country: 'India',
      nationality: 'Indian',
      aboutMe: 'Faithful Christian seeking a God-fearing life partner.',
      photos: [],
    };

    mockPrisma.memberProfile.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(createdProfile);
    mockPrisma.memberProfile.create.mockResolvedValue(createdProfile);
    mockPrisma.memberProfile.update.mockResolvedValue(createdProfile);

    const token = signAccessToken({ sub: 'member-1', role: 'MEMBER' });
    const res = await request(app)
      .put('/api/profiles/me')
      .set('Authorization', `Bearer ${token}`)
      .send({
        basic: {
          fullName: 'Rachel Thomas',
          gender: 'FEMALE',
          dateOfBirth: '1999-05-15',
          heightCm: 162,
          maritalStatus: 'NEVER_MARRIED',
          motherTongue: 'Tamil',
          nativePlace: 'Chennai',
          currentLocation: 'Chennai',
          district: 'Chennai',
          state: 'Tamil Nadu',
          country: 'India',
          nationality: 'Indian',
          aboutMe: 'Faithful Christian seeking a God-fearing life partner.',
        },
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.matrimonyId).toBe('CM2026-123456');
  });

  it('rejects invalid non-image upload on POST /api/profiles/upload-photo', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'member-1',
      role: 'MEMBER',
      isActive: true,
      isSuspended: false,
      deletedAt: null,
    });
    mockPrisma.memberProfile.findUnique.mockResolvedValue({ id: 'prof-1', userId: 'member-1' });

    const token = signAccessToken({ sub: 'member-1', role: 'MEMBER' });
    const res = await request(app)
      .post('/api/profiles/upload-photo')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from('not-an-image'), 'fake.jpg');

    expect(res.status).toBe(400);
  });

  it('returns search results from GET /api/search for authenticated member', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'member-1',
      role: 'MEMBER',
      isActive: true,
      isSuspended: false,
      deletedAt: null,
    });

    const token = signAccessToken({ sub: 'member-1', role: 'MEMBER' });
    const res = await request(app)
      .get('/api/search?gender=MALE')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data.items)).toBe(true);
  });

  it('allows PASTOR_ADMIN to access GET /api/admin/dashboard', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'admin-1',
      email: 'pastor.admin@christianmatrimony.org',
      role: 'PASTOR_ADMIN',
      isActive: true,
      isSuspended: false,
      deletedAt: null,
    });

    const token = signAccessToken({ sub: 'admin-1', role: 'PASTOR_ADMIN' });
    const res = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.summary).toBeDefined();
    expect(mockPrisma.paymentTransaction.count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: 'SUCCESS',
          memberships: { none: { isTestMode: true } },
        }),
      })
    );
    expect(mockPrisma.paymentTransaction.aggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: 'SUCCESS',
          memberships: { none: { isTestMode: true } },
        }),
      })
    );
  });
});
