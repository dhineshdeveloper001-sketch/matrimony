import { useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, QrCode, Upload } from 'lucide-react';
import MemberLayout from '../../layouts/MemberLayout';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

export default function MembershipPage() {
  const { user, refreshUser } = useAuth();
  const [data, setData] = useState(null);
  const [utr, setUtr] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const load = () => {
    api.get('/membership').then((res) => setData(res.data.data)).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubscribe = async (isRenewal = false) => {
    setError('');
    setMessage('');
    setLoading(true);
    try {
      const endpoint = isRenewal ? '/membership/renew' : '/membership/create-order';
      const res = await api.post(endpoint);
      const order = res.data.data;

      if (order.isTestSandbox || !window.Razorpay) {
        await api.post('/membership/verify-payment', {
          razorpay_order_id: order.gatewayOrderId,
          razorpay_payment_id: `pay_test_${Date.now()}`,
          razorpay_signature: 'sandbox_test_signature',
        });
        setMessage('Payment verified! Your membership status has been updated.');
        await refreshUser();
        load();
        return;
      }

      const rzp = new window.Razorpay({
        key: order.razorpayKeyId,
        amount: order.amountPaise,
        currency: order.currency,
        name: order.beneficiaryName,
        description: 'Christian Matrimony Annual Plan',
        order_id: order.gatewayOrderId,
        prefill: { name: user?.fullName, email: user?.email, contact: user?.phone },
        handler: async (response) => {
          await api.post('/membership/verify-payment', response);
          setMessage('Payment verified successfully!');
          await refreshUser();
          load();
        },
      });
      rzp.open();
    } catch (err) {
      setError(err.response?.data?.message || 'Payment initiation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleManualUpi = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    const fd = new FormData();
    fd.append('utrReference', utr);
    if (receipt) fd.append('receipt', receipt);
    try {
      const res = await api.post('/membership/manual-upi', fd);
      setMessage(res.data.message);
      setUtr('');
      setReceipt(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Manual UPI submission failed.');
    }
  };

  const current = data?.currentMembership;

  return (
    <MemberLayout>
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="font-heading text-[28px] sm:text-[32px] font-bold text-violetDeep dark:text-white">
            Membership
          </h1>
          <p className="text-[15px] text-textLightSecondary dark:text-textDarkSecondary mt-1">
            Simple annual membership with Pastor verification.
          </p>
        </div>

        {message && (
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 text-[14px] font-medium">
            {message}
          </div>
        )}
        {error && (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-200 text-[14px] font-medium">
            {error}
          </div>
        )}

        {/* Single Clean Membership Plan */}
        <div className="card-elegant p-7 sm:p-8 bg-violetDeep text-white border-none space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-goldAccent">
                Christian Matrimony Annual Plan
              </p>
              <h2 className="font-heading text-[32px] font-bold mt-1">
                &#8377;1,000 <span className="text-base font-normal text-white/80">/ year</span>
              </h2>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-[13px] text-white/75">Current Status</p>
              <p className="font-semibold text-[16px] text-goldAccent">
                {current?.status?.replace('_', ' ') || 'PENDING PAYMENT'}
              </p>
              {current?.expiryDate && (
                <p className="text-[13px] text-white/85 mt-0.5">
                  Expires on {new Date(current.expiryDate).toLocaleDateString('en-IN')}
                </p>
              )}
            </div>
          </div>

          <ul className="space-y-2.5 text-[15px] text-white/90 pt-2 border-t border-white/15">
            {[
              'Create matrimonial profile',
              'Discover Christian matches',
              'Send and receive interests',
              'Access approved profile details',
              'Connect with mutually interested members',
            ].map((b) => (
              <li key={b} className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-goldAccent shrink-0" />
                <span>{b}</span>
              </li>
            ))}
          </ul>

          <button
            onClick={() => handleSubscribe(current?.status === 'ACTIVE')}
            disabled={loading}
            className="btn-gold px-7 py-3.5"
          >
            <CreditCard className="w-4 h-4" />
            {loading ? 'Processing...' : current?.status === 'ACTIVE' ? 'Renew Early' : 'Subscribe Now'}
          </button>
        </div>

        {/* Optional Manual UPI Mode */}
        {data?.manualUpiDetails && (
          <div className="card-elegant p-6 grid sm:grid-cols-2 gap-6 items-center">
            <div className="space-y-2">
              <p className="text-[14px] font-semibold text-violetPrimary dark:text-goldAccent flex items-center gap-1.5">
                <QrCode className="w-4 h-4" /> Or Pay via Church UPI QR
              </p>
              <p className="text-[15px] font-semibold text-violetDeep dark:text-white">
                {data.manualUpiDetails.beneficiaryName}
              </p>
              <p className="text-[14px] text-textLightSecondary dark:text-textDarkSecondary">
                UPI ID: <strong>{data.manualUpiDetails.upiId}</strong>
              </p>
              <img
                src={data.manualUpiDetails.qrDataUrl}
                alt="Church UPI QR"
                className="w-36 h-36 rounded-xl border border-lavenderSoft p-1 bg-white"
              />
            </div>

            <form onSubmit={handleManualUpi} className="space-y-3">
              <label className="label-text">UTR / Transaction Reference</label>
              <input
                required
                className="input-field"
                placeholder="Enter 12-digit UTR number"
                value={utr}
                onChange={(e) => setUtr(e.target.value)}
              />
              <label className="block p-3 rounded-xl border border-dashed border-violetPrimary/30 dark:border-white/20 text-[14px] text-center cursor-pointer">
                <Upload className="w-4 h-4 mx-auto mb-1 text-violetPrimary dark:text-goldAccent" />
                {receipt ? receipt.name : 'Upload Receipt (Optional)'}
                <input type="file" className="hidden" onChange={(e) => setReceipt(e.target.files?.[0] || null)} />
              </label>
              <button type="submit" className="btn-primary w-full">
                Submit for Verification
              </button>
            </form>
          </div>
        )}
      </div>
    </MemberLayout>
  );
}
