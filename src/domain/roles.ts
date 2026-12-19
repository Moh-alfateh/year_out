import type { Role } from "./entities";

export const ROLE_HOME: Record<Role, string> = {
  student: "/student",
  supervisor: "/supervisor",
  coordinator: "/coordinator",
  admin: "/admin",
};

export const ROLE_LABEL: Record<Role, string> = {
  student: "Student",
  supervisor: "Supervisor",
  coordinator: "Coordinator",
  admin: "Administrator",
};

export const ROLE_NAV: Record<Role, Array<{ href: string; label: string }>> = {
  student: [],
  supervisor: [],
  coordinator: [
    { href: "/coordinator", label: "Placements" },
    { href: "/people", label: "People" },
  ],
  admin: [
    { href: "/admin", label: "Security" },
    { href: "/overview", label: "Overview" },
    { href: "/coordinator", label: "Placements" },
    { href: "/people", label: "People" },
  ],
};