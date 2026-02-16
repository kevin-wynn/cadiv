import { Redirect } from "expo-router";
import React from "react";
import { ActivityIndicator, View } from "react-native";
import { useAuth } from "../src/contexts/AuthContext";
import { hasServerUrl } from "../src/lib/api";
import { colors } from "../src/lib/theme";

export default function Index() {
  const { isLoading, isAuthenticated } = useAuth();

  if (isLoading) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: colors.bg0,
        }}
      >
        <ActivityIndicator size="large" color={colors.ember} />
      </View>
    );
  }

  if (isAuthenticated) {
    return <Redirect href="/(tabs)/dash" />;
  }

  // No server URL configured yet → show connect screen
  if (!hasServerUrl()) {
    return <Redirect href={"/connect" as any} />;
  }

  return <Redirect href="/login" />;
}
