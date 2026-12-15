import type { Metadata } from "next";
import { AppHeader } from "@/app/components/app-header";
import { requireRole } from "@/server/current-user";

export const metadata: Metadata = { title: "Supervisor" };

export default async function SupervisorPage() {
  const user = await requireRole("supervisor");

  return (
    <>
      <AppHeader user={user} />
      <main id="main" className="container">
        <h1 className="page-title">Your placement</h1>
        <section className="card">
          <p className="muted">
            The weeks your students submitted will appear here.
          </p>
        </section>
      </main>
    </>
  );
}