import { ShieldCheck, Phone, Mail, Church, BadgeCheck } from 'lucide-react';

export default function VerificationBadges({ badges = {}, compact = false }) {
  const items = [
    { key: 'pastorVerified', label: 'Pastor Verified', icon: ShieldCheck, active: badges.pastorVerified },
    { key: 'churchVerified', label: 'Church Verified', icon: Church, active: badges.churchVerified },
    { key: 'idVerified', label: 'ID Verified', icon: BadgeCheck, active: badges.idVerified },
    { key: 'phoneVerified', label: 'Phone Verified', icon: Phone, active: badges.phoneVerified },
    { key: 'emailVerified', label: 'Email Verified', icon: Mail, active: badges.emailVerified },
  ].filter((b) => b.active);

  if (items.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <span
            key={item.key}
            className={`inline-flex items-center gap-1 rounded-full font-medium border ${
              item.key === 'pastorVerified'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-ivory text-navy border-gold/30'
            } ${compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'}`}
          >
            <Icon className="w-3.5 h-3.5 text-gold-dark" />
            {item.label}
          </span>
        );
      })}
    </div>
  );
}
