import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Year Out", template: "%s · Year Out" },
  description: "Weekly placement hours, confirmed by the company supervisor.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}