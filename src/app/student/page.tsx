import type { Metadata } from "next";
import { AppHeader } from "@/app/components/app-header";
import { requireRole } from "@/server/current-user";

export const metadata: Metadata = { title: "Student" };

export default async function StudentPage() {
  const user = await requireRole("student");

  return (
    <>
      <AppHeader user={user} />
      <main id="main" className="container">
        <h1 className="page-title">Your placement</h1>
        <section className="card">
          <p className="muted">
            Your weekly hours and your running total will appear here.
          </p>
        </section>
      </main>
    </>
  );
}