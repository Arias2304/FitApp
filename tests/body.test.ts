import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { BackupError, exportBackup, exportBodyCsv, mergeAll, readBackup } from '../src/db/backup'
import { allMeasurements, saveMeasurements } from '../src/db/body'
import { db } from '../src/db/db'
import { saveGoal } from '../src/db/food'
import type { BodyMeasurement, NutritionGoal } from '../src/db/types'
import { fmtDelta, goalWeightGap, monthChange, series, trend7 } from '../src/lib/body'
import { isoDay } from '../src/lib/format'

beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())) })
const w = (id: string, weightKg?: number): BodyMeasurement => ({ id, weightKg, updatedAt: 1 })

describe('medidas', () => {
  it('un registro por día: cambia lo indicado y conserva el resto', async () => {
    await saveMeasurements('2026-12-01', { weightKg: 80, waist: 85 })
    await saveMeasurements('2026-12-01', { weightKg: 79.5 })
    expect(await allMeasurements()).toMatchObject([{ id: '2026-12-01', weightKg: 79.5, waist: 85 }])
    await saveMeasurements('2026-12-01', { waist: undefined })
    expect('waist' in (await allMeasurements())[0]).toBe(false)
    await saveMeasurements('2026-12-01', { weightKg: undefined })
    expect(await allMeasurements()).toEqual([])
  })
  it('cambio de 30 días', () => {
    const s = series([w('2026-12-10', 80), w('2026-10-01', 90), w('2026-11-05', 84), w('2026-11-20', 82), w('2026-11-25')], 'weightKg')
    expect(s.map((r) => r.value)).toEqual([90, 84, 82, 80])
    expect(monthChange(s)).toEqual({ delta: -4, from: '2026-11-05' })
    expect(monthChange(s.slice(2))).toEqual({ delta: -2, from: '2026-11-20' })
    expect(monthChange(s.slice(3))).toBeUndefined()
  })
  it('promedio de 7 días', () => {
    expect(trend7([{ day: '2026-12-01', value: 80 }, { day: '2026-12-07', value: 82 }, { day: '2026-12-08', value: 84 }])).toEqual([80, 81, 83])
  })
  it('texto del cambio', () => {
    expect([fmtDelta('weightKg', 1.2), fmtDelta('waist', -0.8), fmtDelta('waist', 0.01)]).toEqual(['+1,2 kg', '−0,8 cm', 'sin cambio'])
  })
})

describe('peso y meta de calorías', () => {
  const goal: NutritionGoal = { id: '2026-12-01', kcal: 2000, protein: 1, fat: 1, carbs: 1, activity: 'light', updatedAt: 1 }
  it('avisa desde 2 kg, también con metas sin peso guardado', () => {
    const rows = [w('2026-12-01', 80), w('2026-12-10', 78)]
    expect(goalWeightGap(goal, rows)).toBe(-2)
    expect(goalWeightGap({ ...goal, kg: 79 }, rows)).toBeUndefined()
    expect(goalWeightGap({ ...goal, activity: undefined }, rows)).toBeUndefined()
    expect(goalWeightGap(goal, [w('2026-11-01', 90)])).toBeUndefined()
    expect(goalWeightGap(undefined, rows)).toBeUndefined()
  })
  it('guardar la meta conserva las medidas del día', async () => {
    await saveMeasurements(isoDay(), { waist: 85 })
    await saveGoal({ kcal: 2000, protein: 1, fat: 1, carbs: 1, activity: 'light' }, 80)
    expect(await allMeasurements()).toMatchObject([{ weightKg: 80, waist: 85 }])
    expect((await db.nutritionGoals.toArray())[0].kg).toBe(80)
  })
})

describe('copias con medidas', () => {
  it('al combinar une las medidas del mismo día y gana la más reciente', async () => {
    await saveMeasurements('2026-12-01', { weightKg: 80, waist: 85 })
    const b = JSON.parse(JSON.stringify(await exportBackup()))
    b.tables.bodyMeasurements = [{ id: '2026-12-01', weightKg: 70, hips: 95, updatedAt: 1 }, { id: '2026-12-02', chest: 100, updatedAt: 1 }]
    await mergeAll(readBackup(JSON.stringify(b)))
    expect(await allMeasurements()).toMatchObject([{ weightKg: 80, waist: 85, hips: 95 }, { chest: 100 }])
    b.tables.bodyMeasurements[0].updatedAt = Date.now() + 1000
    await mergeAll(readBackup(JSON.stringify(b)))
    expect((await allMeasurements())[0]).toMatchObject({ weightKg: 70, waist: 85, hips: 95 })
  })
  it('rechaza una medida dañada', async () => {
    await saveMeasurements('2026-12-01', { waist: 85 })
    const b = JSON.parse(JSON.stringify(await exportBackup()))
    b.tables.bodyMeasurements[0].waist = 'x'
    expect(() => readBackup(JSON.stringify(b))).toThrow(BackupError)
  })
  it('CSV', async () => {
    await saveMeasurements('2026-12-01', { weightKg: 80.5, calfR: 38 })
    const [head, row] = (await exportBodyCsv()).trim().split('\r\n')
    expect(head).toMatch(/fecha;peso_kg;.*;pantorrilla_der_cm$/)
    expect(row).toMatch(/^2026-12-01;80,5;;.*;38$/)
  })
})
