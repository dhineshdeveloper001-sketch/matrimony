import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Clock3, Inbox, Loader2, Send, X } from 'lucide-react';
import MemberLayout from '../../layouts/MemberLayout';
import api from '../../services/api';
import { optimizeCloudinaryUrl } from '../../utils/image';

const STATUS_STYLES = {
  PENDING: 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200',
  ACCEPTED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200',
  REJECTED: 'bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-200',
  CANCELLED: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
};

const TABS = [
  { id: 'received', label: 'Received', icon: Inbox, url: '/interests/received' },
  { id: 'sent', label: 'Sent', icon: Send, url: '/interests/sent' },
  { id: 'shortlist', label: 'Shortlisted', icon: Clock3, url: '/interests/shortlist' },
];

function formatDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function InterestsPage({ mode = 'received' }) {
  const [tab, setTab] = useState(mode);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [feedback, setFeedback] = useState('');

  const load = useCallback(async (activeTab = tab) => {
    setLoading(true);
    setFeedback('');
    const tabConfig = TABS.find((item) => item.id === activeTab) || TABS[0];
    try {
      const res = await api.get(tabConfig.url);
      setItems(res.data?.data || []);
    } catch (err) {
      setItems([]);
      setFeedback(err.response?.data?.message || 'Could not load interest requests.');
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    setTab(mode);
  }, [mode]);

  useEffect(() => {
    load(tab);
  }, [tab, load]);

  const respond = async (id, action) => {
    setBusyId(id);
    setFeedback('');
    try {
      await api.put(`/interests/${id}/respond`, { action });
      setFeedback(action === 'ACCEPTED' ? 'Interest accepted. You are now connected.' : 'Interest declined.');
      await load(tab);
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Could not update the request.');
    } finally {
      setBusyId(null);
    }
  };

  const cancel = async (id) => {
    if (!window.confirm('Cancel this pending interest request?')) return;
    setBusyId(id);
    setFeedback('');
    try {
      await api.put(`/interests/${id}/cancel`);
      setFeedback('Interest request cancelled.');
      await load(tab);
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Could not cancel the request.');
    } finally {
      setBusyId(null);
    }
  };

  const removeShortlist = async (profileId) => {
    setBusyId(profileId);
    setFeedback('');
    try {
      await api.post('/interests/shortlist', { targetProfileId: profileId });
      setFeedback('Removed from shortlist.');
      await load(tab);
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Could not update shortlist.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <MemberLayout>
      <div className="space-y-5">
        <div>
          <h1 className="font-heading text-[26px] sm:text-[32px] font-bold text-[var(--text)]">
            Interest Requests
          </h1>
          <p className="text-[14px] text-[var(--muted)] mt-1">
            Accept a request to create a mutual connection. Contact details stay private until then.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-[var(--primary-soft)] dark:bg-white/5">
          {TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`tap-target inline-flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-[12px] xs:text-[13px] font-semibold transition ${
                  active
                    ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm'
                    : 'text-[var(--muted)] hover:text-[var(--text)]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {feedback && (
          <div role="status" className="p-3 rounded-xl bg-lavenderSoft dark:bg-white/10 text-[13px] font-medium text-[var(--text)]">
            {feedback}
          </div>
        )}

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
        ) : items.length === 0 ? (
          <div className="card-elegant p-8 sm:p-10 text-center">
            <div className="w-12 h-12 rounded-full bg-[var(--primary-soft)] dark:bg-white/10 mx-auto flex items-center justify-center text-[var(--primary)] dark:text-[var(--accent)]">
              <Inbox className="w-6 h-6" />
            </div>
            <p className="mt-3 text-[16px] font-semibold text-[var(--text)]">
              No {tab === 'received' ? 'received' : tab === 'sent' ? 'sent' : 'shortlisted'} requests yet.
            </p>
            <p className="text-[13px] text-[var(--muted)] mt-1">
              {tab === 'received'
                ? 'When another member sends you interest, it will appear here.'
                : tab === 'sent'
                ? 'Send interest from a profile or the Find Matches page.'
                : 'Shortlist profiles you want to review later.'}
            </p>
            {tab !== 'received' && (
              <Link to="/search" className="btn-primary mt-4">
                Find Matches
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((item) => {
              const profile = item.profile || item.senderProfile || item.receiverProfile;
              const status = item.status || (tab === 'shortlist' ? 'SHORTLISTED' : null);
              const isBusy = busyId === item.id || busyId === profile?.id;
              return (
                <article key={item.id} className="card-elegant overflow-hidden flex flex-col min-w-0">
                  <div className="relative aspect-[4/3] max-h-40 bg-lavenderSoft/60 dark:bg-[#1C1427] overflow-hidden">
                    {profile?.photoUrl ? (
                      <img
                        src={optimizeCloudinaryUrl(profile.photoUrl, 480)}
                        alt={profile.displayName}
                        width={400}
                        height={300}
                        className="w-full h-full object-cover"
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[var(--muted)] text-[12px]">
                        Photo Protected
                      </div>
                    )}
                    {status && (
                      <span className={`absolute top-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_STYLES[status] || 'bg-slate-100 text-slate-700'}`}>
                        {status}
                      </span>
                    )}
                  </div>

                  <div className="p-3.5 flex-1 flex flex-col gap-3 min-w-0">
                    <div className="min-w-0">
                      <div className="flex items-baseline justify-between gap-2">
                        <h2 className="font-heading text-[17px] font-bold text-[var(--text)] truncate">
                          {profile?.displayName || 'Member'}
                        </h2>
                        <span className="text-[12px] font-semibold text-[var(--primary)] dark:text-[var(--accent)] whitespace-nowrap">
                          {profile?.age ? `${profile.age} yrs` : ''}
                        </span>
                      </div>
                      <p className="text-[12px] text-[var(--muted)] mt-1 truncate">
                        {[profile?.education, profile?.profession].filter(Boolean).join(' • ') || 'Details private'}
                      </p>
                      <p className="text-[12px] text-[var(--muted)] mt-0.5 truncate">
                        {[profile?.district, profile?.state].filter(Boolean).join(', ') || 'Location private'}
                      </p>
                      {item.createdAt && (
                        <p className="text-[11px] text-[var(--muted)] mt-1.5">
                          {tab === 'received' ? 'Received' : 'Sent'} {formatDate(item.createdAt)}
                        </p>
                      )}
                      {item.message && (
                        <p className="text-[12px] text-[var(--muted)] mt-1.5 line-clamp-2">{item.message}</p>
                      )}
                    </div>

                    <div className="mt-auto pt-2.5 border-t border-[var(--border)] grid grid-cols-2 gap-2">
                      <Link
                        to={`/profiles/${profile?.id}`}
                        className="tap-target inline-flex items-center justify-center rounded-xl bg-[var(--primary)] text-[var(--on-primary)] text-[13px] font-semibold hover:bg-[var(--primary-dark)] hover:text-white transition px-2 text-center"
                      >
                        View Profile
                      </Link>

                      {tab === 'received' && item.status === 'PENDING' && (
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => respond(item.id, 'ACCEPTED')}
                            disabled={isBusy}
                            className="tap-target inline-flex items-center justify-center rounded-xl bg-emerald-600 text-white text-[12px] font-semibold disabled:opacity-60"
                            aria-label="Accept interest"
                          >
                            {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => respond(item.id, 'REJECTED')}
                            disabled={isBusy}
                            className="tap-target inline-flex items-center justify-center rounded-xl border border-rose-200 dark:border-rose-900/70 text-rose-600 dark:text-rose-300 text-[12px] font-semibold disabled:opacity-60"
                            aria-label="Decline interest"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      {tab === 'sent' && item.status === 'PENDING' && (
                        <button
                          type="button"
                          onClick={() => cancel(item.id)}
                          disabled={isBusy}
                          className="tap-target inline-flex items-center justify-center rounded-xl border border-rose-200 dark:border-rose-900/70 text-rose-600 dark:text-rose-300 text-[13px] font-semibold disabled:opacity-60 px-2"
                        >
                          {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Cancel'}
                        </button>
                      )}

                      {tab === 'shortlist' && (
                        <button
                          type="button"
                          onClick={() => removeShortlist(profile.id)}
                          disabled={isBusy}
                          className="tap-target inline-flex items-center justify-center rounded-xl border border-rose-200 dark:border-rose-900/70 text-rose-600 dark:text-rose-300 text-[13px] font-semibold disabled:opacity-60 px-2"
                        >
                          {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Remove'}
                        </button>
                      )}

                      {((tab === 'received' && item.status !== 'PENDING') ||
                        (tab === 'sent' && item.status !== 'PENDING')) && (
                        <span className="tap-target inline-flex items-center justify-center rounded-xl bg-[var(--primary-soft)] dark:bg-white/10 text-[12px] font-semibold text-[var(--muted)] px-2">
                          {item.status}
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </MemberLayout>
  );
}
