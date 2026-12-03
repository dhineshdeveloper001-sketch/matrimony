import { useEffect, useState } from 'react';
import { CheckCircle2, Smartphone, QrCode, Upload } from 'lucide-react';
import MemberLayout from '../../layouts/MemberLayout';
import api from '../../services/api';

const UPI_ID = 'chiranjeevi042001@oksbi';
const PAYEE_NAME = 'CHIRANJEEVI M';
const AMOUNT_INR = 1000;

export default function MembershipPage() {
  const [data, setData] = useState(null);
  const [showPayment, setShowPayment] = useState(false);
  const [utr, setUtr] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = () => {
    api.get('/membership').then((res) => setData(res.data.data)).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const upiId = data?.manualUpiDetails?.upiId && !data.manualUpiDetails.upiId.includes('gracefellowship')
    ? data.manualUpiDetails.upiId
    : UPI_ID;
  const payeeName = data?.manualUpiDetails?.beneficiaryName && !data.manualUpiDetails.beneficiaryName.includes('Grace Christian Fellowship')
    ? data.manualUpiDetails.beneficiaryName
    : PAYEE_NAME;

  const gpayDeepLink = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
    payeeName
  )}&am=${AMOUNT_INR}&cu=INR&tn=${encodeURIComponent('Christian Matrimony Annual Plan')}`;

  const handleManualUpi = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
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
      setError(err.response?.data?.message || 'Payment submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const isTestMode = Boolean(data?.paymentConfig?.subscriptionTestMode);
  const current = data?.currentMembership;

  const handleSubscribeClick = async () => {
    if (!isTestMode) {
      setShowPayment(true);
      return;
    }
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      const res = await api.post('/membership/test-activate');
      setShowPayment(false);
      setMessage(res.data?.message || 'Paid for Test Mode');
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Test mode activation failed.');
    } finally {
      setSubmitting(false);
    }
  };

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
        <div className="card-elegant p-7 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--primary)]">
                Christian Matrimony Annual Plan
              </p>
              <h2 className="font-heading text-[32px] font-bold mt-1 text-[var(--text)]">
                &#8377;{AMOUNT_INR.toLocaleString('en-IN')}{' '}
                <span className="text-base font-normal text-[var(--muted)]">/ year</span>
              </h2>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-[13px] text-[var(--muted)]">Current Status</p>
              <div className="flex items-center sm:justify-end gap-2">
                <p className="font-semibold text-[16px] text-[var(--primary)]">
                  {current?.status?.replace('_', ' ') || 'PENDING PAYMENT'}
                </p>
                {(current?.isTestMode || current?.payment?.status === 'TEST_MODE') && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                    TEST MODE
                  </span>
                )}
              </div>
              {current?.startDate && (
                <p className="text-[13px] text-[var(--muted)] mt-0.5">
                  Activated on {new Date(current.startDate).toLocaleDateString('en-IN')}
                </p>
              )}
              {current?.expiryDate && (
                <p className="text-[13px] text-[var(--muted)] mt-0.5">
                  Expires on {new Date(current.expiryDate).toLocaleDateString('en-IN')}
                </p>
              )}
            </div>
          </div>

          <ul className="space-y-2.5 text-[15px] text-[var(--text)] pt-2 border-t border-[var(--border)]">
            {[
              'Create matrimonial profile',
              'Discover Christian matches',
              'Send and receive interests',
              'Access approved profile details',
              'Connect with mutually interested members',
            ].map((b) => (
              <li key={b} className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0" />
                <span>{b}</span>
              </li>
            ))}
          </ul>

          <button
            type="button"
            disabled={submitting}
            onClick={handleSubscribeClick}
            className="btn-gold px-7 py-3.5"
          >
            {!isTestMode && <QrCode className="w-4 h-4" />}
            {submitting
              ? 'Activating...'
              : current?.status === 'ACTIVE'
              ? 'Renew Early'
              : 'Subscribe Now'}
          </button>

          {current?.status === 'ACTIVE' && (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 grid sm:grid-cols-3 gap-3 text-[13px]">
              <div>
                <p className="text-[var(--muted)]">Selected Plan</p>
                <p className="font-semibold text-[var(--text)] mt-0.5">
                  {current.planName || 'Christian Matrimony Annual Plan'}
                </p>
              </div>
              <div>
                <p className="text-[var(--muted)]">
                  {current.isTestMode ? 'Test Activation Date' : 'Activation Date'}
                </p>
                <p className="font-semibold text-[var(--text)] mt-0.5">
                  {current.startDate ? new Date(current.startDate).toLocaleDateString('en-IN') : '-'}
                </p>
              </div>
              <div>
                <p className="text-[var(--muted)]">Membership Expiry Date</p>
                <p className="font-semibold text-[var(--text)] mt-0.5">
                  {current.expiryDate ? new Date(current.expiryDate).toLocaleDateString('en-IN') : '-'}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* QR & Direct GPay Payment Section (only when test mode is disabled) */}
        {!isTestMode && showPayment && (
          <div className="card-elegant p-6 sm:p-7 grid sm:grid-cols-2 gap-6 items-center">
            <div className="space-y-3 text-center sm:text-left">
              <p className="text-[14px] font-semibold text-violetPrimary dark:text-goldAccent flex items-center justify-center sm:justify-start gap-1.5">
                <QrCode className="w-4 h-4" /> Scan QR or Pay with GPay
              </p>
              <p className="text-[16px] font-bold text-violetDeep dark:text-white">{payeeName}</p>
              <p className="text-[14px] text-textLightSecondary dark:text-textDarkSecondary">
                UPI ID: <strong>{upiId}</strong> &bull; Amount: <strong>&#8377;{AMOUNT_INR}</strong>
              </p>
              <img
                src="/images/upi-qr.jpg"
                alt="GPay UPI QR Code"
                width={208}
                height={289}
                className="w-52 h-auto mx-auto sm:mx-0 rounded-2xl border border-lavenderSoft dark:border-white/15 shadow-sm"
                loading="lazy"
                decoding="async"
              />
              <a
                href={gpayDeepLink}
                className="btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-2"
              >
                <Smartphone className="w-4 h-4" /> Pay &#8377;{AMOUNT_INR} directly with GPay / UPI
              </a>
            </div>

            <form onSubmit={handleManualUpi} className="space-y-4">
              <div>
                <h3 className="font-heading text-[18px] font-bold text-violetDeep dark:text-white">
                  Confirm Your Payment
                </h3>
                <p className="text-[14px] text-textLightSecondary dark:text-textDarkSecondary mt-1">
                  After paying &#8377;{AMOUNT_INR} via GPay or QR, enter your 12-digit UTR / UPI reference number for Pastor verification.
                </p>
              </div>
              <div>
                <label className="label-text">UTR / Transaction Reference *</label>
                <input
                  required
                  className="input-field"
                  placeholder="Enter 12-digit UTR number"
                  value={utr}
                  onChange={(e) => setUtr(e.target.value)}
                />
              </div>
              <label className="block p-3.5 rounded-xl border border-dashed border-violetPrimary/30 dark:border-white/20 text-[14px] text-center cursor-pointer hover:bg-lavenderSoft/40 dark:hover:bg-white/5 transition">
                <Upload className="w-4 h-4 mx-auto mb-1 text-violetPrimary dark:text-goldAccent" />
                {receipt ? receipt.name : 'Upload Payment Screenshot (Optional)'}
                <input
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => setReceipt(e.target.files?.[0] || null)}
                />
              </label>
              <button type="submit" disabled={submitting} className="btn-primary w-full">
                {submitting ? 'Submitting...' : 'Submit Payment Reference'}
              </button>
            </form>
          </div>
        )}
      </div>
    </MemberLayout>
  );
}
