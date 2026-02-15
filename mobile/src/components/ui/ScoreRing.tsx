import React, { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import { colors, fonts } from "../../lib/theme";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

function scoreColor(score: number): string {
  if (score >= 80) return colors.cyan;
  if (score >= 60) return colors.positive;
  if (score >= 40) return colors.warning;
  return colors.metricHr;
}

interface ScoreRingProps {
  score: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  delay?: number;
  displayValue?: string;
  accentColor?: string;
}

export function ScoreRing({
  score,
  size = 120,
  strokeWidth = 4,
  label = "RIDE\nSCORE",
  delay = 200,
  displayValue,
  accentColor,
}: ScoreRingProps) {
  const radius = (size - strokeWidth * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = useSharedValue(0);
  const color = accentColor || scoreColor(score);
  const scoreFontSize = Math.max(12, Math.round(size * 0.28));
  const labelFontSize = Math.max(6, Math.round(size * 0.08));

  useEffect(() => {
    progress.value = withDelay(
      delay,
      withTiming(score / 100, {
        duration: 1000,
        easing: Easing.out(Easing.cubic),
      }),
    );
  }, [score]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - progress.value),
  }));

  return (
    <View style={[ringStyles.container, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        {/* Background track */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="#1a1a1a"
          strokeWidth={strokeWidth}
          fill="none"
        />
        {/* Glow layer */}
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth + 6}
          fill="none"
          strokeDasharray={circumference}
          animatedProps={animatedProps}
          strokeLinecap="round"
          rotation={-90}
          origin={`${size / 2}, ${size / 2}`}
          opacity={0.15}
        />
        {/* Main arc */}
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={circumference}
          animatedProps={animatedProps}
          strokeLinecap="round"
          rotation={-90}
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <View style={ringStyles.inner}>
        <Text
          style={[
            ringStyles.score,
            { color, fontSize: scoreFontSize, lineHeight: scoreFontSize + 2 },
          ]}
        >
          {displayValue ?? score}
        </Text>
        {label !== "" && (
          <Text
            style={[
              ringStyles.label,
              { fontSize: labelFontSize, lineHeight: labelFontSize + 3 },
            ]}
          >
            {label}
          </Text>
        )}
      </View>
    </View>
  );
}

const ringStyles = StyleSheet.create({
  container: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  inner: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  score: {
    fontFamily: fonts.displayBold,
    fontSize: 28,
    lineHeight: 30,
  },
  label: {
    fontFamily: fonts.bodyBold,
    fontSize: 7,
    color: colors.muted,
    textTransform: "uppercase",
    letterSpacing: 1.5,
    textAlign: "center",
    marginTop: 2,
    lineHeight: 10,
  },
});
