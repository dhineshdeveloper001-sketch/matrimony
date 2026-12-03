import { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import MemberLayout from '../../layouts/MemberLayout';
import api from '../../services/api';

export default function NotificationsPage() {
  const [items, setItems] = useState([]);

  const load = () =>
    api
      .get('/notifications')
      .then((res) => setItems(res.data?.data?.items || []))
      .catch(() => {});

  useEffect(() => {
    load();
  }, []);

  const markAll = async () => {
    await api.put('/notifications/read-all');
    await load();
    window.dispatchEvent(new Event('notifications:updated'));
  };

  return (
    <MemberLayout>
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h1 className="font-heading text-2xl font-bold text-[var(--text)] flex items-center gap-2">
            <Bell className="w-5 h-5 text-[var(--accent)]" /> Notifications
          </h1>
          <button onClick={markAll} className="btn-outline text-xs">
            <CheckCheck className="w-4 h-4" /> Mark All Read
          </button>
        </div>
        <div className="card-elegant divide-y divide-[var(--border)] overflow-hidden">
          {items.length === 0 ? (
            <p className="p-8 text-center text-sm text-[var(--muted)]">No notifications yet.</p>
          ) : (
            items.map((n) => (
              <div
                key={n.id}
                className={`p-4 ${
                  n.isRead ? 'bg-[var(--surface)]' : 'bg-[var(--primary-soft)]'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold text-sm text-[var(--text)]">{n.title}</p>
                  <span className="text-[11px] text-[var(--muted)] shrink-0">
                    {new Date(n.createdAt).toLocaleDateString('en-IN')}
                  </span>
                </div>
                <p className="text-xs text-[var(--muted)] mt-1">{n.message}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </MemberLayout>
  );
}
