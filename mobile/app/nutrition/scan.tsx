import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { apiFetch, apiPost } from "../../src/lib/api";
import { colors, fonts, radius, spacing } from "../../src/lib/theme";

// ═══════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════

interface NormalizedFood {
  offCode: string;
  name: string;
  brand: string;
  imageUrl?: string;
  nutriScore?: string;
  servingSize: number;
  servingLabel: string;
  per100g: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
    sugar: number;
    sodium: number;
    saturatedFat: number;
  };
}

// ═══════════════════════════════════════════════════════════════
// MAIN SCREEN
// ═══════════════════════════════════════════════════════════════

export default function BarcodeScanScreen() {
  const params = useLocalSearchParams<{ meal?: string; date?: string }>();
  const meal = params.meal ?? "snack";
  const date = params.date ?? new Date().toISOString().slice(0, 10);

  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [barcode, setBarcode] = useState("");
  const [product, setProduct] = useState<NormalizedFood | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [servingGrams, setServingGrams] = useState("100");
  const [adding, setAdding] = useState(false);
  const [selectedMeal, setSelectedMeal] = useState(meal);

  const lockRef = useRef(false);

  const lookupBarcode = async (code: string) => {
    setBarcode(code);
    setLookingUp(true);
    setNotFound(false);
    setProduct(null);

    try {
      const res = await apiFetch<{ product: NormalizedFood | null }>(
        `/api/nutrition/barcode/${code}`,
      );
      if (res.product) {
        setProduct(res.product);
        setServingGrams(String(res.product.servingSize || 100));
      } else {
        setNotFound(true);
      }
    } catch (err) {
      console.error("Barcode lookup failed:", err);
      setNotFound(true);
    } finally {
      setLookingUp(false);
    }
  };

  const handleBarCodeScanned = ({ data }: { data: string }) => {
    if (lockRef.current) return;
    lockRef.current = true;
    setScanned(true);
    lookupBarcode(data);
  };

  const handleAddFood = async () => {
    if (!product) return;
    setAdding(true);
    const factor = parseFloat(servingGrams) / 100;
    const n = product.per100g;

    try {
      await apiPost("/api/nutrition/log", {
        date,
        meal: selectedMeal,
        name: product.name,
        brand: product.brand || undefined,
        barcode: product.offCode || undefined,
        offProductId: product.offCode || undefined,
        servingSize: parseFloat(servingGrams),
        servingUnit: "g",
        calories: Math.round(n.calories * factor),
        protein: Math.round(n.protein * factor * 10) / 10,
        carbs: Math.round(n.carbs * factor * 10) / 10,
        fat: Math.round(n.fat * factor * 10) / 10,
        fiber: Math.round(n.fiber * factor * 10) / 10,
        sugar: Math.round(n.sugar * factor * 10) / 10,
        sodium: Math.round(n.sodium * factor),
        saturatedFat: Math.round(n.saturatedFat * factor * 10) / 10,
      });
      router.back();
    } catch (err) {
      console.error("Failed to add food:", err);
    } finally {
      setAdding(false);
    }
  };

  const resetScan = () => {
    setScanned(false);
    setProduct(null);
    setNotFound(false);
    setBarcode("");
    lockRef.current = false;
  };

  // Permission not determined yet
  if (!permission) {
    return (
      <SafeAreaView style={s.container}>
        <View style={s.center}>
          <ActivityIndicator color={colors.steel} />
        </View>
      </SafeAreaView>
    );
  }

  // Permission denied
  if (!permission.granted) {
    return (
      <SafeAreaView style={s.container}>
        <View style={s.center}>
          <Ionicons name="camera-outline" size={48} color={colors.muted} />
          <Text style={s.permTitle}>Camera Access Required</Text>
          <Text style={s.permSub}>
            We need camera access to scan barcodes on food packages.
          </Text>
          <Pressable style={s.permBtn} onPress={requestPermission}>
            <Text style={s.permBtnText}>Grant Permission</Text>
          </Pressable>
          <Pressable style={s.backLink} onPress={() => router.back()}>
            <Text style={s.backLinkText}>Go Back</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.container} edges={["top"]}>
      {/* Header */}
      <View style={s.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="arrow-back" size={22} color={colors.chalk} />
        </Pressable>
        <Text style={s.headerTitle}>Scan Barcode</Text>
        <View style={{ width: 22 }} />
      </View>

      {!scanned ? (
        /* Camera viewfinder */
        <View style={s.cameraWrap}>
          <CameraView
            style={s.camera}
            facing="back"
            barcodeScannerSettings={{
              barcodeTypes: [
                "ean13",
                "ean8",
                "upc_a",
                "upc_e",
                "code128",
                "code39",
              ],
            }}
            onBarcodeScanned={handleBarCodeScanned}
          />
          {/* Viewfinder overlay */}
          <View style={s.overlay}>
            <View style={s.overlayTop} />
            <View style={s.overlayMiddle}>
              <View style={s.overlaySide} />
              <View style={s.viewfinder}>
                <View style={[s.corner, s.cornerTL]} />
                <View style={[s.corner, s.cornerTR]} />
                <View style={[s.corner, s.cornerBL]} />
                <View style={[s.corner, s.cornerBR]} />
              </View>
              <View style={s.overlaySide} />
            </View>
            <View style={s.overlayBottom}>
              <Text style={s.scanHint}>
                Point camera at a barcode on the food package
              </Text>
            </View>
          </View>
        </View>
      ) : lookingUp ? (
        /* Looking up product */
        <View style={s.center}>
          <ActivityIndicator size="large" color={colors.ember} />
          <Text style={s.lookupText}>Looking up {barcode}…</Text>
        </View>
      ) : notFound ? (
        /* Product not found */
        <View style={s.center}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.warning} />
          <Text style={s.notFoundTitle}>Product Not Found</Text>
          <Text style={s.notFoundSub}>
            Barcode {barcode} wasn't found in the Open Food Facts database.
          </Text>
          <Pressable style={s.retryBtn} onPress={resetScan}>
            <Ionicons name="scan-outline" size={18} color={colors.chalk} />
            <Text style={s.retryBtnText}>Scan Again</Text>
          </Pressable>
          <Pressable style={s.backLink} onPress={() => router.back()}>
            <Text style={s.backLinkText}>Go Back</Text>
          </Pressable>
        </View>
      ) : product ? (
        /* Product found — confirm & add */
        <View style={s.resultWrap}>
          <ProductCard
            product={product}
            servingGrams={servingGrams}
            setServingGrams={setServingGrams}
            selectedMeal={selectedMeal}
            setSelectedMeal={setSelectedMeal}
          />

          <View style={s.actionRow}>
            <Pressable style={s.scanAgainBtn} onPress={resetScan}>
              <Ionicons name="scan-outline" size={16} color={colors.steel} />
              <Text style={s.scanAgainText}>Scan Again</Text>
            </Pressable>
            <Pressable
              style={[s.addBtn, adding && { opacity: 0.5 }]}
              onPress={handleAddFood}
              disabled={adding}
            >
              <Ionicons name="add" size={18} color="#fff" />
              <Text style={s.addBtnText}>
                {adding ? "Adding…" : "Add Food"}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

// ═══════════════════════════════════════════════════════════════
// PRODUCT CARD
// ═══════════════════════════════════════════════════════════════

const MEAL_OPTIONS = [
  { key: "breakfast", label: "Breakfast" },
  { key: "lunch", label: "Lunch" },
  { key: "dinner", label: "Dinner" },
  { key: "snack", label: "Snack" },
];

function ProductCard({
  product,
  servingGrams,
  setServingGrams,
  selectedMeal,
  setSelectedMeal,
}: {
  product: NormalizedFood;
  servingGrams: string;
  setServingGrams: (v: string) => void;
  selectedMeal: string;
  setSelectedMeal: (v: string) => void;
}) {
  const factor = (parseFloat(servingGrams) || 0) / 100;
  const n = product.per100g;

  return (
    <View style={s.productCard}>
      {/* Product info */}
      <View style={s.productHeader}>
        <View style={{ flex: 1 }}>
          <Text style={s.productName}>{product.name}</Text>
          <Text style={s.productBrand}>
            {product.brand || "Generic"}
            {product.nutriScore
              ? ` · Nutri-Score ${product.nutriScore.toUpperCase()}`
              : ""}
          </Text>
        </View>
      </View>

      {/* Meal selector */}
      <View style={s.mealSelector}>
        {MEAL_OPTIONS.map((opt) => (
          <Pressable
            key={opt.key}
            style={[
              s.mealPill,
              selectedMeal === opt.key && s.mealPillActive,
            ]}
            onPress={() => setSelectedMeal(opt.key)}
          >
            <Text
              style={[
                s.mealPillText,
                selectedMeal === opt.key && s.mealPillTextActive,
              ]}
            >
              {opt.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Serving size */}
      <View style={s.servingRow}>
        <Text style={s.servingLabel}>Serving (g)</Text>
        <TextInput
          style={s.servingInput}
          value={servingGrams}
          onChangeText={setServingGrams}
          keyboardType="numeric"
          selectTextOnFocus
        />
      </View>

      {/* Nutrition preview */}
      <View style={s.nutritionGrid}>
        <NutriCell
          label="Calories"
          value={Math.round(n.calories * factor)}
          unit="kcal"
          accent={colors.chalk}
        />
        <NutriCell
          label="Protein"
          value={Math.round(n.protein * factor * 10) / 10}
          unit="g"
          accent="#60a5fa"
        />
        <NutriCell
          label="Carbs"
          value={Math.round(n.carbs * factor * 10) / 10}
          unit="g"
          accent={colors.warning}
        />
        <NutriCell
          label="Fat"
          value={Math.round(n.fat * factor * 10) / 10}
          unit="g"
          accent="#f87171"
        />
      </View>

      {/* Extra macros */}
      <View style={s.extraRow}>
        <Text style={s.extraItem}>
          Fiber {Math.round(n.fiber * factor * 10) / 10}g
        </Text>
        <Text style={s.extraItem}>
          Sugar {Math.round(n.sugar * factor * 10) / 10}g
        </Text>
        <Text style={s.extraItem}>
          Sodium {Math.round(n.sodium * factor)}mg
        </Text>
        <Text style={s.extraItem}>
          Sat Fat {Math.round(n.saturatedFat * factor * 10) / 10}g
        </Text>
      </View>
    </View>
  );
}

function NutriCell({
  label,
  value,
  unit,
  accent,
}: {
  label: string;
  value: number;
  unit: string;
  accent: string;
}) {
  return (
    <View style={{ alignItems: "center", flex: 1 }}>
      <Text style={[s.nutriVal, { color: accent }]}>
        {value}
        <Text style={s.nutriUnit}> {unit}</Text>
      </Text>
      <Text style={s.nutriLabel}>{label}</Text>
    </View>
  );
}

// ═══════════════════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════════════════

const VIEWFINDER_SIZE = 260;

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg0 },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing.xl,
  },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  headerTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 16,
    color: colors.chalk,
  },

  // Camera
  cameraWrap: { flex: 1, position: "relative" },
  camera: { flex: 1 },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
  },
  overlayTop: { flex: 1, width: "100%", backgroundColor: "rgba(0,0,0,0.6)" },
  overlayMiddle: { flexDirection: "row" },
  overlaySide: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)" },
  viewfinder: {
    width: VIEWFINDER_SIZE,
    height: VIEWFINDER_SIZE,
    position: "relative",
  },
  overlayBottom: {
    flex: 1,
    width: "100%",
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
    paddingTop: spacing.xl,
  },

  // Corners
  corner: {
    position: "absolute",
    width: 24,
    height: 24,
    borderColor: colors.ember,
  },
  cornerTL: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3 },
  cornerTR: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3 },
  cornerBL: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3 },
  cornerBR: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3 },

  scanHint: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.chalkSoft,
    textAlign: "center",
  },

  // Permission
  permTitle: {
    fontFamily: fonts.displayBold,
    fontSize: 18,
    color: colors.chalk,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  permSub: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.steel,
    textAlign: "center",
    marginBottom: spacing.xl,
    lineHeight: 20,
  },
  permBtn: {
    backgroundColor: colors.ember,
    borderRadius: radius.md,
    paddingHorizontal: 28,
    paddingVertical: 14,
  },
  permBtnText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: "#fff",
  },
  backLink: { marginTop: spacing.lg },
  backLinkText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    color: colors.steel,
  },

  // Lookup
  lookupText: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.steel,
    marginTop: spacing.md,
  },

  // Not found
  notFoundTitle: {
    fontFamily: fonts.displayBold,
    fontSize: 18,
    color: colors.chalk,
    marginTop: spacing.lg,
    marginBottom: spacing.xs,
  },
  notFoundSub: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.steel,
    textAlign: "center",
    marginBottom: spacing.xl,
    lineHeight: 20,
  },
  retryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.panel2,
    borderRadius: radius.md,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.lineStrong,
  },
  retryBtnText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.chalk,
  },

  // Result
  resultWrap: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },

  // Product card
  productCard: {
    backgroundColor: colors.panel,
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  productHeader: {
    flexDirection: "row",
    gap: 12,
    marginBottom: spacing.md,
  },
  productName: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 16,
    color: colors.chalk,
  },
  productBrand: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.steel,
    marginTop: 2,
  },

  // Meal selector
  mealSelector: {
    flexDirection: "row",
    gap: 6,
    marginBottom: spacing.md,
  },
  mealPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: radius.sm,
    backgroundColor: colors.panel2,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.line,
  },
  mealPillActive: {
    borderColor: colors.ember,
    backgroundColor: "rgba(255,77,31,0.08)",
  },
  mealPillText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    color: colors.steel,
  },
  mealPillTextActive: { color: colors.ember },

  // Serving
  servingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  servingLabel: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.steel,
  },
  servingInput: {
    backgroundColor: colors.bg1,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.lineStrong,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.chalk,
    width: 90,
    textAlign: "center",
  },

  // Nutrition grid
  nutritionGrid: {
    flexDirection: "row",
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  nutriVal: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 18,
  },
  nutriUnit: {
    fontSize: 11,
    color: colors.steel,
  },
  nutriLabel: {
    fontFamily: fonts.body,
    fontSize: 9,
    color: colors.steel,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginTop: 2,
  },

  // Extra macros
  extraRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  extraItem: {
    fontFamily: fonts.body,
    fontSize: 10,
    color: colors.steel,
  },

  // Action buttons
  actionRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: spacing.lg,
  },
  scanAgainBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.lineStrong,
  },
  scanAgainText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.steel,
  },
  addBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: colors.ember,
    borderRadius: radius.md,
    paddingVertical: 14,
  },
  addBtnText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: "#fff",
  },
});
