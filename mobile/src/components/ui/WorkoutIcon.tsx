import React from "react";
import { View } from "react-native";
import Svg, { Circle, Line, Path, Rect } from "react-native-svg";
import { colors } from "../../lib/theme";

interface WorkoutIconProps {
  type: string;
  size?: number;
  color?: string;
}

export function WorkoutIcon({ type, size = 32, color }: WorkoutIconProps) {
  const t = (type || "ride").toLowerCase();
  const c = color || WORKOUT_COLORS[t] || colors.ember;
  const s = size;
  const mid = s / 2;

  if (t === "rest" || t === "recovery") {
    // Moon icon
    return (
      <View style={{ width: s, height: s }}>
        <Svg width={s} height={s} viewBox="0 0 24 24">
          <Path
            d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"
            fill="none"
            stroke={c}
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </View>
    );
  }

  if (t === "intervals" || t === "threshold" || t === "vo2max") {
    // Lightning bolt
    return (
      <View style={{ width: s, height: s }}>
        <Svg width={s} height={s} viewBox="0 0 24 24">
          <Path
            d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"
            fill="none"
            stroke={c}
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </View>
    );
  }

  if (t === "endurance" || t === "long") {
    // Road / infinite
    return (
      <View style={{ width: s, height: s }}>
        <Svg width={s} height={s} viewBox="0 0 24 24">
          <Path
            d="M12 12c-2-2.67-4-4-6-4a4 4 0 1 0 0 8c2 0 4-1.33 6-4z"
            fill="none"
            stroke={c}
            strokeWidth={1.5}
          />
          <Path
            d="M12 12c2 2.67 4 4 6 4a4 4 0 1 0 0-8c-2 0-4 1.33-6 4z"
            fill="none"
            stroke={c}
            strokeWidth={1.5}
          />
        </Svg>
      </View>
    );
  }

  if (t === "tempo" || t === "sweetspot") {
    // Gauge / speedometer
    return (
      <View style={{ width: s, height: s }}>
        <Svg width={s} height={s} viewBox="0 0 24 24">
          <Circle cx={12} cy={13} r={8} fill="none" stroke={c} strokeWidth={1.5} />
          <Line x1={12} y1={13} x2={15} y2={9} stroke={c} strokeWidth={2} strokeLinecap="round" />
          <Line x1={12} y1={5} x2={12} y2={7} stroke={c} strokeWidth={1.5} strokeLinecap="round" />
          <Line x1={6} y1={13} x2={8} y2={13} stroke={c} strokeWidth={1.5} strokeLinecap="round" />
          <Line x1={18} y1={13} x2={16} y2={13} stroke={c} strokeWidth={1.5} strokeLinecap="round" />
        </Svg>
      </View>
    );
  }

  // Default: bicycle
  return (
    <View style={{ width: s, height: s }}>
      <Svg width={s} height={s} viewBox="0 0 24 24">
        <Circle cx={5.5} cy={15.5} r={3.5} fill="none" stroke={c} strokeWidth={1.5} />
        <Circle cx={18.5} cy={15.5} r={3.5} fill="none" stroke={c} strokeWidth={1.5} />
        <Path
          d="M5.5 15.5L9 8h3l2 4h5.5"
          fill="none"
          stroke={c}
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M14 12l4.5 3.5"
          fill="none"
          stroke={c}
          strokeWidth={1.5}
          strokeLinecap="round"
        />
        <Rect x={8} y={6} width={4} height={2} rx={1} fill={c} opacity={0.3} />
      </Svg>
    </View>
  );
}

const WORKOUT_COLORS: Record<string, string> = {
  ride: colors.ember,
  endurance: colors.cyan,
  long: colors.cyan,
  intervals: "#c060ff",
  threshold: colors.metricHr,
  vo2max: "#c060ff",
  tempo: colors.metricTime,
  sweetspot: colors.metricTime,
  rest: colors.positive,
  recovery: colors.positive,
};
