import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import ProtectedRoute from './components/ProtectedRoute';
import MoodPaletteSwitcher from './components/MoodPaletteSwitcher';

import LandingPage from './pages/Home/LandingPage';

const LoginPage = lazy(() => import('./pages/Auth/LoginPage'));
const WelcomePage = lazy(() => import('./pages/Auth/WelcomePage'));
const ForgotPasswordPage = lazy(() => import('./pages/Auth/ForgotPasswordPage'));
const ProfileWizardPage = lazy(() => import('./pages/Registration/ProfileWizardPage'));
const MemberDashboardPage = lazy(() => import('./pages/Dashboard/MemberDashboardPage'));
const FindMatchesPage = lazy(() => import('./pages/Search/FindMatchesPage'));
const ProfileDetailPage = lazy(() => import('./pages/Profiles/ProfileDetailPage'));
const MembershipPage = lazy(() => import('./pages/Membership/MembershipPage'));
const InterestsPage = lazy(() => import('./pages/Interests/InterestsPage'));
const MessagesPage = lazy(() => import('./pages/Messages/MessagesPage'));
const NotificationsPage = lazy(() => import('./pages/Notifications/NotificationsPage'));
const SettingsPage = lazy(() => import('./pages/Settings/SettingsPage'));
const AdminDashboardPage = lazy(() => import('./pages/Admin/AdminDashboardPage'));
const AdminMembersPage = lazy(() => import('./pages/Admin/AdminMembersPage'));
const AdminMemberDetailPage = lazy(() => import('./pages/Admin/AdminMemberDetailPage'));
const AdminPaymentsPage = lazy(() => import('./pages/Admin/AdminPaymentsPage'));
const AdminOperationsPage = lazy(() => import('./pages/Admin/AdminOperationsPage'));
const LegalPage = lazy(() => import('./pages/Legal/LegalPage'));

const MEMBER_ROLES = ['MEMBER', 'PARENT_GUARDIAN'];
const ADMIN_ROLES = ['PASTOR_ADMIN'];

function RouteFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-lightBg dark:bg-darkBg">
      <div className="w-9 h-9 rounded-full border-4 border-lavenderSoft border-t-violetPrimary animate-spin" />
    </div>
  );
}

export default function App() {
  return (
    <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID || ''}>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                {/* Public */}
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<Navigate to="/" replace />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/welcome" element={<ProtectedRoute allowedRoles={MEMBER_ROLES}><WelcomePage /></ProtectedRoute>} />
              <Route path="/legal/privacy" element={<LegalPage type="privacy" />} />
              <Route path="/legal/terms" element={<LegalPage type="terms" />} />
              <Route path="/legal/refund" element={<LegalPage type="refund" />} />

              {/* Member & Parent/Guardian */}
              <Route path="/dashboard" element={<ProtectedRoute allowedRoles={MEMBER_ROLES}><MemberDashboardPage /></ProtectedRoute>} />
              <Route path="/my-profile" element={<ProtectedRoute allowedRoles={MEMBER_ROLES}><MemberDashboardPage /></ProtectedRoute>} />
              <Route path="/register/wizard" element={<ProtectedRoute allowedRoles={MEMBER_ROLES}><ProfileWizardPage /></ProtectedRoute>} />
              <Route path="/search" element={<ProtectedRoute allowedRoles={[...MEMBER_ROLES, ...ADMIN_ROLES]}><FindMatchesPage /></ProtectedRoute>} />
              <Route path="/recommended" element={<ProtectedRoute allowedRoles={MEMBER_ROLES}><MemberDashboardPage /></ProtectedRoute>} />
              <Route path="/profiles/:id" element={<ProtectedRoute allowedRoles={[...MEMBER_ROLES, ...ADMIN_ROLES]}><ProfileDetailPage /></ProtectedRoute>} />
              <Route path="/interests/received" element={<ProtectedRoute allowedRoles={MEMBER_ROLES}><InterestsPage mode="received" /></ProtectedRoute>} />
              <Route path="/interests/sent" element={<ProtectedRoute allowedRoles={MEMBER_ROLES}><InterestsPage mode="sent" /></ProtectedRoute>} />
              <Route path="/shortlists" element={<ProtectedRoute allowedRoles={MEMBER_ROLES}><InterestsPage mode="shortlist" /></ProtectedRoute>} />
              <Route path="/messages" element={<ProtectedRoute allowedRoles={MEMBER_ROLES}><MessagesPage /></ProtectedRoute>} />
              <Route path="/membership" element={<ProtectedRoute allowedRoles={MEMBER_ROLES}><MembershipPage /></ProtectedRoute>} />
              <Route path="/payments" element={<ProtectedRoute allowedRoles={MEMBER_ROLES}><MembershipPage /></ProtectedRoute>} />
              <Route path="/notifications" element={<ProtectedRoute allowedRoles={MEMBER_ROLES}><NotificationsPage /></ProtectedRoute>} />
              <Route path="/settings" element={<ProtectedRoute allowedRoles={MEMBER_ROLES}><SettingsPage /></ProtectedRoute>} />

              {/* Pastor / Admin */}
              <Route path="/admin/dashboard" element={<ProtectedRoute allowedRoles={ADMIN_ROLES}><AdminDashboardPage /></ProtectedRoute>} />
              <Route path="/admin/analytics" element={<ProtectedRoute allowedRoles={ADMIN_ROLES}><AdminDashboardPage /></ProtectedRoute>} />
              <Route path="/admin/members" element={<ProtectedRoute allowedRoles={ADMIN_ROLES}><AdminMembersPage /></ProtectedRoute>} />
              <Route path="/admin/pending" element={<ProtectedRoute allowedRoles={ADMIN_ROLES}><AdminMembersPage filterStatus="PENDING_APPROVAL" /></ProtectedRoute>} />
              <Route path="/admin/verification" element={<ProtectedRoute allowedRoles={ADMIN_ROLES}><AdminMembersPage filterStatus="PENDING_APPROVAL" /></ProtectedRoute>} />
              <Route path="/admin/active" element={<ProtectedRoute allowedRoles={ADMIN_ROLES}><AdminMembersPage filterStatus="APPROVED" /></ProtectedRoute>} />
              <Route path="/admin/expired" element={<ProtectedRoute allowedRoles={ADMIN_ROLES}><AdminMembersPage /></ProtectedRoute>} />
              <Route path="/admin/members/:id" element={<ProtectedRoute allowedRoles={ADMIN_ROLES}><AdminMemberDetailPage /></ProtectedRoute>} />
              <Route path="/admin/payments" element={<ProtectedRoute allowedRoles={ADMIN_ROLES}><AdminPaymentsPage /></ProtectedRoute>} />
              <Route path="/admin/memberships" element={<ProtectedRoute allowedRoles={ADMIN_ROLES}><AdminPaymentsPage /></ProtectedRoute>} />
              <Route path="/admin/reports" element={<ProtectedRoute allowedRoles={ADMIN_ROLES}><AdminOperationsPage section="reports" /></ProtectedRoute>} />
              <Route path="/admin/churches" element={<ProtectedRoute allowedRoles={ADMIN_ROLES}><AdminOperationsPage section="churches" /></ProtectedRoute>} />
              <Route path="/admin/denominations" element={<ProtectedRoute allowedRoles={ADMIN_ROLES}><AdminOperationsPage section="denominations" /></ProtectedRoute>} />
              <Route path="/admin/notifications" element={<ProtectedRoute allowedRoles={ADMIN_ROLES}><AdminDashboardPage /></ProtectedRoute>} />
              <Route path="/admin/audit-logs" element={<ProtectedRoute allowedRoles={ADMIN_ROLES}><AdminOperationsPage section="audit-logs" /></ProtectedRoute>} />
              <Route path="/admin/settings" element={<ProtectedRoute allowedRoles={ADMIN_ROLES}><AdminOperationsPage section="settings" /></ProtectedRoute>} />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
          <MoodPaletteSwitcher />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
    </GoogleOAuthProvider>
  );
}
