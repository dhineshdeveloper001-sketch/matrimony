import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  ShieldCheck,
  CreditCard,
  Settings,
  LogOut,
  Menu,
  X,
  Cross,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import ThemeToggle from '../components/ThemeToggle';

const ADMIN_MENU = [
  { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Members', to: '/admin/members', icon: Users },
  { label: 'Approvals', to: '/admin/pending', icon: ShieldCheck },
  { label: 'Payments', to: '/admin/payments', icon: CreditCard },
  { label: 'Settings', to: '/admin/settings', icon: Settings },
];

export default function AdminLayout({ children }) {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-white dark:bg-darkCard border-r border-lavenderSoft dark:border-white/10">
      <div className="p-5 border-b border-lavenderSoft dark:border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-violetDeep flex items-center justify-center text-goldAccent">
            <Cross className="w-5 h-5" />
          </div>
          <div>
            <p className="font-heading font-bold text-sm text-violetDeep dark:text-white">Pastor Admin</p>
            <p className="text-[12px] text-textLightSecondary dark:text-textDarkSecondary">Grace Matrimony</p>
          </div>
        </div>
        <button className="lg:hidden text-textLightPrimary dark:text-white" onClick={() => setOpen(false)}>
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-5 py-4 border-b border-lavenderSoft dark:border-white/10">
        <p className="text-[15px] font-semibold text-violetDeep dark:text-white truncate">{user?.fullName}</p>
        <p className="text-[13px] text-violetPrimary dark:text-goldAccent font-medium">Church Administrator</p>
      </div>

      <nav className="flex-1 py-4 px-3 space-y-1.5">
        {ADMIN_MENU.map((item) => {
          const Icon = item.icon;
          const active = location.pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setOpen(false)}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-[15px] font-medium transition ${
                active
                  ? 'bg-violetPrimary text-[var(--on-primary)]'
                  : 'text-textLightSecondary dark:text-textDarkSecondary hover:bg-lavenderSoft/70 dark:hover:bg-white/10 hover:text-violetDeep dark:hover:text-white'
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-lavenderSoft dark:border-white/10 space-y-2">
        <div className="flex items-center justify-between px-3 py-1">
          <span className="text-[14px] text-textLightSecondary dark:text-textDarkSecondary">Theme</span>
          <ThemeToggle />
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-[15px] font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
        >
          <LogOut className="w-5 h-5" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-lightBg dark:bg-darkBg transition-colors duration-200">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full">
            <SidebarContent />
          </div>
          <div className="flex-1 bg-black/50" onClick={() => setOpen(false)} />
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="lg:hidden sticky top-0 z-30 bg-white dark:bg-darkCard border-b border-lavenderSoft dark:border-white/10 px-4 py-3 flex items-center justify-between">
          <button onClick={() => setOpen(true)} className="p-1.5 rounded-lg text-violetDeep dark:text-white">
            <Menu className="w-6 h-6" />
          </button>
          <span className="font-heading font-bold text-violetDeep dark:text-white">Pastor Admin</span>
          <ThemeToggle />
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
