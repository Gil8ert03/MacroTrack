import { useRef, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { useApp } from '../state';
import { applyPlanGoals, getPlan, importPlanFile, planGoals, saveSettings, type PlanFile } from '../lib/repo';
import { planDailyAverage, planOptionCount } from '../lib/plan';
import { downloadPlan } from '../lib/exporters';
import { fmtEnergy } from '../lib/format';
import { MEALS, defaultMealLabel, type MealKey } from '../types';
import { Icon } from '../components/Icon';
import { MacroLine } from '../components/Summary';

export function PlanGroup({ Group }: { Group: (p: { icon: string; title: string; children: ReactNode }) => JSX.Element }) {
  const { openSheet, toast, settings } = useApp();
  const plan = useLiveQuery(getPlan, []);
  const fileRef = useRef<HTMLInputElement>(null);
  const count = planOptionCount(plan);
  const avg = planDailyAverage(plan);
  const u = settings.energyUnit;
  const pg = planGoals(plan);
  const synced = !!pg && !!settings.goalsFromPlan;

  const onFile = async (file: File) => {
    try {
      const data = JSON.parse(await file.text()) as PlanFile;
      if (data.app !== 'macrotrack-plan') throw new Error('El archivo no es un plan de MacroTrack.');
      openSheet({
        type: 'confirm',
        title: `Importar “${data.plan.name}”`,
        message: plan ? 'Reemplazará tu plan actual. Tus registros no cambian.' : 'Se cargará como tu plan de alimentación.',
        confirmLabel: 'Importar',
        onConfirm: async () => {
          try {
            await importPlanFile(data);
            toast(planGoals(data.plan) ? 'Plan importado · metas ajustadas al plan' : 'Plan importado');
          } catch (e: any) {
            toast(e?.message || 'No se pudo importar', { kind: 'error' });
          }
        },
      });
    } catch (e: any) {
      toast(e?.message?.includes('MacroTrack') ? e.message : 'El archivo no es un JSON válido.', { kind: 'error' });
    }
  };

  return (
    <Group icon="book" title="Plan de alimentación">
      {plan && count > 0 ? (
        <div className="plan-status">
          <b>{plan.name}</b>
          <span className="fine">
            {count} opciones · promedio ≈ {avg ? `${fmtEnergy(avg.kcal, u)} ${u}/día` : '–'}
          </span>
          {avg && <MacroLine n={avg} />}
          {synced ? (
            <span className="plan-goals-ok">
              <Icon name="check" size={14} /> Tus metas diarias siguen este plan
            </span>
          ) : pg ? (
            <button
              className="btn btn-ghost full"
              onClick={async () => (await applyPlanGoals()) && toast('Metas ajustadas al plan')}
            >
              Usar el plan como mis metas diarias
            </button>
          ) : null}
        </div>
      ) : (
        <p className="fine">
          Carga el plan de tu nutrióloga: en Inicio verás sus opciones en cada comida y podrás marcar con palomita la que comiste.
        </p>
      )}
      {plan?.notes?.length ? (
        <ul className="plan-notes">
          {plan.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      ) : null}
      <button className="btn btn-primary full" onClick={() => openSheet({ type: 'planEditor' })}>
        <Icon name="edit" size={16} /> {count ? 'Ver y editar plan' : 'Crear plan'}
      </button>
      <div className="btn-grid">
        <button className="btn btn-ghost" onClick={() => fileRef.current?.click()}>
          <Icon name="upload" size={17} /> Importar plan
        </button>
        <button className="btn btn-ghost" disabled={!count} onClick={async () => (await downloadPlan()) && toast('Plan descargado')}>
          <Icon name="download" size={17} /> Exportar plan
        </button>
      </div>
      {plan && (
        <button
          className="link-btn danger-link"
          onClick={() =>
            openSheet({
              type: 'confirm',
              title: '¿Borrar el plan?',
              message: 'Tus registros, incluidas las palomitas pasadas, se conservan.',
              confirmLabel: 'Borrar plan',
              danger: true,
              onConfirm: () => db.plans.delete('current'),
            })
          }
        >
          Borrar plan
        </button>
      )}
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = '';
        }}
      />
    </Group>
  );
}

export function MealNamesGroup({ Group }: { Group: (p: { icon: string; title: string; children: ReactNode }) => JSX.Element }) {
  const { settings, toast } = useApp();
  const set = (k: MealKey, v: string) => saveSettings({ mealLabels: { ...settings.mealLabels, [k]: v.trim() } });
  return (
    <Group icon="sun" title="Nombres de tus comidas">
      <p className="fine">Ajústalos a tu rutina (p. ej. “Pre-entreno”). Vacío = nombre original.</p>
      {MEALS.filter((m) => m.key !== 'otros').map((m) => (
        <label key={m.key} className="field">
          <span>{defaultMealLabel(m.key)}</span>
          <input
            defaultValue={settings.mealLabels?.[m.key] ?? ''}
            placeholder={defaultMealLabel(m.key)}
            onBlur={(e) => {
              if ((settings.mealLabels?.[m.key] ?? '') !== e.target.value.trim()) {
                set(m.key, e.target.value);
                toast('Nombre guardado');
              }
            }}
          />
        </label>
      ))}
    </Group>
  );
}
