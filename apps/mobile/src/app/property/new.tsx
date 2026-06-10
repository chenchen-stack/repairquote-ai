import React, { useState } from "react";
import { Alert } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQueryClient } from "@tanstack/react-query";
import type { PropertyCreateInput } from "@repairquote/shared";
import { getApi } from "../../api";
import { useI18n } from "../../i18n";
import { colors } from "../../theme";
import { AppHeader } from "../../components/ui";
import { PropertyForm } from "../../components/PropertyForm";

export default function NewProperty() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { t } = useI18n();
  const [submitting, setSubmitting] = useState(false);

  const submit = async (input: PropertyCreateInput) => {
    setSubmitting(true);
    try {
      await getApi().createProperty(input);
      await queryClient.invalidateQueries({ queryKey: ["properties"] });
      router.back();
    } catch (e) {
      Alert.alert(t("properties.saveFailed"), (e as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <AppHeader title={t("properties.addProperty")} />
      <PropertyForm submitLabel={t("properties.saveProperty")} onSubmit={submit} submitting={submitting} />
    </SafeAreaView>
  );
}
