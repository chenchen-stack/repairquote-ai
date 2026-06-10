import React from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { PRIVACY_POLICY_MD } from "@repairquote/shared";
import { colors } from "../../theme";
import { AppHeader } from "../../components/ui";
import { MarkdownPage } from "../../components/MarkdownPage";

export default function Privacy() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <AppHeader title="Privacy Policy" />
      <MarkdownPage content={PRIVACY_POLICY_MD} />
    </SafeAreaView>
  );
}
