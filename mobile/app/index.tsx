import { Redirect } from "expo-router";
import React from "react";
import { ActivityIndicator, View } from "react-native";
import { useAuth } from "../src/contexts/AuthContext";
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

  // Not authenticated → connect screen handles server URL + credentials
  return <Redirect href={"/connect" as any} />;
}
