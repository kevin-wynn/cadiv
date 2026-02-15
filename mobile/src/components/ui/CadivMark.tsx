import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";
import { colors } from "../../lib/theme";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface CadivMarkProps {
  size?: number;
  delay?: number;
}

export function CadivMark({ size = 80, delay = 0 }: CadivMarkProps) {
  const ringProgress = useSharedValue(0);
  const pathProgress = useSharedValue(0);
  const accentOpacity = useSharedValue(0);

  const r = size * 0.38;
  const circumference = 2 * Math.PI * r;

  // C letterform path (approximate)
  const cPath = `M${size * 0.62} ${size * 0.28} A${size * 0.28} ${size * 0.28} 0 1 0 ${size * 0.62} ${size * 0.72}`;
  const cLen = Math.PI * size * 0.28 * 1.5; // approximate arc length

  useEffect(() => {
    ringProgress.value = withDelay(
      delay,
      withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }),
    );
    pathProgress.value = withDelay(
      delay + 200,
      withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) }),
    );
    accentOpacity.value = withDelay(
      delay + 600,
      withTiming(1, { duration: 400, easing: Easing.out(Easing.cubic) }),
    );
  }, []);

  const ringProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - ringProgress.value),
  }));

  const cProps = useAnimatedProps(() => ({
    strokeDashoffset: cLen * (1 - pathProgress.value),
  }));

  const accentProps = useAnimatedProps(() => ({
    opacity: accentOpacity.value,
  }));

  const cx = size / 2;
  const cy = size / 2;

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {/* Outer ring track */}
        <Circle
          cx={cx}
          cy={cy}
          r={r}
          stroke="#1a1a1a"
          strokeWidth={1.5}
          fill="none"
        />
        {/* Animated ring */}
        <AnimatedCircle
          cx={cx}
          cy={cy}
          r={r}
          stroke={colors.chalk}
          strokeWidth={1.5}
          fill="none"
          strokeDasharray={circumference}
          animatedProps={ringProps}
          strokeLinecap="round"
          rotation={-90}
          origin={`${cx}, ${cy}`}
          opacity={0.2}
        />
        {/* Animated C letterform */}
        <AnimatedPath
          d={cPath}
          stroke={colors.chalk}
          strokeWidth={size * 0.06}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={cLen}
          animatedProps={cProps}
        />
        {/* Accent pace line */}
        <AnimatedPath
          d={`M${size * 0.56} ${size * 0.5} L${size * 0.76} ${size * 0.5}`}
          stroke={colors.ember}
          strokeWidth={size * 0.03}
          strokeLinecap="round"
          animatedProps={accentProps}
        />
      </Svg>
    </View>
  );
}
