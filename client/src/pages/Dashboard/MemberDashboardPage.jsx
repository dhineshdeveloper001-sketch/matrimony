import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  CreditCard,
  Heart,
  Search,
  ShieldCheck,
  User,
} from 'lucide-react';
import MemberLayout from '../../layouts/MemberLayout';
import ProfileCard from '../../components/ProfileCard';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

const PROFILE_STATUS_MESSAGES = {
  DRAFT: {
    title: 'Edit your profile',
    body: 'Your saved profile is ready to update. Add any missing details and submit it for Pastor approval.',
    action: 'Edit Profile',
    to: '/register/wizard',
  },
  PENDING_PAYMENT: {
    title: 'Membership payment pending',
    body: 'Complete your annual membership to submit your profile for Pastor approval.',
    action: 'View Membership',
    to: '/membership',
  },
  PENDING_APPROVAL: {
    title: 'Profile awaiting Pastor approval',
    body: 'Your profile has been submitted. The Pastor will review it shortly. You can still edit your details before approval.',
    action: 'Edit Profile',
    to: '/register/wizard',
  },
  CORRECTION_REQUESTED: {
    title: 'Correction requested',
    body: 'The Pastor has requested changes to your profile. Update the requested details and resubmit.',
    action: 'Review Profile',
    to: '/register/wizard',
  },
  APPROVED: null,
  REJECTED: {
    title: 'Profile not approved',
    body: 'Please correct the details below or contact the Church Administrator for guidance before resubmitting.',
    action: 'Edit Profile',
    to: '/register/wizard',
  },
  SUSPENDED: {
    title: 'Profile suspended',
    body: 'Your profile is not visible to members. Please contact the Church Administrator.',
    action: 'Account Settings',
    to: '/settings',
  },
};

export default function MemberDashboardPage() {
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [membership, setMembership] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [newInterests, setNewInterests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [sendingId, setSendingId] = useState(null);
  const [authError, setAuthError] = useState('');

  const load = async () => {
    setLoading(true);
    setAuthError('');
    try {
      const [pRes, mRes, rRes, iRes] = await Promise.all([
        api.get('/profiles/me').catch((err) => {
          const status = err.response?.status;
          if (status === 401 || status === 403) {
            setAuthError(
              'Your session has expired or this account is inactive. Please sign in again to view your saved profile.'
            );
          }
          return { data: { data: null } };
        }),
        api.get('/membership').catch(() => ({ data: { data: null } })),
        api.get('/search/recommendations').catch(() => ({ data: { data: [] } })),
        api.get('/interests/received').catch(() => ({ data: { data: [] } })),
      ]);
      setProfile(pRes.data?.data || null);
      setMembership(mRes.data?.data?.currentMembership || null);
      setRecommendations(rRes.data?.data || []);
      setNewInterests((iRes.data?.data || []).filter((item) => item.status === 'PENDING'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const updateRecommendation = (profileId, interest) => {
    setRecommendations((current) =>
      current.map((item) =>
        item.id === profileId ? { ...item, interest: { ...item.interest, ...interest } } : item
      )
    );
  };

  const handleSendInterest = async (receiverProfileId) => {
    setSendingId(receiverProfileId);
    setFeedback('');
    try {
      const res = await api.post('/interests', { receiverProfileId });
      updateRecommendation(receiverProfileId, {
        ...(res.data?.data?.connection || {}),
        status: 'PENDING',
        direction: 'SENT',
        canSendInterest: false,
        canCancel: true,
      });
      setFeedback('Interest request sent successfully.');
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Could not send interest.');
    } finally {
      setSendingId(null);
    }
  };

  const handleCancelInterest = async (item) => {
    if (!item?.interest?.interestId) return;
    if (!window.confirm('Cancel this pending interest request?')) return;
    setSendingId(item.id);
    setFeedback('');
    try {
      await api.put(`/interests/${item.interest.interestId}/cancel`);
      updateRecommendation(item.id, {
        status: 'CANCELLED',
        direction: 'SENT',
        canSendInterest: true,
        canCancel: false,
      });
      setFeedback('Interest request cancelled.');
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Could not cancel the request.');
    } finally {
      setSendingId(null);
    }
  };

  const membershipActive = membership?.status === 'ACTIVE';
  const rawProfileStatus = profile?.profileStatus;
  // A paid/active membership can briefly outpace the stored profile status.
  // Treat it as awaiting approval so paid members never see "payment pending".
  const profileStatus =
    membershipActive && rawProfileStatus === 'PENDING_PAYMENT'
      ? 'PENDING_APPROVAL'
      : rawProfileStatus;
  const statusMessage = PROFILE_STATUS_MESSAGES[profileStatus] || null;
  const hasRecommendationsAccess = membershipActive && profileStatus === 'APPROVED';

  let emptyRecommendation;
  if (hasRecommendationsAccess) {
    emptyRecommendation = {
      title: 'No recommendations right now.',
      body: 'New Pastor-approved Christian profiles will appear here as they join. You can also refine your search.',
      action: 'Find Matches',
      to: '/search',
    };
  } else if (!profileStatus) {
    emptyRecommendation = {
      title: 'Complete your profile to unlock matches.',
      body: 'A complete, approved profile with an active membership is required to browse matches.',
      action: 'Complete Profile',
      to: '/register/wizard',
    };
  } else if (profileStatus === 'APPROVED') {
    emptyRecommendation = {
      title: 'Activate your membership to unlock matches.',
      body: 'Your profile is approved. Activate your annual membership to browse and connect with matches.',
      action: 'View Membership',
      to: '/membership',
    };
  } else if (profileStatus === 'PENDING_APPROVAL') {
    emptyRecommendation = {
      title: 'Your profile is awaiting Pastor approval.',
      body: 'Recommendations and interest requests unlock as soon as your profile is approved. You can still update your saved details.',
      action: 'Edit Profile',
      to: '/register/wizard',
    };
  } else if (profileStatus === 'PENDING_PAYMENT') {
    emptyRecommendation = {
      title: 'Membership payment is pending.',
      body: 'Complete your annual membership to submit your profile for Pastor approval.',
      action: 'View Membership',
      to: '/membership',
    };
  } else {
    emptyRecommendation = {
      title: 'Edit and submit your profile.',
      body: 'Your profile is saved. Update any details you need, then submit it for Pastor approval. Recommendations unlock after approval.',
      action: 'Edit Profile',
      to: '/register/wizard',
    };
  }

  if (authError) {
    return (
      <MemberLayout>
        <div className="max-w-2xl mx-auto card-elegant p-6 sm:p-8 text-center">
          <h1 className="font-heading text-[24px] font-bold text-[var(--text)]">
            We couldn&apos;t load your saved profile
          </h1>
          <p className="mt-2 text-[14px] text-[var(--muted)]">{authError}</p>
          <Link to="/login" className="btn-primary mt-5 py-3 px-4 text-[14px]">
            Sign In Again
          </Link>
        </div>
      </MemberLayout>
    );
  }

  return (
    <MemberLayout>
      <div className="space-y-6 sm:space-y-8 animate-fade-up">
        <div>
          <h1 className="font-heading text-[25px] sm:text-[34px] font-bold text-[var(--text)]">
            Welcome, {user?.fullName?.split(' ')[0] || 'Member'}
          </h1>
          <p className="text-[13px] sm:text-[15px] text-[var(--muted)] mt-1">
            A simple overview of your profile, membership, and Christian matches.
          </p>
        </div>

        {statusMessage && (
          <div className="card-elegant p-4 sm:p-5 border-l-4 border-l-[var(--accent)]">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex items-start gap-3 flex-1">
                <Clock3 className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" />
                <div>
                  <p className="text-[14px] font-bold text-[var(--text)]">{statusMessage.title}</p>
                  <p className="text-[13px] text-[var(--muted)] mt-0.5">{statusMessage.body}</p>
                </div>
              </div>
              <Link to={statusMessage.to} className="btn-primary py-2.5 px-4 text-[13px] shrink-0">
                {statusMessage.action}
              </Link>
            </div>
          </div>
        )}

        {feedback && (
          <div role="status" className="p-3 rounded-xl bg-lavenderSoft dark:bg-white/10 text-[13px] font-medium text-[var(--text)]">
            {feedback}
          </div>
        )}

        <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-5">
          <div className="card-elegant p-4 sm:p-5">
            <p className="text-[12px] sm:text-[13px] text-[var(--muted)] flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[var(--primary)] dark:text-[var(--accent)]" /> Membership
            </p>
            <p className="font-heading text-[18px] sm:text-xl font-bold text-[var(--text)] mt-1.5">
              {membership?.status?.replaceAll('_', ' ') || 'PENDING PAYMENT'}
            </p>
            {membership?.isTestMode && (
              <p className="text-[11px] font-bold text-amber-700 dark:text-amber-300 mt-1">
                TEST MODE — not a verified payment
              </p>
            )}
            <Link
              to="/membership"
              className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--primary)] dark:text-[var(--accent)] mt-2.5 hover:underline"
            >
              {membershipActive ? 'View Plan' : 'Subscribe Now'} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="card-elegant p-4 sm:p-5">
            <p className="text-[12px] sm:text-[13px] text-[var(--muted)] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[var(--primary)] dark:text-[var(--accent)]" /> Profile Completion
            </p>
            <p className="font-heading text-[22px] sm:text-2xl font-bold text-[var(--text)] mt-1.5">
              {profile?.completionPercentage || 0}%
            </p>
            <div className="w-full h-2 bg-[var(--primary-soft)] dark:bg-white/10 rounded-full mt-2.5 overflow-hidden">
              <div
                className="h-full bg-[var(--primary)] rounded-full transition-all"
                style={{ width: `${profile?.completionPercentage || 0}%` }}
              />
            </div>
            {profileStatus && (
              <p className="text-[11px] font-semibold text-[var(--muted)] mt-1.5">
                Status: {profileStatus.replaceAll('_', ' ')}
              </p>
            )}
          </div>

          <div className="card-elegant p-4 sm:p-5 xs:col-span-2 sm:col-span-1">
            <p className="text-[12px] sm:text-[13px] text-[var(--muted)] flex items-center gap-2">
              <Heart className="w-4 h-4 text-[var(--primary)] dark:text-[var(--accent)]" /> New Interests
            </p>
            <p className="font-heading text-[22px] sm:text-2xl font-bold text-[var(--text)] mt-1.5">
              {newInterests.length}
            </p>
            <Link
              to="/interests/received"
              className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--primary)] dark:text-[var(--accent)] mt-2.5 hover:underline"
            >
              View Interests <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="card-elegant p-4 sm:p-5">
          <h2 className="font-heading text-[17px] font-bold text-[var(--text)] mb-3">Quick Actions</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <Link to="/search" className="tap-target inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--primary)] text-[var(--on-primary)] text-[13px] font-semibold px-3 py-3 hover:bg-[var(--primary-dark)] hover:text-white transition">
              <Search className="w-4 h-4" /> Find Matches
            </Link>
            <Link to="/interests/received" className="tap-target inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border)] text-[var(--text)] text-[13px] font-semibold px-3 py-3 hover:bg-[var(--primary-soft)] dark:hover:bg-white/10 transition">
              <Heart className="w-4 h-4" /> Interests
            </Link>
            <Link to="/my-profile" className="tap-target inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border)] text-[var(--text)] text-[13px] font-semibold px-3 py-3 hover:bg-[var(--primary-soft)] dark:hover:bg-white/10 transition">
              <User className="w-4 h-4" /> My Profile
            </Link>
            <Link to="/membership" className="tap-target inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border)] text-[var(--text)] text-[13px] font-semibold px-3 py-3 hover:bg-[var(--primary-soft)] dark:hover:bg-white/10 transition">
              <ShieldCheck className="w-4 h-4" /> Membership
            </Link>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-3 mb-3">
            <h2 className="font-heading text-[20px] sm:text-[24px] font-bold text-[var(--text)]">
              Recommended Matches
            </h2>
            <Link to="/search" className="text-[13px] font-semibold text-[var(--primary)] dark:text-[var(--accent)] hover:underline whitespace-nowrap">
              View all &rarr;
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map((item) => (
                <div key={item} className="card-elegant overflow-hidden">
                  <div className="aspect-[4/3] skeleton-shimmer" />
                  <div className="p-3.5 space-y-2.5">
                    <div className="h-4 w-2/3 rounded skeleton-shimmer" />
                    <div className="h-3 w-full rounded skeleton-shimmer" />
                    <div className="h-9 w-full rounded-xl skeleton-shimmer" />
                  </div>
                </div>
              ))}
            </div>
          ) : recommendations.length > 0 ? (
            <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-3 gap-4">
              {recommendations.slice(0, 6).map((item) => (
                <ProfileCard
                  key={item.id}
                  profile={item}
                  compatibilityScore={item.compatibilityScore}
                  onSendInterest={handleSendInterest}
                  onCancelInterest={handleCancelInterest}
                  sendingInterest={sendingId === item.id}
                />
              ))}
            </div>
          ) : (
            <div className="card-elegant p-6 sm:p-8 text-center">
              <p className="text-[15px] font-semibold text-[var(--text)]">{emptyRecommendation.title}</p>
              <p className="text-[13px] text-[var(--muted)] mt-1 max-w-md mx-auto">{emptyRecommendation.body}</p>
              <Link to={emptyRecommendation.to} className="btn-primary mt-4">
                {emptyRecommendation.action}
              </Link>
            </div>
          )}
        </div>
      </div>
    </MemberLayout>
  );
}
