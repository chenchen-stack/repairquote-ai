import React from "react";
import { View, Text, ActivityIndicator, StyleSheet } from "react-native";
import { Redirect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../stores/auth";
import { useLocale } from "../stores/locale";
import { useI18n } from "../i18n";
import { colors, spacing, shadow } from "../theme";

/** Launch / splash: waits for auth hydration then routes. */
export default function Index() {
  const { hydrated, user, onboarded } = useAuth();
  const localeHydrated = useLocale((s) => s.hydrated);
  const { t } = useI18n();

  if (!hydrated || !localeHydrated) {
    return (
      <View style={styles.container}>
        <View style={styles.logoMark}>
          <Ionicons name="construct" size={32} color={colors.text} />
        </View>
        <Text style={styles.appName}>{t("common.appName")}</Text>
        <Text style={styles.tagline}>{t("common.tagline")}</Text>
        <ActivityIndicator style={{ marginTop: spacing.lg }} color={colors.textSecondary} />
      </View>
    );
  }

  if (user) return <Redirect href="/(tabs)" />;
  if (!onboarded) return <Redirect href="/onboarding" />;
  return <Redirect href="/(auth)/sign-in" />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
  logoMark: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
    ...shadow.card,
  },
  appName: {
    fontSize: 24,
    fontWeight: "700",
    color: colors.text,
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  tagline: {
    fontSize: 15,
    color: colors.textSecondary,
  },
});
