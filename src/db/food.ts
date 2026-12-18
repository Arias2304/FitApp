import type { Food } from '../data/foods'
import { addDays, isoDay } from '../lib/format'
import { db, newId } from './db'
import type { Amount, FoodOverride, MealEntry, NutritionGoal, Profile, Slot } from './types'

export const amountOf = (f: Food, qty: number, unit: string): Amount => ({
  foodId: f.id, name: f.name, per: f.per, base: f.base, qty, unit,
  grams: qty * (unit === f.base ? 1 : f.units.find((u) => u.name === unit)?.grams ?? 1),
})
/** Los alimentos de una comida guardada usan los valores actuales si el alimento sigue existiendo. */
export function refresh(item: Amount, foods: Map<string, Food>): Amount {
  const f = foods.get(item.foodId)
  if (!f) return item
  const known = item.unit === f.base || f.units.some((u) => u.name === item.unit)
  return known ? amountOf(f, item.qty, item.unit) : { ...item, name: f.name, per: f.per }
}
export const addEntries = (date: string, slot: Slot, items: Amount[]) => {
  const now = Date.now()
  return db.mealEntries.bulkAdd(items.map(({ foodId, name, per, base, qty, unit, grams }, i): MealEntry => ({
    foodId, name, per, base, qty, unit, grams, id: newId(), date, slot, createdAt: now + i, updatedAt: now + i,
  })))
}
export const updateEntry = (id: string, patch: Partial<MealEntry>) => db.mealEntries.update(id, { ...patch, updatedAt: Date.now() })
export const dayEntries = async (date: string) =>
  (await db.mealEntries.where('date').equals(date).toArray()).sort((a, b) => a.createdAt - b.createdAt)

export const saveFoodOverride = (foodId: string, patch: Partial<FoodOverride>) =>
  db.transaction('rw', db.foodOverrides, async () => {
    await db.foodOverrides.put({ ...(await db.foodOverrides.get(foodId)), ...patch, foodId, updatedAt: Date.now() })
  })
/** Últimos alimentos usados, del más reciente al más antiguo */
export async function recentFoodIds(limit = 30): Promise<string[]> {
  const last = await db.mealEntries.orderBy('updatedAt').reverse().limit(300).toArray()
  return [...new Set(last.map((e) => e.foodId))].slice(0, limit)
}
export const lastAmount = async (foodId: string) =>
  (await db.mealEntries.where('foodId').equals(foodId).sortBy('updatedAt')).at(-1)

/** Días anteriores con algo anotado, para copiar */
export async function daysWithEntries(before: string, limit = 14): Promise<string[]> {
  const days = (await db.mealEntries.where('date').between(addDays(before, -90), before, true, false).uniqueKeys()) as string[]
  return days.sort().reverse().slice(0, limit)
}
export const lastWeight = async () => (await db.bodyMeasurements.toArray()).filter((b) => b.weightKg != null).sort((a, b) => a.id.localeCompare(b.id)).at(-1)

export const saveGoal = (goal: Omit<NutritionGoal, 'id' | 'updatedAt'>, kg?: number, profile?: Omit<Profile, 'id' | 'updatedAt'>) =>
  db.transaction('rw', db.nutritionGoals, db.bodyMeasurements, db.profile, async () => {
    const today = isoDay(), updatedAt = Date.now()
    await db.nutritionGoals.put({ ...goal, kg, id: today, updatedAt })
    if (kg != null && (await lastWeight())?.weightKg !== kg) {
      await db.bodyMeasurements.put({ ...(await db.bodyMeasurements.get(today)), id: today, weightKg: kg, updatedAt })
    }
    if (profile) await db.profile.put({ ...profile, id: 'me', updatedAt })
  })
