import type { Metadata } from "next";
import { AppHeader } from "@/app/components/app-header";
import {
  PlacementHead,
  WeeksReadOnly,
  weeksText,
} from "@/app/components/placement-parts";
import { formatHours } from "@/domain/hours";
import { formatWeekRange } from "@/domain/week";
import { requireRole } from "@/server/current-user";
import { getService } from "@/server/runtime";
import type { PlacementSummary } from "@/server/service";

export const metadata: Metadata = { title: "Overview" };

function waitingWeeks(summary: PlacementSummary) {
  return summary.weeks.filter((week) => week.status === "submitted");
}

export default async function OverviewPage() {
  const admin = await requireRole("admin");
  const result = await getService().listEverything(admin);

  if (!result.ok) {
    return (
      <>
        <AppHeader user={admin} />
        <main id="main" className="container">
          <h1 className="page-title">Overview</h1>
          <p className="card muted">This page is not available right now.</p>
        </main>
      </>
    );
  }

  const all = result.value;
  const totalWaiting = all.reduce((total, item) => total + waitingWeeks(item).length, 0);
  const below = all.filter(
    (item) => item.placement.active && item.confirmed < item.placement.requiredHours
  ).length;

  const bySupervisor = new Map<string, { name: string; items: PlacementSummary[] }>();
  for (const item of all) {
    const key = item.placement.supervisorId;
    const group = bySupervisor.get(key) ?? { name: item.supervisorName, items: [] };
    group.items.push(item);
    bySupervisor.set(key, group);
  }
  const supervisors = [...bySupervisor.entries()].sort((a, b) =>
    a[1].name.localeCompare(b[1].name)
  );

  return (
    <>
      <AppHeader user={admin} />
      <main id="main" className="container">
        <div className="stack-tight">
          <h1 className="page-title">Overview</h1>
          <p className="muted">
            {weeksText(all.length).replace("week", "placement")} · {weeksText(totalWaiting)} waiting
            for review · {below} below the required hours
          </p>
          <p className="muted">
            Read-only view. Only students can log hours, and only each company supervisor can
            confirm them, so the hours stay trustworthy evidence.
          </p>
        </div>

        <section className="card stack" aria-labelledby="queues-title">
          <h2 id="queues-title" className="section-title">
            Supervisors and their waiting weeks
          </h2>
          {supervisors.length === 0 ? (
            <p className="muted">There are no placements yet.</p>
          ) : (
            <ul className="placement-list">
              {supervisors.map(([id, group]) => {
                const items = group.items.flatMap((item) =>
                  waitingWeeks(item).map((week) => ({ item, week }))
                );
                return (
                  <li key={id} className="placement">
                    <h3 className="week__title">
                      <bdi>{group.name}</bdi>
                    </h3>
                    {items.length === 0 ? (
                      <p className="muted">Nothing is waiting for this supervisor.</p>
                    ) : (
                      <ul className="week-list">
                        {items.map(({ item, week }) => (
                          <li key={week.id} className="week">
                            <div className="week__head">
                              <p>
                                <bdi>{item.studentName}</bdi> · {formatWeekRange(week.weekStart)}
                              </p>
                              <p className="week__meta">
                                <span>{formatHours(week.hours)} h</span>
                              </p>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card stack" aria-labelledby="students-title">
          <h2 id="students-title" className="section-title">
            Students
          </h2>
          {all.length === 0 ? (
            <p className="muted">There are no placements yet.</p>
          ) : (
            <ul className="placement-list">
              {all.map((summary) => (
                <li key={summary.placement.id} className="placement">
                  <PlacementHead summary={summary} />
                  <WeeksReadOnly summary={summary} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}