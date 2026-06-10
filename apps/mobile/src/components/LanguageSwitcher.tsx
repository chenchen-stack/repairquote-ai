import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import * as Haptics from "expo-haptics";
import { useI18n } from "../i18n";
import type { Locale } from "../i18n/types";
import { colors, radius, spacing } from "../theme";

const OPTIONS: { value: Locale; labelKey: "language.en" | "language.zh" }[] = [
  { value: "en", labelKey: "language.en" },
  { value: "zh", labelKey: "language.zh" },
];

interface Props {
  compact?: boolean;
}

export function LanguageSwitcher({ compact }: Props) {
  const { locale, setLocale, t } = useI18n();

  return (
    <View style={[styles.wrap, compact && styles.wrapCompact]}>
      {!compact && <Text style={styles.label}>{t("language.title")}</Text>}
      <View style={styles.track}>
        {OPTIONS.map((opt) => {
          const active = locale === opt.value;
          return (
            <TouchableOpacity
              key={opt.value}
              style={[styles.segment, active && styles.segmentActive]}
              onPress={() => {
                if (active) return;
                Haptics.selectionAsync().catch(() => {});
                setLocale(opt.value);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                {t(opt.labelKey)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  wrapCompact: { alignItems: "flex-end" },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.textSecondary,
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  track: {
    flexDirection: "row",
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.pill,
    padding: 3,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  segment: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radius.pill,
    minWidth: 72,
    alignItems: "center",
  },
  segmentActive: {
    backgroundColor: colors.card,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  segmentText: {
    fontSize: 14,
    fontWeight: "500",
    color: colors.textSecondary,
  },
  segmentTextActive: {
    color: colors.text,
    fontWeight: "600",
  },
});
