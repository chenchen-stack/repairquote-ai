import React, { useEffect, useRef, useState } from "react";
import { ScrollView, View, Text, StyleSheet } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { REPAIR_CATEGORY_LABELS, URGENCY_LABELS, type RepairCategory, type UrgencyLevel } from "@repairquote/shared";
import { getApi } from "../../../api";
import { colors, spacing, typography } from "../../../theme";
import { AppHeader, PrimaryButton, SecondaryButton, Card, LoadingState, ErrorState } from "../../../components/ui";
import { FormField } from "../../../components/forms";

/**
 * AI Review — shows the structured analysis. Everything is editable:
 * the user always has the final say over AI output.
 */
export default function AiReview() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const structuredOnce = useRef(false);
  const [editing, setEditing] = useState(false);
  const [summary, setSummary] = useState("");
  const [vendorType, setVendorType] = useState("");
  const [saving, setSaving] = useState(false);

  const requestQuery = useQuery({
    queryKey: ["request", id],
    queryFn: () => getApi().getRequest(id!),
    enabled: !!id,
  });

  const structure = useQuery({
    queryKey: ["structure", id],
    queryFn: () => getApi().aiStructure(id!),
    enabled: !!id && requestQuery.isSuccess && !structuredOnce.current &&
      (requestQuery.data?.status === "submitted" || !requestQuery.data?.ai_issue_summary),
  });

  useEffect(() => {
    if (structure.isSuccess) {
      structuredOnce.current = true;
      queryClient.invalidateQueries({ queryKey: ["request", id] });
      queryClient.invalidateQueries({ queryKey: ["requests"] });
    }
  }, [structure.isSuccess, queryClient, id]);

  const request = requestQuery.data;
  const isAnalyzing = structure.isFetching || (requestQuery.isSuccess && !request?.ai_issue_summary && !structure.isError);

  useEffect(() => {
    if (request?.ai_issue_summary) {
      setSummary(request.ai_issue_summary);
      setVendorType(request.ai_suggested_vendor_type ?? "");
    }
  }, [request?.ai_issue_summary, request?.ai_suggested_vendor_type]);

  if (requestQuery.isLoading) {
    return <Screen><LoadingState message="Loading request..." /></Screen>;
  }
  if (requestQuery.isError || !request) {
    return (
      <Screen>
        <ErrorState message={(requestQuery.error as Error)?.message} onRetry={() => requestQuery.refetch()} />
      </Screen>
    );
  }
  if (isAnalyzing) {
    return <Screen><LoadingState message="AI is analyzing your repair request..." /></Screen>;
  }
  if (structure.isError && !request.ai_issue_summary) {
    return (
      <Screen>
        <ErrorState message={(structure.error as Error)?.message} onRetry={() => structure.refetch()} />
      </Screen>
    );
  }

  const saveEdits = async () => {
    setSaving(true);
    try {
      await getApi().updateRequest(id!, {
        ai_issue_summary: summary,
        ai_suggested_vendor_type: vendorType,
      });
      await queryClient.invalidateQueries({ queryKey: ["request", id] });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={{ marginBottom: spacing.md }}>
          <Text style={typography.small}>AI-structured summary — review and edit before searching vendors</Text>

          <Row label="Category" value={REPAIR_CATEGORY_LABELS[request.repair_category as RepairCategory]} />
          <Row label="Urgency" value={URGENCY_LABELS[request.urgency as UrgencyLevel]} />

          {editing ? (
            <View style={{ marginTop: spacing.md }}>
              <FormField label="Issue summary" value={summary} onChangeText={setSummary} multiline />
              <FormField label="Suggested vendor type" value={vendorType} onChangeText={setVendorType} />
              <PrimaryButton title="Save changes" onPress={saveEdits} loading={saving} />
            </View>
          ) : (
            <>
              <Row label="Issue summary" value={request.ai_issue_summary ?? "—"} />
              <Row label="Suggested vendor" value={request.ai_suggested_vendor_type ?? "—"} />
              <Row label="Search terms" value={request.ai_search_terms.join(", ") || "—"} />
            </>
          )}
        </Card>

        {request.ai_missing_details.length > 0 && (
          <Card style={[styles.noticeCard, { backgroundColor: "#E0F2FE" }]}>
            <Ionicons name="help-circle-outline" size={20} color="#0369A1" />
            <View style={{ flex: 1 }}>
              <Text style={[typography.secondary, { fontWeight: "700", color: "#0369A1" }]}>Missing details</Text>
              {request.ai_missing_details.map((d, i) => (
                <Text key={i} style={[typography.small, { marginTop: 4 }]}>• {d}</Text>
              ))}
            </View>
          </Card>
        )}

        {request.ai_risk_flags.length > 0 && (
          <Card style={[styles.noticeCard, { backgroundColor: "#FEF3C7" }]}>
            <Ionicons name="warning-outline" size={20} color="#92400E" />
            <View style={{ flex: 1 }}>
              <Text style={[typography.secondary, { fontWeight: "700", color: "#92400E" }]}>Things to be aware of</Text>
              {request.ai_risk_flags.map((f, i) => (
                <Text key={i} style={[typography.small, { marginTop: 4 }]}>• {f}</Text>
              ))}
            </View>
          </Card>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <SecondaryButton title={editing ? "Cancel edit" : "Edit details"} onPress={() => setEditing(!editing)} style={{ flex: 1 }} />
        <PrimaryButton
          title="Confirm & search vendors"
          onPress={() => router.push(`/request/${id}/vendors`)}
          style={{ flex: 2 }}
          disabled={editing}
        />
      </View>
    </Screen>
  );
}

function Screen({ children }: { children: React.ReactNode }) {
  return (
    <SafeAreaView style={styles.container}>
      <AppHeader title="AI Review" />
      {children}
    </SafeAreaView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ marginTop: spacing.md }}>
      <Text style={typography.small}>{label}</Text>
      <Text style={[typography.body, { marginTop: 2 }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  noticeCard: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.md },
  footer: { flexDirection: "row", gap: spacing.sm, padding: spacing.md },
});
