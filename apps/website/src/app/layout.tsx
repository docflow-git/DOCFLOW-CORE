import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AuthProvider } from "@/components/auth-provider";
import { LocaleProvider } from "@/components/locale-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "DocFlow",
  description: "One account for every DocFlow product."
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // `df-root` gives the page the DocFlow font and the small scoped CSS reset from @docflow/ui.
    <html lang="en" dir="ltr" data-scroll-behavior="smooth">
      <body className="df-root min-h-screen bg-background">
        <LocaleProvider>
          <AuthProvider>{children}</AuthProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
