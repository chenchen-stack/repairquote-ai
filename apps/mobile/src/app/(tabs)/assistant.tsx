import React, { useRef, useState, useMemo } from "react";
import {
  View, Text, ScrollView, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useQueryClient } from "@tanstack/react-query";
import type { ChatDataDTO, ChatResponseDTO, OutreachMessageDTO, QuoteOptionDTO, VendorDTO } from "@repairquote/shared";
import { getApi } from "../../api";
import { useAuth } from "../../stores/auth";
import { useI18n } from "../../i18n";
import { colors, radius, spacing } from "../../theme";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  data?: ChatDataDTO;
  requestId?: string | null;
}

let msgSeq = 0;
const msgId = () => `msg_${++msgSeq}_${Date.now()}`;

function fmtPrice(q: { quote_min: number | null; quote_max: number | null; quote_amount: number | null }) {
  if (q.quote_min != null && q.quote_max != null) return `$${q.quote_min} - $${q.quote_max}`;
  if (q.quote_amount != null) return `$${q.quote_amount}`;
  return "—";
}

function VendorsCard({ vendors, title }: { vendors: VendorDTO[]; title: string }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      {vendors.slice(0, 5).map((v) => (
        <View key={v.id} style={styles.cardRow}>
          <Text style={styles.rowName} numberOfLines={1}>{v.name}</Text>
          <Text style={styles.rowMeta}>
            {v.rating != null ? `${v.rating}` : ""}{v.distance_miles != null ? ` · ${v.distance_miles} mi` : ""}
          </Text>
        </View>
      ))}
    </View>
  );
}

function DraftsCard({
  drafts, title, hint, copyLabel, copiedLabel,
}: {
  drafts: OutreachMessageDTO[];
  title: string;
  hint: string;
  copyLabel: string;
  copiedLabel: string;
}) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      <Text style={styles.cardHint}>{hint}</Text>
      {drafts.map((d) => (
        <View key={d.id} style={styles.draftItem}>
          <View style={styles.draftHead}>
            <Text style={styles.rowName} numberOfLines={1}>{d.vendor?.name ?? "Vendor"}</Text>
            <TouchableOpacity
              style={styles.copyBtn}
              onPress={async () => {
                await Clipboard.setStringAsync(d.message_body);
                setCopiedId(d.id);
                setTimeout(() => setCopiedId((c) => (c === d.id ? null : c)), 1500);
              }}
            >
              <Text style={styles.copyBtnText}>{copiedId === d.id ? copiedLabel : copyLabel}</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.draftBody}>{d.message_body}</Text>
        </View>
      ))}
    </View>
  );
}

function QuotesCard({
  top3, title, selectLabel, onSelect,
}: {
  top3: QuoteOptionDTO[];
  title: string;
  selectLabel: (n: number) => string;
  onSelect: (n: number) => void;
}) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      {top3.map((q, i) => (
        <View key={q.id} style={styles.draftItem}>
          <View style={styles.draftHead}>
            <View style={styles.rankBadge}>
              <Text style={styles.rankText}>{i + 1}</Text>
            </View>
            <Text style={[styles.rowName, { flex: 1 }]} numberOfLines={1}>{q.vendor?.name ?? q.vendor_id}</Text>
            <Text style={styles.price}>{fmtPrice(q)}</Text>
          </View>
          <View style={styles.scorebar}>
            <View style={[styles.scorefill, { width: `${Math.round(q.score * 100)}%` }]} />
          </View>
          <Text style={styles.rowMeta}>{q.recommendation_reason}</Text>
          <TouchableOpacity style={styles.selectBtn} onPress={() => onSelect(i + 1)}>
            <Text style={styles.selectBtnText}>{selectLabel(i + 1)}</Text>
          </TouchableOpacity>
        </View>
      ))}
    </View>
  );
}

export default function Assistant() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuth((s) => s.user);
  const { t } = useI18n();
  const scrollRef = useRef<ScrollView>(null);

  const quickPrompts = useMemo(() => [
    t("desk.quickPrompt1"),
    t("desk.quickPrompt2"),
    t("desk.quickPrompt3"),
    t("desk.quickPrompt4"),
    t("desk.quickPrompt5"),
  ], [t]);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [requestId, setRequestId] = useState<string | null>(null);

  const firstName = user?.full_name.split(" ")[0] ?? "";

  async function send(raw: string) {
    const text = raw.trim();
    if (!text || busy) return;
    setBusy(true);
    setInput("");
    setMessages((m) => [...m, { id: msgId(), role: "user", text }]);
    try {
      const res: ChatResponseDTO = await getApi().chat(text, requestId);
      if (res.repair_request_id) setRequestId(res.repair_request_id);
      setMessages((m) => [...m, {
        id: msgId(), role: "assistant", text: res.reply,
        data: res.data, requestId: res.repair_request_id,
      }]);
      queryClient.invalidateQueries({ queryKey: ["requests"] });
      if (res.repair_request_id) {
        queryClient.invalidateQueries({ queryKey: ["request", res.repair_request_id] });
        queryClient.invalidateQueries({ queryKey: ["outreach", res.repair_request_id] });
        queryClient.invalidateQueries({ queryKey: ["quotes", res.repair_request_id] });
      }
    } catch (err) {
      setMessages((m) => [...m, {
        id: msgId(), role: "assistant",
        text: `${t("desk.errorPrefix")} ${(err as Error).message}`,
      }]);
    } finally {
      setBusy(false);
    }
  }

  function newConversation() {
    setMessages([]);
    setRequestId(null);
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>{t("desk.title")}</Text>
          <Text style={styles.headerSubtitle}>{t("desk.subtitle")}</Text>
        </View>
        {messages.length > 0 && (
          <TouchableOpacity style={styles.newChatBtn} onPress={newConversation}>
            <Ionicons name="add" size={16} color={colors.text} />
            <Text style={styles.newChatText}>{t("common.new")}</Text>
          </TouchableOpacity>
        )}
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
      >
        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          contentContainerStyle={styles.thread}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
          keyboardShouldPersistTaps="handled"
        >
          {messages.length === 0 && (
            <View style={styles.welcomeCard}>
              <Text style={styles.welcomeText}>{t("desk.welcome", { name: firstName || "—" })}</Text>
            </View>
          )}

          {messages.map((m) => (
            <View key={m.id} style={[styles.msgWrap, m.role === "user" ? styles.msgUser : styles.msgAssistant]}>
              <View style={[styles.bubble, m.role === "user" ? styles.bubbleUser : styles.bubbleAssistant]}>
                <Text style={m.role === "user" ? styles.bubbleUserText : styles.bubbleAssistantText}>{m.text}</Text>
              </View>

              {m.data?.vendors && m.data.vendors.length > 0 && (
                <VendorsCard vendors={m.data.vendors} title={t("desk.vendorsFound")} />
              )}
              {m.data?.drafts && m.data.drafts.length > 0 && (
                <DraftsCard
                  drafts={m.data.drafts}
                  title={t("desk.outreachDrafts")}
                  hint={t("desk.outreachHint")}
                  copyLabel={t("common.copy")}
                  copiedLabel={t("common.copied")}
                />
              )}
              {m.data?.top3 && m.data.top3.length > 0 && (
                <QuotesCard
                  top3={m.data.top3}
                  title={t("desk.topRecommendations")}
                  selectLabel={(n) => t("desk.selectVendor", { n })}
                  onSelect={(n) => send(`select ${n}`)}
                />
              )}
              {m.data?.quote?.vendor && (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>{t("desk.vendorSelected")}</Text>
                  <View style={styles.cardRow}>
                    <Text style={styles.rowName}>{m.data.quote.vendor.name}</Text>
                    <Text style={styles.rowMeta}>
                      {fmtPrice(m.data.quote)}{m.data.quote.vendor.phone ? ` · ${m.data.quote.vendor.phone}` : ""}
                    </Text>
                  </View>
                </View>
              )}

              {m.role === "assistant" && m.requestId && (
                <TouchableOpacity
                  style={styles.linkBtn}
                  onPress={() => router.push(`/request/${m.requestId}`)}
                >
                  <Ionicons name="open-outline" size={14} color={colors.text} />
                  <Text style={styles.linkBtnText}>{t("desk.openRequest")}</Text>
                </TouchableOpacity>
              )}
            </View>
          ))}

          {busy && (
            <View style={[styles.msgWrap, styles.msgAssistant]}>
              <View style={[styles.bubble, styles.bubbleAssistant, styles.typingBubble]}>
                <ActivityIndicator size="small" color={colors.textSecondary} />
                <Text style={styles.typingText}>{t("desk.working")}</Text>
              </View>
            </View>
          )}
        </ScrollView>

        <View style={styles.composer}>
          {messages.length === 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {quickPrompts.map((p) => (
                <TouchableOpacity key={p} style={styles.chip} onPress={() => send(p)}>
                  <Text style={styles.chipText} numberOfLines={1}>{p}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              value={input}
              onChangeText={setInput}
              placeholder={t("desk.inputPlaceholder")}
              placeholderTextColor={colors.textTertiary}
              multiline
              editable={!busy}
              onSubmitEditing={() => send(input)}
            />
            <TouchableOpacity
              style={[styles.sendBtn, (busy || !input.trim()) && styles.sendBtnDisabled]}
              disabled={busy || !input.trim()}
              onPress={() => send(input)}
              accessibilityLabel={t("common.send")}
            >
              <Ionicons name="arrow-up" size={18} color="#fff" />
            </TouchableOpacity>
          </View>
          <Text style={styles.disclaimer}>{t("desk.disclaimer")}</Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.background,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: colors.text,
    letterSpacing: -0.2,
  },
  headerSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  newChatBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: colors.card,
  },
  newChatText: { color: colors.text, fontSize: 13, fontWeight: "600" },

  thread: { padding: spacing.md, paddingBottom: spacing.lg, gap: spacing.md },
  welcomeCard: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    padding: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  welcomeText: { fontSize: 15, color: colors.textSecondary, lineHeight: 24 },
  msgWrap: { maxWidth: "92%", gap: spacing.sm },
  msgUser: { alignSelf: "flex-end" },
  msgAssistant: { alignSelf: "flex-start" },
  bubble: { borderRadius: radius.lg, paddingHorizontal: 16, paddingVertical: 12 },
  bubbleUser: { backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  bubbleAssistant: {
    backgroundColor: colors.card,
    borderBottomLeftRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  bubbleUserText: { color: "#fff", fontSize: 15, lineHeight: 22 },
  bubbleAssistantText: { color: colors.text, fontSize: 15, lineHeight: 22 },
  typingBubble: { flexDirection: "row", alignItems: "center" },
  typingText: { fontSize: 13, color: colors.textSecondary, marginLeft: 8 },

  card: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.md,
  },
  cardTitle: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.textSecondary,
    marginBottom: spacing.xs,
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  cardHint: { fontSize: 12, color: colors.textTertiary, marginBottom: spacing.sm },
  cardRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 6,
    gap: spacing.sm,
  },
  rowName: { fontSize: 16, fontWeight: "600", color: colors.text, flexShrink: 1 },
  rowMeta: { fontSize: 13, color: colors.textSecondary },
  price: { fontSize: 16, fontWeight: "700", color: colors.accent },

  draftItem: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingVertical: spacing.sm },
  draftHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6, gap: spacing.sm },
  draftBody: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.sm,
    padding: spacing.sm,
  },
  copyBtn: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  copyBtnText: { fontSize: 12, color: colors.text, fontWeight: "600" },

  rankBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  rankText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  scorebar: { height: 4, backgroundColor: colors.surfaceMuted, borderRadius: 2, marginVertical: 6, overflow: "hidden" },
  scorefill: { height: "100%", backgroundColor: colors.accent, borderRadius: 2 },
  selectBtn: {
    alignSelf: "flex-start",
    marginTop: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  selectBtnText: { color: "#fff", fontSize: 13, fontWeight: "600" },

  linkBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 2 },
  linkBtnText: { color: colors.text, fontSize: 13, fontWeight: "600", textDecorationLine: "underline" },

  composer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  chips: { gap: spacing.sm, paddingBottom: spacing.sm },
  chip: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: colors.card,
    maxWidth: 280,
  },
  chipText: { fontSize: 13, color: colors.textSecondary },

  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  input: { flex: 1, maxHeight: 120, fontSize: 15, color: colors.text, paddingVertical: 8, paddingHorizontal: 4 },
  sendBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnDisabled: { opacity: 0.35 },
  disclaimer: { fontSize: 11, color: colors.textTertiary, textAlign: "center", marginTop: 8, lineHeight: 16 },
});
