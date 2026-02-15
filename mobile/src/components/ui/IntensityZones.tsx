import React, { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { colors, fonts, radius } from "../../lib/theme";

const ZONE_DEFS = [
  { key: "recovery", label: "REC", color: "#2d4a2d", min: 0, max: 0.55 },
  { key: "endurance", label: "END", color: "#38a56e", min: 0.55, max: 0.75 },
  { key: "tempo", label: "TMP", color: "#d49040", min: 0.75, max: 0.85 },
  { key: "threshold", label: "THR", color: "#e05555", min: 0.85, max: 0.95 },
  { key: "race", label: "MAX", color: "#a855f7", min: 0.95, max: 1.2 },
];

interface IntensityZoneBarProps {
  intensityFactor: number | null;
  delay?: number;
}

export function IntensityZoneBar({
  intensityFactor,
  delay = 0,
}: IntensityZoneBarProps) {
  if (intensityFactor == null) return null;

  const iif = intensityFactor;
  let activeIdx = 1;
  for (let i = 0; i < ZONE_DEFS.length; i++) {
    if (iif >= ZONE_DEFS[i].min && iif < ZONE_DEFS[i].max) {
      activeIdx = i;
      break;
    }
    if (i === ZONE_DEFS.length - 1) activeIdx = i;
  }

  // Marker position 0-100%
  const zone = ZONE_DEFS[activeIdx];
  const ratio = (iif - zone.min) / (zone.max - zone.min);
  const markerPct = Math.min(Math.max(activeIdx * 20 + ratio * 20, 2), 98);

  const markerPos = useSharedValue(0);
  useEffect(() => {
    markerPos.value = withDelay(
      delay,
      withTiming(markerPct, {
        duration: 800,
        easing: Easing.out(Easing.cubic),
      }),
    );
  }, [markerPct]);

  const markerStyle = useAnimatedStyle(() => ({
    left: `${markerPos.value}%`,
  }));

  return (
    <View style={styles.container}>
      <View style={styles.barRow}>
        {ZONE_DEFS.map((z, i) => (
          <View
            key={z.key}
            style={[
              styles.segment,
              {
                backgroundColor: z.color,
                opacity: i === activeIdx ? 1 : 0.35,
              },
            ]}
          >
            <Text
              style={[
                styles.segLabel,
                { opacity: i === activeIdx ? 0.9 : 0.5 },
              ]}
            >
              {z.label}
            </Text>
          </View>
        ))}
      </View>
      {/* Animated marker */}
      <Animated.View style={[styles.marker, markerStyle]}>
        <View style={styles.markerDot} />
        <View style={styles.markerLine} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "relative",
    marginVertical: 8,
  },
  barRow: {
    flexDirection: "row",
    gap: 2,
    height: 32,
    borderRadius: radius.sm,
    overflow: "hidden",
  },
  segment: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
  },
  segLabel: {
    fontFamily: fonts.bodyBold,
    fontSize: 8,
    color: "#000",
    letterSpacing: 0.8,
  },
  marker: {
    position: "absolute",
    top: -4,
    alignItems: "center",
    marginLeft: -1,
  },
  markerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.chalk,
  },
  markerLine: {
    width: 2,
    height: 34,
    backgroundColor: colors.chalk,
    borderRadius: 1,
  },
});
