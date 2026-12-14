import { SignOutButton } from "@/app/components/sign-out-button";
import { requireRole } from "@/server/current-user";

export default async function StudentPage() {
  const user = await requireRole("student");

  return (
    <main>
      <h1>Student</h1>
      <p>Signed in as {user.name}.</p>
      <SignOutButton />
    </main>
  );
}