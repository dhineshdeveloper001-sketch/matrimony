import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Cross, ShieldAlert } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '../../contexts/AuthContext';
import ThemeToggle from '../../components/ThemeToggle';
import EmailVerification from '../../components/EmailVerification';

function computeAge(dob) {
  if (!dob) return null;
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age -= 1;
  return age;
}

export default function RegisterAccountPage() {
  const { register, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [phase, setPhase] = useState('FORM'); // FORM | OTP
  const [isParent, setIsParent] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    gender: 'FEMALE',
    dateOfBirth: '',
    parentName: '',
    parentRelationship: 'Father',
    parentConsentGiven: false,
  });

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const age = computeAge(form.dateOfBirth);
  const minLegalAge = form.gender === 'FEMALE' ? 18 : 21;
  const isUnderage = age !== null && age < minLegalAge;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (isUnderage) {
      setError(`Minimum legal marriage age is ${minLegalAge} years.`);
      return;
    }

    setLoading(true);
    try {
      const payload = {
        fullName: form.fullName,
        email: form.email,
        phone: form.phone,
        password: form.password,
        confirmPassword: form.password,
        registeringAs: isParent ? 'PARENT_GUARDIAN' : form.gender === 'FEMALE' ? 'BRIDE' : 'GROOM',
        ...(isParent
          ? {
              parentName: form.parentName,
              parentRelationship: form.parentRelationship,
              wardName: form.fullName,
              parentConsentGiven: form.parentConsentGiven,
            }
          : {}),
      };

      await register(payload);
      localStorage.setItem(
        'cm_wizard_step1',
        JSON.stringify({
          fullName: form.fullName,
          gender: form.gender,
          dateOfBirth: form.dateOfBirth,
        })
      );
      setPhase('OTP');
    } catch (err) {
      setError(
        err.response?.data?.errors?.[0]?.message ||
          err.response?.data?.message ||
          'Registration failed. Please review your details.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEmailVerified = async () => {
    await refreshUser();
    setTimeout(() => {
      navigate('/register/wizard');
    }, 600);
  };

  return (
    <div className="min-h-screen bg-lightBg dark:bg-darkBg py-10 px-4 relative">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-xl mx-auto card-elegant p-6 sm:p-8"
      >
        <div className="text-center mb-6">
          <Link to="/" className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-violetDeep text-goldAccent mb-3">
            <Cross className="w-5 h-5" />
          </Link>
          <p className="text-[13px] font-semibold uppercase tracking-wider text-violetPrimary dark:text-goldAccent">
            Step 1 of 5 &bull; {phase === 'FORM' ? 'Account' : 'Email Verification'}
          </p>
          <h1 className="font-heading text-[28px] font-bold text-violetDeep dark:text-white mt-1">
            {phase === 'FORM' ? 'Create Your Account' : 'Confirm Your Email'}
          </h1>
        </div>

        {/* 5-step progress bar */}
        <div className="grid grid-cols-5 gap-2 mb-6">
          {[1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className={`h-2 rounded-full ${
                n === 1 ? 'bg-violetPrimary' : 'bg-lavenderSoft dark:bg-white/10'
              }`}
            />
          ))}
        </div>

        {error && (
          <div className="mb-4 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-[14px]">
            {error}
          </div>
        )}

        {phase === 'FORM' ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label-text">Bride / Groom Full Name</label>
              <input
                type="text"
                required
                className="input-field"
                placeholder="Enter full name"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="label-text">Email</label>
                <input
                  type="email"
                  required
                  className="input-field"
                  placeholder="name@example.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div>
                <label className="label-text">Mobile Number</label>
                <input
                  type="tel"
                  required
                  className="input-field"
                  placeholder="9876543210"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="label-text">Password</label>
              <input
                type="password"
                required
                className="input-field"
                placeholder="Min 8 chars, 1 uppercase, 1 number"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="label-text">Gender</label>
                <select
                  className="input-field"
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                >
                  <option value="FEMALE">Bride (Female)</option>
                  <option value="MALE">Groom (Male)</option>
                </select>
              </div>
              <div>
                <label className="label-text">
                  Date of Birth {age !== null && `(${age} yrs)`}
                </label>
                <input
                  type="date"
                  required
                  className="input-field"
                  value={form.dateOfBirth}
                  onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                />
                {isUnderage && (
                  <p className="text-[13px] text-rose-600 dark:text-rose-300 mt-1 flex items-center gap-1">
                    <ShieldAlert className="w-4 h-4" /> Minimum age is {minLegalAge} years.
                  </p>
                )}
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-[14px] text-textLightPrimary dark:text-textDarkSecondary pt-1">
              <input
                type="checkbox"
                checked={isParent}
                onChange={(e) => setIsParent(e.target.checked)}
                className="w-4 h-4 accent-violetPrimary"
              />
              I am a Parent / Guardian registering on behalf of my son or daughter
            </label>

            {isParent && (
              <div className="p-4 rounded-xl bg-lavenderSoft/60 dark:bg-white/5 border border-violetPrimary/20 space-y-3">
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    className="input-field"
                    placeholder="Parent / Guardian Name"
                    required
                    value={form.parentName}
                    onChange={(e) => setForm({ ...form, parentName: e.target.value })}
                  />
                  <select
                    className="input-field"
                    value={form.parentRelationship}
                    onChange={(e) => setForm({ ...form, parentRelationship: e.target.value })}
                  >
                    <option value="Father">Father</option>
                    <option value="Mother">Mother</option>
                    <option value="Guardian">Guardian</option>
                  </select>
                </div>
                <label className="flex items-start gap-2 text-[14px] text-textLightPrimary dark:text-textDarkSecondary">
                  <input
                    type="checkbox"
                    required
                    checked={form.parentConsentGiven}
                    onChange={(e) => setForm({ ...form, parentConsentGiven: e.target.checked })}
                    className="mt-1 w-4 h-4 accent-violetPrimary"
                  />
                  <span>I have my son/daughter’s explicit consent to create this profile.</span>
                </label>
              </div>
            )}

            <button type="submit" disabled={loading || isUnderage} className="btn-primary w-full py-3.5">
              {loading ? 'Sending Verification Code...' : 'Next: Verify Email'}
            </button>
          </form>
        ) : (
          <EmailVerification email={form.email} onVerified={handleEmailVerified} />
        )}

        <p className="text-center text-[14px] text-textLightSecondary dark:text-textDarkSecondary mt-6">
          Already have an account?{' '}
          <Link to="/login" className="text-violetPrimary dark:text-goldAccent font-semibold hover:underline">
            Login
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
