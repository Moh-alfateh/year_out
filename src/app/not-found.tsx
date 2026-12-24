import Link from "next/link";
import { Brand } from "@/app/components/brand";

export default function NotFound() {
  return (
    <main id="main" className="auth-wrap">
      <div className="auth-column">
        <div className="card stack">
          <Brand />
          <div className="stack-tight">
            <h1 className="auth-title">Page not found</h1>
            <p className="muted">
              This address does not exist, or you may not have access to it.
            </p>
          </div>
          <div>
            <Link href="/" className="btn">
              Go to the start page
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}