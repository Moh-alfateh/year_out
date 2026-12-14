import { redirect } from "next/navigation";
import { ROLE_HOME } from "@/domain/roles";
import { getCurrentUser } from "@/server/current-user";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(ROLE_HOME[user.role]);

  return (
    <main>
      <h1>Year Out</h1>
      <p>Sign in to log and review placement hours.</p>
      <LoginForm />
    </main>
  );
}