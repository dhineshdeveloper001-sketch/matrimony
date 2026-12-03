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
  notification: {
    create: vi.fn(),
    findMany: vi.fn().mockResolvedValue([]),
    count: vi.fn().mockResolvedValue(0),
    updateMany: vi.fn(),
  },
  memberProfile: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    findMany: vi.fn().mockResolvedValue([]),
    count: vi.fn().mockResolvedValue(0),
    update: vi.fn(),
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
  interest: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    findMany: vi.fn().mockResolvedValue([]),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    count: vi.fn().mockResolvedValue(0),
  },
  match: { findFirst: vi.fn(), findMany: vi.fn().mockResolvedValue([]), upsert: vi.fn() },
  shortlist: { findUnique: vi.fn(), findMany: vi.fn().mockResolvedValue([]), create: vi.fn(), delete: vi.fn() },
  profileReport: { create: vi.fn() },
  adminAuditLog: { create: vi.fn() },
  blockedUser: {
    findMany: vi.fn().mockResolvedValue([]),
    findFirst: vi.fn(),
    upsert: vi.fn(),
  },
  systemSetting: { findUnique: vi.fn(), findMany: vi.fn(), upsert: vi.fn() },
  $queryRaw: vi.fn().mockResolvedValue([{ '?column?': 1 }]),
  $transaction: vi.fn((arg) =>
    typeof arg === 'function' ? arg(mockPrisma) : Promise.all(arg)
  ),
}));

vi.mock('../src/config/prisma.js', () => ({
  default: mockPrisma,
  prisma: mockPrisma,
}));

import app from '../src/app.js';

describe('API Integration & Security Tests', () => {
  const activeMembership = {
    id: 'membership-1',
    status: 'ACTIVE',
    expiryDate: new Date(Date.now() + 86400000),
  };

  function authenticateAsMember(id = 'user-1') {
    mockPrisma.user.findUnique.mockResolvedValue({
      id,
      email: `${id}@example.com`,
      fullName: 'Member User',
      role: 'MEMBER',
      isActive: true,
      isSuspended: false,
      deletedAt: null,
    });
    mockPrisma.membership.findFirst.mockResolvedValue(activeMembership);
  }

  function authenticateAsAdmin(id = 'admin-1') {
    mockPrisma.user.findUnique.mockResolvedValue({
      id,
      email: 'admin@example.com',
      fullName: 'Admin User',
      role: 'PASTOR_ADMIN',
      isActive: true,
      isSuspended: false,
      deletedAt: null,
    });
  }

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

    mockPrisma.membership.findFirst.mockResolvedValue({
      id: 'membership-1',
      userId: 'user-1',
      status: 'ACTIVE',
      expiryDate: new Date(Date.now() + 86400000),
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
    mockPrisma.membership.findFirst.mockResolvedValue(activeMembership);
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

  it('never includes phone or email in a profile response before interest acceptance', async () => {
    authenticateAsMember('user-1');
    mockPrisma.memberProfile.findFirst.mockResolvedValue({
      id: 'profile-2',
      userId: 'user-2',
      matrimonyId: 'CM2026-222222',
      displayName: 'Grace Member',
      profileStatus: 'APPROVED',
      visibilityMode: 'MEMBERS_ONLY',
      showPhoneToMatches: true,
      dateOfBirth: new Date('1998-01-01'),
      heightCm: 165,
      maritalStatus: 'NEVER_MARRIED',
      aboutMe: 'A short profile description.',
      photos: [],
      educationDetails: { highestEducation: 'B.Sc' },
      careerDetails: { profession: 'Engineer' },
      spiritualDetails: { denominationName: 'CSI', churchName: 'St. John Church' },
      familyDetails: {},
      partnerPreferences: {},
      user: {
        id: 'user-2',
        isEmailVerified: true,
        isPhoneVerified: true,
        isActive: true,
        isSuspended: false,
        deletedAt: null,
      },
    });
    mockPrisma.memberProfile.findUnique.mockResolvedValue({ id: 'profile-1', userId: 'user-1' });
    mockPrisma.memberProfile.update.mockResolvedValue({});
    mockPrisma.blockedUser.findFirst.mockResolvedValue(null);
    mockPrisma.interest.findFirst.mockResolvedValue(null);

    const token = signAccessToken({ sub: 'user-1', role: 'MEMBER' });
    const res = await request(app)
      .get('/api/profiles/profile-2')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toContain('9876543210');
    expect(res.body.data.contactDetails).toBeUndefined();
    expect(res.body.data.user).toBeUndefined();
    expect(res.body.data.contactAccess).toEqual({ canView: false, reason: 'NOT_CONNECTED' });
    expect(res.body.data.interest.canSendInterest).toBe(true);
  });

  it('denies the dedicated contact endpoint before an interest is accepted', async () => {
    authenticateAsMember('user-1');
    mockPrisma.memberProfile.findFirst.mockResolvedValue({
      id: 'profile-2',
      userId: 'user-2',
      matrimonyId: 'CM2026-222222',
      profileStatus: 'APPROVED',
      visibilityMode: 'MEMBERS_ONLY',
      showPhoneToMatches: true,
      user: {
        id: 'user-2',
        email: 'grace@example.com',
        phone: '+919876543210',
        isEmailVerified: true,
        isPhoneVerified: true,
        isActive: true,
        isSuspended: false,
        deletedAt: null,
      },
    });
    mockPrisma.memberProfile.findUnique.mockResolvedValue({ id: 'profile-1', userId: 'user-1' });
    mockPrisma.interest.findFirst.mockResolvedValue(null);

    const token = signAccessToken({ sub: 'user-1', role: 'MEMBER' });
    const res = await request(app)
      .get('/api/profiles/profile-2/contact')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(JSON.stringify(res.body)).not.toContain('9876543210');
  });

  it('returns contact details only after acceptance when sharing is enabled', async () => {
    authenticateAsMember('user-1');
    mockPrisma.memberProfile.findFirst.mockResolvedValue({
      id: 'profile-2',
      userId: 'user-2',
      matrimonyId: 'CM2026-222222',
      profileStatus: 'APPROVED',
      visibilityMode: 'MEMBERS_ONLY',
      showPhoneToMatches: true,
      user: {
        id: 'user-2',
        email: 'grace@example.com',
        phone: '+919876543210',
        isEmailVerified: true,
        isPhoneVerified: true,
        isActive: true,
        isSuspended: false,
        deletedAt: null,
      },
    });
    mockPrisma.memberProfile.findUnique.mockResolvedValue({ id: 'profile-1', userId: 'user-1' });
    mockPrisma.interest.findFirst.mockResolvedValue({
      id: 'int-1',
      senderProfileId: 'profile-1',
      receiverProfileId: 'profile-2',
      status: 'ACCEPTED',
    });

    const token = signAccessToken({ sub: 'user-1', role: 'MEMBER' });
    const res = await request(app)
      .get('/api/profiles/profile-2/contact')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.phone).toBe('+919876543210');
    expect(res.body.data.email).toBe('grace@example.com');
    expect(res.body.data.sharedByPreference).toBe(true);
  });

  it('keeps contact private after acceptance when the member disabled sharing', async () => {
    authenticateAsMember('user-1');
    mockPrisma.memberProfile.findFirst.mockResolvedValue({
      id: 'profile-2',
      userId: 'user-2',
      matrimonyId: 'CM2026-222222',
      profileStatus: 'APPROVED',
      visibilityMode: 'MEMBERS_ONLY',
      showPhoneToMatches: false,
      user: {
        id: 'user-2',
        email: 'grace@example.com',
        phone: '+919876543210',
        isEmailVerified: true,
        isPhoneVerified: true,
        isActive: true,
        isSuspended: false,
        deletedAt: null,
      },
    });
    mockPrisma.memberProfile.findUnique.mockResolvedValue({ id: 'profile-1', userId: 'user-1' });
    mockPrisma.interest.findFirst.mockResolvedValue({
      id: 'int-1',
      senderProfileId: 'profile-1',
      receiverProfileId: 'profile-2',
      status: 'ACCEPTED',
    });

    const token = signAccessToken({ sub: 'user-1', role: 'MEMBER' });
    const res = await request(app)
      .get('/api/profiles/profile-2/contact')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(JSON.stringify(res.body)).not.toContain('9876543210');
  });

  it('prevents duplicate pending interests and self interests', async () => {
    authenticateAsMember('user-1');
    mockPrisma.memberProfile.findUnique.mockResolvedValue({
      id: 'profile-1',
      userId: 'user-1',
      profileStatus: 'APPROVED',
      displayName: 'Member',
      matrimonyId: 'CM2026-111111',
    });

    const token = signAccessToken({ sub: 'user-1', role: 'MEMBER' });
    const selfRes = await request(app)
      .post('/api/interests')
      .set('Authorization', `Bearer ${token}`)
      .send({ receiverProfileId: 'profile-1' });
    expect(selfRes.status).toBe(400);

    mockPrisma.memberProfile.findUnique.mockResolvedValueOnce({
      id: 'profile-1',
      userId: 'user-1',
      profileStatus: 'APPROVED',
      displayName: 'Member',
      matrimonyId: 'CM2026-111111',
    });
    mockPrisma.memberProfile.findUnique.mockResolvedValueOnce({
      id: 'profile-2',
      userId: 'user-2',
      profileStatus: 'APPROVED',
      visibilityMode: 'MEMBERS_ONLY',
      completionPercentage: 100,
      deletedAt: null,
      displayName: 'Grace',
      matrimonyId: 'CM2026-222222',
      dateOfBirth: new Date('1998-01-01'),
      user: {
        id: 'user-2',
        email: 'grace@example.com',
        isActive: true,
        isSuspended: false,
        deletedAt: null,
        memberships: [{ id: 'm-2' }],
      },
    });
    mockPrisma.blockedUser.findFirst.mockResolvedValue(null);
    mockPrisma.interest.findFirst.mockResolvedValue({
      id: 'int-1',
      senderProfileId: 'profile-1',
      receiverProfileId: 'profile-2',
      status: 'PENDING',
    });

    const duplicateRes = await request(app)
      .post('/api/interests')
      .set('Authorization', `Bearer ${token}`)
      .send({ receiverProfileId: 'profile-2' });

    expect(duplicateRes.status).toBe(409);
    expect(mockPrisma.interest.create).not.toHaveBeenCalled();
  });

  it('accepts a pending interest transactionally and creates a match plus notifications', async () => {
    authenticateAsMember('user-2');
    mockPrisma.memberProfile.findUnique.mockResolvedValue({
      id: 'profile-2',
      userId: 'user-2',
      displayName: 'Grace',
      matrimonyId: 'CM2026-222222',
    });
    mockPrisma.interest.findUnique
      .mockResolvedValueOnce({
        id: 'int-1',
        senderProfileId: 'profile-1',
        receiverProfileId: 'profile-2',
        status: 'PENDING',
        senderProfile: {
          id: 'profile-1',
          userId: 'user-1',
          displayName: 'Member',
          matrimonyId: 'CM2026-111111',
          user: { id: 'user-1', email: 'member@example.com' },
        },
      })
      .mockResolvedValueOnce({
        id: 'int-1',
        senderProfileId: 'profile-1',
        receiverProfileId: 'profile-2',
        status: 'ACCEPTED',
      });
    mockPrisma.interest.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.match.upsert.mockResolvedValue({
      id: 'match-1',
      memberAId: 'profile-1',
      memberBId: 'profile-2',
      conversation: { id: 'conv-1' },
    });
    mockPrisma.notification.create.mockResolvedValue({ id: 'notif-1' });

    const token = signAccessToken({ sub: 'user-2', role: 'MEMBER' });
    const res = await request(app)
      .put('/api/interests/int-1/respond')
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'ACCEPTED' });

    expect(res.status).toBe(200);
    expect(res.body.data.contactUnlocked).toBe(true);
    expect(mockPrisma.interest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: 'PENDING' }),
        data: expect.objectContaining({ status: 'ACCEPTED' }),
      })
    );
    expect(mockPrisma.match.upsert).toHaveBeenCalledTimes(1);
    expect(mockPrisma.notification.create).toHaveBeenCalledTimes(2);
  });

  it('rejects an interest that has already been handled', async () => {
    authenticateAsMember('user-2');
    mockPrisma.memberProfile.findUnique.mockResolvedValue({ id: 'profile-2', userId: 'user-2' });
    mockPrisma.interest.findUnique.mockResolvedValue({
      id: 'int-1',
      senderProfileId: 'profile-1',
      receiverProfileId: 'profile-2',
      status: 'ACCEPTED',
      senderProfile: { id: 'profile-1', userId: 'user-1', user: { id: 'user-1', email: 'a@b.com' } },
    });

    const token = signAccessToken({ sub: 'user-2', role: 'MEMBER' });
    const res = await request(app)
      .put('/api/interests/int-1/respond')
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'REJECTED' });

    expect(res.status).toBe(409);
    expect(mockPrisma.interest.updateMany).not.toHaveBeenCalled();
  });

  it('cancels only the sender\'s pending interest', async () => {
    authenticateAsMember('user-1');
    mockPrisma.memberProfile.findUnique.mockResolvedValue({
      id: 'profile-1',
      userId: 'user-1',
      displayName: 'Member',
      matrimonyId: 'CM2026-111111',
    });
    mockPrisma.interest.findUnique.mockResolvedValue({
      id: 'int-1',
      senderProfileId: 'profile-1',
      receiverProfileId: 'profile-2',
      status: 'PENDING',
      receiverProfile: {
        id: 'profile-2',
        userId: 'user-2',
        user: { id: 'user-2', email: 'grace@example.com' },
      },
    });
    mockPrisma.interest.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.notification.create.mockResolvedValue({ id: 'notif-1' });

    const token = signAccessToken({ sub: 'user-1', role: 'MEMBER' });
    const res = await request(app)
      .put('/api/interests/int-1/cancel')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('CANCELLED');
    expect(mockPrisma.interest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ senderProfileId: 'profile-1', status: 'PENDING' }),
        data: expect.objectContaining({ status: 'CANCELLED' }),
      })
    );
  });

  it('audits admin access to sensitive member contact data', async () => {
    authenticateAsAdmin('admin-1');
    mockPrisma.memberProfile.findUnique.mockResolvedValue({
      id: 'profile-1',
      userId: 'user-1',
      matrimonyId: 'CM2026-111111',
      displayName: 'Member',
      dateOfBirth: new Date('1998-01-01'),
      user: {
        id: 'user-1',
        email: 'member@example.com',
        phone: '+919876543210',
        isSuspended: false,
      },
    });
    mockPrisma.adminAuditLog.create.mockResolvedValue({ id: 'audit-1' });

    const token = signAccessToken({ sub: 'admin-1', role: 'PASTOR_ADMIN' });
    const res = await request(app)
      .get('/api/admin/members/profile-1')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(mockPrisma.adminAuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'MEMBER_CONTACT_VIEWED' }),
      })
    );
  });

  it('filters search to approved complete active profiles and supports occupation', async () => {
    authenticateAsMember('user-1');
    mockPrisma.memberProfile.findUnique.mockResolvedValue({ id: 'profile-1', userId: 'user-1' });
    mockPrisma.blockedUser.findMany.mockResolvedValue([]);
    mockPrisma.memberProfile.count.mockResolvedValue(0);
    mockPrisma.memberProfile.findMany.mockResolvedValue([]);
    mockPrisma.interest.findMany.mockResolvedValue([]);

    const token = signAccessToken({ sub: 'user-1', role: 'MEMBER' });
    const res = await request(app)
      .get('/api/search?occupation=Engineer')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    const where = mockPrisma.memberProfile.findMany.mock.calls[0][0].where;
    expect(where.profileStatus).toBe('APPROVED');
    expect(where.visibilityMode).toBe('MEMBERS_ONLY');
    expect(where.completionPercentage).toEqual({ gte: 80 });
    expect(where.careerDetails.profession).toEqual({ contains: 'Engineer', mode: 'insensitive' });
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
