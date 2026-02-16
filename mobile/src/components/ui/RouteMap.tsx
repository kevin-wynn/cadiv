import React, { useCallback, useMemo, useRef } from "react";
import { Platform, View } from "react-native";
import MapView, {
  Polyline as MapPolyline,
  PROVIDER_GOOGLE,
  UrlTile,
} from "react-native-maps";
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

const DARK_MAP_STYLE = [
  { elementType: "geometry", stylers: [{ color: "#0d0d0d" }] },
  { elementType: "labels", stylers: [{ visibility: "off" }] },
  {
    featureType: "road",
    elementType: "geometry",
    stylers: [{ color: "#1a1a1a" }],
  },
  {
    featureType: "road",
    elementType: "geometry.stroke",
    stylers: [{ color: "#111111" }],
  },
  {
    featureType: "water",
    elementType: "geometry",
    stylers: [{ color: "#080810" }],
  },
  {
    featureType: "landscape.natural",
    elementType: "geometry",
    stylers: [{ color: "#0e0e0e" }],
  },
  {
    featureType: "poi.park",
    elementType: "geometry",
    stylers: [{ color: "#0c0e0c" }],
  },
  {
    featureType: "transit",
    stylers: [{ visibility: "off" }],
  },
  {
    featureType: "administrative",
    elementType: "geometry.stroke",
    stylers: [{ color: "#151515" }],
  },
];

const CARTO_DARK_TILE =
  "https://a.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}@2x.png";

export function RouteMap({
  polyline,
  width,
  height,
  strokeColor = colors.cyan,
  strokeWidth = 2,
  padding = 16,
}: RouteMapProps) {
  const mapRef = useRef<MapView>(null);

  const coords = useMemo(() => {
    if (!polyline) return [];
    const decoded = decodePolyline(polyline);
    if (decoded.length < 2) return [];
    return decoded.map(([lat, lng]) => ({ latitude: lat, longitude: lng }));
  }, [polyline]);

  const onMapReady = useCallback(() => {
    if (mapRef.current && coords.length >= 2) {
      mapRef.current.fitToCoordinates(coords, {
        edgePadding: {
          top: padding,
          right: padding,
          bottom: padding,
          left: padding,
        },
        animated: false,
      });
    }
  }, [coords, padding]);

  if (coords.length < 2) return null;

  // Rough initial region so the map has something to render before fitToCoordinates fires
  const bounds = getBounds(
    coords.map((c) => [c.latitude, c.longitude] as [number, number]),
  );
  const initialRegion = {
    latitude: (bounds.minLat + bounds.maxLat) / 2,
    longitude: (bounds.minLng + bounds.maxLng) / 2,
    latitudeDelta: (bounds.maxLat - bounds.minLat) * 1.5 || 0.01,
    longitudeDelta: (bounds.maxLng - bounds.minLng) * 1.5 || 0.01,
  };

  return (
    <View style={{ width, height, overflow: "hidden" }}>
      <MapView
        ref={mapRef}
        style={{ width, height }}
        initialRegion={initialRegion}
        onMapReady={onMapReady}
        provider={Platform.OS === "android" ? PROVIDER_GOOGLE : undefined}
        customMapStyle={Platform.OS === "android" ? DARK_MAP_STYLE : undefined}
        userInterfaceStyle="dark"
        mapType={Platform.OS === "ios" ? "mutedStandard" : "standard"}
        scrollEnabled={false}
        zoomEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
        toolbarEnabled={false}
        showsUserLocation={false}
        showsMyLocationButton={false}
        showsCompass={false}
        showsScale={false}
        showsTraffic={false}
        showsBuildings={false}
        showsIndoors={false}
        showsPointsOfInterest={false}
        legalLabelInsets={{ top: 0, left: 0, bottom: -20, right: -20 }}
        pointerEvents="none"
      >
        {Platform.OS === "ios" && (
          <UrlTile urlTemplate={CARTO_DARK_TILE} maximumZ={19} tileSize={512} />
        )}
        <MapPolyline
          coordinates={coords}
          strokeColor={strokeColor}
          strokeWidth={strokeWidth}
          lineCap="round"
          lineJoin="round"
        />
      </MapView>
    </View>
  );
}
