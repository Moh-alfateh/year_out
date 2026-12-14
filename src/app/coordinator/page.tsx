import { SignOutButton } from "@/app/components/sign-out-button";
import { requireRole } from "@/server/current-user";

export default async function CoordinatorPage() {
  const user = await requireRole("coordinator");

  return (
    <main>
      <h1>Coordinator</h1>
      <p>Signed in as {user.name}.</p>
      <SignOutButton />
    </main>
  );
}