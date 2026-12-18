import { useLiveQuery } from 'dexie-react-hooks'
import { Fragment, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCatalog } from '../../app/catalog'
import { Empty, GymTabs, Header } from '../../components/ui'
import { db } from '../../db/db'
import { volume } from '../../lib/domain'
import { fmtDate, fmtDuration, fmtNum1, plural } from '../../lib/format'

const month = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric' })

export function HistoryPage() {
  const catalog = useCatalog()
  const [limit, setLimit] = useState(30)
  const data = useLiveQuery(async () => {
    const query = () => db.workouts.orderBy('startedAt').reverse().filter((w) => w.status === 'done')
    const [total, list] = await Promise.all([query().count(), query().limit(limit).toArray()])
    const ids = list.map((w) => w.id)
    const [exs, sets] = await Promise.all([
      db.workoutExercises.where('workoutId').anyOf(ids).toArray(), db.sets.where('workoutId').anyOf(ids).toArray(),
    ])
    const exsBy = Map.groupBy(exs, (x) => x.workoutId), setsBy = Map.groupBy(sets.filter((s) => s.completedAt != null), (s) => s.workoutId)
    return {
      total,
      list: list.map((w) => ({ w, exs: (exsBy.get(w.id) ?? []).sort((a, b) => a.order - b.order), sets: setsBy.get(w.id) ?? [] })),
    }
  }, [limit])
  return (
    <>
      <Header title="Historial" />
      <GymTabs />
      {data && !data.total && <Empty>Aquí verás tus entrenos terminados.</Empty>}
      {data?.list.map(({ w, exs, sets }, i) => {
        const title = month.format(w.startedAt), before = data.list[i - 1]
        return (
          <Fragment key={w.id}>
            {(!before || month.format(before.w.startedAt) !== title) && <h2 className="month">{title}</h2>}
            <Link className="card workout" to={`/gym/historial/${w.id}`}>
              <div className="split"><b>{w.name}</b><small>{fmtDate(w.startedAt)}</small></div>
              <p className="muted">{exs.map((x) => catalog.get(x.exerciseId)?.name ?? 'Ejercicio eliminado').join(' · ')}</p>
              <small>{fmtDuration((w.endedAt ?? w.startedAt) - w.startedAt)} · {plural(sets.length, 'serie', 'series')} · {fmtNum1(volume(sets))} kg</small>
            </Link>
          </Fragment>
        )
      })}
      {data && data.total > limit && <button className="btn ghost" onClick={() => setLimit(limit + 30)}>Ver más</button>}
    </>
  )
}
