// Temporizador de descanso. Guarda la hora de fin, así sigue correcto aunque la app quede en segundo plano.
import { LocalNotifications } from '@capacitor/local-notifications'
import { useSyncExternalStore } from 'react'
import { getSettings } from '../db/db'
import { beep, isNative, vibrate } from './platform'

export interface Rest { endsAt: number; total: number; label: string; done?: boolean }
const KEY = 'descanso', NOTIFICATION = 1, CHANNEL = 'descanso'
let current: Rest | null = null
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

function set(r: Rest | null) {
  current = r
  if (r && !r.done) localStorage.setItem(KEY, JSON.stringify(r))
  else localStorage.removeItem(KEY)
  listeners.forEach((f) => f())
}
// Las llamadas a Android van en fila: si no, una cancelación puede llegar después del aviso nuevo.
let queue = Promise.resolve()
const native = (job: () => Promise<unknown>) => {
  if (isNative) queue = queue.then(job).then(() => {}, (e) => console.warn('Aviso de descanso', e))
}
const cancelNotice = () => native(() => LocalNotifications.cancel({ notifications: [{ id: NOTIFICATION }] }))

function arm(r: Rest) {
  clearTimeout(timer)
  timer = setTimeout(() => void finish(), Math.max(0, r.endsAt - Date.now()))
  native(async () => {
    await LocalNotifications.cancel({ notifications: [{ id: NOTIFICATION }] })
    if (!(await getSettings()).notify) return
    // Un segundo después: si la app está a la vista, ella avisa y cancela la notificación.
    await LocalNotifications.schedule({
      notifications: [{
        id: NOTIFICATION, title: 'Descanso terminado', body: r.label, channelId: CHANNEL,
        schedule: { at: new Date(r.endsAt + 1000), allowWhileIdle: true },
      }],
    })
  })
}
async function finish() {
  const r = current
  if (!r) return
  // Si el teléfono estaba dormido y ya pasó hace rato, la notificación ya avisó.
  const late = Date.now() - r.endsAt > 3000
  if (document.visibilityState === 'visible' && !late) {
    cancelNotice()
    const s = await getSettings()
    if (s.sound) beep()
    if (s.vibrate) vibrate([300, 120, 300])
  }
  if (current !== r) return
  set({ ...r, done: true })
  timer = setTimeout(() => set(null), 5000)
}

export function startRest(sec: number, label: string) {
  if (sec <= 0) return stopRest()
  const r = { endsAt: Date.now() + sec * 1000, total: sec, label }
  set(r)
  arm(r)
}
export function adjustRest(delta: number) {
  if (!current || current.done) return
  const endsAt = current.endsAt + delta * 1000
  if (endsAt <= Date.now()) return stopRest()
  const r = { ...current, endsAt, total: Math.max(current.total, Math.ceil((endsAt - Date.now()) / 1000)) }
  set(r)
  arm(r)
}
export function stopRest() {
  clearTimeout(timer)
  if (current) cancelNotice()
  set(null)
}
export function restoreRest() {
  native(() => LocalNotifications.createChannel({
    id: CHANNEL, name: 'Fin del descanso', importance: 5, visibility: 1, vibration: true,
  }))
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Rest | null
    if (r && r.endsAt > Date.now()) { set(r); arm(r) } else set(null)
  } catch { set(null) }
}
export const useRest = () =>
  useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f) } }, () => current)

/** Pide permiso para avisar. Verdadero si quedó permitido o si no hace falta (PC). */
export async function askNotices(): Promise<boolean> {
  if (!isNative) return true
  try {
    const now = await LocalNotifications.checkPermissions()
    if (now.display === 'granted') return true
    return (await LocalNotifications.requestPermissions()).display === 'granted'
  } catch { return false }
}
