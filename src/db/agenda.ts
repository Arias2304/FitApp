import { dayKey, firstDay, type Occurrence, occurrences, occursOn } from '../lib/agenda'
import { addDays } from '../lib/format'
import { db, newId } from './db'
import type { Activity, ActivityDay, ActivityDetails } from './types'

export type ActivityInput = ActivityDetails & Pick<Activity, 'repeat' | 'until'>
const tables = [db.activities, db.activityDays]
const rowsOf = (id: string) => db.activityDays.where('activityId').equals(id).toArray()

export const agendaBetween = async (from: string, to: string) => {
  const [activities, rows] = await Promise.all([db.activities.toArray(), db.activityDays.toArray()])
  return occurrences(activities, rows, from, to)
}
/** La fecha de inicio queda en el primer día en que de verdad ocurre. */
const build = (id: string, input: ActivityInput): Activity => ({ ...input, id, date: firstDay(input) ?? input.date, updatedAt: Date.now() })

export async function createActivity(input: ActivityInput): Promise<string> {
  const a = build(newId(), input)
  await db.activities.add(a)
  return a.id
}
const patchDay = async (o: Pick<Occurrence, 'activityId' | 'original'>, patch: Partial<ActivityDay>) => {
  const id = dayKey(o.activityId, o.original)
  await db.activityDays.put({ ...(await db.activityDays.get(id)), ...patch, id, activityId: o.activityId, date: o.original, updatedAt: Date.now() })
}
export const setDone = (o: Occurrence, done: boolean) => db.transaction('rw', tables, () => patchDay(o, { done }))
export const changeDay = (o: Occurrence, change: ActivityDetails) => db.transaction('rw', tables, () => patchDay(o, { change }))
export const cancelDay = (o: Occurrence) => db.transaction('rw', tables, () => patchDay(o, { cancelled: true }))

/** Cambia una actividad desde ese día. Si ya ocurrió antes, la anterior termina la víspera y sigue una nueva. */
export const changeFrom = (o: Pick<Occurrence, 'activityId' | 'original'>, input: ActivityInput) =>
  db.transaction('rw', tables, async () => {
    const old = await db.activities.get(o.activityId)
    if (!old) return
    const rows = await rowsOf(old.id)
    if (!old.repeat || o.original <= old.date) {
      const next = build(old.id, input)
      await db.activities.put(next)
      // Sin repetición, la marca de hecha acompaña al nuevo día.
      const row = rows.find((r) => r.date === old.date)
      if (!old.repeat && row && next.date !== old.date) {
        await db.activityDays.delete(row.id)
        await db.activityDays.put({ ...row, id: dayKey(old.id, next.date), date: next.date, updatedAt: Date.now() })
      }
      // Lo que se acaba de escribir vale también para este día, aunque antes tuviera un cambio propio.
      const own = rows.find((r) => r.date === o.original && r.change)
      if (own) { const { change: _, ...rest } = own; await db.activityDays.put({ ...rest, updatedAt: Date.now() }) }
      return
    }
    const next = build(newId(), input)
    await db.activities.put({ ...old, until: addDays(o.original, -1), updatedAt: Date.now() })
    await db.activities.add(next)
    for (const r of rows.filter((x) => x.date >= o.original)) {
      await db.activityDays.delete(r.id)
      const { change, ...rest } = r
      // Se conservan los días hechos, cancelados o con cambios propios que sigan existiendo.
      if (occursOn(next, r.date)) {
        await db.activityDays.put({ ...rest, ...(change && r.date !== o.original && { change }), id: dayKey(next.id, r.date), activityId: next.id, updatedAt: Date.now() })
      }
    }
  })
export const deleteFrom = (o: Pick<Occurrence, 'activityId' | 'original'>) =>
  db.transaction('rw', tables, async () => {
    const old = await db.activities.get(o.activityId)
    if (!old) return
    const whole = !old.repeat || o.original <= old.date
    for (const r of await rowsOf(old.id)) if (whole || r.date >= o.original) await db.activityDays.delete(r.id)
    if (whole) await db.activities.delete(old.id)
    else await db.activities.put({ ...old, until: addDays(o.original, -1), updatedAt: Date.now() })
  })
