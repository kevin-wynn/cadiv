// ═══════════════════════════════════════════════════════════════
// Open Food Facts API Client
// https://openfoodfacts.github.io/openfoodfacts-server/api/
// ═══════════════════════════════════════════════════════════════

const OFF_BASE = "https://world.openfoodfacts.org";
const USER_AGENT = "Cadiv/1.0 (https://cadiv.cc)";

// ---- Types ----

export interface OffProduct {
  code: string;
  product_name: string;
  brands: string;
  image_thumb_url?: string;
  nutriments: {
    "energy-kcal_100g"?: number;
    "energy-kcal"?: number;
    proteins_100g?: number;
    proteins?: number;
    carbohydrates_100g?: number;
    carbohydrates?: number;
    fat_100g?: number;
    fat?: number;
    fiber_100g?: number;
    fiber?: number;
    sugars_100g?: number;
    sugars?: number;
    sodium_100g?: number;
    sodium?: number;
    "saturated-fat_100g"?: number;
    "saturated-fat"?: number;
  };
  serving_size?: string;
  serving_quantity?: number;
  nutrition_grades?: string; // "a" | "b" | "c" | "d" | "e"
}

export interface OffSearchResult {
  count: number;
  page: number;
  page_size: number;
  products: OffProduct[];
}

export interface NormalizedFood {
  offCode: string;
  name: string;
  brand: string;
  imageUrl?: string;
  nutriScore?: string;
  servingSize: number; // grams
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

// ---- Search ----

export async function searchFoods(
  query: string,
  page: number = 1,
  pageSize: number = 20,
): Promise<{ foods: NormalizedFood[]; total: number }> {
  const url = new URL(`${OFF_BASE}/cgi/search.pl`);
  url.searchParams.set("search_terms", query);
  url.searchParams.set("json", "1");
  url.searchParams.set("page", String(page));
  url.searchParams.set("page_size", String(pageSize));
  url.searchParams.set("fields", "code,product_name,brands,image_thumb_url,nutriments,serving_size,serving_quantity,nutrition_grades");

  const res = await fetch(url.toString(), {
    headers: { "User-Agent": USER_AGENT },
  });

  if (!res.ok) {
    throw new Error(`OFF search failed: ${res.status}`);
  }

  const data = (await res.json()) as OffSearchResult;

  const foods = data.products
    .filter((p) => p.product_name && p.nutriments)
    .map(normalizeProduct);

  return { foods, total: data.count };
}

// ---- Get by barcode ----

export async function getProductByBarcode(
  barcode: string,
): Promise<NormalizedFood | null> {
  const url = `${OFF_BASE}/api/v2/product/${barcode}?fields=code,product_name,brands,image_thumb_url,nutriments,serving_size,serving_quantity,nutrition_grades`;

  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT },
  });

  if (!res.ok) return null;

  const data = await res.json();
  if (!data.product || data.status === 0) return null;

  return normalizeProduct(data.product);
}

// ---- Normalize ----

function normalizeProduct(p: OffProduct): NormalizedFood {
  const n = p.nutriments || {};

  // Determine serving size in grams
  let servingSize = 100;
  let servingLabel = "100g";
  if (p.serving_quantity && p.serving_quantity > 0) {
    servingSize = p.serving_quantity;
    servingLabel = p.serving_size || `${servingSize}g`;
  } else if (p.serving_size) {
    // Try to parse grams from serving_size string like "30g" or "1 cup (240ml)"
    const match = p.serving_size.match(/(\d+(?:\.\d+)?)\s*g/i);
    if (match) {
      servingSize = parseFloat(match[1]);
      servingLabel = p.serving_size;
    }
  }

  return {
    offCode: p.code || "",
    name: p.product_name || "Unknown",
    brand: p.brands || "",
    imageUrl: p.image_thumb_url,
    nutriScore: p.nutrition_grades,
    servingSize,
    servingLabel,
    per100g: {
      calories: n["energy-kcal_100g"] ?? 0,
      protein: n.proteins_100g ?? 0,
      carbs: n.carbohydrates_100g ?? 0,
      fat: n.fat_100g ?? 0,
      fiber: n.fiber_100g ?? 0,
      sugar: n.sugars_100g ?? 0,
      sodium: (n.sodium_100g ?? 0) * 1000, // convert g to mg
      saturatedFat: n["saturated-fat_100g"] ?? 0,
    },
  };
}

// ---- Helper: scale nutrition to serving ----

export function scaleToServing(
  per100g: NormalizedFood["per100g"],
  servingGrams: number,
): {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodium: number;
  saturatedFat: number;
} {
  const factor = servingGrams / 100;
  return {
    calories: Math.round(per100g.calories * factor),
    protein: Math.round(per100g.protein * factor * 10) / 10,
    carbs: Math.round(per100g.carbs * factor * 10) / 10,
    fat: Math.round(per100g.fat * factor * 10) / 10,
    fiber: Math.round(per100g.fiber * factor * 10) / 10,
    sugar: Math.round(per100g.sugar * factor * 10) / 10,
    sodium: Math.round(per100g.sodium * factor),
    saturatedFat: Math.round(per100g.saturatedFat * factor * 10) / 10,
  };
}
