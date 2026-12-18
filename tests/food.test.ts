import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import { buildFoods, type Food, loadFoods, searchFoods } from '../src/data/foods'
import { ES_NAMES } from '../src/data/foods.es'
import { BackupError, exportBackup, exportFoodCsv, mergeAll, readBackup, replaceAll } from '../src/db/backup'
import { AppDB, db } from '../src/db/db'
import { addEntries, amountOf, dayEntries, daysWithEntries, recentFoodIds, refresh, saveFoodOverride, saveGoal } from '../src/db/food'
import type { CustomFood, NutritionGoal } from '../src/db/types'
import { addDays, isoDay, parseNum } from '../src/lib/format'
import { ageOn, dailyAverage, goalOn, mifflin, scale, suggestGoal, total } from '../src/lib/nutrition'

const usda = await loadFoods()
const foods = buildFoods(usda, [], [])
const rice = foods.get('usda:168878')!, breast = foods.get('usda:171477')!
const own: CustomFood = { id: 'c1', name: 'Pan de la casa', brand: 'Aa', base: 'g', per: { kcal: 250, protein: 8, fat: 3, carbs: 48 }, units: [{ name: 'tajada', grams: 30 }], archived: false, updatedAt: 1 }
beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())) })

describe('alimentos', () => {
  it('cada traducción apunta a un alimento que existe y no se repite', () => {
    const names = [...ES_NAMES.values()]
    expect([...ES_NAMES.keys()].filter((id) => !foods.has(`usda:${id}`))).toEqual([])
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([])
  })
  it('todos tienen calorías y macros; lo que falta queda sin dato', () => {
    expect(usda.length).toBe(8167)
    for (const f of usda) for (const k of ['kcal', 'protein', 'fat', 'carbs'] as const) expect(f.per[k]).toBeGreaterThanOrEqual(0)
    expect(usda.some((f) => f.per.fiber === undefined)).toBe(true)
    expect(usda.some((f) => Object.values(f.per).includes(null as never))).toBe(false)
    for (const f of usda) for (const u of f.units) expect(u.grams).toBeGreaterThan(0)
  })
  it('conserva las cifras del USDA', () => {
    expect(rice.per).toMatchObject({ kcal: 130, protein: 2.69, fat: 0.28, carbs: 28.2 })
    expect(rice.units).toContainEqual({ name: 'taza', grams: 158 })
  })
  it.each([
    ['arroz blanco cocido', 'usda:168878'], ['pechuga pollo', 'usda:2646170'], ['huevo', 'usda:748967'], ['platano maduro', 'usda:169130'],
    ['Fríjoles rojos', 'usda:175194'], ['banano', 'usda:1105314'], ['avena', 'usda:2346396'], ['atún', 'usda:173709'], ['leche entera', 'usda:746782'],
  ])('encuentra «%s» arriba', (q, id) => {
    expect(searchFoods(foods.values(), q).slice(0, 5).map((f) => f.id)).toContain(id)
  })
  it('busca en español lo que solo está en inglés', () => {
    const r = searchFoods(foods.values(), 'conejo')
    expect(r.length).toBeGreaterThan(0)
    expect(r.every((f) => /rabbit/i.test(f.originalName))).toBe(true)
    expect(searchFoods(foods.values(), 'jamon', 500).some((f) => !f.es && /hamburger/i.test(f.originalName) && !/\bham\b/i.test(f.originalName))).toBe(false)
  })
  it('propios, favoritos y nombre cambiado', () => {
    const map = buildFoods(usda, [own, { ...own, id: 'c2', name: 'Pan viejo', archived: true }], [{ foodId: breast.id, nameEs: 'Pollo del almuerzo', favorite: true, updatedAt: 1 }])
    expect(searchFoods(map.values(), 'pan casa')[0].id).toBe('c1')
    expect(searchFoods(map.values(), 'pan viejo').some((f) => f.id === 'c2')).toBe(false)
    expect(searchFoods(map.values(), 'pollo')[0].id).toBe(breast.id)
    expect(searchFoods(map.values(), 'pollo almuerzo')[0].name).toBe('Pollo del almuerzo')
    expect(searchFoods(map.values(), 'pechuga').some((f) => f.id === breast.id)).toBe(true)
  })
})

describe('cálculos de alimentación', () => {
  it('Mifflin-St Jeor', () => {
    expect(mifflin('male', 80, 180, 30)).toBe(1780)
    expect(mifflin('female', 60, 165, 30)).toBe(1320.25)
    const g = suggestGoal({ sex: 'male', kg: 80, cm: 180, age: 30, activity: 'moderate', aim: 'lose', adjust: 300 })
    expect(g).toEqual({ rest: 1780, spend: 2759, kcal: 2460, protein: 144, fat: 68, carbs: 318 })
  })
  it('edad según el cumpleaños', () => {
    expect(ageOn('1996-12-18', '2026-12-18')).toBe(30)
    expect(ageOn('1996-12-19', '2026-12-18')).toBe(29)
  })
  it('escala y suma sin convertir los faltantes en cero', () => {
    expect(scale({ kcal: 200, protein: 10, fat: 0, carbs: 5 }, 50)).toEqual({ kcal: 100, protein: 5, fat: 0, carbs: 2.5 })
    const t = total([{ per: { kcal: 100, protein: 1, fat: 1, carbs: 1, fiber: 4 }, grams: 50 }, { per: { kcal: 100, protein: 1, fat: 1, carbs: 1 }, grams: 100 }])
    expect(t.sum.kcal).toBe(150)
    expect(t.sum.fiber).toBe(2)
    expect(t.missing.has('fiber')).toBe(true)
    expect(t.missing.has('kcal')).toBe(false)
  })
  it('cada día usa la meta que regía', () => {
    const g = (id: string, kcal: number): NutritionGoal => ({ id, kcal, protein: 1, fat: 1, carbs: 1, updatedAt: 1 })
    const goals = [g('2026-12-10', 2200), g('2026-12-01', 2000)]
    expect(goalOn(goals, '2026-11-30')).toBeUndefined()
    expect(goalOn(goals, '2026-12-09')!.kcal).toBe(2000)
    expect(goalOn(goals, '2026-12-10')!.kcal).toBe(2200)
  })
  it('números y días', () => {
    expect(['1,5', '2.5', ',5', '', 'a', '1,2,3', '-3'].map(parseNum)).toEqual([1.5, 2.5, 0.5, undefined, undefined, undefined, undefined])
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29')
  })
})

describe('diario', () => {
  it('anota porciones, guarda los valores del momento y promedia solo días con registros', async () => {
    const a = amountOf(rice, 1.5, 'taza')
    expect(a.grams).toBe(237)
    await addEntries('2026-12-17', 'lunch', [a, amountOf(breast, 150, 'g')])
    await new Promise((r) => setTimeout(r, 3)) // otra hora, para que haya un orden
    await addEntries('2026-12-18', 'lunch', [amountOf(rice, 100, 'g')])
    const day = await dayEntries('2026-12-17')
    expect(day.map((e) => e.name)).toEqual([rice.name, breast.name])
    expect(total(day).sum.kcal).toBeCloseTo(1.3 * 237 + 165 * 1.5)
    const avg = dailyAverage(await db.mealEntries.toArray())
    expect(avg.days).toBe(2)
    expect(avg.sum.kcal).toBeCloseTo((1.3 * 237 + 247.5 + 130) / 2)
    expect(await daysWithEntries('2026-12-18')).toEqual(['2026-12-17'])
    expect(await recentFoodIds()).toEqual([rice.id, breast.id])
  })
  it('una comida guardada toma los valores actuales del alimento', () => {
    const before = amountOf(buildFoods([], [own], []).get('c1')!, 2, 'tajada')
    const after = refresh(before, buildFoods([], [{ ...own, per: { ...own.per, kcal: 300 }, units: [{ name: 'tajada', grams: 40 }] }], []))
    expect(after.per.kcal).toBe(300)
    expect(after.grams).toBe(80)
    expect(refresh(before, new Map<string, Food>())).toEqual(before)
    expect(refresh(before, buildFoods([], [{ ...own, units: [] }], [])).grams).toBe(60)
  })
  it('guardar la meta anota el peso sin duplicarlo', async () => {
    await saveGoal({ kcal: 2000, protein: 1, fat: 1, carbs: 1 }, 80, { sex: 'male', birthDate: '1996-01-01', heightCm: 180 })
    await saveGoal({ kcal: 2100, protein: 1, fat: 1, carbs: 1 }, 80)
    expect(await db.nutritionGoals.toArray()).toMatchObject([{ id: isoDay(), kcal: 2100 }])
    expect(await db.bodyMeasurements.toArray()).toMatchObject([{ id: isoDay(), weightKg: 80 }])
    expect((await db.profile.get('me'))!.heightCm).toBe(180)
  })
})

describe('copias con alimentación', () => {
  const fill = async () => {
    await db.foods.add(own)
    await addEntries('2026-12-18', 'dinner', [amountOf(rice, 1, 'taza')])
    await db.meals.add({ id: 'm', name: 'Cena', items: [amountOf(rice, 1, 'taza')], updatedAt: 5 })
    await saveGoal({ kcal: 2000, protein: 1, fat: 1, carbs: 1 }, 80)
    await saveFoodOverride(rice.id, { favorite: true })
  }
  it('exporta y restaura todo', async () => {
    await fill()
    const b = readBackup(JSON.stringify(await exportBackup()))
    await Promise.all(db.tables.map((t) => t.clear()))
    await replaceAll(b)
    expect((await exportBackup()).tables).toEqual(b.tables)
    for (const t of ['foods', 'foodOverrides', 'meals', 'mealEntries', 'nutritionGoals', 'bodyMeasurements'] as const) expect(b.tables[t]).toHaveLength(1)
  })
  it('acepta copias de la versión anterior y al combinar no borra la alimentación', async () => {
    await fill()
    const old = JSON.parse(JSON.stringify(await exportBackup()))
    old.format = 1
    for (const t of ['foods', 'foodOverrides', 'meals', 'mealEntries', 'nutritionGoals', 'bodyMeasurements']) delete old.tables[t]
    await mergeAll(readBackup(JSON.stringify(old)))
    expect(await db.mealEntries.count()).toBe(1)
  })
  it('al combinar gana lo más reciente', async () => {
    await fill()
    const b = JSON.parse(JSON.stringify(await exportBackup()))
    b.tables.meals[0] = { ...b.tables.meals[0], name: 'Nueva', updatedAt: 9 }
    b.tables.foods[0] = { ...b.tables.foods[0], name: 'Vieja', updatedAt: 0 }
    await mergeAll(readBackup(JSON.stringify(b)))
    expect((await db.meals.get('m'))!.name).toBe('Nueva')
    expect((await db.foods.get('c1'))!.name).toBe(own.name)
  })
  it('rechaza una copia dañada', async () => {
    await fill()
    const b = JSON.parse(JSON.stringify(await exportBackup()))
    b.tables.mealEntries[0].per.kcal = 'x'
    expect(() => readBackup(JSON.stringify(b))).toThrow(BackupError)
  })
  it('CSV: coma decimal y vacío cuando no hay dato', async () => {
    await addEntries('2026-12-18', 'lunch', [{ ...amountOf(buildFoods([], [own], []).get('c1')!, 1.5, 'tajada') }])
    const [head, row] = (await exportFoodCsv()).trim().split('\r\n')
    expect(head).toContain('fecha;comida;alimento;cantidad;medida;gramos_o_ml;kcal')
    expect(row).toBe('2026-12-18;Almuerzo;Pan de la casa;1,5;tajada;45;112,5;3,6;21,6;1,35;;;;')
  })
})

it('actualizar desde la versión 1 conserva los entrenos', async () => {
  const old = new Dexie('migracion')
  old.version(1).stores({
    customExercises: 'id', exerciseOverrides: 'exerciseId', routines: 'id, order', workouts: 'id, status, startedAt', workoutExercises: 'id, workoutId, exerciseId',
    sets: 'id, workoutId, workoutExerciseId, [exerciseId+completedAt], completedAt', profile: 'id', settings: 'id',
  })
  await old.table('routines').add({ id: 'r', name: 'Pecho', order: 0 })
  await old.table('sets').add({ id: 's', workoutId: 'w', kg: 60, reps: 8 })
  old.close()
  const now = new AppDB('migracion')
  expect((await now.routines.get('r'))!.name).toBe('Pecho')
  expect((await now.sets.get('s'))!.kg).toBe(60)
  expect(await now.mealEntries.count()).toBe(0)
  now.close()
})
