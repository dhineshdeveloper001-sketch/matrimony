import { useEffect, useState } from 'react';
import { Download, Check, X } from 'lucide-react';
import AdminLayout from '../../layouts/AdminLayout';
import api from '../../services/api';

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [status, setStatus] = useState('');

  const load = () => {
    const q = status ? `?status=${status}` : '';
    api.get(`/admin/payments${q}`).then((res) => setPayments(res.data?.data || []));
  };

  useEffect(() => {
    load();
  }, [status]);

  const verifyManual = async (id, approve) => {
    await api.put(`/admin/payments/${id}/verify-manual`, { approve });
    load();
  };

  const exportCsv = async () => {
    const res = await api.get('/admin/payments/export', { responseType: 'blob' });
    const url = URL.createObjectURL(new Blob([res.data]));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'matrimony-payments.csv';
    a.click();
  };

  return (
    <AdminLayout>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h1 className="font-heading text-[28px] font-bold text-violetDeep dark:text-white">Payments</h1>
          <button onClick={exportCsv} className="btn-outline py-2.5 px-4 text-[14px]">
            <Download className="w-4 h-4" /> Export CSV
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { label: 'All', value: '' },
            { label: 'Successful', value: 'SUCCESS' },
            { label: 'Manual Pending', value: 'MANUAL_VERIFICATION_PENDING' },
            { label: 'Test Mode', value: 'TEST_MODE' },
            { label: 'Failed', value: 'FAILED' },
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
                <th className="p-3.5">Member</th>
                <th className="p-3.5">Amount</th>
                <th className="p-3.5">Method</th>
                <th className="p-3.5">Reference / UTR</th>
                <th className="p-3.5">Date</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-lavenderSoft dark:divide-white/10">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="p-3.5 font-semibold text-violetDeep dark:text-white">{p.user?.fullName}</td>
                  <td className="p-3.5 font-bold">&#8377;{p.amountInr}</td>
                  <td className="p-3.5">
                    {p.paymentMethod === 'TEST_MODE' ? (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 text-xs font-bold">
                        TEST MODE
                      </span>
                    ) : (
                      p.paymentMethod
                    )}
                  </td>
                  <td className="p-3.5 font-mono text-xs">{p.gatewayPaymentId || p.utrReference || p.gatewayOrderId || '-'}</td>
                  <td className="p-3.5">{new Date(p.createdAt).toLocaleDateString('en-IN')}</td>
                  <td className="p-3.5">
                    {p.status === 'TEST_MODE' ? (
                      <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 text-xs font-bold">
                        TEST MODE
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full bg-lavenderSoft dark:bg-white/10 text-xs font-semibold">
                        {p.status}
                      </span>
                    )}
                  </td>
                  <td className="p-3.5">
                    {p.status === 'MANUAL_VERIFICATION_PENDING' && (
                      <div className="flex gap-1.5">
                        <button onClick={() => verifyManual(p.id, true)} className="p-1.5 rounded-lg bg-emerald-600 text-white" title="Verify Payment">
                          <Check className="w-4 h-4" />
                        </button>
                        <button onClick={() => verifyManual(p.id, false)} className="p-1.5 rounded-lg bg-rose-600 text-white" title="Reject Payment">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {payments.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-textLightSecondary dark:text-textDarkSecondary">
                    No payments found.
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
