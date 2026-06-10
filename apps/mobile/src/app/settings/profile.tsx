import React, { useState } from "react";
import { ScrollView, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { getApi } from "../../api";
import { useAuth } from "../../stores/auth";
import { colors, spacing } from "../../theme";
import { AppHeader, PrimaryButton } from "../../components/ui";
import { FormField } from "../../components/forms";

export default function Profile() {
  const { user, setUser } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!fullName.trim()) {
      Alert.alert("Name required", "Please enter your full name.");
      return;
    }
    setSaving(true);
    try {
      const updated = await getApi().updateMe({
        full_name: fullName.trim(),
        phone: phone.trim() || null,
      });
      setUser(updated);
      Alert.alert("Saved", "Your profile has been updated.");
    } catch (e) {
      Alert.alert("Could not save", (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <AppHeader title="Profile" />
      <ScrollView contentContainerStyle={{ padding: spacing.md }}>
        <FormField label="Email" value={user?.email ?? ""} onChangeText={() => {}} placeholder="" />
        <FormField label="Full name" value={fullName} onChangeText={setFullName} autoCapitalize="words" />
        <FormField label="Phone" value={phone ?? ""} onChangeText={setPhone} keyboardType="phone-pad" optional />
        <PrimaryButton title="Save changes" onPress={save} loading={saving} />
      </ScrollView>
    </SafeAreaView>
  );
}
