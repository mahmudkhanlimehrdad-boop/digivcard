import type { BusinessCard } from '../types';
import { toEnglishDigits } from './slug';

function escapeVCardText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

export function buildVCardString(card: BusinessCard): string {
  const cleanPhone = toEnglishDigits(card.phone || '').replace(/[^\d+]/g, '');
  const lines: string[] = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN;CHARSET=UTF-8:${escapeVCardText(card.fullName || 'بدون نام')}`,
    `N;CHARSET=UTF-8:${escapeVCardText(card.fullName || '')};;;;`,
  ];

  if (card.companyName) {
    lines.push(`ORG;CHARSET=UTF-8:${escapeVCardText(card.companyName)}`);
  }
  if (card.jobTitle) {
    lines.push(`TITLE;CHARSET=UTF-8:${escapeVCardText(card.jobTitle)}`);
  }
  if (cleanPhone) {
    lines.push(`TEL;TYPE=CELL,VOICE:${cleanPhone}`);
  }
  if (card.email) {
    lines.push(`EMAIL;TYPE=INTERNET:${card.email.trim()}`);
  }
  if (card.website) {
    const url = /^https?:\/\//i.test(card.website)
      ? card.website.trim()
      : `https://${card.website.trim()}`;
    lines.push(`URL:${url}`);
  }
  if (card.address) {
    lines.push(`ADR;TYPE=WORK;CHARSET=UTF-8:;;${escapeVCardText(card.address)};;;;`);
  }
  if (card.location) {
    lines.push(`GEO:${card.location.lat.toFixed(6)};${card.location.lng.toFixed(6)}`);
  }

  const notes: string[] = [];
  if (card.bio) notes.push(card.bio);
  if (card.workingHours) notes.push(`ساعات کاری: ${card.workingHours}`);
  if (card.bankCardNumber) notes.push(`شماره کارت: ${card.bankCardNumber}`);
  if (notes.length > 0) {
    lines.push(`NOTE;CHARSET=UTF-8:${escapeVCardText(notes.join(' | '))}`);
  }

  lines.push('END:VCARD');
  return lines.join('\r\n');
}

export function downloadVCard(card: BusinessCard): void {
  const vcfContent = buildVCardString(card);
  const blob = new Blob([vcfContent], { type: 'text/vcard;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${card.slug || 'contact'}.vcf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
