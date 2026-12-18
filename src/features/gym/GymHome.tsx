import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useCatalog } from '../../app/catalog'
import { BodyMap } from '../../components/BodyMap'
import { Icon } from '../../components/Icon'
import { useNow } from '../../components/RestBar'
import { GymTabs, Header, MenuItem, Sheet } from '../../components/ui'
import { db, getSettings } from '../../db/db'
import type { Routine } from '../../db/types'
import { activeWorkout, startWorkout } from '../../db/workouts'
import { move, muscleLoad } from '../../lib/domain'
import { fmtTime, plural, weekStart } from '../../lib/format'
import { unlockAudio } from '../../lib/platform'
import { createRoutine, deleteRoutine } from './RoutineEditor'

const DAY = 86_400_000

export function GymHome() {
  const go = useNavigate()
  const catalog = useCatalog()
  const now = useNow(60_000)
  const from = weekStart(now)
  const [menu, setMenu] = useState<string>()
  const data = useLiveQuery(async () => {
    const [active, routines, sets, week, settings, first] = await Promise.all([
      activeWorkout(), db.routines.orderBy('order').toArray(), db.sets.where('completedAt').aboveOrEqual(from).toArray(),
      db.workouts.where('startedAt').aboveOrEqual(from).filter((w) => w.status === 'done').count(), getSettings(),
      db.workouts.orderBy('startedAt').filter((w) => w.status === 'done').first(),
    ])
    return { active, routines, sets, week, settings, first }
  }, [from])
  if (!data) return null
  const { active, routines, sets, week, settings, first } = data
  const start = async (r?: Routine) => {
    unlockAudio()
    await startWorkout(catalog, r)
    go('/gym/entreno')
  }
  const reorder = (i: number, delta: number) =>
    db.routines.bulkPut(move(routines, i, delta).map((r, order) => (r.order === order ? r : { ...r, order, updatedAt: Date.now() })))
  const mi = routines.findIndex((r) => r.id === menu), mr = routines[mi]
  const needsBackup = !!first && now - (settings.lastBackupAt ?? first.startedAt) > 14 * DAY

  return (
    <>
      <Header title="Gym"><button className="icon-btn" aria-label="Ajustes" onClick={() => go('/ajustes')}><Icon name="settings" /></button></Header>
      <GymTabs />
      {active
        ? <Link className="card resume" to="/gym/entreno"><span className="grow"><small>Entreno en curso</small><b>{active.name}</b></span><strong><Clock from={active.startedAt} /></strong><span className="btn small primary">Continuar</span></Link>
        : <button className="btn primary big" onClick={() => void start()}><Icon name="play" /> Empezar entreno vacío</button>}
      {needsBackup && <Link className="card notice" to="/ajustes"><span>{settings.lastBackupAt ? 'Hace más de dos semanas que no guardas una copia.' : 'Aún no has guardado una copia de tus datos.'}</span><b>Guardar</b></Link>}

      <div className="split section-head"><h2>Mis rutinas</h2><button className="btn small" onClick={async () => go(`/gym/rutinas/${await createRoutine()}`)}><Icon name="plus" size={18} /> Nueva</button></div>
      {!routines.length && <p className="card muted">Crea una rutina, por ejemplo «Pecho y tríceps», para empezar con todo listo.</p>}
      {routines.map((r) => (
        <section key={r.id} className="card routine">
          <Link className="grow" to={`/gym/rutinas/${r.id}`}><b>{r.name || 'Sin nombre'}</b>
            <small>{r.items.map((i) => catalog.get(i.exerciseId)?.name).filter(Boolean).join(' · ') || 'Sin ejercicios'}</small></Link>
          <button className="icon-btn" aria-label={`Opciones de ${r.name}`} onClick={() => setMenu(r.id)}><Icon name="more" /></button>
          {!active && <button className="btn" disabled={!r.items.length} onClick={() => void start(r)}><Icon name="play" size={18} /> Empezar</button>}
        </section>
      ))}

      <div className="split section-head"><h2>Esta semana</h2><span className="muted">{plural(week, 'entreno', 'entrenos')}</span></div>
      <section className="card"><BodyMap load={muscleLoad(sets, (id) => catalog.get(id))} />
        {!sets.length && <p className="muted center">Aún no hay series esta semana.</p>}</section>

      {mr && (
        <Sheet title={mr.name || 'Sin nombre'} onClose={() => setMenu(undefined)}>
          <MenuItem icon="edit" onClick={() => go(`/gym/rutinas/${mr.id}`)}>Editar</MenuItem>
          <MenuItem icon="up" disabled={mi === 0} onClick={() => void reorder(mi, -1)}>Subir</MenuItem>
          <MenuItem icon="down" disabled={mi === routines.length - 1} onClick={() => void reorder(mi, 1)}>Bajar</MenuItem>
          <MenuItem icon="trash" danger onClick={() => { setMenu(undefined); void deleteRoutine(mr) }}>Eliminar</MenuItem>
        </Sheet>
      )}
    </>
  )
}
const Clock = ({ from }: { from: number }) => <>{fmtTime((useNow(1000) - from) / 1000)}</>
