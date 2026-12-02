import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CreditCard, Heart, CheckCircle2, ArrowRight } from 'lucide-react';
import MemberLayout from '../../layouts/MemberLayout';
import ProfileCard from '../../components/ProfileCard';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

export default function MemberDashboardPage() {
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [membership, setMembership] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [newInterests, setNewInterests] = useState([]);

  useEffect(() => {
    Promise.all([
      api.get('/profiles/me').catch(() => ({ data: { data: null } })),
      api.get('/membership').catch(() => ({ data: { data: null } })),
      api.get('/search/recommendations').catch(() => ({ data: { data: [] } })),
      api.get('/interests/received').catch(() => ({ data: { data: [] } })),
    ]).then(([pRes, mRes, rRes, iRes]) => {
      setProfile(pRes.data?.data || null);
      setMembership(mRes.data?.data?.currentMembership || null);
      setRecommendations(rRes.data?.data || []);
      setNewInterests((iRes.data?.data || []).filter((i) => i.status === 'PENDING'));
    });
  }, []);

  return (
    <MemberLayout>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-8"
      >
        {/* Welcome Message */}
        <div>
          <h1 className="font-heading text-[28px] sm:text-[34px] font-bold text-violetDeep dark:text-white">
            Welcome, {user?.fullName}
          </h1>
          <p className="text-[15px] text-textLightSecondary dark:text-textDarkSecondary mt-1">
            Here is a simple overview of your profile, membership, and matches.
          </p>
        </div>

        {/* 3 Essential Summary Cards */}
        <div className="grid sm:grid-cols-3 gap-5">
          <div className="card-elegant p-6">
            <p className="text-[14px] text-textLightSecondary dark:text-textDarkSecondary flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-violetPrimary dark:text-goldAccent" /> Membership Status
            </p>
            <p className="font-heading text-xl font-bold text-violetDeep dark:text-white mt-2">
              {membership?.status?.replace('_', ' ') || 'PENDING PAYMENT'}
            </p>
            <Link to="/membership" className="inline-flex items-center gap-1 text-[14px] font-semibold text-violetPrimary dark:text-goldAccent mt-3 hover:underline">
              {membership?.status === 'ACTIVE' ? 'View Plan' : 'Subscribe Now'} <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="card-elegant p-6">
            <p className="text-[14px] text-textLightSecondary dark:text-textDarkSecondary flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-violetPrimary dark:text-goldAccent" /> Profile Completion
            </p>
            <p className="font-heading text-2xl font-bold text-violetDeep dark:text-white mt-2">
              {profile?.completionPercentage || 0}%
            </p>
            <div className="w-full h-2.5 bg-lavenderSoft dark:bg-white/10 rounded-full mt-3 overflow-hidden">
              <div
                className="h-full bg-violetPrimary rounded-full transition-all"
                style={{ width: `${profile?.completionPercentage || 0}%` }}
              />
            </div>
          </div>

          <div className="card-elegant p-6">
            <p className="text-[14px] text-textLightSecondary dark:text-textDarkSecondary flex items-center gap-2">
              <Heart className="w-4 h-4 text-violetPrimary dark:text-goldAccent" /> New Interests
            </p>
            <p className="font-heading text-2xl font-bold text-violetDeep dark:text-white mt-2">
              {newInterests.length}
            </p>
            <Link to="/interests/received" className="inline-flex items-center gap-1 text-[14px] font-semibold text-violetPrimary dark:text-goldAccent mt-3 hover:underline">
              View Interests <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Recommended Matches */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-heading text-[22px] sm:text-[24px] font-bold text-violetDeep dark:text-white">
              Recommended Matches
            </h2>
            <Link to="/search" className="text-[14px] font-semibold text-violetPrimary dark:text-goldAccent hover:underline">
              Find All Matches &rarr;
            </Link>
          </div>
          {recommendations.length > 0 ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {recommendations.slice(0, 6).map((item) => (
                <ProfileCard
                  key={item.id}
                  profile={item}
                  compatibilityScore={item.compatibilityScore}
                />
              ))}
            </div>
          ) : (
            <div className="card-elegant p-8 text-center">
              <p className="text-[15px] text-textLightSecondary dark:text-textDarkSecondary">
                Complete your profile to see recommended Christian matches.
              </p>
              <Link to="/register/wizard" className="btn-primary mt-4">
                Complete My Profile
              </Link>
            </div>
          )}
        </div>
      </motion.div>
    </MemberLayout>
  );
}
