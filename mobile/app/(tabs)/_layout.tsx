import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import React from "react";
import { Platform, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts } from "../../src/lib/theme";

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  // On Android gesture nav the bottom inset is typically 24-48px;
  // on 3-button nav it's 0 but we still need some padding.
  const bottomPad = Math.max(insets.bottom, Platform.OS === "android" ? 12 : 0);
  const tabHeight = 56 + bottomPad;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.bg0,
          borderTopColor: colors.line,
          borderTopWidth: StyleSheet.hairlineWidth,
          shadowOpacity: 0,
          height: tabHeight,
          paddingBottom: bottomPad,
          paddingTop: 6,
          elevation: 0,
        },
        tabBarActiveTintColor: colors.chalk,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: {
          fontFamily: fonts.bodySemiBold,
          fontSize: 10,
          letterSpacing: 0.8,
          textTransform: "uppercase",
        },
        tabBarIconStyle: {
          marginBottom: -2,
        },
      }}
    >
      <Tabs.Screen
        name="dash"
        options={{
          title: "Feed",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "layers" : "layers-outline"}
              size={21}
              color={focused ? colors.chalk : color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="training"
        options={{
          title: "Training",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "pulse" : "pulse-outline"}
              size={21}
              color={focused ? colors.cyan : color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="coaching"
        options={{
          title: "Coach",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "flash" : "flash-outline"}
              size={21}
              color={focused ? colors.ember : color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="nutrition"
        options={{
          title: "Nutrition",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "nutrition" : "nutrition-outline"}
              size={21}
              color={focused ? colors.positive : color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "You",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "person" : "person-outline"}
              size={21}
              color={focused ? colors.chalk : color}
            />
          ),
        }}
      />
    </Tabs>
  );
}
