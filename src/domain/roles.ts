import type { Role } from "./entities";

export const ROLE_HOME: Record<Role, string> = {
  student: "/student",
  supervisor: "/supervisor",
  coordinator: "/coordinator",
};

export const ROLE_LABEL: Record<Role, string> = {
  student: "Student",
  supervisor: "Supervisor",
  coordinator: "Coordinator",
};