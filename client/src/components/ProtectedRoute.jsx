import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function ProtectedRoute({ children, allowedRoles = [] }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-lightBg dark:bg-darkBg">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-4 border-lavenderSoft border-t-violetPrimary animate-spin" />
          <p className="text-[15px] text-textLightSecondary dark:text-textDarkSecondary font-medium">
            Loading Grace Christian Matrimony...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return <Navigate to={user.role === 'PASTOR_ADMIN' ? '/admin/dashboard' : '/dashboard'} replace />;
  }

  return children;
}
