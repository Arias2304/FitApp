import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { confirmAsk } from '../../components/dialogs'
import { Icon } from '../../components/Icon'
import { Header } from '../../components/ui'
import { allMeasurements, saveMeasurements } from '../../db/body'
import { db } from '../../db/db'
import type { BodyField, BodyMeasurement } from '../../db/types'
import { FIELD_KEYS, FIELDS, fmtField, GROUPS, series } from '../../lib/body'
import { isoDay, numText, parseNum } from '../../lib/format'
import { dayText } from './BodyPage'

export function MeasureForm() {
  const rows = useLiveQuery(allMeasurements)
  return rows ? <Form rows={rows} /> : null
}

function Form({ rows }: { rows: BodyMeasurement[] }) {
  const go = useNavigate()
  const [params] = useSearchParams()
  const asked = params.get('dia') ?? ''
  const [day, setDay] = useState(/^\d{4}-\d\d-\d\d$/.test(asked) ? asked : isoDay())
  // Solo lo escrito: al cambiar la fecha se conserva, y lo no tocado no se modifica.
  const [typed, setTyped] = useState<Partial<Record<BodyField, string>>>({})
  const [error, setError] = useState('')
  const row = rows.find((r) => r.id === day)
  const before = (k: BodyField) => series(rows, k).findLast((r) => r.day < day)

  const save = async () => {
    if (!day || day > isoDay()) return setError('Elige una fecha que no sea futura.')
    const patch: Partial<Record<BodyField, number | undefined>> = {}
    const odd: string[] = []
    for (const k of FIELD_KEYS) {
      const text = typed[k]
      if (text == null) continue
      const f = FIELDS[k], v = parseNum(text)
      if (!text.trim()) { patch[k] = undefined; continue }
      if (v == null || v < f.min || v > f.max) return setError(`Revisa ${f.name.toLowerCase()}: debe estar entre ${f.min} y ${f.max} ${f.unit}.`)
      patch[k] = v
      const old = before(k)
      if (old && Math.abs(v - old.value) > old.value * 0.2) odd.push(`${f.name}: ${fmtField(k, v)}; antes, ${fmtField(k, old.value)}`)
    }
    if (!FIELD_KEYS.some((k) => (k in patch ? patch[k] : row?.[k]) != null) && !row) return setError('Escribe al menos una medida.')
    if (odd.length && !(await confirmAsk({ title: '¿Está bien escrito?', text: `Es un cambio grande. ${odd.join('. ')}.`, ok: 'Guardar así', cancel: 'Corregir' }))) return
    await saveMeasurements(day, patch)
    go(-1)
  }
  const remove = async () => {
    if (!(await confirmAsk({ title: `¿Borrar el registro del ${dayText(day)}?`, text: 'Se borran todas las medidas de ese día.', ok: 'Borrar', danger: true }))) return
    await db.bodyMeasurements.delete(day)
    go(-1)
  }
  const input = (k: BodyField) => {
    const old = before(k)
    return (
      <label key={k}>{FIELDS[k].name} ({FIELDS[k].unit})
        <input inputMode="decimal" autoFocus={k === 'weightKg' && !asked} value={typed[k] ?? numText(row?.[k])} onChange={(e) => { setTyped({ ...typed, [k]: e.target.value }); setError('') }} />
        <small>{old ? `Antes: ${fmtField(k, old.value)}` : ' '}</small></label>
    )
  }
  return (
    <>
      <Header title={row ? 'Editar registro' : 'Registrar'} back="/medidas" />
      <form className="form" onSubmit={(e) => { e.preventDefault(); void save() }}>
        <label>Fecha<input type="date" max={isoDay()} value={day} onChange={(e) => setDay(e.target.value)} /></label>
        <section className="card grid2">{input('weightKg')}{input('fatPct')}</section>
        {GROUPS.map((g) => {
          const keys = FIELD_KEYS.filter((k) => FIELDS[k].group === g)
          return (
            <details className="card" key={`${g}${day}`} open={keys.some((k) => row?.[k] != null || typed[k] != null) || undefined}>
              <summary>{g}</summary><div className="grid2">{keys.map(input)}</div>
            </details>
          )
        })}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn primary big">Guardar</button>
        {row && <button type="button" className="btn danger-text" onClick={remove}><Icon name="trash" size={20} />Borrar registro</button>}
      </form>
    </>
  )
}
