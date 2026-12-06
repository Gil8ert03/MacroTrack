import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { useApp } from '../state';
import { DEFAULT_PROFILE, getPlan, saveSettings } from '../lib/repo';
import { ACTIVITY, calculate } from '../lib/calculator';
import { planDailyAverage } from '../lib/plan';
import { fmt0, fmtEnergy, parseNum } from '../lib/format';
import { Sheet } from '../components/Sheet';
import { Icon } from '../components/Icon';
import type { Goals, Profile } from '../types';

const RATES = [0.25, 0.5, 0.75];

export function CalculatorSheet({ z }: { z: number }) {
  const { settings, closeSheet, toast } = useApp();
  const latest = useLiveQuery(() => db.weights.orderBy('date').last(), []);
  const plan = useLiveQuery(getPlan, []);
  const [p, setP] = useState<Profile>(() => ({ ...DEFAULT_PROFILE, ...settings.profile }));
  const [weightText, setWeightText] = useState('');
  const weight = weightText ? parseNum(weightText) : latest?.kg ?? NaN;
  const r = calculate(p, weight);
  const planAvg = planDailyAverage(plan);
  const u = settings.energyUnit;
  const set = (patch: Partial<Profile>) => {
    const next = { ...p, ...patch };
    setP(next);
    saveSettings({ profile: next });
  };

  const apply = async (g: Goals, label: string, fromPlan = false) => {
    await saveSettings({ goals: { kcal: Math.round(g.kcal), protein: Math.round(g.protein), carbs: Math.round(g.carbs), fat: Math.round(g.fat) }, goalsFromPlan: fromPlan });
    toast(`Metas actualizadas con ${label}`);
    closeSheet();
  };

  const Row = ({ label, g }: { label: string; g: Goals | null | undefined }) => (
    <tr>
      <th>{label}</th>
      <td>{g ? fmtEnergy(g.kcal, u) : '–'}</td>
      <td>{g ? fmt0(g.protein) : '–'}</td>
      <td>{g ? fmt0(g.carbs) : '–'}</td>
      <td>{g ? fmt0(g.fat) : '–'}</td>
    </tr>
  );

  return (
    <Sheet title="Calcular mis metas" onClose={closeSheet} z={z} full>
      <p className="fine">
        Estimación con la fórmula Mifflin-St Jeor y un factor de actividad. Sirve para comparar; las indicaciones de tu nutrióloga tienen prioridad.
      </p>
      <div className="form">
        <div className="field">
          <span>Sexo</span>
          <div className="seg">
            {(
              [
                ['h', 'Hombre'],
                ['m', 'Mujer'],
              ] as const
            ).map(([k, l]) => (
              <button key={k} className={p.sex === k ? 'on' : ''} onClick={() => set({ sex: k })}>
                {l}
              </button>
            ))}
          </div>
        </div>
        <div className="goal-grid three">
          <label className="field">
            <span>Edad</span>
            <input inputMode="numeric" value={p.age || ''} onChange={(e) => set({ age: parseNum(e.target.value) || 0 })} placeholder="años" />
          </label>
          <label className="field">
            <span>Estatura (cm)</span>
            <input inputMode="decimal" value={p.heightCm || ''} onChange={(e) => set({ heightCm: parseNum(e.target.value) || 0 })} placeholder="cm" />
          </label>
          <label className="field">
            <span>Peso (kg)</span>
            <input inputMode="decimal" value={weightText} onChange={(e) => setWeightText(e.target.value)} placeholder={latest ? String(latest.kg) : 'kg'} />
          </label>
        </div>
        {latest && !weightText && <p className="fine">Usando tu último peso registrado ({latest.kg} kg).</p>}
        <div className="field">
          <span>Actividad</span>
          <div className="act-list">
            {ACTIVITY.map((a, i) => (
              <button key={a.label} className={`act ${p.activity === i ? 'on' : ''}`} onClick={() => set({ activity: i })}>
                <b>{a.label}</b>
                <small>{a.hint}</small>
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <span>Objetivo</span>
          <div className="seg">
            {(
              [
                ['lose', 'Bajar grasa'],
                ['maintain', 'Mantener'],
                ['gain', 'Subir músculo'],
              ] as const
            ).map(([k, l]) => (
              <button key={k} className={p.goal === k ? 'on' : ''} onClick={() => set({ goal: k })}>
                {l}
              </button>
            ))}
          </div>
          {p.goal !== 'maintain' && (
            <div className="chips">
              {RATES.map((x) => (
                <button key={x} className={`chip sm ${p.rate === x ? 'on' : ''}`} onClick={() => set({ rate: x })}>
                  {p.goal === 'lose' ? '−' : '+'}
                  {x} kg/semana
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="goal-grid">
          <label className="field">
            <span>Proteína (g por kg)</span>
            <input inputMode="decimal" value={p.proteinPerKg} onChange={(e) => set({ proteinPerKg: parseNum(e.target.value) || 0 })} />
          </label>
          <label className="field">
            <span>Grasa (% de kcal)</span>
            <input inputMode="decimal" value={p.fatPct} onChange={(e) => set({ fatPct: parseNum(e.target.value) || 0 })} />
          </label>
        </div>
        <p className="fine">Referencias comunes: proteína 1.6–2.2 g/kg si entrenas; grasa 20–35 % de las calorías.</p>
      </div>

      {r ? (
        <section className="card calc-result">
          <div className="calc-row">
            <div>
              <span>Gasto basal</span>
              <b>
                {fmtEnergy(r.bmr, u)} {u}
              </b>
            </div>
            <div>
              <span>Gasto total</span>
              <b>
                {fmtEnergy(r.tdee, u)} {u}
              </b>
            </div>
          </div>
          {r.warnings.map((w) => (
            <p key={w} className="warn-text">
              <Icon name="alert" size={15} /> {w}
            </p>
          ))}
        </section>
      ) : (
        <div className="notice">
          <Icon name="info" size={16} /> Completa sexo, edad, estatura y peso para ver el cálculo.
        </div>
      )}

      <section className="card">
        <table className="cmp-table">
          <thead>
            <tr>
              <th />
              <th>{u}</th>
              <th>P (g)</th>
              <th>C (g)</th>
              <th>G (g)</th>
            </tr>
          </thead>
          <tbody>
            <Row label="Calculadora" g={r?.goals} />
            {planAvg && <Row label="Plan (promedio)" g={planAvg} />}
            <Row label="Metas actuales" g={settings.goals} />
          </tbody>
        </table>
        {planAvg && <p className="fine">“Plan (promedio)” suma el promedio de las opciones de cada tiempo de comida, con valores de referencia aproximados.</p>}
      </section>

      <div className="btn-col">
        {planAvg && (
          <button className="btn btn-primary" onClick={() => apply(planAvg, 'el promedio de tu plan', true)}>
            Usar el promedio de mi plan
          </button>
        )}
        {r && (
          <button className={`btn ${planAvg ? 'btn-ghost' : 'btn-primary'}`} onClick={() => apply(r.goals, 'la calculadora')}>
            Usar el resultado de la calculadora
          </button>
        )}
      </div>
    </Sheet>
  );
}
