import { useCallback, useEffect, useMemo, useState } from 'react';
import { RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import MemberLayout from '../../layouts/MemberLayout';
import ProfileCard from '../../components/ProfileCard';
import api from '../../services/api';

const INITIAL_FILTERS = {
  gender: '',
  minAge: '',
  maxAge: '',
  denomination: '',
  district: '',
  state: '',
  education: '',
  occupation: '',
  maritalStatus: '',
  sortBy: 'latest',
};

const DENOMINATIONS = [
  'CSI',
  'CNI',
  'Catholic',
  'Pentecostal',
  'Baptist',
  'Methodist',
  'Lutheran',
  'Orthodox',
  'Marthoma',
  'Assemblies of God',
  'Church of God',
  'Evangelical',
  'Other',
];

export default function FindMatchesPage() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [sendingId, setSendingId] = useState(null);

  const runSearch = useCallback(async (activeFilters = filters, signal = undefined) => {
    setLoading(true);
    setFeedback('');
    try {
      const params = new URLSearchParams({ limit: '18' });
      Object.entries(activeFilters).forEach(([key, value]) => {
        if (value) params.append(key, value);
      });
      const res = await api.get(`/search?${params.toString()}`, { signal });
      setResults(res.data?.data?.items || []);
    } catch (err) {
      if (err.name !== 'CanceledError') {
        setResults([]);
        setFeedback(err.response?.data?.message || 'Search could not be completed.');
      }
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const controller = new AbortController();
    runSearch(INITIAL_FILTERS, controller.signal);
    return () => controller.abort();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const updateInterest = (profileId, interest) => {
    setResults((current) =>
      current.map((item) =>
        item.id === profileId ? { ...item, interest: { ...item.interest, ...interest } } : item
      )
    );
  };

  const handleSendInterest = useCallback(async (receiverProfileId) => {
    setSendingId(receiverProfileId);
    setFeedback('');
    try {
      const res = await api.post('/interests', { receiverProfileId });
      updateInterest(receiverProfileId, {
        ...(res.data?.data?.connection || {}),
        status: 'PENDING',
        direction: 'SENT',
        canSendInterest: false,
        canCancel: true,
      });
      setFeedback('Interest request sent successfully.');
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Could not send interest.');
    } finally {
      setSendingId(null);
    }
  }, []);

  const handleCancelInterest = useCallback(async (profile) => {
    if (!profile?.interest?.interestId) return;
    if (!window.confirm('Cancel this pending interest request?')) return;
    setSendingId(profile.id);
    setFeedback('');
    try {
      await api.put(`/interests/${profile.interest.interestId}/cancel`);
      updateInterest(profile.id, {
        status: 'CANCELLED',
        direction: 'SENT',
        canSendInterest: true,
        canCancel: false,
      });
      setFeedback('Interest request cancelled.');
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Could not cancel the request.');
    } finally {
      setSendingId(null);
    }
  }, []);

  const activeFilterCount = useMemo(
    () => Object.entries(filters).filter(([key, value]) => key !== 'sortBy' && value).length,
    [filters]
  );

  return (
    <MemberLayout>
      <div className="space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-heading text-[26px] sm:text-[32px] font-bold text-[var(--text)]">
              Find Matches
            </h1>
            <p className="text-[14px] text-[var(--muted)] mt-1">
              Browse Pastor-verified Christian brides and grooms.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowFilters((value) => !value)}
            className="lg:hidden btn-outline px-3 py-2.5 text-[13px] shrink-0"
            aria-expanded={showFilters}
            aria-controls="match-filters"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Filters{activeFilterCount ? ` (${activeFilterCount})` : ''}
          </button>
        </div>

        {feedback && (
          <div
            role="status"
            className="p-3 rounded-xl bg-lavenderSoft dark:bg-white/10 text-[13px] font-medium text-[var(--text)]"
          >
            {feedback}
          </div>
        )}

        <form
          id="match-filters"
          onSubmit={(event) => {
            event.preventDefault();
            runSearch();
          }}
          className={`card-elegant p-4 sm:p-5 ${showFilters ? 'block' : 'hidden lg:block'}`}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="label-text" htmlFor="filter-gender">Looking For</label>
              <select
                id="filter-gender"
                className="input-field"
                value={filters.gender}
                onChange={(event) => setFilters({ ...filters, gender: event.target.value })}
              >
                <option value="">All</option>
                <option value="FEMALE">Bride</option>
                <option value="MALE">Groom</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label-text" htmlFor="filter-min-age">Min Age</label>
                <input
                  id="filter-min-age"
                  type="number"
                  min="18"
                  max="100"
                  inputMode="numeric"
                  className="input-field"
                  placeholder="21"
                  value={filters.minAge}
                  onChange={(event) => setFilters({ ...filters, minAge: event.target.value })}
                />
              </div>
              <div>
                <label className="label-text" htmlFor="filter-max-age">Max Age</label>
                <input
                  id="filter-max-age"
                  type="number"
                  min="18"
                  max="100"
                  inputMode="numeric"
                  className="input-field"
                  placeholder="35"
                  value={filters.maxAge}
                  onChange={(event) => setFilters({ ...filters, maxAge: event.target.value })}
                />
              </div>
            </div>
            <div>
              <label className="label-text" htmlFor="filter-denomination">Denomination</label>
              <select
                id="filter-denomination"
                className="input-field"
                value={filters.denomination}
                onChange={(event) => setFilters({ ...filters, denomination: event.target.value })}
              >
                <option value="">All</option>
                {DENOMINATIONS.map((denomination) => (
                  <option key={denomination} value={denomination}>{denomination}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text" htmlFor="filter-district">Location</label>
              <input
                id="filter-district"
                className="input-field"
                placeholder="City / District"
                value={filters.district}
                onChange={(event) => setFilters({ ...filters, district: event.target.value })}
              />
            </div>
            <div>
              <label className="label-text" htmlFor="filter-state">State</label>
              <input
                id="filter-state"
                className="input-field"
                placeholder="State"
                value={filters.state}
                onChange={(event) => setFilters({ ...filters, state: event.target.value })}
              />
            </div>
            <div>
              <label className="label-text" htmlFor="filter-education">Education</label>
              <input
                id="filter-education"
                className="input-field"
                placeholder="Degree / qualification"
                value={filters.education}
                onChange={(event) => setFilters({ ...filters, education: event.target.value })}
              />
            </div>
            <div>
              <label className="label-text" htmlFor="filter-occupation">Occupation</label>
              <input
                id="filter-occupation"
                className="input-field"
                placeholder="Profession"
                value={filters.occupation}
                onChange={(event) => setFilters({ ...filters, occupation: event.target.value })}
              />
            </div>
            <div>
              <label className="label-text" htmlFor="filter-marital">Marital Status</label>
              <select
                id="filter-marital"
                className="input-field"
                value={filters.maritalStatus}
                onChange={(event) => setFilters({ ...filters, maritalStatus: event.target.value })}
              >
                <option value="">Any</option>
                <option value="NEVER_MARRIED">Never Married</option>
                <option value="DIVORCED">Divorced</option>
                <option value="WIDOWED">Widowed</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
          </div>

          <div className="mt-4 flex flex-col sm:flex-row sm:items-center gap-2.5">
            <button type="submit" className="btn-primary flex-1 sm:flex-none py-3">
              <Search className="w-4 h-4" /> Search Profiles
            </button>
            <button
              type="button"
              onClick={() => {
                setFilters(INITIAL_FILTERS);
                runSearch(INITIAL_FILTERS);
              }}
              className="btn-outline py-3"
            >
              <RotateCcw className="w-4 h-4" /> Reset
            </button>
            <div className="sm:ml-auto flex items-center gap-2">
              <label className="text-[12px] font-medium text-[var(--muted)]" htmlFor="filter-sort">Sort</label>
              <select
                id="filter-sort"
                className="input-field py-2 text-[13px] max-w-[170px]"
                value={filters.sortBy}
                onChange={(event) => {
                  const next = { ...filters, sortBy: event.target.value };
                  setFilters(next);
                  runSearch(next);
                }}
              >
                <option value="latest">Newest</option>
                <option value="age">Age</option>
                <option value="education">Education</option>
              </select>
            </div>
          </div>
        </form>

        {loading ? (
          <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((item) => (
              <div key={item} className="card-elegant overflow-hidden">
                <div className="aspect-[4/3] skeleton-shimmer" />
                <div className="p-3.5 space-y-2.5">
                  <div className="h-4 w-2/3 rounded skeleton-shimmer" />
                  <div className="h-3 w-full rounded skeleton-shimmer" />
                  <div className="h-3 w-5/6 rounded skeleton-shimmer" />
                  <div className="h-9 w-full rounded-xl skeleton-shimmer" />
                </div>
              </div>
            ))}
          </div>
        ) : results.length > 0 ? (
          <>
            <p className="text-[13px] text-[var(--muted)]">
              Showing {results.length} verified {results.length === 1 ? 'profile' : 'profiles'}.
            </p>
            <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-3 gap-4">
              {results.map((profile) => (
                <ProfileCard
                  key={profile.id}
                  profile={profile}
                  onSendInterest={handleSendInterest}
                  onCancelInterest={handleCancelInterest}
                  sendingInterest={sendingId === profile.id}
                />
              ))}
            </div>
          </>
        ) : (
          <div className="card-elegant p-8 sm:p-10 text-center">
            <p className="text-[16px] font-semibold text-[var(--text)]">No matching profiles found.</p>
            <p className="text-[13px] text-[var(--muted)] mt-1 max-w-md mx-auto">
              Try a wider age range, remove one filter, or check again after more members are Pastor-approved.
            </p>
            <button
              type="button"
              onClick={() => {
                setFilters(INITIAL_FILTERS);
                runSearch(INITIAL_FILTERS);
              }}
              className="btn-outline mt-4"
            >
              Clear all filters
            </button>
          </div>
        )}
      </div>
    </MemberLayout>
  );
}
