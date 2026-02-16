import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import React, { useEffect } from "react";
import { LogBox } from "react-native";
import { AuthProvider } from "../src/contexts/AuthContext";
import { colors } from "../src/lib/theme";

// Suppress known react-native-svg codegen warning (no functional impact)
LogBox.ignoreLogs(["Codegen didn't run for RNSVGFilter"]);

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    "ChakraPetch-SemiBold": require("../assets/fonts/ChakraPetch-SemiBold.ttf"),
    "ChakraPetch-Bold": require("../assets/fonts/ChakraPetch-Bold.ttf"),
    "Manrope-Regular": require("../assets/fonts/Manrope-Regular.ttf"),
    "Manrope-Medium": require("../assets/fonts/Manrope-Medium.ttf"),
    "Manrope-SemiBold": require("../assets/fonts/Manrope-SemiBold.ttf"),
    "Manrope-Bold": require("../assets/fonts/Manrope-Bold.ttf"),
  });

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <AuthProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg0 },
          animation: "fade",
        }}
      >
        <Stack.Screen name="(tabs)" options={{ animation: "fade" }} />
        <Stack.Screen name="connect" options={{ animation: "fade" }} />
        <Stack.Screen name="login" options={{ animation: "fade" }} />
        <Stack.Screen
          name="activity/[id]"
          options={{
            animation: "slide_from_right",
            contentStyle: { backgroundColor: colors.bg0 },
            presentation: "card",
          }}
        />
        <Stack.Screen
          name="nutrition/scan"
          options={{
            animation: "slide_from_bottom",
            contentStyle: { backgroundColor: colors.bg0 },
            presentation: "card",
          }}
        />
        <Stack.Screen
          name="nutrition/search"
          options={{
            animation: "slide_from_right",
            contentStyle: { backgroundColor: colors.bg0 },
            presentation: "card",
          }}
        />
      </Stack>
    </AuthProvider>
  );
}
