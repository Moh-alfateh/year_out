import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Brand } from "@/app/components/brand";
import { ROLE_HOME, ROLE_LABEL } from "@/domain/roles";
import { getCurrentUser } from "@/server/current-user";
import { createSeed } from "@/server/seed";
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
  const demoUsers = process.env.NODE_ENV === "production" ? [] : createSeed().users;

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

        {demoUsers.length > 0 ? (
          <details className="card demo">
            <summary>Demo accounts (development only)</summary>
            <p className="muted">
              The password is the <code>DEMO_PASSWORD</code> from your <code>.env.local</code>.
            </p>
            <ul className="demo-list">
              {demoUsers.map((demoUser) => (
                <li key={demoUser.id}>
                  <span>
                    <bdi>{demoUser.name}</bdi> · {ROLE_LABEL[demoUser.role]}
                  </span>
                  <code>{demoUser.email}</code>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>
    </main>
  );
}