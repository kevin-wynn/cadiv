import React, { useEffect } from "react";
import { StyleSheet, View, ViewProps } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  Easing,
} from "react-native-reanimated";
import { colors, radius } from "../../lib/theme";

interface ShimmerProps extends ViewProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
}

export function Shimmer({
  width = "100%",
  height = 14,
  borderRadius = radius.md,
  style,
  ...props
}: ShimmerProps) {
  const opacity = useSharedValue(0.3);

  useEffect(() => {
    opacity.value = withRepeat(
      withTiming(0.7, { duration: 1000, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        {
          width: width as any,
          height,
          borderRadius,
          backgroundColor: colors.lineStrong,
        },
        animStyle,
        style,
      ]}
      {...props}
    />
  );
}

export function ShimmerCard() {
  return (
    <View style={styles.card}>
      <Shimmer width="40%" height={10} />
      <Shimmer width="70%" height={16} style={{ marginTop: 8 }} />
      <View style={styles.row}>
        <Shimmer width={60} height={24} />
        <Shimmer width={60} height={24} />
        <Shimmer width={60} height={24} />
      </View>
    </View>
  );
}

export function ShimmerList({ count = 3 }: { count?: number }) {
  return (
    <View style={{ gap: 12 }}>
      {Array.from({ length: count }).map((_, i) => (
        <ShimmerCard key={i} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.panel,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
  },
  row: {
    flexDirection: "row",
    gap: 16,
    marginTop: 14,
  },
});
