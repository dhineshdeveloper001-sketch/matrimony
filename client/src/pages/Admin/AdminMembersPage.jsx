import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import AdminLayout from '../../layouts/AdminLayout';
import api from '../../services/api';

const STATUS_TABS = [
  { label: 'All', value: '' },
  { label: 'Pending', value: 'PENDING_APPROVAL' },
  { label: 'Approved', value: 'APPROVED' },
  { label: 'Rejected', value: 'REJECTED' },
  { label: 'Suspended', value: 'SUSPENDED' },
];

function StatusChip({ status }) {
  const tone =
    status === 'APPROVED'
      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
      : status === 'PENDING_APPROVAL'
      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
      : status === 'REJECTED'
      ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-200'
      : 'bg-[var(--primary-soft)] text-[var(--text)] dark:bg-white/10';
  return <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${tone}`}>{status}</span>;
}

export default function AdminMembersPage({ filterStatus = '' }) {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(filterStatus);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (status) params.append('status', status);
    if (search.trim()) params.append('search', search.trim());
    try {
      const res = await api.get(`/admin/members?${params.toString()}`);
      setItems(res.data?.data?.items || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setStatus(filterStatus);
  }, [filterStatus]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  return (
    <AdminLayout>
      <div className="space-y-4 sm:space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h1 className="font-heading text-[25px] sm:text-[28px] font-bold text-[var(--text)]">
            {status === 'PENDING_APPROVAL' ? 'Pending Approvals' : 'Members'}
          </h1>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              load();
            }}
            className="flex gap-2 w-full sm:w-auto"
          >
            <input
              className="input-field flex-1 sm:w-56"
              placeholder="Search name or ID"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <button type="submit" className="btn-primary py-2.5 px-3.5 text-[13px] shrink-0">
              <Search className="w-4 h-4" /> Search
            </button>
          </form>
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-0.5 px-0.5">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.label}
              type="button"
              onClick={() => setStatus(tab.value)}
              className={`px-3.5 py-2 rounded-xl text-[12px] font-semibold border transition whitespace-nowrap ${
                status === tab.value
                  ? 'bg-[var(--primary)] text-[var(--on-primary)] border-[var(--primary)]'
                  : 'bg-[var(--surface)] text-[var(--muted)] border-[var(--border)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="card-elegant p-4 space-y-3">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="h-16 rounded-xl skeleton-shimmer" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="card-elegant p-8 text-center text-[14px] text-[var(--muted)]">
            No members found for this filter.
          </div>
        ) : (
          <>
            {/* Mobile cards */}
            <div className="md:hidden space-y-3">
              {items.map((member) => (
                <div key={member.id} className="card-elegant p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-heading text-[16px] font-bold text-[var(--text)] truncate">{member.fullName}</p>
                      <p className="text-[12px] text-[var(--muted)] mt-0.5">
                        {member.gender === 'FEMALE' ? 'Bride' : 'Groom'} • {member.age} yrs • {member.district || 'Location not set'}
                      </p>
                    </div>
                    <StatusChip status={member.profileStatus} />
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-[var(--muted)]">
                    <span className="px-2 py-0.5 rounded-full bg-[var(--primary-soft)] dark:bg-white/10">
                      Payment: {member.paymentStatus || 'NONE'}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[var(--primary-soft)] dark:bg-white/10">
                      {member.denomination || 'Christian'}
                    </span>
                  </div>
                  <Link
                    to={`/admin/members/${member.id}`}
                    className="tap-target mt-3 inline-flex w-full items-center justify-center rounded-xl bg-[var(--primary)] text-[var(--on-primary)] text-[13px] font-semibold py-2.5 hover:bg-[var(--primary-dark)] hover:text-white transition"
                  >
                    View &amp; Verify
                  </Link>
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden md:block card-elegant overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="bg-[var(--primary-soft)]/60 dark:bg-white/5 border-b border-[var(--border)] text-[var(--muted)]">
                  <tr>
                    <th className="p-3.5">Name</th>
                    <th className="p-3.5">Gender</th>
                    <th className="p-3.5">Age</th>
                    <th className="p-3.5">Location</th>
                    <th className="p-3.5">Payment</th>
                    <th className="p-3.5">Approval</th>
                    <th className="p-3.5">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {items.map((member) => (
                    <tr key={member.id} className="hover:bg-[var(--primary-soft)]/30 dark:hover:bg-white/5">
                      <td className="p-3.5 font-semibold text-[var(--text)]">{member.fullName}</td>
                      <td className="p-3.5 text-[var(--muted)]">{member.gender === 'FEMALE' ? 'Bride' : 'Groom'}</td>
                      <td className="p-3.5 text-[var(--muted)]">{member.age}</td>
                      <td className="p-3.5 text-[var(--muted)]">{member.district || '-'}</td>
                      <td className="p-3.5 text-[var(--muted)]">{member.paymentStatus}</td>
                      <td className="p-3.5"><StatusChip status={member.profileStatus} /></td>
                      <td className="p-3.5">
                        <Link
                          to={`/admin/members/${member.id}`}
                          className="text-[var(--primary)] dark:text-[var(--accent)] font-semibold hover:underline"
                        >
                          View &amp; Verify
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </AdminLayout>
  );
}
