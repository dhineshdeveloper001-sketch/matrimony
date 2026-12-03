import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const nodeEnv = process.env.NODE_ENV || 'development';
const rawOrigins = [
  process.env.CORS_ORIGINS || '',
  process.env.CLIENT_URL || '',
  process.env.RENDER_EXTERNAL_URL || '',
  nodeEnv !== 'production' ? 'http://localhost:5173' : '',
]
  .join(',')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);
const devOrigins = nodeEnv !== 'production' ? ['http://localhost:5173', 'http://localhost:5174'] : [];

export const env = {
  nodeEnv,
  port: Number(process.env.PORT || 5000),
  clientUrl: (process.env.CLIENT_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:5173').trim().replace(/\/+$/, ''),
  allowedOrigins: Array.from(new Set([...rawOrigins, ...devOrigins])),
  databaseUrl: process.env.DATABASE_URL || '',
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || 'dev_access_secret_change_in_production_32chars',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'dev_refresh_secret_change_in_production_32chars',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  cookieSecret: process.env.COOKIE_SECRET || 'dev_cookie_secret_change_in_production',
  googleClientId: (process.env.GOOGLE_CLIENT_ID || '').trim().replace(/^["']|["']$/g, ''),
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  // Payment signature bypass is allowed only when explicitly enabled outside production.
  paymentSandboxEnabled:
    process.env.PAYMENT_SANDBOX_ENABLED === 'true' || (process.env.NODE_ENV || 'development') === 'test',
  subscriptionTestMode: process.env.SUBSCRIPTION_TEST_MODE === 'true',
  cashfreeAppId: process.env.CASHFREE_APP_ID || '',
  cashfreeSecretKey: process.env.CASHFREE_SECRET_KEY || '',
  cashfreeWebhookSecret: process.env.CASHFREE_WEBHOOK_SECRET || '',
  churchBeneficiaryName: process.env.CHURCH_BENEFICIARY_NAME || 'Grace Christian Fellowship Matrimony Trust',
  churchUpiId: process.env.CHURCH_UPI_ID || 'gracefellowship@upi',
  annualMembershipAmountInr: Number(process.env.ANNUAL_MEMBERSHIP_AMOUNT_INR || 1000),
  annualMembershipDays: Number(process.env.ANNUAL_MEMBERSHIP_DAYS || 365),
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || '',
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || '',
  privateUploadDir: process.env.PRIVATE_UPLOAD_DIR || path.resolve(__dirname, '../../../private_uploads'),
  publicUploadDir: process.env.PUBLIC_UPLOAD_DIR || path.resolve(__dirname, '../../../public_uploads'),
  resendApiKey: process.env.RESEND_API_KEY || '',
  emailFrom: process.env.EMAIL_FROM || 'Grace Christian Matrimony <onboarding@resend.dev>',
  otpLength: Number(process.env.OTP_LENGTH || 6),
  otpExpiryMinutes: Number(process.env.OTP_EXPIRY_MINUTES || 5),
  otpResendCooldownSeconds: Number(process.env.OTP_RESEND_COOLDOWN_SECONDS || 60),
  otpMaxAttempts: Number(process.env.OTP_MAX_ATTEMPTS || 5),
};
