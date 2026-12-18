import type { SetValues } from '../db/types'

const num = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 })
const num1 = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 })
export const fmtNum = (n: number) => num.format(n)
export const fmtNum1 = (n: number) => num1.format(n)

export function fmtTime(sec: number): string {
  const s = Math.max(0, Math.round(sec)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60
  const ss = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}
export function fmtDuration(ms: number): string {
  const min = Math.max(0, Math.round(ms / 60000))
  return min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`
}
export function fmtSet(s: SetValues): string {
  if (s.sec != null) return fmtTime(s.sec)
  if (s.kg != null) return `${fmtNum(s.kg)} kg × ${s.reps ?? '–'}`
  return s.reps != null ? `${s.reps} reps` : '–'
}
const day = new Intl.DateTimeFormat('es-CO', { weekday: 'short', day: 'numeric', month: 'short' })
const dayYear = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })
const hour = new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit' })
export const fmtDateYear = (t: number) => dayYear.format(t)
export const fmtDate = (t: number) =>
  (new Date(t).getFullYear() === new Date().getFullYear() ? day : dayYear).format(t)
export const fmtHour = (t: number) => hour.format(t)

/** Lunes a las 00:00 de la semana de la fecha */
export function weekStart(now: number): number {
  const d = new Date(now)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime()
}
/** Día local como AAAA-MM-DD */
export const isoDay = (t: number | Date = new Date()) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const dayDate = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d) }
export const addDays = (iso: string, n: number) => { const d = dayDate(iso); d.setDate(d.getDate() + n); return isoDay(d) }
/** Número escrito con coma o punto; undefined si está vacío o no es válido */
export const parseNum = (s: string): number | undefined => (/^\s*\d+([.,]\d*)?\s*$|^\s*[.,]\d+\s*$/.test(s) ? Number(s.trim().replace(',', '.')) : undefined)
export const numText = (n?: number) => (n == null ? '' : String(Math.round(n * 100) / 100).replace('.', ','))
export const plural = (n: number, one: string, many: string) => `${fmtNum(n)} ${n === 1 ? one : many}`
