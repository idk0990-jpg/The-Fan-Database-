import { FlexibleDate } from '../types';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function formatFlexibleDate(date?: FlexibleDate): string {
  if (!date || !date.year) return '';

  if (date.precision === 'year' || !date.month) {
    return `${date.year}`;
  }

  const monthName = MONTH_NAMES[date.month - 1] ?? '';
  if (!monthName) return `${date.year}`;

  if (date.precision === 'month' || !date.day) {
    return `${monthName} ${date.year}`;
  }

  return `${monthName} ${date.day}, ${date.year}`;
}

export function calculateAge(
  birthDate?: FlexibleDate,
  referenceDate: Date = new Date()
): number | null {
  if (!birthDate || !birthDate.year) return null;

  const refYear = referenceDate.getFullYear();
  const refMonth = referenceDate.getMonth() + 1;
  const refDay = referenceDate.getDate();

  let age = refYear - birthDate.year;

  if (birthDate.precision === 'full' && birthDate.month && birthDate.day) {
    if (
      refMonth < birthDate.month ||
      (refMonth === birthDate.month && refDay < birthDate.day)
    ) {
      age -= 1;
    }
  } else if (birthDate.precision === 'month' && birthDate.month) {
    if (refMonth < birthDate.month) {
      age -= 1;
    }
  }

  return Math.max(0, age);
}

export function calculateAgeAtDeath(
  birthDate?: FlexibleDate,
  deathDate?: FlexibleDate
): number | null {
  if (!birthDate || !birthDate.year || !deathDate || !deathDate.year) {
    return null;
  }

  let age = deathDate.year - birthDate.year;

  if (
    birthDate.precision === 'full' &&
    deathDate.precision === 'full' &&
    birthDate.month &&
    birthDate.day &&
    deathDate.month &&
    deathDate.day
  ) {
    if (
      deathDate.month < birthDate.month ||
      (deathDate.month === birthDate.month && deathDate.day < birthDate.day)
    ) {
      age -= 1;
    }
  } else if (birthDate.month && deathDate.month) {
    if (deathDate.month < birthDate.month) {
      age -= 1;
    }
  }

  return Math.max(0, age);
}

export function formatRelativeDate(timestamp: number): string {
  const diffMs = Date.now() - timestamp;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(timestamp));
}

export function formatLocalDateParts(date: Date): {
  iso: string;
  label: string;
} {
  const year = date.getFullYear();
  const monthIndex = date.getMonth();
  const day = date.getDate();

  const iso = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const label = `${MONTH_NAMES[monthIndex]} ${day}, ${year}`;

  return { iso, label };
}

export function captureCurrentPublicationDate(now: Date = new Date()): {
  iso: string;
  label: string;
  timestamp: number;
} {
  const { iso, label } = formatLocalDateParts(now);
  return {
    iso,
    label,
    timestamp: now.getTime(),
  };
}

export function formatISODateLabel(iso: string): string {
  const parts = iso.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return iso;
  }
  const [year, month, day] = parts;
  const monthName = MONTH_NAMES[month - 1] ?? '';
  if (!monthName) return iso;
  return `${monthName} ${day}, ${year}`;
}

export function getArticleDateInfo(article: {
  publishedDateISO?: string;
  publishedDateLabel?: string;
  createdAt: number;
}): { iso: string; label: string } {
  if (article.publishedDateISO) {
    return {
      iso: article.publishedDateISO,
      label:
        article.publishedDateLabel ||
        formatISODateLabel(article.publishedDateISO),
    };
  }
  return formatLocalDateParts(new Date(article.createdAt));
}

