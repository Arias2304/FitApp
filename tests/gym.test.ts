import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { buildCatalog, filterExercises } from '../src/data/catalog'
import { CATEGORIES, EQUIPMENT, LEVELS, MUSCLES } from '../src/data/labels'
import { BackupError, exportBackup, exportCsv, mergeAll, readBackup, replaceAll } from '../src/db/backup'
import { db } from '../src/db/db'
import type { Routine, SetRow } from '../src/db/types'
import * as W from '../src/db/workouts'
import { epley, fixSupersets, muscleLoad, newRecords, personalRecords, sessions, toggleSuperset, volume } from '../src/lib/domain'
import { weekStart } from '../src/lib/format'

const catalog = buildCatalog([], [])
const BENCH = 'Barbell_Bench_Press_-_Medium_Grip', PUSH = 'Pushups'
const routine = (over: Partial<Routine> = {}): Routine => ({
  id: 'r', name: 'Pecho', notes: '', order: 0, updatedAt: 1,
  items: [
    { id: 'a', exerciseId: BENCH, superset: 'g', sets: [{ type: 'warmup', kg: 20, reps: 10 }, { type: 'normal', kg: 60, reps: 8 }, { type: 'normal', kg: 60, reps: 8 }] },
    { id: 'b', exerciseId: PUSH, superset: 'g', sets: [{ type: 'normal', reps: 12 }, { type: 'normal', reps: 12 }, { type: 'normal', reps: 12 }] },
  ],
  ...over,
})
async function doAll(id: string, at: number) {
  for (const s of await W.setsOf(id)) await db.sets.update(s.id, { completedAt: at + s.order })
  await W.finishWorkout(id)
}
beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())) })

describe('catálogo', () => {
  it('todo tiene traducción', () => {
    for (const e of catalog.values()) {
      for (const m of [...e.primaryMuscles, ...e.secondaryMuscles]) expect(MUSCLES[m]).toBeTruthy()
      expect(EQUIPMENT[e.equipment]).toBeTruthy()
      expect(CATEGORIES[e.category]).toBeTruthy()
      expect(LEVELS[e.level!]).toBeTruthy()
    }
    expect(catalog.size).toBe(887)
  })
  it('busca sin acentos y filtra', () => {
    const r = filterExercises(catalog.values(), { text: 'press triceps', muscle: '', equipment: 'barbell' })
    expect(r.length).toBeGreaterThan(0)
    expect(r.every((e) => e.equipment === 'barbell')).toBe(true)
    const c = filterExercises(catalog.values(), { text: '', muscle: 'triceps', equipment: '' })
    const firstSecondary = c.findIndex((e) => !e.primaryMuscles.includes('triceps'))
    expect(firstSecondary).toBeGreaterThan(0)
    expect(c.slice(firstSecondary).some((e) => e.primaryMuscles.includes('triceps'))).toBe(false)
  })
  it('usa el nombre en español si existe', () => {
    const c = buildCatalog([], [{ exerciseId: BENCH, nameEs: 'Press de banca', updatedAt: 1 }])
    expect(c.get(BENCH)!.name).toBe('Press de banca')
    expect(filterExercises(c.values(), { text: 'banca', muscle: '', equipment: '' }).map((e) => e.id)).toContain(BENCH)
  })
})

describe('cálculos', () => {
  it('Epley', () => {
    expect(epley(100, 1)).toBe(100)
    expect(epley(60, 10)).toBeCloseTo(80)
    expect(epley(0, 10)).toBe(0)
    expect(epley(60, 0)).toBe(0)
  })
  it('el calentamiento no suma', () => {
    expect(volume([{ type: 'warmup', kg: 20, reps: 10 }, { type: 'normal', kg: 60, reps: 8 }])).toBe(480)
    expect(muscleLoad([{ exerciseId: BENCH, type: 'warmup' }], (id) => catalog.get(id))).toEqual({})
    expect(muscleLoad([{ exerciseId: BENCH, type: 'failure' }], (id) => catalog.get(id))).toMatchObject({ chest: 1, triceps: 0.5 })
  })
  it('récords', () => {
    const s = (workoutId: string, kg: number, reps: number, completedAt: number) =>
      ({ id: workoutId + kg, workoutId, workoutExerciseId: workoutId, exerciseId: BENCH, order: 0, type: 'normal', kg, reps, completedAt }) as SetRow
    const list = sessions([s('2', 65, 5, 20), s('1', 60, 10, 10), s('3', 65, 5, 30)])
    expect(list.map((x) => x.workoutId)).toEqual(['1', '2', '3'])
    expect(newRecords(list, '1', 'weight')).toEqual([])
    expect(newRecords(list, '2', 'weight').map((r) => r.metric)).toEqual(['maxKg'])
    expect(newRecords(list, '3', 'weight')).toEqual([])
    expect(personalRecords(list, 'weight').find((r) => r.metric === 'maxKg')).toMatchObject({ value: 65, workoutId: '2' })
  })
  it('superseries', () => {
    const items = [{ n: 1 }, { n: 2 }, { n: 3 }] as { n: number; superset?: string }[]
    const a = toggleSuperset(items, 0, 'x')
    expect(a.map((i) => i.superset)).toEqual(['x', 'x', undefined])
    const b = toggleSuperset(a, 1, 'y')
    expect(b.map((i) => i.superset)).toEqual(['x', 'x', 'x'])
    expect(toggleSuperset(b, 0, 'z').map((i) => i.superset)).toEqual([undefined, 'z', 'z'])
    expect(fixSupersets([{ superset: 'x' }, {}, { superset: 'x' }] as { superset?: string }[]).map((i) => i.superset))
      .toEqual([undefined, undefined, undefined])
  })
  it('la semana empieza el lunes', () => {
    expect(new Date(weekStart(new Date(2026, 11, 20, 23).getTime())).getDate()).toBe(14)
    expect(new Date(weekStart(new Date(2026, 11, 14, 0).getTime())).getDate()).toBe(14)
  })
})

describe('entreno', () => {
  it('rellena con lo de la última vez y solo permite uno activo', async () => {
    const id = await W.startWorkout(catalog, routine())
    expect(await W.startWorkout(catalog)).toBe(id)
    const [warm, s1] = (await W.setsOf(id)).filter((s) => s.exerciseId === BENCH)
    expect(warm).toMatchObject({ type: 'warmup', kg: 20, reps: 10 })
    await W.updateSet(s1, { kg: 70 })
    // la serie siguiente hereda el cambio; el calentamiento no
    const kgs = async (w: string) => (await W.setsOf(w)).filter((s) => s.exerciseId === BENCH).map((s) => s.kg)
    expect(await kgs(id)).toEqual([20, 70, 70])
    await doAll(id, 1000)
    const id2 = await W.startWorkout(catalog, routine())
    expect(await kgs(id2)).toEqual([20, 70, 70])
    expect((await W.lastSets(BENCH, id2)).length).toBe(3)
    expect((await W.historyOf(BENCH)).every((s) => s.workoutId === id)).toBe(true)
  })
  it('terminar borra lo no hecho; sin series no guarda', async () => {
    const id = await W.startWorkout(catalog, routine())
    expect(await W.finishWorkout(id)).toBe(false)
    const s = (await W.setsOf(id)).find((x) => x.exerciseId === PUSH)!
    await W.updateSet(s, { completedAt: 5 })
    expect(await W.finishWorkout(id)).toBe(true)
    expect(await db.sets.count()).toBe(1)
    const exs = await W.exercisesOf(id)
    expect(exs).toHaveLength(1)
    expect(exs[0]).toMatchObject({ order: 0 })
    expect(exs[0].superset).toBeUndefined()
    expect(await W.activeWorkout()).toBeUndefined()
  })
  it('en superserie descansa al cerrar la ronda', async () => {
    const id = await W.startWorkout(catalog, routine())
    const exs = await W.exercisesOf(id)
    const done = async (i: number, n: number) => {
      const s = (await W.setsOf(id)).filter((x) => x.workoutExerciseId === exs[i].id)[n]
      await W.updateSet(s, { completedAt: 1 })
      return W.afterSet(exs, await W.setsOf(id), s)
    }
    expect(await done(0, 0)).toEqual({ rest: false, nextExerciseId: exs[1].id })
    expect(await done(1, 0)).toEqual({ rest: true, nextExerciseId: exs[0].id })
  })
  it('antes de un drop set no hay descanso', async () => {
    const id = await W.startWorkout(catalog, routine({ items: [{ id: 'a', exerciseId: BENCH, sets: [{ type: 'normal' }, { type: 'drop' }] }] }))
    const exs = await W.exercisesOf(id), [a, b] = await W.setsOf(id)
    expect(W.afterSet(exs, [a, b], a).rest).toBe(false)
    expect(W.afterSet(exs, [{ ...a, completedAt: 1 }, b], b).rest).toBe(true)
  })
})

describe('copias', () => {
  it('exporta e importa igual', async () => {
    await db.routines.add(routine())
    await doAll(await W.startWorkout(catalog, routine()), 1000)
    const b = await exportBackup()
    await Promise.all(db.tables.map((t) => t.clear()))
    await replaceAll(readBackup(JSON.stringify(b)))
    expect(JSON.stringify((await exportBackup()).tables)).toEqual(JSON.stringify(b.tables))
    expect(await db.sets.count()).toBe(6)
  })
  it('rechaza archivos malos', async () => {
    const b = await exportBackup()
    expect(() => readBackup('hola')).toThrow(BackupError)
    expect(() => readBackup('null')).toThrow(BackupError)
    expect(() => readBackup('{"app":"otra"}')).toThrow(BackupError)
    expect(() => readBackup(JSON.stringify({ ...b, format: 99 }))).toThrow(/nueva/)
    expect(() => readBackup(JSON.stringify({ ...b, tables: { ...b.tables, sets: [{ id: 1 }] } }))).toThrow(/dañada/)
  })
  it('combinar: gana lo más reciente y el entreno va completo', async () => {
    const id = await W.startWorkout(catalog, routine())
    await doAll(id, 1000)
    const b = await exportBackup()
    await db.workouts.update(id, { name: 'Viejo', updatedAt: 1 })
    await db.sets.where('workoutId').equals(id).delete()
    await db.routines.add(routine({ id: 'solo-aqui' }))
    await mergeAll(b)
    expect((await db.workouts.get(id))!.name).toBe('Pecho')
    expect(await db.sets.count()).toBe(6)
    expect(await db.routines.get('solo-aqui')).toBeTruthy()
    await db.workouts.update(id, { name: 'Nuevo', updatedAt: Date.now() + 1000 })
    await mergeAll(b)
    expect((await db.workouts.get(id))!.name).toBe('Nuevo')
  })
  it('CSV', async () => {
    const id = await W.startWorkout(catalog, routine({ name: '=Pecho; "duro"' }))
    const s = (await W.setsOf(id)).find((x) => x.exerciseId === BENCH && x.type === 'normal')!
    await db.sets.update(s.id, { kg: 62.5 })
    await doAll(id, 1000)
    const lines = (await exportCsv(catalog)).trim().split('\r\n')
    expect(lines).toHaveLength(7)
    expect(lines.join('\n')).toContain(`"'=Pecho; ""duro"""`)
    expect(lines.join('\n')).toContain(';62,5;8;')
  })
})
