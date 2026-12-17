import type { Metadata } from "next";
import { AppHeader } from "@/app/components/app-header";
import { StatusBadge } from "@/app/components/status-badge";
import { formatHours } from "@/domain/hours";
import { formatWeekRange } from "@/domain/week";
import { requireRole } from "@/server/current-user";
import { getService } from "@/server/runtime";
import { ReviewForm } from "./review-form";

export const metadata: Metadata = { title: "Supervisor" };

export default async function SupervisorPage() {
  const user = await requireRole("supervisor");
  const result = await getService().listForSupervisor(user);

  if (!result.ok) {
    return (
      <>
        <AppHeader user={user} />
        <main id="main" className="container">
          <h1 className="page-title">Weeks waiting for your review</h1>
          <p className="card muted">{result.message}</p>
        </main>
      </>
    );
  }

  const placements = result.value;
  const waitingCount = placements.reduce(
    (total, summary) =>
      total + summary.weeks.filter((week) => week.status === "submitted").length,
    0
  );

  return (
    <>
      <AppHeader user={user} />
      <main id="main" className="container">
        <div className="stack-tight">
          <h1 className="page-title">Weeks waiting for your review</h1>
          <p className="muted">
            {waitingCount === 0
              ? "Nothing is waiting for your decision."
              : `${waitingCount} ${waitingCount === 1 ? "week is" : "weeks are"} waiting for your decision.`}
          </p>
        </div>

        {placements.length === 0 ? (
          <p className="card muted">You have no students yet.</p>
        ) : (
          placements.map((summary) => {
            const required = summary.placement.requiredHours;
            const waiting = summary.weeks.filter((week) => week.status === "submitted");
            const decided = summary.weeks
              .filter((week) => week.status !== "submitted")
              .reverse();
            const headingId = `student-${summary.placement.id}`;

            return (
              <section
                key={summary.placement.id}
                className="card stack"
                aria-labelledby={headingId}
              >
                <div className="placement-head">
                  <div className="stack-tight">
                    <h2 id={headingId} className="section-title">
                      <bdi>{summary.studentName}</bdi>
                    </h2>
                    <p className="muted">
                      <bdi>{summary.employerName}</bdi>
                    </p>
                  </div>
                  <p>
                    <strong>{formatHours(summary.confirmed)}</strong> of{" "}
                    {formatHours(required)} confirmed hours
                    {summary.placement.active ? "" : " · Completed"}
                  </p>
                </div>

                <progress
                  max={required}
                  value={summary.confirmed}
                  aria-label={`Confirmed hours of ${summary.studentName}`}
                />

                <h3 className="week__title">Waiting for your review ({waiting.length})</h3>
                {waiting.length === 0 ? (
                  <p className="muted">Nothing is waiting for review.</p>
                ) : (
                  <ul className="week-list">
                    {waiting.map((week) => (
                      <li key={week.id} className="week">
                        <div className="week__head">
                          <h4 className="week__title">{formatWeekRange(week.weekStart)}</h4>
                          <p className="week__meta">
                            <span>{formatHours(week.hours)} h</span>
                            <StatusBadge status={week.status} />
                          </p>
                        </div>
                        <p className="note">{week.note}</p>
                        <p className="muted">
                          Confirming adds {formatHours(week.hours)} h: the confirmed total
                          would be {formatHours(summary.confirmed + week.hours)} of{" "}
                          {formatHours(required)}.
                        </p>
                        <ReviewForm logId={week.id} />
                      </li>
                    ))}
                  </ul>
                )}

                {decided.length > 0 ? (
                  <details className="disclosure">
                    <summary>Earlier weeks ({decided.length})</summary>
                    <ul className="week-list">
                      {decided.map((week) => (
                        <li key={week.id} className="week">
                          <div className="week__head">
                            <h4 className="week__title">{formatWeekRange(week.weekStart)}</h4>
                            <p className="week__meta">
                              <span>{formatHours(week.hours)} h</span>
                              <StatusBadge status={week.status} />
                            </p>
                          </div>
                          <p className="note">{week.note}</p>
                          {week.status === "returned" && week.supervisorComment ? (
                            <div className="callout">
                              <p className="callout__title">
                                You asked (waiting for the student to send it again):
                              </p>
                              <p className="note">{week.supervisorComment}</p>
                            </div>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </section>
            );
          })
        )}
      </main>
    </>
  );
}