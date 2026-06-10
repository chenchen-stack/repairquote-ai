import React, { useState } from "react";
import {
  View, Text, KeyboardAvoidingView, Platform, ScrollView, TouchableOpacity, StyleSheet,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../stores/auth";
import { API_MODE } from "../../api";
import { useI18n } from "../../i18n";
import { colors, spacing, radius } from "../../theme";
import { FormField } from "../../components/forms";
import { PrimaryButton } from "../../components/ui";
import { LanguageSwitcher } from "../../components/LanguageSwitcher";

export default function SignIn() {
  const router = useRouter();
  const signIn = useAuth((s) => s.signIn);
  const { t } = useI18n();
  const isLocalApi = (process.env.EXPO_PUBLIC_API_URL ?? "").includes("localhost");
  const prefillDemo = API_MODE === "mock" || isLocalApi;
  const [email, setEmail] = useState(prefillDemo ? "demo@repairquote.app" : "");
  const [password, setPassword] = useState(prefillDemo ? "Demo1234!" : "");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!email || !password) {
      setError(t("auth.emailPasswordRequired"));
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await signIn(email.trim(), password);
      router.replace("/(tabs)");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topBar}>
        <LanguageSwitcher compact />
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>{t("auth.welcomeBack")}</Text>
          <Text style={styles.subtitle}>{t("auth.signInSubtitle")}</Text>

          {prefillDemo && (
            <View style={styles.demoBanner}>
              <Text style={styles.demoText}>
                {API_MODE === "mock" ? t("common.demoMode") : "Local API — demo account pre-filled. LLM calls go through the backend (DeepSeek)."}
              </Text>
            </View>
          )}

          <FormField
            label={t("auth.email")}
            value={email}
            onChangeText={setEmail}
            placeholder={t("auth.emailPlaceholder")}
            keyboardType="email-address"
          />
          <FormField
            label={t("auth.password")}
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
            secureTextEntry
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}

          <PrimaryButton title={t("auth.signIn")} onPress={submit} loading={loading} style={{ marginTop: spacing.sm }} />

          <TouchableOpacity onPress={() => router.push("/(auth)/forgot-password")} style={styles.linkRow}>
            <Text style={styles.link}>{t("auth.forgotPassword")}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => router.replace("/(auth)/sign-up")} style={styles.linkRow}>
            <Text style={styles.footerText}>
              {t("auth.newHere")}{" "}
              <Text style={styles.link}>{t("auth.createAccount")}</Text>
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  topBar: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, alignItems: "flex-end" },
  content: { padding: spacing.lg, paddingTop: spacing.md },
  title: {
    fontSize: 32,
    fontWeight: "700",
    color: colors.text,
    letterSpacing: -0.5,
    marginBottom: spacing.sm,
  },
  subtitle: { fontSize: 16, color: colors.textSecondary, marginBottom: spacing.lg, lineHeight: 24 },
  demoBanner: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  demoText: { fontSize: 13, color: colors.textSecondary, lineHeight: 20 },
  error: { color: colors.error, marginBottom: spacing.sm },
  linkRow: { marginTop: spacing.md, alignItems: "center" },
  link: { color: colors.text, fontWeight: "600", textDecorationLine: "underline" },
  footerText: { fontSize: 15, color: colors.textSecondary },
});
