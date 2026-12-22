export function phoneDigits(value: string): string {
  return value.replace(/[^\d]/g, '');
}

export function telUrl(phone: string): string {
  const digits = phoneDigits(phone);
  return digits ? `tel:+${digits}` : '';
}

export function whatsappUrl(value: string, text?: string): string {
  if (/^https?:\/\//i.test(value.trim())) return value.trim();
  const digits = phoneDigits(value);
  if (!digits) return '';
  const base = `https://wa.me/${digits}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

export function telegramUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://t.me/${trimmed.replace(/^@/, '')}`;
}

export function instagramUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://instagram.com/${trimmed.replace(/^@/, '')}`;
}
