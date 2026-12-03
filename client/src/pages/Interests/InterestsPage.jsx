import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import MemberLayout from '../../layouts/MemberLayout';
import api from '../../services/api';

export default function InterestsPage({ mode = 'received' }) {
  const [tab, setTab] = useState(mode);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = (activeTab = tab) => {
    setLoading(true);
    const url =
      activeTab === 'received'
        ? '/interests/received'
        : activeTab === 'sent'
        ? '/interests/sent'
        : '/interests/shortlist';
    api
      .get(url)
      .then((res) => setItems(res.data?.data || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    setTab(mode);
  }, [mode]);

  useEffect(() => {
    load(tab);
  }, [tab]);

  const respond = async (id, action) => {
    await api.put(`/interests/${id}/respond`, { action });
    load(tab);
  };

  return (
    <MemberLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h1 className="font-heading text-[28px] sm:text-[32px] font-bold text-violetDeep dark:text-white">
            Interests
          </h1>
          <div className="flex gap-2">
            {[
              { id: 'received', label: 'Received' },
              { id: 'sent', label: 'Sent' },
              { id: 'shortlist', label: 'Shortlisted' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-4 py-2 rounded-xl text-[14px] font-semibold transition ${
                  tab === t.id
                    ? 'bg-violetPrimary text-[var(--on-primary)]'
                    : 'bg-white dark:bg-darkCard text-textLightSecondary dark:text-textDarkSecondary border border-lavenderSoft dark:border-white/10'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="card-elegant p-8 animate-pulse h-40" />
        ) : items.length === 0 ? (
          <div className="card-elegant p-8 text-center text-[15px] text-textLightSecondary dark:text-textDarkSecondary">
            No interests found in this tab.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {items.map((item) => {
              const p =
                tab === 'received'
                  ? item.senderProfile
                  : tab === 'sent'
                  ? item.receiverProfile
                  : item.profile;
              return (
                <div key={item.id} className="card-elegant p-5 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-violetPrimary dark:text-goldAccent">
                        {p.matrimonyId}
                      </span>
                      {item.status && (
                        <span className="px-2.5 py-0.5 rounded-full bg-lavenderSoft dark:bg-white/10 text-violetDeep dark:text-white text-xs font-semibold">
                          {item.status}
                        </span>
                      )}
                    </div>
                    <h3 className="font-heading text-lg font-bold text-violetDeep dark:text-white mt-1.5">
                      {p.displayName}
                    </h3>
                    <p className="text-[14px] text-textLightSecondary dark:text-textDarkSecondary mt-1">
                      {p.age} yrs &bull; {p.denomination} &bull; {p.district}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-3 border-t border-lavenderSoft dark:border-white/10">
                    <Link to={`/profiles/${p.id}`} className="btn-outline py-2 px-3.5 text-[14px]">
                      View Profile
                    </Link>
                    {tab === 'received' && item.status === 'PENDING' && (
                      <>
                        <button
                          onClick={() => respond(item.id, 'ACCEPTED')}
                          className="btn-primary py-2 px-3.5 text-[14px]"
                        >
                          <Check className="w-4 h-4" /> Accept
                        </button>
                        <button
                          onClick={() => respond(item.id, 'REJECTED')}
                          className="btn-outline py-2 px-3.5 text-[14px] text-rose-600 dark:text-rose-300"
                        >
                          <X className="w-4 h-4" /> Decline
                        </button>
                      </>
                    )}
                    {item.status === 'ACCEPTED' && (
                      <Link to="/messages" className="btn-gold py-2 px-3.5 text-[14px]">
                        Message
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </MemberLayout>
  );
}
