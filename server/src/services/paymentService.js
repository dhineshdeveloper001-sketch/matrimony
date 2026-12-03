import crypto from 'crypto';
import Razorpay from 'razorpay';
import QRCode from 'qrcode';
import { v4 as uuidv4 } from 'uuid';
import prisma from '../config/prisma.js';
import { env } from '../config/env.js';
import { ANNUAL_MEMBERSHIP } from '../constants/matrimony.js';
import { ConflictError, ForbiddenError, ValidationError } from '../utils/errors.js';
import { createNotification, notifyAllAdmins } from './notificationService.js';

function getRazorpayClient() {
  if (
    env.razorpayKeyId &&
    env.razorpayKeySecret &&
    !env.razorpayKeyId.includes('your_key_id')
  ) {
    return new Razorpay({
      key_id: env.razorpayKeyId,
      key_secret: env.razorpayKeySecret,
    });
  }
  return null;
}

export function verifyRazorpayPaymentSignature({ orderId, paymentId, signature, secret = env.razorpayKeySecret }) {
  if (!secret || !orderId || !paymentId || !signature) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(signature, 'utf8');
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function verifyRazorpayWebhookSignature(rawBody, signature, secret = env.razorpayWebhookSecret) {
  if (!secret || !signature || !rawBody) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(rawBody)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(signature, 'utf8');
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export async function getPaymentConfig() {
  const setting = await prisma.systemSetting.findUnique({ where: { key: 'payment_config' } });
  return (
    setting?.value || {
      annualFeeInr: ANNUAL_MEMBERSHIP.AMOUNT_INR,
      durationDays: ANNUAL_MEMBERSHIP.DURATION_DAYS,
      razorpayEnabled: true,
      cashfreeEnabled: false,
      manualUpiEnabled: true,
      beneficiaryName: env.churchBeneficiaryName,
      upiId: env.churchUpiId,
    }
  );
}

export async function generateChurchUpiQr(amountInr = ANNUAL_MEMBERSHIP.AMOUNT_INR) {
  const config = await getPaymentConfig();
  const upiUri = `upi://pay?pa=${encodeURIComponent(config.upiId)}&pn=${encodeURIComponent(
    config.beneficiaryName
  )}&am=${amountInr}&cu=INR&tn=${encodeURIComponent('Christian Matrimony Annual Membership')}`;

  const qrDataUrl = await QRCode.toDataURL(upiUri);
  return {
    upiUri,
    qrDataUrl,
    beneficiaryName: config.beneficiaryName,
    upiId: config.upiId,
    amountInr,
  };
}

export async function createMembershipOrder({ userId, isRenewal = false }) {
  const config = await getPaymentConfig();
  const amountInr = Number(config.annualFeeInr || ANNUAL_MEMBERSHIP.AMOUNT_INR);
  const idempotencyKey = `order_${userId}_${Date.now()}_${uuidv4().slice(0, 8)}`;
  const rzp = getRazorpayClient();

  let gatewayOrderId;
  if (rzp) {
    const order = await rzp.orders.create({
      amount: amountInr * 100, // paise
      currency: 'INR',
      receipt: idempotencyKey.slice(0, 40),
      notes: { userId, isRenewal: String(isRenewal) },
    });
    gatewayOrderId = order.id;
  } else {
    gatewayOrderId = `order_test_${uuidv4().replace(/-/g, '').slice(0, 14)}`;
  }

  const transaction = await prisma.paymentTransaction.create({
    data: {
      userId,
      amountInr,
      currency: 'INR',
      paymentMethod: 'RAZORPAY',
      gatewayOrderId,
      idempotencyKey,
      status: 'CREATED',
    },
  });

  // Ensure a membership record exists
  const existingMembership = await prisma.membership.findFirst({
    where: { userId },
    orderBy: { createdAt: 'desc' },
  });

  if (!existingMembership) {
    await prisma.membership.create({
      data: {
        userId,
        planName: ANNUAL_MEMBERSHIP.PLAN_NAME,
        amountInr,
        status: 'PENDING_PAYMENT',
        paymentId: transaction.id,
      },
    });
  }

  return {
    transaction,
    gatewayOrderId,
    amountInr,
    amountPaise: amountInr * 100,
    currency: 'INR',
    razorpayKeyId: env.razorpayKeyId || 'rzp_test_sandbox_mode',
    beneficiaryName: config.beneficiaryName,
    isTestSandbox: !rzp,
  };
}

/**
 * Activates or extends membership ONLY when BOTH payment is SUCCESS
 * AND the member's profile is APPROVED by Pastor/Admin.
 * Early renewals extend from the existing expiryDate.
 */
export async function syncMembershipAfterPaymentAndApproval({ userId, paymentId }) {
  const profile = await prisma.memberProfile.findUnique({ where: { userId } });
  const payment = paymentId
    ? await prisma.paymentTransaction.findUnique({ where: { id: paymentId } })
    : await prisma.paymentTransaction.findFirst({
        where: { userId, status: 'SUCCESS' },
        orderBy: { paidAt: 'desc' },
      });

  if (!payment || payment.status !== 'SUCCESS') {
    return null;
  }

  const latestMembership = await prisma.membership.findFirst({
    where: { userId },
    orderBy: { createdAt: 'desc' },
  });

  const now = new Date();
  const durationMs = ANNUAL_MEMBERSHIP.DURATION_DAYS * 24 * 60 * 60 * 1000;

  // If profile is NOT yet approved by Pastor, mark membership as PENDING_APPROVAL
  if (!profile || profile.profileStatus !== 'APPROVED') {
    if (profile && profile.profileStatus === 'PENDING_PAYMENT') {
      await prisma.memberProfile.update({
        where: { id: profile.id },
        data: { profileStatus: 'PENDING_APPROVAL' },
      });
    }

    if (latestMembership) {
      return prisma.membership.update({
        where: { id: latestMembership.id },
        data: { status: 'PENDING_APPROVAL', paymentId: payment.id },
      });
    }

    return prisma.membership.create({
      data: {
        userId,
        planName: ANNUAL_MEMBERSHIP.PLAN_NAME,
        amountInr: payment.amountInr,
        status: 'PENDING_APPROVAL',
        paymentId: payment.id,
      },
    });
  }

  // Both Payment is SUCCESS and Profile is APPROVED -> Activate or Extend!
  const hasFutureExpiry =
    latestMembership &&
    latestMembership.status === 'ACTIVE' &&
    latestMembership.expiryDate &&
    latestMembership.expiryDate > now;

  if (hasFutureExpiry) {
    // Early renewal: extend from existing expiryDate without resetting period
    const newExpiry = new Date(latestMembership.expiryDate.getTime() + durationMs);
    return prisma.membership.update({
      where: { id: latestMembership.id },
      data: {
        expiryDate: newExpiry,
        renewalDate: now,
        paymentId: payment.id,
        status: 'ACTIVE',
      },
    });
  }

  const startDate = now;
  const expiryDate = new Date(now.getTime() + durationMs);

  if (latestMembership && latestMembership.status !== 'EXPIRED') {
    return prisma.membership.update({
      where: { id: latestMembership.id },
      data: {
        startDate,
        expiryDate,
        status: 'ACTIVE',
        paymentId: payment.id,
      },
    });
  }

  return prisma.membership.create({
    data: {
      userId,
      planName: ANNUAL_MEMBERSHIP.PLAN_NAME,
      amountInr: payment.amountInr,
      startDate,
      expiryDate,
      status: 'ACTIVE',
      paymentId: payment.id,
    },
  });
}

export async function processSuccessfulPayment({
  gatewayOrderId,
  gatewayPaymentId,
  gatewaySignature,
  webhookPayload = null,
}) {
  const existing = await prisma.paymentTransaction.findUnique({
    where: { gatewayOrderId },
    include: { user: true },
  });

  if (!existing) {
    throw new ValidationError('Payment order not found.');
  }

  // Idempotency guard: prevent duplicate processing
  if (existing.status === 'SUCCESS') {
    return { alreadyProcessed: true, transaction: existing };
  }

  const updatedTx = await prisma.paymentTransaction.update({
    where: { id: existing.id },
    data: {
      gatewayPaymentId,
      gatewaySignature,
      status: 'SUCCESS',
      paidAt: new Date(),
      ...(webhookPayload ? { webhookPayload } : {}),
    },
  });

  const membership = await syncMembershipAfterPaymentAndApproval({
    userId: existing.userId,
    paymentId: updatedTx.id,
  });

  await createNotification({
    userId: existing.userId,
    type: 'PAYMENT_SUCCESS',
    title: 'Annual Membership Payment Received',
    message:
      membership?.status === 'ACTIVE'
        ? `Your payment of ₹${updatedTx.amountInr} is confirmed and your annual membership is now ACTIVE.`
        : `Your payment of ₹${updatedTx.amountInr} is confirmed. Your profile is now queued for Pastor verification.`,
    link: '/membership',
    sendMail: true,
    userEmail: existing.user.email,
  });

  await notifyAllAdmins({
    type: 'ADMIN_NEW_PAYMENT',
    title: 'New Membership Payment Received',
    message: `${existing.user.fullName} completed a ₹${updatedTx.amountInr} membership payment.`,
    link: '/admin/payments',
  });

  return { alreadyProcessed: false, transaction: updatedTx, membership };
}

export async function submitManualUpi({ userId, utrReference, receiptStoragePath }) {
  if (!utrReference || utrReference.trim().length < 6) {
    throw new ValidationError('Valid UTR / UPI transaction reference is required.');
  }

  const duplicateUtr = await prisma.paymentTransaction.findUnique({
    where: { utrReference: utrReference.trim() },
  });
  if (duplicateUtr) {
    throw new ConflictError('This UTR / transaction reference has already been submitted.');
  }

  const config = await getPaymentConfig();
  if (!config.manualUpiEnabled) {
    throw new ValidationError('Manual UPI mode is currently disabled by Administrator.');
  }

  const tx = await prisma.paymentTransaction.create({
    data: {
      userId,
      amountInr: Number(config.annualFeeInr || ANNUAL_MEMBERSHIP.AMOUNT_INR),
      paymentMethod: 'MANUAL_UPI',
      utrReference: utrReference.trim(),
      receiptStoragePath: receiptStoragePath || null,
      idempotencyKey: `upi_${userId}_${utrReference.trim()}`,
      status: 'MANUAL_VERIFICATION_PENDING',
    },
  });

  await notifyAllAdmins({
    type: 'ADMIN_PAYMENT_VERIFICATION',
    title: 'Manual UPI Verification Required',
    message: `A member submitted UTR ${utrReference.trim()} for manual payment verification.`,
    link: '/admin/payments',
  });

  return tx;
}

/**
 * Temporary Test Mode subscription activation.
 * Only allowed when SUBSCRIPTION_TEST_MODE=true on the server.
 * Records status=TEST_MODE and paymentMethod=TEST_MODE without fake UTR/transaction IDs.
 */
export async function activateTestModeSubscription({ userId }) {
  if (!env.subscriptionTestMode) {
    throw new ForbiddenError('Subscription test mode is currently disabled.');
  }

  const config = await getPaymentConfig();
  const amountInr = Number(config.annualFeeInr || ANNUAL_MEMBERSHIP.AMOUNT_INR);
  const durationDays = Number(config.durationDays || ANNUAL_MEMBERSHIP.DURATION_DAYS);
  const durationMs = durationDays * 24 * 60 * 60 * 1000;
  const now = new Date();
  const idempotencyKey = `test_mode_${userId}_${Date.now()}_${uuidv4().slice(0, 8)}`;

  const result = await prisma.$transaction(async (txClient) => {
    const transaction = await txClient.paymentTransaction.create({
      data: {
        userId,
        amountInr,
        currency: 'INR',
        paymentMethod: 'TEST_MODE',
        gatewayOrderId: null,
        gatewayPaymentId: null,
        gatewaySignature: null,
        utrReference: null,
        idempotencyKey,
        status: 'TEST_MODE',
        paidAt: now,
      },
    });

    const latestMembership = await txClient.membership.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    const profile = await txClient.memberProfile.findUnique({ where: { userId } });
    if (profile && profile.profileStatus === 'PENDING_PAYMENT') {
      await txClient.memberProfile.update({
        where: { id: profile.id },
        data: { profileStatus: 'PENDING_APPROVAL' },
      });
    }

    const hasFutureExpiry =
      latestMembership &&
      latestMembership.status === 'ACTIVE' &&
      latestMembership.expiryDate &&
      latestMembership.expiryDate > now;

    let membership;
    if (hasFutureExpiry) {
      const newExpiry = new Date(latestMembership.expiryDate.getTime() + durationMs);
      membership = await txClient.membership.update({
        where: { id: latestMembership.id },
        data: {
          planName: ANNUAL_MEMBERSHIP.PLAN_NAME,
          amountInr,
          expiryDate: newExpiry,
          renewalDate: now,
          status: 'ACTIVE',
          isTestMode: true,
          paymentId: transaction.id,
        },
      });
    } else if (latestMembership && latestMembership.status !== 'EXPIRED') {
      membership = await txClient.membership.update({
        where: { id: latestMembership.id },
        data: {
          planName: ANNUAL_MEMBERSHIP.PLAN_NAME,
          amountInr,
          startDate: now,
          expiryDate: new Date(now.getTime() + durationMs),
          status: 'ACTIVE',
          isTestMode: true,
          paymentId: transaction.id,
        },
      });
    } else {
      membership = await txClient.membership.create({
        data: {
          userId,
          planName: ANNUAL_MEMBERSHIP.PLAN_NAME,
          amountInr,
          startDate: now,
          expiryDate: new Date(now.getTime() + durationMs),
          status: 'ACTIVE',
          isTestMode: true,
          paymentId: transaction.id,
        },
      });
    }

    return { membership, transaction };
  });

  return {
    ...result,
    testMode: true,
  };
}
