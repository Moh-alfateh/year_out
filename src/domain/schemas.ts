import { z } from "zod";
import {
  HOURS_STEP,
  MAX_WEEKLY_HOURS,
  NOTE_MAX_LENGTH,
  NOTE_MIN_LENGTH,
} from "./rules";
import { isMondayDate } from "./week";

export const weeklyLogSchema = z.object({
  weekStart: z
    .string()
    .refine(isMondayDate, "Choose the Monday that starts the week."),
  hours: z
    .number("Enter the hours as a number.")
    .positive("Hours must be more than 0.")
    .max(MAX_WEEKLY_HOURS, `A week cannot be more than ${MAX_WEEKLY_HOURS} hours.`)
    .multipleOf(HOURS_STEP, "Use steps of half an hour, like 7.5."),
  note: z
    .string()
    .trim()
    .min(NOTE_MIN_LENGTH, `Write at least ${NOTE_MIN_LENGTH} characters about the work.`)
    .max(NOTE_MAX_LENGTH, `Keep the note under ${NOTE_MAX_LENGTH} characters.`),
});

export type WeeklyLogInput = z.infer<typeof weeklyLogSchema>;
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z.string().min(1).max(200),
});