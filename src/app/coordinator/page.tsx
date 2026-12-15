import type { Metadata } from "next";
import { AppHeader } from "@/app/components/app-header";
import { requireRole } from "@/server/current-user";

export const metadata: Metadata = { title: "Coordinator" };

export default async function CoordinatorPage() {
  const user = await requireRole("coordinator");

  return (
    <>
      <AppHeader user={user} />
      <main id="main" className="container">
        <h1 className="page-title">Placements below the required hours</h1>
        <section className="card">
          <p className="muted">
            Students who still need confirmed hours will appear here.
          </p>
        </section>
      </main>
    </>
  );
}