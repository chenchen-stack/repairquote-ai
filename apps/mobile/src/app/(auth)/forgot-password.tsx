import React, { useState } from "react";
import { Text, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { getApi } from "../../api";
import { colors, spacing, typography } from "../../theme";
import { FormField } from "../../components/forms";
import { PrimaryButton, AppHeader } from "../../components/ui";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!email.includes("@")) {
      setError("Enter a valid email address");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await getApi().forgotPassword(email.trim());
      setSent(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <AppHeader title="Reset password" />
      <View style={styles.content}>
        {sent ? (
          <View style={{ alignItems: "center", marginTop: spacing.xl }}>
            <Ionicons name="mail-open-outline" size={48} color={colors.accent} />
            <Text style={[typography.heading, { marginTop: spacing.md, textAlign: "center" }]}>
              Check your inbox
            </Text>
            <Text style={[typography.secondary, { marginTop: spacing.sm, textAlign: "center" }]}>
              If an account exists for {email}, reset instructions will be sent.
            </Text>
          </View>
        ) : (
          <>
            <Text style={[typography.secondary, { marginBottom: spacing.lg }]}>
              Enter the email you signed up with and we will send reset instructions.
            </Text>
            <FormField label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address" error={error} />
            <PrimaryButton title="Send reset link" onPress={submit} loading={loading} />
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg },
});
