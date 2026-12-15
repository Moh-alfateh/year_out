import { logoutAction } from "@/app/login/actions";

export function SignOutButton() {
  return (
    <form action={logoutAction}>
      <button type="submit" className="btn btn--ghost">
        Sign out
      </button>
    </form>
  );
}