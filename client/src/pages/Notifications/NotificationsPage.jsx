import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, ChevronRight } from 'lucide-react';
import MemberLayout from '../../layouts/MemberLayout';
import api from '../../services/api';

export default function NotificationsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get('/notifications');
      setItems(res.data?.data?.items || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const markAll = async () => {
    await api.put('/notifications/read-all');
    await load();
    window.dispatchEvent(new Event('notifications:updated'));
  };

  const openNotification = async (notification) => {
    if (!notification.isRead) {
      setItems((current) =>
        current.map((item) => (item.id === notification.id ? { ...item, isRead: true } : item))
      );
      try {
        await api.put(`/notifications/${notification.id}/read`);
        window.dispatchEvent(new Event('notifications:updated'));
      } catch {
        // Navigation still works if the read marker fails.
      }
    }
    if (notification.link) navigate(notification.link);
  };

  const unreadCount = items.filter((item) => !item.isRead).length;

  return (
    <MemberLayout>
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-heading text-[25px] sm:text-2xl font-bold text-[var(--text)] flex items-center gap-2">
              <Bell className="w-5 h-5 text-[var(--accent)]" /> Notifications
            </h1>
            <p className="text-[13px] text-[var(--muted)] mt-1">
              {unreadCount > 0 ? `${unreadCount} unread update${unreadCount === 1 ? '' : 's'}` : 'You are all caught up.'}
            </p>
          </div>
          <button
            type="button"
            onClick={markAll}
            disabled={unreadCount === 0}
            className="btn-outline text-[12px] py-2.5 px-3 shrink-0 disabled:opacity-50"
          >
            <CheckCheck className="w-4 h-4" /> Mark all read
          </button>
        </div>

        <div className="card-elegant divide-y divide-[var(--border)] overflow-hidden">
          {loading ? (
            <div className="p-4 space-y-3">
              {[1, 2, 3].map((item) => (
                <div key={item} className="space-y-2">
                  <div className="h-4 w-1/2 rounded skeleton-shimmer" />
                  <div className="h-3 w-full rounded skeleton-shimmer" />
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="p-8 text-center">
              <Bell className="w-8 h-8 mx-auto text-[var(--muted)]" />
              <p className="mt-2 text-[14px] font-semibold text-[var(--text)]">No notifications yet.</p>
              <p className="text-[13px] text-[var(--muted)] mt-1">
                Interest requests, approvals, and membership updates will appear here.
              </p>
            </div>
          ) : (
            items.map((notification) => (
              <button
                key={notification.id}
                type="button"
                onClick={() => openNotification(notification)}
                className={`w-full text-left p-4 flex items-start gap-3 transition hover:bg-[var(--primary-soft)]/60 dark:hover:bg-white/5 ${
                  notification.isRead ? 'bg-[var(--surface)]' : 'bg-[var(--primary-soft)]/70 dark:bg-white/5'
                }`}
              >
                <span
                  className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                    notification.isRead ? 'bg-[var(--border)]' : 'bg-[var(--primary)] dark:bg-[var(--accent)]'
                  }`}
                />
                <span className="flex-1 min-w-0">
                  <span className="flex items-start justify-between gap-3">
                    <span className="font-semibold text-[13px] sm:text-sm text-[var(--text)]">
                      {notification.title}
                    </span>
                    <span className="text-[11px] text-[var(--muted)] shrink-0">
                      {new Date(notification.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                      })}
                    </span>
                  </span>
                  <span className="block text-[12px] sm:text-[13px] text-[var(--muted)] mt-1 leading-relaxed">
                    {notification.message}
                  </span>
                </span>
                {notification.link && (
                  <ChevronRight className="w-4 h-4 text-[var(--muted)] shrink-0 mt-1" />
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </MemberLayout>
  );
}
