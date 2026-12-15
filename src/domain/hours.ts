import type { WeekEntry } from "./rules";

export function confirmedHours(weeks: WeekEntry[]): number {
  return weeks
    .filter((week) => week.status === "confirmed")
    .reduce((total, week) => total + week.hours, 0);
}

export function remainingHours(required: number, weeks: WeekEntry[]): number {
  return Math.max(0, required - confirmedHours(weeks));
}

export function isBelowRequired(required: number, weeks: WeekEntry[]): boolean {
  return confirmedHours(weeks) < required;
}
export function formatHours(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}