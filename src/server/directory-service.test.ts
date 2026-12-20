import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "../domain/entities";
import type { ErrorCode, Result } from "../domain/result";
import { createMemoryRepositories } from "../lib/repositories/memory";
import type { Repositories } from "../lib/repositories/types";
import { DirectoryService } from "./directory-service";
import { createSeed } from "./seed";
import { PlacementService } from "./service";

const admin: Actor = { id: "user-admin", role: "admin" };
const salma: Actor = { id: "user-salma", role: "coordinator" };
const yusuf: Actor = { id: "user-yusuf", role: "student" };
const khaled: Actor = { id: "user-khaled", role: "supervisor" };

const newStudent = {
  name: "Hassan Al-Qadi",
  email: "hassan.qadi@yearout.test",
  role: "student",
};

let repos: Repositories;
let directory: DirectoryService;

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  repos = createMemoryRepositories(createSeed());
  let counter = 0;
    directory = new DirectoryService(
    repos,
    (prefix) => {
      counter += 1;
      return `${prefix}-test${counter}`;
    },
    { N: 1024, r: 8, p: 1 }
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

function unwrap<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(`${result.code}: ${result.message}`);
  return result.value;
}

function codeOf<T>(result: Result<T>): ErrorCode | "ok" {
  return result.ok ? "ok" : result.code;
}

describe("creating people", () => {
  it("lets a coordinator create a student and a supervisor", async () => {
    const student = unwrap(await directory.createUser(salma, newStudent));
    expect(student.role).toBe("student");
    const supervisor = unwrap(
      await directory.createUser(salma, {
        name: "Nadia Al-Farsi",
        email: "nadia.farsi@yearout.test",
        role: "supervisor",
      })
    );
    expect(supervisor.role).toBe("supervisor");
    expect(await repos.users.findByEmail("hassan.qadi@yearout.test")).not.toBeNull();
  });

  it("saves the email in lower case without spaces", async () => {
    const created = unwrap(
      await directory.createUser(salma, { ...newStudent, email: " HASSAN.QADI@YEAROUT.TEST " })
    );
    expect(created.email).toBe("hassan.qadi@yearout.test");
  });

  it("does not let a coordinator create a coordinator or an administrator", async () => {
    expect(codeOf(await directory.createUser(salma, { ...newStudent, role: "coordinator" }))).toBe(
      "forbidden"
    );
    expect(codeOf(await directory.createUser(salma, { ...newStudent, role: "admin" }))).toBe(
      "forbidden"
    );
  });

  it("lets the admin create a coordinator but never an administrator", async () => {
    const coordinator = await directory.createUser(admin, {
      name: "Zainab Al-Hakim",
      email: "zainab.hakim@yearout.test",
      role: "coordinator",
    });
    expect(codeOf(coordinator)).toBe("ok");
    expect(codeOf(await directory.createUser(admin, { ...newStudent, role: "admin" }))).toBe(
      "forbidden"
    );
  });

  it("is closed to students and supervisors", async () => {
    expect(codeOf(await directory.createUser(yusuf, newStudent))).toBe("forbidden");
    expect(codeOf(await directory.createUser(khaled, newStudent))).toBe("forbidden");
  });

  it("refuses an email that is already used, in any letter case", async () => {
    unwrap(await directory.createUser(salma, newStudent));
    const second = await directory.createUser(salma, {
      ...newStudent,
      email: "Hassan.Qadi@yearout.test",
    });
    expect(codeOf(second)).toBe("invalid_input");
    if (!second.ok) expect(second.fieldErrors?.email).toBeDefined();
  });

  it("refuses a short name and a broken email", async () => {
    const result = await directory.createUser(salma, { name: "H", email: "not-an-email", role: "student" });
    expect(codeOf(result)).toBe("invalid_input");
    if (!result.ok) {
      expect(result.fieldErrors?.name).toBeDefined();
      expect(result.fieldErrors?.email).toBeDefined();
    }
  });

  it("shows each role only the people it may manage", async () => {
    const forCoordinator = unwrap(await directory.overview(salma));
    expect(new Set(forCoordinator.people.map((person) => person.role))).toEqual(
      new Set(["student", "supervisor"])
    );
    const forAdmin = unwrap(await directory.overview(admin));
    expect(forAdmin.allowedRoles).toEqual(["student", "supervisor", "coordinator"]);
    expect(forAdmin.people.some((person) => person.role === "admin")).toBe(false);
    expect(codeOf(await directory.overview(yusuf))).toBe("forbidden");
  });
});

describe("creating placements", () => {
  async function newPlacementInput(employerName = "Al-Bahr Marine Services") {
    const student = unwrap(await directory.createUser(salma, newStudent));
    return {
      studentId: student.id,
      supervisorId: "user-khaled",
      employerId: "",
      newEmployerName: employerName,
      requiredHours: 240,
    };
  }

  it("gives a new student a placement they can use at once", async () => {
    const input = await newPlacementInput();
    const placement = unwrap(await directory.createPlacement(salma, input));
    expect(placement.employerName).toBe("Al-Bahr Marine Services");

    const service = new PlacementService(repos);
    const summary = unwrap(
      await service.summaryForStudent({ id: input.studentId, role: "student" })
    );
    expect(summary.confirmed).toBe(0);
    expect(summary.remaining).toBe(240);
  });

  it("refuses a student who already has an active placement", async () => {
    const result = await directory.createPlacement(salma, {
      studentId: "user-yusuf",
      supervisorId: "user-khaled",
      employerId: "emp-ufuq",
      newEmployerName: "",
      requiredHours: 240,
    });
    expect(codeOf(result)).toBe("invalid_input");
    if (!result.ok) expect(result.fieldErrors?.studentId).toBeDefined();
  });

  it("refuses wrong required hours", async () => {
    const base = await newPlacementInput();
    for (const requiredHours of [0, 2500, 7.3]) {
      const result = await directory.createPlacement(salma, { ...base, requiredHours });
      expect(codeOf(result)).toBe("invalid_input");
      if (!result.ok) expect(result.fieldErrors?.requiredHours).toBeDefined();
    }
  });

  it("refuses a supervisor who is not a supervisor", async () => {
    const base = await newPlacementInput();
    const result = await directory.createPlacement(salma, { ...base, supervisorId: "user-yusuf" });
    expect(codeOf(result)).toBe("invalid_input");
    if (!result.ok) expect(result.fieldErrors?.supervisorId).toBeDefined();
  });

  it("needs an employer from the list or a new name", async () => {
    const base = await newPlacementInput("");
    const result = await directory.createPlacement(salma, base);
    expect(codeOf(result)).toBe("invalid_input");
    if (!result.ok) expect(result.fieldErrors?.employerId).toBeDefined();
  });

  it("reuses an employer that already has this name", async () => {
    const first = await newPlacementInput("Al-Bahr Marine Services");
    unwrap(await directory.createPlacement(salma, first));

    const second = unwrap(
      await directory.createUser(salma, {
        name: "Sami Al-Daher",
        email: "sami.daher@yearout.test",
        role: "student",
      })
    );
    unwrap(
      await directory.createPlacement(salma, {
        ...first,
        studentId: second.id,
        newEmployerName: "Al-Bahr Marine Services",
      })
    );

    const employers = await repos.employers.list();
    expect(employers.filter((employer) => employer.name === "Al-Bahr Marine Services")).toHaveLength(1);
  });

  it("offers only students without an active placement", async () => {
    const student = unwrap(await directory.createUser(salma, newStudent));
    const options = unwrap(await directory.placementOptions(salma));
    const ids = options.students.map((person) => person.id);
    expect(ids).toContain(student.id);
    expect(ids).not.toContain("user-yusuf");
    expect(options.supervisors.map((person) => person.id)).toEqual(
      expect.arrayContaining(["user-khaled", "user-rana"])
    );
  });

  it("is closed to students and supervisors", async () => {
    const base = await newPlacementInput();
    expect(codeOf(await directory.createPlacement(yusuf, base))).toBe("forbidden");
    expect(codeOf(await directory.createPlacement(khaled, base))).toBe("forbidden");
  });
});

describe("the administrator and the coordinator pages", () => {
  it("can see the lists and complete a placement", async () => {
    const service = new PlacementService(repos);
    const below = unwrap(await service.listBelowRequired(admin));
    expect(below.map((item) => item.studentName)).toEqual(["Yusuf Al-Hamdan"]);
    unwrap(await service.completePlacement(admin, "pl-layla"));
    expect(unwrap(await service.listCompleted(admin))).toHaveLength(1);
  });

  it("still cannot log hours or confirm weeks", async () => {
    const service = new PlacementService(repos);
    const week = { weekStart: "2026-10-12", hours: 40, note: "Trying to write hours as admin." };
    expect(codeOf(await service.submitWeek(admin, week))).toBe("forbidden");
    expect(codeOf(await service.decideWeek(admin, "wk-4", { action: "confirm" }))).toBe("forbidden");
  });
});

describe("failures of the data layer", () => {
  it("never shows a raw database message", async () => {
    repos.users.create = async () => {
      throw new Error("connect ECONNREFUSED 127.0.0.1:55432 password=hunter2");
    };
    const result = await directory.createUser(salma, newStudent);
    expect(codeOf(result)).toBe("unavailable");
    if (!result.ok) {
      expect(result.message).not.toContain("ECONNREFUSED");
      expect(result.message).not.toContain("hunter2");
    }
  });
});