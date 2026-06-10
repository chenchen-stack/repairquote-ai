import React, { useState } from "react";
import { ScrollView, View, Text, Alert, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { getApi } from "../../api";
import { useAuth } from "../../stores/auth";
import { colors, spacing, typography } from "../../theme";
import { AppHeader, PrimaryButton, Card } from "../../components/ui";
import { DeleteAccountModal } from "../../components/DeleteAccountModal";

/** App Store requirement: full in-app account deletion. */
export default function DeleteAccount() {
  const router = useRouter();
  const setUser = useAuth((s) => s.setUser);
  const [modalVisible, setModalVisible] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await getApi().deleteMe();
      setUser(null);
      setModalVisible(false);
      Alert.alert("Account deleted", "Your personal data has been removed or anonymized.");
      router.replace("/(auth)/sign-in");
    } catch (e) {
      Alert.alert("Could not delete account", (e as Error).message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <AppHeader title="Delete account" />
      <ScrollView contentContainerStyle={{ padding: spacing.md }}>
        <Card>
          <View style={styles.iconRow}>
            <Ionicons name="warning" size={24} color={colors.error} />
            <Text style={typography.heading}>What gets deleted</Text>
          </View>
          <Text style={[typography.body, { marginTop: spacing.sm, lineHeight: 24 }]}>
            • Your profile (name, email, phone){"\n"}
            • All properties and their notes{"\n"}
            • All repair requests and photos{"\n"}
            • All outreach drafts, replies and quotes
          </Text>
          <Text style={[typography.secondary, { marginTop: spacing.md }]}>
            Records we must keep for legal or security reasons (audit logs) are
            irreversibly anonymized — they can no longer be linked to you.
          </Text>
          <Text style={[typography.secondary, { marginTop: spacing.sm }]}>
            This action cannot be undone.
          </Text>
        </Card>

        <PrimaryButton
          title="Delete my account"
          destructive
          onPress={() => setModalVisible(true)}
          style={{ marginTop: spacing.lg }}
        />
      </ScrollView>

      <DeleteAccountModal
        visible={modalVisible}
        onCancel={() => setModalVisible(false)}
        onConfirm={confirmDelete}
        loading={deleting}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  iconRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
});
