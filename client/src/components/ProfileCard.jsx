import { memo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Briefcase,
  Check,
  Church,
  GraduationCap,
  Heart,
  Loader2,
  MapPin,
  ShieldCheck,
  X,
} from 'lucide-react';
import { optimizeCloudinaryUrl } from '../utils/image';

function ProfileCard({
  profile,
  onSendInterest,
  onCancelInterest,
  sendingInterest = false,
  showActions = true,
  compatibilityScore = null,
}) {
  const interest = profile.interest || {};
  const isPending = interest.status === 'PENDING';
  const isConnected = interest.status === 'ACCEPTED';
  const canCancel = Boolean(isPending && interest.canCancel && onCancelInterest);
  const canSend =
    Boolean(onSendInterest) &&
    !isPending &&
    !isConnected &&
    interest.canSendInterest !== false;

  return (
    <motion.article
      whileHover={{ y: -2 }}
      transition={{ duration: 0.18 }}
      className="card-elegant overflow-hidden flex flex-col min-w-0 hover:border-violetPrimary/40 dark:hover:border-goldAccent/40"
    >
      <div className="relative h-56 sm:h-64 bg-white/95 dark:bg-[#1C1427] overflow-hidden">
        {profile.photoUrl ? (
          <img
            src={optimizeCloudinaryUrl(profile.photoUrl, 520)}
            alt={profile.displayName}
            width={400}
            height={300}
            className="w-full h-full object-contain"
            loading="lazy"
            decoding="async"
            fetchPriority="low"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-[var(--muted)]">
            <div className="w-12 h-12 rounded-full bg-violetPrimary/15 dark:bg-white/10 flex items-center justify-center text-violetPrimary dark:text-goldAccent font-heading text-lg font-bold">
              {profile.displayName?.charAt(0) || 'C'}
            </div>
            <span className="text-[11px] mt-1.5">Photo Protected</span>
          </div>
        )}

        {profile.isPastorVerified && (
          <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-900/85 text-white text-[10px] font-semibold backdrop-blur-sm shadow-sm">
            <ShieldCheck className="w-3 h-3 text-amber-300" />
            Verified
          </span>
        )}

        {compatibilityScore !== null && (
          <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-goldAccent text-violetDeep text-[10px] font-bold shadow-sm">
            {compatibilityScore}%
          </span>
        )}

        {isPending && (
          <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-white/90 dark:bg-darkCard/90 text-violetPrimary dark:text-goldAccent text-[10px] font-bold">
            Request Sent
          </span>
        )}
        {isConnected && (
          <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
            Connected
          </span>
        )}
      </div>

      <div className="p-3.5 flex-1 flex flex-col gap-3 min-w-0">
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-heading text-[17px] font-bold text-[var(--text)] leading-tight truncate">
              {profile.displayName}
            </h3>
            <span className="text-[12px] font-semibold text-violetPrimary dark:text-goldAccent whitespace-nowrap">
              {profile.age} yrs
            </span>
          </div>

          <div className="mt-2 space-y-1.5 text-[12px] text-[var(--muted)]">
            <p className="flex items-center gap-1.5 min-w-0">
              <GraduationCap className="w-3.5 h-3.5 text-violetPrimary dark:text-goldAccent shrink-0" />
              <span className="truncate">{profile.education || 'Education not specified'}</span>
            </p>
            <p className="flex items-center gap-1.5 min-w-0">
              <Briefcase className="w-3.5 h-3.5 text-violetPrimary dark:text-goldAccent shrink-0" />
              <span className="truncate">{profile.profession || 'Occupation not specified'}</span>
            </p>
            <p className="flex items-center gap-1.5 min-w-0">
              <MapPin className="w-3.5 h-3.5 text-violetPrimary dark:text-goldAccent shrink-0" />
              <span className="truncate">
                {[profile.district, profile.state].filter(Boolean).join(', ') || 'Location private'}
              </span>
            </p>
            <p className="flex items-center gap-1.5 min-w-0">
              <Church className="w-3.5 h-3.5 text-violetPrimary dark:text-goldAccent shrink-0" />
              <span className="truncate">{profile.denomination || 'Christian'}</span>
            </p>
          </div>

          {profile.aboutMe && (
            <p className="mt-2 text-[12px] leading-snug text-[var(--muted)] line-clamp-2">
              {profile.aboutMe}
            </p>
          )}
        </div>

        {showActions && (
          <div className="mt-auto pt-2.5 border-t border-[var(--border)] grid grid-cols-2 gap-2">
            <Link
              to={`/profiles/${profile.id}`}
              className="tap-target inline-flex items-center justify-center rounded-xl bg-violetPrimary text-[var(--on-primary)] text-[13px] font-semibold hover:bg-violetDeep hover:text-white transition px-2 text-center"
            >
              View Profile
            </Link>

            {isPending ? (
              canCancel ? (
                <button
                  type="button"
                  onClick={() => onCancelInterest(profile)}
                  disabled={sendingInterest}
                  className="tap-target inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900/70 text-rose-600 dark:text-rose-300 text-[13px] font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/30 transition px-2 disabled:opacity-60"
                >
                  <X className="w-3.5 h-3.5" /> Cancel
                </button>
              ) : (
                <span className="tap-target inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[13px] font-semibold px-2">
                  <Check className="w-3.5 h-3.5" /> Sent
                </span>
              )
            ) : isConnected ? (
              <span className="tap-target inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[13px] font-semibold px-2">
                <Check className="w-3.5 h-3.5" /> Connected
              </span>
            ) : canSend ? (
              <button
                type="button"
                onClick={() => onSendInterest(profile.id)}
                disabled={sendingInterest}
                className="tap-target inline-flex items-center justify-center gap-1.5 rounded-xl border border-violetPrimary/30 dark:border-white/20 text-violetDeep dark:text-white text-[13px] font-semibold hover:bg-lavenderSoft dark:hover:bg-white/10 transition px-2 disabled:opacity-60"
              >
                {sendingInterest ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Heart className="w-3.5 h-3.5 text-violetPrimary dark:text-goldAccent" />
                )}
                Send Interest
              </button>
            ) : (
              <span className="tap-target inline-flex items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--muted)] text-[12px] font-semibold px-2 text-center">
                Unavailable
              </span>
            )}
          </div>
        )}
      </div>
    </motion.article>
  );
}

export default memo(ProfileCard);
