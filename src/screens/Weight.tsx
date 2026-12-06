import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { useApp } from '../state';
import { deleteWeight, saveWeight } from '../lib/repo';
import { addDays, fromKey, longDate, shortDate, todayKey } from '../lib/dates';
import { fmt1, parseNum } from '../lib/format';
import { Icon } from '../components/Icon';
import type { WeightEntry } from '../types';

type Range = 30 | 90 | 365 | 0;

/** Registro de peso corporal con gráfica de línea. */
export function WeightPanel() {
  const { toast, openSheet } = useApp();
  const all = useLiveQuery(() => db.weights.orderBy('date').toArray(), []) ?? [];
  const [date, setDate] = useState(todayKey);
  const existing = all.find((w) => w.date === date);
  const [text, setText] = useState('');
  const [range, setRange] = useState<Range>(90);
  const kg = parseNum(text);
  const valid = kg > 20 && kg < 400;

  const save = async () => {
    if (!valid) return;
    await saveWeight(date, kg);
    setText('');
    toast(`Peso guardado: ${fmt1(kg)} kg`);
  };

  const from = range ? addDays(todayKey(), -range) : '';
  const shown = all.filter((w) => w.date >= from);
  const last = all[all.length - 1];
  const first = all[0];
  const weekAgo = [...all].reverse().find((w) => w.date <= addDays(last?.date ?? todayKey(), -7));

  return (
    <>
      <section className="card weight-input">
        <div className="weight-row">
          <label className="field grow">
            <span>Peso (kg)</span>
            <input inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} placeholder={existing ? fmt1(existing.kg) : last ? fmt1(last.kg) : '0.0'} enterKeyHint="done" onKeyDown={(e) => e.key === 'Enter' && save()} />
          </label>
          <label className="field">
            <span>Fecha</span>
            <input type="date" value={date} max={todayKey()} onChange={(e) => e.target.value && setDate(e.target.value)} />
          </label>
        </div>
        <button className="btn btn-primary full" onClick={save} disabled={!valid}>
          {existing ? 'Actualizar peso del día' : 'Guardar peso'}
        </button>
        <p className="fine">Pésate de preferencia a la misma hora (p. ej. en ayunas) para comparar mejor.</p>
      </section>

      {all.length === 0 ? (
        <div className="empty-state compact">
          <div className="empty-ico">
            <Icon name="ruler" size={24} />
          </div>
          <h3>Sin registros de peso</h3>
          <p>Guarda tu peso de hoy para empezar tu gráfica.</p>
        </div>
      ) : (
        <section className="card">
          <div className="week-stats">
            <div>
              <span>Actual</span>
              <b>{fmt1(last.kg)} kg</b>
            </div>
            <div>
              <span>Cambio 7 días</span>
              <b>{weekAgo ? signed(last.kg - weekAgo.kg) : '–'}</b>
            </div>
            <div>
              <span>Desde el inicio</span>
              <b>{all.length > 1 ? signed(last.kg - first.kg) : '–'}</b>
            </div>
          </div>
          <div className="seg seg-full sm" style={{ marginTop: 12 }}>
            {(
              [
                [30, '30 días'],
                [90, '90 días'],
                [365, '1 año'],
                [0, 'Todo'],
              ] as [Range, string][]
            ).map(([k, l]) => (
              <button key={k} className={range === k ? 'on' : ''} onClick={() => setRange(k)}>
                {l}
              </button>
            ))}
          </div>
          {shown.length >= 2 ? <WeightChart data={shown} /> : <p className="fine center">Necesitas al menos 2 registros en este periodo para ver la gráfica.</p>}
          <details className="macro-details">
            <summary>Ver registros ({all.length})</summary>
            <ul className="tag-list">
              {[...all].reverse().map((w) => (
                <li key={w.date}>
                  <span className="tag-name" style={{ color: 'var(--text)' }}>
                    {longDate(w.date)}
                  </span>
                  <b>{fmt1(w.kg)} kg</b>
                  <button
                    className="icon-btn sm danger"
                    aria-label={`Eliminar peso del ${w.date}`}
                    onClick={() =>
                      openSheet({ type: 'confirm', title: '¿Eliminar este registro de peso?', confirmLabel: 'Eliminar', danger: true, onConfirm: () => deleteWeight(w.date) })
                    }
                  >
                    <Icon name="trash" size={16} />
                  </button>
                </li>
              ))}
            </ul>
          </details>
        </section>
      )}
    </>
  );
}

const signed = (d: number) => `${d > 0 ? '+' : d < 0 ? '−' : ''}${fmt1(Math.abs(d))} kg`;

function WeightChart({ data }: { data: WeightEntry[] }) {
  const [sel, setSel] = useState<number | null>(null);
  const W = 320;
  const H = 150;
  const PAD = { l: 34, r: 10, t: 14, b: 22 };
  const t0 = fromKey(data[0].date).getTime();
  const t1 = fromKey(data[data.length - 1].date).getTime();
  const span = Math.max(t1 - t0, 1);
  const vals = data.map((d) => d.kg);
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  if (hi - lo < 2) {
    const m = (hi + lo) / 2;
    lo = m - 1;
    hi = m + 1;
  }
  lo = Math.floor(lo - 0.3);
  hi = Math.ceil(hi + 0.3);
  const x = (d: WeightEntry) => PAD.l + ((fromKey(d.date).getTime() - t0) / span) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo)) * (H - PAD.t - PAD.b);
  const ticks = [lo, (lo + hi) / 2, hi];
  const path = data.map((d, i) => `${i ? 'L' : 'M'}${x(d).toFixed(1)},${y(d.kg).toFixed(1)}`).join(' ');
  const s = sel !== null ? data[sel] : null;
  return (
    <div className="wline">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Gráfica de peso">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth={1} />
            <text x={PAD.l - 6} y={y(t) + 4} textAnchor="end" className="wline-ax">
              {fmt1(t)}
            </text>
          </g>
        ))}
        <text x={PAD.l} y={H - 4} className="wline-ax">
          {shortDate(data[0].date)}
        </text>
        <text x={W - PAD.r} y={H - 4} textAnchor="end" className="wline-ax">
          {shortDate(data[data.length - 1].date)}
        </text>
        <path d={path} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {data.map((d, i) => (
          <g key={d.date} onClick={() => setSel(i === sel ? null : i)} style={{ cursor: 'pointer' }}>
            <circle cx={x(d)} cy={y(d.kg)} r={14} fill="transparent" />
            <circle cx={x(d)} cy={y(d.kg)} r={sel === i ? 5.5 : 4} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2} />
          </g>
        ))}
      </svg>
      <div className="wline-sel">{s ? `${longDate(s.date)}: ${fmt1(s.kg)} kg` : 'Toca un punto para ver el detalle'}</div>
    </div>
  );
}
