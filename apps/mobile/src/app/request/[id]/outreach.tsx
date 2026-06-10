import React, { useState } from "react";
import {
  FlatList, View, Text, TextInput, TouchableOpacity, Alert, StyleSheet,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { OutreachMessageDTO } from "@repairquote/shared";
import { getApi } from "../../../api";
import { colors, radius, spacing, typography } from "../../../theme";
import { AppHeader, PrimaryButton, LoadingState, ErrorState, EmptyState } from "../../../components/ui";
import { OutreachDraftCard } from "../../../components/cards";

export default function Outreach() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");

  const query = useQuery({
    queryKey: ["outreach", id],
    queryFn: () => getApi().listOutreach(id!),
    enabled: !!id,
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["outreach", id] });
    queryClient.invalidateQueries({ queryKey: ["request", id] });
    queryClient.invalidateQueries({ queryKey: ["requests"] });
  };

  const copy = async (message: OutreachMessageDTO) => {
    await Clipboard.setStringAsync(message.message_body);
    Alert.alert("Copied", "Draft copied. Paste it into your SMS or email app and send it yourself.");
  };

  const saveEdit = async (messageId: string) => {
    try {
      await getApi().updateOutreach(messageId, { message_body: editText });
      setEditingId(null);
      refresh();
    } catch (e) {
      Alert.alert("Could not save", (e as Error).message);
    }
  };

  const markSent = async (messageId: string) => {
    try {
      await getApi().markSent(messageId);
      refresh();
    } catch (e) {
      Alert.alert("Could not update", (e as Error).message);
    }
  };

  const drafts = query.data ?? [];
  const anyReplied = drafts.some((d) => d.status === "replied");

  return (
    <SafeAreaView style={styles.container}>
      <AppHeader title="Outreach drafts" />

      {query.isLoading ? (
        <LoadingState message="Loading drafts..." />
      ) : query.isError ? (
        <ErrorState message={(query.error as Error).message} onRetry={() => query.refetch()} />
      ) : drafts.length === 0 ? (
        <EmptyState
          icon="chatbubbles-outline"
          title="No drafts yet"
          message="Select vendors first, then generate outreach drafts."
        />
      ) : (
        <FlatList
          data={drafts}
          keyExtractor={(d) => d.id}
          contentContainerStyle={{ padding: spacing.md }}
          refreshing={query.isRefetching}
          onRefresh={() => query.refetch()}
          ListHeaderComponent={
            <View style={styles.banner}>
              <Ionicons name="hand-left-outline" size={18} color="#0369A1" />
              <Text style={[typography.small, { flex: 1, color: "#0C4A6E" }]}>
                Live SMS is disabled in this build. Copy each draft and send it manually,
                then mark it as sent and paste the reply when it arrives.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <OutreachDraftCard outreach={item}>
              {editingId === item.id ? (
                <View style={{ marginTop: spacing.sm }}>
                  <TextInput
                    style={styles.editInput}
                    value={editText}
                    onChangeText={setEditText}
                    multiline
                  />
                  <View style={styles.actionRow}>
                    <ActionButton icon="checkmark" label="Save" onPress={() => saveEdit(item.id)} />
                    <ActionButton icon="close" label="Cancel" onPress={() => setEditingId(null)} />
                  </View>
                </View>
              ) : (
                <View style={styles.actionRow}>
                  <ActionButton icon="copy-outline" label="Copy" onPress={() => copy(item)} />
                  {item.status === "draft" && (
                    <>
                      <ActionButton
                        icon="create-outline"
                        label="Edit"
                        onPress={() => { setEditingId(item.id); setEditText(item.message_body); }}
                      />
                      <ActionButton icon="paper-plane-outline" label="Mark sent" onPress={() => markSent(item.id)} />
                    </>
                  )}
                  {(item.status === "manually_sent" || item.status === "replied") && (
                    <ActionButton
                      icon="chatbox-ellipses-outline"
                      label={item.status === "replied" ? "View reply" : "Paste reply"}
                      onPress={() => router.push(`/request/${id}/reply/${item.id}`)}
                    />
                  )}
                </View>
              )}
            </OutreachDraftCard>
          )}
          ListFooterComponent={
            anyReplied ? (
              <PrimaryButton
                title="Compare quotes"
                onPress={() => router.push(`/request/${id}/quotes`)}
                style={{ marginTop: spacing.sm }}
              />
            ) : null
          }
        />
      )}
    </SafeAreaView>
  );
}

function ActionButton({ icon, label, onPress }: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity style={styles.actionButton} onPress={onPress}>
      <Ionicons name={icon} size={16} color={colors.primary} />
      <Text style={styles.actionLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  banner: {
    flexDirection: "row", gap: 8, alignItems: "flex-start",
    backgroundColor: "#E0F2FE", borderRadius: radius.md,
    padding: spacing.md, marginBottom: spacing.md,
  },
  actionRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md, flexWrap: "wrap" },
  actionButton: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.card,
  },
  actionLabel: { fontSize: 13, fontWeight: "600", color: colors.primary },
  editInput: {
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    padding: spacing.md, minHeight: 120, textAlignVertical: "top",
    fontSize: 15, color: colors.text, backgroundColor: colors.background,
  },
});
