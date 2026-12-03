import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Heart, MapPin, Briefcase, GraduationCap, Church, ShieldCheck } from 'lucide-react';

function optimizeImageUrl(url) {
  if (!url || !url.includes('res.cloudinary.com') || url.includes('f_auto')) {
    return url;
  }
  return url.replace('/upload/', '/upload/f_auto,q_auto,w_600/');
}

export default function ProfileCard({
  profile,
  onSendInterest,
  showActions = true,
  compatibilityScore = null,
}) {
  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ duration: 0.2 }}
      className="card-elegant overflow-hidden flex flex-col hover:border-violetPrimary/40 dark:hover:border-goldAccent/40"
    >
      <div className="relative h-60 bg-lavenderSoft/60 dark:bg-[#1C1427] overflow-hidden">
        {profile.photoUrl ? (
          <img
            src={optimizeImageUrl(profile.photoUrl)}
            alt={profile.displayName}
            width={400}
            height={240}
            className="w-full h-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-textLightSecondary dark:text-textDarkSecondary">
            <div className="w-16 h-16 rounded-full bg-violetPrimary/15 dark:bg-white/10 flex items-center justify-center text-violetPrimary dark:text-goldAccent font-heading text-2xl font-bold">
              {profile.displayName?.charAt(0) || 'C'}
            </div>
            <span className="text-sm mt-2">Photo Protected</span>
          </div>
        )}

        {profile.isPastorVerified && (
          <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-violetDeep/90 text-white text-xs font-medium backdrop-blur-sm">
            <ShieldCheck className="w-3.5 h-3.5 text-goldAccent" />
            Pastor Verified
          </span>
        )}

        {compatibilityScore !== null && (
          <span className="absolute top-3 right-3 px-3 py-1 rounded-full bg-goldAccent text-violetDeep text-xs font-bold shadow-sm">
            {compatibilityScore}% Match
          </span>
        )}
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div>
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-heading text-xl font-semibold text-textLightPrimary dark:text-white leading-snug">
              {profile.displayName}
            </h3>
            <span className="text-sm font-semibold text-violetPrimary dark:text-goldAccent whitespace-nowrap">
              {profile.age} yrs &bull; {profile.heightCm} cm
            </span>
          </div>

          <div className="mt-3 space-y-2 text-[15px] text-textLightSecondary dark:text-textDarkSecondary">
            <p className="flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-violetPrimary dark:text-goldAccent shrink-0" />
              <span className="truncate">{profile.education}</span>
            </p>
            <p className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-violetPrimary dark:text-goldAccent shrink-0" />
              <span className="truncate">{profile.profession}</span>
            </p>
            <p className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-violetPrimary dark:text-goldAccent shrink-0" />
              <span className="truncate">
                {profile.district}, {profile.state}
              </span>
            </p>
            <p className="flex items-center gap-2">
              <Church className="w-4 h-4 text-violetPrimary dark:text-goldAccent shrink-0" />
              <span className="truncate">{profile.denomination}</span>
            </p>
          </div>
        </div>

        {showActions && (
          <div className="pt-3 border-t border-lavenderSoft dark:border-white/10 flex items-center gap-2.5">
            <Link
              to={`/profiles/${profile.id}`}
              className="flex-1 text-center py-2.5 px-4 rounded-xl bg-violetPrimary text-[var(--on-primary)] text-[14px] font-semibold hover:bg-violetDeep hover:text-white transition"
            >
              View Profile
            </Link>
            {onSendInterest && (
              <button
                type="button"
                onClick={() => onSendInterest(profile.id)}
                className="inline-flex items-center gap-1.5 py-2.5 px-4 rounded-xl border border-violetPrimary/30 dark:border-white/20 text-violetDeep dark:text-white text-[14px] font-medium hover:bg-lavenderSoft dark:hover:bg-white/10 transition"
              >
                <Heart className="w-4 h-4 text-violetPrimary dark:text-goldAccent" />
                Send Interest
              </button>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
