"use client";

import { Brand } from "@/app/components/brand";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main id="main" className="auth-wrap">
      <div className="auth-column">
        <div className="card stack" role="alert">
          <Brand />
          <div className="stack-tight">
            <h1 className="auth-title">Something went wrong</h1>
            <p className="muted">
              We could not show this page. Please try again. If it keeps happening, tell the
              administrator and give the reference below.
            </p>
            {error.digest ? <p className="field-hint">Reference: {error.digest}</p> : null}
          </div>
          <div>
            <button type="button" className="btn" onClick={() => reset()}>
              Try again
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}