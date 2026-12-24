"use client";

import "./globals.css";

export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="en">
      <body>
        <main className="auth-wrap">
          <div className="auth-column">
            <div className="card stack" role="alert">
              <h1 className="auth-title">Something went wrong</h1>
              <p className="muted">The application could not show this page. Please try again.</p>
              <div>
                <button type="button" className="btn" onClick={() => reset()}>
                  Try again
                </button>
              </div>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}