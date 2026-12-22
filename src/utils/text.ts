import type { Language, LocalizedText } from '@/types';

export function l(ru: string, tj: string, en: string): LocalizedText {
  return { ru, tj, en };
}

/**
 * Reads localized content. Admin content can be incomplete in a new language,
 * so fall back to Russian and then English instead of showing an empty card.
 */
export function localize(value: LocalizedText | null | undefined, lang: Language): string {
  if (!value) return '';
  return value[lang]?.trim() || value.ru?.trim() || value.en?.trim() || value.tj?.trim() || '';
}

export function isLocalizedComplete(value: LocalizedText | null | undefined): boolean {
  if (!value) return false;
  return Boolean(value.ru.trim() && value.tj.trim() && value.en.trim());
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
