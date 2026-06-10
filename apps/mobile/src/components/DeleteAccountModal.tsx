import React, { useState } from "react";
import { Modal, View, Text, TextInput, StyleSheet } from "react-native";
import { colors, radius, spacing, typography } from "../theme";
import { PrimaryButton, SecondaryButton } from "./ui";

/**
 * App Store requirement: in-app account deletion with explicit confirmation.
 * The user must type DELETE to enable the destructive action.
 */
export function DeleteAccountModal({
  visible, onCancel, onConfirm, loading,
}: {
  visible: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  loading: boolean;
}) {
  const [confirmation, setConfirmation] = useState("");
  const canDelete = confirmation === "DELETE";

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={typography.heading}>Delete your account?</Text>
          <Text style={[typography.secondary, { marginTop: spacing.sm }]}>
            This permanently deletes your profile, properties, repair requests, photos,
            outreach drafts and quotes. Records kept for legal or security reasons are
            anonymized. This cannot be undone.
          </Text>
          <Text style={[typography.secondary, { marginTop: spacing.md, fontWeight: "600", color: colors.text }]}>
            Type DELETE to confirm
          </Text>
          <TextInput
            style={styles.input}
            value={confirmation}
            onChangeText={setConfirmation}
            placeholder="DELETE"
            placeholderTextColor={colors.textSecondary}
            autoCapitalize="characters"
            autoCorrect={false}
          />
          <PrimaryButton
            title="Permanently delete account"
            destructive
            disabled={!canDelete}
            loading={loading}
            onPress={onConfirm}
            style={{ marginTop: spacing.md }}
          />
          <SecondaryButton title="Cancel" onPress={onCancel} style={{ marginTop: spacing.sm }} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.5)",
    justifyContent: "center",
    padding: spacing.lg,
  },
  sheet: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    padding: spacing.lg,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    marginTop: spacing.sm,
    color: colors.text,
  },
});
