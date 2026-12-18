// Recordatorios de la agenda: deja programadas en Android las notificaciones de los próximos días.
import { LocalNotifications } from '@capacitor/local-notifications'
import { liveQuery } from 'dexie'
import { db } from '../db/db'
import { planReminders, REMINDER_BASE } from './agenda'
import { isNative } from './platform'

const CHANNEL = 'agenda'
let queue = Promise.resolve()

/**
 * Con `all` se vuelven a programar todos: Android puede haber descartado alarmas (al actualizar o detener la app)
 * aunque el complemento las siga listando. Sin él, solo lo que cambió.
 */
async function sync(all: boolean) {
  // schedule() pediría el permiso por su cuenta; aquí solo se pide al guardar un recordatorio.
  if ((await LocalNotifications.checkPermissions()).display !== 'granted') return
  const [activities, rows] = await Promise.all([db.activities.toArray(), db.activityDays.toArray()])
  const plan = new Map(planReminders(activities, rows, Date.now()).map((r) => [r.id, r]))
  const pending = (await LocalNotifications.getPending()).notifications.filter((n) => n.id >= REMINDER_BASE)
  const same = new Set(all ? [] : pending.filter((n) => plan.get(n.id)?.sig === n.extra?.sig).map((n) => n.id))
  const old = pending.filter((n) => !same.has(n.id)).map(({ id }) => ({ id }))
  if (old.length) await LocalNotifications.cancel({ notifications: old })
  const next = [...plan.values()].filter((r) => !same.has(r.id))
  if (next.length) {
    await LocalNotifications.schedule({
      notifications: next.map((r) => ({
        id: r.id, title: r.title, body: r.body, channelId: CHANNEL,
        schedule: { at: new Date(r.at), allowWhileIdle: true }, extra: { day: r.day, sig: r.sig },
      })),
    })
  }
}
export function syncReminders(all = false) {
  if (isNative) queue = queue.then(() => sync(all)).catch((e) => console.warn('Recordatorios', e))
  return queue
}

export function startReminders() {
  if (!isNative) return
  void LocalNotifications.addListener('localNotificationActionPerformed', ({ notification }) => {
    const day = notification.extra?.day
    if (typeof day === 'string') location.hash = `#/agenda?vista=dia&dia=${day}`
  })
  queue = queue.then(() => LocalNotifications.createChannel({
    id: CHANNEL, name: 'Recordatorios de la agenda', importance: 5, visibility: 1, vibration: true,
  })).catch((e) => console.warn('Recordatorios', e))
  void syncReminders(true)
  // Al volver a la app se corre la ventana de días.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void syncReminders(true) })
  let timer: ReturnType<typeof setTimeout> | undefined, first = true
  liveQuery(() => Promise.all([db.activities.toArray(), db.activityDays.toArray()])).subscribe({
    next: () => {
      if (first) { first = false; return }
      clearTimeout(timer)
      timer = setTimeout(() => void syncReminders(), 300)
    },
    error: (e) => console.warn('Recordatorios', e),
  })
}
