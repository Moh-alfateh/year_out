import { StatusBadge } from "@/app/components/status-badge";
import { formatHours } from "@/domain/hours";
import { formatWeekRange } from "@/domain/week";
import type { PlacementSummary } from "@/server/service";

export function weeksText(count: number): string {
  return `${count} ${count === 1 ? "week" : "weeks"}`;
}

export function PlacementHead({ summary }: { summary: PlacementSummary }) {
  const required = summary.placement.requiredHours;
  return (
    <>
      <div className="placement-head">
        <div className="stack-tight">
          <h3 className="week__title">
            <bdi>{summary.studentName}</bdi>{" "}
            {summary.placement.active ? (
              <span className="badge badge--ok">Active</span>
            ) : (
              <span className="badge">Completed</span>
            )}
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

export function WeeksReadOnly({ summary }: { summary: PlacementSummary }) {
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
            <p className="note">{week.note}</p>
            {week.status === "returned" && week.supervisorComment ? (
              <div className="callout">
                <p className="callout__title">The supervisor asked:</p>
                <p className="note">{week.supervisorComment}</p>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </details>
  );
}