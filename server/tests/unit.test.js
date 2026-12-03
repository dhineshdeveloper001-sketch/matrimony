import { describe, it, expect } from 'vitest';
import crypto from 'crypto';
import { validateLegalMarriageAge } from '../src/utils/age.js';
import { registerSchema } from '../src/validators/authValidator.js';
import { basicDetailsSchema, submitProfileSchema } from '../src/validators/profileValidator.js';
import { detectFileType } from '../src/services/uploadService.js';
import {
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../src/services/paymentService.js';
import { computeCompatibilityScore } from '../src/services/matchingService.js';
import { generateBiodataPdfBuffer } from '../src/services/biodataPdfService.js';

describe('Legal Marriage Age Validation', () => {
  it('rejects a bride under 18 years old', () => {
    const dob = new Date();
    dob.setFullYear(dob.getFullYear() - 17);
    const res = validateLegalMarriageAge('FEMALE', dob.toISOString());
    expect(res.valid).toBe(false);
    expect(res.message).toContain('18');
  });

  it('accepts a bride aged 18 or older', () => {
    const dob = new Date();
    dob.setFullYear(dob.getFullYear() - 22);
    const res = validateLegalMarriageAge('FEMALE', dob.toISOString());
    expect(res.valid).toBe(true);
  });

  it('rejects a groom under 21 years old', () => {
    const dob = new Date();
    dob.setFullYear(dob.getFullYear() - 20);
    const res = validateLegalMarriageAge('MALE', dob.toISOString());
    expect(res.valid).toBe(false);
    expect(res.message).toContain('21');
  });

  it('accepts a groom aged 21 or older', () => {
    const dob = new Date();
    dob.setFullYear(dob.getFullYear() - 25);
    const res = validateLegalMarriageAge('MALE', dob.toISOString());
    expect(res.valid).toBe(true);
  });
});

describe('Registration Validation', () => {
  it('requires parent consent when registering as PARENT_GUARDIAN', () => {
    const parsed = registerSchema.safeParse({
      fullName: 'Thomas George',
      email: 'thomas@example.com',
      phone: '9876543210',
      password: 'Password1',
      confirmPassword: 'Password1',
      registeringAs: 'PARENT_GUARDIAN',
      parentName: 'Thomas George',
      parentRelationship: 'Father',
      wardName: 'Rachel Thomas',
      parentConsentGiven: false,
    });
    expect(parsed.success).toBe(false);
  });

  it('accepts valid member registration', () => {
    const parsed = registerSchema.safeParse({
      fullName: 'Grace Mary',
      email: 'grace@example.com',
      phone: '9876543210',
      password: 'Password1',
      confirmPassword: 'Password1',
      registeringAs: 'BRIDE',
    });
    expect(parsed.success).toBe(true);
  });
});

describe('Zod 4 Validation Regression', () => {
  it('returns the custom consent message for confirmConsent', () => {
    const parsed = submitProfileSchema.safeParse({
      confirmAccuracy: true,
      confirmConsent: false,
      confirmPrivacyTerms: true,
      confirmNoGuarantee: true,
    });

    expect(parsed.success).toBe(false);
    expect(parsed.error.issues.map((issue) => issue.message)).toContain(
      'Please confirm consent to submit details and photos'
    );
  });

  it('returns field-level issues for invalid basic profile details', () => {
    const parsed = basicDetailsSchema.safeParse({
      fullName: 'A',
      gender: 'FEMALE',
      dateOfBirth: 'not-a-date',
      heightCm: 100,
      maritalStatus: 'NEVER_MARRIED',
      motherTongue: 'Tamil',
      nativePlace: 'Chennai',
      currentLocation: 'Chennai',
      district: 'Chennai',
      state: 'Tamil Nadu',
      aboutMe: 'short',
    });

    expect(parsed.success).toBe(false);
    const paths = parsed.error.issues.map((issue) => issue.path.join('.'));
    expect(paths).toContain('fullName');
    expect(paths).toContain('dateOfBirth');
    expect(paths).toContain('heightCm');
    expect(paths).toContain('aboutMe');
  });
});

describe('File Magic-Byte Validation', () => {
  it('detects genuine JPEG and PNG headers', () => {
    const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    expect(detectFileType(jpg)?.ext).toBe('jpg');
    expect(detectFileType(png)?.ext).toBe('png');
  });

  it('rejects spoofed executable/text files', () => {
    const fake = Buffer.from('MZ<html><script>alert(1)</script></html>');
    expect(detectFileType(fake)).toBeNull();
  });
});

describe('Payment & Webhook Signature Verification', () => {
  it('verifies valid Razorpay payment signature and rejects tampered ones', () => {
    const secret = 'test_secret_123';
    const orderId = 'order_123';
    const paymentId = 'pay_456';
    const signature = crypto
      .createHmac('sha256', secret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    expect(verifyRazorpayPaymentSignature({ orderId, paymentId, signature, secret })).toBe(true);
    expect(
      verifyRazorpayPaymentSignature({
        orderId,
        paymentId,
        signature: signature.replace(/^./, signature[0] === 'a' ? 'b' : 'a'),
        secret,
      })
    ).toBe(false);
  });

  it('verifies Razorpay webhook HMAC signature', () => {
    const secret = 'webhook_secret_xyz';
    const rawBody = JSON.stringify({ event: 'payment.captured' });
    const sig = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    expect(verifyRazorpayWebhookSignature(rawBody, sig, secret)).toBe(true);
    expect(verifyRazorpayWebhookSignature(rawBody, 'invalid_sig', secret)).toBe(false);
  });
});

describe('Match Recommendation Engine', () => {
  it('scores higher when denomination, age, and location match preferences', () => {
    const seeker = {
      partnerPreferences: {
        minAge: 23,
        maxAge: 28,
        minHeightCm: 155,
        maxHeightCm: 175,
        preferredDenominations: ['CSI'],
        preferredDistricts: ['Chennai'],
        preferredStates: ['Tamil Nadu'],
        preferredCountries: ['India'],
        preferredMaritalStatus: ['NEVER_MARRIED'],
      },
    };

    const strongMatch = {
      dateOfBirth: new Date(new Date().getFullYear() - 25, 1, 1),
      heightCm: 162,
      maritalStatus: 'NEVER_MARRIED',
      district: 'Chennai',
      state: 'Tamil Nadu',
      country: 'India',
      spiritualDetails: {
        denominationName: 'CSI',
        churchAttendance: 'REGULAR',
        willingForPrayer: true,
      },
    };

    const weakMatch = {
      dateOfBirth: new Date(new Date().getFullYear() - 40, 1, 1),
      heightCm: 190,
      maritalStatus: 'DIVORCED',
      district: 'Delhi',
      state: 'Delhi',
      country: 'USA',
      spiritualDetails: {
        denominationName: 'Catholic',
        churchAttendance: 'OTHER',
        willingForPrayer: false,
      },
    };

    expect(computeCompatibilityScore(seeker, strongMatch)).toBeGreaterThan(
      computeCompatibilityScore(seeker, weakMatch)
    );
  });
});

describe('Matrimonial Biodata PDF Generator', () => {
  it('generates a valid PDF buffer', async () => {
    const pdf = await generateBiodataPdfBuffer(
      {
        matrimonyId: 'CM2026-100001',
        fullName: 'Rachel Thomas',
        gender: 'FEMALE',
        dateOfBirth: '1999-05-15',
        heightCm: 162,
        maritalStatus: 'NEVER_MARRIED',
        motherTongue: 'Tamil',
        nativePlace: 'Tirunelveli',
        currentLocation: 'Anna Nagar',
        district: 'Chennai',
        state: 'Tamil Nadu',
        country: 'India',
        aboutMe: 'Faithful Christian seeking a God-fearing partner.',
      },
      { includeBaptism: false, lang: 'en' }
    );

    expect(Buffer.isBuffer(pdf)).toBe(true);
    expect(pdf.subarray(0, 4).toString('ascii')).toBe('%PDF');
  });
});
