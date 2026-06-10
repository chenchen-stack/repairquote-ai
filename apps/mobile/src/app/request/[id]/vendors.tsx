import React, { useMemo, useState } from "react";
import { FlatList, View, Text, ScrollView, StyleSheet } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { RepairCategory, VendorDTO } from "@repairquote/shared";
import { getApi } from "../../../api";
import { colors, spacing, typography } from "../../../theme";
import { AppHeader, PrimaryButton, LoadingState, ErrorState, EmptyState } from "../../../components/ui";
import { SegmentedControl } from "../../../components/forms";
import { VendorCard } from "../../../components/cards";

type SortBy = "rating" | "distance";

export default function Vendors() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [sortBy, setSortBy] = useState<SortBy>("rating");
  const [filterHasPhone, setFilterHasPhone] = useState<"all" | "phone" | "email">("all");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestQuery = useQuery({
    queryKey: ["request", id],
    queryFn: () => getApi().getRequest(id!),
    enabled: !!id,
  });

  const searchQuery = useQuery({
    queryKey: ["vendorSearch", id],
    enabled: !!id && requestQuery.isSuccess,
    queryFn: async () => {
      const request = requestQuery.data!;
      return getApi().searchVendors({
        repair_request_id: request.id,
        category: request.repair_category as RepairCategory,
        search_terms: request.ai_search_terms,
        city: request.property?.city ?? "",
        state: request.property?.state ?? "",
        zip: request.property?.zip,
        latitude: request.property?.latitude,
        longitude: request.property?.longitude,
        radius_miles: 25,
      });
    },
  });

  const vendors = useMemo(() => {
    let list: VendorDTO[] = [...(searchQuery.data?.vendors ?? [])];
    if (filterHasPhone === "phone") list = list.filter((v) => v.phone);
    if (filterHasPhone === "email") list = list.filter((v) => v.email);
    list.sort((a, b) =>
      sortBy === "rating"
        ? (b.rating ?? 0) - (a.rating ?? 0)
        : (a.distance_miles ?? 999) - (b.distance_miles ?? 999)
    );
    return list;
  }, [searchQuery.data, sortBy, filterHasPhone]);

  const toggle = (vendorId: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(vendorId)) next.delete(vendorId);
      else if (next.size < 5) next.add(vendorId);
      return next;
    });
  };

  const generateDrafts = async () => {
    if (selected.size === 0) return;
    setGenerating(true);
    setError(null);
    try {
      const api = getApi();
      const ids = Array.from(selected);
      await api.selectVendors(id!, ids);
      await api.aiGenerateOutreach(id!, ids, "sms_draft");
      await queryClient.invalidateQueries({ queryKey: ["request", id] });
      await queryClient.invalidateQueries({ queryKey: ["outreach", id] });
      router.push(`/request/${id}/outreach`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <AppHeader title="Vendor candidates" />

      {searchQuery.isLoading || requestQuery.isLoading ? (
        <LoadingState message="Searching for nearby service providers..." />
      ) : searchQuery.isError ? (
        <ErrorState message={(searchQuery.error as Error).message} onRetry={() => searchQuery.refetch()} />
      ) : vendors.length === 0 ? (
        <EmptyState
          icon="search-outline"
          title="No vendors found"
          message="Try a different category or check back later."
        />
      ) : (
        <>
          <View style={{ paddingHorizontal: spacing.md }}>
            <Text style={[typography.small, { marginBottom: spacing.sm }]}>
              {searchQuery.data?.disclaimer}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm, paddingBottom: spacing.sm }}>
              <SegmentedControl
                options={[
                  { value: "rating" as const, label: "Top rated" },
                  { value: "distance" as const, label: "Nearest" },
                ]}
                value={sortBy}
                onChange={setSortBy}
              />
              <SegmentedControl
                options={[
                  { value: "all" as const, label: "All" },
                  { value: "phone" as const, label: "Has phone" },
                  { value: "email" as const, label: "Has email" },
                ]}
                value={filterHasPhone}
                onChange={setFilterHasPhone}
              />
            </ScrollView>
          </View>

          <FlatList
            data={vendors}
            keyExtractor={(v) => v.id}
            contentContainerStyle={{ padding: spacing.md, paddingTop: 0 }}
            renderItem={({ item }) => (
              <VendorCard vendor={item} selected={selected.has(item.id)} onToggle={() => toggle(item.id)} />
            )}
          />

          <View style={styles.footer}>
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Text style={[typography.small, { textAlign: "center", marginBottom: spacing.sm }]}>
              Select up to 5 vendors. Drafts are generated for your review — nothing is sent automatically.
            </Text>
            <PrimaryButton
              title={selected.size > 0 ? `Generate outreach drafts (${selected.size})` : "Select vendors to continue"}
              onPress={generateDrafts}
              disabled={selected.size === 0}
              loading={generating}
            />
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  footer: { padding: spacing.md, backgroundColor: colors.background },
  error: { color: colors.error, textAlign: "center", marginBottom: spacing.sm },
});
