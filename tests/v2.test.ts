import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../src/db';
import { importPlanFile, markPlanOption, saveSettings, updatePlan, unmarkPlan, upsertFood, wipeAll, type PlanFile } from '../src/lib/repo';
import { optionNutrients, pickedItems, planDailyAverage } from '../src/lib/plan';
import { calculate } from '../src/lib/calculator';
import { MX_FOODS, mxToDraft } from '../src/data/mexico';
import { totalOf } from '../src/lib/nutrition';
import type { PlanItem, PlanOption } from '../src/types';

const item = (slug: string, baseQty: number, id = `mx-${slug}`): PlanItem => {
  const d = mxToDraft(MX_FOODS.find((m) => m.slug === slug)!);
  return { foodId: id, food: d as any, quantity: baseQty, unitLabel: d.baseUnit, baseQty };
};
const opt: PlanOption = {
  id: 'o1',
  label: 'Opción A',
  components: [
    { id: 'c1', choices: [[item('huevo', 150)]] },
    { id: 'c2', choices: [[item('jamon-pavo', 200)], [item('queso-panela', 150)]] },
  ],
};

describe('base local', () => {
  it('slugs únicos y valores completos', () => {
    const slugs = new Set(MX_FOODS.map((m) => m.slug));
    expect(slugs.size).toBe(MX_FOODS.length);
    for (const m of MX_FOODS) {
      expect([m.kcal, m.protein, m.carbs, m.fat].every((v) => Number.isFinite(v) && v >= 0), m.slug).toBe(true);
      // Las kcal no deben superar por mucho lo que aportan los macros (4/4/9), salvo redondeos.
      const macro = m.protein * 4 + m.carbs * 4 + m.fat * 9;
      if (m.kcal > 20 && m.slug !== 'cerveza') expect(Math.abs(m.kcal - macro) / m.kcal, m.slug).toBeLessThan(0.25);
    }
  });
});

describe('plan', () => {
  beforeEach(() => wipeAll());
  it('elige alternativas y calcula', () => {
    expect(pickedItems(opt, [0, 1]).map((i) => i.foodId)).toEqual(['mx-huevo', 'mx-queso-panela']);
    expect(optionNutrients(opt, [0, 0]).kcal).toBeCloseTo(143 * 1.5 + 110 * 2);
  });
  it('marcar reemplaza la opción anterior y cuenta en los totales', async () => {
    await markPlanOption('2026-12-06', 'desayuno', opt, pickedItems(opt, [0, 0]));
    await markPlanOption('2026-12-06', 'desayuno', { ...opt, id: 'o2', label: 'Opción B' }, pickedItems(opt, [0, 1]));
    const es = await db.entries.toArray();
    expect(es).toHaveLength(2);
    expect(es.every((e) => e.plan?.optionId === 'o2')).toBe(true);
    expect(totalOf(es).kcal).toBeCloseTo(143 * 1.5 + 230 * 1.5);
    await unmarkPlan('2026-12-06', 'desayuno');
    expect(await db.entries.count()).toBe(0);
  });
  it('importa plan reutilizando alimentos ya guardados', async () => {
    const existing = await upsertFood({ ...mxToDraft(MX_FOODS.find((m) => m.slug === 'huevo')!), tags: ['Casero'] });
    const file: PlanFile = {
      app: 'macrotrack-plan',
      version: 1,
      plan: { id: 'current', name: 'X', meals: { desayuno: [opt] }, updatedAt: 0 },
      foods: [{ ...mxToDraft(MX_FOODS.find((m) => m.slug === 'huevo')!), id: 'mx-huevo', useCount: 0, lastUsed: 0, createdAt: 0, updatedAt: 0 } as any],
      mealLabels: { desayuno: 'Pre-entreno' },
    };
    await importPlanFile(file);
    const plan = await db.plans.get('current');
    expect(plan!.meals.desayuno![0].components[0].choices[0][0].foodId).toBe(existing.id);
    expect(await db.foods.where('[source+sourceId]').equals(['mx', 'huevo']).count()).toBe(1);
    expect((await db.foods.get(existing.id))!.tags).toContain('Casero');
    expect((await db.settings.get('app'))!.mealLabels!.desayuno).toBe('Pre-entreno');
    expect(planDailyAverage(plan)!.kcal).toBeGreaterThan(0);
    // Las metas pasan a ser el promedio del plan y lo siguen al editarlo.
    let st = (await db.settings.get('app'))!;
    expect(st.goalsFromPlan).toBe(true);
    expect(st.goals.kcal).toBe(Math.round(planDailyAverage(plan)!.kcal));
    await updatePlan((p) => p.meals.desayuno!.push({ ...opt, id: 'o3', components: [opt.components[0]] }));
    st = (await db.settings.get('app'))!;
    expect(st.goals.kcal).toBe(Math.round(planDailyAverage(await db.plans.get('current'))!.kcal));
    await saveSettings({ goalsFromPlan: false, goals: { kcal: 2000, protein: 100, carbs: 200, fat: 60 } });
    await updatePlan((p) => p.meals.desayuno!.pop());
    expect((await db.settings.get('app'))!.goals.kcal).toBe(2000);
  });
});

describe('calculadora', () => {
  it('Mifflin-St Jeor', () => {
    const r = calculate({ sex: 'h', age: 30, heightCm: 175, activity: 2, goal: 'maintain', rate: 0.5, proteinPerKg: 2, fatPct: 25 }, 78)!;
    expect(r.bmr).toBeCloseTo(10 * 78 + 6.25 * 175 - 150 + 5);
    expect(r.tdee).toBeCloseTo(r.bmr * 1.55);
    expect(r.goals.protein).toBeCloseTo(156);
    expect(r.goals.protein * 4 + r.goals.carbs * 4 + r.goals.fat * 9).toBeCloseTo(r.goals.kcal);
  });
  it('déficit por kg/semana y datos incompletos', () => {
    const base = { sex: 'h' as const, age: 30, heightCm: 175, activity: 2, rate: 0.5, proteinPerKg: 2, fatPct: 25 };
    const keep = calculate({ ...base, goal: 'maintain' }, 80)!;
    const lose = calculate({ ...base, goal: 'lose' }, 80)!;
    expect(keep.goals.kcal - lose.goals.kcal).toBeCloseTo(550);
    expect(calculate({ ...base, sex: '', goal: 'lose' }, 80)).toBeNull();
  });
});
