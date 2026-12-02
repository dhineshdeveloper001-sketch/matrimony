import { Router } from 'express';
import {
  handleRazorpayWebhook,
  handleCashfreeWebhook,
} from '../webhooks/paymentWebhookController.js';

const router = Router();

router.post('/razorpay', handleRazorpayWebhook);
router.post('/cashfree', handleCashfreeWebhook);

export default router;
