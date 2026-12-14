import { SignOutButton } from "@/app/components/sign-out-button";
import { requireRole } from "@/server/current-user";

export default async function SupervisorPage() {
  const user = await requireRole("supervisor");

  return (
    <main>
      <h1>Supervisor</h1>
      <p>Signed in as {user.name}.</p>
      <SignOutButton />
    </main>
  );
}