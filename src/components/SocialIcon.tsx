import React from 'react';
import {
  Briefcase,
  Building2,
  Cake,
  Camera,
  Car,
  Coffee,
  Dumbbell,
  Gem,
  Globe,
  GraduationCap,
  Hammer,
  Home,
  Laptop,
  Pill,
  Plane,
  Scale,
  Scissors,
  ShoppingBag,
  Smartphone,
  Stethoscope,
  User,
} from 'lucide-react';
import type { GuildType, SocialLinks } from '../types';

export function GuildIcon({
  guild,
  className = 'w-5 h-5',
}: {
  guild: GuildType;
  className?: string;
}) {
  switch (guild) {
    case 'personal':
      return <User className={className} />;
    case 'restaurant':
      return <Coffee className={className} />;
    case 'clinic':
      return <Stethoscope className={className} />;
    case 'shop':
      return <ShoppingBag className={className} />;
    case 'salon':
      return <Scissors className={className} />;
    case 'lawyer':
      return <Scale className={className} />;
    case 'freelancer':
      return <Laptop className={className} />;
    case 'realestate':
      return <Home className={className} />;
    case 'auto':
      return <Car className={className} />;
    case 'bakery':
      return <Cake className={className} />;
    case 'pharmacy':
      return <Pill className={className} />;
    case 'gold':
      return <Gem className={className} />;
    case 'construction':
      return <Hammer className={className} />;
    case 'academy':
      return <GraduationCap className={className} />;
    case 'fitness':
      return <Dumbbell className={className} />;
    case 'electronics':
      return <Smartphone className={className} />;
    case 'photography':
      return <Camera className={className} />;
    case 'travel':
      return <Plane className={className} />;
    default:
      return <Briefcase className={className} />;
  }
}

export function SocialGlyph({
  platform,
  className = 'w-4 h-4',
}: {
  platform: keyof SocialLinks;
  className?: string;
}) {
  switch (platform) {
    case 'instagram':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
          <rect x="2" y="2" width="20" height="20" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'telegram':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
          <path d="M21.5 3.5L2.5 11l6.5 2.5L18 7l-6.5 7.5 6 4.5 4-15.5z" strokeLinejoin="round" />
        </svg>
      );
    case 'whatsapp':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
          <path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20.5l1.6-5.2A8.5 8.5 0 1 1 21 11.5z" />
          <path d="M9.5 9.5c.3 2 2.2 3.9 4.2 4.2" strokeLinecap="round" />
        </svg>
      );
    case 'eitaa':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
          <path d="M12 3a9 9 0 1 0 9 9" strokeLinecap="round" />
          <path d="M8.5 12.5c1.5 2 4.5 2 6.5-.5 1.5-1.8 1-4.5-1-5.5-2.5-1.2-5.5.8-5.5 3.5" strokeLinecap="round" />
          <circle cx="18" cy="6" r="2" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'rubika':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
          <polygon points="12 2 20 7 20 17 12 22 4 17 4 7" strokeLinejoin="round" />
          <polygon points="12 7 16 9.5 16 14.5 12 17 8 14.5 8 9.5" strokeLinejoin="round" />
        </svg>
      );
    case 'bale':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
          <path d="M4 12a8 8 0 0 1 14-5.3L20 4v6h-6l2.1-2.1A5.5 5.5 0 1 0 17.5 13" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'linkedin':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <path d="M8 11v5M8 8v.01M12 16v-5m0 2a2 2 0 0 1 4 0v3" strokeLinecap="round" />
        </svg>
      );
    default:
      return <Globe className={className} />;
  }
}

export function DefaultAvatarMonogram({
  name,
  className = '',
}: {
  name: string;
  className?: string;
}) {
  const initial = (name || 'ک').trim().charAt(0);
  return (
    <div
      className={`flex items-center justify-center font-bold select-none ${className}`}
      style={{
        backgroundColor: 'var(--card-accent)',
        color: 'var(--card-accent-fg)',
      }}
      aria-hidden="true"
    >
      <span className="text-xl">{initial}</span>
    </div>
  );
}

export function DefaultLogoMark({ className = '' }: { className?: string }) {
  return (
    <div
      className={`flex items-center justify-center ${className}`}
      style={{ color: 'var(--card-accent)' }}
      aria-hidden="true"
    >
      <Building2 className="w-5 h-5" />
    </div>
  );
}
