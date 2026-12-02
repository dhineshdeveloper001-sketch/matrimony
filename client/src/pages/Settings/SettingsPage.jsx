import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Trash2, Shield } from 'lucide-react';
import MemberLayout from '../../layouts/MemberLayout';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

export default function SettingsPage() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [visibilityMode, setVisibilityMode] = useState('MEMBERS_ONLY');
  const [showPhoneToMatches, setShowPhoneToMatches] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api.get('/profiles/me').then((res) => {
      if (res.data?.data) {
        setVisibilityMode(res.data.data.visibilityMode || 'MEMBERS_ONLY');
        setShowPhoneToMatches(Boolean(res.data.data.showPhoneToMatches));
      }
    }).catch(() => {});
  }, []);

  const savePrivacy = async () => {
    await api.put('/profiles/me', { visibilityMode, showPhoneToMatches });
    setMsg('Privacy settings updated.');
  };

  const exportData = async () => {
    const res = await api.get('/profiles/me/export');
    const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'my-matrimony-data.json';
    a.click();
  };

  const deleteAccount = async () => {
    if (!window.confirm('Are you sure you want to deactivate and delete your account?')) return;
    await api.delete('/profiles/me');
    await logout();
    navigate('/');
  };

  return (
    <MemberLayout>
      <div className="max-w-3xl mx-auto space-y-6">
        <h1 className="font-serif text-2xl font-bold text-navy">Privacy &amp; Account Settings</h1>
        {msg && <p className="p-3 rounded-xl bg-emerald-50 text-emerald-800 text-xs">{msg}</p>}

        <div className="card-elegant p-6 space-y-4">
          <h2 className="font-serif text-lg font-bold text-navy flex items-center gap-2">
            <Shield className="w-5 h-5 text-gold-dark" /> Profile Visibility &amp; Contact Consent
          </h2>
          <div>
            <label className="block text-xs font-semibold mb-1">Profile Visibility</label>
            <select
              className="input-field max-w-xs"
              value={visibilityMode}
              onChange={(e) => setVisibilityMode(e.target.value)}
            >
              <option value="MEMBERS_ONLY">Visible to Verified Active Members</option>
              <option value="HIDDEN">Hidden from Search</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-xs text-navy">
            <input
              type="checkbox"
              checked={showPhoneToMatches}
              onChange={(e) => setShowPhoneToMatches(e.target.checked)}
            />
            Allow mutually matched members to view my phone number &amp; email
          </label>
          <button onClick={savePrivacy} className="btn-primary text-xs">
            Save Privacy Settings
          </button>
        </div>

        <div className="card-elegant p-6 space-y-4">
          <h2 className="font-serif text-lg font-bold text-navy">DPDP Act Data Rights</h2>
          <p className="text-xs text-slateMuted">
            Download a copy of your personal, spiritual, and payment data or deactivate your account.
          </p>
          <div className="flex flex-wrap gap-3">
            <button onClick={exportData} className="btn-outline text-xs">
              <Download className="w-4 h-4" /> Export My Data (JSON)
            </button>
            <button onClick={deleteAccount} className="btn-outline text-xs text-rose-700 border-rose-200">
              <Trash2 className="w-4 h-4" /> Delete / Deactivate Account
            </button>
          </div>
        </div>
      </div>
    </MemberLayout>
  );
}
