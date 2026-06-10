import React from "react";
import { ScrollView, View, Text, Image, Alert, StyleSheet } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  REPAIR_CATEGORY_LABELS, URGENCY_LABELS, REQUEST_STATUS_LABELS,
  type RepairCategory, type UrgencyLevel, type RequestStatus,
} from "@repairquote/shared";
import { getApi } from "../../../api";
import { colors, radius, spacing, typography } from "../../../theme";
import {
  AppHeader, PrimaryButton, SecondaryButton, Card,
  LoadingState, ErrorState, StatusBadge,
} from "../../../components/ui";
import { Timeline } from "../../../components/Timeline";

/** Request Detail — status timeline and jump-off points to each stage. */
export default function RequestDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["request", id],
    queryFn: () => getApi().getRequest(id!),
    enabled: !!id,
  });

  if (query.isLoading) return <Screen><LoadingState /></Screen>;
  if (query.isError || !query.data) {
    return <Screen><ErrorState message={(query.error as Error)?.message} onRetry={() => query.refetch()} /></Screen>;
  }
  const request = query.data;
  const status = request.status as RequestStatus;

  // Primary next action depends on where the request is in its lifecycle.
  const nextAction = (() => {
    switch (status) {
      case "submitted": return { label: "Run AI analysis", href: `/request/${id}/ai-review` };
      case "structured": return { label: "Search vendors", href: `/request/${id}/vendors` };
      case "vendors_found": return { label: "Select vendors & draft outreach", href: `/request/${id}/vendors` };
      case "outreach_drafted":
      case "outreach_in_progress": return { label: "View outreach drafts", href: `/request/${id}/outreach` };
      case "replies_received": return { label: "Rank quotes", href: `/request/${id}/quotes` };
      case "quotes_ranked": return { label: "Compare quotes", href: `/request/${id}/quotes` };
      case "vendor_selected": return { label: "View selected vendor", href: `/request/${id}/selected` };
      default: return null;
    }
  })();

  const cancel = () => {
    Alert.alert("Cancel this request?", "You can't undo this.", [
      { text: "Keep request", style: "cancel" },
      {
        text: "Cancel request",
        style: "destructive",
        onPress: async () => {
          try {
            await getApi().updateRequest(id!, { status: "cancelled" });
            await queryClient.invalidateQueries({ queryKey: ["request", id] });
            await queryClient.invalidateQueries({ queryKey: ["requests"] });
          } catch (e) {
            Alert.alert("Could not cancel", (e as Error).message);
          }
        },
      },
    ]);
  };

  const close = async () => {
    try {
      await getApi().updateRequest(id!, { status: "closed" });
      await queryClient.invalidateQueries({ queryKey: ["request", id] });
      await queryClient.invalidateQueries({ queryKey: ["requests"] });
    } catch (e) {
      Alert.alert("Could not close", (e as Error).message);
    }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Card>
          <View style={styles.rowBetween}>
            <Text style={[typography.small, { fontWeight: "700", textTransform: "uppercase" }]}>
              {REPAIR_CATEGORY_LABELS[request.repair_category as RepairCategory]}
            </Text>
            <StatusBadge status={status} label={REQUEST_STATUS_LABELS[status]} />
          </View>
          <Text style={[typography.body, { marginTop: spacing.sm }]}>
            {request.ai_issue_summary ?? request.problem_description}
          </Text>
          <Text style={[typography.small, { marginTop: spacing.sm }]}>
            {request.property?.property_name} · {request.property?.city}, {request.property?.state} ·
            Urgency: {URGENCY_LABELS[request.urgency as UrgencyLevel]}
          </Text>
          {(request.photos ?? []).length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: spacing.sm }}>
              {request.photos!.map((p) => (
                <Image key={p.id} source={{ uri: p.file_url }} style={styles.photo} />
              ))}
            </ScrollView>
          )}
        </Card>

        {nextAction && (
          <PrimaryButton
            title={nextAction.label}
            onPress={() => router.push(nextAction.href)}
            style={{ marginTop: spacing.md }}
          />
        )}

        <Card style={{ marginTop: spacing.md }}>
          <Text style={[typography.heading, { marginBottom: spacing.md }]}>Progress</Text>
          <Timeline currentStatus={status} />
        </Card>

        <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
          {!["closed", "cancelled", "submitted", "structured"].includes(status) && (
            <SecondaryButton title="Outreach drafts" onPress={() => router.push(`/request/${id}/outreach`)} />
          )}
          {["replies_received", "quotes_ranked", "vendor_selected"].includes(status) && (
            <SecondaryButton title="Quotes" onPress={() => router.push(`/request/${id}/quotes`)} />
          )}
          {status === "vendor_selected" && (
            <PrimaryButton title="Mark job as done (close request)" onPress={close} />
          )}
          {!["closed", "cancelled"].includes(status) && (
            <SecondaryButton title="Cancel request" onPress={cancel} />
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}

function Screen({ children }: { children: React.ReactNode }) {
  return (
    <SafeAreaView style={styles.container}>
      <AppHeader title="Repair request" />
      {children}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  photo: { width: 72, height: 72, borderRadius: radius.sm, marginRight: spacing.sm },
});
