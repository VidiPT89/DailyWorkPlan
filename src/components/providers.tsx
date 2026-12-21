"use client";

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import type { Locale } from "@/lib/catalog";
import { translate, type MessageKey } from "@/i18n/dictionaries";

export type ThemeMode = "light" | "dark" | "system";

type AppContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  t: (key: MessageKey) => string;
};

const AppContext = createContext<AppContextValue | null>(null);

const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function readLocale(): Locale {
  const stored = localStorage.getItem("dwp-locale");
  return stored === "en" ? "en" : "pt";
}

function readTheme(): ThemeMode {
  const stored = localStorage.getItem("dwp-theme");
  return stored === "light" || stored === "dark" || stored === "system" ? stored : "system";
}

function applyTheme(theme: ThemeMode) {
  const dark =
    theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

export function Providers({ children }: { children: React.ReactNode }) {
  const locale = useSyncExternalStore(subscribe, readLocale, () => "pt" as Locale);
  const theme = useSyncExternalStore(subscribe, readTheme, () => "system" as ThemeMode);

  useEffect(() => {
    document.documentElement.lang = locale === "pt" ? "pt-PT" : "en";
  }, [locale]);

  useEffect(() => {
    applyTheme(theme);
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme(theme);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [theme]);

  const value = useMemo<AppContextValue>(
    () => ({
      locale,
      setLocale: (next) => {
        localStorage.setItem("dwp-locale", next);
        emit();
      },
      theme,
      setTheme: (next) => {
        localStorage.setItem("dwp-theme", next);
        emit();
      },
      t: (key) => translate(locale, key),
    }),
    [locale, theme],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp outside Providers");
  return value;
}
