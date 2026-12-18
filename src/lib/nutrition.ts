import type { ActivityLevel, Aim, MealEntry, Nutrients, NutritionGoal, Profile, Slot } from '../db/types'
import { dayDate } from './format'

export const SLOTS: Record<Slot, string> = { breakfast: 'Desayuno', lunch: 'Almuerzo', dinner: 'Cena', snack: 'Snacks' }
export const NUTRIENTS: Record<keyof Nutrients, { name: string; unit: string; csv: string }> = {
  kcal: { name: 'Calorías', unit: 'kcal', csv: 'kcal' },
  protein: { name: 'Proteína', unit: 'g', csv: 'proteina_g' },
  carbs: { name: 'Carbohidratos', unit: 'g', csv: 'carbohidratos_g' },
  fat: { name: 'Grasa', unit: 'g', csv: 'grasa_g' },
  fiber: { name: 'Fibra', unit: 'g', csv: 'fibra_g' },
  sugar: { name: 'Azúcares', unit: 'g', csv: 'azucares_g' },
  satFat: { name: 'Grasa saturada', unit: 'g', csv: 'grasa_saturada_g' },
  sodium: { name: 'Sodio', unit: 'mg', csv: 'sodio_mg' },
}
export const KEYS = Object.keys(NUTRIENTS) as (keyof Nutrients)[]
export const MACROS = ['protein', 'carbs', 'fat'] as const

/** Valores de una cantidad. Un dato ausente sigue ausente. */
export function scale(per: Nutrients, grams: number): Nutrients {
  const out = {} as Nutrients
  for (const k of KEYS) if (per[k] != null) out[k] = (per[k] * grams) / 100
  return out
}
/** Suma lo conocido; `missing` dice en qué nutrientes faltaba el dato de algún alimento. */
export function total(items: { per: Nutrients; grams: number }[]) {
  const sum = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, satFat: 0, sodium: 0 }
  const missing = new Set<keyof Nutrients>()
  for (const i of items) for (const k of KEYS) {
    if (i.per[k] == null) missing.add(k)
    else sum[k] += (i.per[k] * i.grams) / 100
  }
  return { sum, missing }
}

export const ACTIVITY: Record<ActivityLevel, { name: string; hint: string; factor: number }> = {
  sedentary: { name: 'Sedentaria', hint: 'Casi sin ejercicio', factor: 1.2 },
  light: { name: 'Ligera', hint: 'Ejercicio 1 a 3 días por semana', factor: 1.375 },
  moderate: { name: 'Moderada', hint: 'Ejercicio 3 a 5 días por semana', factor: 1.55 },
  high: { name: 'Alta', hint: 'Ejercicio 6 a 7 días por semana', factor: 1.725 },
  extreme: { name: 'Muy alta', hint: 'Ejercicio intenso diario y trabajo físico', factor: 1.9 },
}
export const AIMS: Record<Aim, string> = { lose: 'Bajar', keep: 'Mantener', gain: 'Subir' }

export function ageOn(birthDate: string, on: string): number {
  const b = dayDate(birthDate), d = dayDate(on)
  const before = d.getMonth() < b.getMonth() || (d.getMonth() === b.getMonth() && d.getDate() < b.getDate())
  return d.getFullYear() - b.getFullYear() - (before ? 1 : 0)
}
/** Mifflin-St Jeor: gasto en reposo, kcal por día */
export const mifflin = (sex: NonNullable<Profile['sex']>, kg: number, cm: number, age: number) =>
  10 * kg + 6.25 * cm - 5 * age + (sex === 'male' ? 5 : -161)

export function suggestGoal(o: { sex: 'male' | 'female'; kg: number; cm: number; age: number; activity: ActivityLevel; aim: Aim; adjust: number }) {
  const rest = mifflin(o.sex, o.kg, o.cm, o.age)
  const spend = rest * ACTIVITY[o.activity].factor
  const kcal = Math.round((spend + (o.aim === 'lose' ? -o.adjust : o.aim === 'gain' ? o.adjust : 0)) / 10) * 10
  const protein = Math.round(1.8 * o.kg), fat = Math.round((kcal * 0.25) / 9)
  return { rest: Math.round(rest), spend: Math.round(spend), kcal, protein, fat, carbs: Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4)) }
}
export const macroKcal = (g: { protein: number; fat: number; carbs: number }) => g.protein * 4 + g.carbs * 4 + g.fat * 9

/** Meta vigente ese día: la última que empezó ese día o antes */
export const goalOn = (goals: NutritionGoal[], day: string) =>
  goals.filter((g) => g.id <= day).sort((a, b) => b.id.localeCompare(a.id))[0] as NutritionGoal | undefined

/** Promedios solo de los días con registros, para que un día sin anotar no cuente como ayuno. */
export function dailyAverage(entries: MealEntry[]) {
  const days = new Set(entries.map((e) => e.date)).size
  const { sum, missing } = total(entries)
  for (const k of KEYS) sum[k] = days ? sum[k] / days : 0
  return { days, sum, missing }
}
