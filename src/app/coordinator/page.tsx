import type { Metadata } from "next";
import { AppHeader } from "@/app/components/app-header";
import { StatusBadge } from "@/app/components/status-badge";
import { formatHours } from "@/domain/hours";
import { formatDay, formatWeekRange } from "@/domain/week";
import { requireAnyRole } from "@/server/current-user";
import { getService } from "@/server/runtime";
import type { PlacementSummary } from "@/server/service";
import { CompleteForm } from "./complete-form";

export const metadata: Metadata = { title: "Coordinator" };

function weeksText(count: number): string {
  return `${count} ${count === 1 ? "week" : "weeks"}`;
}

function blockers(summary: PlacementSummary): string {
  const waiting = summary.weeks.filter((week) => week.status === "submitted");
  const returned = summary.weeks.filter((week) => week.status === "returned");
  const hoursOf = (weeks: PlacementSummary["weeks"]) =>
    weeks.reduce((total, week) => total + week.hours, 0);

  const parts: string[] = [];
  if (waiting.length > 0) {
    parts.push(
      `${weeksText(waiting.length)} waiting for the supervisor (${formatHours(hoursOf(waiting))} h)`
    );
  }
  if (returned.length > 0) {
    parts.push(
      `${weeksText(returned.length)} returned to the student (${formatHours(hoursOf(returned))} h)`
    );
  }
  return parts.length > 0
    ? `Not counted yet: ${parts.join(" and ")}.`
    : "No week is waiting. The student still needs to log more weeks.";
}

function PlacementHead({ summary }: { summary: PlacementSummary }) {
  const required = summary.placement.requiredHours;
  return (
    <>
      <div className="placement-head">
        <div className="stack-tight">
          <h3 className="week__title">
            <bdi>{summary.studentName}</bdi>
          </h3>
          <p className="muted">
            <bdi>{summary.employerName}</bdi> · Supervisor <bdi>{summary.supervisorName}</bdi>
          </p>
        </div>
        <p>
          <strong>{formatHours(summary.confirmed)}</strong> of {formatHours(required)} confirmed
          hours
        </p>
      </div>
      <progress
        max={required}
        value={summary.confirmed}
        aria-label={`Confirmed hours of ${summary.studentName}`}
      />
    </>
  );
}

function WeeksDetails({ summary }: { summary: PlacementSummary }) {
  const weeks = [...summary.weeks].reverse();
  return (
    <details className="disclosure">
      <summary>Show the weeks behind this total ({weeks.length})</summary>
      <ul className="week-list">
        {weeks.map((week) => (
          <li key={week.id} className="week">
            <div className="week__head">
              <h4 className="week__title">{formatWeekRange(week.weekStart)}</h4>
              <p className="week__meta">
                <span>{formatHours(week.hours)} h</span>
                <StatusBadge status={week.status} />
              </p>
            </div>
          </li>
        ))}
      </ul>
    </details>
  );
}

export default async function CoordinatorPage() {
  const user = await requireAnyRole(["coordinator", "admin"])
  const service = getService();
    const [below, ready, completed] = await Promise.all([
    service.listBelowRequired(user),
    service.listReadyToComplete(user),
    service.listCompleted(user),
  ]);
  if (!below.ok || !ready.ok || !completed.ok) {
    return (
      <>
        <AppHeader user={user} />
        <main id="main" className="container">
          <h1 className="page-title">Placements</h1>
          <p className="card muted">These lists are not available to your role.</p>
        </main>
      </>
    );
  }

  return (
    <>
      <AppHeader user={user} />
      <main id="main" className="container">
        <div className="stack-tight">
          <h1 className="page-title">Placements below the required hours</h1>
          <p className="muted">
            {below.value.length} still below the required hours · {ready.value.length} ready to
            complete · {completed.value.length} completed
          </p>
        </div>

        <section className="card stack" aria-labelledby="below-title">
          <h2 id="below-title" className="section-title">
            Still below the required hours ({below.value.length})
          </h2>
          {below.value.length === 0 ? (
            <p className="muted">Every active placement has reached its required hours.</p>
          ) : (
            <ul className="placement-list">
              {below.value.map((summary) => (
                <li key={summary.placement.id} className="placement">
                  <PlacementHead summary={summary} />
                  <p>
                    Missing <strong>{formatHours(summary.remaining)} h</strong>.{" "}
                    <span className="muted">{blockers(summary)}</span>
                  </p>
                  <WeeksDetails summary={summary} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card stack" aria-labelledby="ready-title">
          <h2 id="ready-title" className="section-title">
            Ready to complete ({ready.value.length})
          </h2>
          {ready.value.length === 0 ? (
            <p className="muted">No placement has reached its required hours yet.</p>
          ) : (
            <ul className="placement-list">
              {ready.value.map((summary) => (
                <li key={summary.placement.id} className="placement">
                  <PlacementHead summary={summary} />
                  <p className="muted">
                    The confirmed hours meet the agreement. Completing closes the placement.
                  </p>
                  <WeeksDetails summary={summary} />
                  <CompleteForm
                    placementId={summary.placement.id}
                    studentName={summary.studentName}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card stack" aria-labelledby="completed-title">
          <h2 id="completed-title" className="section-title">
            Completed ({completed.value.length})
          </h2>
          {completed.value.length === 0 ? (
            <p className="muted">No placement is completed yet.</p>
          ) : (
            <ul className="placement-list">
              {completed.value.map((summary) => (
                <li key={summary.placement.id} className="placement">
                  <PlacementHead summary={summary} />
                  <p className="muted">
                    Completed on{" "}
                    {summary.placement.completedAt
                      ? formatDay(summary.placement.completedAt)
                      : "an unknown date"}
                    .
                  </p>
                  <WeeksDetails summary={summary} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}