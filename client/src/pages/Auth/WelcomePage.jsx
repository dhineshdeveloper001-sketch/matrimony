import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Cross, ArrowRight, CheckCircle2, LogOut } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import ThemeToggle from '../../components/ThemeToggle';

export default function WelcomePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) return;
    if (user.role === 'PASTOR_ADMIN') {
      navigate('/admin/dashboard', { replace: true });
    } else if (user.hasCompletedRegistration) {
      navigate('/dashboard', { replace: true });
    }
  }, [user, navigate]);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-lightBg dark:bg-darkBg flex flex-col justify-center items-center p-4 relative">
      <div className="absolute top-4 right-4 flex items-center gap-2">
        <ThemeToggle />
        <button
          onClick={handleLogout}
          className="btn-outline py-2 px-3.5 text-[14px]"
          title="Sign out"
        >
          <LogOut className="w-4 h-4" /> Logout
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-lg card-elegant p-8 text-center space-y-5"
      >
        <div className="w-14 h-14 rounded-2xl bg-violetDeep text-goldAccent flex items-center justify-center mx-auto">
          <Cross className="w-7 h-7" />
        </div>

        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-lavenderSoft dark:bg-white/10 text-violetDeep dark:text-goldAccent text-[13px] font-semibold">
            <CheckCircle2 className="w-4 h-4" /> Signed in as {user?.email}
          </span>
          <h1 className="font-heading text-[28px] sm:text-[32px] font-bold text-violetDeep dark:text-white mt-4">
            Welcome, {user?.fullName}!
          </h1>
          <p className="text-[16px] text-textLightSecondary dark:text-textDarkSecondary mt-2 leading-relaxed">
            Welcome! Complete your matrimony profile to get started.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-lavenderSoft/50 dark:bg-white/5 text-left text-[14px] text-textLightSecondary dark:text-textDarkSecondary space-y-1.5">
          <p className="font-semibold text-violetDeep dark:text-white">What happens next:</p>
          <p>1. Complete your personal, Christian, family, and preference details.</p>
          <p>2. Submit your profile for Pastor verification &amp; annual membership.</p>
          <p>3. Discover Pastor-verified Christian matches and connect with families.</p>
        </div>

        <Link to="/register/wizard" className="btn-primary w-full py-3.5 text-[16px]">
          Register Now <ArrowRight className="w-5 h-5" />
        </Link>
      </motion.div>
    </div>
  );
}
