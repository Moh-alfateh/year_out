const DAY_IN_MS = 24 * 60 * 60 * 1000;

export function isMondayDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return false;
  if (date.toISOString().slice(0, 10) !== value) return false;
  return date.getUTCDay() === 1;
}

export function weekStartOf(date: Date): string {
  const midnight = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate()
  );
  const daysSinceMonday = (new Date(midnight).getUTCDay() + 6) % 7;
  return new Date(midnight - daysSinceMonday * DAY_IN_MS)
    .toISOString()
    .slice(0, 10);
}
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function addDays(isoDate: string, days: number): string {
  return new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * DAY_IN_MS)
    .toISOString()
    .slice(0, 10);
}

export function recentWeekStarts(now: Date, count: number): string[] {
  const current = weekStartOf(now);
  return Array.from({ length: count }, (_, index) => addDays(current, -7 * index));
}

function dayAndMonth(isoDate: string, withYear: boolean): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const text = `${day} ${MONTHS[month - 1]}`;
  return withYear ? `${text} ${year}` : text;
}

export function formatWeekRange(weekStart: string): string {
  const end = addDays(weekStart, 6);
  const crossesYear = weekStart.slice(0, 4) !== end.slice(0, 4);
  return `${dayAndMonth(weekStart, crossesYear)} to ${dayAndMonth(end, true)}`;
}
export function formatDay(isoTimestamp: string): string {
  return dayAndMonth(isoTimestamp.slice(0, 10), true);
}
export function formatDateTime(isoTimestamp: string): string {
  return `${dayAndMonth(isoTimestamp.slice(0, 10), true)}, ${isoTimestamp.slice(11, 16)} UTC`;
}