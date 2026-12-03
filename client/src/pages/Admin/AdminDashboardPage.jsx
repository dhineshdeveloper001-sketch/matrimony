import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Clock, ShieldCheck, CreditCard } from 'lucide-react';
import AdminLayout from '../../layouts/AdminLayout';
import api from '../../services/api';

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get('/admin/dashboard').then((res) => setData(res.data.data)).catch(() => {});
  }, []);

  const s = data?.summary || {};

  const stats = [
    { label: 'Total Members', value: s.totalMembers ?? 0, icon: Users, to: '/admin/members' },
    { label: 'Pending Approvals', value: s.pendingApprovals ?? 0, icon: Clock, to: '/admin/pending' },
    { label: 'Active Memberships', value: s.activeMemberships ?? 0, icon: ShieldCheck, to: '/admin/members' },
    { label: 'Total Payments', value: s.successfulPaymentsCount ?? 0, icon: CreditCard, to: '/admin/payments' },
  ];

  return (
    <AdminLayout>
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-heading text-[28px] sm:text-[34px] font-bold text-violetDeep dark:text-white">
              Pastor Dashboard
            </h1>
            <p className="text-[15px] text-textLightSecondary dark:text-textDarkSecondary mt-1">
              Review member profiles, verify payments, and manage church matrimony approvals.
            </p>
          </div>
          <Link to="/admin/pending" className="btn-primary">
            Review Approvals ({s.pendingApprovals ?? 0})
          </Link>
        </div>

        {/* 4 Essential Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {stats.map((c) => {
            const Icon = c.icon;
            return (
              <Link key={c.label} to={c.to} className="card-elegant p-6 hover:border-violetPrimary/40 transition">
                <p className="text-[14px] text-textLightSecondary dark:text-textDarkSecondary flex items-center gap-2">
                  <Icon className="w-4 h-4 text-violetPrimary dark:text-goldAccent" /> {c.label}
                </p>
                <p className="font-heading text-[32px] font-bold text-violetDeep dark:text-white mt-2">
                  {c.value}
                </p>
              </Link>
            );
          })}
        </div>

        {(s.testModePaymentsCount > 0 || s.testModeMembershipsCount > 0) && (
          <Link
            to="/admin/payments"
            className="card-elegant p-4 flex flex-wrap items-center justify-between gap-3 border-amber-300/60 dark:border-amber-700/50"
          >
            <div className="flex items-center gap-2.5">
              <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 text-xs font-bold">
                TEST MODE
              </span>
              <span className="text-[14px] text-[var(--text)]">
                {s.testModeMembershipsCount ?? 0} active test-mode memberships ({s.testModePaymentsCount ?? 0} test-mode records, excluded from real revenue)
              </span>
            </div>
            <span className="text-[13px] font-semibold text-[var(--primary)]">View Payments &rarr;</span>
          </Link>
        )}
      </div>
    </AdminLayout>
  );
}
