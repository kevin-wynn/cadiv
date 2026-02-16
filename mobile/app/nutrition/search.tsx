import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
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

const MEAL_OPTIONS = [
  { key: "breakfast", label: "Breakfast" },
  { key: "lunch", label: "Lunch" },
  { key: "dinner", label: "Dinner" },
  { key: "snack", label: "Snack" },
];

// ═══════════════════════════════════════════════════════════════
// MAIN SCREEN
// ═══════════════════════════════════════════════════════════════

export default function FoodSearchScreen() {
  const params = useLocalSearchParams<{ meal?: string; date?: string }>();
  const date = params.date ?? new Date().toISOString().slice(0, 10);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<NormalizedFood[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [selected, setSelected] = useState<NormalizedFood | null>(null);
  const [servingGrams, setServingGrams] = useState("100");
  const [selectedMeal, setSelectedMeal] = useState(params.meal ?? "snack");
  const [adding, setAdding] = useState(false);

  const doSearch = async () => {
    if (!query.trim()) return;
    setSearching(true);
    setSearched(true);
    try {
      const res = await apiFetch<{ foods: NormalizedFood[]; total: number }>(
        `/api/nutrition/search?q=${encodeURIComponent(query.trim())}`,
      );
      setResults(res.foods);
    } catch (err) {
      console.error("Search failed:", err);
    } finally {
      setSearching(false);
    }
  };

  const handleSelect = (food: NormalizedFood) => {
    setSelected(food);
    setServingGrams(String(food.servingSize || 100));
  };

  const handleAdd = async () => {
    if (!selected) return;
    setAdding(true);
    const factor = parseFloat(servingGrams) / 100;
    const n = selected.per100g;

    try {
      await apiPost("/api/nutrition/log", {
        date,
        meal: selectedMeal,
        name: selected.name,
        brand: selected.brand || undefined,
        barcode: selected.offCode || undefined,
        offProductId: selected.offCode || undefined,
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

  return (
    <SafeAreaView style={s.container} edges={["top"]}>
      {/* Header */}
      <View style={s.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="arrow-back" size={22} color={colors.chalk} />
        </Pressable>
        <Text style={s.headerTitle}>Search Foods</Text>
        <View style={{ width: 22 }} />
      </View>

      {!selected ? (
        <>
          {/* Search bar */}
          <View style={s.searchRow}>
            <TextInput
              style={s.searchInput}
              placeholder="Search foods…"
              placeholderTextColor={colors.muted}
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={doSearch}
              returnKeyType="search"
              autoFocus
            />
            <Pressable
              style={s.searchBtn}
              onPress={doSearch}
              disabled={searching}
            >
              {searching ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Ionicons name="search" size={18} color="#fff" />
              )}
            </Pressable>
          </View>

          {/* Results */}
          <FlatList
            data={results}
            keyExtractor={(item) => item.offCode}
            contentContainerStyle={{ paddingBottom: 40 }}
            ListEmptyComponent={
              searched && !searching ? (
                <View style={s.emptyWrap}>
                  <Ionicons
                    name="search-outline"
                    size={36}
                    color={colors.muted}
                  />
                  <Text style={s.emptyText}>No results found</Text>
                </View>
              ) : null
            }
            renderItem={({ item }) => {
              const n = item.per100g;
              const totalMacroCal = n.protein * 4 + n.carbs * 4 + n.fat * 9;
              const pPct =
                totalMacroCal > 0
                  ? Math.round(((n.protein * 4) / totalMacroCal) * 100)
                  : 0;
              const cPct =
                totalMacroCal > 0
                  ? Math.round(((n.carbs * 4) / totalMacroCal) * 100)
                  : 0;
              const fPct = 100 - pPct - cPct;
              return (
                <Pressable
                  style={({ pressed }) => [
                    s.resultCard,
                    pressed && { opacity: 0.8 },
                  ]}
                  onPress={() => handleSelect(item)}
                >
                  <View style={s.resultTop}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={s.resultName} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <Text style={s.resultSub}>
                        {item.brand || "Generic"}
                        {item.servingLabel ? ` · ${item.servingLabel}` : ""}
                      </Text>
                    </View>
                    <View style={s.resultCalWrap}>
                      <Text style={s.resultCalVal}>{n.calories}</Text>
                      <Text style={s.resultCalUnit}>kcal</Text>
                    </View>
                  </View>
                  {/* Macro strip */}
                  <View style={s.macroStrip}>
                    <View
                      style={[
                        s.macroStripSeg,
                        { flex: pPct || 1, backgroundColor: "#60a5fa" },
                      ]}
                    />
                    <View
                      style={[
                        s.macroStripSeg,
                        { flex: cPct || 1, backgroundColor: colors.warning },
                      ]}
                    />
                    <View
                      style={[
                        s.macroStripSeg,
                        { flex: fPct || 1, backgroundColor: "#f87171" },
                      ]}
                    />
                  </View>
                  <View style={s.resultMacroRow}>
                    <Text style={[s.resultMacro, { color: "#60a5fa" }]}>
                      P {n.protein}g
                    </Text>
                    <Text style={[s.resultMacro, { color: colors.warning }]}>
                      C {n.carbs}g
                    </Text>
                    <Text style={[s.resultMacro, { color: "#f87171" }]}>
                      F {n.fat}g
                    </Text>
                    {item.nutriScore && (
                      <View
                        style={[
                          s.nutriBadge,
                          {
                            backgroundColor:
                              item.nutriScore === "a" || item.nutriScore === "b"
                                ? "rgba(74,222,128,0.12)"
                                : item.nutriScore === "c"
                                  ? "rgba(245,158,11,0.12)"
                                  : "rgba(239,68,68,0.12)",
                          },
                        ]}
                      >
                        <Text
                          style={[
                            s.nutriBadgeText,
                            {
                              color:
                                item.nutriScore === "a" ||
                                item.nutriScore === "b"
                                  ? colors.positive
                                  : item.nutriScore === "c"
                                    ? colors.warning
                                    : colors.danger,
                            },
                          ]}
                        >
                          {item.nutriScore.toUpperCase()}
                        </Text>
                      </View>
                    )}
                    <View style={{ flex: 1 }} />
                    <Text style={s.resultPer100}>per 100g</Text>
                  </View>
                </Pressable>
              );
            }}
          />
        </>
      ) : (
        /* Selected food — confirm & add */
        <View style={s.detailWrap}>
          <View style={s.productCard}>
            <Text style={s.productName}>{selected.name}</Text>
            <Text style={s.productBrand}>
              {selected.brand || "Generic"}
              {selected.servingLabel ? ` · ${selected.servingLabel}` : ""}
            </Text>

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
            {(() => {
              const factor = (parseFloat(servingGrams) || 0) / 100;
              const n = selected.per100g;
              return (
                <View style={s.nutritionGrid}>
                  <NCell
                    label="Calories"
                    val={Math.round(n.calories * factor)}
                    unit="kcal"
                    color={colors.chalk}
                  />
                  <NCell
                    label="Protein"
                    val={Math.round(n.protein * factor * 10) / 10}
                    unit="g"
                    color="#60a5fa"
                  />
                  <NCell
                    label="Carbs"
                    val={Math.round(n.carbs * factor * 10) / 10}
                    unit="g"
                    color={colors.warning}
                  />
                  <NCell
                    label="Fat"
                    val={Math.round(n.fat * factor * 10) / 10}
                    unit="g"
                    color="#f87171"
                  />
                </View>
              );
            })()}
          </View>

          <View style={s.actionRow}>
            <Pressable style={s.backBtn} onPress={() => setSelected(null)}>
              <Text style={s.backBtnText}>Back</Text>
            </Pressable>
            <Pressable
              style={[s.addBtn, adding && { opacity: 0.5 }]}
              onPress={handleAdd}
              disabled={adding}
            >
              <Ionicons name="add" size={18} color="#fff" />
              <Text style={s.addBtnText}>
                {adding ? "Adding…" : "Add Food"}
              </Text>
            </Pressable>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

function NCell({
  label,
  val,
  unit,
  color,
}: {
  label: string;
  val: number;
  unit: string;
  color: string;
}) {
  return (
    <View style={{ alignItems: "center", flex: 1 }}>
      <Text style={[s.nVal, { color }]}>
        {val}
        <Text style={s.nUnit}> {unit}</Text>
      </Text>
      <Text style={s.nLabel}>{label}</Text>
    </View>
  );
}

// ═══════════════════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════════════════

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg0 },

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

  // Search
  searchRow: {
    flexDirection: "row",
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    backgroundColor: colors.panel,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.lineStrong,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.chalk,
  },
  searchBtn: {
    backgroundColor: colors.ember,
    borderRadius: radius.md,
    width: 44,
    justifyContent: "center",
    alignItems: "center",
  },

  // Empty
  emptyWrap: {
    alignItems: "center",
    paddingTop: 60,
    gap: 12,
  },
  emptyText: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.steel,
  },

  // Result card
  resultCard: {
    marginHorizontal: spacing.lg,
    marginBottom: 8,
    backgroundColor: colors.panel,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
  },
  resultTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 8,
  },
  resultName: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.chalk,
  },
  resultSub: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.steel,
    marginTop: 2,
  },
  resultCalWrap: {
    alignItems: "center",
    backgroundColor: "#1a1a1a",
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  resultCalVal: {
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.chalk,
  },
  resultCalUnit: {
    fontFamily: fonts.body,
    fontSize: 8,
    color: colors.steel,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  macroStrip: {
    flexDirection: "row",
    height: 3,
    borderRadius: 2,
    overflow: "hidden",
    marginBottom: 6,
    gap: 1,
  },
  macroStripSeg: {
    height: "100%",
    borderRadius: 1,
  },
  resultMacroRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  resultMacro: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    letterSpacing: 0.3,
  },
  resultPer100: {
    fontFamily: fonts.body,
    fontSize: 9,
    color: colors.muted,
  },
  nutriBadge: {
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  nutriBadgeText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    textTransform: "uppercase",
  },

  // Detail
  detailWrap: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  productCard: {
    backgroundColor: colors.panel,
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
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
    marginBottom: spacing.md,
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

  // Nutrition
  nutritionGrid: {
    flexDirection: "row",
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  nVal: { fontFamily: fonts.bodySemiBold, fontSize: 18 },
  nUnit: { fontSize: 11, color: colors.steel },
  nLabel: {
    fontFamily: fonts.body,
    fontSize: 9,
    color: colors.steel,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginTop: 2,
  },

  // Actions
  actionRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: spacing.lg,
  },
  backBtn: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.lineStrong,
  },
  backBtnText: {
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
