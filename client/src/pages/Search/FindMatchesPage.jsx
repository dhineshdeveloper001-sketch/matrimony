import { useCallback, useEffect, useState } from 'react';
import { Search, RotateCcw } from 'lucide-react';
import MemberLayout from '../../layouts/MemberLayout';
import ProfileCard from '../../components/ProfileCard';
import api from '../../services/api';

const INITIAL_FILTERS = {
  gender: '',
  minAge: '',
  maxAge: '',
  denomination: '',
  district: '',
};

export default function FindMatchesPage() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState('');

  const runSearch = async (activeFilters = filters, signal = undefined) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '18' });
      Object.entries(activeFilters).forEach(([k, v]) => {
        if (v) params.append(k, v);
      });
      const res = await api.get(`/search?${params.toString()}`, { signal });
      setResults(res.data?.data?.items || []);
    } catch (err) {
      if (err.name !== 'CanceledError') {
        setResults([]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    runSearch(filters, controller.signal);
    return () => controller.abort();
  }, []);

  const handleSendInterest = useCallback(async (receiverProfileId) => {
    try {
      await api.post('/interests', { receiverProfileId });
      setFeedback('Interest sent successfully!');
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Could not send interest.');
    }
  }, []);

  return (
    <MemberLayout>
      <div className="space-y-6">
        <div>
          <h1 className="font-heading text-[28px] sm:text-[32px] font-bold text-violetDeep dark:text-white">
            Find Matches
          </h1>
          <p className="text-[15px] text-textLightSecondary dark:text-textDarkSecondary mt-1">
            Browse Pastor-verified Christian brides and grooms.
          </p>
        </div>

        {feedback && (
          <div className="p-3.5 rounded-xl bg-lavenderSoft dark:bg-white/10 text-violetDeep dark:text-white text-[14px] font-medium">
            {feedback}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch();
          }}
          className="card-elegant p-5 grid sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
        >
          <div>
            <label className="label-text">Looking For</label>
            <select className="input-field" value={filters.gender} onChange={(e) => setFilters({ ...filters, gender: e.target.value })}>
              <option value="">All</option>
              <option value="FEMALE">Bride</option>
              <option value="MALE">Groom</option>
            </select>
          </div>
          <div>
            <label className="label-text">Min Age</label>
            <input type="number" className="input-field" placeholder="21" value={filters.minAge} onChange={(e) => setFilters({ ...filters, minAge: e.target.value })} />
          </div>
          <div>
            <label className="label-text">Max Age</label>
            <input type="number" className="input-field" placeholder="35" value={filters.maxAge} onChange={(e) => setFilters({ ...filters, maxAge: e.target.value })} />
          </div>
          <div>
            <label className="label-text">Denomination</label>
            <select className="input-field" value={filters.denomination} onChange={(e) => setFilters({ ...filters, denomination: e.target.value })}>
              <option value="">All</option>
              {['CSI', 'CNI', 'Catholic', 'Pentecostal', 'Baptist', 'Methodist', 'Lutheran', 'Orthodox', 'Marthoma', 'Assemblies of God', 'Church of God', 'Evangelical', 'Other'].map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">Location</label>
            <input className="input-field" placeholder="City / District" value={filters.district} onChange={(e) => setFilters({ ...filters, district: e.target.value })} />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="btn-primary flex-1 py-3">
              <Search className="w-4 h-4" /> Search
            </button>
            <button
              type="button"
              onClick={() => {
                setFilters(INITIAL_FILTERS);
                runSearch(INITIAL_FILTERS);
              }}
              className="btn-outline px-3 py-3"
              title="Reset"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </form>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="card-elegant h-80 animate-pulse" />
            ))}
          </div>
        ) : results.length > 0 ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {results.map((profile) => (
              <ProfileCard
                key={profile.id}
                profile={profile}
                onSendInterest={handleSendInterest}
              />
            ))}
          </div>
        ) : (
          <div className="card-elegant p-10 text-center">
            <p className="text-[16px] font-medium text-violetDeep dark:text-white">No matching profiles found.</p>
            <p className="text-[14px] text-textLightSecondary dark:text-textDarkSecondary mt-1">
              Try adjusting your filters.
            </p>
          </div>
        )}
      </div>
    </MemberLayout>
  );
}
