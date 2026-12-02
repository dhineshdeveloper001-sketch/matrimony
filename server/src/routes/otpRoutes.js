import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  handleSendEmailOtp,
  handleVerifyEmailOtp,
  sendEmailOtpSchema,
  verifyEmailOtpSchema,
} from '../controllers/otpController.js';
import { validateBody } from '../middlewares/validate.js';

const router = Router();

const otpIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    code: 'RATE_LIMITED',
    message: 'Too many OTP requests from this IP. Please try again later.',
  },
});

const otpEmailLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyGenerator: (req) => `${req.ip}:${(req.body?.email || '').toLowerCase()}`,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    code: 'RATE_LIMITED',
    message: 'Too many OTP attempts for this email. Please try again later.',
  },
});

router.post('/email/send', otpIpLimiter, otpEmailLimiter, validateBody(sendEmailOtpSchema), handleSendEmailOtp);
router.post('/email/verify', otpIpLimiter, otpEmailLimiter, validateBody(verifyEmailOtpSchema), handleVerifyEmailOtp);

export default router;
