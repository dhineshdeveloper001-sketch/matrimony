import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Cross, Eye, EyeOff, Lock } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '../../contexts/AuthContext';
import ThemeToggle from '../../components/ThemeToggle';
import GoogleContinueButton from '../../components/GoogleContinueButton';

export default function LoginPage() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(identifier, password);
      if (user?.role === 'PASTOR_ADMIN') {
        navigate('/admin/dashboard');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-lightBg dark:bg-darkBg flex flex-col justify-center items-center p-4 relative">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md card-elegant p-7 sm:p-8"
      >
        <div className="text-center mb-6">
          <Link
            to="/"
            aria-label="Go to home"
            className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-violetDeep text-goldAccent mb-3"
          >
            <Cross className="w-6 h-6" />
          </Link>
          <h1 className="font-heading text-[28px] font-bold text-violetDeep dark:text-white">
            Welcome Back
          </h1>
          <p className="text-[15px] text-textLightSecondary dark:text-textDarkSecondary mt-1">
            Sign in to Grace Christian Matrimony
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-[14px] font-medium">
            {error}
          </div>
        )}

        <div className="flex justify-center mb-5">
          <GoogleContinueButton onError={setError} />
        </div>

        <div className="relative my-5">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-lavenderSoft dark:border-white/10" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-white dark:bg-darkCard px-3 text-textLightSecondary dark:text-textDarkSecondary">
              Or sign in with email / password
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label-text">Email or Mobile Number</label>
            <input
              type="text"
              required
              className="input-field"
              placeholder="name@example.com or 9876543210"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="label-text mb-0">Password</label>
              <Link to="/forgot-password" className="text-[13px] text-violetPrimary dark:text-goldAccent hover:underline">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                required
                className="input-field pr-11"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-textLightSecondary dark:text-textDarkSecondary"
                aria-label="Toggle password visibility"
              >
                {showPass ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full py-3.5">
            <Lock className="w-4 h-4" />
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="text-center text-[14px] text-textLightSecondary dark:text-textDarkSecondary mt-6">
          New to Grace Christian Matrimony?{' '}
          <Link to="/register" className="text-violetPrimary dark:text-goldAccent font-semibold hover:underline">
            Create Profile
          </Link>
        </p>
      </motion.div>
    </main>
  );
}
