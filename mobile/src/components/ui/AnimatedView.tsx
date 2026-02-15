import React, { useEffect } from "react";
import { ViewProps } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  Easing,
} from "react-native-reanimated";

interface FadeInProps extends ViewProps {
  delay?: number;
  duration?: number;
  slideUp?: number;
  children: React.ReactNode;
}

export function FadeIn({
  delay = 0,
  duration = 400,
  slideUp = 12,
  children,
  style,
  ...props
}: FadeInProps) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(slideUp);

  useEffect(() => {
    opacity.value = withDelay(
      delay,
      withTiming(1, { duration, easing: Easing.out(Easing.cubic) }),
    );
    translateY.value = withDelay(
      delay,
      withTiming(0, { duration, easing: Easing.out(Easing.cubic) }),
    );
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View style={[animStyle, style]} {...props}>
      {children}
    </Animated.View>
  );
}

interface StaggerProps extends ViewProps {
  stagger?: number;
  baseDelay?: number;
  children: React.ReactNode;
}

export function Stagger({
  stagger = 60,
  baseDelay = 0,
  children,
  style,
  ...props
}: StaggerProps) {
  const items = React.Children.toArray(children);
  return (
    <Animated.View style={style} {...props}>
      {items.map((child, i) => (
        <FadeIn key={i} delay={baseDelay + i * stagger} slideUp={8}>
          {child}
        </FadeIn>
      ))}
    </Animated.View>
  );
}
