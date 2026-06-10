import React from "react";
import { Stack, Redirect } from "expo-router";
import { useAuth } from "../../stores/auth";
import { colors } from "../../theme";

export default function AuthLayout() {
  const user = useAuth((s) => s.user);
  if (user) return <Redirect href="/(tabs)" />;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
