/**
 * Timezone- and cutoff-aware logical date helpers shared across Habits & Gamification services.
 */

export function safeTimeZone(tz?: string | null): string {
  const candidate = (tz || 'UTC').trim();
  try {
    Intl.DateTimeFormat('en-US', { timeZone: candidate });
    return candidate;
  } catch {
    return 'UTC';
  }
}

export function getWallClockParts(date: Date, timeZone?: string | null) {
  const tz = safeTimeZone(timeZone);
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = fmt.formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }

  let hour = Number(map.hour || 0);
  if (hour === 24) hour = 0;

  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour,
    minute: Number(map.minute || 0),
    second: Number(map.second || 0),
  };
}

export function formatUtcDateKey(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseDateKeyToUtcNoon(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y || 1970, (m || 1) - 1, d || 1, 12, 0, 0, 0));
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const base = parseDateKeyToUtcNoon(dateKey);
  base.setUTCDate(base.getUTCDate() + deltaDays);
  return formatUtcDateKey(base);
}

/**
 * Returns the logical YYYY-MM-DD key for an instant given the user's timezone and dayCutoffHour.
 */
export function toLogicalDateKey(
  date: Date | string = new Date(),
  timeZone: string = 'UTC',
  dayCutoffHour: number = 0,
): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const parts = getWallClockParts(d, timeZone);
  const utc = new Date(Date.UTC(parts.year, parts.month - 1, parts.day, 12, 0, 0, 0));
  if (dayCutoffHour > 0 && parts.hour < dayCutoffHour) {
    utc.setUTCDate(utc.getUTCDate() - 1);
  }
  return formatUtcDateKey(utc);
}

/**
 * Converts a YYYY-MM-DD key into Monday=0 .. Sunday=6 index.
 */
export function dateKeyToWeekdayIndex(dateKey: string): number {
  const d = parseDateKeyToUtcNoon(dateKey);
  return (d.getUTCDay() + 6) % 7;
}

/**
 * Returns YYYY-MM-DD key of the Monday starting the week of `dateKey` (plus offsetWeeks).
 */
export function mondayDateKeyFor(dateKey: string, offsetWeeks: number = 0): string {
  const d = parseDateKeyToUtcNoon(dateKey);
  const weekday = (d.getUTCDay() + 6) % 7; // Mon=0 .. Sun=6
  d.setUTCDate(d.getUTCDate() - weekday + offsetWeeks * 7);
  return formatUtcDateKey(d);
}

/**
 * Parses an incoming ISO/date string into a YYYY-MM-DD calendar date key cleanly.
 * If the string is an exact YYYY-MM-DD, keeps that calendar day; otherwise converts via user timezone & cutoff.
 */
export function resolveTargetDateKey(
  dateInput: string | Date | undefined,
  timeZone: string = 'UTC',
  dayCutoffHour: number = 0,
): string {
  if (!dateInput) {
    return toLogicalDateKey(new Date(), timeZone, dayCutoffHour);
  }
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())) {
    return dateInput.trim();
  }
  const parsed = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(parsed.getTime())) {
    throw new Error('Invalid date provided.');
  }
  return toLogicalDateKey(parsed, timeZone, dayCutoffHour);
}

/**
 * Difference in whole calendar days: dateKeyA - dateKeyB.
 */
export function diffDateKeysInDays(dateKeyA: string, dateKeyB: string): number {
  const a = parseDateKeyToUtcNoon(dateKeyA).getTime();
  const b = parseDateKeyToUtcNoon(dateKeyB).getTime();
  return Math.round((a - b) / (24 * 60 * 60 * 1000));
}

