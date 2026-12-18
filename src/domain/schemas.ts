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
const collapseSpaces = (value: string) => value.replace(/\s+/g, " ");

export const CREATABLE_ROLES = ["student", "supervisor", "coordinator"] as const;

export const createUserSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Enter the full name (at least 2 characters).")
    .max(120, "Keep the name under 120 characters.")
    .transform(collapseSpaces),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, "Keep the email under 254 characters.")
    .pipe(z.email("Enter a valid email address.")),
  role: z.enum(CREATABLE_ROLES, "Choose a role."),
});

export const createPlacementSchema = z
  .object({
    studentId: z.string().trim().min(1, "Choose a student.").max(64),
    supervisorId: z.string().trim().min(1, "Choose a supervisor.").max(64),
    employerId: z.string().trim().max(64),
    newEmployerName: z
      .string()
      .trim()
      .max(160, "Keep the employer name under 160 characters.")
      .transform(collapseSpaces),
    requiredHours: z
      .number("Enter the required hours as a number.")
      .positive("Required hours must be more than 0.")
      .max(2000, "Required hours cannot be more than 2000.")
      .multipleOf(0.5, "Use steps of half an hour."),
  })
  .refine((value) => value.employerId !== "" || value.newEmployerName.length >= 2, {
    message: "Choose an employer, or type a new name (at least 2 characters).",
    path: ["employerId"],
  });