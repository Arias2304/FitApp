import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import { type ActivityInput, agendaBetween, cancelDay, changeDay, changeFrom, createActivity, deleteFrom, setDone } from '../src/db/agenda'
import { BackupError, exportBackup, mergeAll, readBackup, replaceAll } from '../src/db/backup'
import { AppDB, db } from '../src/db/db'
import { occursOn, planReminders, REMINDER_BASE, REMINDER_MAX, reminderAt, repeatText, weekday } from '../src/lib/agenda'

beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())) })
const input = (over: Partial<ActivityInput> = {}): ActivityInput => ({ title: 'Cita', category: 'health', date: '2026-12-21', start: '09:00', notes: '', ...over })
const days = async (from: string, to: string) => (await agendaBetween(from, to)).map((o) => `${o.date} ${o.title}`)
const on = async (day: string) => (await agendaBetween(day, day))[0]
const daily = (over: Partial<ActivityInput> = {}) => input({ title: 'Agua', repeat: { type: 'daily' }, date: '2026-12-01', ...over })

describe('repeticiones', () => {
  it('lunes es 0', () => { expect([weekday('2026-12-21'), weekday('2026-12-27')]).toEqual([0, 6]) })
  it('semanal, con fecha final', () => {
    const a = { date: '2026-12-21', repeat: { type: 'weekly' as const, days: [0, 3] }, until: '2026-12-31' }
    expect(['2026-12-14', '2026-12-21', '2026-12-22', '2026-12-24', '2026-12-28', '2026-12-31', '2027-01-04'].filter((d) => occursOn(a, d)))
      .toEqual(['2026-12-21', '2026-12-24', '2026-12-28', '2026-12-31'])
  })
  it('el 31 cae en el último día de los meses cortos', () => {
    const a = { date: '2026-12-31', repeat: { type: 'monthly' as const, day: 31 } }
    expect(['2027-01-31', '2027-02-28', '2027-03-28', '2027-03-31', '2027-04-30', '2028-02-28', '2028-02-29'].filter((d) => occursOn(a, d)))
      .toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30', '2028-02-29'])
  })
  it('anual del 29 de febrero', () => {
    const a = { date: '2028-02-29', repeat: { type: 'yearly' as const, day: 29 } }
    expect(['2028-03-29', '2029-02-28', '2032-02-28', '2032-02-29'].filter((d) => occursOn(a, d))).toEqual(['2029-02-28', '2032-02-29'])
  })
  it('empieza en el primer día que corresponde', async () => {
    await createActivity(input({ date: '2026-12-22', repeat: { type: 'weekly', days: [4] } }))
    expect((await db.activities.toArray())[0].date).toBe('2026-12-25')
  })
  it('ordena: todo el día primero y luego por hora', async () => {
    await createActivity(input({ title: 'Tarde', start: '15:00' }))
    await createActivity(input({ title: 'Cumpleaños', start: undefined }))
    await createActivity(input({ title: 'Mañana', start: '08:30' }))
    expect((await agendaBetween('2026-12-21', '2026-12-21')).map((o) => o.title)).toEqual(['Cumpleaños', 'Mañana', 'Tarde'])
  })
  it('texto', () => { expect(repeatText({ repeat: { type: 'weekly', days: [3, 0] } })).toBe('Cada semana: lun, jue') })
})

describe('cambiar y borrar', () => {
  it('solo este día: hecha, movida y cancelada', async () => {
    await createActivity(daily())
    await setDone(await on('2026-12-02'), true)
    const o = await on('2026-12-03')
    await changeDay(o, { ...input({ title: 'Agua doble', date: '2026-12-20' }) })
    await cancelDay(await on('2026-12-04'))
    expect(await days('2026-12-01', '2026-12-05')).toEqual(['2026-12-01 Agua', '2026-12-02 Agua', '2026-12-05 Agua'])
    expect((await on('2026-12-02')).done).toBe(true)
    expect(await days('2026-12-20', '2026-12-20')).toEqual(['2026-12-20 Agua', '2026-12-20 Agua doble'])
  })
  it('este y los siguientes: el pasado no cambia y se conservan los días marcados', async () => {
    await createActivity(daily())
    await setDone(await on('2026-12-02'), true)
    await setDone(await on('2026-12-10'), true)
    await cancelDay(await on('2026-12-12'))
    await changeFrom(await on('2026-12-10'), daily({ title: 'Agua fría', date: '2026-12-10' }))
    expect(await days('2026-12-08', '2026-12-13')).toEqual(['2026-12-08 Agua', '2026-12-09 Agua', '2026-12-10 Agua fría', '2026-12-11 Agua fría', '2026-12-13 Agua fría'])
    expect((await on('2026-12-02')).done).toBe(true)
    expect((await on('2026-12-10')).done).toBe(true)
    expect(await db.activities.count()).toBe(2)
  })
  it('desde el primer día se edita la misma, y anula el cambio propio de ese día', async () => {
    await createActivity(daily())
    await changeDay(await on('2026-12-01'), input({ title: 'Otra', date: '2026-12-01' }))
    await changeFrom(await on('2026-12-01'), daily({ title: 'Nueva' }))
    expect(await days('2026-12-01', '2026-12-02')).toEqual(['2026-12-01 Nueva', '2026-12-02 Nueva'])
    expect(await db.activities.count()).toBe(1)
  })
  it('mover una actividad sin repetición conserva que está hecha', async () => {
    await createActivity(input())
    await setDone(await on('2026-12-21'), true)
    await changeFrom(await on('2026-12-21'), input({ date: '2026-12-23' }))
    expect(await on('2026-12-21')).toBeUndefined()
    expect((await on('2026-12-23')).done).toBe(true)
    expect(await db.activityDays.count()).toBe(1)
  })
  it('borrar desde un día, o entera', async () => {
    await createActivity(daily())
    await setDone(await on('2026-12-05'), true)
    await deleteFrom(await on('2026-12-03'))
    expect(await days('2026-12-01', '2026-12-31')).toEqual(['2026-12-01 Agua', '2026-12-02 Agua'])
    expect(await db.activityDays.count()).toBe(0)
    await deleteFrom(await on('2026-12-01'))
    expect(await db.activities.count()).toBe(0)
  })
})

describe('recordatorios', () => {
  const local = (d: Date | undefined) => d && `${d.getDate()} ${d.getHours()}:${d.getMinutes()}`
  it('momento del aviso', () => {
    const o = { date: '2026-12-21', start: '00:20' }
    expect(local(reminderAt({ ...o, remind: 0 }))).toBe('21 0:20')
    expect(local(reminderAt({ ...o, remind: 30 }))).toBe('20 23:50')
    expect(local(reminderAt({ ...o, remind: 1440 }))).toBe('20 0:20')
    expect(local(reminderAt({ date: '2026-12-21', remind: 1440, remindTime: '20:15' }))).toBe('20 20:15')
    expect(reminderAt(o)).toBeUndefined()
  })
  const plan = async (now: Date) => planReminders(await db.activities.toArray(), await db.activityDays.toArray(), now.getTime())
  it('programa lo próximo, sin lo hecho, cancelado ni pasado', async () => {
    await createActivity(daily({ remind: 10 }))
    await setDone(await on('2026-12-21'), true)
    await cancelDay(await on('2026-12-22'))
    const p = await plan(new Date(2026, 11, 20, 8, 55))
    expect(p[0].day).toBe('2026-12-23')
    expect(p).toHaveLength(58)
    expect(new Set(p.map((r) => r.id)).size).toBe(p.length)
    expect(p.every((r) => r.id >= REMINDER_BASE && r.id <= 2_147_483_647)).toBe(true)
    const later = await plan(new Date(2026, 11, 22))
    expect(later.find((r) => r.day === '2026-12-23')!.id).toBe(p[0].id)
  })
  it('no pasa del máximo y deja los más cercanos', async () => {
    for (let i = 0; i < 5; i++) await createActivity(daily({ title: `A${i}`, remind: 0 }))
    const p = await plan(new Date(2026, 11, 20, 12))
    expect(p).toHaveLength(REMINDER_MAX)
    expect(p.at(-1)!.day).toBe('2027-01-29')
  })
  it('el aviso del día anterior dice mañana', async () => {
    await createActivity(input({ remind: 1440, notes: 'Llevar exámenes' }))
    const [r] = await plan(new Date(2026, 11, 20, 8))
    expect(r.body).toMatch(/^Mañana · 9:00.* · Llevar exámenes$/)
  })
})

describe('copias con agenda', () => {
  it('exporta, restaura y combina', async () => {
    await createActivity(daily())
    await setDone(await on('2026-12-02'), true)
    const b = readBackup(JSON.stringify(await exportBackup()))
    expect(b.format).toBe(3)
    await Promise.all(db.tables.map((t) => t.clear()))
    await replaceAll(b)
    expect((await on('2026-12-02')).done).toBe(true)
    b.tables.activities[0] = { ...b.tables.activities[0], title: 'Té', updatedAt: Date.now() + 1000 }
    await mergeAll(b)
    expect((await on('2026-12-01')).title).toBe('Té')
  })
  it('acepta copias anteriores y rechaza las dañadas', async () => {
    await createActivity(daily())
    const b = JSON.parse(JSON.stringify(await exportBackup()))
    const old = structuredClone(b)
    old.format = 2
    delete old.tables.activities
    delete old.tables.activityDays
    await mergeAll(readBackup(JSON.stringify(old)))
    expect(await db.activities.count()).toBe(1)
    for (const bad of [{ repeat: { type: 'x' } }, { repeat: { type: 'weekly', days: 3 } }, { start: '25:99' }, { category: 'x' }]) {
      const c = structuredClone(b)
      Object.assign(c.tables.activities[0], bad)
      expect(() => readBackup(JSON.stringify(c))).toThrow(BackupError)
    }
  })
})

it('actualizar desde la versión 2 conserva comidas y medidas', async () => {
  const old = new Dexie('migracion3')
  old.version(2).stores({ mealEntries: 'id, date, foodId, updatedAt', bodyMeasurements: 'id', routines: 'id, order' })
  await old.table('mealEntries').add({ id: 'e', date: '2026-12-01' })
  await old.table('bodyMeasurements').add({ id: '2026-12-01', weightKg: 80 })
  old.close()
  const now = new AppDB('migracion3')
  expect(await now.mealEntries.count()).toBe(1)
  expect((await now.bodyMeasurements.get('2026-12-01'))!.weightKg).toBe(80)
  expect(await now.activities.count()).toBe(0)
  now.close()
})
