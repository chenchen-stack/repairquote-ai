import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Locale } from "../i18n/types";

const LOCALE_KEY = "repairquote_locale";

interface LocaleState {
  hydrated: boolean;
  locale: Locale;
  hydrate: () => Promise<void>;
  setLocale: (locale: Locale) => Promise<void>;
}

export const useLocale = create<LocaleState>((set) => ({
  hydrated: false,
  locale: "en",

  hydrate: async () => {
    const stored = await AsyncStorage.getItem(LOCALE_KEY);
    const locale: Locale = stored === "zh" ? "zh" : "en";
    set({ hydrated: true, locale });
  },

  setLocale: async (locale) => {
    await AsyncStorage.setItem(LOCALE_KEY, locale);
    set({ locale });
  },
}));
