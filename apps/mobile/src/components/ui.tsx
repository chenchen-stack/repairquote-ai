import React from "react";
import {
  View, Text, TouchableOpacity, ActivityIndicator, StyleSheet,
  type StyleProp, type ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { useI18n } from "../i18n";
import { colors, radius, spacing, shadow } from "../theme";

// ---------------------------------------------------------------------------
// AppHeader
// ---------------------------------------------------------------------------
export function AppHeader({ title, showBack = true, right }: { title: string; showBack?: boolean; right?: React.ReactNode }) {
  const router = useRouter();
  const { t } = useI18n();
  return (
    <View style={styles.header}>
      <View style={styles.headerSide}>
        {showBack && router.canGoBack() && (
          <TouchableOpacity onPress={() => router.back()} hitSlop={12} accessibilityLabel={t("common.goBack")}>
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </TouchableOpacity>
        )}
      </View>
      <Text style={styles.headerTitle} numberOfLines={1}>{title}</Text>
      <View style={[styles.headerSide, styles.headerSideRight]}>{right}</View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Buttons
// ---------------------------------------------------------------------------
interface ButtonProps {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  destructive?: boolean;
}

export function PrimaryButton({ title, onPress, disabled, loading, style, destructive }: ButtonProps) {
  return (
    <TouchableOpacity
      style={[
        styles.primaryButton,
        destructive && { backgroundColor: colors.error },
        (disabled || loading) && styles.buttonDisabled,
        style,
      ]}
      disabled={disabled || loading}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress();
      }}
      accessibilityRole="button"
    >
      {loading ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <Text style={styles.primaryButtonText}>{title}</Text>
      )}
    </TouchableOpacity>
  );
}

export function SecondaryButton({ title, onPress, disabled, loading, style }: ButtonProps) {
  return (
    <TouchableOpacity
      style={[styles.secondaryButton, (disabled || loading) && styles.buttonDisabled, style]}
      disabled={disabled || loading}
      onPress={onPress}
      accessibilityRole="button"
    >
      {loading ? (
        <ActivityIndicator color={colors.primary} />
      ) : (
        <Text style={styles.secondaryButtonText}>{title}</Text>
      )}
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------------------
// Badges
// ---------------------------------------------------------------------------
const STATUS_BADGE_COLORS: Record<string, { bg: string; fg: string }> = {
  draft: { bg: colors.badgeBackground, fg: colors.textSecondary },
  submitted: { bg: "#E0F2FE", fg: "#0369A1" },
  structured: { bg: "#E0F2FE", fg: "#0369A1" },
  vendors_found: { bg: "#F0FDFA", fg: "#0F766E" },
  outreach_drafted: { bg: "#F0FDFA", fg: "#0F766E" },
  outreach_in_progress: { bg: "#FEF3C7", fg: "#92400E" },
  replies_received: { bg: "#FEF3C7", fg: "#92400E" },
  quotes_ranked: { bg: "#FEF9C3", fg: "#854D0E" },
  vendor_selected: { bg: "#D1FAE5", fg: "#065F46" },
  closed: { bg: colors.badgeBackground, fg: colors.textSecondary },
  cancelled: { bg: "#FEE2E2", fg: "#991B1B" },
  manually_sent: { bg: "#E0F2FE", fg: "#0369A1" },
  live_sent: { bg: "#F0FDFA", fg: "#0F766E" },
  replied: { bg: "#D1FAE5", fg: "#065F46" },
  blocked: { bg: "#FEE2E2", fg: "#991B1B" },
  selected: { bg: "#D1FAE5", fg: "#065F46" },
  candidate: { bg: colors.badgeBackground, fg: colors.textSecondary },
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const c = STATUS_BADGE_COLORS[status] ?? STATUS_BADGE_COLORS.draft;
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      <Text style={[styles.badgeText, { color: c.fg }]}>{label ?? status.replace(/_/g, " ")}</Text>
    </View>
  );
}

export function ConfidenceBadge({ score }: { score: number | null }) {
  const { t } = useI18n();
  if (score == null) return null;
  const good = score >= 0.6;
  return (
    <View style={[styles.badge, { backgroundColor: good ? "#D1FAE5" : "#FEF3C7" }]}>
      <Text style={[styles.badgeText, { color: good ? "#065F46" : "#92400E" }]}>
        {good ? t("ui.confidence", { pct: Math.round(score * 100) }) : t("ui.needsReview")}
      </Text>
    </View>
  );
}

export function SourceBadge({ source }: { source: string }) {
  const { t } = useI18n();
  const labels: Record<string, string> = {
    mock: t("ui.demoData"),
    csv: t("ui.imported"),
    google_places: t("ui.google"),
    yelp: t("ui.yelp"),
  };
  return (
    <View style={[styles.badge, { backgroundColor: colors.badgeBackground }]}>
      <Text style={[styles.badgeText, { color: colors.textSecondary }]}>{labels[source] ?? source}</Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Empty / Error / Loading states
// ---------------------------------------------------------------------------
export function EmptyState({ icon = "file-tray-outline", title, message, action }: {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  message?: string;
  action?: React.ReactNode;
}) {
  return (
    <View style={styles.stateContainer}>
      <View style={styles.stateIconWrap}>
        <Ionicons name={icon} size={28} color={colors.textSecondary} />
      </View>
      <Text style={styles.stateTitle}>{title}</Text>
      {message ? <Text style={styles.stateMessage}>{message}</Text> : null}
      {action ? <View style={{ marginTop: spacing.lg }}>{action}</View> : null}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  const { t } = useI18n();
  return (
    <View style={styles.stateContainer}>
      <View style={[styles.stateIconWrap, { backgroundColor: "#FEE2E2" }]}>
        <Ionicons name="alert-circle-outline" size={28} color={colors.error} />
      </View>
      <Text style={styles.stateTitle}>{t("ui.somethingWrong")}</Text>
      <Text style={styles.stateMessage}>{message ?? t("ui.tryAgain")}</Text>
      {onRetry && (
        <SecondaryButton title={t("common.retry")} onPress={onRetry} style={{ marginTop: spacing.lg, minWidth: 140 }} />
      )}
    </View>
  );
}

export function LoadingState({ message }: { message?: string }) {
  return (
    <View style={styles.stateContainer}>
      <ActivityIndicator size="large" color={colors.primary} />
      {message ? <Text style={[styles.stateMessage, { marginTop: spacing.md }]}>{message}</Text> : null}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Card container
// ---------------------------------------------------------------------------
export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

// ---------------------------------------------------------------------------
// Screen header used on tab screens
// ---------------------------------------------------------------------------
export function ScreenHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: React.ReactNode }) {
  return (
    <View style={styles.screenHeader}>
      <View style={{ flex: 1 }}>
        <Text style={styles.screenTitle}>{title}</Text>
        {subtitle ? <Text style={styles.screenSubtitle}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.background,
  },
  headerSide: { width: 48, flexDirection: "row", justifyContent: "flex-start" },
  headerSideRight: { justifyContent: "flex-end" },
  headerTitle: {
    fontSize: 17,
    fontWeight: "600",
    color: colors.text,
    flex: 1,
    textAlign: "center",
    letterSpacing: -0.2,
  },
  screenHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  screenTitle: {
    fontSize: 32,
    fontWeight: "700",
    color: colors.text,
    letterSpacing: -0.5,
  },
  screenSubtitle: {
    fontSize: 15,
    color: colors.textSecondary,
    marginTop: 4,
    lineHeight: 22,
  },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 52,
  },
  primaryButtonText: { color: "#fff", fontSize: 16, fontWeight: "600", letterSpacing: -0.1 },
  secondaryButton: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 52,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
  },
  secondaryButtonText: { color: colors.text, fontSize: 16, fontWeight: "600", letterSpacing: -0.1 },
  buttonDisabled: { opacity: 0.45 },
  badge: {
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: "flex-start",
  },
  badgeText: { fontSize: 12, fontWeight: "600" },
  stateContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
  },
  stateIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  stateTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: colors.text,
    marginTop: spacing.md,
    textAlign: "center",
    letterSpacing: -0.2,
  },
  stateMessage: {
    fontSize: 15,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    textAlign: "center",
    lineHeight: 22,
    maxWidth: 280,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    padding: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...shadow.card,
  },
});
