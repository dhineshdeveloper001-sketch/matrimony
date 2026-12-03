import prisma from '../config/prisma.js';
import { env } from '../config/env.js';
import { ForbiddenError, ValidationError } from '../utils/errors.js';
import {
  activateTestModeSubscription,
  createMembershipOrder,
  generateChurchUpiQr,
  getPaymentConfig,
  processSuccessfulPayment,
  submitManualUpi,
  verifyRazorpayPaymentSignature,
} from '../services/paymentService.js';
import { savePrivateDocument } from '../services/uploadService.js';

export async function getMyMembership(req, res, next) {
  try {
    const [memberships, transactions, config] = await Promise.all([
      prisma.membership.findMany({
        where: { userId: req.user.id },
        orderBy: { createdAt: 'desc' },
        include: { payment: true },
      }),
      prisma.paymentTransaction.findMany({
        where: { userId: req.user.id },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          amountInr: true,
          currency: true,
          paymentMethod: true,
          gatewayOrderId: true,
          gatewayPaymentId: true,
          utrReference: true,
          status: true,
          failureReason: true,
          paidAt: true,
          createdAt: true,
        },
      }),
      getPaymentConfig(),
    ]);

    const currentMembership = memberships[0] || null;
    let daysRemaining = null;
    if (currentMembership?.expiryDate) {
      daysRemaining = Math.max(
        0,
        Math.ceil((new Date(currentMembership.expiryDate) - new Date()) / (1000 * 60 * 60 * 24))
      );
    }

    const manualUpiDetails = config.manualUpiEnabled
      ? await generateChurchUpiQr(config.annualFeeInr)
      : null;

    return res.json({
      success: true,
      data: {
        currentMembership,
        daysRemaining,
        membershipHistory: memberships,
        transactions,
        paymentConfig: {
          annualFeeInr: config.annualFeeInr,
          durationDays: config.durationDays,
          razorpayEnabled: config.razorpayEnabled,
          manualUpiEnabled: config.manualUpiEnabled,
          subscriptionTestMode: env.subscriptionTestMode,
        },
        manualUpiDetails,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function createOrder(req, res, next) {
  try {
    const order = await createMembershipOrder({ userId: req.user.id, isRenewal: false });
    return res.status(201).json({
      success: true,
      data: order,
    });
  } catch (err) {
    return next(err);
  }
}

export async function renewMembership(req, res, next) {
  try {
    const order = await createMembershipOrder({ userId: req.user.id, isRenewal: true });
    return res.status(201).json({
      success: true,
      message: 'Renewal payment order created.',
      data: order,
    });
  } catch (err) {
    return next(err);
  }
}

export async function verifyPayment(req, res, next) {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      throw new ValidationError('Missing Razorpay payment verification fields.');
    }

    const hasRealSecret =
      env.razorpayKeySecret && !env.razorpayKeySecret.includes('your_razorpay_key_secret');

    if (hasRealSecret) {
      const valid = verifyRazorpayPaymentSignature({
        orderId: razorpay_order_id,
        paymentId: razorpay_payment_id,
        signature: razorpay_signature,
      });
      if (!valid) {
        await prisma.paymentTransaction.updateMany({
          where: { gatewayOrderId: razorpay_order_id },
          data: { status: 'FAILED', failureReason: 'Signature verification failed' },
        });
        throw new ValidationError('Payment signature verification failed.');
      }
    } else if (env.nodeEnv === 'production' || !env.paymentSandboxEnabled) {
      throw new ValidationError(
        'Razorpay gateway secret is not configured. Payment verification is unavailable.'
      );
    }

    const result = await processSuccessfulPayment({
      gatewayOrderId: razorpay_order_id,
      gatewayPaymentId: razorpay_payment_id,
      gatewaySignature: razorpay_signature,
    });

    return res.json({
      success: true,
      message: 'Payment verified successfully.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function submitManualUpiPayment(req, res, next) {
  try {
    const { utrReference } = req.body;
    let receiptStoragePath = null;
    if (req.file) {
      const saved = await savePrivateDocument(req.file);
      receiptStoragePath = saved.storagePath;
    }

    const tx = await submitManualUpi({
      userId: req.user.id,
      utrReference,
      receiptStoragePath,
    });

    return res.status(201).json({
      success: true,
      message: 'Manual UPI reference submitted. Your membership will be activated after Pastor/Admin verification.',
      data: tx,
    });
  } catch (err) {
    return next(err);
  }
}

export async function activateTestSubscription(req, res, next) {
  try {
    if (!env.subscriptionTestMode) {
      throw new ForbiddenError('Subscription test mode is currently disabled.');
    }

    const result = await activateTestModeSubscription({ userId: req.user.id });
    return res.status(201).json({
      success: true,
      message: 'Paid for Test Mode',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}
