import {
  Activity,
  Baby,
  Bandage,
  Cross,
  CupSoda,
  Droplets,
  Eye,
  FlaskConical,
  HeartHandshake,
  HeartPulse,
  Package,
  Pill,
  ShieldPlus,
  Smile,
  Sparkles,
  Stethoscope,
  Syringe,
  Thermometer,
} from 'lucide-react';

export const ICON_MAP = {
  Pill,
  FlaskConical,
  Syringe,
  Droplets,
  Sparkles,
  Baby,
  HeartHandshake,
  Stethoscope,
  Cross,
  ShieldPlus,
  Eye,
  HeartPulse,
  CupSoda,
  Smile,
  Package,
  Activity,
  Bandage,
  Thermometer,
};

export const CATEGORY_ICON_OPTIONS = Object.keys(ICON_MAP);

export function CategoryIcon({ name, className = 'w-4 h-4' }) {
  const IconComponent = ICON_MAP[name] || Pill;
  return <IconComponent className={className} />;
}
