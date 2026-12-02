import { getResendClient } from '../config/resend.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

export function buildOtpEmailTemplate({ otp, expiryMinutes = env.otpExpiryMinutes }) {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Verify Your Email - Grace Christian Matrimony</title>
</head>
<body style="margin:0;padding:0;background-color:#FBF9FE;font-family:'Inter',Arial,sans-serif;color:#292134;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FBF9FE;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#FFFFFF;border-radius:16px;border:1px solid #EEE5F8;overflow:hidden;">
          <tr>
            <td style="background-color:#35204F;padding:28px 32px;text-align:center;">
              <p style="margin:0;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#D6B36A;font-weight:700;">
                Grace Christian Matrimony
              </p>
              <h1 style="margin:8px 0 0;font-size:24px;line-height:1.3;color:#FFFFFF;font-weight:700;">
                Welcome to Grace Christian Matrimony!
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#292134;">
                Thank you for joining our Christian community.
              </p>
              <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#655A70;">
                Please use the verification code below to verify your email address.
              </p>
              <div style="background-color:#EEE5F8;border:2px solid #7543A6;border-radius:12px;padding:20px;text-align:center;margin:0 0 24px;">
                <span style="font-size:36px;font-weight:700;letter-spacing:10px;color:#35204F;font-family:monospace;">
                  ${otp}
                </span>
              </div>
              <p style="margin:0 0 10px;font-size:14px;color:#292134;font-weight:600;">
                This verification code expires in ${expiryMinutes} minutes.
              </p>
              <p style="margin:0;font-size:13px;line-height:1.5;color:#655A70;">
                If you did not request this verification, please ignore this email.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#FBF9FE;border-top:1px solid #EEE5F8;padding:18px 32px;text-align:center;">
              <p style="margin:0;font-size:12px;color:#655A70;">
                Grace Christian Matrimony &bull; Faith, Family &amp; Fellowship
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    'Welcome to Grace Christian Matrimony!',
    '',
    'Thank you for joining our Christian community.',
    'Please use the verification code below to verify your email address:',
    '',
    `Verification Code: ${otp}`,
    '',
    `This verification code expires in ${expiryMinutes} minutes.`,
    'If you did not request this verification, please ignore this email.',
  ].join('\n');

  return { html, text };
}

export async function sendEmail({ to, subject, html, text }) {
  const resend = getResendClient();
  if (!resend) {
    throw new AppError(
      'Email delivery service is not configured. Please set a valid RESEND_API_KEY.',
      503,
      'EMAIL_SERVICE_UNCONFIGURED'
    );
  }

  const { data, error } = await resend.emails.send({
    from: env.emailFrom,
    to: Array.isArray(to) ? to : [to],
    subject,
    html,
    text,
  });

  if (error || !data?.id) {
    throw new AppError(
      error?.message || 'Failed to deliver email via Resend.',
      502,
      'EMAIL_DELIVERY_FAILED'
    );
  }

  return { sent: true, id: data.id };
}
