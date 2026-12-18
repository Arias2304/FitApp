import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { LineChart } from '../../components/LineChart'
import { Empty, Header } from '../../components/ui'
import { allMeasurements } from '../../db/body'
import type { BodyField, BodyMeasurement } from '../../db/types'
import { FIELDS, fmtDelta, fmtField, series, toPoints, trend7 } from '../../lib/body'
import { addDays, dayDate, fmtDateYear, isoDay } from '../../lib/format'

const RANGES = [['1 mes', 30], ['3 meses', 91], ['1 año', 365], ['Todo', 0]] as const

/** Gráfica de una medida. El peso agrega el promedio de 7 días, porque varía a diario. */
export function FieldChart({ rows, field }: { rows: BodyMeasurement[]; field: BodyField }) {
  const [days, setDays] = useState<number>(91)
  const shown = useMemo(() => {
    const all = series(rows, field), from = days ? addDays(isoDay(), -days) : ''
    const start = all.findIndex((r) => r.day >= from)
    if (start < 0) return undefined
    // El promedio se calcula con todos los datos: el primer punto visible también cuenta los días anteriores.
    return { points: toPoints(all.slice(start)), trend: field === 'weightKg' ? trend7(all).slice(start) : undefined }
  }, [rows, field, days])
  return (
    <>
      <div className="segments small" role="group" aria-label="Periodo">
        {RANGES.map(([label, d]) => <button key={d} aria-pressed={days === d} onClick={() => setDays(d)}>{label}</button>)}
      </div>
      {shown ? <LineChart points={shown.points} trend={shown.trend} trendLabel="Promedio de 7 días" unitName="registros" label={FIELDS[field].name} format={(n) => fmtField(field, n)} />
        : <Empty>No hay registros en este periodo.</Empty>}
    </>
  )
}

export function FieldPage() {
  const { field = '' } = useParams()
  const rows = useLiveQuery(allMeasurements)
  if (!Object.hasOwn(FIELDS, field)) return <Navigate to="/medidas" replace />
  if (!rows) return null
  const key = field as BodyField
  const list = series(rows, key)
  return (
    <>
      <Header title={FIELDS[key].name} back="/medidas" />
      {list.length ? <section className="card"><FieldChart rows={rows} field={key} /></section> : <Empty>Aún no hay registros.</Empty>}
      <div className="list">
        {list.map((r, i) => (
          <Link className="item measure" key={r.day} to={`/medidas/registrar?dia=${r.day}`}>
            <span className="grow"><b>{fmtField(key, r.value)}</b><small>{fmtDateYear(dayDate(r.day).getTime())}</small></span>
            {i > 0 && <span className="muted">{fmtDelta(key, r.value - list[i - 1].value)}</span>}
          </Link>
        )).reverse()}
      </div>
    </>
  )
}
