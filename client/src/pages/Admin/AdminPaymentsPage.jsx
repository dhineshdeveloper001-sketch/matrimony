import { useEffect, useState } from 'react';
import { Check, Download, Loader2, X } from 'lucide-react';
import AdminLayout from '../../layouts/AdminLayout';
import api from '../../services/api';

function PaymentStatus({ payment }) {
  const testLinked = payment.memberships?.some((membership) => membership.isTestMode);
  if (payment.status === 'TEST_MODE' || payment.paymentMethod === 'TEST_MODE' || testLinked) {
    return (
      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 text-[10px] font-bold">
        {testLinked && payment.status !== 'TEST_MODE' ? 'TEST-LINKED' : 'TEST MODE'}
      </span>
    );
  }
  return (
    <span className="px-2 py-0.5 rounded-full bg-[var(--primary-soft)] dark:bg-white/10 text-[10px] font-semibold text-[var(--text)]">
      {payment.status}
    </span>
  );
}

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [feedback, setFeedback] = useState('');

  const load = async () => {
    setLoading(true);
    const q = status ? `?status=${status}` : '';
    try {
      const res = await api.get(`/admin/payments${q}`);
      setPayments(res.data?.data || []);
    } catch {
      setPayments([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const verifyManual = async (id, approve) => {
    if (!window.confirm(approve ? 'Verify this manual payment as received?' : 'Reject this manual payment?')) return;
    setBusyId(id);
    setFeedback('');
    try {
      await api.put(`/admin/payments/${id}/verify-manual`, { approve });
      setFeedback(approve ? 'Manual payment verified.' : 'Manual payment rejected.');
      await load();
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Could not update this payment.');
    } finally {
      setBusyId(null);
    }
  };

  const exportCsv = async () => {
    try {
      const res = await api.get('/admin/payments/export', { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'matrimony-payments.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Could not export payments.');
    }
  };

  const tabs = [
    { label: 'All', value: '' },
    { label: 'Successful', value: 'SUCCESS' },
    { label: 'Manual Pending', value: 'MANUAL_VERIFICATION_PENDING' },
    { label: 'Test Mode', value: 'TEST_MODE' },
    { label: 'Failed', value: 'FAILED' },
  ];

  return (
    <AdminLayout>
      <div className="space-y-4 sm:space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-[25px] sm:text-[28px] font-bold text-[var(--text)]">Payments</h1>
            <p className="text-[12px] text-[var(--muted)] mt-1">
              Test-mode records are never counted as real verified revenue.
            </p>
          </div>
          <button onClick={exportCsv} className="btn-outline py-2.5 px-4 text-[13px] w-full sm:w-auto">
            <Download className="w-4 h-4" /> Export CSV
          </button>
        </div>

        {feedback && (
          <div role="status" className="p-3 rounded-xl bg-lavenderSoft dark:bg-white/10 text-[13px] font-medium text-[var(--text)]">
            {feedback}
          </div>
        )}

        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-0.5 px-0.5">
          {tabs.map((tab) => (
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
        ) : payments.length === 0 ? (
          <div className="card-elegant p-8 text-center text-[14px] text-[var(--muted)]">No payments found.</div>
        ) : (
          <>
            <div className="md:hidden space-y-3">
              {payments.map((payment) => (
                <div key={payment.id} className="card-elegant p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-heading text-[16px] font-bold text-[var(--text)] truncate">
                        {payment.user?.fullName || 'Member'}
                      </p>
                      <p className="text-[12px] text-[var(--muted)] mt-0.5">
                        {new Date(payment.createdAt).toLocaleDateString('en-IN')}
                      </p>
                    </div>
                    <PaymentStatus payment={payment} />
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <span className="font-heading text-[19px] font-bold text-[var(--text)]">₹{payment.amountInr}</span>
                    <span className="text-[11px] font-semibold text-[var(--muted)]">
                      {payment.paymentMethod === 'TEST_MODE' ? 'TEST MODE' : payment.paymentMethod}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--muted)] font-mono truncate">
                    {payment.gatewayPaymentId || payment.utrReference || payment.gatewayOrderId || '-'}
                  </p>
                  {payment.status === 'MANUAL_VERIFICATION_PENDING' && (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => verifyManual(payment.id, true)}
                        disabled={busyId === payment.id}
                        className="tap-target inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-white text-[13px] font-semibold py-2.5 disabled:opacity-60"
                      >
                        {busyId === payment.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                        Verify
                      </button>
                      <button
                        type="button"
                        onClick={() => verifyManual(payment.id, false)}
                        disabled={busyId === payment.id}
                        className="tap-target inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900/70 text-rose-600 dark:text-rose-300 text-[13px] font-semibold py-2.5 disabled:opacity-60"
                      >
                        <X className="w-4 h-4" /> Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="hidden md:block card-elegant overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="bg-[var(--primary-soft)]/60 dark:bg-white/5 border-b border-[var(--border)] text-[var(--muted)]">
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
                <tbody className="divide-y divide-[var(--border)]">
                  {payments.map((payment) => (
                    <tr key={payment.id}>
                      <td className="p-3.5 font-semibold text-[var(--text)]">{payment.user?.fullName}</td>
                      <td className="p-3.5 font-bold text-[var(--text)]">₹{payment.amountInr}</td>
                      <td className="p-3.5 text-[var(--muted)]">
                        {payment.paymentMethod === 'TEST_MODE' ? 'TEST MODE' : payment.paymentMethod}
                      </td>
                      <td className="p-3.5 font-mono text-[11px] text-[var(--muted)]">
                        {payment.gatewayPaymentId || payment.utrReference || payment.gatewayOrderId || '-'}
                      </td>
                      <td className="p-3.5 text-[var(--muted)]">{new Date(payment.createdAt).toLocaleDateString('en-IN')}</td>
                      <td className="p-3.5"><PaymentStatus payment={payment} /></td>
                      <td className="p-3.5">
                        {payment.status === 'MANUAL_VERIFICATION_PENDING' && (
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => verifyManual(payment.id, true)}
                              disabled={busyId === payment.id}
                              className="tap-target rounded-lg bg-emerald-600 text-white disabled:opacity-60"
                              title="Verify payment"
                              aria-label="Verify payment"
                            >
                              {busyId === payment.id ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : <Check className="w-4 h-4 mx-auto" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => verifyManual(payment.id, false)}
                              disabled={busyId === payment.id}
                              className="tap-target rounded-lg bg-rose-600 text-white disabled:opacity-60"
                              title="Reject payment"
                              aria-label="Reject payment"
                            >
                              <X className="w-4 h-4 mx-auto" />
                            </button>
                          </div>
                        )}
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
