import type { Metadata } from "next";
import { AppHeader } from "@/app/components/app-header";
import { formatHours } from "@/domain/hours";
import { MAX_WEEKLY_HOURS, type WeekStatus } from "@/domain/rules";
import { formatWeekRange } from "@/domain/week";
import { requireRole } from "@/server/current-user";
import { getService } from "@/server/runtime";
import { ResubmitForm } from "./resubmit-form";
import { WeekForm } from "./week-form";

export const metadata: Metadata = { title: "Student" };

const STATUS_LABEL: Record<WeekStatus, string> = {
  submitted: "Waiting for review",
  confirmed: "Confirmed",
  returned: "Returned",
};

const STATUS_CLASS: Record<WeekStatus, string> = {
  submitted: "badge badge--wait",
  confirmed: "badge badge--ok",
  returned: "badge badge--warn",
};

function weeksText(count: number): string {
  return `${count} ${count === 1 ? "week" : "weeks"}`;
}

export default async function StudentPage() {
  const user = await requireRole("student");
  const service = getService();
    const [result, available] = await Promise.all([
    service.summaryForStudent(user),
    service.availableWeekStarts(user),
  ]);

  if (!result.ok) {
    return (
      <>
        <AppHeader user={user} />
        <main id="main" className="container">
          <h1 className="page-title">Your placement</h1>
          <p className="card muted">{result.message}</p>
        </main>
      </>
    );
  }

  const summary = result.value;
  const required = summary.placement.requiredHours;
  const confirmedWeeks = summary.weeks.filter((week) => week.status === "confirmed");
  const waitingWeeks = summary.weeks.filter((week) => week.status === "submitted");
  const returnedWeeks = summary.weeks.filter((week) => week.status === "returned");
  const sumOf = (weeks: typeof summary.weeks) =>
    weeks.reduce((total, week) => total + week.hours, 0);

  
  const options = (available.ok ? available.value : []).map((start) => ({
    value: start,
    label: formatWeekRange(start),
  }));
  const newestFirst = [...summary.weeks].reverse();

  return (
    <>
      <AppHeader user={user} />
      <main id="main" className="container">
        <div className="stack-tight">
          <h1 className="page-title">Your placement</h1>
          <p className="muted">
            <bdi>{summary.employerName}</bdi> · Supervisor <bdi>{summary.supervisorName}</bdi>
          </p>
        </div>

        <section className="stats" aria-label="Hours summary">
          <div className="card stat">
            <p className="stat__label">Confirmed hours</p>
            <p className="stat__value">{formatHours(summary.confirmed)}</p>
          </div>
          <div className="card stat">
            <p className="stat__label">Required by your agreement</p>
            <p className="stat__value">{formatHours(required)}</p>
          </div>
          <div className="card stat">
            <p className="stat__label">Still needed</p>
            <p className="stat__value">{formatHours(summary.remaining)}</p>
          </div>
        </section>

        <section className="card stack" aria-labelledby="count-title">
          <h2 id="count-title" className="section-title">
            How your total is counted
          </h2>
          <progress
            max={required}
            value={summary.confirmed}
            aria-label="Confirmed hours against the required hours"
          />
          <p>
            {confirmedWeeks.length > 0
              ? `${confirmedWeeks.map((week) => formatHours(week.hours)).join(" + ")} = ${formatHours(summary.confirmed)} hours from ${weeksText(confirmedWeeks.length)} confirmed by your supervisor.`
              : "No week is confirmed yet."}
          </p>
          {waitingWeeks.length + returnedWeeks.length > 0 ? (
            <p className="muted">
              Not counted yet: {weeksText(waitingWeeks.length)} waiting for review (
              {formatHours(sumOf(waitingWeeks))} h) and {weeksText(returnedWeeks.length)}{" "}
              returned ({formatHours(sumOf(returnedWeeks))} h). Only confirmed weeks count.
            </p>
          ) : null}
        </section>

        <section className="card stack" aria-labelledby="log-title">
          <h2 id="log-title" className="section-title">
            Log a week
          </h2>
          {summary.placement.active ? (
            <WeekForm options={options} maxHours={MAX_WEEKLY_HOURS} />
          ) : (
            <p className="muted">
              This placement is completed, so no more weeks can be added.
            </p>
          )}
        </section>

        <section className="card stack" aria-labelledby="weeks-title">
          <h2 id="weeks-title" className="section-title">
            Your weeks
          </h2>
          {newestFirst.length === 0 ? (
            <p className="muted">You have not logged any week yet.</p>
          ) : (
            <ul className="week-list">
              {newestFirst.map((week) => (
                <li key={week.id} className="week">
                  <div className="week__head">
                    <h3 className="week__title">{formatWeekRange(week.weekStart)}</h3>
                    <p className="week__meta">
                      <span>{formatHours(week.hours)} h</span>
                      <span className={STATUS_CLASS[week.status]}>
                        {STATUS_LABEL[week.status]}
                      </span>
                    </p>
                  </div>
                  <p className="note">{week.note}</p>
                  {week.status === "returned" && week.supervisorComment ? (
                    <div className="callout">
                      <p className="callout__title">Your supervisor asks:</p>
                      <p className="note">{week.supervisorComment}</p>
                    </div>
                  ) : null}
                  {week.status === "returned" && summary.placement.active ? (
                    <ResubmitForm
                      logId={week.id}
                      hours={week.hours}
                      note={week.note}
                      maxHours={MAX_WEEKLY_HOURS}
                    />
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}