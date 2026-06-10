import React from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, type KeyboardTypeOptions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { REPAIR_CATEGORIES, type RepairCategory } from "@repairquote/shared";
import { useI18n } from "../i18n";
import { colors, radius, spacing } from "../theme";

// ---------------------------------------------------------------------------
// FormField — labelled text input with error display
// ---------------------------------------------------------------------------
export function FormField({
  label, value, onChangeText, placeholder, error, multiline, keyboardType,
  secureTextEntry, autoCapitalize, optional,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  error?: string | null;
  multiline?: boolean;
  keyboardType?: KeyboardTypeOptions;
  secureTextEntry?: boolean;
  autoCapitalize?: "none" | "sentences" | "words";
  optional?: boolean;
}) {
  const { t } = useI18n();
  return (
    <View style={{ marginBottom: spacing.md }}>
      <Text style={styles.label}>
        {label}
        {optional ? <Text style={styles.optional}>  ({t("common.optional")})</Text> : null}
      </Text>
      <TextInput
        style={[styles.input, multiline && styles.inputMultiline, error ? styles.inputError : null]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        multiline={multiline}
        keyboardType={keyboardType}
        secureTextEntry={secureTextEntry}
        autoCapitalize={autoCapitalize ?? (secureTextEntry || keyboardType === "email-address" ? "none" : "sentences")}
      />
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

// ---------------------------------------------------------------------------
// RepairCategoryPicker — icon grid
// ---------------------------------------------------------------------------
const CATEGORY_ICONS: Record<RepairCategory, keyof typeof Ionicons.glyphMap> = {
  plumbing: "water-outline",
  electrical: "flash-outline",
  appliance: "cube-outline",
  hvac: "thermometer-outline",
  locksmith: "key-outline",
  drywall_paint: "color-palette-outline",
  cleaning_turnover: "sparkles-outline",
  general_handyman: "hammer-outline",
  other: "ellipsis-horizontal-circle-outline",
};

export function RepairCategoryPicker({
  value, onChange,
}: { value: RepairCategory | null; onChange: (c: RepairCategory) => void }) {
  const { labels } = useI18n();
  return (
    <View style={styles.categoryGrid}>
      {REPAIR_CATEGORIES.map((cat) => {
        const selected = value === cat;
        return (
          <TouchableOpacity
            key={cat}
            style={[styles.categoryItem, selected && styles.categoryItemSelected]}
            onPress={() => onChange(cat)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
          >
            <Ionicons name={CATEGORY_ICONS[cat]} size={24} color={selected ? "#fff" : colors.text} />
            <Text style={[styles.categoryLabel, selected && { color: "#fff" }]} numberOfLines={2}>
              {labels.repairCategory[cat]}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------------------
// SegmentedControl — for urgency, property type, contact preference, etc.
// ---------------------------------------------------------------------------
export function SegmentedControl<T extends string>({
  options, value, onChange,
}: { options: Array<{ value: T; label: string }>; value: T | null; onChange: (v: T) => void }) {
  return (
    <View style={styles.segmentRow}>
      {options.map((opt) => {
        const selected = value === opt.value;
        return (
          <TouchableOpacity
            key={opt.value}
            style={[styles.segment, selected && styles.segmentSelected]}
            onPress={() => onChange(opt.value)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
          >
            <Text style={[styles.segmentText, selected && { color: "#fff" }]}>{opt.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------------------
// StepProgress — wizard progress indicator
// ---------------------------------------------------------------------------
export function StepProgress({ current, total }: { current: number; total: number }) {
  return (
    <View style={styles.stepRow} accessibilityLabel={`Step ${current} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          style={[
            styles.stepBar,
            { backgroundColor: i < current ? colors.accent : colors.border },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: "600", marginBottom: 6, color: colors.text },
  optional: { color: colors.textSecondary, fontWeight: "400", fontSize: 12 },
  input: {
    backgroundColor: colors.inputBackground,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 16,
    color: colors.text,
  },
  inputMultiline: { minHeight: 120, textAlignVertical: "top" },
  inputError: { borderColor: colors.error },
  errorText: { color: colors.error, fontSize: 12, marginTop: 4 },
  categoryGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  categoryItem: {
    width: "31%",
    aspectRatio: 1.1,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xs,
  },
  categoryItemSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  categoryLabel: {
    fontSize: 12, fontWeight: "500", color: colors.text,
    textAlign: "center", marginTop: 6,
  },
  segmentRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  segment: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  segmentSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  segmentText: { fontSize: 13, fontWeight: "500", color: colors.textSecondary },
  stepRow: { flexDirection: "row", gap: 6, marginVertical: spacing.md },
  stepBar: { flex: 1, height: 4, borderRadius: 2 },
});
