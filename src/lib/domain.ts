// Cálculos puros del gym. No leen la base de datos.
import type { Muscle, SetRow, SetType, SetValues, Track } from '../db/types'

/** Epley: kg × (1 + reps / 30). Con una repetición, el 1RM es el peso levantado. */
export function epley(kg: number, reps: number): number {
  if (!(kg > 0) || !(reps >= 1)) return 0
  return reps === 1 ? kg : kg * (1 + reps / 30)
}
/** El calentamiento no cuenta para volumen, récords ni mapa muscular. */
export const counts = (s: { type: SetType }) => s.type !== 'warmup'
export const volume = (sets: (SetValues & { type: SetType })[]) =>
  sets.reduce((sum, s) => sum + (counts(s) ? (s.kg ?? 0) * (s.reps ?? 0) : 0), 0)

export type Metric = 'maxKg' | 'e1rm' | 'volume' | 'maxReps' | 'maxSec'
export const METRICS: Record<Metric, { name: string; unit: string }> = {
  maxKg: { name: 'Peso máximo', unit: 'kg' }, e1rm: { name: '1RM estimado', unit: 'kg' },
  volume: { name: 'Volumen', unit: 'kg' }, maxReps: { name: 'Repeticiones máximas', unit: 'reps' },
  maxSec: { name: 'Tiempo máximo', unit: '' },
}
export const metricsFor = (t: Track): Metric[] =>
  t === 'weight' ? ['maxKg', 'volume', 'e1rm'] : t === 'reps' ? ['maxReps'] : ['maxSec']

export function metricsOf(sets: SetRow[]): Record<Metric, number> {
  const valid = sets.filter(counts)
  const max = (f: (s: SetRow) => number) => valid.reduce((m, s) => Math.max(m, f(s)), 0)
  return {
    maxKg: max((s) => (s.reps ? s.kg ?? 0 : 0)),
    e1rm: max((s) => epley(s.kg ?? 0, s.reps ?? 0)),
    volume: volume(valid),
    maxReps: max((s) => s.reps ?? 0),
    maxSec: max((s) => s.sec ?? 0),
  }
}

export interface Session { workoutId: string; at: number; sets: SetRow[]; metrics: Record<Metric, number> }
/** Agrupa las series de un ejercicio por entreno, de la más antigua a la más reciente. */
export function sessions(sets: SetRow[]): Session[] {
  const groups = new Map<string, SetRow[]>()
  for (const s of sets) {
    const g = groups.get(s.workoutId)
    if (g) g.push(s)
    else groups.set(s.workoutId, [s])
  }
  return [...groups].map(([workoutId, rows]) => ({
    workoutId, sets: rows, metrics: metricsOf(rows), at: Math.min(...rows.map((r) => r.completedAt ?? Infinity)),
  })).sort((a, b) => a.at - b.at)
}

export interface PersonalRecord { metric: Metric; value: number; at: number; workoutId: string }
export function personalRecords(list: Session[], track: Track): PersonalRecord[] {
  return metricsFor(track).flatMap((metric) => {
    let best: PersonalRecord | undefined
    for (const s of list) {
      const value = s.metrics[metric]
      if (value > (best?.value ?? 0)) best = { metric, value, at: s.at, workoutId: s.workoutId }
    }
    return best ? [best] : []
  })
}
/** Récords que batió un entreno frente a los anteriores. La primera vez no cuenta como récord. */
export function newRecords(list: Session[], workoutId: string, track: Track): PersonalRecord[] {
  const i = list.findIndex((s) => s.workoutId === workoutId)
  if (i < 1) return []
  const before = list.slice(0, i)
  return metricsFor(track).flatMap((metric) => {
    const value = list[i].metrics[metric]
    const old = Math.max(...before.map((s) => s.metrics[metric]))
    return value > old && old > 0 ? [{ metric, value, at: list[i].at, workoutId }] : []
  })
}

export type MuscleLoad = Partial<Record<Muscle, number>>
/** Series por músculo: 1 por cada principal y 0,5 por cada secundario. */
export function muscleLoad(
  sets: { exerciseId: string; type: SetType }[],
  find: (id: string) => { primaryMuscles: Muscle[]; secondaryMuscles: Muscle[] } | undefined,
): MuscleLoad {
  const load: MuscleLoad = {}
  for (const s of sets) {
    const e = counts(s) ? find(s.exerciseId) : undefined
    if (!e) continue
    const primary = new Set(e.primaryMuscles)
    primary.forEach((m) => { load[m] = (load[m] ?? 0) + 1 })
    new Set(e.secondaryMuscles).forEach((m) => { if (!primary.has(m)) load[m] = (load[m] ?? 0) + 0.5 })
  }
  return load
}

/** Quita superseries que quedaron con un solo ejercicio o separadas al reordenar. */
export function fixSupersets<T extends { superset?: string }>(items: T[]): T[] {
  const used = new Set<string>()
  const out: T[] = []
  for (let i = 0; i < items.length;) {
    const g = items[i].superset
    let j = i + 1
    while (g && j < items.length && items[j].superset === g) j++
    const keep = !!g && j - i > 1 && !used.has(g)
    if (keep) used.add(g)
    for (; i < j; i++) out.push(keep || !items[i].superset ? items[i] : { ...items[i], superset: undefined })
  }
  return out
}
/** Une el ejercicio i con el siguiente; si ya están unidos, los separa. */
export function toggleSuperset<T extends { superset?: string }>(items: T[], i: number, id: string): T[] {
  const a = items[i], b = items[i + 1]
  if (!a || !b) return items
  if (a.superset && a.superset === b.superset) {
    const old = a.superset
    return fixSupersets(items.map((x, k) => (k > i && x.superset === old ? { ...x, superset: id } : x)))
  }
  const g = a.superset ?? id
  const other = b.superset
  return fixSupersets(items.map((x, k) =>
    k === i || k === i + 1 || (other && x.superset === other) ? { ...x, superset: g } : x))
}
export function move<T>(list: T[], i: number, delta: number): T[] {
  const j = i + delta
  if (j < 0 || j >= list.length) return list
  const out = [...list]
  out[i] = list[j]
  out[j] = list[i]
  return out
}
