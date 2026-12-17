import type { WeekEntry } from "./rules";

export type Role = "student" | "supervisor" | "coordinator";

export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
};

export type Employer = {
  id: string;
  name: string;
};

export type Placement = {
  id: string;
  studentId: string;
  supervisorId: string;
  employerId: string;
  requiredHours: number;
  active: boolean;
  completedAt: string | null;
};

export type WeekLog = WeekEntry & {
  id: string;
  placementId: string;
  note: string;
  supervisorComment: string | null;
  submittedAt: string;
  decidedAt: string | null;
};

export type Actor = Pick<User, "id" | "role">;

export type SeedData = {
  users: User[];
  employers: Employer[];
  placements: Placement[];
  weeks: WeekLog[];
};
export type PlacementDetails = Placement & {
  studentName: string;
  supervisorName: string;
  employerName: string;
};