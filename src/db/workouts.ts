import type { Exercise } from '../data/catalog'
import { fixSupersets, move, toggleSuperset } from '../lib/domain'
import { db, newId } from './db'
import type { Routine, RoutineSet, SetRow, SetValues, Track, Workout, WorkoutExercise } from './types'

const touch = (id: string) => db.workouts.update(id, { updatedAt: Date.now() })
const tables = [db.workouts, db.workoutExercises, db.sets]

export const activeWorkout = () => db.workouts.where('status').equals('active').first()

export const exercisesOf = (workoutId: string) =>
  db.workoutExercises.where('workoutId').equals(workoutId).sortBy('order')
export const setsOf = (workoutId: string) => db.sets.where('workoutId').equals(workoutId).sortBy('order')

const doneIndex = (exerciseId: string) =>
  db.sets.where('[exerciseId+completedAt]').between([exerciseId, -Infinity], [exerciseId, Infinity])

/** Series hechas la última vez en ese ejercicio, sin contar el entreno indicado. */
export async function lastSets(exerciseId: string, exceptWorkoutId?: string): Promise<SetRow[]> {
  const last = await doneIndex(exerciseId).reverse().filter((s) => s.workoutId !== exceptWorkoutId).first()
  if (!last) return []
  return (await db.sets.where('workoutExerciseId').equals(last.workoutExerciseId).sortBy('order'))
    .filter((s) => s.completedAt != null)
}
/** Todas las series hechas del ejercicio en entrenos terminados. */
export async function historyOf(exerciseId: string): Promise<SetRow[]> {
  const [rows, active] = await Promise.all([doneIndex(exerciseId).toArray(), activeWorkout()])
  return rows.filter((s) => s.workoutId !== active?.id)
}

/** Valores con los que aparece una serie: el peso de la última vez y las repeticiones objetivo. */
export function prefill(track: Track, last: SetValues | undefined, target: SetValues | undefined): SetValues {
  if (track === 'time') return { sec: target?.sec ?? last?.sec }
  const reps = target?.reps ?? last?.reps
  return track === 'reps' ? { reps } : { kg: last?.kg ?? target?.kg, reps }
}

async function insertExercise(
  workoutId: string, e: Pick<Exercise, 'id' | 'track'>, order: number,
  opts: { targets?: RoutineSet[]; superset?: string; restSec?: number } = {},
) {
  const we: WorkoutExercise = {
    id: newId(), workoutId, exerciseId: e.id, order, superset: opts.superset, restSec: opts.restSec,
  }
  const last = await lastSets(e.id, workoutId)
  const base: { type: SetRow['type']; target?: RoutineSet }[] = opts.targets?.length
    ? opts.targets.map((t) => ({ type: t.type, target: t }))
    : last.length ? last.map((s) => ({ type: s.type })) : [{ type: 'normal' }]
  // Cada serie se compara con las de su mismo tipo: calentamiento con calentamiento, etc.
  const seen: Record<string, number> = {}
  const rows: SetRow[] = base.map(({ type, target }, i) => {
    const same = last.filter((s) => s.type === type)
    const n = seen[type] = (seen[type] ?? -1) + 1
    return {
      id: newId(), workoutId, workoutExerciseId: we.id, exerciseId: e.id, order: i, type,
      ...prefill(e.track, same[Math.min(n, same.length - 1)], target),
    }
  })
  await db.workoutExercises.add(we)
  await db.sets.bulkAdd(rows)
}

export const startWorkout = (catalog: Map<string, Exercise>, routine?: Routine): Promise<string> =>
  db.transaction('rw', tables, async () => {
    const open = await activeWorkout()
    if (open) return open.id
    const now = Date.now()
    const w: Workout = {
      id: newId(), routineId: routine?.id, name: routine?.name || 'Entreno libre', notes: '',
      status: 'active', startedAt: now, updatedAt: now,
    }
    await db.workouts.add(w)
    let order = 0
    for (const it of routine?.items ?? []) {
      const e = catalog.get(it.exerciseId)
      if (e) await insertExercise(w.id, e, order++, { targets: it.sets, superset: it.superset, restSec: it.restSec })
    }
    return w.id
  })
export const addExercises = (workoutId: string, list: Exercise[]) =>
  db.transaction('rw', tables, async () => {
    let order = (await exercisesOf(workoutId)).length
    for (const e of list) await insertExercise(workoutId, e, order++)
    await touch(workoutId)
  })

async function saveOrder(workoutId: string, list: WorkoutExercise[]) {
  await db.workoutExercises.bulkPut(fixSupersets(list).map((x, order) => ({ ...x, order })))
  await touch(workoutId)
}
export const moveExercise = (workoutId: string, i: number, delta: number) =>
  db.transaction('rw', tables, async () => saveOrder(workoutId, move(await exercisesOf(workoutId), i, delta)))
export const supersetWithNext = (workoutId: string, i: number) =>
  db.transaction('rw', tables, async () => saveOrder(workoutId, toggleSuperset(await exercisesOf(workoutId), i, newId())))
export const removeExercise = (we: WorkoutExercise) =>
  db.transaction('rw', tables, async () => {
    await db.sets.where('workoutExerciseId').equals(we.id).delete()
    await db.workoutExercises.delete(we.id)
    await saveOrder(we.workoutId, await exercisesOf(we.workoutId))
  })
export const setExerciseRest = (we: WorkoutExercise, restSec: number | undefined) =>
  db.transaction('rw', tables, async () => {
    await db.workoutExercises.put({ ...we, restSec })
    await touch(we.workoutId)
  })

export const addSet = (we: WorkoutExercise, completedAt?: number) =>
  db.transaction('rw', tables, async () => {
    const last = (await db.sets.where('workoutExerciseId').equals(we.id).sortBy('order')).at(-1)
    await db.sets.add({
      id: newId(), workoutId: we.workoutId, workoutExerciseId: we.id, exerciseId: we.exerciseId,
      order: (last?.order ?? -1) + 1, type: last?.type === 'drop' ? 'drop' : 'normal',
      kg: last?.kg, reps: last?.reps, sec: last?.sec, completedAt,
    })
    await touch(we.workoutId)
  })
export const updateSet = (s: SetRow, patch: Partial<SetRow>) =>
  db.transaction('rw', tables, async () => {
    const now = await db.sets.get(s.id)
    if (!now) return
    await db.sets.put({ ...now, ...patch })
    // Las series siguientes sin hacer que tenían el mismo valor lo heredan: se escribe una sola vez
    if (now.completedAt == null) {
      const later = (await db.sets.where('workoutExerciseId').equals(now.workoutExerciseId).toArray())
        .filter((x) => x.order > now.order && x.completedAt == null && x.type === now.type)
      for (const x of later) {
        const same = (['kg', 'reps', 'sec'] as const).filter((k) => k in patch && x[k] === now[k])
        if (same.length) await db.sets.put({ ...x, ...Object.fromEntries(same.map((k) => [k, patch[k]])) })
      }
    }
    await touch(now.workoutId)
  })
export const removeSet = (s: SetRow) =>
  db.transaction('rw', tables, async () => { await db.sets.delete(s.id); await touch(s.workoutId) })

/** Borra lo que no se hizo y guarda. Devuelve false si no quedó ninguna serie. */
export const finishWorkout = (workoutId: string) =>
  db.transaction('rw', tables, async () => {
    const rows = await setsOf(workoutId)
    const done = rows.filter((s) => s.completedAt != null)
    if (!done.length) return false
    await db.sets.bulkDelete(rows.filter((s) => s.completedAt == null).map((s) => s.id))
    const used = new Set(done.map((s) => s.workoutExerciseId))
    const exs = await exercisesOf(workoutId)
    await db.workoutExercises.bulkDelete(exs.filter((x) => !used.has(x.id)).map((x) => x.id))
    await saveOrder(workoutId, exs.filter((x) => used.has(x.id)))
    const w = await db.workouts.get(workoutId)
    await db.workouts.update(workoutId, { status: 'done', endedAt: w?.endedAt ?? Date.now(), updatedAt: Date.now() })
    return true
  })
export const deleteWorkout = (workoutId: string) =>
  db.transaction('rw', tables, async () => {
    await db.sets.where('workoutId').equals(workoutId).delete()
    await db.workoutExercises.where('workoutId').equals(workoutId).delete()
    await db.workouts.delete(workoutId)
  })

/** Siguiente paso tras completar una serie: saltar al compañero de superserie o descansar. */
export function afterSet(
  exs: WorkoutExercise[], sets: SetRow[], done: SetRow,
): { rest: boolean; nextExerciseId?: string } {
  const mine = sets.filter((s) => s.workoutExerciseId === done.workoutExerciseId)
  const round = mine.findIndex((s) => s.id === done.id)
  const following = mine[round + 1]
  if (following?.type === 'drop' && following.completedAt == null) return { rest: false }
  const me = exs.find((x) => x.id === done.workoutExerciseId)
  const group = me?.superset ? exs.filter((x) => x.superset === me.superset) : []
  if (!me || group.length < 2) return { rest: true }
  const pending = (x: WorkoutExercise, i: number) => {
    const s = sets.filter((y) => y.workoutExerciseId === x.id)[i]
    return !!s && s.id !== done.id && s.completedAt == null
  }
  const after = group.slice(group.indexOf(me) + 1).find((x) => pending(x, round))
  if (after) return { rest: false, nextExerciseId: after.id }
  return { rest: true, nextExerciseId: group.find((x) => pending(x, round + 1))?.id }
}
