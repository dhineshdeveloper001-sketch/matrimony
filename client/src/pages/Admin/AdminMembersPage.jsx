import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminLayout from '../../layouts/AdminLayout';
import api from '../../services/api';

export default function AdminMembersPage({ filterStatus = '' }) {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(filterStatus);

  const load = () => {
    const params = new URLSearchParams();
    if (status) params.append('status', status);
    if (search) params.append('search', search);
    api.get(`/admin/members?${params.toString()}`).then((res) => setItems(res.data?.data?.items || []));
  };

  useEffect(() => {
    setStatus(filterStatus);
  }, [filterStatus]);

  useEffect(() => {
    load();
  }, [status]);

  return (
    <AdminLayout>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h1 className="font-heading text-[28px] font-bold text-violetDeep dark:text-white">
            {status === 'PENDING_APPROVAL' ? 'Pending Approvals' : 'Members'}
          </h1>
          <div className="flex gap-2">
            <input
              className="input-field w-56"
              placeholder="Search name or ID"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button onClick={load} className="btn-primary py-2.5 px-4 text-[14px]">Search</button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { label: 'All', value: '' },
            { label: 'Pending Approval', value: 'PENDING_APPROVAL' },
            { label: 'Approved', value: 'APPROVED' },
            { label: 'Rejected', value: 'REJECTED' },
            { label: 'Suspended', value: 'SUSPENDED' },
          ].map((tab) => (
            <button
              key={tab.label}
              onClick={() => setStatus(tab.value)}
              className={`px-4 py-2 rounded-xl text-[14px] font-semibold border transition ${
                status === tab.value
                  ? 'bg-violetPrimary text-[var(--on-primary)] border-violetPrimary'
                  : 'bg-white dark:bg-darkCard text-textLightSecondary dark:text-textDarkSecondary border-lavenderSoft dark:border-white/10'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="card-elegant overflow-x-auto">
          <table className="w-full text-left text-[14px]">
            <thead className="bg-lavenderSoft/60 dark:bg-white/5 border-b border-lavenderSoft dark:border-white/10 text-textLightSecondary dark:text-textDarkSecondary">
              <tr>
                <th className="p-3.5">Name</th>
                <th className="p-3.5">Gender</th>
                <th className="p-3.5">Age</th>
                <th className="p-3.5">Location</th>
                <th className="p-3.5">Payment Status</th>
                <th className="p-3.5">Approval Status</th>
                <th className="p-3.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-lavenderSoft dark:divide-white/10">
              {items.map((m) => (
                <tr key={m.id} className="hover:bg-lavenderSoft/30 dark:hover:bg-white/5">
                  <td className="p-3.5 font-semibold text-violetDeep dark:text-white">{m.fullName}</td>
                  <td className="p-3.5">{m.gender === 'FEMALE' ? 'Bride' : 'Groom'}</td>
                  <td className="p-3.5">{m.age}</td>
                  <td className="p-3.5">{m.district}</td>
                  <td className="p-3.5">{m.paymentStatus}</td>
                  <td className="p-3.5">
                    <span className="px-2.5 py-1 rounded-full bg-lavenderSoft dark:bg-white/10 text-violetDeep dark:text-white text-xs font-semibold">
                      {m.profileStatus}
                    </span>
                  </td>
                  <td className="p-3.5">
                    <Link
                      to={`/admin/members/${m.id}`}
                      className="text-violetPrimary dark:text-goldAccent font-semibold hover:underline"
                    >
                      View &amp; Verify
                    </Link>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-textLightSecondary dark:text-textDarkSecondary">
                    No members found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AdminLayout>
  );
}
