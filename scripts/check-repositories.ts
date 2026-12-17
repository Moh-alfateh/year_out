import { config } from "dotenv";
import { createPgRepositories } from "../src/lib/repositories";

config({ path: ".env.local" });

async function main() {
  const repos = createPgRepositories();
  const placements = await repos.placements.listByActive(true);

  const rows = [];
  for (const placement of placements) {
    const weeks = await repos.weeks.listByPlacement(placement.id);
    const confirmed = weeks
      .filter((week) => week.status === "confirmed")
      .reduce((total, week) => total + week.hours, 0);
    rows.push({
      student: placement.studentName,
      employer: placement.employerName,
      weeks: weeks.length,
      confirmed_hours: confirmed,
      required_hours: placement.requiredHours,
    });
  }
  console.table(rows);
}

main()
  .catch((error) => {
    console.error("Repository check failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => process.exit());