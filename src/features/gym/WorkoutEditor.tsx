import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useCatalog } from '../../app/catalog'
import { confirmAsk, tell } from '../../components/dialogs'
import { Icon } from '../../components/Icon'
import { type Field, Keypad } from '../../components/Keypad'
import { useNow } from '../../components/RestBar'
import { FIELD_NAME, fieldsFor, RestPicker, SetHead, setLabels, SetLine, SetTypeSheet } from '../../components/SetRowView'
import { Empty, Header, MenuItem, Sheet } from '../../components/ui'
import { db, DEFAULT_SETTINGS, getSettings } from '../../db/db'
import type { SetRow, Workout, WorkoutExercise } from '../../db/types'
import * as W from '../../db/workouts'
import { volume } from '../../lib/domain'
import { fmtNum1, fmtSet, fmtTime } from '../../lib/format'
import { unlockAudio, useWakeLock } from '../../lib/platform'
import { askNotices, startRest, stopRest } from '../../lib/rest'
import { ExercisePicker, muscleText, Thumb } from './ExercisesPage'

export function LiveWorkout() {
  const w = useLiveQuery(async () => (await W.activeWorkout()) ?? null)
  if (w === undefined) return null
  return w ? <Editor key={w.id} w={w} live /> : <Navigate to="/gym" replace />
}
export function EditWorkout() {
  const { id = '' } = useParams()
  const w = useLiveQuery(async () => (await db.workouts.get(id)) ?? null, [id])
  if (w === undefined) return null
  return w?.status === 'done' ? <Editor key={w.id} w={w} /> : <Navigate to="/gym/historial" replace />
}

const Elapsed = ({ from }: { from: number }) => <>{fmtTime((useNow(1000) - from) / 1000)}</>

function Editor({ w, live = false }: { w: Workout; live?: boolean }) {
  const go = useNavigate()
  const catalog = useCatalog()
  const settings = useLiveQuery(getSettings) ?? DEFAULT_SETTINGS
  const data = useLiveQuery(async () => {
    const [exs, sets] = await Promise.all([W.exercisesOf(w.id), W.setsOf(w.id)])
    return { exs, sets }
  }, [w.id])
  const ids = data?.exs.map((x) => x.exerciseId).join('|')
  const last = useLiveQuery(async () => {
    const list = [...new Set(ids?.split('|').filter(Boolean))]
    return new Map(await Promise.all(list.map(async (id) => [id, live ? await W.lastSets(id, w.id) : []] as const)))
  }, [ids, w.id])
  const [adding, setAdding] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [menu, setMenu] = useState<string>()
  const [typeOf, setTypeOf] = useState<string>()
  const [cell, setCell] = useState<{ set: string; field: Field }>()
  useWakeLock(live && settings.keepAwake)
  useEffect(() => { if (live) void askNotices() }, [live])
  if (!data) return null
  const { exs, sets } = data

  const trackOf = (exerciseId: string) => catalog.get(exerciseId)?.track ?? 'weight'
  const setsFor = (x: WorkoutExercise) => sets.filter((s) => s.workoutExerciseId === x.id)
  const restFor = (x: WorkoutExercise) => x.restSec ?? catalog.get(x.exerciseId)?.override?.restSec ?? settings.restSec

  const toggle = async (given: SetRow) => {
    unlockAudio()
    // El teclado puede haber guardado un valor que esta pantalla aún no recibe
    const s = (await db.sets.get(given.id)) ?? given
    if (s.completedAt != null) return W.updateSet(s, { completedAt: undefined })
    const need = fieldsFor(trackOf(s.exerciseId)).find((f) => f !== 'kg' && !(s[f]! > 0))
    if (need) return setCell({ set: s.id, field: need })
    await W.updateSet(s, { completedAt: live ? Date.now() : w.endedAt ?? w.startedAt })
    setCell(undefined)
    if (!live) return
    const step = W.afterSet(exs, sets, s)
    const me = exs.find((x) => x.id === s.workoutExerciseId)!
    if (step.rest && settings.autoRest) startRest(restFor(me), catalog.get(me.exerciseId)?.name ?? w.name)
    if (step.nextExerciseId) document.getElementById(step.nextExerciseId)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }
  const finish = async (name: string, notes: string) => {
    await db.workouts.update(w.id, { name: name.trim() || 'Entreno libre', notes: notes.trim() })
    if (!(await W.finishWorkout(w.id))) return void tell('No hay series marcadas', 'Marca al menos una serie con ✓ para guardar el entreno.')
    if (live) stopRest()
    go(`/gym/historial/${w.id}`, { replace: true, state: { fresh: live } })
  }
  const discard = async () => {
    if (!(await confirmAsk({ title: live ? '¿Descartar este entreno?' : '¿Eliminar este entreno?', text: 'Se borrarán sus series. No se puede deshacer.', ok: live ? 'Descartar' : 'Eliminar', danger: true }))) return
    if (live) stopRest()
    await W.deleteWorkout(w.id)
    go(live ? '/gym' : '/gym/historial', { replace: true })
  }

  const done = sets.filter((s) => s.completedAt != null)
  const mi = exs.findIndex((x) => x.id === menu), mx = exs[mi]
  const typed = sets.find((s) => s.id === typeOf)
  const current = sets.find((s) => s.id === cell?.set)
  const fields = current ? fieldsFor(trackOf(current.exerciseId)) : []
  const lastField = cell?.field === fields.at(-1)

  return (
    <>
      <Header title={w.name} back={live ? '/gym' : true}><button className="btn small primary" onClick={() => setFinishing(true)}>{live ? 'Terminar' : 'Guardar'}</button></Header>
      <div className="stats compact">
        {live && <div><small>Tiempo</small><strong><Elapsed from={w.startedAt} /></strong></div>}
        <div><small>Series</small><strong>{done.length}/{sets.length}</strong></div>
        <div><small>Volumen</small><strong>{fmtNum1(volume(done))} kg</strong></div>
      </div>
      {!exs.length && <Empty>Agrega tu primer ejercicio.</Empty>}
      {exs.map((x, i) => {
        const e = catalog.get(x.exerciseId), track = trackOf(x.exerciseId), mine = setsFor(x), labels = setLabels(mine)
        const before = last?.get(x.exerciseId) ?? []
        return (
          <section key={x.id} id={x.id} className={'card exercise' + (x.superset ? ' superset' : '')}>
            {x.superset && x.superset !== exs[i - 1]?.superset && <p className="superset-tag"><Icon name="link" size={16} /> Superserie</p>}
            <div className="exercise-head">
              <Thumb e={e} />
              <Link className="grow" to={`/gym/ejercicios/${encodeURIComponent(x.exerciseId)}`}><b>{e?.name ?? 'Ejercicio eliminado'}</b><small>{e && muscleText(e)}</small></Link>
              <button className="icon-btn" aria-label="Opciones" onClick={() => setMenu(x.id)}><Icon name="more" /></button>
            </div>
            {e?.override?.notes && <p className="note pre">{e.override.notes}</p>}
            <SetHead track={track} middle={live ? 'Última vez' : undefined} end />
            {mine.map((s, n) => {
              const nth = mine.slice(0, n).filter((y) => y.type === s.type).length
              const prev = before.filter((y) => y.type === s.type)[nth] ?? before[n]
              return (
                <SetLine key={s.id} track={track} type={s.type} label={labels[n]} values={s} done={s.completedAt != null}
                  active={cell?.set === s.id ? cell.field : undefined} middle={live ? (prev ? fmtSet(prev) : '–') : undefined}
                  onType={() => setTypeOf(s.id)} onField={(field) => { unlockAudio(); setCell({ set: s.id, field }) }}
                  end={<button className="check" aria-pressed={s.completedAt != null} aria-label={`Serie ${labels[n]} hecha`} onClick={() => void toggle(s)}><Icon name="check" size={28} /></button>} />
              )
            })}
            <button className="btn ghost" onClick={() => void W.addSet(x, live ? undefined : w.endedAt)}><Icon name="plus" size={18} /> Agregar serie</button>
          </section>
        )
      })}
      <button className="btn big" onClick={() => setAdding(true)}><Icon name="plus" /> Agregar ejercicios</button>
      <button className="btn ghost danger-text" onClick={discard}>{live ? 'Descartar entreno' : 'Eliminar entreno'}</button>

      {adding && <ExercisePicker onClose={() => setAdding(false)} onDone={(list) => { void W.addExercises(w.id, list); setAdding(false) }} />}
      {finishing && <FinishSheet w={w} live={live} pending={sets.length - done.length} onSave={finish} onClose={() => setFinishing(false)} />}
      {mx && (
        <Sheet title={catalog.get(mx.exerciseId)?.name ?? 'Ejercicio'} onClose={() => setMenu(undefined)}>
          {live && <RestPicker value={mx.restSec} fallback={catalog.get(mx.exerciseId)?.override?.restSec ?? settings.restSec} onChange={(v) => void W.setExerciseRest(mx, v)} />}
          <MenuItem icon="up" disabled={mi === 0} onClick={() => void W.moveExercise(w.id, mi, -1)}>Subir</MenuItem>
          <MenuItem icon="down" disabled={mi === exs.length - 1} onClick={() => void W.moveExercise(w.id, mi, 1)}>Bajar</MenuItem>
          <MenuItem icon="link" disabled={mi === exs.length - 1} onClick={() => { void W.supersetWithNext(w.id, mi); setMenu(undefined) }}>
            {mx.superset && mx.superset === exs[mi + 1]?.superset ? 'Separar del siguiente' : 'Superserie con el siguiente'}</MenuItem>
          <MenuItem icon="trash" danger onClick={async () => {
            setMenu(undefined)
            const n = setsFor(mx).filter((s) => s.completedAt != null).length
            if (!n || (await confirmAsk({ title: '¿Quitar el ejercicio?', text: `Se borrarán sus ${n} series hechas.`, ok: 'Quitar', danger: true }))) await W.removeExercise(mx)
          }}>Quitar del entreno</MenuItem>
        </Sheet>
      )}
      {typed && <SetTypeSheet type={typed.type} onClose={() => setTypeOf(undefined)} onPick={(type) => void W.updateSet(typed, { type })} onDelete={() => { setCell(undefined); void W.removeSet(typed) }} />}
      {cell && current && (
        <Keypad key={cell.set + cell.field} field={cell.field} title={FIELD_NAME[cell.field]} value={current[cell.field]}
          onChange={(v) => void W.updateSet(current, { [cell.field]: v })} onClose={() => setCell(undefined)}
          nextLabel={!lastField ? 'Siguiente' : current.completedAt == null ? '✓ Hecha' : 'Listo'}
          next={() => {
            if (!lastField) setCell({ ...cell, field: fields[fields.indexOf(cell.field) + 1] })
            else if (current.completedAt == null) void toggle(current)
            else setCell(undefined)
          }} />
      )}
    </>
  )
}

function FinishSheet({ w, live, pending, onSave, onClose }: {
  w: Workout; live: boolean; pending: number; onSave: (name: string, notes: string) => Promise<void>; onClose: () => void
}) {
  const [name, setName] = useState(w.name)
  const [notes, setNotes] = useState(w.notes)
  return (
    <Sheet title={live ? 'Terminar entreno' : 'Guardar cambios'} onClose={onClose}>
      <div className="form">
        <label>Nombre<input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></label>
        <label>Notas<textarea rows={2} value={notes} placeholder="¿Cómo te fue?" onChange={(e) => setNotes(e.target.value)} /></label>
        {pending > 0 && <p className="note">{pending === 1 ? 'Queda 1 serie sin marcar: no se guardará.' : `Quedan ${pending} series sin marcar: no se guardarán.`}</p>}
        <button className="btn primary big" onClick={() => { onClose(); void onSave(name, notes) }}>{live ? 'Terminar y guardar' : 'Guardar'}</button>
      </div>
    </Sheet>
  )
}
