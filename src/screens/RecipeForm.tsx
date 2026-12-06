import { useState } from 'react';
import { useApp } from '../state';
import type { Food, FoodDraft, PlanItem } from '../types';
import { deleteFood, upsertFood } from '../lib/repo';
import { itemNutrients, itemText } from '../lib/plan';
import { sum } from '../lib/nutrition';
import { fmt0, fmtEnergy, fmtG, parseNum } from '../lib/format';
import { todayKey, mealForNow } from '../lib/dates';
import { Sheet } from '../components/Sheet';
import { Icon } from '../components/Icon';
import { TagPicker } from '../components/TagPicker';
import { MacroLine } from '../components/Summary';

/**
 * Receta propia: los valores salen de sumar los ingredientes.
 * Se guarda por porción; si se indica el peso total cocinado, también se puede registrar en gramos.
 */
export function RecipeForm({ food, z }: { food?: Food; z: number }) {
  const { closeSheet, openSheet, toast, settings } = useApp();
  const [name, setName] = useState(food?.name ?? '');
  const [items, setItems] = useState<PlanItem[]>(food?.recipe?.items ?? []);
  const [servings, setServings] = useState(String(food?.recipe?.servings ?? 1));
  const [weight, setWeight] = useState(food?.recipe?.totalWeight ? String(food.recipe.totalWeight) : '');
  const [tags, setTags] = useState<string[]>(food?.tags ?? ['Receta']);
  const [favorite, setFavorite] = useState(!!food?.favorite);
  const [tried, setTried] = useState(false);
  const u = settings.energyUnit;

  const total = sum(items.map(itemNutrients));
  const nServ = parseNum(servings);
  const nWeight = weight ? parseNum(weight) : NaN;
  const per = nServ > 0 ? { kcal: total.kcal / nServ, protein: total.protein / nServ, carbs: total.carbs / nServ, fat: total.fat / nServ } : total;
  const valid = name.trim() && items.length > 0 && nServ > 0 && (!weight || nWeight > 0);

  const add = () =>
    openSheet({ type: 'add', date: todayKey(), meal: mealForNow(), pick: (it) => setItems((l) => [...l, it]), pickTitle: 'Agregar ingrediente' });
  const edit = (i: number, it: PlanItem) =>
    openSheet({
      type: 'amount',
      food: { ...it.food, id: it.foodId } as any,
      date: todayKey(),
      meal: mealForNow(),
      initial: { quantity: it.quantity, unitLabel: it.unitLabel },
      pick: (nit) => setItems((l) => l.map((x, j) => (j === i ? nit : x))),
    });

  const save = async () => {
    setTried(true);
    if (!valid) return;
    const byWeight = nWeight > 0;
    const draft: FoodDraft = {
      id: food?.id,
      source: 'custom',
      sourceId: '',
      name,
      brand: '',
      // Con peso total: valores por todo el platillo en gramos y "porción" como medida.
      baseAmount: byWeight ? nWeight : 1,
      baseUnit: byWeight ? 'g' : 'porción',
      kcal: byWeight ? total.kcal : per.kcal,
      protein: byWeight ? total.protein : per.protein,
      carbs: byWeight ? total.carbs : per.carbs,
      fat: byWeight ? total.fat : per.fat,
      measures: byWeight ? [{ label: `porción (${fmt0(nWeight / nServ)} g)`, amount: nWeight / nServ }] : [],
      tags,
      favorite: favorite ? 1 : 0,
      category: '',
    };
    await upsertFood({ ...draft, recipe: { items, servings: nServ, totalWeight: byWeight ? nWeight : undefined } } as FoodDraft);
    toast(food ? 'Receta actualizada' : 'Receta guardada');
    closeSheet();
  };

  return (
    <Sheet
      title={food ? 'Editar receta' : 'Nueva receta'}
      onClose={closeSheet}
      z={z}
      full
      footer={
        <div className="foot-row">
          {food && (
            <button
              className="btn btn-danger-ghost"
              aria-label="Eliminar receta"
              onClick={() =>
                openSheet({
                  type: 'confirm',
                  title: `¿Eliminar “${food.name}”?`,
                  message: 'Los registros que ya hiciste con ella se conservan.',
                  confirmLabel: 'Eliminar',
                  danger: true,
                  closeCount: 2,
                  onConfirm: () => deleteFood(food.id),
                })
              }
            >
              <Icon name="trash" size={20} />
            </button>
          )}
          <button className="btn btn-primary grow" onClick={save}>
            Guardar receta
          </button>
        </div>
      }
    >
      <div className="form">
        <label className="field">
          <span>Nombre *</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="p. ej. Quesabirrias de mamá" />
          {tried && !name.trim() && <span className="field-error">Escribe el nombre.</span>}
        </label>

        <div className="field">
          <span>Ingredientes *</span>
          <div className="card list-card">
            {items.map((it, i) => (
              <div key={i} className="ing-row">
                <button className="ing-main" onClick={() => edit(i, it)}>
                  <b>{itemText(it)}</b>
                  <MacroLine n={itemNutrients(it)} />
                </button>
                <span className="ing-kcal">{fmtEnergy(itemNutrients(it).kcal, u)}</span>
                <button className="icon-btn sm" onClick={() => setItems(items.filter((_, j) => j !== i))} aria-label="Quitar ingrediente">
                  <Icon name="x" size={17} />
                </button>
              </div>
            ))}
            {items.length === 0 && <div className="empty-row">Agrega los ingredientes con sus cantidades.</div>}
          </div>
          <button className="btn btn-ghost" onClick={add}>
            <Icon name="plus" size={16} /> Agregar ingrediente
          </button>
          {tried && items.length === 0 && <span className="field-error">Agrega al menos un ingrediente.</span>}
        </div>

        <div className="goal-grid">
          <label className="field">
            <span>Rinde (porciones) *</span>
            <input inputMode="decimal" value={servings} onChange={(e) => setServings(e.target.value)} />
          </label>
          <label className="field">
            <span>Peso cocinado (g)</span>
            <input inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="opcional" />
          </label>
        </div>
        <p className="fine">Si pesas todo el platillo ya cocinado, podrás registrar por gramos además de por porción.</p>

        <section className="card calc-result">
          <div className="calc-row">
            <div>
              <span>Total</span>
              <b>
                {fmtEnergy(total.kcal, u)} {u}
              </b>
            </div>
            <div>
              <span>Por porción</span>
              <b>
                {fmtEnergy(per.kcal, u)} {u}
              </b>
            </div>
          </div>
          <div className="day-macros">
            <span>P {fmtG(per.protein)} g</span>
            <span>C {fmtG(per.carbs)} g</span>
            <span>G {fmtG(per.fat)} g</span>
          </div>
        </section>

        <div className="field">
          <span>Etiquetas</span>
          <TagPicker value={tags} onChange={setTags} />
        </div>
        <label className="switch-row">
          <span>
            <Icon name="star" size={18} fill={favorite} className={favorite ? 'star-on' : ''} /> Guardar como favorito
          </span>
          <input type="checkbox" className="switch" checked={favorite} onChange={(e) => setFavorite(e.target.checked)} />
        </label>
      </div>
    </Sheet>
  );
}
