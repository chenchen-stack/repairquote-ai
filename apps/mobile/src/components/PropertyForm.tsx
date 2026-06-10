import React, { useState } from "react";
import { ScrollView, Text, Switch, View, StyleSheet } from "react-native";
import {
  PROPERTY_TYPES,
  type PropertyDTO, type PropertyCreateInput, type PropertyType,
} from "@repairquote/shared";
import { useI18n } from "../i18n";
import { colors, spacing } from "../theme";
import { FormField, SegmentedControl } from "./forms";
import { PrimaryButton } from "./ui";

const US_STATE_RE = /^[A-Za-z]{2}$/;

export function PropertyForm({
  initial, submitLabel, onSubmit, submitting,
}: {
  initial?: Partial<PropertyDTO>;
  submitLabel: string;
  onSubmit: (input: PropertyCreateInput) => void;
  submitting: boolean;
}) {
  const { t, labels } = useI18n();
  const [name, setName] = useState(initial?.property_name ?? "");
  const [line1, setLine1] = useState(initial?.address_line1 ?? "");
  const [line2, setLine2] = useState(initial?.address_line2 ?? "");
  const [city, setCity] = useState(initial?.city ?? "");
  const [state, setState] = useState(initial?.state ?? "");
  const [zip, setZip] = useState(initial?.zip ?? "");
  const [type, setType] = useState<PropertyType>((initial?.property_type as PropertyType) ?? "single_family");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [access, setAccess] = useState(initial?.access_instructions ?? "");
  const [isDefault, setIsDefault] = useState(initial?.is_default ?? false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = () => {
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = t("properties.errNameRequired");
    if (!line1.trim()) errs.line1 = t("properties.errAddressRequired");
    if (!city.trim()) errs.city = t("properties.errCityRequired");
    if (!US_STATE_RE.test(state.trim())) errs.state = t("properties.errStateInvalid");
    if (zip.trim().length < 3) errs.zip = t("properties.errZipRequired");
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    onSubmit({
      property_name: name.trim(),
      address_line1: line1.trim(),
      address_line2: line2.trim() || null,
      city: city.trim(),
      state: state.trim().toUpperCase(),
      zip: zip.trim(),
      property_type: type,
      notes: notes.trim() || null,
      access_instructions: access.trim() || null,
      is_default: isDefault,
    });
  };

  return (
    <ScrollView contentContainerStyle={{ padding: spacing.md, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
      <FormField
        label={t("properties.propertyName")}
        value={name}
        onChangeText={setName}
        placeholder={t("properties.propertyNamePlaceholder")}
        error={errors.name}
        autoCapitalize="words"
      />
      <FormField
        label={t("properties.addressLine1")}
        value={line1}
        onChangeText={setLine1}
        placeholder={t("properties.addressLine1Placeholder")}
        error={errors.line1}
        autoCapitalize="words"
      />
      <FormField
        label={t("properties.addressLine2")}
        value={line2 ?? ""}
        onChangeText={setLine2}
        placeholder={t("properties.addressLine2Placeholder")}
        optional
        autoCapitalize="words"
      />
      <FormField
        label={t("properties.city")}
        value={city}
        onChangeText={setCity}
        placeholder={t("properties.cityPlaceholder")}
        error={errors.city}
        autoCapitalize="words"
      />
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <FormField
            label={t("properties.state")}
            value={state}
            onChangeText={setState}
            placeholder={t("properties.statePlaceholder")}
            error={errors.state}
            autoCapitalize="words"
          />
        </View>
        <View style={{ flex: 2 }}>
          <FormField
            label={t("properties.zip")}
            value={zip}
            onChangeText={setZip}
            placeholder={t("properties.zipPlaceholder")}
            keyboardType="number-pad"
            error={errors.zip}
          />
        </View>
      </View>

      <Text style={styles.label}>{t("properties.propertyType")}</Text>
      <SegmentedControl
        options={PROPERTY_TYPES.map((pt) => ({
          value: pt,
          label: labels.propertyType[pt],
        }))}
        value={type}
        onChange={setType}
      />

      <View style={{ height: spacing.md }} />
      <FormField
        label={t("properties.notes")}
        value={notes ?? ""}
        onChangeText={setNotes}
        placeholder={t("properties.notesPlaceholder")}
        multiline
        optional
      />
      <FormField
        label={t("properties.accessInstructions")}
        value={access ?? ""}
        onChangeText={setAccess}
        placeholder={t("properties.accessPlaceholder")}
        multiline
        optional
      />

      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>{t("properties.setAsDefault")}</Text>
        <Switch value={isDefault} onValueChange={setIsDefault} trackColor={{ true: colors.accent }} />
      </View>

      <PrimaryButton title={submitLabel} onPress={submit} loading={submitting} style={{ marginTop: spacing.md }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: spacing.sm },
  label: { fontSize: 14, fontWeight: "600", marginBottom: 6, color: colors.text },
  switchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: spacing.sm,
  },
  switchLabel: { fontSize: 16, color: colors.text, flex: 1, paddingRight: spacing.md },
});
