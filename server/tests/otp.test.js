import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { signAccessToken } from '../src/utils/jwt.js';

const mockResendSend = vi.hoisted(() => vi.fn());
const mockPrisma = vi.hoisted(() => {
  const store = { otps: [], users: [] };
  return {
    _store: store,
    user: {
      findFirst: vi.fn(),
      findUnique: vi.fn(({ where }) =>
        Promise.resolve(
          store.users.find((u) => (where.id ? u.id === where.id : u.email === where.email)) || null
        )
      ),
      findMany: vi.fn().mockResolvedValue([]),
      update: vi.fn(({ where, data }) => {
        const idx = store.users.findIndex((u) => u.id === where.id);
        if (idx >= 0) store.users[idx] = { ...store.users[idx], ...data };
        return Promise.resolve(store.users[idx]);
      }),
    },
    otpVerification: {
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
      findFirst: vi.fn(({ where, orderBy }) => {
        const matches = store.otps.filter((o) => {
          if (where.target && o.target !== where.target) return false;
          if (where.purpose && o.purpose !== where.purpose) return false;
          if (where.isUsed !== undefined && o.isUsed !== where.isUsed) return false;
          return true;
        });
        if (orderBy?.lastSentAt === 'desc') matches.sort((a, b) => b.lastSentAt - a.lastSentAt);
        if (orderBy?.createdAt === 'desc') matches.sort((a, b) => b.createdAt - a.createdAt);
        return Promise.resolve(matches[0] || null);
      }),
      create: vi.fn(({ data }) => {
        const row = { id: `otp-${store.otps.length + 1}`, attempts: 0, isUsed: false, createdAt: new Date(), ...data };
        store.otps.push(row);
        return Promise.resolve(row);
      }),
      update: vi.fn(({ where, data }) => {
        const idx = store.otps.findIndex((o) => o.id === where.id);
        if (idx >= 0) {
          const next = { ...store.otps[idx] };
          if (data.attempts?.increment) next.attempts += data.attempts.increment;
          if (data.isUsed !== undefined) next.isUsed = data.isUsed;
          if (data.verifiedAt !== undefined) next.verifiedAt = data.verifiedAt;
          store.otps[idx] = next;
          return Promise.resolve(next);
        }
        return Promise.resolve(null);
      }),
      updateMany: vi.fn(({ where, data }) => {
        let count = 0;
        store.otps = store.otps.map((o) => {
          if (
            o.target === where.target &&
            o.purpose === where.purpose &&
            o.isUsed === where.isUsed
          ) {
            count += 1;
            return { ...o, ...data };
          }
          return o;
        });
        return Promise.resolve({ count });
      }),
    },
    memberProfile: { findUnique: vi.fn() },
    $transaction: vi.fn((ops) => Promise.all(ops)),
  };
});

vi.mock('../src/config/prisma.js', () => ({
  default: mockPrisma,
  prisma: mockPrisma,
}));

vi.mock('../src/config/resend.js', () => ({
  getResendClient: () => ({ emails: { send: mockResendSend } }),
}));

import app from '../src/app.js';
import { buildOtpEmailTemplate } from '../src/services/emailService.js';

describe('Resend Email OTP Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma._store.otps = [];
    mockPrisma._store.users = [
      {
        id: 'user-1',
        email: 'bride@example.com',
        phone: '+919876543210',
        fullName: 'Rachel Thomas',
        role: 'MEMBER',
        isEmailVerified: false,
        isActive: true,
        isSuspended: false,
        deletedAt: null,
      },
    ];
  });

  it('builds a Violet/Lavender/Gold HTML template with 5-minute expiry', () => {
    const { html, text } = buildOtpEmailTemplate({ otp: '123456', expiryMinutes: 5 });
    expect(html).toContain('Welcome to Grace Christian Matrimony!');
    expect(html).toContain('123456');
    expect(html).toContain('#35204F');
    expect(html).toContain('#7543A6');
    expect(html).toContain('expires in 5 minutes');
    expect(text).toContain('123456');
  });

  it('sends OTP via Resend, stores only hashed OTP, and verifies successfully', async () => {
    let capturedOtp = null;
    mockResendSend.mockImplementation(async ({ text }) => {
      const match = text.match(/Verification Code: (\d{6})/);
      capturedOtp = match?.[1];
      return { data: { id: 're_email_123' }, error: null };
    });

    const sendRes = await request(app)
      .post('/api/otp/email/send')
      .send({ email: 'bride@example.com' });

    expect(sendRes.status).toBe(200);
    expect(sendRes.body.data.emailId).toBe('re_email_123');
    expect(capturedOtp).toMatch(/^\d{6}$/);
    // Ensure plain-text OTP is never stored in DB
    expect(mockPrisma._store.otps[0].otpHash).not.toBe(capturedOtp);

    // Resend before 60 seconds is blocked
    const cooldownRes = await request(app)
      .post('/api/otp/email/send')
      .send({ email: 'bride@example.com' });
    expect(cooldownRes.status).toBe(429);

    // Verify with correct OTP
    const verifyRes = await request(app)
      .post('/api/otp/email/verify')
      .send({ email: 'bride@example.com', otp: capturedOtp });

    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.verified).toBe(true);
    expect(mockPrisma._store.users[0].isEmailVerified).toBe(true);

    // Reuse of already-verified OTP is rejected
    const reuseRes = await request(app)
      .post('/api/otp/email/verify')
      .send({ email: 'bride@example.com', otp: capturedOtp });
    expect(reuseRes.status).toBe(400);
  });

  it('handles Resend API failures without storing an active OTP', async () => {
    mockResendSend.mockResolvedValue({
      data: null,
      error: { message: 'Resend API rate limit or domain error' },
    });

    const res = await request(app)
      .post('/api/otp/email/send')
      .send({ email: 'bride@example.com' });

    expect(res.status).toBe(502);
    expect(mockPrisma._store.otps.length).toBe(0);
  });

  it('rejects expired OTP, tracks attempts up to 5, and invalidates old OTP on resend', async () => {
    const email = 'attempts@example.com';
    let firstOtp = null;
    mockResendSend.mockImplementation(async ({ text }) => {
      firstOtp = text.match(/Verification Code: (\d{6})/)?.[1];
      return { data: { id: 're_1' }, error: null };
    });

    await request(app).post('/api/otp/email/send').send({ email });

    // Wrong OTP attempts (up to 5)
    for (let i = 0; i < 5; i += 1) {
      const bad = await request(app)
        .post('/api/otp/email/verify')
        .send({ email, otp: '000000' });
      expect(bad.status).toBe(400);
    }

    // 6th attempt even with correct OTP fails because max attempts reached
    const locked = await request(app)
      .post('/api/otp/email/verify')
      .send({ email, otp: firstOtp });
    expect(locked.status).toBe(400);

    // Simulate cooldown passed and send a new OTP -> old OTP invalidated
    mockPrisma._store.otps[0].lastSentAt = new Date(Date.now() - 65 * 1000);
    let secondOtp = null;
    mockResendSend.mockImplementation(async ({ text }) => {
      secondOtp = text.match(/Verification Code: (\d{6})/)?.[1];
      return { data: { id: 're_2' }, error: null };
    });

    await request(app).post('/api/otp/email/send').send({ email });

    // Simulate expiry on second OTP
    mockPrisma._store.otps[1].expiresAt = new Date(Date.now() - 1000);
    const expiredRes = await request(app)
      .post('/api/otp/email/verify')
      .send({ email, otp: secondOtp });
    expect(expiredRes.status).toBe(400);
    expect(expiredRes.body.message).toContain('expired');
  });

  it('blocks profile submission if email is not verified', async () => {
    const token = signAccessToken({ sub: 'user-1', role: 'MEMBER' });
    const res = await request(app)
      .post('/api/profiles/submit')
      .set('Authorization', `Bearer ${token}`)
      .send({
        confirmAccuracy: true,
        confirmConsent: true,
        confirmPrivacyTerms: true,
        confirmNoGuarantee: true,
      });

    expect(res.status).toBe(403);
    expect(res.body.message).toContain('verify your email');
  });
});
