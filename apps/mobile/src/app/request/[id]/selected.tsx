import React, { useState } from "react";
import { ScrollView, View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { getApi } from "../../../api";
import { colors, spacing, typography } from "../../../theme";
import {
  AppHeader, PrimaryButton, Card, LoadingState, ErrorState, EmptyState,
} from "../../../components/ui";

const CHECKLIST = [
  "Confirm final price before work starts",
  "Confirm arrival window",
  "Share the exact address only after choosing",
  "Ask about license/insurance if the job needs it",
  "Keep photos and messages for your records",
];

export default function SelectedVendor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [checked, setChecked] = useState<Set<number>>(new Set());

  const quotesQuery = useQuery({
    queryKey: ["quotes", id],
    queryFn: () => getApi().listQuotes(id!),
    enabled: !!id,
  });

  const selected = (quotesQuery.data ?? []).find((q) => q.status === "selected");

  if (quotesQuery.isLoading) return <Screen><LoadingState /></Screen>;
  if (quotesQuery.isError) {
    return <Screen><ErrorState message={(quotesQuery.error as Error).message} onRetry={() => quotesQuery.refetch()} /></Screen>;
  }
  if (!selected) {
    return (
      <Screen>
        <EmptyState
          icon="person-outline"
          title="No vendor selected yet"
          message="Pick a vendor from the quote comparison."
          action={<PrimaryButton title="View quotes" onPress={() => router.push(`/request/${id}/quotes`)} style={{ minWidth: 200 }} />}
        />
      </Screen>
    );
  }

  const vendor = selected.vendor;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Card>
          <View style={styles.rowBetween}>
            <Text style={typography.heading}>{vendor?.name ?? "Selected vendor"}</Text>
            <Ionicons name="checkmark-circle" size={26} color={colors.accent} />
          </View>
          <Text style={[typography.title, { color: colors.primary, marginTop: spacing.sm }]}>
            {selected.quote_min != null && selected.quote_max != null
              ? `$${selected.quote_min} – $${selected.quote_max}`
              : selected.quote_amount != null
                ? `$${selected.quote_amount}`
                : "Quote TBD"}
          </Text>
          {selected.availability && (
            <Text style={[typography.secondary, { marginTop: 4 }]}>
              <Ionicons name="calendar-outline" size={14} /> {selected.availability}
            </Text>
          )}
          {selected.conditions && (
            <Text style={[typography.small, { marginTop: spacing.sm }]}>Conditions: {selected.conditions}</Text>
          )}
        </Card>

        <Card style={{ marginTop: spacing.md }}>
          <Text style={typography.heading}>Contact</Text>
          {vendor?.phone && <ContactRow icon="call-outline" value={vendor.phone} />}
          {vendor?.email && <ContactRow icon="mail-outline" value={vendor.email} />}
          {vendor?.website && <ContactRow icon="globe-outline" value={vendor.website} />}
          {!vendor?.phone && !vendor?.email && !vendor?.website && (
            <Text style={[typography.secondary, { marginTop: spacing.sm }]}>
              No public contact info — reply through the channel you used for outreach.
            </Text>
          )}
        </Card>

        <Card style={{ marginTop: spacing.md }}>
          <Text style={typography.heading}>Next steps</Text>
          {CHECKLIST.map((item, i) => {
            const done = checked.has(i);
            return (
              <TouchableOpacity
                key={i}
                style={styles.checkRow}
                onPress={() =>
                  setChecked((prev) => {
                    const next = new Set(prev);
                    if (next.has(i)) next.delete(i);
                    else next.add(i);
                    return next;
                  })
                }
              >
                <Ionicons
                  name={done ? "checkbox" : "square-outline"}
                  size={22}
                  color={done ? colors.accent : colors.textSecondary}
                />
                <Text style={[typography.body, { flex: 1 }, done ? styles.checkedText : null]}>{item}</Text>
              </TouchableOpacity>
            );
          })}
        </Card>

        <PrimaryButton
          title="Back to request"
          onPress={() => router.push(`/request/${id}`)}
          style={{ marginTop: spacing.lg }}
        />
      </ScrollView>
    </Screen>
  );
}

function Screen({ children }: { children: React.ReactNode }) {
  return (
    <SafeAreaView style={styles.container}>
      <AppHeader title="Selected vendor" />
      {children}
    </SafeAreaView>
  );
}

function ContactRow({ icon, value }: { icon: keyof typeof Ionicons.glyphMap; value: string }) {
  return (
    <View style={styles.contactRow}>
      <Ionicons name={icon} size={18} color={colors.primary} />
      <Text style={typography.body}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  contactRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.sm },
  checkRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.md },
  checkedText: { textDecorationLine: "line-through", color: colors.textSecondary },
});
