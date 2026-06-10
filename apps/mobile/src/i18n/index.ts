import { useCallback, useMemo } from "react";
import { useLocale } from "../stores/locale";
import { en } from "./locales/en";
import { zh } from "./locales/zh";
import type { Locale, TranslationDict } from "./types";

const dictionaries: Record<Locale, TranslationDict> = { en, zh };

function getNested(obj: Record<string, unknown>, path: string): string | undefined {
  const parts = path.split(".");
  let cur: unknown = obj;
  for (const p of parts) {
    if (cur == null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[p];
  }
  return typeof cur === "string" ? cur : undefined;
}

function interpolate(template: string, params?: Record<string, string | number>): string {
  if (!params) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => String(params[key] ?? ""));
}

export function useI18n() {
  const locale = useLocale((s) => s.locale);
  const setLocale = useLocale((s) => s.setLocale);
  const dict = dictionaries[locale];

  const t = useCallback(
    (key: string, params?: Record<string, string | number>) => {
      const raw = getNested(dict as unknown as Record<string, unknown>, key) ?? key;
      return interpolate(raw, params);
    },
    [dict],
  );

  const labels = useMemo(() => dict.labels, [dict]);

  return { locale, setLocale, t, labels, dict };
}

export function greetingKey(hour: number): "home.greeting" | "home.greetingAfternoon" | "home.greetingEvening" {
  if (hour < 12) return "home.greeting";
  if (hour < 18) return "home.greetingAfternoon";
  return "home.greetingEvening";
}
