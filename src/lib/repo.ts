import { db, uid } from '../db';
import type { DietPlan, Entry, Food, FoodDraft, FoodSnap, MealKey, PlanItem, PlanOption, Settings, WeightEntry } from '../types';
import { cleanTag, norm } from './text';
import { planDailyAverage } from './plan';

export const DEFAULT_SETTINGS: Settings = {
  id: 'app',
  // Valores ilustrativos, no recomendaciones. Se cambian en Ajustes.
  goals: { kcal: 2000, protein: 120, carbs: 220, fat: 65 },
  theme: 'light',
  energyUnit: 'kcal',
  weightUnit: 'g',
  usdaApiKey: '',
};

export const DEFAULT_PROFILE = { sex: '' as const, age: 0, heightCm: 0, activity: 2, goal: 'maintain' as const, rate: 0.5, proteinPerKg: 1.8, fatPct: 25 };

export async function getSettings(): Promise<Settings> {
  const s = await db.settings.get('app');
  return { ...DEFAULT_SETTINGS, ...s, goals: { ...DEFAULT_SETTINGS.goals, ...s?.goals } };
}

export async function saveSettings(patch: Partial<Settings>) {
  const cur = await getSettings();
  const next = { ...cur, ...patch, id: 'app' as const };
  await db.settings.put(next);
  if (patch.theme) {
    try {
      localStorage.setItem('mt-theme', patch.theme);
    } catch {
      /* ignore */
    }
  }
  return next;
}

/** Limpia y valida un alimento antes de guardarlo. */
function sanitize<T extends FoodDraft>(f: T): T {
  const num = (n: number) => (Number.isFinite(n) && n >= 0 ? n : 0);
  return {
    ...f,
    name: f.name.trim(),
    brand: (f.brand || '').trim(),
    kcal: num(f.kcal),
    protein: num(f.protein),
    carbs: num(f.carbs),
    fat: num(f.fat),
    baseAmount: f.baseAmount > 0 ? f.baseAmount : 100,
    measures: (f.measures || []).filter((m) => m.label.trim() && m.amount > 0),
    tags: [...new Set((f.tags || []).map(cleanTag).filter(Boolean))],
  };
}

/** Busca un alimento ya guardado equivalente (mismo origen externo, o mismo nombre+marca si es propio). */
export async function findExisting(d: FoodDraft): Promise<Food | undefined> {
  if (d.id) return db.foods.get(d.id);
  if (d.source !== 'custom' && d.sourceId) {
    return db.foods.where('[source+sourceId]').equals([d.source, d.sourceId]).first();
  }
  return undefined;
}

/** Crea o actualiza un alimento. Los externos se deduplican por origen + id. */
export async function upsertFood(draft: FoodDraft): Promise<Food> {
  const d = sanitize(draft);
  const now = Date.now();
  const existing = await findExisting(d);
  if (existing) {
    const next: Food = { ...existing, ...d, id: existing.id, updatedAt: now } as Food;
    await db.foods.put(next);
    await ensureTags(next.tags);
    return next;
  }
  const food: Food = { ...d, id: d.id || uid(), useCount: 0, lastUsed: 0, createdAt: now, updatedAt: now } as Food;
  await db.foods.put(food);
  await ensureTags(food.tags);
  return food;
}

export async function ensureTags(tags: string[]) {
  const now = Date.now();
  await db.tags.bulkPut(tags.map((name) => ({ name, createdAt: now }))).catch(() => undefined);
}

export async function deleteFood(id: string) {
  // Los registros conservan su copia del alimento, así que el historial no se pierde.
  await db.foods.delete(id);
}

export async function toggleFavorite(f: Food) {
  await db.foods.update(f.id, { favorite: f.favorite ? 0 : 1, updatedAt: Date.now() });
}

export async function deleteTag(name: string) {
  await db.transaction('rw', db.foods, db.tags, async () => {
    await db.tags.delete(name);
    const foods = await db.foods.where('tags').equals(name).toArray();
    for (const f of foods) await db.foods.update(f.id, { tags: f.tags.filter((t) => t !== name) });
  });
}

export async function renameTag(from: string, to: string) {
  const t = cleanTag(to);
  if (!t || t === from) return;
  await db.transaction('rw', db.foods, db.tags, async () => {
    await db.tags.delete(from);
    await db.tags.put({ name: t, createdAt: Date.now() });
    const foods = await db.foods.where('tags').equals(from).toArray();
    for (const f of foods) await db.foods.update(f.id, { tags: [...new Set(f.tags.map((x) => (x === from ? t : x)))] });
  });
}

export async function allTags(): Promise<string[]> {
  const [stored, foods] = await Promise.all([db.tags.toArray(), db.foods.toArray()]);
  const set = new Set(stored.map((t) => t.name));
  foods.forEach((f) => f.tags.forEach((t) => set.add(t)));
  return [...set].sort((a, b) => norm(a).localeCompare(norm(b)));
}

export const snap = (f: FoodSnap): FoodSnap => ({
  name: f.name,
  brand: f.brand,
  baseAmount: f.baseAmount,
  baseUnit: f.baseUnit,
  kcal: f.kcal,
  protein: f.protein,
  carbs: f.carbs,
  fat: f.fat,
  measures: f.measures || [],
  source: f.source,
});

/** Guarda (si hace falta) el alimento elegido y devuelve un PlanItem listo para planes y recetas. */
export async function toPlanItem(food: Food | FoodDraft, quantity: number, unitLabel: string, baseQty: number): Promise<PlanItem> {
  const saved = 'useCount' in food ? (food as Food) : (await findExisting(food)) ?? (await upsertFood(food));
  return { foodId: saved.id, food: snap(saved), quantity, unitLabel, baseQty };
}

export interface LogInput {
  food: FoodDraft | Food;
  date: string;
  meal: MealKey;
  quantity: number;
  unitLabel: string;
  baseQty: number;
}

/** Registra un consumo. Si el alimento viene de una búsqueda externa, se guarda para reutilizarlo. */
export async function logFood(input: LogInput): Promise<Entry> {
  return db.transaction('rw', db.foods, db.entries, db.tags, async () => {
    // Si el alimento externo ya estaba guardado, se reutiliza sin sobrescribir etiquetas ni favoritos.
    const saved =
      'useCount' in input.food
        ? (input.food as Food)
        : (await findExisting(input.food)) ?? (await upsertFood(input.food));
    const cur = (await db.foods.get(saved.id)) ?? saved;
    await db.foods.update(saved.id, { useCount: (cur.useCount || 0) + 1, lastUsed: Date.now() });
    const entry: Entry = {
      id: uid(),
      date: input.date,
      meal: input.meal,
      foodId: saved.id,
      food: snap(saved),
      quantity: input.quantity,
      unitLabel: input.unitLabel,
      baseQty: input.baseQty,
      createdAt: Date.now(),
    };
    await db.entries.add(entry);
    return entry;
  });
}

export async function updateEntry(id: string, patch: Partial<Pick<Entry, 'meal' | 'quantity' | 'unitLabel' | 'baseQty' | 'date'>>) {
  await db.entries.update(id, patch);
}

export async function deleteEntry(id: string) {
  await db.entries.delete(id);
}

/** Copia todas las entradas de una comida de un día a otro. */
export async function copyMeal(fromDate: string, meal: MealKey, toDate: string, toMeal: MealKey = meal) {
  const src = await db.entries.where('[date+meal]').equals([fromDate, meal]).toArray();
  const now = Date.now();
  await db.entries.bulkAdd(src.map((e, i) => ({ ...e, id: uid(), date: toDate, meal: toMeal, createdAt: now + i })));
  return src.length;
}

// ---------- Exportar / importar ----------

export interface Backup {
  app: 'macrotrack';
  version: 1;
  exportedAt: string;
  foods: Food[];
  entries: Entry[];
  tags: { name: string; createdAt: number }[];
  settings: Settings | undefined;
  plans?: DietPlan[];
  weights?: WeightEntry[];
}

export async function exportAll(): Promise<Backup> {
  const [foods, entries, tags, settings, plans, weights] = await Promise.all([
    db.foods.toArray(),
    db.entries.toArray(),
    db.tags.toArray(),
    db.settings.get('app'),
    db.plans.toArray(),
    db.weights.toArray(),
  ]);
  // La clave de USDA no se incluye en el respaldo.
  return {
    app: 'macrotrack',
    version: 1,
    exportedAt: new Date().toISOString(),
    foods,
    entries,
    tags,
    settings: settings ? { ...settings, usdaApiKey: '' } : undefined,
    plans,
    weights,
  };
}

export async function importAll(data: Backup, mode: 'merge' | 'replace') {
  if (!data || data.app !== 'macrotrack' || !Array.isArray(data.foods) || !Array.isArray(data.entries)) {
    throw new Error('El archivo no es un respaldo válido de MacroTrack.');
  }
  await db.transaction('rw', [db.foods, db.entries, db.tags, db.settings, db.plans, db.weights], async () => {
    if (mode === 'replace') {
      await Promise.all([db.foods.clear(), db.entries.clear(), db.tags.clear(), db.plans.clear(), db.weights.clear()]);
    }
    if (data.plans?.length) await db.plans.bulkPut(data.plans);
    if (data.weights?.length) await db.weights.bulkPut(data.weights);
    await db.foods.bulkPut(data.foods);
    await db.entries.bulkPut(data.entries);
    await db.tags.bulkPut(data.tags || []);
    if (data.settings) {
      const cur = await getSettings();
      await db.settings.put({ ...cur, ...data.settings, id: 'app', usdaApiKey: cur.usdaApiKey });
    }
  });
}

export async function wipeAll() {
  await db.transaction('rw', [db.foods, db.entries, db.tags, db.settings, db.plans, db.weights], async () => {
    await Promise.all([db.foods.clear(), db.entries.clear(), db.tags.clear(), db.settings.clear(), db.plans.clear(), db.weights.clear()]);
  });
}

// ---------- Plan de alimentación ----------

export const getPlan = () => db.plans.get('current');

/** Promedio diario del plan redondeado, listo para usarse como metas. */
export function planGoals(plan: DietPlan | undefined) {
  const a = planDailyAverage(plan);
  if (!a || a.kcal <= 0) return null;
  return { kcal: Math.round(a.kcal), protein: Math.round(a.protein), carbs: Math.round(a.carbs), fat: Math.round(a.fat) };
}

/** Usa el promedio del plan como metas y las mantiene sincronizadas con él. */
export async function applyPlanGoals() {
  const g = planGoals(await getPlan());
  if (!g) return false;
  await saveSettings({ goals: g, goalsFromPlan: true });
  return true;
}

export async function savePlan(plan: DietPlan) {
  await db.plans.put({ ...plan, id: 'current', updatedAt: Date.now() });
  const s = await getSettings();
  const g = s.goalsFromPlan ? planGoals(plan) : null;
  if (g) await db.settings.put({ ...s, goals: g, id: 'app' });
}

/** Modifica el plan guardado aplicando `fn` sobre una copia. */
export async function updatePlan(fn: (p: DietPlan) => void) {
  const cur = (await getPlan()) ?? { id: 'current' as const, name: 'Mi plan', meals: {}, updatedAt: 0 };
  const copy: DietPlan = JSON.parse(JSON.stringify(cur));
  fn(copy);
  await savePlan(copy);
}

/** Marca una opción del plan como comida: reemplaza lo que se haya marcado antes en ese tiempo. */
export async function markPlanOption(date: string, meal: MealKey, option: PlanOption, items: PlanItem[]) {
  await db.transaction('rw', db.entries, db.foods, async () => {
    const prev = await db.entries.where('[date+meal]').equals([date, meal]).filter((e) => !!e.plan).primaryKeys();
    await db.entries.bulkDelete(prev);
    const now = Date.now();
    await db.entries.bulkAdd(
      items.map((it, i) => ({
        id: uid(),
        date,
        meal,
        foodId: it.foodId,
        food: it.food,
        quantity: it.quantity,
        unitLabel: it.unitLabel,
        baseQty: it.baseQty,
        createdAt: now + i,
        plan: { optionId: option.id, label: option.label },
      })),
    );
    for (const it of items) {
      const f = await db.foods.get(it.foodId);
      if (f) await db.foods.update(f.id, { useCount: (f.useCount || 0) + 1, lastUsed: now });
    }
  });
}

export async function unmarkPlan(date: string, meal: MealKey) {
  const ids = await db.entries.where('[date+meal]').equals([date, meal]).filter((e) => !!e.plan).primaryKeys();
  await db.entries.bulkDelete(ids);
}

/** Importa un plan exportado (archivo .json) con sus alimentos. */
export interface PlanFile {
  app: 'macrotrack-plan';
  version: 1;
  plan: DietPlan;
  foods?: Food[];
  mealLabels?: Partial<Record<MealKey, string>>;
  weights?: WeightEntry[];
  profile?: Partial<Settings['profile']>;
}

export async function importPlanFile(data: PlanFile) {
  if (!data || data.app !== 'macrotrack-plan' || !data.plan?.meals) throw new Error('El archivo no es un plan de MacroTrack.');
  await db.transaction('rw', [db.foods, db.plans, db.settings, db.weights], async () => {
    // Si un alimento ya existe (mismo id u origen), se reutiliza y el plan apunta a él.
    const idMap = new Map<string, string>();
    for (const f of data.foods ?? []) {
      const ex =
        (await db.foods.get(f.id)) ??
        (f.source !== 'custom' && f.sourceId ? await db.foods.where('[source+sourceId]').equals([f.source, f.sourceId]).first() : undefined);
      if (ex) {
        idMap.set(f.id, ex.id);
        await db.foods.put({ ...f, id: ex.id, useCount: ex.useCount, lastUsed: ex.lastUsed, favorite: ex.favorite, tags: [...new Set([...ex.tags, ...f.tags])] });
      } else await db.foods.put(f);
    }
    const plan: DietPlan = JSON.parse(JSON.stringify(data.plan));
    Object.values(plan.meals).forEach((opts) =>
      opts?.forEach((o) => o.components.forEach((c) => c.choices.forEach((ch) => ch.forEach((it) => (it.foodId = idMap.get(it.foodId) ?? it.foodId))))),
    );
    await savePlan(plan);
    const cur = await getSettings();
    const patch: Partial<Settings> = {};
    if (data.mealLabels) patch.mealLabels = { ...cur.mealLabels, ...data.mealLabels };
    if (data.profile) patch.profile = { ...DEFAULT_PROFILE, ...cur.profile, ...data.profile } as Settings['profile'];
    // Al importar un plan, las metas pasan a ser su promedio diario (se puede cambiar en Ajustes).
    const g = planGoals(plan);
    if (g) Object.assign(patch, { goals: g, goalsFromPlan: true });
    await db.settings.put({ ...cur, ...patch, id: 'app' });
    for (const w of data.weights ?? []) if (!(await db.weights.get(w.date))) await db.weights.put(w);
  });
}

export async function exportPlanFile(): Promise<PlanFile | null> {
  const plan = await getPlan();
  if (!plan) return null;
  const ids = new Set<string>();
  Object.values(plan.meals).forEach((opts) => opts?.forEach((o) => o.components.forEach((c) => c.choices.forEach((ch) => ch.forEach((it) => ids.add(it.foodId))))));
  const foods = (await db.foods.bulkGet([...ids])).filter((f): f is Food => !!f);
  const s = await getSettings();
  return { app: 'macrotrack-plan', version: 1, plan, foods, mealLabels: s.mealLabels };
}

// ---------- Peso ----------

export const saveWeight = (date: string, kg: number) => db.weights.put({ date, kg, createdAt: Date.now() });
export const deleteWeight = (date: string) => db.weights.delete(date);
