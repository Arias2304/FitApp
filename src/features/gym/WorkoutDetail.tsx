import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useCatalog } from '../../app/catalog'
import { BodyMap } from '../../components/BodyMap'
import { Icon } from '../../components/Icon'
import { setLabels } from '../../components/SetRowView'
import { Empty, Header } from '../../components/ui'
import { SET_TYPES } from '../../data/labels'
import { db } from '../../db/db'
import { exercisesOf, historyOf, setsOf } from '../../db/workouts'
import { METRICS, muscleLoad, newRecords, sessions, volume } from '../../lib/domain'
import { fmtDateYear, fmtDuration, fmtHour, fmtNum1, fmtSet } from '../../lib/format'
import { fmtMetric } from './ExerciseDetail'
import { Thumb } from './ExercisesPage'

export function WorkoutDetail() {
  const { id = '' } = useParams()
  const go = useNavigate()
  const fresh = (useLocation().state as { fresh?: boolean } | null)?.fresh
  const catalog = useCatalog()
  const data = useLiveQuery(async () => {
    const w = await db.workouts.get(id)
    if (!w) return null
    const [exs, all] = await Promise.all([exercisesOf(id), setsOf(id)])
    const records = await Promise.all([...new Set(exs.map((x) => x.exerciseId))].map(async (ex) =>
      newRecords(sessions(await historyOf(ex)), id, catalog.get(ex)?.track ?? 'weight').map((r) => ({ ...r, exerciseId: ex }))))
    return { w, exs, sets: all.filter((s) => s.completedAt != null), records: records.flat() }
  }, [id, catalog])
  if (data === undefined) return null
  if (!data) return <><Header title="Entreno" back="/gym/historial" /><Empty>Este entreno ya no existe.</Empty></>
  const { w, exs, sets, records } = data
  return (
    <>
      <Header title={fresh ? '¡Entreno guardado!' : w.name} back={fresh ? '/gym' : true}>
        <button className="icon-btn" aria-label="Editar entreno" onClick={() => go(`/gym/historial/${id}/editar`)}><Icon name="edit" /></button>
      </Header>
      <p className="muted lead">{fresh && <b>{w.name} · </b>}{fmtDateYear(w.startedAt)}, {fmtHour(w.startedAt)}</p>
      <div className="stats">
        <div><small>Duración</small><strong>{fmtDuration((w.endedAt ?? w.startedAt) - w.startedAt)}</strong></div>
        <div><small>Series</small><strong>{sets.length}</strong></div>
        <div><small>Volumen</small><strong>{fmtNum1(volume(sets))} kg</strong></div>
      </div>
      {w.notes && <section className="card"><p className="pre">{w.notes}</p></section>}
      {records.length > 0 && (
        <section className="card records"><h2><Icon name="trophy" size={20} /> {records.length === 1 ? 'Nuevo récord' : `${records.length} récords nuevos`}</h2>
          <ul>{records.map((r) => <li key={r.exerciseId + r.metric}><span>{catalog.get(r.exerciseId)?.name}<small>{METRICS[r.metric].name}</small></span><strong>{fmtMetric(r.metric, r.value)}</strong></li>)}</ul>
        </section>
      )}
      <section className="card"><h2>Músculos trabajados</h2><BodyMap load={muscleLoad(sets, (x) => catalog.get(x))} /></section>
      {exs.map((x, i) => {
        const e = catalog.get(x.exerciseId), mine = sets.filter((s) => s.workoutExerciseId === x.id), labels = setLabels(mine)
        return (
          <section key={x.id} className={'card exercise' + (x.superset ? ' superset' : '')}>
            {x.superset && x.superset !== exs[i - 1]?.superset && <p className="superset-tag"><Icon name="link" size={16} /> Superserie</p>}
            <Link className="exercise-head" to={`/gym/ejercicios/${encodeURIComponent(x.exerciseId)}`}><Thumb e={e} /><b className="grow">{e?.name ?? 'Ejercicio eliminado'}</b></Link>
            <ul className="done-sets">{mine.map((s, n) => <li key={s.id}><i className={'tag ' + s.type}>{labels[n]}</i>{fmtSet(s)}{s.type !== 'normal' && <small>{SET_TYPES[s.type].name}</small>}</li>)}</ul>
          </section>
        )
      })}
    </>
  )
}
