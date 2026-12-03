import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  CreditCard,
  Heart,
  ShieldCheck,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import AdminLayout from '../../layouts/AdminLayout';
import api from '../../services/api';

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/admin/dashboard')
      .then((res) => setData(res.data.data))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  const s = data?.summary || {};
  const topSenders = data?.interestActivity?.topSenders || [];

  const primaryStats = [
    { label: 'Total Members', value: s.totalMembers ?? 0, icon: Users, to: '/admin/members' },
    { label: 'Active Profiles', value: s.activeProfiles ?? 0, icon: UserCheck, to: '/admin/active' },
    { label: 'Pending Approvals', value: s.pendingApprovals ?? 0, icon: Clock3, to: '/admin/pending' },
    { label: 'Real Verified Payments', value: s.realVerifiedPaymentsCount ?? 0, icon: CreditCard, to: '/admin/payments' },
  ];

  const interestStats = [
    { label: 'Total Interests', value: s.totalInterestRequests ?? 0, icon: Heart, tone: 'text-[var(--primary)] dark:text-[var(--accent)]' },
    { label: 'Pending', value: s.pendingInterests ?? 0, icon: Clock3, tone: 'text-amber-700 dark:text-amber-300' },
    { label: 'Accepted', value: s.acceptedInterests ?? 0, icon: CheckCircle2, tone: 'text-emerald-700 dark:text-emerald-300' },
    { label: 'Rejected', value: s.rejectedInterests ?? 0, icon: XCircle, tone: 'text-rose-700 dark:text-rose-300' },
    { label: 'Cancelled', value: s.cancelledInterests ?? 0, icon: XCircle, tone: 'text-slate-600 dark:text-slate-300' },
    { label: 'Last 7 Days', value: s.interestRequestsLast7Days ?? 0, icon: Heart, tone: 'text-[var(--primary)] dark:text-[var(--accent)]' },
  ];

  return (
    <AdminLayout>
      <div className="space-y-6 sm:space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-[25px] sm:text-[34px] font-bold text-[var(--text)]">
              Pastor Dashboard
            </h1>
            <p className="text-[13px] sm:text-[15px] text-[var(--muted)] mt-1">
              Review profiles, verify payments, and monitor interest activity.
            </p>
          </div>
          <Link to="/admin/pending" className="btn-primary py-3 px-4 text-[13px] w-full sm:w-auto">
            Review Approvals ({s.pendingApprovals ?? 0})
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="card-elegant p-5 space-y-3">
                <div className="h-3 w-1/2 rounded skeleton-shimmer" />
                <div className="h-8 w-1/3 rounded skeleton-shimmer" />
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
              {primaryStats.map((card) => {
                const Icon = card.icon;
                return (
                  <Link
                    key={card.label}
                    to={card.to}
                    className="card-elegant p-4 sm:p-5 hover:border-[var(--primary)]/40 transition"
                  >
                    <p className="text-[12px] sm:text-[13px] text-[var(--muted)] flex items-center gap-2">
                      <Icon className="w-4 h-4 text-[var(--primary)] dark:text-[var(--accent)]" /> {card.label}
                    </p>
                    <p className="font-heading text-[26px] sm:text-[32px] font-bold text-[var(--text)] mt-1.5">
                      {card.value}
                    </p>
                  </Link>
                );
              })}
            </div>

            <div className="grid lg:grid-cols-3 gap-4 sm:gap-5">
              <div className="lg:col-span-2 card-elegant p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-heading text-[18px] sm:text-[20px] font-bold text-[var(--text)]">
                    Interest Activity
                  </h2>
                  <Link to="/admin/members" className="text-[12px] font-semibold text-[var(--primary)] dark:text-[var(--accent)] hover:underline">
                    View members &rarr;
                  </Link>
                </div>
                <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {interestStats.map((stat) => {
                    const Icon = stat.icon;
                    return (
                      <div key={stat.label} className="rounded-xl bg-[var(--primary-soft)]/60 dark:bg-white/5 p-3">
                        <p className="text-[11px] font-medium text-[var(--muted)] flex items-center gap-1.5">
                          <Icon className={`w-3.5 h-3.5 ${stat.tone}`} /> {stat.label}
                        </p>
                        <p className={`font-heading text-[20px] font-bold mt-1 ${stat.tone}`}>{stat.value}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="card-elegant p-4 sm:p-5">
                <h2 className="font-heading text-[18px] sm:text-[20px] font-bold text-[var(--text)] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-300" /> Request Monitoring
                </h2>
                <p className="text-[12px] text-[var(--muted)] mt-1">
                  Highest-volume senders in the current period. Use this to spot unusual activity without opening
                  private contact data.
                </p>
                {topSenders.length === 0 ? (
                  <p className="text-[13px] text-[var(--muted)] mt-3">No interest activity recorded yet.</p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {topSenders.map((sender) => (
                      <div key={sender.profileId} className="flex items-center justify-between gap-2 rounded-xl bg-[var(--primary-soft)]/50 dark:bg-white/5 px-3 py-2">
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-[var(--text)] truncate">{sender.displayName}</p>
                          <p className="text-[11px] text-[var(--muted)] truncate">{sender.matrimonyId || 'Member'}</p>
                        </div>
                        <span className="text-[12px] font-bold text-[var(--primary)] dark:text-[var(--accent)] whitespace-nowrap">
                          {sender.sentCount} sent
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 sm:gap-5">
              <div className="card-elegant p-4 sm:p-5">
                <h2 className="font-heading text-[18px] font-bold text-[var(--text)]">Memberships</h2>
                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-[var(--primary-soft)]/60 dark:bg-white/5 p-3">
                    <p className="text-[11px] text-[var(--muted)]">Active</p>
                    <p className="font-heading text-[20px] font-bold text-[var(--text)]">{s.activeMemberships ?? 0}</p>
                  </div>
                  <div className="rounded-xl bg-[var(--primary-soft)]/60 dark:bg-white/5 p-3">
                    <p className="text-[11px] text-[var(--muted)]">Real active</p>
                    <p className="font-heading text-[20px] font-bold text-[var(--text)]">{s.realActiveMemberships ?? 0}</p>
                  </div>
                  <div className="rounded-xl bg-[var(--primary-soft)]/60 dark:bg-white/5 p-3">
                    <p className="text-[11px] text-[var(--muted)]">Expired</p>
                    <p className="font-heading text-[20px] font-bold text-[var(--text)]">{s.expiredMemberships ?? 0}</p>
                  </div>
                  <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 p-3">
                    <p className="text-[11px] text-amber-800 dark:text-amber-200">Test mode</p>
                    <p className="font-heading text-[20px] font-bold text-amber-800 dark:text-amber-200">{s.testModeMembershipsCount ?? 0}</p>
                  </div>
                </div>
              </div>

              <div className="card-elegant p-4 sm:p-5">
                <h2 className="font-heading text-[18px] font-bold text-[var(--text)]">Payments</h2>
                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-[var(--primary-soft)]/60 dark:bg-white/5 p-3">
                    <p className="text-[11px] text-[var(--muted)]">Real verified</p>
                    <p className="font-heading text-[20px] font-bold text-[var(--text)]">{s.realVerifiedPaymentsCount ?? 0}</p>
                  </div>
                  <div className="rounded-xl bg-[var(--primary-soft)]/60 dark:bg-white/5 p-3">
                    <p className="text-[11px] text-[var(--muted)]">Pending</p>
                    <p className="font-heading text-[20px] font-bold text-[var(--text)]">{s.pendingPaymentsCount ?? 0}</p>
                  </div>
                  <div className="rounded-xl bg-[var(--primary-soft)]/60 dark:bg-white/5 p-3">
                    <p className="text-[11px] text-[var(--muted)]">Real revenue</p>
                    <p className="font-heading text-[20px] font-bold text-[var(--text)]">₹{s.annualRevenueInr ?? 0}</p>
                  </div>
                  <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 p-3">
                    <p className="text-[11px] text-amber-800 dark:text-amber-200">Test records</p>
                    <p className="font-heading text-[20px] font-bold text-amber-800 dark:text-amber-200">{s.testModePaymentsCount ?? 0}</p>
                  </div>
                </div>
              </div>
            </div>

            {(s.testModePaymentsCount > 0 || s.testModeMembershipsCount > 0) && (
              <Link
                to="/admin/payments"
                className="card-elegant p-4 flex flex-wrap items-center justify-between gap-3 border-amber-300/60 dark:border-amber-700/50"
              >
                <div className="flex items-center gap-2.5">
                  <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 text-[11px] font-bold">
                    TEST MODE
                  </span>
                  <span className="text-[13px] text-[var(--text)]">
                    {s.testModeMembershipsCount ?? 0} active test-mode memberships ({s.testModePaymentsCount ?? 0} test or
                    test-linked records) are excluded from real verified revenue.
                  </span>
                </div>
                <span className="text-[13px] font-semibold text-[var(--primary)]">View Payments &rarr;</span>
              </Link>
            )}
          </>
        )}
      </div>
    </AdminLayout>
  );
}
