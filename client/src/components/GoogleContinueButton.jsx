import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { useAuth } from '../contexts/AuthContext';

export default function GoogleContinueButton({ onError }) {
  const { loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const isConfigured =
    clientId && !clientId.includes('your_google_oauth_client_id');

  const handleSuccess = async (credentialResponse) => {
    if (!credentialResponse?.credential) {
      onError?.('Google did not return a valid credential.');
      return;
    }

    setLoading(true);
    try {
      const { user, hasCompletedRegistration } = await loginWithGoogle(
        credentialResponse.credential
      );

      if (user?.role === 'PASTOR_ADMIN') {
        navigate('/admin/dashboard');
      } else if (hasCompletedRegistration) {
        navigate('/dashboard');
      } else {
        navigate('/welcome');
      }
    } catch (err) {
      onError?.(
        err.response?.data?.message || 'Google sign-in failed. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  if (!isConfigured) {
    return (
      <div className="p-3 rounded-xl bg-lavenderSoft/70 dark:bg-white/10 border border-violetPrimary/20 text-[13px] text-violetDeep dark:text-textDarkSecondary">
        Set <code>VITE_GOOGLE_CLIENT_ID</code> in <code>client/.env</code> to enable Google Sign-In.
      </div>
    );
  }

  return (
    <div className={`inline-flex flex-col items-start ${loading ? 'opacity-60 pointer-events-none' : ''}`}>
      <GoogleLogin
        onSuccess={handleSuccess}
        onError={() => onError?.('Google authentication was cancelled or failed.')}
        text="continue_with"
        shape="pill"
        size="large"
        theme="outline"
      />
    </div>
  );
}
