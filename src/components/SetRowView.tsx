import type { ReactNode } from 'react'
import { SET_TYPES } from '../data/labels'
import type { SetType, SetValues, Track } from '../db/types'
import { fmtNum, fmtTime } from '../lib/format'
import type { Field } from './Keypad'
import { MenuItem, Sheet } from './ui'

export const fieldsFor = (t: Track): Field[] => (t === 'weight' ? ['kg', 'reps'] : t === 'reps' ? ['reps'] : ['sec'])
export const FIELD_NAME: Record<Field, string> = { kg: 'Peso', reps: 'Repeticiones', sec: 'Tiempo' }
const HEAD: Record<Field, string> = { kg: 'kg', reps: 'reps', sec: 'tiempo' }

/** Número de cada serie normal; el resto muestra su letra. */
export const setLabels = (sets: { type: SetType }[]) => {
  let n = 0
  return sets.map((s) => (s.type === 'normal' ? String(++n) : SET_TYPES[s.type].short))
}
export const SetHead = ({ track, middle, end }: { track: Track; middle?: string; end?: boolean }) => (
  <div className={`set-row head t-${track}${middle ? ' mid' : ''}${end ? ' end' : ''}`} aria-hidden="true">
    <span>Serie</span>{middle && <span>{middle}</span>}{fieldsFor(track).map((f) => <span key={f}>{HEAD[f]}</span>)}{end && <span />}
  </div>
)
export function SetLine({ track, type, label, values, active, done, middle, end, onType, onField }: {
  track: Track; type: SetType; label: string; values: SetValues; active?: Field; done?: boolean
  middle?: ReactNode; end?: ReactNode; onType: () => void; onField: (f: Field) => void
}) {
  return (
    <div className={`set-row t-${track}${middle !== undefined ? ' mid' : ''}${end ? ' end' : ''}${done ? ' done' : ''}`}>
      <button className={'set-type ' + type} onClick={onType} aria-label={`Serie ${label}, ${SET_TYPES[type].name}. Cambiar`}>{label}</button>
      {middle !== undefined && <div className="prev">{middle}</div>}
      {fieldsFor(track).map((f) => {
        const v = values[f]
        return (
          <button key={f} className="cell" aria-label={`${FIELD_NAME[f]}: ${v ?? 'vacío'}`} aria-pressed={active === f}
            ref={(el) => { if (el && active === f) el.scrollIntoView({ block: 'center', behavior: 'smooth' }) }}
            onClick={() => onField(f)}>{v == null ? '–' : f === 'sec' ? fmtTime(v) : fmtNum(v)}</button>
        )
      })}
      {end}
    </div>
  )
}
export function SetTypeSheet({ type, onPick, onDelete, onClose }: {
  type: SetType; onPick: (t: SetType) => void; onDelete: () => void; onClose: () => void
}) {
  return (
    <Sheet title="Tipo de serie" onClose={onClose}>
      {(Object.keys(SET_TYPES) as SetType[]).map((t) => (
        <button key={t} className="menu-item" aria-pressed={t === type} onClick={() => { onPick(t); onClose() }}>
          <b className={'set-type ' + t}>{SET_TYPES[t].short || '1'}</b><span>{SET_TYPES[t].name}</span>
        </button>
      ))}
      <MenuItem icon="trash" danger onClick={() => { onDelete(); onClose() }}>Eliminar serie</MenuItem>
    </Sheet>
  )
}
/** Descanso en pasos de 15 s. Sin valor, usa el general. */
export function RestPicker({ value, fallback, onChange }: {
  value?: number; fallback: number; onChange: (v: number | undefined) => void
}) {
  const v = value ?? fallback
  return (
    <div className="rest-picker">
      <span>Descanso<small>{value == null ? 'General' : value === 0 ? 'Sin descanso' : 'Propio'}</small></span>
      <button className="icon-btn" aria-label="Menos descanso" disabled={v <= 0} onClick={() => onChange(Math.max(0, v - 15))}>−</button>
      <strong>{fmtTime(v)}</strong>
      <button className="icon-btn" aria-label="Más descanso" onClick={() => onChange(v + 15)}>+</button>
      <button className="btn small ghost" disabled={value == null} onClick={() => onChange(undefined)}>General</button>
    </div>
  )
}
