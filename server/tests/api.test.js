import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { signAccessToken } from '../src/utils/jwt.js';

const mockPrisma = vi.hoisted(() => ({
  user: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    findMany: vi.fn().mockResolvedValue([]),
    create: vi.fn(),
    update: vi.fn(),
  },
  refreshToken: { create: vi.fn(), updateMany: vi.fn() },
  otpVerification: { create: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
  notification: { create: vi.fn() },
  memberProfile: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    findMany: vi.fn().mockResolvedValue([]),
    count: vi.fn().mockResolvedValue(0),
  },
  paymentTransaction: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    update: vi.fn(),
  },
  membership: {
    findFirst: vi.fn(),
    update: vi.fn(),
    create: vi.fn(),
  },
  blockedUser: { findMany: vi.fn().mockResolvedValue([]), findFirst: vi.fn() },
  systemSetting: { findUnique: vi.fn(), findMany: vi.fn(), upsert: vi.fn() },
  $queryRaw: vi.fn().mockResolvedValue([{ '?column?': 1 }]),
  $transaction: vi.fn((ops) => Promise.all(ops)),
}));

vi.mock('../src/config/prisma.js', () => ({
  default: mockPrisma,
  prisma: mockPrisma,
}));

import app from '../src/app.js';

describe('API Integration & Security Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('GET /api/health returns 200', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('GET /api/ready returns 200 when DB is reachable', async () => {
    const res = await request(app).get('/api/ready');
    expect(res.status).toBe(200);
    expect(res.body.database).toBe('connected');
  });

  it('blocks unauthenticated access to admin dashboard with 401', async () => {
    const res = await request(app).get('/api/admin/dashboard');
    expect(res.status).toBe(401);
  });

  it('blocks non-admin MEMBER from accessing admin APIs with 403', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: 'member@example.com',
      phone: '+919876543210',
      fullName: 'Member User',
      role: 'MEMBER',
      isActive: true,
      isSuspended: false,
      deletedAt: null,
    });

    const token = signAccessToken({ sub: 'user-1', role: 'MEMBER' });
    const res = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
  });

  it('rejects invalid numeric search filters instead of passing NaN to Prisma', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: 'member@example.com',
      phone: '+919876543210',
      fullName: 'Member User',
      role: 'MEMBER',
      isActive: true,
      isSuspended: false,
      deletedAt: null,
    });

    const token = signAccessToken({ sub: 'user-1', role: 'MEMBER' });
    const res = await request(app)
      .get('/api/search?minAge=not-a-number')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(mockPrisma.blockedUser.findMany).not.toHaveBeenCalled();
  });

  it('rejects unsupported admin setting keys', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'admin-1',
      email: 'admin@example.com',
      phone: '+919876543212',
      fullName: 'Admin User',
      role: 'PASTOR_ADMIN',
      isActive: true,
      isSuspended: false,
      deletedAt: null,
    });

    const token = signAccessToken({ sub: 'admin-1', role: 'PASTOR_ADMIN' });
    const res = await request(app)
      .put('/api/admin/settings')
      .set('Authorization', `Bearer ${token}`)
      .send({ key: 'unexpected_setting', value: { enabled: true } });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(mockPrisma.systemSetting.upsert).not.toHaveBeenCalled();
  });

  it('hides profiles that members have set to HIDDEN', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: 'member@example.com',
      phone: '+919876543210',
      fullName: 'Member User',
      role: 'MEMBER',
      isActive: true,
      isSuspended: false,
      deletedAt: null,
    });
    mockPrisma.memberProfile.findFirst.mockResolvedValue({
      id: 'profile-2',
      userId: 'user-2',
      profileStatus: 'APPROVED',
      visibilityMode: 'HIDDEN',
      dateOfBirth: new Date('1998-01-01'),
      user: {
        id: 'user-2',
        isActive: true,
        isSuspended: false,
        deletedAt: null,
      },
    });

    const token = signAccessToken({ sub: 'user-1', role: 'MEMBER' });
    const res = await request(app)
      .get('/api/profiles/profile-2')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
  });

  it('blocks biodata downloads for hidden profiles', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: 'member@example.com',
      phone: '+919876543210',
      fullName: 'Member User',
      role: 'MEMBER',
      isActive: true,
      isSuspended: false,
      deletedAt: null,
    });
    mockPrisma.membership.findFirst.mockResolvedValue({
      id: 'membership-1',
      status: 'ACTIVE',
      expiryDate: new Date(Date.now() + 86400000),
    });
    mockPrisma.memberProfile.findUnique.mockResolvedValue({
      id: 'profile-2',
      userId: 'user-2',
      profileStatus: 'APPROVED',
      visibilityMode: 'HIDDEN',
      deletedAt: null,
      user: { deletedAt: null, isSuspended: false, isActive: true },
    });

    const token = signAccessToken({ sub: 'user-1', role: 'MEMBER' });
    const res = await request(app)
      .get('/api/biodata/profile-2')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
  });

  it('neutralises CSV formula injection in payment exports', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'admin-1',
      email: 'admin@example.com',
      phone: '+919876543212',
      fullName: 'Admin User',
      role: 'PASTOR_ADMIN',
      isActive: true,
      isSuspended: false,
      deletedAt: null,
    });
    mockPrisma.paymentTransaction.findMany.mockResolvedValue([
      {
        id: 'tx-1',
        amountInr: 1000,
        paymentMethod: 'MANUAL_UPI',
        gatewayPaymentId: null,
        gatewayOrderId: null,
        utrReference: '123456789012',
        status: 'SUCCESS',
        paidAt: new Date('2026-01-01T00:00:00.000Z'),
        user: {
          fullName: '=cmd|\' /C calc\'!A0',
          email: 'member@example.com',
          phone: '+919876543210',
        },
      },
    ]);

    const token = signAccessToken({ sub: 'admin-1', role: 'PASTOR_ADMIN' });
    const res = await request(app)
      .get('/api/admin/payments/export')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.text).toContain("\"'=cmd");
    expect(res.text).toContain('member@example.com');
  });

  it('rejects duplicate registration by email with 409', async () => {
    mockPrisma.user.findFirst.mockResolvedValue({
      id: 'existing-1',
      email: 'dup@example.com',
      phone: '+919876543211',
    });

    const res = await request(app).post('/api/auth/register').send({
      fullName: 'Duplicate User',
      email: 'dup@example.com',
      phone: '9876543211',
      password: 'Password1',
      confirmPassword: 'Password1',
      registeringAs: 'GROOM',
    });

    expect(res.status).toBe(409);
  });

  it('rejects Razorpay webhook with invalid signature', async () => {
    const res = await request(app)
      .post('/api/webhooks/razorpay')
      .set('x-razorpay-signature', 'bad_signature')
      .send({ event: 'payment.captured' });

    expect(res.status).toBe(400);
  });

  it('allows CORS and OPTIONS preflight for localhost:5174 and localhost:5173 with credentials', async () => {
    const preflight5174 = await request(app)
      .options('/api/auth/register')
      .set('Origin', 'http://localhost:5174')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'Content-Type, Authorization');

    expect(preflight5174.status).toBe(204);
    expect(preflight5174.headers['access-control-allow-origin']).toBe('http://localhost:5174');
    expect(preflight5174.headers['access-control-allow-credentials']).toBe('true');

    const get5173 = await request(app)
      .get('/api/search/featured')
      .set('Origin', 'http://localhost:5173');

    expect(get5173.status).toBe(200);
    expect(get5173.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(get5173.headers['access-control-allow-credentials']).toBe('true');

    const blockedOrigin = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil.example.com');

    expect(blockedOrigin.headers['access-control-allow-origin']).toBeUndefined();
  });
});
