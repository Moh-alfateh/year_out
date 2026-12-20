import type { Metadata } from "next";
import { AppHeader } from "@/app/components/app-header";
import { Brand } from "@/app/components/brand";
import { SignOutButton } from "@/app/components/sign-out-button";
import { PASSWORD_MIN_LENGTH } from "@/domain/password-policy";
import { requireSignedIn } from "@/server/current-user";
import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "Password" };

export default async function ChangePasswordPage() {
  const { user } = await requireSignedIn();
  const temporary = Boolean(user.mustChangePassword);

  return (
    <>
      {temporary ? (
        <header className="site-header">
          <div className="site-header__inner">
            <Brand />
            <SignOutButton />
          </div>
        </header>
      ) : (
        <AppHeader user={user} />
      )}
      <main id="main" className="container">
        <div className="stack-tight">
          <h1 className="page-title">
            {temporary ? "Choose your password" : "Change your password"}
          </h1>
          <p className="muted">
            {temporary
              ? "You are using a temporary password. Choose your own to continue."
              : "After you change it, your other sessions are signed out."}
          </p>
        </div>
        <section className="card stack">
          <PasswordForm minLength={PASSWORD_MIN_LENGTH} />
        </section>
      </main>
    </>
  );
}