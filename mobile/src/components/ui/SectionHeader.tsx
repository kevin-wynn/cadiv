import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "../../lib/theme";

interface SectionHeaderProps {
  children: string;
  accentColor?: string;
}

export function SectionHeader({
  children,
  accentColor,
}: SectionHeaderProps) {
  return (
    <View style={styles.container}>
      <Text style={[styles.text, accentColor ? { color: accentColor } : null]}>
        {children}
      </Text>
      <View style={styles.line} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },
  text: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    color: colors.steelDark,
    textTransform: "uppercase",
    letterSpacing: 1.2,
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: colors.line,
  },
});
