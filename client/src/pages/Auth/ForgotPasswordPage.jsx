import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import ThemeToggle from '../../components/ThemeToggle';

export default function ForgotPasswordPage() {
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const navigate = useNavigate();

  const sendOtp = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      const res = await api.post('/auth/forgot-password', { email });
      setMsg(res.data.message + (res.data.devOtp ? ` (Dev OTP: ${res.data.devOtp})` : ''));
      setStep(2);
    } catch (error) {
      setErr(error.response?.data?.message || 'Unable to process request');
    }
  };

  const reset = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      await api.post('/auth/reset-password', { email, otp, newPassword });
      navigate('/login');
    } catch (error) {
      setErr(error.response?.data?.message || 'Reset failed');
    }
  };

  return (
    <div className="min-h-screen bg-lightBg dark:bg-darkBg flex items-center justify-center p-4 relative">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md card-elegant p-8">
        <h1 className="font-heading text-[28px] font-bold text-violetDeep dark:text-white">Reset Password</h1>
        {msg && <p className="mt-3 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 text-[14px]">{msg}</p>}
        {err && <p className="mt-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-200 text-[14px]">{err}</p>}

        {step === 1 ? (
          <form onSubmit={sendOtp} className="mt-5 space-y-4">
            <div>
              <label className="label-text">Registered Email</label>
              <input
                type="email"
                required
                className="input-field"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-primary w-full">Send Reset OTP</button>
          </form>
        ) : (
          <form onSubmit={reset} className="mt-5 space-y-4">
            <div>
              <label className="label-text">6-digit OTP</label>
              <input className="input-field" placeholder="Enter OTP" required value={otp} onChange={(e) => setOtp(e.target.value)} />
            </div>
            <div>
              <label className="label-text">New Password</label>
              <input type="password" className="input-field" placeholder="Min 8 chars, 1 upper, 1 digit" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            </div>
            <button type="submit" className="btn-primary w-full">Update Password</button>
          </form>
        )}

        <Link to="/login" className="block text-center text-[14px] text-textLightSecondary dark:text-textDarkSecondary mt-5 hover:underline">
          Back to Login
        </Link>
      </div>
    </div>
  );
}
