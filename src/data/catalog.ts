import type { CustomExercise, ExerciseOverride, Muscle, Track } from '../db/types'
import raw from './exercises.json'
import { EQUIPMENT, MUSCLES } from './labels'

interface RawExercise {
  id: string; name: string; level: string; mechanic: string | null; equipment: string | null
  primaryMuscles: Muscle[]; secondaryMuscles: Muscle[]; instructions: string[]; category: string; images: string[]
}
export interface Exercise {
  id: string
  /** Nombre que se muestra: el español si existe */
  name: string
  originalName: string
  level?: string; equipment: string; category: string
  primaryMuscles: Muscle[]; secondaryMuscles: Muscle[]
  instructions: string[]; images: string[]
  track: Track; custom: boolean; archived: boolean
  override?: ExerciseOverride
  search: string
}

export const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export const defaultTrack = (category: string, equipment: string): Track =>
  category === 'stretching' || category === 'cardio' ? 'time' : equipment === 'body only' ? 'reps' : 'weight'

const withSearch = (e: Omit<Exercise, 'search'>): Exercise => ({
  ...e,
  search: plain([
    e.name, e.originalName, EQUIPMENT[e.equipment] ?? '', ...e.primaryMuscles.map((m) => MUSCLES[m]),
  ].join(' ').replaceAll('-', ' ')),
})

const base: Exercise[] = (raw as unknown as RawExercise[]).map((e) => withSearch({
  id: e.id, name: e.name, originalName: e.name, level: e.level, equipment: e.equipment ?? 'other', category: e.category,
  primaryMuscles: e.primaryMuscles, secondaryMuscles: e.secondaryMuscles, instructions: e.instructions,
  images: e.images.map((i) => `${import.meta.env.BASE_URL}exercises/${i}`),
  track: defaultTrack(e.category, e.equipment ?? 'other'), custom: false, archived: false,
}))

export function buildCatalog(customs: CustomExercise[], overrides: ExerciseOverride[]): Map<string, Exercise> {
  const map = new Map(base.map((e) => [e.id, e]))
  for (const c of customs) {
    map.set(c.id, withSearch({ ...c, originalName: c.name, images: [], custom: true }))
  }
  for (const o of overrides) {
    const e = map.get(o.exerciseId)
    if (e) map.set(e.id, withSearch({ ...e, name: o.nameEs?.trim() || e.name, track: o.track ?? e.track, override: o }))
  }
  return new Map([...map].sort((a, b) => a[1].name.localeCompare(b[1].name, 'es')))
}

export interface Filter { text: string; muscle: Muscle | ''; equipment: string; onlyCustom?: boolean }
/** Primero los que trabajan el músculo como principal; después, como secundario. */
export function filterExercises(all: Iterable<Exercise>, f: Filter): Exercise[] {
  const words = plain(f.text.replaceAll('-', ' ')).split(/\s+/).filter(Boolean)
  const found = [...all].filter((e) => !e.archived
    && (!f.equipment || e.equipment === f.equipment)
    && (!f.onlyCustom || e.custom)
    && (!f.muscle || e.primaryMuscles.includes(f.muscle) || e.secondaryMuscles.includes(f.muscle))
    && words.every((w) => e.search.includes(w)))
  const m = f.muscle
  return m ? found.sort((a, b) => Number(b.primaryMuscles.includes(m)) - Number(a.primaryMuscles.includes(m))) : found
}
