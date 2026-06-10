import React, { useState } from "react";
import { FlatList, View, Text, Alert, StyleSheet } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ESTIMATE_DISCLAIMER } from "@repairquote/shared";
import { getApi } from "../../../api";
import { colors, spacing, typography } from "../../../theme";
import {
  AppHeader, PrimaryButton, SecondaryButton,
  LoadingState, ErrorState, EmptyState,
} from "../../../components/ui";
import { QuoteOptionCard } from "../../../components/cards";

export default function Quotes() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [ranking, setRanking] = useState(false);
  const [selectingId, setSelectingId] = useState<string | null>(null);

  const quotesQuery = useQuery({
    queryKey: ["quotes", id],
    queryFn: () => getApi().listQuotes(id!),
    enabled: !!id,
  });
  const outreachQuery = useQuery({
    queryKey: ["outreach", id],
    queryFn: () => getApi().listOutreach(id!),
    enabled: !!id,
  });

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["quotes", id] });
    await queryClient.invalidateQueries({ queryKey: ["request", id] });
    await queryClient.invalidateQueries({ queryKey: ["requests"] });
  };

  const rank = async () => {
    setRanking(true);
    try {
      await getApi().aiRankQuotes(id!);
      await refresh();
    } catch (e) {
      Alert.alert("Could not rank quotes", (e as Error).message);
    } finally {
      setRanking(false);
    }
  };

  const select = async (quoteId: string) => {
    setSelectingId(quoteId);
    try {
      await getApi().selectQuote(quoteId);
      await refresh();
      router.push(`/request/${id}/selected`);
    } catch (e) {
      Alert.alert("Could not select vendor", (e as Error).message);
    } finally {
      setSelectingId(null);
    }
  };

  const quotes = quotesQuery.data ?? [];
  const repliedCount = (outreachQuery.data ?? []).filter((o) => o.status === "replied").length;

  return (
    <SafeAreaView style={styles.container}>
      <AppHeader title="Quote comparison" />

      {quotesQuery.isLoading ? (
        <LoadingState message="Loading quotes..." />
      ) : quotesQuery.isError ? (
        <ErrorState message={(quotesQuery.error as Error).message} onRetry={() => quotesQuery.refetch()} />
      ) : quotes.length === 0 ? (
        <EmptyState
          icon="podium-outline"
          title="No ranked quotes yet"
          message={
            repliedCount > 0
              ? `You have ${repliedCount} parsed ${repliedCount === 1 ? "reply" : "replies"}. Rank them to see your Top 3.`
              : "Paste and parse vendor replies first, then rank the quotes."
          }
          action={
            repliedCount > 0 ? (
              <PrimaryButton title="Rank quotes with AI" onPress={rank} loading={ranking} style={{ minWidth: 220 }} />
            ) : (
              <SecondaryButton title="Go to outreach" onPress={() => router.push(`/request/${id}/outreach`)} style={{ minWidth: 220 }} />
            )
          }
        />
      ) : (
        <FlatList
          data={quotes}
          keyExtractor={(q) => q.id}
          contentContainerStyle={{ padding: spacing.md }}
          refreshing={quotesQuery.isRefetching}
          onRefresh={() => quotesQuery.refetch()}
          ListHeaderComponent={
            <>
              <Text style={[typography.secondary, { marginBottom: spacing.md }]}>
                Ranked by price (35%), availability (25%), rating (15%), distance (15%)
                and response speed (10%). {ESTIMATE_DISCLAIMER}
              </Text>
            </>
          }
          renderItem={({ item, index }) => (
            <QuoteOptionCard
              quote={item}
              rank={index + 1}
              onSelect={() => select(item.id)}
              selecting={selectingId === item.id}
            />
          )}
          ListFooterComponent={
            <View style={{ gap: spacing.sm, marginTop: spacing.sm }}>
              <SecondaryButton title="Re-rank with latest replies" onPress={rank} loading={ranking} />
              <SecondaryButton title="Contact more vendors" onPress={() => router.push(`/request/${id}/vendors`)} />
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
});
