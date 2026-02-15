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

interface AnimatedBarProps {
  label: string;
  value: number;
  max: number;
  color: string;
  unit?: string;
  delay?: number;
  height?: number;
}

export function AnimatedBar({
  label,
  value,
  max,
  color,
  unit = "",
  delay = 0,
  height = 6,
}: AnimatedBarProps) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  const width = useSharedValue(0);

  useEffect(() => {
    width.value = withDelay(
      delay,
      withTiming(pct, { duration: 700, easing: Easing.out(Easing.cubic) }),
    );
  }, [pct]);

  const barStyle = useAnimatedStyle(() => ({
    width: `${width.value}%`,
  }));

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.label}>{label}</Text>
        <Text style={[styles.value, { color }]}>
          {value}
          {unit ? <Text style={styles.unit}> {unit}</Text> : null}
        </Text>
      </View>
      <View style={[styles.track, { height }]}>
        <Animated.View
          style={[styles.fill, { backgroundColor: color, height }, barStyle]}
        />
      </View>
    </View>
  );
}

interface CompareBarProps {
  label: string;
  thisRide: number;
  yourAvg: number;
  unit: string;
  pctDiff: number;
  type?: string;
  delay?: number;
}

export function CompareBar({
  label,
  thisRide,
  yourAvg,
  unit,
  pctDiff,
  type,
  delay = 0,
}: CompareBarProps) {
  const isUp = pctDiff > 0;
  const diffColor =
    type === "hr"
      ? isUp ? colors.warning : colors.positive
      : isUp ? colors.positive : pctDiff < -10 ? colors.warning : colors.steel;

  const maxVal = Math.max(thisRide, yourAvg) * 1.15;
  const fillPct = maxVal > 0 ? (thisRide / maxVal) * 100 : 0;
  const avgPct = maxVal > 0 ? (yourAvg / maxVal) * 100 : 0;

  const w = useSharedValue(0);
  useEffect(() => {
    w.value = withDelay(
      delay,
      withTiming(fillPct, { duration: 700, easing: Easing.out(Easing.cubic) }),
    );
  }, [fillPct]);

  const barStyle = useAnimatedStyle(() => ({ width: `${w.value}%` }));

  return (
    <View style={cmpStyles.container}>
      <View style={cmpStyles.header}>
        <Text style={cmpStyles.label}>{label}</Text>
        <Text style={[cmpStyles.diff, { color: diffColor }]}>
          {isUp ? "+" : ""}{pctDiff}%
        </Text>
      </View>
      <View style={cmpStyles.track}>
        <Animated.View
          style={[
            cmpStyles.fill,
            { backgroundColor: isUp ? colors.cyan : colors.muted },
            barStyle,
          ]}
        />
        <View
          style={[cmpStyles.avgMarker, { left: `${avgPct}%` }]}
        />
      </View>
      <View style={cmpStyles.footer}>
        <Text style={cmpStyles.footerText}>
          <Text style={cmpStyles.footerValue}>{thisRide}</Text> {unit} this ride
        </Text>
        <Text style={cmpStyles.footerText}>
          {yourAvg} {unit} avg
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 10 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  label: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    color: colors.steel,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  value: {
    fontFamily: fonts.display,
    fontSize: 13,
    color: colors.chalk,
  },
  unit: {
    fontFamily: fonts.body,
    fontSize: 10,
    color: colors.steelDark,
  },
  track: {
    backgroundColor: "#1a1a1a",
    borderRadius: radius.sm,
    overflow: "hidden",
  },
  fill: {
    borderRadius: radius.sm,
  },
});

const cmpStyles = StyleSheet.create({
  container: {
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 6,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  label: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    color: colors.steel,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  diff: {
    fontFamily: fonts.display,
    fontSize: 11,
  },
  track: {
    height: 5,
    backgroundColor: "#1a1a1a",
    borderRadius: radius.sm,
    overflow: "visible",
    position: "relative",
  },
  fill: {
    height: "100%",
    borderRadius: radius.sm,
  },
  avgMarker: {
    position: "absolute",
    top: -2,
    width: 2,
    height: 9,
    backgroundColor: colors.steelDark,
    borderRadius: 1,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 4,
  },
  footerText: {
    fontFamily: fonts.body,
    fontSize: 10,
    color: colors.steelDark,
  },
  footerValue: {
    fontFamily: fonts.display,
    fontSize: 10,
    color: colors.chalkSoft,
  },
});
