import React from "react";
import { FlatList, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { getApi } from "../../api";
import { useI18n } from "../../i18n";
import { colors, spacing } from "../../theme";
import { PrimaryButton, EmptyState, LoadingState, ErrorState, ScreenHeader } from "../../components/ui";
import { RepairRequestCard } from "../../components/cards";

export default function Requests() {
  const router = useRouter();
  const { t } = useI18n();
  const query = useQuery({ queryKey: ["requests"], queryFn: () => getApi().listRequests() });

  const active = (query.data ?? []).filter((r) => !["closed", "cancelled"].includes(r.status));

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScreenHeader title={t("requests.title")} />
      {query.isLoading ? (
        <LoadingState message={t("requests.loading")} />
      ) : query.isError ? (
        <ErrorState message={(query.error as Error).message} onRetry={() => query.refetch()} />
      ) : active.length === 0 ? (
        <EmptyState
          icon="clipboard-outline"
          title={t("requests.emptyTitle")}
          message={t("requests.emptyMessage")}
          action={
            <PrimaryButton
              title={t("requests.startRequest")}
              onPress={() => router.push("/request/new")}
              style={{ minWidth: 240 }}
            />
          }
        />
      ) : (
        <FlatList
          data={active}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ padding: spacing.md, paddingTop: 0 }}
          refreshing={query.isRefetching}
          onRefresh={() => query.refetch()}
          renderItem={({ item }) => (
            <RepairRequestCard request={item} onPress={() => router.push(`/request/${item.id}`)} />
          )}
          ListFooterComponent={
            <PrimaryButton
              title={t("requests.newRequest")}
              onPress={() => router.push("/request/new")}
              style={{ marginTop: spacing.md }}
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
});
