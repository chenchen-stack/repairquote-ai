import React, { useEffect, useState } from "react";
import { ScrollView, View, Text, Alert, StyleSheet } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getApi } from "../../../../api";
import { colors, spacing, typography } from "../../../../theme";
import {
  AppHeader, PrimaryButton, SecondaryButton, Card,
  LoadingState, ErrorState, ConfidenceBadge,
} from "../../../../components/ui";
import { FormField } from "../../../../components/forms";

/**
 * Reply Capture — paste a vendor's reply, run AI parsing, review and
 * manually correct the parsed quote if the AI is unsure.
 */
export default function ReplyCapture() {
  const { id, outreachId } = useLocalSearchParams<{ id: string; outreachId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [rawReply, setRawReply] = useState("");
  const [notes, setNotes] = useState("");
  const [parsing, setParsing] = useState(false);
  const [correcting, setCorrecting] = useState(false);
  const [amount, setAmount] = useState("");
  const [availability, setAvailability] = useState("");
  const [saving, setSaving] = useState(false);

  const query = useQuery({
    queryKey: ["outreach", id],
    queryFn: () => getApi().listOutreach(id!),
    enabled: !!id,
  });
  const message = query.data?.find((m) => m.id === outreachId);

  useEffect(() => {
    if (message?.raw_reply) setRawReply(message.raw_reply);
  }, [message?.raw_reply]);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["outreach", id] });
    await queryClient.invalidateQueries({ queryKey: ["request", id] });
  };

  const submitAndParse = async () => {
    if (rawReply.trim().length === 0) {
      Alert.alert("Paste a reply first", "Copy the vendor's reply from your messages and paste it here.");
      return;
    }
    setParsing(true);
    try {
      const api = getApi();
      await api.pasteReply(outreachId!, { raw_reply: rawReply.trim(), notes: notes.trim() || null });
      await api.aiParseReply(outreachId!);
      await refresh();
    } catch (e) {
      Alert.alert("Could not parse reply", (e as Error).message);
    } finally {
      setParsing(false);
    }
  };

  const saveCorrection = async () => {
    setSaving(true);
    try {
      await getApi().patchParsed(outreachId!, {
        parsed_quote_amount: amount ? Number(amount) : null,
        parsed_availability: availability || null,
      });
      await refresh();
      setCorrecting(false);
    } catch (e) {
      Alert.alert("Could not save", (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  if (query.isLoading) return <Screen><LoadingState /></Screen>;
  if (query.isError || !message) {
    return <Screen><ErrorState message="Outreach message not found" onRetry={() => query.refetch()} /></Screen>;
  }

  const parsed = message.status === "replied";

  return (
    <Screen vendorName={message.vendor?.name}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <FormField
          label="Vendor's reply"
          value={rawReply}
          onChangeText={setRawReply}
          placeholder={'e.g. "Sounds like a P-trap leak, usually $150-$250. I could come Friday afternoon."'}
          multiline
        />
        <FormField label="Notes" value={notes} onChangeText={setNotes} placeholder="Anything else worth remembering" optional />
        <PrimaryButton
          title={parsed ? "Re-parse reply" : "Save & parse with AI"}
          onPress={submitAndParse}
          loading={parsing}
        />

        {parsed && (
          <Card style={{ marginTop: spacing.lg }}>
            <View style={styles.rowBetween}>
              <Text style={typography.heading}>Parsed quote</Text>
              <ConfidenceBadge score={message.confidence_score} />
            </View>

            {message.parsed_declined ? (
              <View style={styles.declinedBox}>
                <Ionicons name="close-circle" size={18} color={colors.error} />
                <Text style={[typography.body, { color: colors.error }]}>Vendor declined this job.</Text>
              </View>
            ) : (
              <>
                <ParsedRow label="Quote" value={
                  message.parsed_quote_min != null && message.parsed_quote_max != null
                    ? `$${message.parsed_quote_min} – $${message.parsed_quote_max}`
                    : message.parsed_quote_amount != null
                      ? `$${message.parsed_quote_amount}`
                      : "Not detected"
                } />
                <ParsedRow label="Availability" value={message.parsed_availability ?? "Not detected"} />
                <ParsedRow label="Conditions" value={message.parsed_conditions ?? "None mentioned"} />
                {message.parsed_needs_more_info && (
                  <ParsedRow label="Note" value="Vendor asked for more details/photos before quoting." />
                )}
              </>
            )}

            {(message.confidence_score ?? 1) < 0.6 && !correcting && (
              <SecondaryButton
                title="Correct manually"
                onPress={() => {
                  setAmount(message.parsed_quote_amount?.toString() ?? "");
                  setAvailability(message.parsed_availability ?? "");
                  setCorrecting(true);
                }}
                style={{ marginTop: spacing.md }}
              />
            )}

            {correcting && (
              <View style={{ marginTop: spacing.md }}>
                <FormField label="Quote amount ($)" value={amount} onChangeText={setAmount} keyboardType="number-pad" />
                <FormField label="Availability" value={availability} onChangeText={setAvailability} placeholder="e.g. Friday 3pm" />
                <PrimaryButton title="Save correction" onPress={saveCorrection} loading={saving} />
              </View>
            )}
          </Card>
        )}

        {parsed && (
          <PrimaryButton
            title="Compare all quotes"
            onPress={() => router.push(`/request/${id}/quotes`)}
            style={{ marginTop: spacing.lg }}
          />
        )}
      </ScrollView>
    </Screen>
  );
}

function Screen({ children, vendorName }: { children: React.ReactNode; vendorName?: string }) {
  return (
    <SafeAreaView style={styles.container}>
      <AppHeader title={vendorName ? `Reply — ${vendorName}` : "Vendor reply"} />
      {children}
    </SafeAreaView>
  );
}

function ParsedRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ marginTop: spacing.sm }}>
      <Text style={typography.small}>{label}</Text>
      <Text style={typography.body}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  declinedBox: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: spacing.md },
});
