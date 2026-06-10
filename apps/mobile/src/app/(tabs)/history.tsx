import React, { useState } from "react";
import { View, FlatList, ScrollView, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { REPAIR_CATEGORIES, REQUEST_STATUSES } from "@repairquote/shared";
import { getApi } from "../../api";
import { useI18n } from "../../i18n";
import { colors, spacing } from "../../theme";
import { EmptyState, LoadingState, ErrorState, ScreenHeader } from "../../components/ui";
import { SegmentedControl } from "../../components/forms";
import { RepairRequestCard } from "../../components/cards";

export default function History() {
  const router = useRouter();
  const { t, labels } = useI18n();
  const [propertyId, setPropertyId] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const propertiesQuery = useQuery({ queryKey: ["properties"], queryFn: () => getApi().listProperties() });
  const requestsQuery = useQuery({ queryKey: ["requests"], queryFn: () => getApi().listRequests() });

  const filtered = (requestsQuery.data ?? []).filter(
    (r) =>
      (!propertyId || r.property_id === propertyId) &&
      (!category || r.repair_category === category) &&
      (!status || r.status === status),
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScreenHeader title={t("history.title")} />

      <View style={styles.filters}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          <SegmentedControl
            options={[
              { value: "__all__", label: t("history.allProperties") },
              ...(propertiesQuery.data ?? []).map((p) => ({ value: p.id, label: p.property_name })),
            ]}
            value={propertyId ?? "__all__"}
            onChange={(v) => setPropertyId(v === "__all__" ? null : v)}
          />
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          <SegmentedControl
            options={[
              { value: "__all__", label: t("history.allCategories") },
              ...REPAIR_CATEGORIES.map((c) => ({
                value: c as string,
                label: labels.repairCategory[c],
              })),
            ]}
            value={category ?? "__all__"}
            onChange={(v) => setCategory(v === "__all__" ? null : v)}
          />
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          <SegmentedControl
            options={[
              { value: "__all__", label: t("history.allStatuses") },
              ...REQUEST_STATUSES.map((s) => ({
                value: s as string,
                label: labels.requestStatus[s],
              })),
            ]}
            value={status ?? "__all__"}
            onChange={(v) => setStatus(v === "__all__" ? null : v)}
          />
        </ScrollView>
      </View>

      {requestsQuery.isLoading ? (
        <LoadingState message={t("history.loading")} />
      ) : requestsQuery.isError ? (
        <ErrorState message={(requestsQuery.error as Error).message} onRetry={() => requestsQuery.refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="time-outline"
          title={t("history.emptyTitle")}
          message={t("history.emptyMessage")}
        />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ padding: spacing.md, paddingTop: 0 }}
          refreshing={requestsQuery.isRefetching}
          onRefresh={() => requestsQuery.refetch()}
          renderItem={({ item }) => (
            <RepairRequestCard request={item} onPress={() => router.push(`/request/${item.id}`)} />
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  filters: { paddingHorizontal: spacing.md },
  filterRow: { gap: spacing.sm, paddingVertical: spacing.xs },
});
