import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Brand } from "@/app/components/brand";
import { ROLE_HOME } from "@/domain/roles";
import { getCurrentUser } from "@/server/current-user";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

type SearchParams = Promise<{ reason?: string }>;

export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await getCurrentUser();
  if (user) {
    redirect(user.mustChangePassword ? "/change-password" : ROLE_HOME[user.role]);
  }

  const params = await searchParams;
  const sessionEnded = params.reason === "session";

  return (
    <main id="main" className="auth-wrap">
      <div className="auth-column">
        <div className="card stack">
          <Brand />
          <div className="stack-tight">
            <h1 className="auth-title">Sign in</h1>
            <p className="muted">
              Log your placement hours, or review the weeks of your students.
            </p>
          </div>
          {sessionEnded ? (
            <p role="status" className="form-info">
              Your session ended for your safety. Please sign in again.
            </p>
          ) : null}
          <LoginForm />
        </div>
      </div>
    </main>
  );
}