import "react-native-gesture-handler";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as Notifications from "expo-notifications";
import { router, Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import React, { useEffect } from "react";
import { Platform, StatusBar as RNStatusBar } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { OfflineBanner } from "@/components/OfflineBanner";
import { OnboardingModal } from "@/components/OnboardingModal";
import { AdminProvider } from "@/context/AdminContext";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { GameProvider, useGame } from "@/context/GameContext";
import { NetworkProvider, useNetwork } from "@/context/NetworkContext";
import { ThemeProvider, useTheme } from "@/context/ThemeContext";
import { useColors } from "@/hooks/useColors";
import LoginScreen from "@/app/login";

SplashScreen.preventAutoHideAsync().catch(() => {});

// expo-notifications is stubbed via metro.config.js in Expo Go (SDK 53+)
// so this is always safe to call.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

const queryClient = new QueryClient();

/**
 * Watches for network reconnection and triggers auth restore + progress sync.
 * Must be inside both NetworkProvider and GameProvider.
 */
function ReconnectSync() {
  const { justReconnected } = useNetwork();
  const { tryRestoreSession } = useAuth();
  const { flushSyncQueue } = useGame();

  useEffect(() => {
    if (!justReconnected) return;
    // Fire and forget — both are safe to call when not needed
    tryRestoreSession();
    flushSyncQueue();
  }, [justReconnected, tryRestoreSession, flushSyncQueue]);

  return null;
}

function AppStatusBar() {
  const { resolvedScheme } = useTheme();
  const colors = useColors();
  const isDark = resolvedScheme === "dark";

  useEffect(() => {
    // 1. Force native status bar icons: white on dark, dark on light
    const barStyle = isDark ? "light-content" : "dark-content";
    RNStatusBar.setBarStyle(barStyle, true);

    if (Platform.OS === "android") {
      try {
        (RNStatusBar as any).setTranslucent?.(false);
        (RNStatusBar as any).setBackgroundColor?.(colors.background, true);
      } catch {}
    }

    // 2. Set root window decor background on Android
    SystemUI.setBackgroundColorAsync(colors.background).catch(() => {});

    // 3. Set Web theme-color meta tag and HTML background
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.documentElement.style.backgroundColor = colors.background;
      document.body.style.backgroundColor = colors.background;
      let metaThemeColor = document.querySelector('meta[name="theme-color"]');
      if (!metaThemeColor) {
        metaThemeColor = document.createElement("meta");
        metaThemeColor.setAttribute("name", "theme-color");
        document.head.appendChild(metaThemeColor);
      }
      metaThemeColor.setAttribute("content", colors.background);
    }
  }, [isDark, colors.background]);

  return (
    <StatusBar
      key={isDark ? "sb-dark" : "sb-light"}
      style={isDark ? "light" : "dark"}
      animated
    />
  );
}

function RootLayoutNav() {
  const { isLoading, user, isGuest } = useAuth();
  const colors = useColors();
  const [showOnboarding, setShowOnboarding] = React.useState(false);

  useEffect(() => {
    AsyncStorage.getItem("naija_trivia_onboarding_completed_v2").then((val) => {
      if (!val) {
        setShowOnboarding(true);
      }
    });
  }, []);

  // Navigate to daily screen when user taps a notification
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener(() => {
      router.navigate("/(tabs)/daily");
    });
    return () => sub.remove();
  }, []);

  if (isLoading) return null;

  return (
    <>
      <OnboardingModal
        visible={showOnboarding}
        onComplete={() => setShowOnboarding(false)}
      />
      {!user && !isGuest ? (
        <LoginScreen />
      ) : (
        <Stack
          screenOptions={{
            headerShown: false,
            animation: "slide_from_right",
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="quiz" options={{ gestureEnabled: false, animation: "slide_from_bottom" }} />
          <Stack.Screen name="results" options={{ gestureEnabled: false, animation: "slide_from_bottom" }} />
          <Stack.Screen name="admin" options={{ animation: "slide_from_right" }} />
        </Stack>
      )}
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ErrorBoundary>
          <NetworkProvider>
            <QueryClientProvider client={queryClient}>
              <GestureHandlerRootView style={{ flex: 1 }}>
                <KeyboardProvider>
                  <AuthProvider>
                    <AdminProvider>
                      <GameProvider>
                        {/* Status bar dynamically styled to match active color scheme and translucent for edge-to-edge */}
                        <AppStatusBar />
                        {/* Reconnect sync watcher — needs auth + game context */}
                        <ReconnectSync />
                        {/* Floating offline/online banner — always on top */}
                        <OfflineBanner />
                        <RootLayoutNav />
                      </GameProvider>
                    </AdminProvider>
                  </AuthProvider>
                </KeyboardProvider>
              </GestureHandlerRootView>
            </QueryClientProvider>
          </NetworkProvider>
        </ErrorBoundary>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}