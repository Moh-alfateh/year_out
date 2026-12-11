export const MAX_WEEKLY_HOURS = 48;
export const HOURS_STEP = 0.5;
export const NOTE_MIN_LENGTH = 10;
export const NOTE_MAX_LENGTH = 1000;

export type WeekStatus = "submitted" | "confirmed" | "returned";

export type WeekEntry = {
  weekStart: string;
  hours: number;
  status: WeekStatus;
};