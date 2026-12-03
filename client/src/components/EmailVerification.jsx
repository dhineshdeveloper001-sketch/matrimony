import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { MailCheck, RefreshCw, ShieldCheck, Loader2 } from 'lucide-react';
import OTPInput from './OTPInput';
import api from '../services/api';

export default function EmailVerification({
  email,
  initialCooldown = 60,
  onVerified,
}) {
  const [otp, setOtp] = useState('');
  const [cooldown, setCooldown] = useState(initialCooldown);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleVerify = async (e) => {
    e.preventDefault();
    if (otp.length !== 6) {
      setError('Please enter all 6 digits of your verification code.');
      return;
    }

    setError('');
    setSuccess('');
    setVerifying(true);
    try {
      await api.post('/otp/email/verify', { email, otp });
      setSuccess('Email verified successfully!');
      if (onVerified) {
        await onVerified();
      }
    } catch (err) {
      setError(
        err.response?.data?.errors?.[0]?.message ||
          err.response?.data?.message ||
          'Verification failed. Please check your code.'
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setError('');
    setSuccess('');
    setResending(true);
    try {
      const res = await api.post('/otp/email/send', { email });
      setOtp('');
      setCooldown(res.data?.data?.cooldownSeconds || 60);
      setSuccess('A new 6-digit verification code has been sent to your email.');
    } catch (err) {
      const retryAfter = err.response?.data?.details?.retryAfter;
      if (retryAfter) setCooldown(retryAfter);
      setError(err.response?.data?.message || 'Unable to resend verification code.');
    } finally {
      setResending(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-5"
    >
      <div className="p-4 rounded-2xl bg-lavenderSoft/70 dark:bg-white/10 border border-violetPrimary/20 text-center">
        <div className="w-11 h-11 rounded-full bg-violetPrimary text-[var(--on-primary)] flex items-center justify-center mx-auto mb-2.5">
          <MailCheck className="w-5 h-5" />
        </div>
        <h2 className="font-heading text-xl font-bold text-violetDeep dark:text-white">
          Verify Your Email
        </h2>
        <p className="text-[14px] text-textLightSecondary dark:text-textDarkSecondary mt-1">
          We sent a 6-digit verification code to
        </p>
        <p className="text-[15px] font-semibold text-violetDeep dark:text-goldAccent mt-0.5 break-all">
          {email}
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-[14px]">
          {error}
        </div>
      )}

      {success && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-[14px]">
          {success}
        </div>
      )}

      <form onSubmit={handleVerify} className="space-y-5">
        <div>
          <label className="label-text text-center block mb-3">Enter 6-Digit Verification Code</label>
          <OTPInput value={otp} onChange={setOtp} disabled={verifying} />
        </div>

        <button
          type="submit"
          disabled={verifying || otp.length !== 6}
          className="btn-primary w-full py-3.5"
        >
          {verifying ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" /> Verifying...
            </>
          ) : (
            <>
              <ShieldCheck className="w-4 h-4" /> Verify Email
            </>
          )}
        </button>
      </form>

      <div className="text-center pt-2">
        <button
          type="button"
          onClick={handleResend}
          disabled={cooldown > 0 || resending}
          className="inline-flex items-center gap-2 text-[14px] font-semibold text-violetPrimary dark:text-goldAccent disabled:opacity-50 disabled:cursor-not-allowed hover:underline"
        >
          <RefreshCw className={`w-4 h-4 ${resending ? 'animate-spin' : ''}`} />
          {cooldown > 0
            ? `Resend OTP in ${cooldown}s`
            : resending
            ? 'Sending...'
            : 'Resend OTP'}
        </button>
      </div>
    </motion.div>
  );
}
