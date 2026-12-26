const RANGE = /^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/;

function istMinutesOfDay(date: Date): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const hour = Number(parts.find(p => p.type === 'hour')?.value ?? 0) % 24;
  const minute = Number(parts.find(p => p.type === 'minute')?.value ?? 0);
  return hour * 60 + minute;
}

/**
 * Checks whether `now` falls inside an `HH:MM-HH:MM` operating window in Asia/Kolkata (IST).
 * Handles overnight ranges such as `18:00-02:00`. Fails open on unparseable values.
 */
export function isWithinOpenHours(openHours: string, now: Date = new Date()): boolean {
  const match = RANGE.exec(openHours.trim());
  if (!match) return true;
  const start = Number(match[1]) * 60 + Number(match[2]);
  const end = Number(match[3]) * 60 + Number(match[4]);
  const current = istMinutesOfDay(now);
  if (start === end) return true;
  if (start < end) return current >= start && current < end;
  // Overnight window (e.g., 18:00-02:00)
  return current >= start || current < end;
}
