import type { Activity, ActivityCategory, ActivityDay, ActivityDetails, Repeat } from '../db/types'
import { addDays, dayDate, isoDay } from './format'

export const CATEGORIES: Record<ActivityCategory, { name: string; color: string }> = {
  training: { name: 'Entreno', color: '#b6f04a' },
  food: { name: 'Comida', color: '#ffc166' },
  health: { name: 'Salud', color: '#ff8fa3' },
  work: { name: 'Trabajo', color: '#7fc1ff' },
  personal: { name: 'Personal', color: '#c9a2ff' },
  other: { name: 'Otra', color: '#a3b0be' },
}
export const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
export const REPEATS: Record<Repeat['type'], string> = { daily: 'Cada día', weekly: 'Cada semana', monthly: 'Cada mes', yearly: 'Cada año' }
/** Minutos antes. Para un día entero solo valen 0 (ese día) y 1440 (el día anterior). */
export const REMINDERS: [number, string][] = [[0, 'A la hora'], [10, '10 minutos antes'], [30, '30 minutos antes'], [60, '1 hora antes'], [1440, '1 día antes']]
export const REMINDERS_ALL_DAY: [number, string][] = [[0, 'Ese día'], [1440, 'El día anterior']]

/** 0 es lunes y 6 es domingo */
export const weekday = (day: string) => (dayDate(day).getDay() + 6) % 7
export const dayOfMonth = (day: string) => Number(day.slice(8))
const lastOfMonth = (day: string) => new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)), 0).getDate()

export function occursOn(a: Pick<Activity, 'date' | 'repeat' | 'until'>, day: string): boolean {
  const r = a.repeat
  if (!r) return day === a.date
  if (day < a.date || (a.until && day > a.until)) return false
  if (r.type === 'daily') return true
  if (r.type === 'weekly') return r.days.includes(weekday(day))
  if (r.type === 'yearly' && day.slice(5, 7) !== a.date.slice(5, 7)) return false
  // El día 31 cae en el último día de los meses más cortos.
  return dayOfMonth(day) === Math.min(r.day, lastOfMonth(day))
}
/** Primer día en que ocurre, desde su fecha de inicio */
export function firstDay(a: Pick<Activity, 'date' | 'repeat' | 'until'>): string | undefined {
  for (let i = 0, d = a.date; i < 400; i++, d = addDays(d, 1)) if (occursOn(a, d)) return d
  return undefined
}

export interface Occurrence extends ActivityDetails {
  key: string; activityId: string; repeats: boolean; done: boolean
  /** Día que le toca por la repetición; `date` es otro si se movió */
  original: string
}
export const dayKey = (activityId: string, day: string) => `${activityId}|${day}`
export function occurrence(a: Activity, original: string, row?: ActivityDay): Occurrence {
  const { title, category, start, end, notes, remind, remindTime, routineId } = a
  return {
    ...(row?.change ?? { title, category, start, end, notes, remind, remindTime, routineId, date: original }),
    key: dayKey(a.id, original), activityId: a.id, repeats: !!a.repeat, done: !!row?.done, original,
  }
}
/** Todo lo que ocurre entre dos días, incluidos, en orden: primero lo de todo el día. */
export function occurrences(activities: Activity[], rows: ActivityDay[], from: string, to: string): Occurrence[] {
  const byKey = new Map(rows.map((r) => [r.id, r])), out: Occurrence[] = []
  const days: string[] = []
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d)
  const map = new Map(activities.map((a) => [a.id, a]))
  for (const a of activities) for (const d of days) {
    if (!occursOn(a, d)) continue
    const row = byKey.get(dayKey(a.id, d))
    if (!row?.cancelled && !row?.change) out.push(occurrence(a, d, row))
  }
  // Los días modificados van aparte: pueden haberse movido a otra fecha, incluso fuera del rango original.
  for (const r of rows) {
    const a = map.get(r.activityId)
    if (a && r.change && !r.cancelled && r.change.date >= from && r.change.date <= to && occursOn(a, r.date)) out.push(occurrence(a, r.date, r))
  }
  return out.sort((x, y) => x.date.localeCompare(y.date) || (x.start ?? '').localeCompare(y.start ?? '') || x.title.localeCompare(y.title, 'es'))
}

const at = (day: string, time: string) => {
  const d = dayDate(day), [h, m] = time.split(':').map(Number)
  d.setHours(h, m)
  return d
}
/** Momento del aviso; undefined si no lleva */
export function reminderAt(o: Pick<ActivityDetails, 'date' | 'start' | 'remind' | 'remindTime'>): Date | undefined {
  if (o.remind == null) return undefined
  if (!o.start) return at(o.remind >= 1440 ? addDays(o.date, -1) : o.date, o.remindTime ?? '08:00')
  if (o.remind === 1440) return at(addDays(o.date, -1), o.start)
  return new Date(at(o.date, o.start).getTime() - o.remind * 60_000)
}
const hour = new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit' })
export const fmtTimeOfDay = (time: string) => hour.format(at('2026-01-01', time))
export const timeText = (o: Pick<ActivityDetails, 'start' | 'end'>) =>
  !o.start ? 'Todo el día' : !o.end ? fmtTimeOfDay(o.start) : `${fmtTimeOfDay(o.start)} – ${fmtTimeOfDay(o.end)}${o.end < o.start ? ' (día siguiente)' : ''}`
export function repeatText(a: Pick<Activity, 'repeat' | 'until'>): string {
  const r = a.repeat
  if (!r) return ''
  const days = r.type === 'weekly' ? `: ${[...r.days].sort().map((d) => WEEKDAYS[d].toLowerCase()).join(', ')}` : ''
  return `${REPEATS[r.type]}${days}`
}

export interface Reminder { id: number; at: number; title: string; body: string; day: string; sig: string }
export const REMINDER_DAYS = 60, REMINDER_MAX = 200
/** Los números bajos quedan para otros avisos, como el del descanso. */
export const REMINDER_BASE = 1000
const hash = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return h >>> 0 }

/** Avisos que deben quedar programados desde ahora. El número de cada uno es siempre el mismo para la misma ocurrencia. */
export function planReminders(activities: Activity[], rows: ActivityDay[], now: number): Reminder[] {
  const today = isoDay(now), used = new Set<number>()
  return occurrences(activities, rows, today, addDays(today, REMINDER_DAYS))
    .filter((o) => !o.done).map((o) => ({ o, at: reminderAt(o)?.getTime() }))
    .filter((x): x is { o: Occurrence; at: number } => x.at != null && x.at > now)
    .sort((a, b) => a.at - b.at).slice(0, REMINDER_MAX)
    .map(({ o, at }) => {
      let id = REMINDER_BASE + (hash(o.key) % 2_000_000_000)
      while (used.has(id)) id++
      used.add(id)
      const other = isoDay(at) !== o.date
      const body = `${other ? 'Mañana · ' : ''}${timeText(o)}${o.notes.trim() ? ` · ${o.notes.trim().slice(0, 120)}` : ''}`
      return { id, at, title: o.title, body, day: o.date, sig: `${at}|${o.title}|${body}` }
    })
}
