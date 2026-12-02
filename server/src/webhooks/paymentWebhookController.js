import crypto from 'crypto';
import prisma from '../config/prisma.js';
import { env } from '../config/env.js';
import {
  processSuccessfulPayment,
  verifyRazorpayWebhookSignature,
} from '../services/paymentService.js';

export async function handleRazorpayWebhook(req, res, next) {
  try {
    const signature = req.headers['x-razorpay-signature'];
    const rawBody = req.rawBody;

    if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
      return res.status(400).json({ success: false, message: 'Invalid webhook signature' });
    }

    const event = req.body;
    if (event.event === 'payment.captured' || event.event === 'order.paid') {
      const paymentEntity = event.payload?.payment?.entity;
      if (paymentEntity?.order_id) {
        await processSuccessfulPayment({
          gatewayOrderId: paymentEntity.order_id,
          gatewayPaymentId: paymentEntity.id,
          gatewaySignature: signature,
          webhookPayload: event,
        });
      }
    } else if (event.event === 'payment.failed') {
      const paymentEntity = event.payload?.payment?.entity;
      if (paymentEntity?.order_id) {
        await prisma.paymentTransaction.updateMany({
          where: { gatewayOrderId: paymentEntity.order_id, status: { not: 'SUCCESS' } },
          data: {
            status: 'FAILED',
            failureReason: paymentEntity.error_description || 'Payment failed at gateway',
            webhookPayload: event,
          },
        });
      }
    }

    return res.json({ received: true });
  } catch (err) {
    return next(err);
  }
}

export async function handleCashfreeWebhook(req, res, next) {
  try {
    const signature = req.headers['x-webhook-signature'];
    const timestamp = req.headers['x-webhook-timestamp'];
    const rawBody = req.rawBody;

    if (!env.cashfreeWebhookSecret || !signature || !timestamp || !rawBody) {
      return res.status(400).json({ success: false, message: 'Invalid Cashfree webhook headers' });
    }

    const expected = crypto
      .createHmac('sha256', env.cashfreeWebhookSecret)
      .update(`${timestamp}${rawBody}`)
      .digest('base64');

    if (expected !== signature) {
      return res.status(400).json({ success: false, message: 'Invalid Cashfree webhook signature' });
    }

    const data = req.body?.data;
    if (req.body?.type === 'PAYMENT_SUCCESS_WEBHOOK' && data?.order?.order_id) {
      await processSuccessfulPayment({
        gatewayOrderId: data.order.order_id,
        gatewayPaymentId: String(data.payment?.cf_payment_id || ''),
        gatewaySignature: signature,
        webhookPayload: req.body,
      });
    }

    return res.json({ received: true });
  } catch (err) {
    return next(err);
  }
}
