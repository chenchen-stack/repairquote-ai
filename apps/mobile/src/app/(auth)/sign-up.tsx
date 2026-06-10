import React, { useState } from "react";
import {
  Text, KeyboardAvoidingView, Platform, ScrollView, TouchableOpacity, StyleSheet, View,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../stores/auth";
import { useI18n } from "../../i18n";
import { colors, spacing } from "../../theme";
import { FormField } from "../../components/forms";
import { PrimaryButton } from "../../components/ui";
import { LanguageSwitcher } from "../../components/LanguageSwitcher";

export default function SignUp() {
  const router = useRouter();
  const signUp = useAuth((s) => s.signUp);
  const { t } = useI18n();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!fullName.trim() || !email.trim()) {
      setError(t("auth.nameEmailRequired"));
      return;
    }
    if (password.length < 8) {
      setError(t("auth.passwordMinLength"));
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await signUp({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        phone: phone.trim() || undefined,
      });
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
          <Text style={styles.title}>{t("auth.createYourAccount")}</Text>
          <Text style={styles.subtitle}>{t("auth.signUpSubtitle")}</Text>

          <FormField
            label={t("auth.fullName")}
            value={fullName}
            onChangeText={setFullName}
            placeholder={t("auth.fullNamePlaceholder")}
            autoCapitalize="words"
          />
          <FormField
            label={t("auth.email")}
            value={email}
            onChangeText={setEmail}
            placeholder={t("auth.emailPlaceholder")}
            keyboardType="email-address"
          />
          <FormField
            label={t("auth.phone")}
            value={phone}
            onChangeText={setPhone}
            placeholder={t("auth.phonePlaceholder")}
            keyboardType="phone-pad"
            optional
          />
          <FormField
            label={t("auth.password")}
            value={password}
            onChangeText={setPassword}
            placeholder={t("auth.passwordPlaceholder")}
            secureTextEntry
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}

          <PrimaryButton title={t("auth.createAccountBtn")} onPress={submit} loading={loading} style={{ marginTop: spacing.sm }} />

          <Text style={styles.termsNote}>{t("auth.termsNote")}</Text>

          <TouchableOpacity onPress={() => router.replace("/(auth)/sign-in")} style={styles.linkRow}>
            <Text style={styles.footerText}>
              {t("auth.alreadyHaveAccount")}{" "}
              <Text style={styles.link}>{t("auth.signIn")}</Text>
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
  error: { color: colors.error, marginBottom: spacing.sm },
  termsNote: { fontSize: 13, color: colors.textSecondary, marginTop: spacing.md, textAlign: "center", lineHeight: 20 },
  linkRow: { marginTop: spacing.md, alignItems: "center" },
  link: { color: colors.text, fontWeight: "600", textDecorationLine: "underline" },
  footerText: { fontSize: 15, color: colors.textSecondary },
});
