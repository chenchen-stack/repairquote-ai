import React from "react";
import { FlatList, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { getApi } from "../../api";
import { useI18n } from "../../i18n";
import { colors, spacing } from "../../theme";
import { PrimaryButton, EmptyState, LoadingState, ErrorState, ScreenHeader } from "../../components/ui";
import { PropertyCard } from "../../components/cards";

export default function Properties() {
  const router = useRouter();
  const { t } = useI18n();
  const query = useQuery({ queryKey: ["properties"], queryFn: () => getApi().listProperties() });

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScreenHeader title={t("properties.title")} />
      {query.isLoading ? (
        <LoadingState message={t("properties.loading")} />
      ) : query.isError ? (
        <ErrorState message={(query.error as Error).message} onRetry={() => query.refetch()} />
      ) : (query.data ?? []).length === 0 ? (
        <EmptyState
          icon="business-outline"
          title={t("properties.emptyTitle")}
          message={t("properties.emptyMessage")}
          action={
            <PrimaryButton
              title={t("properties.addProperty")}
              onPress={() => router.push("/property/new")}
              style={{ minWidth: 200 }}
            />
          }
        />
      ) : (
        <FlatList
          data={query.data}
          keyExtractor={(p) => p.id}
          contentContainerStyle={{ padding: spacing.md, paddingTop: 0 }}
          refreshing={query.isRefetching}
          onRefresh={() => query.refetch()}
          renderItem={({ item }) => (
            <PropertyCard property={item} onPress={() => router.push(`/property/${item.id}`)} />
          )}
          ListFooterComponent={
            <PrimaryButton
              title={t("properties.addProperty")}
              onPress={() => router.push("/property/new")}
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
