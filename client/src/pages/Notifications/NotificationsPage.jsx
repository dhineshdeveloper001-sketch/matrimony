import { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import MemberLayout from '../../layouts/MemberLayout';
import api from '../../services/api';

export default function NotificationsPage() {
  const [items, setItems] = useState([]);

  const load = () => {
    api.get('/notifications').then((res) => setItems(res.data?.data?.items || [])).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const markAll = async () => {
    await api.put('/notifications/read-all');
    load();
  };

  return (
    <MemberLayout>
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="font-serif text-2xl font-bold text-navy flex items-center gap-2">
            <Bell className="w-5 h-5 text-gold-dark" /> Notifications
          </h1>
          <button onClick={markAll} className="btn-outline text-xs">
            <CheckCheck className="w-4 h-4" /> Mark All Read
          </button>
        </div>
        <div className="card-elegant divide-y divide-navy/10">
          {items.length === 0 ? (
            <p className="p-8 text-center text-sm text-slateMuted">No notifications yet.</p>
          ) : (
            items.map((n) => (
              <div key={n.id} className={`p-4 ${n.isRead ? 'bg-white' : 'bg-ivory'}`}>
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-sm text-navy">{n.title}</p>
                  <span className="text-[11px] text-slateMuted">
                    {new Date(n.createdAt).toLocaleDateString('en-IN')}
                  </span>
                </div>
                <p className="text-xs text-slateMuted mt-1">{n.message}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </MemberLayout>
  );
}
