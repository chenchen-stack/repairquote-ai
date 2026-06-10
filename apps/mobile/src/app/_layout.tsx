import React, { useEffect } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useAuth } from "../stores/auth";
import { useLocale } from "../stores/locale";
import { colors } from "../theme";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 15_000 },
  },
});

export default function RootLayout() {
  const hydrateAuth = useAuth((s) => s.hydrate);
  const hydrateLocale = useLocale((s) => s.hydrate);

  useEffect(() => {
    void Promise.all([hydrateAuth(), hydrateLocale()]);
  }, [hydrateAuth, hydrateLocale]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
          }}
        />
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
