"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export const LOCALES = [
  { code: "en", label: "English", dir: "ltr" },
  { code: "ar", label: "العربية", dir: "rtl" }
] as const;
export type Locale = (typeof LOCALES)[number];

/** UI-only language state: switches the label and the page direction. No translations yet. */
const LocaleContext = createContext<{ locale: Locale; setLocale: (code: Locale["code"]) => void } | null>(null);

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(LOCALES[0]);

  useEffect(() => {
    document.documentElement.lang = locale.code;
    document.documentElement.dir = locale.dir;
  }, [locale]);

  const value = useMemo(
    () => ({ locale, setLocale: (code: Locale["code"]) => setLocaleState(LOCALES.find(l => l.code === code) ?? LOCALES[0]) }),
    [locale]
  );
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error("useLocale must be used inside <LocaleProvider>");
  return ctx;
}
