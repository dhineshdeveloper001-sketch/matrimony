import { OAuth2Client } from 'google-auth-library';
import { env } from '../config/env.js';
import { AppError, UnauthorizedError } from '../utils/errors.js';

let client = null;

function getClient() {
  if (!env.googleClientId || env.googleClientId.includes('your_google_oauth_client_id')) {
    throw new AppError(
      'Google OAuth is not configured on the server. Set GOOGLE_CLIENT_ID.',
      503,
      'GOOGLE_OAUTH_UNCONFIGURED'
    );
  }
  if (!client) {
    client = new OAuth2Client(env.googleClientId);
  }
  return client;
}

export async function verifyGoogleIdToken(idToken) {
  if (!idToken || typeof idToken !== 'string') {
    throw new UnauthorizedError('Google ID token is required.');
  }

  const oauthClient = getClient();
  let ticket;
  try {
    ticket = await oauthClient.verifyIdToken({
      idToken,
      audience: env.googleClientId,
    });
  } catch {
    throw new UnauthorizedError('Invalid or expired Google credential.');
  }

  const payload = ticket.getPayload();
  if (!payload || !payload.sub || !payload.email || payload.email_verified !== true) {
    throw new UnauthorizedError('Google account email must be verified.');
  }

  return {
    googleId: payload.sub,
    email: payload.email.trim().toLowerCase(),
    fullName: (payload.name || payload.email.split('@')[0]).trim(),
  };
}
