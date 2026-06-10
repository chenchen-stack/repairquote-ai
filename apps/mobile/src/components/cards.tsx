import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  type PropertyDTO, type RepairRequestDTO, type VendorDTO,
  type OutreachMessageDTO, type QuoteOptionDTO, type RepairCategory,
  type RequestStatus, type PropertyType,
} from "@repairquote/shared";
import { useI18n } from "../i18n";
import { colors, radius, spacing } from "../theme";
import { Card, StatusBadge, SourceBadge, ConfidenceBadge } from "./ui";

function money(v: number | null | undefined): string {
  return v == null ? "—" : `$${Math.round(v)}`;
}

// ---------------------------------------------------------------------------
export function PropertyCard({ property, onPress }: { property: PropertyDTO; onPress?: () => void }) {
  const { t, labels } = useI18n();
  return (
    <TouchableOpacity onPress={onPress} disabled={!onPress} accessibilityRole="button">
      <Card style={{ marginBottom: spacing.sm }}>
        <View style={styles.rowBetween}>
          <Text style={styles.cardHeading} numberOfLines={1}>{property.property_name}</Text>
          {property.is_default && (
            <View style={styles.defaultPill}><Text style={styles.defaultPillText}>{t("common.default")}</Text></View>
          )}
        </View>
        <Text style={styles.cardSecondary} numberOfLines={1}>
          {property.address_line1}{property.address_line2 ? `, ${property.address_line2}` : ""}
        </Text>
        <Text style={styles.cardSecondary}>{property.city}, {property.state} {property.zip}</Text>
        <Text style={styles.cardCaption}>
          {labels.propertyType[property.property_type as PropertyType] ?? property.property_type}
        </Text>
      </Card>
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------------------
export function RepairRequestCard({ request, onPress }: { request: RepairRequestDTO; onPress?: () => void }) {
  const { t, labels } = useI18n();
  return (
    <TouchableOpacity onPress={onPress} disabled={!onPress} accessibilityRole="button">
      <Card style={{ marginBottom: spacing.sm }}>
        <View style={styles.rowBetween}>
          <Text style={styles.categoryLabel}>
            {labels.repairCategory[request.repair_category as RepairCategory] ?? request.repair_category}
          </Text>
          <StatusBadge
            status={request.status}
            label={labels.requestStatus[request.status as RequestStatus]}
          />
        </View>
        <Text style={styles.cardBody} numberOfLines={2}>
          {request.ai_issue_summary ?? request.problem_description}
        </Text>
        <View style={[styles.row, { marginTop: 8, gap: spacing.md }]}>
          {request.property && (
            <Text style={styles.cardCaption}>
              <Ionicons name="home-outline" size={12} color={colors.textTertiary} />{" "}
              {request.property.city}, {request.property.state}
            </Text>
          )}
          <Text style={styles.cardCaption}>
            <Ionicons name="time-outline" size={12} color={colors.textTertiary} />{" "}
            {new Date(request.created_at).toLocaleDateString()}
          </Text>
          {request.urgency === "emergency" || request.urgency === "high" ? (
            <Text style={[styles.cardCaption, { color: colors.warning, fontWeight: "600" }]}>
              {request.urgency === "emergency" ? t("cards.emergency") : t("cards.highUrgency")}
            </Text>
          ) : null}
        </View>
      </Card>
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------------------
export function VendorCard({
  vendor, selected, onToggle,
}: { vendor: VendorDTO; selected?: boolean; onToggle?: () => void }) {
  const { t } = useI18n();
  return (
    <TouchableOpacity onPress={onToggle} disabled={!onToggle} accessibilityRole="checkbox" accessibilityState={{ checked: selected }}>
      <Card style={[{ marginBottom: spacing.sm }, selected ? styles.vendorSelected : null]}>
        <View style={styles.rowBetween}>
          <Text style={styles.vendorName} numberOfLines={1}>{vendor.name}</Text>
          {onToggle && (
            <Ionicons
              name={selected ? "checkbox" : "square-outline"}
              size={24}
              color={selected ? colors.accent : colors.textTertiary}
            />
          )}
        </View>
        <View style={[styles.row, { marginTop: 6, gap: spacing.sm, flexWrap: "wrap" }]}>
          {vendor.rating != null && (
            <Text style={styles.cardCaption}>
              <Ionicons name="star" size={12} color={colors.warning} /> {vendor.rating.toFixed(1)} ({vendor.review_count ?? 0})
            </Text>
          )}
          {vendor.distance_miles != null && (
            <Text style={styles.cardCaption}>{vendor.distance_miles.toFixed(1)} mi</Text>
          )}
          <SourceBadge source={vendor.source} />
        </View>
        <View style={[styles.row, { marginTop: 8, gap: spacing.md }]}>
          <ContactDot available={!!vendor.phone} label={t("cards.phone")} />
          <ContactDot available={!!vendor.email} label={t("cards.email")} />
          <ContactDot available={!!vendor.website} label={t("cards.web")} />
          <ConsentPill status={vendor.consent_status} />
        </View>
      </Card>
    </TouchableOpacity>
  );
}

function ContactDot({ available, label }: { available: boolean; label: string }) {
  return (
    <Text style={[styles.cardCaption, { color: available ? colors.accent : colors.textTertiary }]}>
      <Ionicons name={available ? "checkmark-circle" : "close-circle-outline"} size={12} /> {label}
    </Text>
  );
}

function ConsentPill({ status }: { status: string }) {
  const { t } = useI18n();
  const map: Record<string, { label: string; color: string }> = {
    opted_in: { label: t("cards.optedIn"), color: colors.accent },
    opted_out: { label: t("cards.optedOut"), color: colors.error },
    unknown: { label: t("cards.consentUnknown"), color: colors.textTertiary },
  };
  const c = map[status] ?? map.unknown;
  return <Text style={[styles.cardCaption, { color: c.color, fontWeight: "600" }]}>{c.label}</Text>;
}

// ---------------------------------------------------------------------------
export function OutreachDraftCard({
  outreach, children,
}: { outreach: OutreachMessageDTO; children?: React.ReactNode }) {
  const { t, labels } = useI18n();
  const channelLabels: Record<string, string> = {
    phone_script: t("cards.phoneScript"),
    email_draft: t("cards.emailDraft"),
    sms_draft: t("cards.smsDraft"),
  };
  return (
    <Card style={{ marginBottom: spacing.md }}>
      <View style={styles.rowBetween}>
        <Text style={styles.outreachTitle} numberOfLines={1}>
          {outreach.vendor?.name ?? "Vendor"}
        </Text>
        <StatusBadge
          status={outreach.status}
          label={labels.outreachStatus[outreach.status as keyof typeof labels.outreachStatus] ?? outreach.status}
        />
      </View>
      <Text style={styles.cardCaption}>{channelLabels[outreach.channel] ?? outreach.channel}</Text>
      {outreach.subject ? (
        <Text style={[styles.cardSecondary, { fontWeight: "600", marginTop: 8 }]}>
          {t("cards.subject")}: {outreach.subject}
        </Text>
      ) : null}
      <View style={styles.messageBox}>
        <Text style={styles.cardBody}>{outreach.message_body}</Text>
      </View>
      {children}
    </Card>
  );
}

// ---------------------------------------------------------------------------
export function QuoteOptionCard({
  quote, rank, onSelect, selecting,
}: { quote: QuoteOptionDTO; rank?: number; onSelect?: () => void; selecting?: boolean }) {
  const { t } = useI18n();

  function quoteLabel(q: { quote_min: number | null; quote_max: number | null; quote_amount: number | null }): string {
    if (q.quote_min != null && q.quote_max != null) return `$${Math.round(q.quote_min)}–$${Math.round(q.quote_max)}`;
    if (q.quote_amount != null) return money(q.quote_amount);
    return t("cards.noQuoteYet");
  }

  return (
    <Card style={[{ marginBottom: spacing.md }, quote.status === "selected" ? styles.quoteSelected : null]}>
      <View style={styles.rowBetween}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
          {rank != null && rank <= 3 && (
            <View style={styles.rankBubble}><Text style={styles.rankText}>#{rank}</Text></View>
          )}
          <Text style={styles.vendorName} numberOfLines={1}>
            {quote.vendor?.name ?? "Vendor"}
          </Text>
        </View>
        {quote.status === "selected" && <StatusBadge status="selected" label={t("cards.selected")} />}
      </View>

      <View style={[styles.row, { marginTop: 10, gap: spacing.lg }]}>
        <View>
          <Text style={styles.cardCaption}>{t("cards.estimatedQuote")}</Text>
          <Text style={[styles.cardHeading, { color: colors.text }]}>{quoteLabel(quote)}</Text>
        </View>
        {quote.vendor?.rating != null && (
          <View>
            <Text style={styles.cardCaption}>{t("cards.rating")}</Text>
            <Text style={styles.cardBody}>
              <Ionicons name="star" size={14} color={colors.warning} /> {quote.vendor.rating.toFixed(1)}
            </Text>
          </View>
        )}
        {quote.vendor?.distance_miles != null && (
          <View>
            <Text style={styles.cardCaption}>{t("cards.distance")}</Text>
            <Text style={styles.cardBody}>{quote.vendor.distance_miles.toFixed(1)} mi</Text>
          </View>
        )}
      </View>

      {quote.availability ? (
        <Text style={[styles.cardSecondary, { marginTop: 8 }]} numberOfLines={2}>
          <Ionicons name="calendar-outline" size={13} /> {quote.availability}
        </Text>
      ) : null}

      <Text style={[styles.cardSecondary, { marginTop: 8 }]}>{quote.recommendation_reason}</Text>

      {quote.risk_note ? (
        <View style={styles.riskBox}>
          <Ionicons name="warning-outline" size={14} color={colors.warning} />
          <Text style={[styles.cardCaption, { color: "#92400E", flex: 1 }]}>{quote.risk_note}</Text>
        </View>
      ) : null}

      {onSelect && quote.status !== "selected" && (
        <TouchableOpacity style={styles.selectButton} onPress={onSelect} disabled={selecting}>
          <Text style={styles.selectButtonText}>
            {selecting ? t("cards.selecting") : t("cards.selectVendor")}
          </Text>
        </TouchableOpacity>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cardHeading: { fontSize: 17, fontWeight: "600", color: colors.text, letterSpacing: -0.2 },
  cardBody: { fontSize: 16, color: colors.text, lineHeight: 22 },
  cardSecondary: { fontSize: 14, color: colors.textSecondary, marginTop: 4 },
  cardCaption: { fontSize: 12, color: colors.textTertiary, marginTop: 6 },
  categoryLabel: { fontSize: 12, fontWeight: "600", color: colors.textSecondary, letterSpacing: 0.3, textTransform: "uppercase" },
  defaultPill: {
    backgroundColor: colors.accentMuted,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  defaultPillText: { fontSize: 11, fontWeight: "600", color: colors.accent },
  vendorName: { fontSize: 17, fontWeight: "600", color: colors.text, flex: 1, letterSpacing: -0.2 },
  outreachTitle: { fontSize: 16, fontWeight: "600", color: colors.text, flex: 1 },
  vendorSelected: { borderWidth: 2, borderColor: colors.accent },
  quoteSelected: { borderWidth: 2, borderColor: colors.accent },
  messageBox: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.sm,
  },
  rankBubble: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  rankText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  riskBox: {
    flexDirection: "row",
    gap: 6,
    alignItems: "flex-start",
    backgroundColor: "#FEF3C7",
    borderRadius: radius.sm,
    padding: spacing.sm,
    marginTop: spacing.sm,
  },
  selectButton: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: spacing.md,
  },
  selectButtonText: { color: "#fff", fontWeight: "600", fontSize: 15 },
});

export { ConfidenceBadge };
