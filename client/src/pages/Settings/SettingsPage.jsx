import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Loader2, Shield, Trash2 } from 'lucide-react';
import MemberLayout from '../../layouts/MemberLayout';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

export default function SettingsPage() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [visibilityMode, setVisibilityMode] = useState('MEMBERS_ONLY');
  const [showPhoneToMatches, setShowPhoneToMatches] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .get('/profiles/me')
      .then((res) => {
        if (res.data?.data) {
          setVisibilityMode(res.data.data.visibilityMode || 'MEMBERS_ONLY');
          setShowPhoneToMatches(Boolean(res.data.data.showPhoneToMatches));
        }
      })
      .catch(() => {});
  }, []);

  const savePrivacy = async () => {
    setBusy(true);
    setMsg('');
    setError('');
    try {
      await api.put('/profiles/me', { visibilityMode, showPhoneToMatches });
      setMsg('Privacy settings updated.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update privacy settings.');
    } finally {
      setBusy(false);
    }
  };

  const exportData = async () => {
    setError('');
    try {
      const res = await api.get('/profiles/me/export');
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'my-matrimony-data.json';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not export your data.');
    }
  };

  const deleteAccount = async () => {
    if (
      !window.confirm(
        'Deactivate your account? Your profile will be hidden and you will be signed out. You can restore it later by signing in again with the same email/mobile and password.'
      )
    )
      return;
    setBusy(true);
    setError('');
    try {
      await api.delete('/profiles/me');
      await logout();
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not deactivate the account.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <MemberLayout>
      <div className="max-w-3xl mx-auto space-y-4 sm:space-y-6">
        <div>
          <h1 className="font-heading text-[25px] sm:text-2xl font-bold text-[var(--text)]">
            Privacy &amp; Account Settings
          </h1>
          <p className="text-[13px] text-[var(--muted)] mt-1">
            You control whether your profile is discoverable and whether contact details are shared after a mutual
            connection.
          </p>
        </div>

        {msg && (
          <p role="status" className="p-3 rounded-xl bg-emerald-50 text-emerald-800 text-[13px] dark:bg-emerald-950/40 dark:text-emerald-200">
            {msg}
          </p>
        )}
        {error && (
          <p role="alert" className="p-3 rounded-xl bg-rose-50 text-rose-800 text-[13px] dark:bg-rose-950/40 dark:text-rose-200">
            {error}
          </p>
        )}

        <div className="card-elegant p-4 sm:p-6 space-y-4">
          <h2 className="font-heading text-[18px] sm:text-lg font-bold text-[var(--text)] flex items-center gap-2">
            <Shield className="w-5 h-5 text-[var(--accent)]" /> Profile Visibility &amp; Contact Consent
          </h2>
          <div>
            <label className="label-text" htmlFor="visibility-mode">Profile Visibility</label>
            <select
              id="visibility-mode"
              className="input-field max-w-xs"
              value={visibilityMode}
              onChange={(event) => setVisibilityMode(event.target.value)}
            >
              <option value="MEMBERS_ONLY">Visible to Verified Active Members</option>
              <option value="HIDDEN">Hidden from Search</option>
            </select>
          </div>

          <label className="flex items-start gap-2.5 text-[13px] text-[var(--text)] rounded-xl bg-[var(--primary-soft)]/50 dark:bg-white/5 p-3">
            <input
              type="checkbox"
              className="accent-[var(--primary)] mt-0.5 w-4 h-4"
              checked={showPhoneToMatches}
              onChange={(event) => setShowPhoneToMatches(event.target.checked)}
            />
            <span>
              Allow mutually matched members to view my phone number and email.
              <span className="block text-[12px] text-[var(--muted)] mt-0.5">
                Contact details are never shown before an interest request is accepted. If this is off, even accepted
                connections will see a privacy message instead.
              </span>
            </span>
          </label>

          <button onClick={savePrivacy} disabled={busy} className="btn-primary text-[13px] py-3 px-4 disabled:opacity-60">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4" />}
            Save Privacy Settings
          </button>
        </div>

        <div className="card-elegant p-4 sm:p-6 space-y-4">
          <h2 className="font-heading text-[18px] sm:text-lg font-bold text-[var(--text)]">DPDP Act Data Rights</h2>
          <p className="text-[13px] text-[var(--muted)]">
            Download a copy of your personal, spiritual, and payment data, or deactivate your account. Deactivation
            hides your profile and signs you out; signing in again with the same credentials restores access.
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <button onClick={exportData} className="btn-outline text-[13px] py-3">
              <Download className="w-4 h-4" /> Export My Data (JSON)
            </button>
            <button
              onClick={deleteAccount}
              disabled={busy}
              className="btn-outline text-[13px] py-3 text-rose-700 border-rose-200 dark:text-rose-300 dark:border-rose-900 disabled:opacity-60"
            >
              <Trash2 className="w-4 h-4" /> Deactivate Account
            </button>
          </div>
        </div>
      </div>
    </MemberLayout>
  );
}
