import type { Language, LocalizedText, Order, OrderStatus, Role } from '@/types';

const INTL_LOCALE: Record<Language, string> = {
  ru: 'ru-RU',
  tj: 'tg-TJ',
  en: 'en-US',
};

export function formatMoney(value: number | null | undefined, lang: Language, withCurrency = true): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const formatted = new Intl.NumberFormat(INTL_LOCALE[lang], {
    maximumFractionDigits: 0,
  }).format(Math.round(value));
  if (!withCurrency) return formatted;
  if (lang === 'en') return `${formatted} TJS`;
  if (lang === 'tj') return `${formatted} сомонӣ`;
  return `${formatted} сомони`;
}

export function formatNumber(value: number, lang: Language, digits = 2): string {
  return new Intl.NumberFormat(INTL_LOCALE[lang], {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatDate(value: string | null | undefined, lang: Language, withTime = false): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const options: Intl.DateTimeFormatOptions = withTime
    ? { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }
    : { day: 'numeric', month: 'short', year: 'numeric' };
  try {
    return new Intl.DateTimeFormat(INTL_LOCALE[lang], options).format(date);
  } catch {
    return date.toLocaleDateString();
  }
}

export function toDateInput(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

/** Converts YYYY-MM-DD from a text field to an ISO timestamp; empty text clears the date. */
export function fromDateInput(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const date = new Date(`${trimmed}T12:00:00`);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export function orderPaid(order: Pick<Order, 'payments'>): number {
  return order.payments.reduce((sum, payment) => sum + payment.amount, 0);
}

/** Final price is the billing base. Until it is confirmed, show the estimate as a planning base. */
export function orderTotal(order: Pick<Order, 'finalPrice' | 'estimatedPrice'>): number | null {
  return order.finalPrice ?? order.estimatedPrice ?? null;
}

export function orderBalance(order: Pick<Order, 'finalPrice' | 'estimatedPrice' | 'payments'>): number | null {
  const total = orderTotal(order);
  if (total === null) return null;
  return Math.max(0, total - orderPaid(order));
}

export function statusColorKey(status: OrderStatus): 'info' | 'warning' | 'primary' | 'success' | 'secondary' {
  switch (status) {
    case 'new':
      return 'info';
    case 'consultation':
    case 'measurement':
      return 'warning';
    case 'design_approval':
    case 'production':
    case 'ready':
    case 'installation':
      return 'primary';
    case 'completed':
      return 'success';
    default:
      return 'secondary';
  }
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function localizedSearchMatch(value: LocalizedText | null | undefined, query: string): boolean {
  if (!value) return false;
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return Object.values(value).some((part) => part.toLowerCase().includes(q));
}

export const ROLE_KEYS: Record<Role, 'role.customer' | 'role.master' | 'role.admin'> = {
  customer: 'role.customer',
  master: 'role.master',
  admin: 'role.admin',
};

export function isStaffRole(role: Role | null | undefined): boolean {
  return role === 'admin' || role === 'master';
}
