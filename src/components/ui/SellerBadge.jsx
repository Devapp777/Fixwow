import { BadgeCheck, Shield, Star } from 'lucide-react';

const MAP = {
  trusted: { Icon: Star, label: 'Trusted seller', cls: 'sb--trusted', title: 'Verified identity and registered business details' },
  verified: { Icon: BadgeCheck, label: 'Verified seller', cls: 'sb--verified', title: 'Name, OTP-verified phone and location' },
  new: { Icon: Shield, label: 'New seller', cls: 'sb--new', title: 'Profile not complete yet' },
};

export default function SellerBadge({ badge = 'new', showLabel = false, size = 14 }) {
  const { Icon, label, cls, title } = MAP[badge] || MAP.new;
  return (
    <span className={`sb ${cls}`} title={title}>
      <Icon size={size} aria-hidden="true" />
      {showLabel ? <span>{label}</span> : <span className="sr-only">{label}</span>}
    </span>
  );
}
