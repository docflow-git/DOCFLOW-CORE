import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { AuthGate } from "@/components/auth-gate";

export const metadata: Metadata = { title: "DocFlow Store" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="df-root min-h-screen bg-muted">
        <AuthGate>{children}</AuthGate>
      </body>
    </html>
  );
}
