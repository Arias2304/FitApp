import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { BodyTabs, Empty, Header } from '../../components/ui'
import { allMeasurements } from '../../db/body'
import { db } from '../../db/db'
import type { BodyField, BodyMeasurement } from '../../db/types'
import { FIELD_KEYS, FIELDS, fmtDelta, fmtField, goalWeightGap, monthChange, series } from '../../lib/body'
import { dayDate, fmtDateYear, isoDay } from '../../lib/format'
import { goalOn } from '../../lib/nutrition'
import { FieldChart } from './FieldPage'

export const dayText = (day: string) => fmtDateYear(dayDate(day).getTime())

/** Aviso cuando la meta de calorías se calculó con un peso que ya cambió. */
export function GoalHint() {
  const gap = useLiveQuery(async () => {
    const [goals, rows] = await Promise.all([db.nutritionGoals.toArray(), allMeasurements()])
    return goalWeightGap(goalOn(goals, isoDay()), rows)
  })
  if (gap == null) return null
  return (
    <div className="notice"><span>Tu peso cambió {fmtDelta('weightKg', gap)} desde que calculaste tu meta de calorías.</span>
      <Link className="btn small" to="/alimentacion/meta">Revisar</Link></div>
  )
}

const Change = ({ field, rows }: { field: BodyField; rows: BodyMeasurement[] }) => {
  const c = monthChange(series(rows, field))
  return c ? <>{fmtDelta(field, c.delta)} desde el {dayText(c.from)}</> : <>Primer registro</>
}

export function BodyPage() {
  const rows = useLiveQuery(allMeasurements)
  const weight = rows && series(rows, 'weightKg')
  const last = weight?.at(-1)
  const others = rows ? FIELD_KEYS.filter((k) => k !== 'weightKg' && rows.some((r) => r[k] != null)) : []
  return (
    <>
      <Header title="Medidas"><Link className="icon-btn" to="/ajustes" aria-label="Ajustes"><Icon name="settings" /></Link></Header>
      <BodyTabs />
      <Link className="btn primary big" to="/medidas/registrar"><Icon name="plus" size={22} />Registrar</Link>
      <GoalHint />
      {rows?.length === 0 && <Empty>Anota tu peso o tus medidas para ver aquí cómo cambian. Todo es opcional.</Empty>}
      {rows && last && (
        <section className="card body-weight">
          <Link className="split" to="/medidas/ver/weightKg">
            <span><small>Peso · {dayText(last.day)}</small><strong className="big-number">{fmtField('weightKg', last.value)}</strong>
              <small><Change field="weightKg" rows={rows} /></small></span><Icon name="next" />
          </Link>
          {weight!.length > 1 && <FieldChart rows={rows} field="weightKg" />}
        </section>
      )}
      {rows && others.length > 0 && (
        <div className="list">
          {others.map((k) => {
            const r = series(rows, k).at(-1)!
            return (
              <Link className="item measure" key={k} to={`/medidas/ver/${k}`}>
                <span className="grow"><b>{FIELDS[k].name}</b><small><Change field={k} rows={rows} /></small></span>
                <strong>{fmtField(k, r.value)}</strong><Icon name="next" size={18} />
              </Link>
            )
          })}
        </div>
      )}
    </>
  )
}

export function BodyHistoryPage() {
  const rows = useLiveQuery(async () => (await allMeasurements()).reverse())
  return (
    <>
      <Header title="Medidas" />
      <BodyTabs />
      <div className="list">
        {rows?.map((r) => (
          <Link className="item measure" key={r.id} to={`/medidas/registrar?dia=${r.id}`}>
            <span className="grow"><b>{dayText(r.id)}</b>
              <small>{FIELD_KEYS.filter((k) => r[k] != null).map((k) => `${FIELDS[k].name} ${fmtField(k, r[k]!)}`).join(' · ')}</small></span>
            <Icon name="edit" size={18} />
          </Link>
        ))}
        {rows?.length === 0 && <Empty>Aún no hay registros.</Empty>}
      </div>
    </>
  )
}
