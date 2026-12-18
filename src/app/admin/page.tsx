import type { Metadata } from "next";
import Link from "next/link";
import { AppHeader } from "@/app/components/app-header";
import { ROLE_LABEL } from "@/domain/roles";
import { formatDateTime } from "@/domain/week";
import type { AuditScope } from "@/server/admin-service";
import { requireRole } from "@/server/current-user";
import { getAdminService } from "@/server/runtime";
import { AccessForm } from "./access-form";

export const metadata: Metadata = { title: "Admin" };

type SearchParams = Promise<{ page?: string; scope?: string }>;

function parsePage(value: string | undefined): number {
  const parsed = Number.parseInt(value ?? "1", 10);
  return Number.isNaN(parsed) || parsed < 1 ? 1 : parsed;
}

function summarize(data: Record<string, unknown>): string {
  const text = JSON.stringify(data);
  return text.length > 140 ? `${text.slice(0, 140)}...` : text;
}

export default async function AdminPage({ searchParams }: { searchParams: SearchParams }) {
  const admin = await requireRole("admin");
  const params = await searchParams;
  const scope: AuditScope = params.scope === "all" ? "all" : "security";

  const service = getAdminService();
  const [events, people] = await Promise.all([
    service.listAuditEvents(admin, scope, parsePage(params.page)),
    service.listUsers(admin),
  ]);

  if (!events.ok || !people.ok) {
    return (
      <>
        <AppHeader user={admin} />
        <main id="main" className="container">
          <h1 className="page-title">Security and access</h1>
          <p className="card muted">This page is not available right now.</p>
        </main>
      </>
    );
  }

  const { rows, page, pageCount, total } = events.value;
  const href = (target: number) => `/admin?scope=${scope}&page=${target}`;

  return (
    <>
      <AppHeader user={admin} />
      <main id="main" className="container">
        <h1 className="page-title">Security and access</h1>

        <section className="card stack" aria-labelledby="events-title">
          <h2 id="events-title" className="section-title">
            Events
          </h2>
          <nav aria-label="Event filter" className="tabs">
            <Link
              href="/admin?scope=security&page=1"
              aria-current={scope === "security" ? "page" : undefined}
            >
              Security events
            </Link>
            <Link
              href="/admin?scope=all&page=1"
              aria-current={scope === "all" ? "page" : undefined}
            >
              All events
            </Link>
          </nav>

          {rows.length === 0 ? (
            <p className="muted">No events yet.</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <caption className="visually-hidden">Recent events, newest first</caption>
                <thead>
                  <tr>
                    <th scope="col">Time</th>
                    <th scope="col">Event</th>
                    <th scope="col">Who</th>
                    <th scope="col">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <td>{formatDateTime(row.occurredAt)}</td>
                      <td>
                        {row.security ? (
                          <span className="badge badge--warn">{row.event}</span>
                        ) : (
                          row.event
                        )}
                      </td>
                      <td>{row.actorName ? <bdi>{row.actorName}</bdi> : "Unknown"}</td>
                      <td>
                        <code className="details">{summarize(row.data)}</code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <nav aria-label="Event pages" className="pager">
            {page > 1 ? (
              <Link href={href(page - 1)} className="btn btn--ghost">
                Previous
              </Link>
            ) : (
              <span className="btn btn--ghost btn--disabled" aria-disabled="true">
                Previous
              </span>
            )}
            <span>
              Page {page} of {pageCount} · {total} {total === 1 ? "event" : "events"}
            </span>
            {page < pageCount ? (
              <Link href={href(page + 1)} className="btn btn--ghost">
                Next
              </Link>
            ) : (
              <span className="btn btn--ghost btn--disabled" aria-disabled="true">
                Next
              </span>
            )}
          </nav>
        </section>

        <section className="card stack" aria-labelledby="people-title">
          <h2 id="people-title" className="section-title">
            People
          </h2>
          <div className="table-wrap">
            <table className="data-table">
              <caption className="visually-hidden">People and their access</caption>
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Email</th>
                  <th scope="col">Role</th>
                  <th scope="col">Status</th>
                  <th scope="col">Access</th>
                </tr>
              </thead>
              <tbody>
                {people.value.map((person) => (
                  <tr key={person.id}>
                    <td>
                      <bdi>{person.name}</bdi>
                    </td>
                    <td>{person.email}</td>
                    <td>{ROLE_LABEL[person.role]}</td>
                    <td>
                      {person.blockedAt ? (
                        <>
                          <span className="badge badge--warn">Blocked</span>
                          <p className="muted">
                            <bdi>{person.blockedReason}</bdi>
                          </p>
                        </>
                      ) : (
                        <span className="badge badge--ok">Active</span>
                      )}
                    </td>
                    <td>
                      {person.role === "admin" ? (
                        <span className="muted">Administrators cannot be blocked.</span>
                      ) : (
                        <AccessForm
                          userId={person.id}
                          userName={person.name}
                          blocked={Boolean(person.blockedAt)}
                        />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </>
  );
}