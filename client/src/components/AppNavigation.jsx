import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  CreditCard,
  Cross,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Search,
  Settings,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';
import { optimizeCloudinaryUrl } from '../utils/image';
import ThemeToggle from './ThemeToggle';

function getInitials(name) {
  if (!name) return 'GM';
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

function NavContent({
  navItems,
  user,
  isAdmin,
  unreadCount,
  currentPath,
  onNavigate,
  onRequestLogout,
  showCloseButton,
  onClose,
}) {
  const avatarUrl = user?.profile?.photos?.[0]?.url || user?.photoUrl || '';

  return (
    <div
      className="flex flex-col h-full border-r select-none"
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--border)',
        color: 'var(--text)',
      }}
    >
      {/* Top Brand Header */}
      <div
        className="px-5 py-4 border-b flex items-center justify-between gap-2"
        style={{ borderColor: 'var(--border)' }}
      >
        <Link
          to="/"
          onClick={onNavigate}
          className="flex items-center gap-2.5 min-w-0 focus:outline-none"
        >
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-sm"
            style={{
              backgroundColor: 'var(--primary-dark)',
              color: 'var(--accent)',
            }}
          >
            <Cross className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="block font-heading font-bold text-[15px] leading-tight truncate text-[var(--text)]">
              Grace Matrimony
            </span>
            {isAdmin && (
              <span className="block text-[11px] font-medium text-[var(--primary)] truncate">
                Pastor Admin
              </span>
            )}
          </div>
        </Link>

        {showCloseButton && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="p-2 rounded-lg text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--primary-soft)] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Logged-in User Profile Summary */}
      {user && (
        <div
          className="px-4 py-3.5 border-b flex items-center gap-3"
          style={{ borderColor: 'var(--border)' }}
        >
          {avatarUrl ? (
            <img
              src={optimizeCloudinaryUrl(avatarUrl, 80)}
              alt={user.fullName || 'User'}
              width={40}
              height={40}
              className="w-10 h-10 rounded-full object-cover shrink-0 border"
              style={{ borderColor: 'var(--border)' }}
              loading="lazy"
              decoding="async"
            />
          ) : (
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
              style={{
                backgroundColor: 'var(--primary-soft)',
                color: 'var(--primary)',
              }}
            >
              {getInitials(user.fullName)}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold truncate text-[var(--text)]">
              {user.fullName || 'Member'}
            </p>
            <p className="text-[12px] truncate text-[var(--muted)]">
              {isAdmin
                ? 'Church Administrator'
                : user?.profile?.matrimonyId || 'Grace Member'}
            </p>
          </div>
        </div>
      )}

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1" aria-label="Main Navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active =
            item.to === '/'
              ? currentPath === '/'
              : currentPath === item.to ||
                (item.matchPrefix && currentPath.startsWith(item.matchPrefix));

          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              className={`nav-link flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-[14px] font-medium transition-colors duration-150 min-h-[44px] ${
                active ? 'nav-link-active' : ''
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>

              {item.showBadge && unreadCount > 0 && (
                <span
                  className="px-2 py-0.5 text-[11px] font-bold rounded-full shrink-0"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--accent)',
                          color: 'var(--on-accent)',
                        }
                      : {
                          backgroundColor: 'var(--primary)',
                          color: 'var(--on-primary)',
                        }
                  }
                >
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Bottom Controls */}
      <div
        className="p-3 border-t space-y-2"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="flex items-center justify-between px-3 py-1">
          <span className="text-[13px] font-medium text-[var(--muted)]">Appearance</span>
          <ThemeToggle />
        </div>

        {user && (
          <button
            type="button"
            onClick={onRequestLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[14px] font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors min-h-[44px]"
          >
            <LogOut className="w-[18px] h-[18px] shrink-0" />
            <span>Logout</span>
          </button>
        )}
      </div>
    </div>
  );
}

function AppNavigation() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const isAdmin = user?.role === 'PASTOR_ADMIN';

  // Fetch unread count when the user changes or notifications are updated.
  const refreshUnread = useCallback(() => {
    let active = true;
    if (!user || isAdmin) {
      setUnreadCount(0);
      return () => {
        active = false;
      };
    }
    api
      .get('/notifications')
      .then((res) => {
        if (!active) return;
        const items = res.data?.data?.items || [];
        setUnreadCount(items.filter((n) => !n.isRead).length);
      })
      .catch(() => {
        if (active) setUnreadCount(0);
      });
    return () => {
      active = false;
    };
  }, [user, isAdmin]);

  useEffect(() => {
    const cancel = refreshUnread();
    return cancel;
  }, [refreshUnread]);

  useEffect(() => {
    const handleUpdate = () => refreshUnread();
    window.addEventListener('notifications:updated', handleUpdate);
    return () => window.removeEventListener('notifications:updated', handleUpdate);
  }, [refreshUnread]);

  // Prevent background scrolling when mobile drawer or logout dialog is open
  useEffect(() => {
    if (drawerOpen || confirmLogout) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [drawerOpen, confirmLogout]);

  // Close drawer on route change
  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  const navItems = useMemo(() => {
    if (!user) {
      return [
        { label: 'Home', to: '/', icon: Home },
        { label: 'Find Your Partner', to: '/search', icon: Search },
        { label: 'Login', to: '/login', icon: LogIn },
        { label: 'Register', to: '/register', icon: UserPlus },
      ];
    }

    if (isAdmin) {
      return [
        { label: 'Home', to: '/', icon: Home },
        { label: 'Find Your Partner', to: '/search', icon: Search },
        { label: 'My Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
        { label: 'Members', to: '/admin/members', icon: Users, matchPrefix: '/admin/members' },
        { label: 'Payments', to: '/admin/payments', icon: CreditCard },
        { label: 'Notifications', to: '/admin/notifications', icon: Bell },
        { label: 'Settings', to: '/admin/settings', icon: Settings },
      ];
    }

    return [
      { label: 'Home', to: '/', icon: Home },
      { label: 'Find Your Partner', to: '/search', icon: Search },
      { label: 'My Dashboard', to: '/dashboard', icon: LayoutDashboard },
      { label: 'My Profile', to: '/register/wizard', icon: User },
      { label: 'Notifications', to: '/notifications', icon: Bell, showBadge: true },
      { label: 'Settings', to: '/settings', icon: Settings },
    ];
  }, [user, isAdmin]);

  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  const handleRequestLogout = useCallback(() => {
    setDrawerOpen(false);
    setConfirmLogout(true);
  }, []);

  const handleConfirmLogout = useCallback(async () => {
    setLoggingOut(true);
    try {
      await logout();
      setConfirmLogout(false);
      navigate('/login');
    } finally {
      setLoggingOut(false);
    }
  }, [logout, navigate]);

  return (
    <>
      {/* Desktop Fixed Left Sidebar (~250px) */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 w-[250px] z-40 shadow-sm">
        <NavContent
          navItems={navItems}
          user={user}
          isAdmin={isAdmin}
          unreadCount={unreadCount}
          currentPath={location.pathname}
          onNavigate={closeDrawer}
          onRequestLogout={handleRequestLogout}
          showCloseButton={false}
        />
      </aside>

      {/* Mobile Compact Header: Logo Left, Hamburger Right */}
      <header
        className="lg:hidden sticky top-0 z-30 h-14 px-4 border-b flex items-center justify-between shadow-sm"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
        }}
      >
        <Link to="/" className="flex items-center gap-2 min-w-0">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--primary-dark)',
              color: 'var(--accent)',
            }}
          >
            <Cross className="w-4 h-4" />
          </div>
          <span className="font-heading font-bold text-[15px] truncate text-[var(--text)]">
            Grace Matrimony
          </span>
        </Link>

        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open navigation menu"
          aria-expanded={drawerOpen}
          className="p-2 rounded-lg text-[var(--text)] hover:bg-[var(--primary-soft)] transition-colors"
        >
          <Menu className="w-6 h-6" />
        </button>
      </header>

      {/* Mobile Slide-In Left Drawer */}
      <div
        className={`lg:hidden fixed inset-0 z-50 transition-opacity duration-200 ${
          drawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!drawerOpen}
        inert={!drawerOpen}
      >
        {/* Backdrop */}
        <div
          className="absolute inset-0 bg-black/50"
          onClick={closeDrawer}
        />

        {/* Drawer Panel */}
        <div
          className={`relative w-[260px] max-w-[85vw] h-full shadow-xl transform transition-transform duration-200 ease-out ${
            drawerOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <NavContent
            navItems={navItems}
            user={user}
            isAdmin={isAdmin}
            unreadCount={unreadCount}
            currentPath={location.pathname}
            onNavigate={closeDrawer}
            onRequestLogout={handleRequestLogout}
            showCloseButton
            onClose={closeDrawer}
          />
        </div>
      </div>

      {/* Logout Confirmation Modal */}
      {confirmLogout && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-confirm-title"
        >
          <div className="card-elegant max-w-sm w-full p-6 space-y-4 shadow-xl">
            <h2
              id="logout-confirm-title"
              className="font-heading text-lg font-bold text-[var(--text)]"
            >
              Confirm Logout
            </h2>
            <p className="text-[14px] text-[var(--muted)]">
              Are you sure you want to log out of Grace Christian Matrimony?
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={loggingOut}
                onClick={() => setConfirmLogout(false)}
                className="btn-outline py-2 px-4 text-[14px]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={loggingOut}
                onClick={handleConfirmLogout}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-[14px] font-semibold bg-rose-600 text-white hover:bg-rose-700 transition disabled:opacity-50"
              >
                <LogOut className="w-4 h-4" />
                {loggingOut ? 'Logging out...' : 'Logout'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default memo(AppNavigation);
