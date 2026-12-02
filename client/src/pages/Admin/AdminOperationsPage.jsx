import { useEffect, useState } from 'react';
import AdminLayout from '../../layouts/AdminLayout';
import api from '../../services/api';

export default function AdminOperationsPage({ section = 'settings' }) {
  const [settings, setSettings] = useState(null);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api.get('/admin/settings').then((r) => setSettings(r.data.data || {})).catch(() => {});
  }, [section]);

  const saveSettings = async (key, value) => {
    await api.put('/admin/settings', { key, value });
    setMsg('Settings saved successfully.');
  };

  return (
    <AdminLayout>
      <div className="max-w-3xl space-y-6">
        <h1 className="font-heading text-[28px] font-bold text-violetDeep dark:text-white">
          Admin Settings
        </h1>

        {msg && (
          <p className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 text-[14px]">
            {msg}
          </p>
        )}

        {settings && (
          <div className="space-y-6">
            <div className="card-elegant p-6 space-y-4">
              <h2 className="font-heading text-[20px] font-bold text-violetDeep dark:text-white">
                Payment Options
              </h2>
              <label className="flex items-center gap-2.5 text-[15px] text-textLightPrimary dark:text-textDarkSecondary">
                <input
                  type="checkbox"
                  className="w-4 h-4 accent-violetPrimary"
                  checked={Boolean(settings.payment_config?.manualUpiEnabled)}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      payment_config: { ...settings.payment_config, manualUpiEnabled: e.target.checked },
                    })
                  }
                />
                Enable Manual UPI QR Verification Mode
              </label>
              <button
                onClick={() => saveSettings('payment_config', settings.payment_config)}
                className="btn-primary py-2.5 px-5 text-[14px]"
              >
                Save Payment Settings
              </button>
            </div>

            <div className="card-elegant p-6 space-y-4">
              <h2 className="font-heading text-[20px] font-bold text-violetDeep dark:text-white">
                Match Recommendation Weights (%)
              </h2>
              <div className="grid sm:grid-cols-2 gap-4">
                {['age', 'denomination', 'location', 'education', 'maritalStatus', 'otherPreferences'].map((k) => (
                  <div key={k}>
                    <label className="label-text capitalize">{k}</label>
                    <input
                      type="number"
                      className="input-field"
                      value={settings.matching_weights?.[k] ?? 0}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          matching_weights: { ...settings.matching_weights, [k]: Number(e.target.value) },
                        })
                      }
                    />
                  </div>
                ))}
              </div>
              <button
                onClick={() => saveSettings('matching_weights', settings.matching_weights)}
                className="btn-primary py-2.5 px-5 text-[14px]"
              >
                Save Weights
              </button>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
