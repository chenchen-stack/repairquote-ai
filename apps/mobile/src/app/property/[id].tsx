import React, { useState } from "react";
import { Alert, TouchableOpacity } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { PropertyCreateInput } from "@repairquote/shared";
import { getApi } from "../../api";
import { useI18n } from "../../i18n";
import { colors } from "../../theme";
import { AppHeader, LoadingState, ErrorState } from "../../components/ui";
import { PropertyForm } from "../../components/PropertyForm";

export default function EditProperty() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { t } = useI18n();
  const [submitting, setSubmitting] = useState(false);

  const query = useQuery({
    queryKey: ["property", id],
    queryFn: () => getApi().getProperty(id!),
    enabled: !!id,
  });

  const submit = async (input: PropertyCreateInput) => {
    setSubmitting(true);
    try {
      await getApi().updateProperty(id!, input);
      await queryClient.invalidateQueries({ queryKey: ["properties"] });
      router.back();
    } catch (e) {
      Alert.alert(t("properties.updateFailed"), (e as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const remove = () => {
    Alert.alert(t("properties.deleteConfirmTitle"), t("properties.deleteConfirmBody"), [
      { text: t("properties.cancel"), style: "cancel" },
      {
        text: t("properties.delete"),
        style: "destructive",
        onPress: async () => {
          try {
            await getApi().deleteProperty(id!);
            await queryClient.invalidateQueries({ queryKey: ["properties"] });
            router.back();
          } catch (e) {
            Alert.alert(t("properties.deleteFailed"), (e as Error).message);
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <AppHeader
        title={t("properties.editProperty")}
        right={
          <TouchableOpacity onPress={remove} hitSlop={12} accessibilityLabel={t("properties.deleteProperty")}>
            <Ionicons name="trash-outline" size={22} color={colors.error} />
          </TouchableOpacity>
        }
      />
      {query.isLoading ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState message={(query.error as Error).message} onRetry={() => query.refetch()} />
      ) : (
        <PropertyForm
          initial={query.data}
          submitLabel={t("properties.saveChanges")}
          onSubmit={submit}
          submitting={submitting}
        />
      )}
    </SafeAreaView>
  );
}
