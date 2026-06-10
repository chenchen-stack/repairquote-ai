import React, { useMemo, useState } from "react";
import {
  ScrollView, View, Text, Image, TouchableOpacity, Switch, Alert, StyleSheet,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  URGENCY_LEVELS, URGENCY_LABELS, MAX_PHOTOS_PER_REQUEST,
  type RepairCategory, type UrgencyLevel, type ContactPreference,
} from "@repairquote/shared";
import { getApi } from "../../api";
import { useAuth } from "../../stores/auth";
import { colors, radius, spacing, typography } from "../../theme";
import { AppHeader, PrimaryButton, SecondaryButton, Card } from "../../components/ui";
import { FormField, RepairCategoryPicker, SegmentedControl, StepProgress } from "../../components/forms";

const TIME_WINDOW_OPTIONS = [
  "Weekday mornings", "Weekday afternoons", "Weekday evenings",
  "Saturday morning", "Saturday afternoon", "Sunday",
];

interface LocalPhoto { uri: string; name: string; mimeType: string }

export default function NewRequest() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuth((s) => s.user);

  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  // Step 1 — what happened
  const [category, setCategory] = useState<RepairCategory | null>(null);
  const [description, setDescription] = useState("");
  const [urgency, setUrgency] = useState<UrgencyLevel | null>(null);

  // Step 2 — where
  const propertiesQuery = useQuery({ queryKey: ["properties"], queryFn: () => getApi().listProperties() });
  const [propertyId, setPropertyId] = useState<string | null>(null);

  // Step 3 — photos
  const [photos, setPhotos] = useState<LocalPhoto[]>([]);

  // Step 4 — availability & budget
  const [timeWindows, setTimeWindows] = useState<string[]>([]);
  const [flexible, setFlexible] = useState(false);
  const [budgetMin, setBudgetMin] = useState("");
  const [budgetMax, setBudgetMax] = useState("");

  // Step 5 — contact
  const [contactName, setContactName] = useState(user?.full_name ?? "");
  const [contactEmail, setContactEmail] = useState(user?.email ?? "");
  const [contactPhone, setContactPhone] = useState(user?.phone ?? "");
  const [contactPref, setContactPref] = useState<ContactPreference>("sms");

  const [error, setError] = useState<string | null>(null);

  const defaultProperty = useMemo(
    () => propertiesQuery.data?.find((p) => p.is_default) ?? propertiesQuery.data?.[0],
    [propertiesQuery.data]
  );
  const effectivePropertyId = propertyId ?? defaultProperty?.id ?? null;

  const pickImage = async (fromCamera: boolean) => {
    if (photos.length >= MAX_PHOTOS_PER_REQUEST) return;
    const permission = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Permission needed",
        fromCamera
          ? "Camera access lets you photograph the repair issue. You can enable it in iOS Settings."
          : "Photo library access lets you attach existing photos. You can enable it in iOS Settings."
      );
      return;
    }
    const result = fromCamera
      ? await ImagePicker.launchCameraAsync({ quality: 0.7 })
      : await ImagePicker.launchImageLibraryAsync({ quality: 0.7, mediaTypes: ImagePicker.MediaTypeOptions.Images });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setPhotos((prev) => [
        ...prev,
        {
          uri: asset.uri,
          name: asset.fileName ?? `photo-${Date.now()}.jpg`,
          mimeType: asset.mimeType ?? "image/jpeg",
        },
      ].slice(0, MAX_PHOTOS_PER_REQUEST));
    }
  };

  const validateStep = (): string | null => {
    if (step === 1) {
      if (!category) return "Pick a repair category";
      if (description.trim().length < 10) return "Describe the issue in a bit more detail (10+ characters)";
      if (!urgency) return "Select how urgent this is";
    }
    if (step === 2 && !effectivePropertyId) return "Select a property or add one";
    if (step === 4) {
      const min = budgetMin ? Number(budgetMin) : null;
      const max = budgetMax ? Number(budgetMax) : null;
      if ((budgetMin && Number.isNaN(min)) || (budgetMax && Number.isNaN(max))) return "Budget must be a number";
      if (min != null && max != null && min > max) return "Budget min cannot exceed max";
    }
    if (step === 5) {
      if (!contactName.trim()) return "Contact name is required";
      if (!contactEmail.includes("@")) return "Valid contact email is required";
    }
    return null;
  };

  const next = () => {
    const err = validateStep();
    setError(err);
    if (err) return;
    if (step < 5) setStep(step + 1);
    else submit();
  };

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const api = getApi();
      const request = await api.createRequest({
        property_id: effectivePropertyId!,
        repair_category: category!,
        problem_description: description.trim(),
        urgency: urgency!,
        preferred_time_windows: timeWindows,
        flexible_schedule: flexible,
        budget_min: budgetMin ? Number(budgetMin) : null,
        budget_max: budgetMax ? Number(budgetMax) : null,
        contact_name: contactName.trim(),
        contact_email: contactEmail.trim(),
        contact_phone: contactPhone?.trim() || null,
        contact_preference: contactPref,
      });
      // Photo upload failures should not block the request itself.
      for (const photo of photos) {
        await api.uploadPhoto(request.id, photo).catch(() => {});
      }
      await queryClient.invalidateQueries({ queryKey: ["requests"] });
      router.replace(`/request/${request.id}/ai-review`);
    } catch (e) {
      setError((e as Error).message);
      setSubmitting(false);
    }
  };

  const stepTitles = ["What happened?", "Where?", "Photos", "Availability", "Contact"];

  return (
    <SafeAreaView style={styles.container}>
      <AppHeader title="New repair request" />
      <View style={{ paddingHorizontal: spacing.md }}>
        <StepProgress current={step} total={5} />
        <Text style={typography.heading}>{stepTitles[step - 1]}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {step === 1 && (
          <>
            <Text style={styles.fieldLabel}>Repair category</Text>
            <RepairCategoryPicker value={category} onChange={setCategory} />
            <View style={{ height: spacing.md }} />
            <FormField
              label="What's the problem?"
              value={description}
              onChangeText={setDescription}
              placeholder="e.g. The kitchen sink is leaking under the cabinet. Water pools every time we run the faucet."
              multiline
            />
            <TouchableOpacity style={styles.voiceButton} disabled accessibilityLabel="Voice input (coming soon)">
              <Ionicons name="mic-outline" size={18} color={colors.textSecondary} />
              <Text style={typography.small}>Voice input — coming soon</Text>
            </TouchableOpacity>
            <Text style={styles.fieldLabel}>Urgency</Text>
            <SegmentedControl
              options={URGENCY_LEVELS.map((u) => ({ value: u, label: URGENCY_LABELS[u] }))}
              value={urgency}
              onChange={setUrgency}
            />
            {urgency === "emergency" && (
              <Card style={styles.emergencyNote}>
                <Ionicons name="warning" size={18} color={colors.warning} />
                <Text style={[typography.small, { flex: 1, color: "#92400E" }]}>
                  For active hazards (gas leak, fire risk, major flooding) call 911 or your
                  utility provider first. Don't rely only on this app for emergencies.
                </Text>
              </Card>
            )}
          </>
        )}

        {step === 2 && (
          <>
            {(propertiesQuery.data ?? []).map((p) => {
              const selected = effectivePropertyId === p.id;
              return (
                <TouchableOpacity key={p.id} onPress={() => setPropertyId(p.id)}>
                  <Card style={[{ marginBottom: spacing.sm }, selected ? styles.propertySelected : null]}>
                    <View style={styles.rowBetween}>
                      <Text style={typography.heading}>{p.property_name}</Text>
                      <Ionicons
                        name={selected ? "radio-button-on" : "radio-button-off"}
                        size={22}
                        color={selected ? colors.accent : colors.textSecondary}
                      />
                    </View>
                    <Text style={typography.secondary}>
                      {p.address_line1}, {p.city}, {p.state} {p.zip}
                    </Text>
                  </Card>
                </TouchableOpacity>
              );
            })}
            <SecondaryButton title="+ Add a new property" onPress={() => router.push("/property/new")} />
            <Text style={[typography.small, { marginTop: spacing.sm }]}>
              You type the address — location access is never required.
            </Text>
          </>
        )}

        {step === 3 && (
          <>
            <Text style={[typography.secondary, { marginBottom: spacing.md }]}>
              Add up to {MAX_PHOTOS_PER_REQUEST} photos. Clear photos help vendors give more accurate estimates.
            </Text>
            <View style={styles.photoGrid}>
              {photos.map((photo, i) => (
                <View key={photo.uri} style={styles.photoWrap}>
                  <Image source={{ uri: photo.uri }} style={styles.photo} />
                  <TouchableOpacity
                    style={styles.photoRemove}
                    onPress={() => setPhotos((prev) => prev.filter((_, j) => j !== i))}
                    accessibilityLabel="Remove photo"
                  >
                    <Ionicons name="close" size={14} color="#fff" />
                  </TouchableOpacity>
                </View>
              ))}
              {photos.length < MAX_PHOTOS_PER_REQUEST && (
                <>
                  <TouchableOpacity style={styles.photoAdd} onPress={() => pickImage(true)}>
                    <Ionicons name="camera-outline" size={24} color={colors.primary} />
                    <Text style={typography.small}>Camera</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.photoAdd} onPress={() => pickImage(false)}>
                    <Ionicons name="images-outline" size={24} color={colors.primary} />
                    <Text style={typography.small}>Library</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
            <Text style={[typography.small, { marginTop: spacing.md }]}>
              Photos are optional — you can skip this step.
            </Text>
          </>
        )}

        {step === 4 && (
          <>
            <Text style={styles.fieldLabel}>Preferred time windows</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              {TIME_WINDOW_OPTIONS.map((window) => {
                const selected = timeWindows.includes(window);
                return (
                  <TouchableOpacity
                    key={window}
                    style={[styles.chip, selected && styles.chipSelected]}
                    onPress={() =>
                      setTimeWindows((prev) =>
                        selected ? prev.filter((w) => w !== window) : [...prev, window]
                      )
                    }
                  >
                    <Text style={[typography.small, { color: selected ? "#fff" : colors.text }]}>{window}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <View style={styles.switchRow}>
              <Text style={typography.body}>I'm flexible on timing</Text>
              <Switch value={flexible} onValueChange={setFlexible} trackColor={{ true: colors.accent }} />
            </View>
            <Text style={[styles.fieldLabel, { marginTop: spacing.md }]}>Budget (optional)</Text>
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <FormField label="Min $" value={budgetMin} onChangeText={setBudgetMin} placeholder="100" keyboardType="number-pad" optional />
              </View>
              <View style={{ flex: 1 }}>
                <FormField label="Max $" value={budgetMax} onChangeText={setBudgetMax} placeholder="400" keyboardType="number-pad" optional />
              </View>
            </View>
          </>
        )}

        {step === 5 && (
          <>
            <FormField label="Contact name" value={contactName} onChangeText={setContactName} autoCapitalize="words" />
            <FormField label="Contact email" value={contactEmail} onChangeText={setContactEmail} keyboardType="email-address" />
            <FormField label="Contact phone" value={contactPhone ?? ""} onChangeText={setContactPhone} keyboardType="phone-pad" optional />
            <Text style={styles.fieldLabel}>Preferred contact method</Text>
            <SegmentedControl
              options={[
                { value: "email" as const, label: "Email" },
                { value: "phone" as const, label: "Phone" },
                { value: "sms" as const, label: "SMS" },
              ]}
              value={contactPref}
              onChange={setContactPref}
            />
            <Text style={[typography.small, { marginTop: spacing.md }]}>
              Your contact details are only shared with vendors you choose to contact.
            </Text>
          </>
        )}

        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>

      <View style={styles.footer}>
        {step > 1 && (
          <SecondaryButton title="Back" onPress={() => { setError(null); setStep(step - 1); }} style={{ flex: 1 }} />
        )}
        <PrimaryButton
          title={step === 5 ? "Create Repair Request" : "Continue"}
          onPress={next}
          loading={submitting}
          style={{ flex: 2 }}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  fieldLabel: { ...typography.secondary, fontWeight: "600", color: colors.text, marginBottom: 8, marginTop: 4 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  voiceButton: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingVertical: 8, marginBottom: spacing.sm, opacity: 0.7,
  },
  emergencyNote: {
    flexDirection: "row", gap: 8, alignItems: "flex-start",
    backgroundColor: "#FEF3C7", marginTop: spacing.md,
  },
  propertySelected: { borderWidth: 2, borderColor: colors.accent },
  photoGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  photoWrap: { position: "relative" },
  photo: { width: 96, height: 96, borderRadius: radius.md },
  photoRemove: {
    position: "absolute", top: -6, right: -6,
    backgroundColor: colors.error, borderRadius: 10,
    width: 20, height: 20, alignItems: "center", justifyContent: "center",
  },
  photoAdd: {
    width: 96, height: 96, borderRadius: radius.md,
    borderWidth: 1, borderStyle: "dashed", borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: "center", justifyContent: "center", gap: 4,
  },
  chip: {
    paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: radius.pill, backgroundColor: colors.card,
    borderWidth: 1, borderColor: colors.border,
  },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  switchRow: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    marginTop: spacing.md,
  },
  error: { color: colors.error, marginTop: spacing.sm },
  footer: {
    flexDirection: "row", gap: spacing.sm,
    padding: spacing.md, backgroundColor: colors.background,
  },
});
