import React, { useRef, useState } from "react";
import {
  View, Text, FlatList, useWindowDimensions, StyleSheet, type ViewToken,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../stores/auth";
import { useI18n } from "../i18n";
import { colors, spacing, radius } from "../theme";
import { PrimaryButton, SecondaryButton } from "../components/ui";
import { LanguageSwitcher } from "../components/LanguageSwitcher";

export default function Onboarding() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { t } = useI18n();
  const completeOnboarding = useAuth((s) => s.completeOnboarding);
  const [index, setIndex] = useState(0);
  const listRef = useRef<FlatList>(null);

  const SLIDES = [
    { icon: "create-outline" as const, title: t("onboarding.slide1Title"), body: t("onboarding.slide1Body") },
    { icon: "search-outline" as const, title: t("onboarding.slide2Title"), body: t("onboarding.slide2Body") },
    { icon: "checkmark-circle-outline" as const, title: t("onboarding.slide3Title"), body: t("onboarding.slide3Body") },
  ];

  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    if (viewableItems[0]?.index != null) setIndex(viewableItems[0].index);
  }).current;

  const finish = async (target: "/(auth)/sign-up" | "/(auth)/sign-in") => {
    await completeOnboarding();
    router.replace(target);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topBar}>
        <LanguageSwitcher compact />
      </View>

      <FlatList
        ref={listRef}
        data={SLIDES}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item.title}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
        renderItem={({ item }) => (
          <View style={[styles.slide, { width }]}>
            <View style={styles.iconWrap}>
              <Ionicons name={item.icon} size={40} color={colors.text} />
            </View>
            <Text style={styles.slideTitle}>{item.title}</Text>
            <Text style={styles.slideBody}>{item.body}</Text>
          </View>
        )}
      />

      <View style={styles.dots}>
        {SLIDES.map((_, i) => (
          <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
        ))}
      </View>

      <View style={styles.footer}>
        <PrimaryButton title={t("onboarding.getStarted")} onPress={() => finish("/(auth)/sign-up")} />
        <SecondaryButton
          title={t("onboarding.signIn")}
          onPress={() => finish("/(auth)/sign-in")}
          style={{ marginTop: spacing.sm }}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  topBar: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    alignItems: "flex-end",
  },
  slide: { alignItems: "center", justifyContent: "center", padding: spacing.xl, paddingTop: spacing.lg },
  iconWrap: {
    width: 88,
    height: 88,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.xl,
  },
  slideTitle: {
    fontSize: 28,
    fontWeight: "700",
    color: colors.text,
    textAlign: "center",
    marginBottom: spacing.md,
    letterSpacing: -0.3,
  },
  slideBody: {
    fontSize: 16,
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: 26,
    maxWidth: 320,
  },
  dots: { flexDirection: "row", justifyContent: "center", gap: 6, marginBottom: spacing.lg },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.borderStrong },
  dotActive: { backgroundColor: colors.text, width: 20 },
  footer: { padding: spacing.lg, paddingTop: 0 },
});
