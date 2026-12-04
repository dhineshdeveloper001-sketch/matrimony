import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Ban,
  Bookmark,
  Briefcase,
  Check,
  Church,
  FileDown,
  Flag,
  GraduationCap,
  Heart,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Send,
  X,
} from 'lucide-react';
import MemberLayout from '../../layouts/MemberLayout';
import VerificationBadges from '../../components/VerificationBadges';
import api from '../../services/api';
import { optimizeCloudinaryUrl } from '../../utils/image';

function DetailRow({ label, value }) {
  if (!value) return null;
  return (
    <p className="text-[14px] leading-relaxed">
      <span className="font-semibold text-[var(--text)]">{label}:</span>{' '}
      <span className="text-[var(--muted)]">{value}</span>
    </p>
  );
}

export default function ProfileDetailPage() {
  const { id } = useParams();
  const isOwnProfile = !id;
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [shortlisted, setShortlisted] = useState(false);

  const [contact, setContact] = useState(null);
  const [contactError, setContactError] = useState('');
  const [contactLoading, setContactLoading] = useState(false);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  const [blockOpen, setBlockOpen] = useState(false);

  const loadProfile = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(isOwnProfile ? '/profiles/me' : `/profiles/${id}`);
      setProfile(res.data.data || null);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load profile.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const interest = profile?.interest || {};
  const isPendingSent = interest.status === 'PENDING' && interest.direction === 'SENT';
  const isPendingReceived = interest.status === 'PENDING' && interest.direction === 'RECEIVED';
  const isConnected = interest.status === 'ACCEPTED';
  const canSend = Boolean(interest.canSendInterest) && !isConnected && !isPendingSent;

  const sendInterest = async () => {
    setBusy(true);
    setActionMsg('');
    try {
      await api.post('/interests', { receiverProfileId: profile.id });
      setActionMsg('Interest request sent. You can cancel it while it is pending.');
      setProfile((current) => ({
        ...current,
        interest: {
          ...current.interest,
          status: 'PENDING',
          direction: 'SENT',
          canSendInterest: false,
          canCancel: true,
          canRespond: false,
          isConnected: false,
        },
      }));
    } catch (err) {
      setActionMsg(err.response?.data?.message || 'Could not send interest.');
    } finally {
      setBusy(false);
    }
  };

  const cancelInterest = async () => {
    if (!interest.interestId) return;
    if (!window.confirm('Cancel this pending interest request?')) return;
    setBusy(true);
    setActionMsg('');
    try {
      await api.put(`/interests/${interest.interestId}/cancel`);
      setActionMsg('Interest request cancelled.');
      setProfile((current) => ({
        ...current,
        interest: {
          ...current.interest,
          status: 'CANCELLED',
          canSendInterest: true,
          canCancel: false,
          canRespond: false,
          isConnected: false,
        },
      }));
    } catch (err) {
      setActionMsg(err.response?.data?.message || 'Could not cancel the request.');
    } finally {
      setBusy(false);
    }
  };

  const respondInterest = async (action) => {
    if (!interest.interestId) return;
    setBusy(true);
    setActionMsg('');
    try {
      await api.put(`/interests/${interest.interestId}/respond`, { action });
      setActionMsg(
        action === 'ACCEPTED'
          ? 'Interest accepted. You are now mutually connected and may view contact details if sharing is enabled.'
          : 'Interest declined. Contact details remain private.'
      );
      await loadProfile();
    } catch (err) {
      setActionMsg(err.response?.data?.message || 'Could not update the request.');
    } finally {
      setBusy(false);
    }
  };

  const shortlist = async () => {
    setBusy(true);
    setActionMsg('');
    try {
      const res = await api.post('/interests/shortlist', { targetProfileId: profile.id });
      setShortlisted(Boolean(res.data?.shortlisted));
      setActionMsg(res.data?.message || 'Shortlist updated.');
    } catch (err) {
      setActionMsg(err.response?.data?.message || 'Shortlist failed.');
    } finally {
      setBusy(false);
    }
  };

  const viewContact = async () => {
    setContactLoading(true);
    setContactError('');
    try {
      const res = await api.get(`/profiles/${profile.id}/contact`);
      setContact(res.data.data);
    } catch (err) {
      setContactError(err.response?.data?.message || 'Contact details are not available.');
    } finally {
      setContactLoading(false);
    }
  };

  const submitReport = async (event) => {
    event.preventDefault();
    if (reportReason.trim().length < 5) {
      setActionMsg('Please provide a clear reason for reporting this profile.');
      return;
    }
    setBusy(true);
    try {
      await api.post('/interests/report', {
        reportedProfileId: profile.id,
        reason: reportReason.trim(),
        details: reportDetails.trim(),
      });
      setReportOpen(false);
      setReportReason('');
      setReportDetails('');
      setActionMsg('Profile reported to the Church Administrator.');
    } catch (err) {
      setActionMsg(err.response?.data?.message || 'Could not submit the report.');
    } finally {
      setBusy(false);
    }
  };

  const confirmBlock = async () => {
    setBusy(true);
    try {
      await api.post('/interests/block', { targetProfileId: profile.id });
      setBlockOpen(false);
      setActionMsg('This member has been blocked. Their profile will no longer appear in your search.');
    } catch (err) {
      setActionMsg(err.response?.data?.message || 'Could not block this member.');
    } finally {
      setBusy(false);
    }
  };

  const downloadBiodata = async () => {
    setBusy(true);
    setActionMsg('');
    try {
      const res = await api.get(`/biodata/${profile.id}`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${profile.matrimonyId}-Biodata.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setActionMsg(err.response?.data?.message || 'Could not download biodata.');
    } finally {
      setBusy(false);
    }
  };

  if (error) {
    return (
      <MemberLayout>
        <div className="card-elegant p-6 sm:p-8 text-center">
          <p className="text-[15px] font-medium text-rose-600 dark:text-rose-300">{error}</p>
          <button type="button" onClick={loadProfile} className="btn-outline mt-4">
            Try again
          </button>
        </div>
      </MemberLayout>
    );
  }

  if (loading) {
    return (
      <MemberLayout>
        <div className="max-w-5xl mx-auto space-y-5">
          <div className="card-elegant p-4 sm:p-6 grid md:grid-cols-[minmax(0,300px)_1fr] gap-5">
            <div className="aspect-[4/5] rounded-2xl skeleton-shimmer" />
            <div className="space-y-3 py-2">
              <div className="h-6 w-2/3 rounded skeleton-shimmer" />
              <div className="h-4 w-1/2 rounded skeleton-shimmer" />
              <div className="h-4 w-full rounded skeleton-shimmer" />
              <div className="h-4 w-5/6 rounded skeleton-shimmer" />
              <div className="h-11 w-full rounded-xl skeleton-shimmer" />
            </div>
          </div>
        </div>
      </MemberLayout>
    );
  }

  if (!profile) {
    return (
      <MemberLayout>
        <div className="max-w-3xl mx-auto card-elegant p-6 sm:p-8 text-center">
          <h1 className="font-heading text-[24px] font-bold text-[var(--text)]">My Profile</h1>
          <p className="mt-2 text-[14px] text-[var(--muted)]">
            {isOwnProfile
              ? 'You have not created your profile yet. Complete the profile form to share your details with the Church Administrator for review.'
              : 'This profile is not available.'}
          </p>
          {isOwnProfile && (
            <Link to="/register/wizard" className="btn-primary mt-5 py-3 px-4 text-[14px]">
              Complete Your Profile
            </Link>
          )}
        </div>
      </MemberLayout>
    );
  }

  const location = [profile.currentLocation, profile.district, profile.state]
    .filter(Boolean)
    .join(', ');

  return (
    <MemberLayout>
      <div className="max-w-5xl mx-auto space-y-5">
        {actionMsg && (
          <div
            role="status"
            className="p-3.5 rounded-xl bg-lavenderSoft dark:bg-white/10 text-[var(--text)] text-[13px] font-medium"
          >
            {actionMsg}
          </div>
        )}

        <div className="card-elegant p-4 sm:p-6 grid md:grid-cols-[minmax(0,300px)_1fr] gap-5 sm:gap-6">
          <div className="aspect-[4/5] max-h-[380px] md:max-h-none rounded-2xl overflow-hidden bg-lavenderSoft/50 dark:bg-darkBg">
            {profile.photos?.[0] ? (
              <img
                src={optimizeCloudinaryUrl(profile.photos[0].url, 900)}
                alt={profile.displayName}
                width={800}
                height={1000}
                className="w-full h-full object-cover object-top"
                decoding="async"
                fetchPriority="high"
              />
            ) : (
              <div className="w-full h-full min-h-[220px] flex items-center justify-center text-[var(--muted)] text-[14px]">
                Photo Protected
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between gap-4 min-w-0">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="px-2.5 py-1 rounded-full bg-violetDeep text-white text-[11px] font-semibold">
                  {profile.matrimonyId}
                </span>
                <span className="text-[12px] sm:text-[13px] text-[var(--muted)]">
                  {profile.age} yrs
                  {profile.heightCm ? ` • ${profile.heightCm} cm` : ''}
                  {profile.maritalStatus ? ` • ${profile.maritalStatus.replaceAll('_', ' ')}` : ''}
                </span>
              </div>

              <h1 className="font-heading text-[25px] sm:text-[32px] font-bold text-[var(--text)] mt-3 break-words">
                {profile.displayName}
              </h1>

              {location && (
                <p className="text-[13px] text-[var(--muted)] mt-1 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 shrink-0" /> <span className="truncate">{location}</span>
                </p>
              )}

              <div className="mt-3">
                <VerificationBadges badges={profile.badges} />
              </div>

              {isOwnProfile && (
                <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px]">
                  <span className="px-2.5 py-1 rounded-full bg-[var(--primary-soft)] dark:bg-white/10 text-[var(--text)] font-semibold">
                    {profile.completionPercentage ?? 0}% complete
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 font-semibold">
                    {(profile.profileStatus || 'DRAFT').replaceAll('_', ' ')}
                  </span>
                </div>
              )}

              {profile.aboutMe && (
                <p className="mt-3 text-[14px] text-[var(--muted)] leading-relaxed">{profile.aboutMe}</p>
              )}

              <div className="mt-3 grid grid-cols-1 xs:grid-cols-2 gap-2 text-[13px] text-[var(--muted)]">
                <span className="flex items-center gap-1.5 min-w-0">
                  <GraduationCap className="w-4 h-4 text-[var(--primary)] dark:text-[var(--accent)] shrink-0" />
                  <span className="truncate">{profile.educationDetails?.highestEducation || 'Education private'}</span>
                </span>
                <span className="flex items-center gap-1.5 min-w-0">
                  <Briefcase className="w-4 h-4 text-[var(--primary)] dark:text-[var(--accent)] shrink-0" />
                  <span className="truncate">{profile.careerDetails?.profession || 'Occupation private'}</span>
                </span>
                <span className="flex items-center gap-1.5 min-w-0">
                  <Church className="w-4 h-4 text-[var(--primary)] dark:text-[var(--accent)] shrink-0" />
                  <span className="truncate">{profile.spiritualDetails?.denominationName || 'Christian'}</span>
                </span>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--border)]">
              {isOwnProfile ? (
                <div className="space-y-3">
                  <p className="text-[12px] text-[var(--muted)] leading-relaxed">
                    A read-only view of the profile details saved on your account. Use Edit Profile to make changes.
                  </p>
                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                    <Link
                      to="/register/wizard"
                      className="btn-primary py-3 px-4 text-[13px] justify-center"
                    >
                      <Pencil className="w-4 h-4" /> Edit Profile
                    </Link>
                    <Link
                      to="/dashboard"
                      className="btn-outline py-3 px-4 text-[13px] justify-center"
                    >
                      Back to Dashboard
                    </Link>
                  </div>
                </div>
              ) : (
              <>
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                {isPendingSent ? (
                  <button
                    type="button"
                    onClick={cancelInterest}
                    disabled={busy}
                    className="btn-outline py-3 px-4 text-[13px] text-rose-600 dark:text-rose-300"
                  >
                    {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <X className="w-4 h-4" />}
                    Cancel Request
                  </button>
                ) : isPendingReceived ? (
                  <>
                    <button
                      type="button"
                      onClick={() => respondInterest('ACCEPTED')}
                      disabled={busy}
                      className="btn-primary py-3 px-4 text-[13px]"
                    >
                      {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                      Accept Interest
                    </button>
                    <button
                      type="button"
                      onClick={() => respondInterest('REJECTED')}
                      disabled={busy}
                      className="btn-outline py-3 px-4 text-[13px] text-rose-600 dark:text-rose-300"
                    >
                      <X className="w-4 h-4" /> Decline
                    </button>
                  </>
                ) : isConnected ? (
                  <span className="tap-target inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[13px] font-semibold px-4">
                    <Check className="w-4 h-4" /> Connected
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={sendInterest}
                    disabled={busy || !canSend}
                    className="btn-primary py-3 px-4 text-[13px] disabled:opacity-60"
                  >
                    {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Heart className="w-4 h-4" />}
                    Send Interest
                  </button>
                )}

                <button
                  type="button"
                  onClick={shortlist}
                  disabled={busy}
                  className="btn-outline py-3 px-4 text-[13px]"
                >
                  <Bookmark className="w-4 h-4" /> {shortlisted ? 'Shortlisted' : 'Shortlist'}
                </button>

                <button
                  type="button"
                  onClick={downloadBiodata}
                  disabled={busy}
                  className="btn-outline py-3 px-4 text-[13px]"
                >
                  <FileDown className="w-4 h-4" /> Biodata
                </button>
              </div>

              {!canSend &&
                !isPendingSent &&
                !isPendingReceived &&
                !isConnected &&
                interest.retryAvailableAt && (
                  <p className="mt-2 text-[12px] text-[var(--muted)]">
                    A new request can be sent after{' '}
                    {new Date(interest.retryAvailableAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                    .
                  </p>
                )}

              <div className="mt-2.5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setReportOpen(true)}
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium text-amber-700 dark:text-amber-300 hover:underline px-1 py-1"
                >
                  <Flag className="w-3.5 h-3.5" /> Report profile
                </button>
                <button
                  type="button"
                  onClick={() => setBlockOpen(true)}
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium text-rose-600 dark:text-rose-300 hover:underline px-1 py-1"
                >
                  <Ban className="w-3.5 h-3.5" /> Block member
                </button>
              </div>
              </>
              )}
            </div>
          </div>
        </div>

        {!isOwnProfile && (
        <div className="card-elegant p-4 sm:p-5">
          <h2 className="font-heading text-[19px] font-bold text-[var(--text)] mb-2">Contact Details</h2>

          {contact ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {contact.phone && (
                  <a
                    href={`tel:${contact.phone}`}
                    className="tap-target inline-flex items-center gap-2 rounded-xl bg-[var(--primary-soft)] dark:bg-white/10 px-3 py-2.5 text-[14px] font-semibold text-[var(--text)]"
                  >
                    <Phone className="w-4 h-4 text-[var(--primary)] dark:text-[var(--accent)]" />
                    <span className="truncate">{contact.phone}</span>
                    <span className="ml-auto text-[11px] font-bold text-[var(--primary)] dark:text-[var(--accent)]">
                      CALL
                    </span>
                  </a>
                )}
                {contact.email && (
                  <a
                    href={`mailto:${contact.email}`}
                    className="tap-target inline-flex items-center gap-2 rounded-xl bg-[var(--primary-soft)] dark:bg-white/10 px-3 py-2.5 text-[14px] font-semibold text-[var(--text)] min-w-0"
                  >
                    <Mail className="w-4 h-4 text-[var(--primary)] dark:text-[var(--accent)] shrink-0" />
                    <span className="truncate">{contact.email}</span>
                  </a>
                )}
              </div>
              <p className="text-[12px] text-[var(--muted)]">
                Contact details are shown because this is an accepted, mutual connection and the member has enabled
                contact sharing.
              </p>
            </div>
          ) : profile.contactAccess?.canView ? (
            <div>
              <p className="text-[13px] text-[var(--muted)]">
                You have a mutual connection. Contact details can be viewed if the member has enabled sharing.
              </p>
              <button
                type="button"
                onClick={viewContact}
                disabled={contactLoading}
                className="btn-primary mt-3 py-2.5 px-4 text-[13px]"
              >
                {contactLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Phone className="w-4 h-4" />}
                View Contact
              </button>
              {contactError && (
                <p className="mt-2 text-[13px] text-rose-600 dark:text-rose-300">{contactError}</p>
              )}
            </div>
          ) : (
            <p className="text-[13px] text-[var(--muted)] flex items-start gap-2 leading-relaxed">
              <Lock className="w-4 h-4 mt-0.5 shrink-0 text-[var(--primary)] dark:text-[var(--accent)]" />
              {profile.contactAccess?.reason === 'NOT_SHARED'
                ? 'This member has chosen not to share contact details with matched members.'
                : 'Contact details remain private until an interest request is accepted by both members.'}
            </p>
          )}
        </div>
        )}

        <div className="grid md:grid-cols-2 gap-4 sm:gap-5 text-[14px]">
          <div className="card-elegant p-4 sm:p-5 space-y-1.5">
            <h2 className="font-heading text-[18px] font-bold text-[var(--text)] border-b border-[var(--border)] pb-2 mb-2">
              Education &amp; Career
            </h2>
            <DetailRow label="Education" value={profile.educationDetails?.highestEducation} />
            <DetailRow label="Degree" value={profile.educationDetails?.degree} />
            <DetailRow label="Profession" value={profile.careerDetails?.profession} />
            <DetailRow label="Employment" value={profile.careerDetails?.employmentType} />
            <DetailRow label="Work Location" value={profile.careerDetails?.workingLocation} />
          </div>

          <div className="card-elegant p-4 sm:p-5 space-y-1.5">
            <h2 className="font-heading text-[18px] font-bold text-[var(--text)] border-b border-[var(--border)] pb-2 mb-2">
              Christian &amp; Church Details
            </h2>
            <DetailRow label="Denomination" value={profile.spiritualDetails?.denominationName} />
            <DetailRow label="Church" value={profile.spiritualDetails?.churchName} />
            <DetailRow
              label="Baptized"
              value={profile.spiritualDetails?.isBaptized ? 'Yes' : 'Not specified'}
            />
            <DetailRow label="Pastor" value={profile.spiritualDetails?.pastorName} />
          </div>

          <div className="card-elegant p-4 sm:p-5 space-y-1.5">
            <h2 className="font-heading text-[18px] font-bold text-[var(--text)] border-b border-[var(--border)] pb-2 mb-2">
              Family Background
            </h2>
            <DetailRow label="Father" value={profile.familyDetails?.fatherName} />
            <DetailRow label="Mother" value={profile.familyDetails?.motherName} />
            <DetailRow label="Siblings" value={profile.familyDetails?.siblingsCount} />
            <DetailRow label="Family Location" value={profile.familyDetails?.familyNativePlace} />
          </div>

          <div className="card-elegant p-4 sm:p-5 space-y-1.5">
            <h2 className="font-heading text-[18px] font-bold text-[var(--text)] border-b border-[var(--border)] pb-2 mb-2">
              Partner Preferences
            </h2>
            <DetailRow
              label="Age Range"
              value={
                profile.partnerPreferences?.minAge || profile.partnerPreferences?.maxAge
                  ? `${profile.partnerPreferences?.minAge || '-'} - ${profile.partnerPreferences?.maxAge || '-'} years`
                  : null
              }
            />
            <DetailRow
              label="Preferred Denominations"
              value={profile.partnerPreferences?.preferredDenominations?.join(', ') || 'Any'}
            />
            <DetailRow
              label="Preferred Location"
              value={profile.partnerPreferences?.preferredDistricts?.join(', ') || 'Any'}
            />
          </div>
        </div>
      </div>

      {reportOpen && (
        <div className="dialog-sheet fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={submitReport} className="mobile-sheet bg-[var(--surface)] p-5 shadow-xl">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-heading text-[20px] font-bold text-[var(--text)]">Report Profile</h2>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="tap-target rounded-full hover:bg-[var(--primary-soft)] dark:hover:bg-white/10"
                aria-label="Close report dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-[13px] text-[var(--muted)] mt-1">
              Reports go only to the Church Administrator. The member is not told who reported them.
            </p>
            <label className="label-text mt-4" htmlFor="report-reason">Reason</label>
            <input
              id="report-reason"
              className="input-field"
              value={reportReason}
              onChange={(event) => setReportReason(event.target.value)}
              placeholder="e.g. Suspicious profile or inappropriate message"
              maxLength={160}
            />
            <label className="label-text mt-3" htmlFor="report-details">Additional details (optional)</label>
            <textarea
              id="report-details"
              className="input-field min-h-[90px]"
              value={reportDetails}
              onChange={(event) => setReportDetails(event.target.value)}
              maxLength={1000}
            />
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setReportOpen(false)} className="btn-outline py-3">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="btn-primary py-3">
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Flag className="w-4 h-4" />}
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}

      {blockOpen && (
        <div className="dialog-sheet fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="mobile-sheet bg-[var(--surface)] p-5 shadow-xl">
            <h2 className="font-heading text-[20px] font-bold text-[var(--text)]">Block this member?</h2>
            <p className="text-[13px] text-[var(--muted)] mt-2">
              They will no longer appear in your search results or interest requests. You can contact the Church
              Administrator if this was a mistake.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setBlockOpen(false)} className="btn-outline py-3">
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmBlock}
                disabled={busy}
                className="tap-target rounded-xl bg-rose-600 text-white text-[14px] font-semibold py-3 disabled:opacity-60"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Block Member'}
              </button>
            </div>
          </div>
        </div>
      )}
    </MemberLayout>
  );
}
