import { Resend } from 'resend';
import { env } from '../config/env.js';

let resendClient = null;

export function getResendClient() {
  if (resendClient) return resendClient;

  const key = env.resendApiKey?.trim();
  if (!key || key === 're_your_actual_api_key') {
    return null;
  }

  resendClient = new Resend(key);
  return resendClient;
}
