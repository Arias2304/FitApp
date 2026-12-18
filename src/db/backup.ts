import type { Exercise } from '../data/catalog'
import { SET_TYPES } from '../data/labels'
import { CATEGORIES } from '../lib/agenda'
import { FIELD_KEYS, FIELDS } from '../lib/body'
import { NUTRIENTS, scale, SLOTS } from '../lib/nutrition'
import { db } from './db'

/** 1: Gym. 2: agrega Alimentación. 3: agrega Agenda. */
export const FORMAT = 3
const APP = 'gym-y-calendario'
const TABLES = ['customExercises', 'exerciseOverrides', 'routines', 'workouts', 'workoutExercises', 'sets', 'profile', 'settings',
  'foods', 'foodOverrides', 'meals', 'mealEntries', 'nutritionGoals', 'bodyMeasurements',
  'activities', 'activityDays'] as const
type TableName = (typeof TABLES)[number]
type Row = Record<string, unknown>
export interface Backup { app: string; format: number; exportedAt: string; tables: Record<TableName, Row[]> }

export class BackupError extends Error {}

export const exportBackup = (): Promise<Backup> =>
  db.transaction('r', db.tables, async () => {
    const tables = {} as Backup['tables']
    for (const t of TABLES) tables[t] = (await db.table(t).toArray()) as Row[]
    return { app: APP, format: FORMAT, exportedAt: new Date().toISOString(), tables }
  })

const str = (v: unknown): v is string => typeof v === 'string' && v !== ''
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const optNum = (v: unknown) => v == null || num(v)
const list = (v: unknown) => Array.isArray(v)
const setOk = (s: Row) => Object.hasOwn(SET_TYPES, String(s?.type)) && optNum(s.kg) && optNum(s.reps) && optNum(s.sec)
const macrosOk = (v: unknown) => {
  const n = v as Row | undefined
  return !!n && [n.kcal, n.protein, n.fat, n.carbs].every((x) => num(x) && x >= 0) && [n.fiber, n.sugar, n.satFat, n.sodium].every(optNum)
}
const amountOk = (a: Row) => !!a && str(a.foodId) && typeof a.name === 'string' && macrosOk(a.per) && num(a.qty) && str(a.unit) && num(a.grams)
const isDay = (v: unknown) => str(v) && /^\d{4}-\d\d-\d\d$/.test(v)
const optTime = (v: unknown) => v == null || (str(v) && /^([01]\d|2[0-3]):[0-5]\d$/.test(v))
const optBool = (v: unknown) => v == null || typeof v === 'boolean'
const detailsOk = (a: Row) => !!a && str(a.title) && Object.hasOwn(CATEGORIES, String(a.category)) && typeof a.notes === 'string'
  && isDay(a.date) && optTime(a.start) && optTime(a.end) && optTime(a.remindTime) && optNum(a.remind)
const repeatOk = (v: unknown) => {
  const r = v as Row | undefined
  return r == null || r.type === 'daily' || (r.type === 'weekly' && list(r.days) && (r.days as unknown[]).every(num)) || ((r.type === 'monthly' || r.type === 'yearly') && num(r.day))
}
const CHECK: Record<TableName, (r: Row) => boolean> = {
  customExercises: (r) => str(r.id) && str(r.name) && list(r.primaryMuscles) && list(r.secondaryMuscles) && list(r.instructions) && str(r.track),
  exerciseOverrides: (r) => str(r.exerciseId),
  routines: (r) => str(r.id) && typeof r.name === 'string' && num(r.order) && list(r.items)
    && (r.items as Row[]).every((i) => str(i?.exerciseId) && list(i.sets) && (i.sets as Row[]).every(setOk)),
  workouts: (r) => str(r.id) && typeof r.name === 'string' && num(r.startedAt) && (r.status === 'active' || r.status === 'done'),
  workoutExercises: (r) => str(r.id) && str(r.workoutId) && str(r.exerciseId) && num(r.order),
  sets: (r) => str(r.id) && str(r.workoutId) && str(r.workoutExerciseId) && str(r.exerciseId) && num(r.order) && optNum(r.completedAt) && setOk(r),
  profile: (r) => r.id === 'me',
  settings: (r) => r.id === 'app',
  foods: (r) => str(r.id) && str(r.name) && macrosOk(r.per) && list(r.units) && (r.units as Row[]).every((u) => str(u?.name) && num(u.grams)),
  foodOverrides: (r) => str(r.foodId),
  meals: (r) => str(r.id) && str(r.name) && list(r.items) && (r.items as Row[]).every(amountOk),
  mealEntries: (r) => str(r.id) && isDay(r.date) && Object.hasOwn(SLOTS, String(r.slot)) && amountOk(r),
  nutritionGoals: (r) => isDay(r.id) && macrosOk(r),
  bodyMeasurements: (r) => isDay(r.id) && FIELD_KEYS.every((k) => optNum(r[k])),
  activities: (r) => str(r.id) && detailsOk(r) && repeatOk(r.repeat) && (r.until == null || isDay(r.until)),
  activityDays: (r) => str(r.id) && str(r.activityId) && isDay(r.date) && optBool(r.done) && optBool(r.cancelled) && (r.change == null || detailsOk(r.change as Row)),
}

/** Revisa la copia entera antes de tocar los datos. */
export function readBackup(text: string): Backup {
  let data: Backup
  try { data = JSON.parse(text.replace(/^\uFEFF/, '')) } catch { throw new BackupError('El archivo no es una copia válida: no se pudo leer.') }
  if (data?.app !== APP || typeof data.tables !== 'object' || !data.tables) throw new BackupError('Este archivo no es una copia de esta app.')
  if (!num(data.format) || data.format > FORMAT) throw new BackupError('La copia viene de una versión más nueva de la app. Actualiza la app primero.')
  for (const t of TABLES) {
    const rows = data.tables[t] ??= []
    if (!list(rows) || !rows.every((r) => r && typeof r === 'object' && CHECK[t](r))) {
      throw new BackupError(`La copia está dañada (${t}). No se cambió nada.`)
    }
  }
  const workouts = new Set(data.tables.workouts.map((w) => w.id))
  const exs = new Set(data.tables.workoutExercises.map((x) => x.id))
  if (!data.tables.workoutExercises.every((x) => workouts.has(x.workoutId))
    || !data.tables.sets.every((s) => workouts.has(s.workoutId) && exs.has(s.workoutExerciseId))) {
    throw new BackupError('La copia está incompleta: hay series sin su entreno. No se cambió nada.')
  }
  return data
}

export const replaceAll = (b: Backup) =>
  db.transaction('rw', db.tables, async () => {
    for (const t of TABLES) {
      await db.table(t).clear()
      await db.table(t).bulkAdd(b.tables[t])
    }
  })

/** Une la copia con lo que hay. Si algo está en ambos lados, gana el cambio más reciente. */
export const mergeAll = (b: Backup) =>
  db.transaction('rw', db.tables, async () => {
    const time = (r?: Row) => (num(r?.updatedAt) ? r.updatedAt : 0)
    for (const [t, key] of [['customExercises', 'id'], ['exerciseOverrides', 'exerciseId'], ['routines', 'id'], ['profile', 'id'],
      ['foods', 'id'], ['foodOverrides', 'foodId'], ['meals', 'id'], ['mealEntries', 'id'], ['nutritionGoals', 'id'], ['activities', 'id'], ['activityDays', 'id']] as const) {
      for (const r of b.tables[t]) {
        const mine = (await db.table(t).get(r[key] as string)) as Row | undefined
        if (!mine || time(r) > time(mine)) await db.table(t).put(r)
      }
    }
    // Las medidas de un mismo día se unen: el peso puede venir del celular y la cintura del PC.
    for (const r of b.tables.bodyMeasurements) {
      const mine = (await db.table('bodyMeasurements').get(r.id as string)) as Row | undefined
      await db.table('bodyMeasurements').put(time(r) > time(mine) ? { ...mine, ...r } : { ...r, ...mine })
    }
    // Un entreno se trata como una sola pieza, con sus ejercicios y series.
    for (const w of b.tables.workouts) {
      const id = w.id as string
      // Un entreno en curso en el otro dispositivo no se trae: aquí podría haber otro abierto.
      if (w.status === 'active') continue
      const mine = (await db.table('workouts').get(id)) as Row | undefined
      if (mine && time(w) <= time(mine)) continue
      await db.workoutExercises.where('workoutId').equals(id).delete()
      await db.sets.where('workoutId').equals(id).delete()
      await db.table('workouts').put(w)
      await db.table('workoutExercises').bulkPut(b.tables.workoutExercises.filter((x) => x.workoutId === id))
      await db.table('sets').bulkPut(b.tables.sets.filter((x) => x.workoutId === id))
    }
  })

const cell = (v: unknown) => {
  let s = typeof v === 'number' ? String(v).replace('.', ',') : String(v ?? '')
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}` // que Excel no lo tome como fórmula
  return /[;"\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
}
const toCsv = (rows: unknown[][]) => '\uFEFF' + rows.map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n'
const two = (n: number) => String(n).padStart(2, '0')
const stamp = (t?: number) => {
  if (t == null) return ['', '']
  const d = new Date(t)
  return [`${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`, `${two(d.getHours())}:${two(d.getMinutes())}`]
}
/** Una fila por serie. Separador ; y coma decimal, como lo espera Excel en español. */
export async function exportCsv(catalog: Map<string, Exercise>): Promise<string> {
  const [workouts, exs, sets] = await Promise.all([
    db.workouts.orderBy('startedAt').toArray(), db.workoutExercises.orderBy('workoutId').toArray(), db.sets.toArray(),
  ])
  const setsBy = Map.groupBy(sets, (s) => s.workoutExerciseId), exsBy = Map.groupBy(exs, (x) => x.workoutId)
  const rows: unknown[][] = [['fecha', 'hora_inicio', 'hora_fin', 'entreno', 'ejercicio', 'superserie', 'serie', 'tipo', 'peso_kg', 'repeticiones', 'segundos', 'notas']]
  for (const w of workouts.filter((x) => x.status === 'done')) {
    const mine = (exsBy.get(w.id) ?? []).sort((a, b) => a.order - b.order)
    const groups = [...new Set(mine.map((x) => x.superset).filter(Boolean))]
    for (const x of mine) {
      (setsBy.get(x.id) ?? []).sort((a, b) => a.order - b.order).forEach((s, i) => rows.push([
        ...stamp(w.startedAt), stamp(w.endedAt)[1], w.name, catalog.get(x.exerciseId)?.name ?? x.exerciseId,
        x.superset ? groups.indexOf(x.superset) + 1 : '', i + 1, SET_TYPES[s.type].name, s.kg ?? '', s.reps ?? '', s.sec ?? '', w.notes,
      ]))
    }
  }
  return toCsv(rows)
}
/** Una fila por alimento del diario. Lo que la fuente no publica queda vacío. */
export async function exportFoodCsv(): Promise<string> {
  const entries = await db.mealEntries.orderBy('date').toArray()
  const slots = Object.keys(SLOTS)
  entries.sort((a, b) => a.date.localeCompare(b.date) || slots.indexOf(a.slot) - slots.indexOf(b.slot) || a.createdAt - b.createdAt)
  const keys = Object.keys(NUTRIENTS) as (keyof typeof NUTRIENTS)[]
  return toCsv([
    ['fecha', 'comida', 'alimento', 'cantidad', 'medida', 'gramos_o_ml', ...keys.map((k) => NUTRIENTS[k].csv)],
    ...entries.map((e) => {
      const v = scale(e.per, e.grams)
      const round = (n?: number) => (n == null ? '' : Math.round(n * 100) / 100)
      return [e.date, SLOTS[e.slot], e.name, round(e.qty), e.unit, round(e.grams), ...keys.map((k) => round(v[k]))]
    }),
  ])
}
/** Una fila por día con medidas. */
export async function exportBodyCsv(): Promise<string> {
  const rows = await db.bodyMeasurements.orderBy('id').toArray()
  return toCsv([['fecha', ...FIELD_KEYS.map((k) => FIELDS[k].csv)], ...rows.map((r) => [r.id, ...FIELD_KEYS.map((k) => r[k] ?? '')])])
}
