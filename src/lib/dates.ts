import { addDays, formatDistanceToNow } from 'date-fns';
import { formatInTimeZone } from 'date-fns-tz';

export const DEFAULT_ORG_TIMEZONE = 'Africa/Addis_Ababa';

export function formatDateInOrgZone(
  value: string | Date,
  timezone = DEFAULT_ORG_TIMEZONE,
  pattern = 'MMM d, yyyy',
): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return formatInTimeZone(date, timezone, pattern);
}

export function formatDateOnly(
  isoDate: string | null | undefined,
  pattern = 'MMM d, yyyy',
): string {
  if (!isoDate) return '—';
  return formatInTimeZone(new Date(`${isoDate}T12:00:00Z`), 'UTC', pattern);
}

export function formatDateTimeInOrgZone(
  value: string | Date,
  timezone = DEFAULT_ORG_TIMEZONE,
): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return formatInTimeZone(date, timezone, 'MMM d, yyyy · HH:mm');
}

export function formatRelativeTime(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return formatDistanceToNow(date, { addSuffix: true });
}

export function getTodayIsoDateInOrgZone(timezone = DEFAULT_ORG_TIMEZONE): string {
  return formatInTimeZone(new Date(), timezone, 'yyyy-MM-dd');
}

export function getFutureIsoDateInOrgZone(
  daysAhead: number,
  timezone = DEFAULT_ORG_TIMEZONE,
): string {
  return formatInTimeZone(addDays(new Date(), daysAhead), timezone, 'yyyy-MM-dd');
}

export function isOverdueDate(
  dueDate: string | null | undefined,
  status: string,
  todayIso: string,
): boolean {
  if (!dueDate || status === 'completed') return false;
  return dueDate < todayIso;
}
