import React from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { TERMS_OF_SERVICE_MD } from "@repairquote/shared";
import { colors } from "../../theme";
import { AppHeader } from "../../components/ui";
import { MarkdownPage } from "../../components/MarkdownPage";

export default function Terms() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <AppHeader title="Terms of Service" />
      <MarkdownPage content={TERMS_OF_SERVICE_MD} />
    </SafeAreaView>
  );
}
