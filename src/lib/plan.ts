import type { DietPlan, MealKey, Nutrients, PlanItem, PlanOption } from '../types';
import { MEALS } from '../types';
import { scale, sum, ZERO } from './nutrition';
import { fmt2 } from './format';

export const itemNutrients = (it: PlanItem): Nutrients => scale(it.food, it.baseQty);

/** Elección por defecto: la primera alternativa de cada componente. */
export const defaultPicks = (o: PlanOption) => o.components.map(() => 0);

export const pickedItems = (o: PlanOption, picks: number[] = defaultPicks(o)): PlanItem[] =>
  o.components.flatMap((c, i) => c.choices[Math.min(picks[i] ?? 0, c.choices.length - 1)] ?? []);

export const optionNutrients = (o: PlanOption, picks?: number[]) => sum(pickedItems(o, picks).map(itemNutrients));

const SHORT_UNITS = new Set(['g', 'ml', 'oz']);
export function itemText(it: PlanItem): string {
  const q = fmt2(it.quantity);
  const u = it.unitLabel;
  if (SHORT_UNITS.has(u)) return `${q} ${u} ${it.food.name}`;
  if (u === 'unidad' || u === 'porción') return `${q} ${it.food.name}`;
  return `${q} ${u.replace(/\s*\(.*\)$/, '')} ${it.food.name}`;
}

export const choiceText = (items: PlanItem[]) => items.map(itemText).join(' + ');

/** Promedio diario del plan: promedio de las opciones de cada tiempo, sumado. */
export function planDailyAverage(plan: DietPlan | undefined): Nutrients | null {
  if (!plan) return null;
  let any = false;
  const perMeal = MEALS.map((m) => {
    const opts = plan.meals[m.key as MealKey] ?? [];
    if (!opts.length) return ZERO;
    any = true;
    const t = sum(opts.map((o) => optionNutrients(o)));
    return { kcal: t.kcal / opts.length, protein: t.protein / opts.length, carbs: t.carbs / opts.length, fat: t.fat / opts.length };
  });
  return any ? sum(perMeal) : null;
}

export const planOptionCount = (plan: DietPlan | undefined) =>
  plan ? Object.values(plan.meals).reduce((a, o) => a + (o?.length ?? 0), 0) : 0;
