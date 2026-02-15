import React, { useMemo } from "react";
import { View } from "react-native";
import Svg, { Polyline, Defs, LinearGradient, Stop } from "react-native-svg";
import { decodePolyline, getBounds } from "../../lib/polyline";
import { colors } from "../../lib/theme";

interface RouteMapProps {
  polyline: string;
  width: number;
  height: number;
  strokeColor?: string;
  strokeWidth?: number;
  padding?: number;
  gradient?: boolean;
}

export function RouteMap({
  polyline,
  width,
  height,
  strokeColor = colors.cyan,
  strokeWidth = 2,
  padding = 12,
  gradient = true,
}: RouteMapProps) {
  const svgPoints = useMemo(() => {
    if (!polyline) return "";
    const decoded = decodePolyline(polyline);
    if (decoded.length < 2) return "";

    const bounds = getBounds(decoded);
    const latRange = bounds.maxLat - bounds.minLat || 0.001;
    const lngRange = bounds.maxLng - bounds.minLng || 0.001;

    const drawW = width - padding * 2;
    const drawH = height - padding * 2;

    // Maintain aspect ratio
    const latScale = drawH / latRange;
    const lngScale = drawW / lngRange;
    const scale = Math.min(latScale, lngScale);

    const offsetX = padding + (drawW - lngRange * scale) / 2;
    const offsetY = padding + (drawH - latRange * scale) / 2;

    return decoded
      .map(([lat, lng]) => {
        const x = offsetX + (lng - bounds.minLng) * scale;
        const y = offsetY + (bounds.maxLat - lat) * scale;
        return `${x},${y}`;
      })
      .join(" ");
  }, [polyline, width, height, padding]);

  if (!svgPoints) return null;

  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {gradient && (
          <Defs>
            <LinearGradient id="routeGrad" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={strokeColor} stopOpacity="0.3" />
              <Stop offset="0.5" stopColor={strokeColor} stopOpacity="0.8" />
              <Stop offset="1" stopColor={strokeColor} stopOpacity="1" />
            </LinearGradient>
          </Defs>
        )}
        <Polyline
          points={svgPoints}
          fill="none"
          stroke={gradient ? "url(#routeGrad)" : strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
}
