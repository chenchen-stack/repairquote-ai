import React, { useEffect, useState } from "react";
import { ScrollView, View, Text, TouchableOpacity, Alert, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import { getApi, API_MODE } from "../../api";
import { useAuth } from "../../stores/auth";
import { useI18n } from "../../i18n";
import { colors, spacing, radius } from "../../theme";
import { ScreenHeader } from "../../components/ui";
import { LanguageSwitcher } from "../../components/LanguageSwitcher";

function Row({ icon, label, onPress, danger }: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <TouchableOpacity style={styles.row} onPress={onPress} accessibilityRole="button">
      <View style={[styles.rowIcon, danger && styles.rowIconDanger]}>
        <Ionicons name={icon} size={18} color={danger ? colors.error : colors.text} />
      </View>
      <Text style={[styles.rowLabel, danger && { color: colors.error }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
    </TouchableOpacity>
  );
}

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:4000";

export default function Settings() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { t } = useI18n();
  const [exporting, setExporting] = useState(false);
  const [llmLabel, setLlmLabel] = useState<string | null>(null);
  const [backendOk, setBackendOk] = useState(false);

  useEffect(() => {
    if (API_MODE !== "real") return;
    let cancelled = false;
    fetch(`${API_URL}/health`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("health failed"))))
      .then((data: { llm?: { provider?: string; model?: string; configured?: boolean } }) => {
        if (cancelled) return;
        setBackendOk(true);
        const llm = data.llm;
        if (!llm?.configured) setLlmLabel(t("settings.llmMock"));
        else if (llm.provider === "deepseek") setLlmLabel(t("settings.llmDeepseek", { model: llm.model ?? "deepseek" }));
        else setLlmLabel(`${llm.provider ?? "llm"} · ${llm.model ?? ""}`.trim());
      })
      .catch(() => {
        if (!cancelled) {
          setBackendOk(false);
          setLlmLabel(t("settings.backendUnreachable"));
        }
      });
    return () => { cancelled = true; };
  }, [t]);

  const exportData = async () => {
    setExporting(true);
    try {
      const data = await getApi().exportData();
      const size = JSON.stringify(data).length;
      Alert.alert(
        t("settings.exportReadyTitle"),
        t("settings.exportReadyBody", { size: Math.ceil(size / 1024) }),
      );
    } catch (e) {
      Alert.alert(t("settings.exportFailed"), (e as Error).message);
    } finally {
      setExporting(false);
    }
  };

  const doSignOut = async () => {
    await signOut();
    router.replace("/(auth)/sign-in");
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenHeader title={t("settings.title")} subtitle={user?.email} />

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>{t("language.title")}</Text>
          <View style={styles.group}>
            <View style={styles.langRow}>
              <LanguageSwitcher />
            </View>
          </View>
        </View>

        {API_MODE === "real" && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>{t("settings.backend")}</Text>
            <View style={styles.group}>
              <View style={styles.statusRow}>
                <View style={styles.rowIcon}>
                  <Ionicons name="server-outline" size={18} color={colors.text} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowLabel}>{API_URL.replace(/^https?:\/\//, "")}</Text>
                  <Text style={styles.statusMeta}>
                    {llmLabel ?? t("settings.backendChecking")}
                  </Text>
                </View>
                <View style={[styles.statusDot, backendOk && styles.statusDotOk]} />
              </View>
            </View>
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>{t("settings.account")}</Text>
          <View style={styles.group}>
            <Row icon="person-outline" label={t("settings.profile")} onPress={() => router.push("/settings/profile")} />
            <Row
              icon="notifications-outline"
              label={t("settings.notifications")}
              onPress={() => Alert.alert(t("settings.notifications"), t("settings.notificationsAlert"))}
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>{t("settings.privacyData")}</Text>
          <View style={styles.group}>
            <Row icon="shield-checkmark-outline" label={t("settings.privacyPolicy")} onPress={() => router.push("/settings/privacy")} />
            <Row icon="document-text-outline" label={t("settings.terms")} onPress={() => router.push("/settings/terms")} />
            <Row
              icon="download-outline"
              label={exporting ? t("settings.exporting") : t("settings.exportData")}
              onPress={exportData}
            />
            <Row icon="trash-outline" label={t("settings.deleteAccount")} onPress={() => router.push("/settings/delete-account")} danger />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>{t("settings.support")}</Text>
          <View style={styles.group}>
            <Row
              icon="mail-outline"
              label={t("settings.contactSupport")}
              onPress={() => Alert.alert(t("settings.contactSupport"), t("settings.contactAlert"))}
            />
            <Row icon="log-out-outline" label={t("settings.signOut")} onPress={doSignOut} />
          </View>
        </View>

        <Text style={styles.version}>
          {t("common.appName")} v{Constants.expoConfig?.version ?? "1.0.0"} ·{" "}
          {API_MODE === "mock" ? t("common.demoOffline") : t("common.connected")}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { paddingBottom: spacing.xl },
  section: { paddingHorizontal: spacing.md, marginTop: spacing.md },
  sectionLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.textSecondary,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    marginBottom: spacing.sm,
  },
  group: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  langRow: { padding: spacing.md },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rowIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: colors.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  rowIconDanger: { backgroundColor: "#FEE2E2" },
  rowLabel: { flex: 1, fontSize: 16, color: colors.text },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
  },
  statusMeta: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.textTertiary,
  },
  statusDotOk: { backgroundColor: colors.accent },
  version: {
    fontSize: 12,
    color: colors.textTertiary,
    textAlign: "center",
    marginTop: spacing.lg,
    paddingHorizontal: spacing.md,
  },
});
