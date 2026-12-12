const PERSIAN_TO_LATIN: Record<string, string> = {
  آ: 'a',
  ا: 'a',
  أ: 'a',
  إ: 'e',
  ب: 'b',
  پ: 'p',
  ت: 't',
  ث: 's',
  ج: 'j',
  چ: 'ch',
  ح: 'h',
  خ: 'kh',
  د: 'd',
  ذ: 'z',
  ر: 'r',
  ز: 'z',
  ژ: 'zh',
  س: 's',
  ش: 'sh',
  ص: 's',
  ض: 'z',
  ط: 't',
  ظ: 'z',
  ع: 'a',
  غ: 'gh',
  ف: 'f',
  ق: 'gh',
  ک: 'k',
  ك: 'k',
  گ: 'g',
  ل: 'l',
  م: 'm',
  ن: 'n',
  و: 'v',
  ه: 'h',
  ة: 'h',
  ی: 'y',
  ي: 'y',
  ئ: 'y',
  ء: '',
  '‌': '-',
};

export function toEnglishDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)] ?? d);
}

export function formatBankCard(raw?: string): string {
  if (!raw) return '';
  const digits = toEnglishDigits(raw).replace(/\D/g, '').slice(0, 16);
  const groups = digits.match(/.{1,4}/g);
  return groups ? groups.join(' - ') : digits;
}

export function sanitizeSlug(raw: string): string {
  const normalized = toEnglishDigits(raw.trim().toLowerCase());
  let out = '';
  for (const ch of normalized) {
    if (/[a-z0-9]/.test(ch)) {
      out += ch;
    } else if (PERSIAN_TO_LATIN[ch] !== undefined) {
      out += PERSIAN_TO_LATIN[ch];
    } else if (/[\s_-]/.test(ch)) {
      out += '-';
    }
  }
  return out
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export function generateSlugFromName(name: string, fallbackPrefix = 'card'): string {
  const base = sanitizeSlug(name);
  if (base.length >= 3) return base;
  const randomSuffix = Math.random().toString(36).slice(2, 6);
  return `${fallbackPrefix}-${randomSuffix}`;
}
