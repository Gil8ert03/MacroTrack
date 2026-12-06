export type MealKey = 'desayuno' | 'colacion_am' | 'comida' | 'colacion_pm' | 'cena' | 'otros';

export const MEALS: { key: MealKey; label: string; icon: string }[] = [
  { key: 'desayuno', label: 'Desayuno', icon: 'sunrise' },
  { key: 'colacion_am', label: 'Colación matutina', icon: 'apple' },
  { key: 'comida', label: 'Comida', icon: 'sun' },
  { key: 'colacion_pm', label: 'Colación vespertina', icon: 'cookie' },
  { key: 'cena', label: 'Cena', icon: 'moon' },
  { key: 'otros', label: 'Otros', icon: 'dots' },
];

const DEFAULT_LABELS = Object.fromEntries(MEALS.map((m) => [m.key, m.label])) as Record<MealKey, string>;

/** Aplica los nombres de comidas personalizados (p. ej. "Pre-entreno" en lugar de "Desayuno"). */
export function applyMealLabels(custom: Partial<Record<MealKey, string>> | undefined) {
  for (const m of MEALS) m.label = custom?.[m.key]?.trim() || DEFAULT_LABELS[m.key];
}
export const defaultMealLabel = (k: MealKey) => DEFAULT_LABELS[k];

export const mealLabel = (k: MealKey) => MEALS.find((m) => m.key === k)?.label ?? k;

/** Unidad en la que se expresan los valores nutricionales de referencia. */
export type BaseUnit = 'g' | 'ml' | 'unidad' | 'porción';
export const BASE_UNITS: BaseUnit[] = ['g', 'ml', 'unidad', 'porción'];

export type FoodSource = 'custom' | 'off' | 'usda' | 'mx';

/** Valores nutricionales por cada `baseAmount` `baseUnit` (p. ej. por 100 g). */
export interface Nutrients {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

/** Medida personalizada: "1 taza" equivale a `amount` unidades base. */
export interface Measure {
  label: string;
  amount: number;
}

export interface Food extends Nutrients {
  id: string;
  source: FoodSource;
  /** Código de barras (OFF) o fdcId (USDA). Vacío para alimentos propios. */
  sourceId: string;
  name: string;
  brand: string;
  baseAmount: number;
  baseUnit: BaseUnit;
  measures: Measure[];
  tags: string[];
  favorite: 0 | 1;
  /** Categoría de comida sugerida (opcional). */
  category: MealKey | '';
  useCount: number;
  lastUsed: number;
  /** Si es una receta propia: sus ingredientes. Los valores del alimento se calculan a partir de ellos. */
  recipe?: Recipe;
  /** Nota sobre el origen de los valores (p. ej. "estimación"). */
  note?: string;
  createdAt: number;
  updatedAt: number;
}

/** Alimento en memoria (p. ej. resultado de búsqueda externa) que aún no se guarda. */
export type FoodDraft = Omit<Food, 'id' | 'useCount' | 'lastUsed' | 'createdAt' | 'updatedAt'> & { id?: string };

export interface Entry {
  id: string;
  date: string; // YYYY-MM-DD (fecha local)
  meal: MealKey;
  foodId: string;
  /** Copia del alimento al registrar, para que el historial no cambie si se edita o borra el alimento. */
  food: FoodSnap;
  /** Si vino del plan de alimentación: qué opción se marcó. */
  plan?: { optionId: string; label: string };
  quantity: number;
  /** Etiqueta de la unidad elegida: la unidad base o la etiqueta de una medida. */
  unitLabel: string;
  /** Cantidad equivalente en unidades base (p. ej. gramos). */
  baseQty: number;
  createdAt: number;
}

export interface Goals extends Nutrients {}

export interface Settings {
  id: 'app';
  goals: Goals;
  theme: 'light' | 'dark' | 'system';
  energyUnit: 'kcal' | 'kJ';
  weightUnit: 'g' | 'oz';
  usdaApiKey: string;
  mealLabels?: Partial<Record<MealKey, string>>;
  profile?: Profile;
  /** Si es true, las metas diarias siguen el promedio del plan cargado. */
  goalsFromPlan?: boolean;
}

export interface Tag {
  name: string;
  createdAt: number;
}

export type FoodSnap = Pick<Food, 'name' | 'brand' | 'baseAmount' | 'baseUnit' | 'kcal' | 'protein' | 'carbs' | 'fat' | 'measures' | 'source'>;

/** Un alimento con su cantidad, usado en el plan y en recetas. */
export interface PlanItem {
  foodId: string;
  food: FoodSnap;
  quantity: number;
  unitLabel: string;
  baseQty: number;
}

export interface Recipe {
  items: PlanItem[];
  servings: number;
  /** Peso total cocinado en gramos (opcional). */
  totalWeight?: number;
}

/** Parte de una opción del plan. Si tiene varias `choices`, se elige una (p. ej. "200 g jamón o 150 g panela"). */
export interface PlanComponent {
  id: string;
  choices: PlanItem[][];
}

export interface PlanOption {
  id: string;
  label: string;
  title?: string;
  components: PlanComponent[];
  note?: string;
}

export interface DietPlan {
  id: 'current';
  name: string;
  meals: Partial<Record<MealKey, PlanOption[]>>;
  notes?: string[];
  updatedAt: number;
}

export interface WeightEntry {
  date: string;
  kg: number;
  createdAt: number;
}

export interface Profile {
  sex: 'h' | 'm' | '';
  age: number;
  heightCm: number;
  activity: number; // índice en ACTIVITY
  goal: 'lose' | 'maintain' | 'gain';
  rate: number; // kg por semana (pérdida o ganancia)
  proteinPerKg: number;
  fatPct: number;
}
