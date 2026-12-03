import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Heart, Bookmark, Flag, Ban, Lock, Phone, Mail, FileDown } from 'lucide-react';
import MemberLayout from '../../layouts/MemberLayout';
import VerificationBadges from '../../components/VerificationBadges';
import api from '../../services/api';
import { optimizeCloudinaryUrl } from '../../utils/image';

export default function ProfileDetailPage() {
  const { id } = useParams();
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  useEffect(() => {
    api
      .get(`/profiles/${id}`)
      .then((res) => setProfile(res.data.data))
      .catch((err) => setError(err.response?.data?.message || 'Unable to load profile.'));
  }, [id]);

  const sendInterest = async () => {
    try {
      await api.post('/interests', { receiverProfileId: profile.id });
      setActionMsg('Interest sent!');
    } catch (err) {
      setActionMsg(err.response?.data?.message || 'Could not send interest.');
    }
  };

  const shortlist = async () => {
    try {
      const res = await api.post('/interests/shortlist', { targetProfileId: profile.id });
      setActionMsg(res.data.message);
    } catch (err) {
      setActionMsg(err.response?.data?.message || 'Shortlist failed.');
    }
  };

  const report = async () => {
    const reason = window.prompt('Please describe why you are reporting this profile:');
    if (!reason) return;
    await api.post('/interests/report', { reportedProfileId: profile.id, reason });
    setActionMsg('Profile reported to the Church Administrator.');
  };

  const block = async () => {
    if (!window.confirm('Are you sure you want to block this user?')) return;
    await api.post('/interests/block', { targetProfileId: profile.id });
    setActionMsg('User blocked.');
  };

  const downloadBiodata = async () => {
    const res = await api.get(`/biodata/${profile.id}`, { responseType: 'blob' });
    const url = URL.createObjectURL(new Blob([res.data]));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${profile.matrimonyId}-Biodata.pdf`;
    a.click();
  };

  if (error) {
    return (
      <MemberLayout>
        <div className="card-elegant p-8 text-center text-rose-600 dark:text-rose-300 text-[15px]">{error}</div>
      </MemberLayout>
    );
  }

  if (!profile) {
    return (
      <MemberLayout>
        <div className="card-elegant p-8 animate-pulse h-96" />
      </MemberLayout>
    );
  }

  return (
    <MemberLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        {actionMsg && (
          <div className="p-3.5 rounded-xl bg-lavenderSoft dark:bg-white/10 text-violetDeep dark:text-white text-[14px] font-medium">
            {actionMsg}
          </div>
        )}

        {/* Header & Photos */}
        <div className="card-elegant p-6 grid md:grid-cols-3 gap-6">
          <div className="h-72 rounded-2xl overflow-hidden bg-lavenderSoft/50 dark:bg-darkBg">
            {profile.photos?.[0] ? (
              <img
                src={optimizeCloudinaryUrl(profile.photos[0].url, 900)}
                alt={profile.displayName}
                width={800}
                height={600}
                className="w-full h-full object-cover"
                decoding="async"
                fetchPriority="high"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-textLightSecondary dark:text-textDarkSecondary text-[15px]">
                Photo Protected
              </div>
            )}
          </div>

          <div className="md:col-span-2 flex flex-col justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="px-3 py-1 rounded-full bg-violetDeep text-white text-xs font-semibold">
                  {profile.matrimonyId}
                </span>
                <span className="text-[14px] text-textLightSecondary dark:text-textDarkSecondary">
                  {profile.age} yrs &bull; {profile.heightCm} cm &bull; {profile.maritalStatus.replace('_', ' ')}
                </span>
              </div>
              <h1 className="font-heading text-[28px] sm:text-[32px] font-bold text-violetDeep dark:text-white mt-3">
                {profile.displayName}
              </h1>
              <p className="text-[15px] text-textLightSecondary dark:text-textDarkSecondary mt-1">
                {profile.currentLocation}, {profile.district}, {profile.state}
              </p>
              <div className="mt-3">
                <VerificationBadges badges={profile.badges} />
              </div>
              <p className="mt-4 text-[15px] text-textLightPrimary dark:text-textDarkSecondary leading-relaxed">
                {profile.aboutMe}
              </p>
            </div>

            <div className="pt-4 border-t border-lavenderSoft dark:border-white/10 flex flex-wrap gap-2.5">
              <button onClick={sendInterest} className="btn-primary py-2.5 px-4 text-[14px]">
                <Heart className="w-4 h-4" /> Send Interest
              </button>
              <button onClick={shortlist} className="btn-outline py-2.5 px-4 text-[14px]">
                <Bookmark className="w-4 h-4" /> Shortlist
              </button>
              <button onClick={downloadBiodata} className="btn-outline py-2.5 px-4 text-[14px]">
                <FileDown className="w-4 h-4" /> Biodata PDF
              </button>
              <button onClick={report} className="btn-outline py-2.5 px-4 text-[14px] text-amber-700 dark:text-amber-300">
                <Flag className="w-4 h-4" /> Report
              </button>
              <button onClick={block} className="btn-outline py-2.5 px-4 text-[14px] text-rose-600 dark:text-rose-300">
                <Ban className="w-4 h-4" /> Block
              </button>
            </div>
          </div>
        </div>

        {/* Contact Privacy */}
        <div className="card-elegant p-5">
          <h2 className="font-heading text-[20px] font-bold text-violetDeep dark:text-white mb-2">
            Contact Details
          </h2>
          {profile.contactDetails ? (
            <div className="flex flex-wrap gap-6 text-[15px]">
              <span className="flex items-center gap-2"><Phone className="w-4 h-4 text-violetPrimary dark:text-goldAccent" /> {profile.contactDetails.phone}</span>
              <span className="flex items-center gap-2"><Mail className="w-4 h-4 text-violetPrimary dark:text-goldAccent" /> {profile.contactDetails.email}</span>
            </div>
          ) : (
            <p className="text-[14px] text-textLightSecondary dark:text-textDarkSecondary flex items-center gap-2">
              <Lock className="w-4 h-4 text-violetPrimary dark:text-goldAccent" /> Contact details remain private until mutual interest is accepted.
            </p>
          )}
        </div>

        {/* Full Details */}
        <div className="grid md:grid-cols-2 gap-6 text-[15px]">
          <div className="card-elegant p-6 space-y-2">
            <h2 className="font-heading text-[20px] font-bold text-violetDeep dark:text-white border-b border-lavenderSoft dark:border-white/10 pb-2">
              Education &amp; Career
            </h2>
            <p><strong>Education:</strong> {profile.educationDetails?.highestEducation}</p>
            <p><strong>Profession:</strong> {profile.careerDetails?.profession}</p>
            <p><strong>Work Location:</strong> {profile.careerDetails?.workingLocation}</p>
          </div>

          <div className="card-elegant p-6 space-y-2">
            <h2 className="font-heading text-[20px] font-bold text-violetDeep dark:text-white border-b border-lavenderSoft dark:border-white/10 pb-2">
              Christian &amp; Church Details
            </h2>
            <p><strong>Denomination:</strong> {profile.spiritualDetails?.denominationName}</p>
            <p><strong>Church:</strong> {profile.spiritualDetails?.churchName}</p>
            <p><strong>Baptized:</strong> {profile.spiritualDetails?.isBaptized ? 'Yes' : 'Not Specified'}</p>
            {profile.spiritualDetails?.pastorName && <p><strong>Pastor:</strong> {profile.spiritualDetails.pastorName}</p>}
          </div>

          <div className="card-elegant p-6 space-y-2">
            <h2 className="font-heading text-[20px] font-bold text-violetDeep dark:text-white border-b border-lavenderSoft dark:border-white/10 pb-2">
              Family Background
            </h2>
            <p><strong>Father:</strong> {profile.familyDetails?.fatherName}</p>
            <p><strong>Mother:</strong> {profile.familyDetails?.motherName}</p>
            <p><strong>Siblings:</strong> {profile.familyDetails?.siblingsCount}</p>
            <p><strong>Family Location:</strong> {profile.familyDetails?.familyNativePlace}</p>
          </div>

          <div className="card-elegant p-6 space-y-2">
            <h2 className="font-heading text-[20px] font-bold text-violetDeep dark:text-white border-b border-lavenderSoft dark:border-white/10 pb-2">
              Partner Preferences
            </h2>
            <p><strong>Age Range:</strong> {profile.partnerPreferences?.minAge} - {profile.partnerPreferences?.maxAge} years</p>
            <p><strong>Preferred Denominations:</strong> {profile.partnerPreferences?.preferredDenominations?.join(', ') || 'Any'}</p>
            <p><strong>Preferred Location:</strong> {profile.partnerPreferences?.preferredDistricts?.join(', ') || 'Any'}</p>
          </div>
        </div>
      </div>
    </MemberLayout>
  );
}
