/** Display helpers: currency, dates and category styling. */

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(iso));
}

export function formatDateShort(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso));
}

/** Whether an event has already started (or finished). */
export function hasStarted(iso: string): boolean {
  return new Date(iso).getTime() <= Date.now();
}

interface CategoryStyle {
  gradient: string;
  badge: string;
}

const CATEGORY_STYLES: Record<string, CategoryStyle> = {
  concert: { gradient: 'from-pink-500 to-rose-500', badge: 'bg-pink-50 text-pink-700 ring-pink-200' },
  conference: { gradient: 'from-blue-500 to-indigo-500', badge: 'bg-blue-50 text-blue-700 ring-blue-200' },
  sports: { gradient: 'from-emerald-500 to-teal-500', badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  theatre: { gradient: 'from-amber-500 to-orange-500', badge: 'bg-amber-50 text-amber-700 ring-amber-200' },
};

const FALLBACK_STYLE: CategoryStyle = {
  gradient: 'from-slate-500 to-slate-600',
  badge: 'bg-slate-100 text-slate-700 ring-slate-200',
};

export function categoryStyle(category: string): CategoryStyle {
  return CATEGORY_STYLES[category] ?? FALLBACK_STYLE;
}

/** ISO string -> value accepted by <input type="datetime-local"> (local time). */
export function isoToLocalInput(iso: string): string {
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** <input type="datetime-local"> value -> ISO string. */
export function localInputToIso(value: string): string {
  return new Date(value).toISOString();
}
