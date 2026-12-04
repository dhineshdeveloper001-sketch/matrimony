import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight, Upload, Trash2 } from 'lucide-react';
import MemberLayout from '../../layouts/MemberLayout';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { optimizeCloudinaryUrl } from '../../utils/image';

const DENOMINATIONS = [
  'CSI', 'CNI', 'Catholic', 'Pentecostal', 'Baptist', 'Methodist',
  'Lutheran', 'Orthodox', 'Marthoma', 'Assemblies of God', 'Church of God',
  'Evangelical', 'Other',
];

const STEPS = [
  { id: 2, title: 'Personal Details' },
  { id: 3, title: 'Christian Details' },
  { id: 4, title: 'Family Details' },
  { id: 5, title: 'Photo & Preferences' },
  { id: 6, title: 'Review & Submit' },
];

export default function ProfileWizardPage() {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(2);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState('');
  const [profileStatus, setProfileStatus] = useState('DRAFT');
  const [profileExists, setProfileExists] = useState(false);

  const [personal, setPersonal] = useState({
    fullName: user?.fullName || '',
    gender: 'FEMALE',
    dateOfBirth: '',
    heightCm: 162,
    maritalStatus: 'NEVER_MARRIED',
    education: '',
    profession: '',
    currentLocation: '',
    aboutMe: 'Looking for a God-fearing Christian life partner.',
  });

  const [christian, setChristian] = useState({
    denominationName: 'CSI',
    churchName: '',
    isBaptized: true,
    pastorName: '',
    spiritualConsent: true,
  });

  const [family, setFamily] = useState({
    fatherName: '',
    motherName: '',
    siblingsCount: 1,
    familyNativePlace: '',
  });

  const [preferences, setPreferences] = useState({
    minAge: 22,
    maxAge: 32,
    preferredLocation: '',
    preferredDenominations: ['CSI'],
  });

  const [photos, setPhotos] = useState([]);
  const [consents, setConsents] = useState({
    confirmAccuracy: false,
    confirmConsent: false,
    confirmPrivacyTerms: false,
    confirmNoGuarantee: false,
  });

  const membershipActive = user?.memberships?.[0]?.status === 'ACTIVE';
  const isEditingProfile =
    profileExists ||
    ['APPROVED', 'PENDING_APPROVAL', 'CORRECTION_REQUESTED', 'REJECTED'].includes(profileStatus);

  useEffect(() => {
    const savedStep1 = localStorage.getItem('cm_wizard_step1');
    if (savedStep1) {
      try {
        const parsed = JSON.parse(savedStep1);
        setPersonal((prev) => ({
          ...prev,
          fullName: parsed.fullName || prev.fullName,
          gender: parsed.gender || prev.gender,
          dateOfBirth: parsed.dateOfBirth || prev.dateOfBirth,
        }));
      } catch {
        // ignore
      }
    }

    let mounted = true;

    api.get('/profiles/me')
      .then((res) => {
        const p = res.data?.data;
        if (!p || !mounted) return;
        setProfileExists(true);
        setProfileStatus(p.profileStatus || 'DRAFT');
        setPersonal((prev) => ({
          ...prev,
          fullName: p.fullName || prev.fullName,
          gender: p.gender || prev.gender,
          dateOfBirth: p.dateOfBirth ? p.dateOfBirth.slice(0, 10) : prev.dateOfBirth,
          heightCm: p.heightCm || 162,
          maritalStatus: p.maritalStatus || 'NEVER_MARRIED',
          education: p.educationDetails?.highestEducation || '',
          profession: p.careerDetails?.profession || '',
          currentLocation: p.currentLocation || '',
          aboutMe: p.aboutMe || prev.aboutMe,
        }));
        if (p.spiritualDetails) {
          setChristian({
            denominationName: p.spiritualDetails.denominationName || 'CSI',
            churchName: p.spiritualDetails.churchName || '',
            isBaptized: Boolean(p.spiritualDetails.isBaptized),
            pastorName: p.spiritualDetails.pastorName || '',
            spiritualConsent: true,
          });
        }
        if (p.familyDetails) {
          setFamily({
            fatherName: p.familyDetails.fatherName || '',
            motherName: p.familyDetails.motherName || '',
            siblingsCount: p.familyDetails.siblingsCount ?? 1,
            familyNativePlace: p.familyDetails.familyNativePlace || '',
          });
        }
        if (p.partnerPreferences) {
          setPreferences({
            minAge: p.partnerPreferences.minAge || 22,
            maxAge: p.partnerPreferences.maxAge || 32,
            preferredLocation: p.partnerPreferences.preferredDistricts?.[0] || '',
            preferredDenominations: p.partnerPreferences.preferredDenominations || ['CSI'],
          });
        }
        setPhotos(p.photos || []);
      })
      .catch((err) => {
        if (!mounted) return;
        const status = err.response?.status;
        if (status === 401 || status === 403) {
          setProfileError(
            'Your session has expired or this account is inactive. Please sign in again to load your saved profile.'
          );
        } else {
          setProfileError('We could not load your saved profile. Please retry.');
        }
      })
      .finally(() => {
        if (mounted) setProfileLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const saveAndNext = async (nextStep) => {
    setError('');
    setSaving(true);
    try {
      const payload = {};
      if (step === 2) {
        const loc = personal.currentLocation.trim() || 'Chennai';
        payload.basic = {
          fullName: personal.fullName || user?.fullName || 'Member',
          gender: personal.gender,
          dateOfBirth: personal.dateOfBirth,
          heightCm: Number(personal.heightCm),
          maritalStatus: personal.maritalStatus,
          motherTongue: 'Tamil',
          nativePlace: loc,
          currentLocation: loc,
          district: loc,
          state: 'Tamil Nadu',
          country: 'India',
          nationality: 'Indian',
          aboutMe: personal.aboutMe || 'Looking for a God-fearing Christian life partner.',
        };
        payload.educationCareer = {
          highestEducation: personal.education,
          degree: personal.education,
          collegeUniversity: 'University',
          profession: personal.profession,
          workingLocation: loc,
          annualIncomeRange: '5 - 10 Lakhs',
          employmentType: 'PRIVATE',
        };
      }
      if (step === 3) {
        payload.spiritual = {
          denominationName: christian.denominationName,
          churchName: christian.churchName,
          churchLocation: personal.currentLocation || 'India',
          pastorName: christian.pastorName || null,
          isBaptized: christian.isBaptized,
          churchAttendance: 'REGULAR',
          ministryInvolvement: [],
          willingForPrayer: true,
          spiritualConsent: christian.spiritualConsent,
        };
      }
      if (step === 4) {
        payload.family = {
          fatherName: family.fatherName,
          motherName: family.motherName,
          familyType: 'NUCLEAR',
          siblingsCount: Number(family.siblingsCount),
          brothersCount: 0,
          sistersCount: Number(family.siblingsCount),
          marriedSiblings: 0,
          familyNativePlace: family.familyNativePlace,
          familyDenomination: christian.denominationName,
          familyChurch: christian.churchName || 'Local Church',
        };
      }
      if (step === 5) {
        payload.preferences = {
          minAge: Number(preferences.minAge),
          maxAge: Number(preferences.maxAge),
          minHeightCm: 145,
          maxHeightCm: 195,
          preferredDenominations: preferences.preferredDenominations,
          preferredDistricts: preferences.preferredLocation ? [preferences.preferredLocation] : [],
          preferredStates: [],
          preferredCountries: ['India'],
        };
      }

      if (Object.keys(payload).length > 0) {
        await api.put('/profiles/me', payload);
        setProfileExists(true);
        await refreshUser();
      }
      setStep(nextStep);
    } catch (err) {
      setError(
        err.response?.data?.errors?.[0]?.message ||
          err.response?.data?.message ||
          'Please complete all required fields.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleUploadPhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    const fd = new FormData();
    fd.append('file', file);
    fd.append('photoType', 'PROFILE');
    try {
      const res = await api.post('/profiles/upload-photo', fd);
      setPhotos((prev) => [res.data.data, ...prev]);
    } catch (err) {
      setError(err.response?.data?.message || 'Photo upload failed.');
    }
  };

  const handleDeletePhoto = async (id) => {
    await api.delete(`/profiles/photo/${id}`);
    setPhotos((prev) => prev.filter((p) => p.id !== id));
  };

  const handleFinalSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const res = await api.post('/profiles/submit', consents);
      await refreshUser();
      const nextStatus = res.data?.data?.profileStatus;
      if (membershipActive || nextStatus === 'PENDING_APPROVAL') {
        navigate('/dashboard');
      } else {
        navigate('/membership');
      }
    } catch (err) {
      setError(
        err.response?.data?.errors?.[0]?.message ||
          err.response?.data?.message ||
          'Submission failed.'
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleDenom = (d) => {
    const list = preferences.preferredDenominations || [];
    setPreferences({
      ...preferences,
      preferredDenominations: list.includes(d) ? list.filter((i) => i !== d) : [...list, d],
    });
  };

  if (profileLoading) {
    return (
      <MemberLayout>
        <div className="max-w-2xl mx-auto card-elegant p-6 sm:p-8 space-y-4">
          <div className="h-5 w-40 rounded skeleton-shimmer" />
          <div className="h-10 w-2/3 rounded skeleton-shimmer" />
          <div className="h-64 w-full rounded-xl skeleton-shimmer" />
        </div>
      </MemberLayout>
    );
  }

  if (profileError) {
    return (
      <MemberLayout>
        <div className="max-w-2xl mx-auto card-elegant p-6 sm:p-8 text-center">
          <h1 className="font-heading text-[24px] font-bold text-[var(--text)]">
            We couldn&apos;t load your profile
          </h1>
          <p className="mt-2 text-[14px] text-[var(--muted)]">{profileError}</p>
          <div className="mt-5 flex flex-col sm:flex-row justify-center gap-2.5">
            <button type="button" onClick={() => navigate('/login')} className="btn-primary py-3 px-4 text-[14px]">
              Sign In Again
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-outline py-3 px-4 text-[14px]"
            >
              Try Again
            </button>
          </div>
        </div>
      </MemberLayout>
    );
  }

  return (
    <MemberLayout>
      <div className="max-w-2xl mx-auto">
        <div className="mb-6">
          <p className="text-[13px] font-semibold uppercase tracking-wider text-violetPrimary dark:text-goldAccent">
            Step {Math.min(5, step)} of 5
          </p>
          <h1 className="font-heading text-[28px] sm:text-[32px] font-bold text-violetDeep dark:text-white mt-1">
            {profileStatus === 'CORRECTION_REQUESTED'
              ? 'Update Your Profile'
              : isEditingProfile
                ? 'Edit Your Profile'
                : 'Complete Your Profile'}
          </h1>
        </div>

        {profileStatus === 'APPROVED' && (
          <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 text-emerald-800 text-[13px] dark:bg-emerald-950/40 dark:text-emerald-200">
            Your profile is approved and active. Your saved details are loaded below; update them only if something
            needs to change.
          </div>
        )}

        {profileStatus === 'PENDING_APPROVAL' && (
          <div className="mb-5 p-3.5 rounded-xl bg-amber-50 text-amber-800 text-[13px] dark:bg-amber-950/40 dark:text-amber-200">
            Your profile is with the Pastor for review. You can still update your saved details; resubmitting keeps it
            in the approval queue.
          </div>
        )}

        {profileStatus === 'CORRECTION_REQUESTED' && (
          <div className="mb-5 p-3.5 rounded-xl bg-rose-50 text-rose-800 text-[13px] dark:bg-rose-950/40 dark:text-rose-200">
            The Pastor has requested changes. Update the details below and resubmit your profile for approval.
          </div>
        )}

        {/* 5-step progress indicator */}
        <div className="grid grid-cols-5 gap-2 mb-6">
          {[1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className={`h-2 rounded-full transition-colors ${
                n <= Math.min(5, step) ? 'bg-violetPrimary' : 'bg-lavenderSoft dark:bg-white/10'
              }`}
            />
          ))}
        </div>

        <div className="flex flex-wrap gap-2 mb-6">
          {STEPS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(s.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[14px] font-medium border transition ${
                step === s.id
                  ? 'bg-violetPrimary text-[var(--on-primary)] border-violetPrimary'
                  : step > s.id
                  ? 'bg-lavenderSoft dark:bg-white/10 text-violetDeep dark:text-goldAccent border-transparent'
                  : 'bg-white dark:bg-darkCard text-textLightSecondary dark:text-textDarkSecondary border-lavenderSoft dark:border-white/10'
              }`}
            >
              {step > s.id && <Check className="w-4 h-4" />}
              {s.title}
            </button>
          ))}
        </div>

        {error && (
          <div className="mb-4 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-[14px]">
            {error}
          </div>
        )}

        <div className="card-elegant p-6 sm:p-8">
          <div key={step} className="animate-step-in">
              {step === 2 && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-heading text-[22px] font-bold text-violetDeep dark:text-white">
                      Step 2: Personal Details
                    </h2>
                    {user?.email && (
                      <span className="text-[13px] px-3 py-1 rounded-full bg-lavenderSoft dark:bg-white/10 text-violetDeep dark:text-goldAccent font-medium">
                        {user.email}
                      </span>
                    )}
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <label className="label-text">Full Name</label>
                      <input className="input-field" value={personal.fullName} onChange={(e) => setPersonal({ ...personal, fullName: e.target.value })} />
                    </div>
                    <div>
                      <label className="label-text">Gender</label>
                      <select className="input-field" value={personal.gender} onChange={(e) => setPersonal({ ...personal, gender: e.target.value })}>
                        <option value="FEMALE">Bride (Female)</option>
                        <option value="MALE">Groom (Male)</option>
                      </select>
                    </div>
                    <div>
                      <label className="label-text">Date of Birth</label>
                      <input type="date" className="input-field" value={personal.dateOfBirth} onChange={(e) => setPersonal({ ...personal, dateOfBirth: e.target.value })} />
                    </div>
                    <div>
                      <label className="label-text">Height (cm)</label>
                      <input type="number" className="input-field" value={personal.heightCm} onChange={(e) => setPersonal({ ...personal, heightCm: e.target.value })} />
                    </div>
                    <div>
                      <label className="label-text">Marital Status</label>
                      <select className="input-field" value={personal.maritalStatus} onChange={(e) => setPersonal({ ...personal, maritalStatus: e.target.value })}>
                        <option value="NEVER_MARRIED">Never Married</option>
                        <option value="DIVORCED">Divorced</option>
                        <option value="WIDOWED">Widowed</option>
                        <option value="OTHER">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="label-text">Education</label>
                      <input className="input-field" placeholder="e.g. B.E., M.Sc., MBA" value={personal.education} onChange={(e) => setPersonal({ ...personal, education: e.target.value })} />
                    </div>
                    <div>
                      <label className="label-text">Profession</label>
                      <input className="input-field" placeholder="e.g. Software Engineer, Teacher" value={personal.profession} onChange={(e) => setPersonal({ ...personal, profession: e.target.value })} />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="label-text">Current Location (City / District)</label>
                      <input className="input-field" placeholder="e.g. Chennai" value={personal.currentLocation} onChange={(e) => setPersonal({ ...personal, currentLocation: e.target.value })} />
                    </div>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-4">
                  <h2 className="font-heading text-[22px] font-bold text-violetDeep dark:text-white">
                    Step 3: Christian Details
                  </h2>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="label-text">Denomination</label>
                      <select className="input-field" value={christian.denominationName} onChange={(e) => setChristian({ ...christian, denominationName: e.target.value })}>
                        {DENOMINATIONS.map((d) => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="label-text">Church Name</label>
                      <input className="input-field" placeholder="Enter your church name" value={christian.churchName} onChange={(e) => setChristian({ ...christian, churchName: e.target.value })} />
                    </div>
                    <div>
                      <label className="label-text">Baptism Status</label>
                      <select className="input-field" value={christian.isBaptized ? 'yes' : 'no'} onChange={(e) => setChristian({ ...christian, isBaptized: e.target.value === 'yes' })}>
                        <option value="yes">Baptized</option>
                        <option value="no">Not Baptized / Prefer not to say</option>
                      </select>
                    </div>
                    <div>
                      <label className="label-text">Pastor Name (optional)</label>
                      <input className="input-field" placeholder="Rev. / Pastor name" value={christian.pastorName} onChange={(e) => setChristian({ ...christian, pastorName: e.target.value })} />
                    </div>
                  </div>
                  <label className="flex items-start gap-2.5 text-[14px] text-textLightPrimary dark:text-textDarkSecondary pt-1">
                    <input type="checkbox" checked={christian.spiritualConsent} onChange={(e) => setChristian({ ...christian, spiritualConsent: e.target.checked })} className="mt-1 w-4 h-4 accent-violetPrimary" />
                    <span>I consent to use these voluntary Christian details for matching and Pastor verification.</span>
                  </label>
                </div>
              )}

              {step === 4 && (
                <div className="space-y-4">
                  <h2 className="font-heading text-[22px] font-bold text-violetDeep dark:text-white">
                    Step 4: Family Details
                  </h2>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="label-text">Father Name</label>
                      <input className="input-field" placeholder="Enter father's name" value={family.fatherName} onChange={(e) => setFamily({ ...family, fatherName: e.target.value })} />
                    </div>
                    <div>
                      <label className="label-text">Mother Name</label>
                      <input className="input-field" placeholder="Enter mother's name" value={family.motherName} onChange={(e) => setFamily({ ...family, motherName: e.target.value })} />
                    </div>
                    <div>
                      <label className="label-text">Number of Siblings</label>
                      <input type="number" min="0" className="input-field" value={family.siblingsCount} onChange={(e) => setFamily({ ...family, siblingsCount: e.target.value })} />
                    </div>
                    <div>
                      <label className="label-text">Family Location</label>
                      <input className="input-field" placeholder="Native / family city" value={family.familyNativePlace} onChange={(e) => setFamily({ ...family, familyNativePlace: e.target.value })} />
                    </div>
                  </div>
                </div>
              )}

              {step === 5 && (
                <div className="space-y-5">
                  <h2 className="font-heading text-[22px] font-bold text-violetDeep dark:text-white">
                    Step 5: Photo &amp; Preferences
                  </h2>

                  <div>
                    <label className="label-text">Profile Photo</label>
                    <label className="block p-5 rounded-xl border-2 border-dashed border-violetPrimary/30 dark:border-white/20 bg-lavenderSoft/40 dark:bg-white/5 text-center cursor-pointer hover:bg-lavenderSoft/70 transition">
                      <Upload className="w-6 h-6 mx-auto text-violetPrimary dark:text-goldAccent mb-1.5" />
                      <span className="text-[15px] font-semibold block">Click to Upload Profile Photo</span>
                      <span className="text-[13px] text-textLightSecondary dark:text-textDarkSecondary">JPG, PNG or WEBP (Max 5 MB)</span>
                      <input type="file" accept="image/*" className="hidden" onChange={handleUploadPhoto} />
                    </label>

                    {photos.length > 0 && (
                      <div className="grid grid-cols-3 gap-3 mt-3">
                        {photos.map((ph) => (
                          <div key={ph.id} className="relative rounded-xl overflow-hidden h-28 border border-lavenderSoft dark:border-white/15">
                            <img
                              src={optimizeCloudinaryUrl(ph.url, 240)}
                              alt="Profile"
                              width={160}
                              height={112}
                              className="w-full h-full object-cover"
                              loading="lazy"
                              decoding="async"
                            />
                            <button type="button" onClick={() => handleDeletePhoto(ph.id)} className="absolute top-1.5 right-1.5 p-1 rounded-full bg-rose-600 text-white">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid sm:grid-cols-3 gap-4">
                    <div>
                      <label className="label-text">Preferred Min Age</label>
                      <input type="number" className="input-field" value={preferences.minAge} onChange={(e) => setPreferences({ ...preferences, minAge: e.target.value })} />
                    </div>
                    <div>
                      <label className="label-text">Preferred Max Age</label>
                      <input type="number" className="input-field" value={preferences.maxAge} onChange={(e) => setPreferences({ ...preferences, maxAge: e.target.value })} />
                    </div>
                    <div>
                      <label className="label-text">Preferred Location</label>
                      <input className="input-field" placeholder="e.g. Chennai" value={preferences.preferredLocation} onChange={(e) => setPreferences({ ...preferences, preferredLocation: e.target.value })} />
                    </div>
                  </div>

                  <div>
                    <label className="label-text">Preferred Denomination</label>
                    <div className="flex flex-wrap gap-2">
                      {DENOMINATIONS.map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => toggleDenom(d)}
                          className={`px-3.5 py-1.5 rounded-full text-[14px] font-medium border transition ${
                            preferences.preferredDenominations?.includes(d)
                              ? 'bg-violetPrimary text-[var(--on-primary)] border-violetPrimary'
                              : 'bg-white dark:bg-darkBg text-textLightPrimary dark:text-textDarkSecondary border-lavenderSoft dark:border-white/15'
                          }`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {step === 6 && (
                <form onSubmit={handleFinalSubmit} className="space-y-5">
                  <h2 className="font-heading text-[22px] font-bold text-violetDeep dark:text-white">
                    Review &amp; Submit
                  </h2>

                  <div className="grid sm:grid-cols-2 gap-4 text-[14px] p-4 rounded-xl bg-lavenderSoft/50 dark:bg-white/5">
                    <div>
                      <p className="font-semibold text-violetDeep dark:text-white">Personal</p>
                      <p className="text-textLightSecondary dark:text-textDarkSecondary">
                        {personal.heightCm} cm &bull; {personal.education} &bull; {personal.profession} &bull; {personal.currentLocation}
                      </p>
                      <button type="button" onClick={() => setStep(2)} className="text-violetPrimary dark:text-goldAccent underline mt-1">Edit</button>
                    </div>
                    <div>
                      <p className="font-semibold text-violetDeep dark:text-white">Christian Details</p>
                      <p className="text-textLightSecondary dark:text-textDarkSecondary">
                        {christian.denominationName} &bull; {christian.churchName}
                      </p>
                      <button type="button" onClick={() => setStep(3)} className="text-violetPrimary dark:text-goldAccent underline mt-1">Edit</button>
                    </div>
                    <div>
                      <p className="font-semibold text-violetDeep dark:text-white">Family</p>
                      <p className="text-textLightSecondary dark:text-textDarkSecondary">
                        Father: {family.fatherName} | Mother: {family.motherName} ({family.familyNativePlace})
                      </p>
                      <button type="button" onClick={() => setStep(4)} className="text-violetPrimary dark:text-goldAccent underline mt-1">Edit</button>
                    </div>
                    <div>
                      <p className="font-semibold text-violetDeep dark:text-white">Preferences</p>
                      <p className="text-textLightSecondary dark:text-textDarkSecondary">
                        Age {preferences.minAge}-{preferences.maxAge} &bull; {preferences.preferredDenominations?.join(', ')}
                      </p>
                      <button type="button" onClick={() => setStep(5)} className="text-violetPrimary dark:text-goldAccent underline mt-1">Edit</button>
                    </div>
                  </div>

                  <div className="space-y-2.5 text-[14px]">
                    {[
                      { key: 'confirmAccuracy', label: 'I confirm that the information provided is accurate.' },
                      { key: 'confirmConsent', label: 'I consent to submit these details and photographs.' },
                      { key: 'confirmPrivacyTerms', label: 'I agree to the Privacy Policy and Terms & Conditions.' },
                      { key: 'confirmNoGuarantee', label: 'I understand that the platform does not guarantee marriage.' },
                    ].map((c) => (
                      <label key={c.key} className="flex items-start gap-2.5 text-textLightPrimary dark:text-textDarkSecondary">
                        <input
                          type="checkbox"
                          required
                          checked={consents[c.key]}
                          onChange={(e) => setConsents({ ...consents, [c.key]: e.target.checked })}
                          className="mt-1 w-4 h-4 accent-violetPrimary"
                        />
                        <span>{c.label}</span>
                      </label>
                    ))}
                  </div>

                  <button type="submit" disabled={saving} className="btn-gold w-full py-3.5">
                    {saving
                      ? 'Submitting...'
                      : membershipActive
                        ? isEditingProfile
                          ? 'Save & Resubmit for Approval'
                          : 'Submit Profile for Approval'
                        : 'Submit Profile & Continue to Membership'}
                  </button>
                </form>
              )}
          </div>

          {step < 6 && (
            <div className="mt-8 pt-5 border-t border-lavenderSoft dark:border-white/10 flex items-center justify-between">
              <button
                type="button"
                disabled={step === 2}
                onClick={() => setStep(step - 1)}
                className="btn-outline"
              >
                <ChevronLeft className="w-4 h-4" /> Previous
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => saveAndNext(step + 1)}
                className="btn-primary"
              >
                {saving ? 'Saving...' : 'Next'} <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </MemberLayout>
  );
}
