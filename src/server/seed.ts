import type { SeedData, WeekLog } from "../domain/entities";
import type { WeekStatus } from "../domain/rules";

const DAY_IN_MS = 24 * 60 * 60 * 1000;

function shift(weekStart: string, days: number): string {
  return new Date(Date.parse(`${weekStart}T16:00:00Z`) + days * DAY_IN_MS).toISOString();
}

function weekLog(
  id: string,
  placementId: string,
  weekStart: string,
  hours: number,
  status: WeekStatus,
  note: string,
  supervisorComment: string | null = null
): WeekLog {
  return {
    id,
    placementId,
    weekStart,
    hours,
    status,
    note,
    supervisorComment,
    submittedAt: shift(weekStart, 4),
    decidedAt: status === "submitted" ? null : shift(weekStart, 5),
  };
}

export function createSeed(): SeedData {
  return {
    users: [
      { id: "user-elif", name: "Elif Kaya", email: "elif.kaya@yearout.test", role: "student" },
      { id: "user-mert", name: "Mert Aydın", email: "mert.aydin@yearout.test", role: "student" },
      { id: "user-deniz", name: "Deniz Arslan", email: "deniz.arslan@yearout.test", role: "supervisor" },
      { id: "user-burak", name: "Burak Şahin", email: "burak.sahin@yearout.test", role: "supervisor" },
      { id: "user-selin", name: "Selin Yıldız", email: "selin.yildiz@yearout.test", role: "coordinator" },
    ],
    employers: [
      { id: "emp-kuzey", name: "Kuzey Yazılım" },
      { id: "emp-akdeniz", name: "Akdeniz Lojistik" },
    ],
    placements: [
      {
        id: "pl-elif",
        studentId: "user-elif",
        supervisorId: "user-deniz",
        employerId: "emp-kuzey",
        requiredHours: 240,
        active: true,
        completedAt: null,
      },
      {
        id: "pl-mert",
        studentId: "user-mert",
        supervisorId: "user-burak",
        employerId: "emp-akdeniz",
        requiredHours: 240,
        active: true,
        completedAt: null,
      },
    ],
    weeks: [
      weekLog("wk-1", "pl-elif", "2026-09-07", 40, "confirmed", "Set up the development environment and read the codebase with my supervisor."),
      weekLog("wk-2", "pl-elif", "2026-09-14", 40, "confirmed", "Fixed two bugs in the customer invoice export and wrote unit tests."),
      weekLog("wk-3", "pl-elif", "2026-09-21", 40, "returned", "Worked on the reporting dashboard and attended the planning meeting.", "Please list which tasks took the 40 hours."),
      weekLog("wk-4", "pl-elif", "2026-09-28", 40, "submitted", "Built the filter for the monthly sales report and reviewed a pull request."),
      weekLog("wk-5", "pl-elif", "2026-10-05", 38, "confirmed", "Short week. Finished the export tests and updated the documentation."),
      weekLog("wk-6", "pl-mert", "2026-09-07", 36, "confirmed", "Learned the warehouse tracking system and shadowed the dispatch team."),
      weekLog("wk-7", "pl-mert", "2026-09-14", 40, "confirmed", "Cleaned the delivery data and built a first route summary."),
      weekLog("wk-8", "pl-mert", "2026-09-21", 40, "confirmed", "Automated the daily shipment report in the spreadsheet system."),
      weekLog("wk-9", "pl-mert", "2026-09-28", 44, "confirmed", "Covered extra shifts during the busy week and prepared the customs files."),
      weekLog("wk-10", "pl-mert", "2026-10-05", 40, "confirmed", "Tested the new barcode scanner workflow with the night team."),
      weekLog("wk-11", "pl-mert", "2026-10-12", 40, "confirmed", "Wrote the handover notes and presented my work to the manager."),
    ],
  };
}