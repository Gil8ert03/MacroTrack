import type { Goals, Profile } from '../types';

export const ACTIVITY = [
  { factor: 1.2, label: 'Sedentario', hint: 'Poco o nada de ejercicio' },
  { factor: 1.375, label: 'Ligero', hint: 'Ejercicio 1–3 días por semana' },
  { factor: 1.55, label: 'Moderado', hint: 'Ejercicio 3–5 días por semana' },
  { factor: 1.725, label: 'Intenso', hint: 'Ejercicio fuerte 6–7 días por semana' },
  { factor: 1.9, label: 'Muy intenso', hint: 'Doble sesión o trabajo físico pesado' },
];

/** kcal en 1 kg de peso corporal (aproximación habitual). */
const KCAL_PER_KG = 7700;

export interface CalcResult {
  bmr: number;
  tdee: number;
  goals: Goals;
  warnings: string[];
}

/** Gasto basal con Mifflin-St Jeor, gasto total con factor de actividad y metas según objetivo. */
export function calculate(p: Profile, weightKg: number): CalcResult | null {
  if (!(p.sex === 'h' || p.sex === 'm') || !(p.age > 0) || !(p.heightCm > 0) || !(weightKg > 0)) return null;
  const bmr = 10 * weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'h' ? 5 : -161);
  const tdee = bmr * (ACTIVITY[p.activity]?.factor ?? 1.55);
  const delta = (p.goal === 'maintain' ? 0 : (p.rate * KCAL_PER_KG) / 7) * (p.goal === 'lose' ? -1 : 1);
  const kcal = tdee + delta;
  const protein = p.proteinPerKg * weightKg;
  const fat = (kcal * (p.fatPct / 100)) / 9;
  const carbs = Math.max(0, (kcal - protein * 4 - fat * 9) / 4);
  const warnings: string[] = [];
  const floor = p.sex === 'h' ? 1500 : 1200;
  if (kcal < floor) warnings.push(`La meta queda por debajo de ${floor} kcal; un déficit así conviene hacerlo solo con supervisión.`);
  if (p.goal === 'lose' && p.rate > weightKg * 0.01) warnings.push('Perder más de ~1 % del peso por semana suele ser demasiado rápido.');
  if (carbs === 0) warnings.push('La proteína y la grasa ya cubren todas las calorías; revisa los porcentajes.');
  return { bmr, tdee, goals: { kcal, protein, carbs, fat }, warnings };
}
