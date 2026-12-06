import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, uid } from '../db';
import { useApp } from '../state';
import { MEALS, mealLabel, type Entry, type MealKey, type PlanItem, type PlanOption } from '../types';
import { getPlan, markPlanOption, unmarkPlan, updatePlan } from '../lib/repo';
import { choiceText, defaultPicks, itemNutrients, itemText, optionNutrients, pickedItems } from '../lib/plan';
import { fmtEnergy, fmtG } from '../lib/format';
import { todayKey } from '../lib/dates';
import { Sheet } from '../components/Sheet';
import { Icon } from '../components/Icon';
import { MacroLine, MACROS } from '../components/Summary';

const PLAN_MEALS = MEALS.filter((m) => m.key !== 'otros');

/** Fichas "Opción A / B / C" que se muestran en cada comida del día. */
export function PlanChips({ date, meal, options, entries }: { date: string; meal: MealKey; options: PlanOption[]; entries: Entry[] }) {
  const { openSheet, settings } = useApp();
  const marked = entries.find((e) => e.plan)?.plan?.optionId;
  return (
    <div className="plan-chips" role="group" aria-label="Opciones de tu plan">
      {options.map((o) => {
        const on = marked === o.id;
        return (
          <button key={o.id} className={`plan-chip ${on ? 'on' : ''}`} onClick={() => openSheet({ type: 'planOption', date, meal, optionId: o.id })} aria-pressed={on}>
            <span className="plan-check">{on ? <Icon name="check" size={14} strokeWidth={3} /> : null}</span>
            <span className="plan-chip-txt">
              <b>{o.label}</b>
              <small>{o.title || `${fmtEnergy(optionNutrients(o).kcal, settings.energyUnit)} ${settings.energyUnit}`}</small>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Detalle de una opción del plan: elegir alternativas y marcarla como comida. */
export function PlanOptionSheet({ date, meal, optionId, z }: { date: string; meal: MealKey; optionId: string; z: number }) {
  const { closeSheet, toast, settings } = useApp();
  const plan = useLiveQuery(getPlan, []);
  const entries = useLiveQuery(() => db.entries.where('[date+meal]').equals([date, meal]).toArray(), [date, meal]);
  const option = plan?.meals[meal]?.find((o) => o.id === optionId);
  const [picks, setPicks] = useState<number[] | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (option && !picks) setPicks(defaultPicks(option));
  }, [option, picks]);
  if (!plan || !entries) return null;
  if (!option)
    return (
      <Sheet title="Opción no encontrada" onClose={closeSheet} z={z}>
        <p className="muted">Esta opción ya no existe en tu plan.</p>
      </Sheet>
    );
  const p = picks ?? defaultPicks(option);
  const items = pickedItems(option, p);
  const n = optionNutrients(option, p);
  const markedId = entries.find((e) => e.plan)?.plan?.optionId;
  const isMarked = markedId === option.id;
  const other = markedId && !isMarked ? plan.meals[meal]?.find((o) => o.id === markedId) : undefined;
  const u = settings.energyUnit;

  const mark = async () => {
    setBusy(true);
    await markPlanOption(date, meal, option, items);
    toast(`${mealLabel(meal)}: ${option.label} marcada ✓`);
    closeSheet();
  };
  const unmark = async () => {
    setBusy(true);
    await unmarkPlan(date, meal);
    toast('Palomita quitada');
    closeSheet();
  };

  return (
    <Sheet
      title={`${mealLabel(meal)} · ${option.label}`}
      onClose={closeSheet}
      z={z}
      footer={
        <div className="foot-row">
          {isMarked && (
            <button className="btn btn-ghost" onClick={unmark} disabled={busy}>
              Quitar palomita
            </button>
          )}
          <button className="btn btn-primary grow" onClick={mark} disabled={busy || !items.length}>
            <Icon name="check" size={18} strokeWidth={2.6} /> {isMarked ? 'Actualizar' : 'Comí esta opción'}
          </button>
        </div>
      }
    >
      {option.title && <h3 className="plan-title">{option.title}</h3>}
      {other && (
        <div className="notice">
          <Icon name="info" size={16} /> Hoy marcaste {other.label}. Si marcas esta, la reemplaza.
        </div>
      )}
      <div className="plan-comps">
        {option.components.map((c, ci) =>
          c.choices.length === 1 ? (
            <div key={c.id} className="plan-comp single">
              <Icon name="check" size={16} className="muted" />
              <span>{choiceText(c.choices[0])}</span>
            </div>
          ) : (
            <fieldset key={c.id} className="plan-comp multi">
              <legend>Elige una</legend>
              {c.choices.map((ch, k) => (
                <label key={k} className={`plan-radio ${p[ci] === k ? 'on' : ''}`}>
                  <input type="radio" name={c.id} checked={p[ci] === k} onChange={() => setPicks(p.map((x, j) => (j === ci ? k : x)))} />
                  <span>{choiceText(ch)}</span>
                </label>
              ))}
            </fieldset>
          ),
        )}
      </div>
      {option.note && <p className="fine">{option.note}</p>}
      <div className="preview card-flat">
        <div className="preview-kcal">
          <span>{fmtEnergy(n.kcal, u)}</span>
          <small>{u}</small>
        </div>
        <div className="preview-macros">
          {MACROS.map((m) => (
            <div key={m.key} className="pm">
              <span className="dot" style={{ background: m.color }} />
              <span className="pm-l">{m.label}</span>
              <b>{fmtG(n[m.key])} g</b>
            </div>
          ))}
        </div>
        <div className="preview-foot">Después puedes ajustar cada cantidad tocándola en Inicio.</div>
      </div>
    </Sheet>
  );
}

/** Editor del plan de alimentación. */
export function PlanEditor({ z }: { z: number }) {
  const { closeSheet, openSheet, toast, settings } = useApp();
  const plan = useLiveQuery(getPlan, []);
  const [meal, setMeal] = useState<MealKey>('desayuno');
  const options = plan?.meals[meal] ?? [];
  const u = settings.energyUnit;

  const mutOption = (optId: string, fn: (o: PlanOption) => void) =>
    updatePlan((p) => {
      const o = p.meals[meal]?.find((x) => x.id === optId);
      if (o) fn(o);
    });

  const choose = (onPick: (it: PlanItem) => void) =>
    openSheet({ type: 'add', date: todayKey(), meal, pick: onPick, pickTitle: 'Agregar al plan' });

  const editItem = (optId: string, ci: number, k: number, ii: number, it: PlanItem) =>
    openSheet({
      type: 'amount',
      food: { ...it.food, id: it.foodId } as any,
      date: todayKey(),
      meal,
      initial: { quantity: it.quantity, unitLabel: it.unitLabel },
      pick: (nit) => mutOption(optId, (o) => (o.components[ci].choices[k][ii] = nit)),
    });

  const addOption = () =>
    updatePlan((p) => {
      const list = (p.meals[meal] = p.meals[meal] ?? []);
      list.push({ id: uid(), label: `Opción ${String.fromCharCode(65 + list.length)}`, components: [] });
    });

  return (
    <Sheet title="Mi plan de alimentación" onClose={closeSheet} z={z} full>
      <div className="seg seg-full sm plan-meals">
        {PLAN_MEALS.map((m) => (
          <button key={m.key} className={meal === m.key ? 'on' : ''} onClick={() => setMeal(m.key)}>
            {m.label}
          </button>
        ))}
      </div>
      {options.length === 0 && <div className="empty-row">Sin opciones para {mealLabel(meal)}.</div>}
      {options.map((o) => {
        const n = optionNutrients(o);
        return (
          <section key={o.id} className="card plan-edit">
            <div className="plan-edit-head">
              <input
                className="plan-label-input"
                defaultValue={o.label}
                onBlur={(e) => e.target.value.trim() && mutOption(o.id, (x) => (x.label = e.target.value.trim()))}
                aria-label="Nombre de la opción"
              />
              <input
                className="plan-title-input"
                defaultValue={o.title ?? ''}
                placeholder="Título (opcional)"
                onBlur={(e) => mutOption(o.id, (x) => (x.title = e.target.value.trim() || undefined))}
                aria-label="Título de la opción"
              />
              <button
                className="icon-btn sm danger"
                aria-label={`Eliminar ${o.label}`}
                onClick={() =>
                  openSheet({
                    type: 'confirm',
                    title: `¿Eliminar ${o.label}?`,
                    confirmLabel: 'Eliminar',
                    danger: true,
                    onConfirm: () =>
                      updatePlan((p) => {
                        p.meals[meal] = (p.meals[meal] ?? []).filter((x) => x.id !== o.id);
                      }),
                  })
                }
              >
                <Icon name="trash" size={17} />
              </button>
            </div>
            {o.components.map((c, ci) => (
              <div key={c.id} className="plan-edit-comp">
                {c.choices.map((ch, k) => (
                  <div key={k} className="plan-edit-choice">
                    {k > 0 && <span className="plan-or">o</span>}
                    <div className="plan-items">
                      {ch.map((it, ii) => (
                        <button key={ii} className="plan-item" onClick={() => editItem(o.id, ci, k, ii, it)} title="Editar cantidad">
                          {itemText(it)} <small>{fmtEnergy(itemNutrients(it).kcal, u)}</small>
                        </button>
                      ))}
                      <button className="icon-btn sm" aria-label="Agregar alimento a esta alternativa" onClick={() => choose((it) => mutOption(o.id, (x) => x.components[ci].choices[k].push(it)))}>
                        <Icon name="plus" size={16} />
                      </button>
                    </div>
                    <button
                      className="icon-btn sm"
                      aria-label="Quitar alternativa"
                      onClick={() =>
                        mutOption(o.id, (x) => {
                          x.components[ci].choices.splice(k, 1);
                          if (!x.components[ci].choices.length) x.components.splice(ci, 1);
                        })
                      }
                    >
                      <Icon name="x" size={16} />
                    </button>
                  </div>
                ))}
                <button className="link-btn sm" onClick={() => choose((it) => mutOption(o.id, (x) => x.components[ci].choices.push([it])))}>
                  + alternativa (“o”)
                </button>
              </div>
            ))}
            <button className="btn btn-ghost sm" onClick={() => choose((it) => mutOption(o.id, (x) => x.components.push({ id: uid(), choices: [[it]] })))}>
              <Icon name="plus" size={15} /> Agregar alimento
            </button>
            <div className="plan-edit-total">
              ≈ {fmtEnergy(n.kcal, u)} {u} <MacroLine n={n} />
            </div>
          </section>
        );
      })}
      <button className="btn btn-primary" onClick={addOption}>
        <Icon name="plus" size={16} /> Nueva opción para {mealLabel(meal)}
      </button>
      <p className="fine">
        Toca un alimento para cambiar su cantidad. “+ alternativa” agrega un “o” (p. ej. 200 g jamón <i>o</i> 150 g panela). Los cambios se guardan solos.
      </p>
      <button className="link-btn" onClick={() => (closeSheet(), toast('Plan guardado'))}>
        Listo
      </button>
    </Sheet>
  );
}
