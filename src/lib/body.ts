import type { BodyField, BodyMeasurement, NutritionGoal } from '../db/types'
import { addDays, dayDate, fmtNum1 } from './format'

interface Field { name: string; unit: 'kg' | '%' | 'cm'; group: string; min: number; max: number; csv: string }
const cm = (name: string, group: string, csv: string, min: number, max: number): Field => ({ name, unit: 'cm', group, min, max, csv: `${csv}_cm` })
const TORSO = 'Torso', LIMBS = 'Brazos y piernas'
export const GROUPS = [TORSO, LIMBS]
export const FIELDS: Record<BodyField, Field> = {
  weightKg: { name: 'Peso', unit: 'kg', group: '', min: 25, max: 400, csv: 'peso_kg' },
  fatPct: { name: 'Grasa corporal', unit: '%', group: '', min: 2, max: 75, csv: 'grasa_corporal_pct' },
  neck: cm('Cuello', TORSO, 'cuello', 15, 80),
  shoulders: cm('Hombros', TORSO, 'hombros', 50, 250),
  chest: cm('Pecho', TORSO, 'pecho', 40, 250),
  waist: cm('Cintura', TORSO, 'cintura', 35, 250),
  abdomen: cm('Abdomen', TORSO, 'abdomen', 35, 250),
  hips: cm('Cadera', TORSO, 'cadera', 40, 250),
  bicepsL: cm('Bíceps izquierdo', LIMBS, 'biceps_izq', 10, 90),
  bicepsR: cm('Bíceps derecho', LIMBS, 'biceps_der', 10, 90),
  forearmL: cm('Antebrazo izquierdo', LIMBS, 'antebrazo_izq', 10, 70),
  forearmR: cm('Antebrazo derecho', LIMBS, 'antebrazo_der', 10, 70),
  thighL: cm('Muslo izquierdo', LIMBS, 'muslo_izq', 20, 130),
  thighR: cm('Muslo derecho', LIMBS, 'muslo_der', 20, 130),
  calfL: cm('Pantorrilla izquierda', LIMBS, 'pantorrilla_izq', 15, 90),
  calfR: cm('Pantorrilla derecha', LIMBS, 'pantorrilla_der', 15, 90),
}
export const FIELD_KEYS = Object.keys(FIELDS) as BodyField[]

export interface Reading { day: string; value: number }
/** Valores de una medida, del más antiguo al más reciente */
export const series = (rows: BodyMeasurement[], field: BodyField): Reading[] =>
  rows.filter((r) => r[field] != null).map((r) => ({ day: r.id, value: r[field]! })).sort((a, b) => a.day.localeCompare(b.day))

/**
 * Cambio del último valor frente al de hace 30 días. Si ninguno es tan antiguo, frente al primero que haya.
 * `from` es el día con el que se comparó.
 */
export function monthChange(s: Reading[]): { delta: number; from: string } | undefined {
  const last = s.at(-1)
  if (!last || s.length < 2) return undefined
  const limit = addDays(last.day, -30)
  const base = s.findLast((r) => r.day <= limit) ?? s[0]
  return { delta: Math.round((last.value - base.value) * 100) / 100, from: base.day }
}
/** Promedio de lo anotado en los 7 días que terminan en cada registro */
export const trend7 = (s: Reading[]): number[] =>
  s.map((r) => {
    const from = addDays(r.day, -6)
    const near = s.filter((x) => x.day >= from && x.day <= r.day)
    return near.reduce((n, x) => n + x.value, 0) / near.length
  })

export const fmtField = (field: BodyField, n: number) => `${fmtNum1(n)} ${FIELDS[field].unit}`
export const fmtDelta = (field: BodyField, n: number) => {
  const text = fmtField(field, Math.abs(n))
  return /^0 /.test(text) ? 'sin cambio' : `${n > 0 ? '+' : '−'}${text}`
}
export const toPoints = (s: Reading[]) => s.map((r) => ({ at: dayDate(r.day).getTime(), value: r.value }))

/** Cuánto cambió el peso desde que se calculó la meta; solo si son 2 kg o más. Una meta escrita a mano no depende del peso. */
export function goalWeightGap(goal: NutritionGoal | undefined, rows: BodyMeasurement[]): number | undefined {
  if (!goal?.activity) return undefined
  const weights = series(rows, 'weightKg'), last = weights.at(-1)
  const then = goal.kg ?? weights.findLast((r) => r.day <= goal.id)?.value
  if (!last || then == null || last.day < goal.id) return undefined
  const gap = Math.round((last.value - then) * 100) / 100
  return Math.abs(gap) >= 2 ? gap : undefined
}
