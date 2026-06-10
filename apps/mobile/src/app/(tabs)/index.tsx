import React from "react";
import { ScrollView, View, Text, RefreshControl, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { getApi } from "../../api";
import { useAuth } from "../../stores/auth";
import { greetingKey, useI18n } from "../../i18n";
import { colors, spacing, radius } from "../../theme";
import { PrimaryButton, SecondaryButton, Card, LoadingState, ErrorState, ScreenHeader } from "../../components/ui";
import { RepairRequestCard, PropertyCard } from "../../components/cards";

export default function Home() {
  const router = useRouter();
  const user = useAuth((s) => s.user);
  const { t } = useI18n();

  const requestsQuery = useQuery({ queryKey: ["requests"], queryFn: () => getApi().listRequests() });
  const propertiesQuery = useQuery({ queryKey: ["properties"], queryFn: () => getApi().listProperties() });

  if (requestsQuery.isLoading || propertiesQuery.isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <LoadingState message={t("home.loadingDashboard")} />
      </SafeAreaView>
    );
  }
  if (requestsQuery.isError) {
    return (
      <SafeAreaView style={styles.container}>
        <ErrorState message={(requestsQuery.error as Error).message} onRetry={() => requestsQuery.refetch()} />
      </SafeAreaView>
    );
  }

  const requests = requestsQuery.data ?? [];
  const properties = propertiesQuery.data ?? [];
  const active = requests.filter((r) => !["closed", "cancelled"].includes(r.status));
  const withQuotes = requests.filter((r) => ["quotes_ranked", "vendor_selected"].includes(r.status));
  const firstName = user?.full_name.split(" ")[0] ?? "";
  const hour = new Date().getHours();

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={requestsQuery.isRefetching}
            onRefresh={() => { requestsQuery.refetch(); propertiesQuery.refetch(); }}
            tintColor={colors.textSecondary}
          />
        }
      >
        <ScreenHeader
          title={t(greetingKey(hour), { name: firstName || "—" })}
          subtitle={t("home.subtitle")}
        />

        <View style={styles.ctaGroup}>
          <PrimaryButton
            title={t("home.ctaDesk")}
            onPress={() => router.push("/(tabs)/assistant")}
          />
          <SecondaryButton
            title={t("home.ctaForm")}
            onPress={() => router.push("/request/new")}
            style={{ marginTop: spacing.sm }}
          />
        </View>

        {active.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("home.activeRequests")}</Text>
            {active.slice(0, 3).map((r) => (
              <RepairRequestCard key={r.id} request={r} onPress={() => router.push(`/request/${r.id}`)} />
            ))}
          </View>
        )}

        {withQuotes.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("home.recentQuotes")}</Text>
            {withQuotes.slice(0, 2).map((r) => (
              <RepairRequestCard key={r.id} request={r} onPress={() => router.push(`/request/${r.id}/quotes`)} />
            ))}
          </View>
        )}

        {properties.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("home.yourProperties")}</Text>
            {properties.slice(0, 2).map((p) => (
              <PropertyCard key={p.id} property={p} onPress={() => router.push(`/property/${p.id}`)} />
            ))}
          </View>
        )}

        <Card style={styles.safetyNote}>
          <Ionicons name="information-circle-outline" size={16} color={colors.textTertiary} />
          <Text style={styles.disclaimer}>{t("home.disclaimer")}</Text>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { paddingBottom: spacing.xl },
  ctaGroup: { paddingHorizontal: spacing.md, marginBottom: spacing.sm },
  section: { paddingHorizontal: spacing.md, marginTop: spacing.lg },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.textSecondary,
    letterSpacing: 0.4,
    textTransform: "uppercase",
    marginBottom: spacing.sm,
  },
  safetyNote: {
    flexDirection: "row",
    gap: 10,
    alignItems: "flex-start",
    marginHorizontal: spacing.md,
    marginTop: spacing.lg,
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
  },
  disclaimer: { fontSize: 12, color: colors.textSecondary, flex: 1, lineHeight: 18 },
});
