import React from "react";
import { View, Text, StyleSheet } from "react-native";
import {
  REQUEST_STATUSES, REQUEST_STATUS_LABELS, type RequestStatus,
} from "@repairquote/shared";
import { colors, spacing, typography } from "../theme";

/** Ordered milestones shown in the request timeline (cancel handled separately). */
const TIMELINE_ORDER: RequestStatus[] = [
  "submitted",
  "structured",
  "vendors_found",
  "outreach_drafted",
  "outreach_in_progress",
  "replies_received",
  "quotes_ranked",
  "vendor_selected",
  "closed",
];

export function Timeline({ currentStatus }: { currentStatus: RequestStatus }) {
  if (currentStatus === "cancelled") {
    return (
      <View style={styles.cancelled}>
        <Text style={[typography.body, { color: colors.error, fontWeight: "600" }]}>
          This request was cancelled.
        </Text>
      </View>
    );
  }
  const currentIndex = TIMELINE_ORDER.indexOf(currentStatus);

  return (
    <View>
      {TIMELINE_ORDER.map((status, i) => {
        const done = i <= currentIndex;
        const isCurrent = i === currentIndex;
        const isLast = i === TIMELINE_ORDER.length - 1;
        return (
          <View key={status} style={styles.row}>
            <View style={styles.indicatorColumn}>
              <View
                style={[
                  styles.dot,
                  done ? styles.dotDone : styles.dotPending,
                  isCurrent && styles.dotCurrent,
                ]}
              />
              {!isLast && <View style={[styles.line, { backgroundColor: i < currentIndex ? colors.accent : colors.border }]} />}
            </View>
            <View style={styles.labelColumn}>
              <Text
                style={[
                  typography.body,
                  { color: done ? colors.text : colors.textSecondary },
                  isCurrent && { fontWeight: "700", color: colors.primary },
                ]}
              >
                {REQUEST_STATUS_LABELS[status]}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row" },
  indicatorColumn: { width: 24, alignItems: "center" },
  dot: { width: 12, height: 12, borderRadius: 6, marginTop: 4 },
  dotDone: { backgroundColor: colors.accent },
  dotPending: { backgroundColor: colors.border },
  dotCurrent: {
    width: 16, height: 16, borderRadius: 8, marginTop: 2,
    borderWidth: 3, borderColor: "#A7F3D0", backgroundColor: colors.accent,
  },
  line: { width: 2, flex: 1, minHeight: 18, marginVertical: 2 },
  labelColumn: { flex: 1, paddingBottom: spacing.md, paddingLeft: spacing.sm },
  cancelled: { padding: spacing.md, backgroundColor: "#FEE2E2", borderRadius: 12 },
});
