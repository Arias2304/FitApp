import { useLiveQuery } from 'dexie-react-hooks'
import { type CSSProperties, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { tell } from '../../components/dialogs'
import { Header, Sheet, Switch } from '../../components/ui'
import { type ActivityInput, changeDay, changeFrom, createActivity } from '../../db/agenda'
import { db } from '../../db/db'
import type { Activity, ActivityCategory, Repeat, Routine } from '../../db/types'
import { CATEGORIES, dayKey, dayOfMonth, firstDay, type Occurrence, occurrence, REMINDERS, REMINDERS_ALL_DAY, REPEATS, WEEKDAYS, weekday } from '../../lib/agenda'
import { isoDay } from '../../lib/format'
import { isNative } from '../../lib/platform'
import { syncReminders } from '../../lib/reminders'
import { askNotices } from '../../lib/rest'
import { NoActivity } from './AgendaPage'

export function ActivityForm() {
  const { id = 'nueva' } = useParams()
  const [params] = useSearchParams()
  const asked = params.get('dia') ?? ''
  const day = /^\d{4}-\d\d-\d\d$/.test(asked) ? asked : isoDay()
  const data = useLiveQuery(async () => {
    const [activity, row, routines] = await Promise.all([db.activities.get(id), db.activityDays.get(dayKey(id, day)), db.routines.orderBy('order').toArray()])
    return { key: id + day, routines, activity, o: activity && occurrence(activity, day, row) }
  }, [id, day])
  if (data?.key !== id + day) return null
  if (id !== 'nueva' && !data.activity) return <><Header title="Actividad" back="/agenda" /><NoActivity /></>
  return <Form key={data.key} day={day} routines={data.routines} activity={data.activity} o={data.o} />
}

function Form({ day, routines, activity, o }: { day: string; routines: Routine[]; activity?: Activity; o?: Occurrence }) {
  const go = useNavigate()
  const [f, setF] = useState({
    title: o?.title ?? '', category: o?.category ?? ('personal' as ActivityCategory), date: o?.date ?? day, allDay: o ? !o.start : false,
    start: o?.start ?? '', end: o?.end ?? '', notes: o?.notes ?? '', routineId: o?.routineId ?? '',
    remind: o?.remind != null ? String(o.remind) : '', remindTime: o?.remindTime ?? '08:00',
    repeat: activity?.repeat?.type ?? ('' as Repeat['type'] | ''), until: activity?.until ?? '',
    days: activity?.repeat?.type === 'weekly' ? activity.repeat.days : [weekday(o?.date ?? day)],
  })
  const [error, setError] = useState('')
  const [asking, setAsking] = useState<ActivityInput>()
  const set = (patch: Partial<typeof f>) => { setF({ ...f, ...patch }); setError('') }
  const setDate = (date: string) => {
    if (!date) return
    // Con un solo día de la semana marcado, sigue a la fecha.
    set({ date, ...(f.days.length === 1 && f.days[0] === weekday(f.date) && { days: [weekday(date)] }) })
  }
  const setAllDay = (allDay: boolean) => set({ allDay, remind: allDay && f.remind && !REMINDERS_ALL_DAY.some(([m]) => String(m) === f.remind) ? '0' : f.remind })

  const read = (): ActivityInput | string => {
    if (!f.title.trim()) return 'Escribe un título.'
    if (!f.allDay && !f.start) return 'Elige la hora de inicio o marca «Todo el día».'
    if (!f.allDay && f.end === f.start) return 'La hora de fin debe ser distinta de la de inicio.'
    let repeat: Repeat | undefined
    if (f.repeat === 'weekly') {
      if (!f.days.length) return 'Elige al menos un día de la semana.'
      repeat = { type: 'weekly', days: [...f.days].sort() }
    } else if (f.repeat === 'daily') repeat = { type: 'daily' }
    else if (f.repeat) {
      // Una actividad del día 31 vista en febrero está en el 28, pero sigue siendo del 31.
      const old = activity?.repeat
      const keep = old && (old.type === 'monthly' || old.type === 'yearly') && f.date === o?.date
      repeat = { type: f.repeat, day: keep ? old.day : dayOfMonth(f.date) }
    }
    const input: ActivityInput = {
      title: f.title.trim(), category: f.category, date: f.date, notes: f.notes.trim(), start: f.allDay ? undefined : f.start, end: f.allDay ? undefined : f.end || undefined,
      remind: f.remind === '' ? undefined : Number(f.remind), remindTime: f.allDay && f.remind !== '' ? f.remindTime || '08:00' : undefined,
      routineId: f.category === 'training' && f.routineId ? f.routineId : undefined, repeat, until: repeat && f.until ? f.until : undefined,
    }
    if (input.until && input.until < input.date) return 'La fecha final debe ser posterior al inicio.'
    if (!firstDay(input)) return 'Con esa repetición no cae ningún día antes de la fecha final.'
    return input
  }
  const finish = async (input: ActivityInput, job: () => Promise<unknown>) => {
    await job()
    if (input.remind != null && isNative) {
      if (await askNotices()) await syncReminders()
      else await tell('Notificaciones bloqueadas', 'La actividad se guardó, pero el recordatorio no llegará. Actívalas en los ajustes de Android para esta app.')
    }
    go(`/agenda?dia=${input.date}`, { replace: true })
  }
  const submit = () => {
    const input = read()
    if (typeof input === 'string') return setError(input)
    if (!o) return void finish(input, () => createActivity(input))
    if (!o.repeats) return void finish(input, () => changeFrom(o, input))
    setAsking(input)
  }
  const ruleChanged = !!asking && JSON.stringify([asking.repeat, asking.until]) !== JSON.stringify([activity?.repeat, activity?.until])
  const options = f.allDay ? REMINDERS_ALL_DAY : REMINDERS
  return (
    <>
      <Header title={o ? 'Editar actividad' : 'Nueva actividad'} back />
      <form className="form" onSubmit={(e) => { e.preventDefault(); submit() }}>
        <label>Título<input autoFocus={!o} maxLength={120} value={f.title} onChange={(e) => set({ title: e.target.value })} /></label>
        <fieldset><legend>Categoría</legend><div className="chips">
          {(Object.entries(CATEGORIES) as [ActivityCategory, { name: string; color: string }][]).map(([k, c]) => (
            <button type="button" className="chip" key={k} aria-pressed={f.category === k} onClick={() => set({ category: k })}><span className="cat-dot" style={{ '--cat': c.color } as CSSProperties} />{c.name}</button>
          ))}</div></fieldset>
        {f.category === 'training' && routines.length > 0 && (
          <label>Rutina (opcional)<select value={f.routineId} onChange={(e) => {
            const r = routines.find((x) => x.id === e.target.value)
            set({ routineId: e.target.value, ...(r && !f.title.trim() && { title: r.name }) })
          }}><option value="">Ninguna</option>{routines.map((r) => <option key={r.id} value={r.id}>{r.name || 'Sin nombre'}</option>)}</select></label>
        )}
        <section className="card form">
          <label>Fecha<input type="date" value={f.date} onChange={(e) => setDate(e.target.value)} /></label>
          <Switch label="Todo el día" checked={f.allDay} onChange={setAllDay} />
          {!f.allDay && <div className="row">
            <label>Inicio<input type="time" value={f.start} onChange={(e) => set({ start: e.target.value })} /></label>
            <label>Fin (opcional)<input type="time" value={f.end} onChange={(e) => set({ end: e.target.value })} /></label>
          </div>}
          {!f.allDay && f.end && f.start && f.end < f.start && <p className="note">Termina al día siguiente.</p>}
          <label>Repetir<select value={f.repeat} onChange={(e) => set({ repeat: e.target.value as Repeat['type'] | '' })}><option value="">No se repite</option>
            {Object.entries(REPEATS).map(([k, name]) => <option key={k} value={k}>{name}</option>)}</select></label>
          {f.repeat === 'weekly' && <div className="weekdays" role="group" aria-label="Días de la semana">
            {WEEKDAYS.map((w, i) => <button type="button" className="chip" key={w} aria-pressed={f.days.includes(i)} onClick={() => set({ days: f.days.includes(i) ? f.days.filter((x) => x !== i) : [...f.days, i] })}>{w}</button>)}</div>}
          {(f.repeat === 'monthly' || f.repeat === 'yearly') && dayOfMonth(f.date) > 28 && <p className="note">En los meses más cortos caerá en el último día.</p>}
          {f.repeat && <label>Hasta (opcional)<input type="date" min={f.date} value={f.until} onChange={(e) => set({ until: e.target.value })} /></label>}
        </section>
        <section className="card form">
          <label>Recordatorio<select value={f.remind} onChange={(e) => set({ remind: e.target.value })}><option value="">Sin recordatorio</option>
            {options.map(([m, name]) => <option key={m} value={m}>{name}</option>)}</select></label>
          {f.allDay && f.remind !== '' && <label>Hora del aviso<input type="time" value={f.remindTime} onChange={(e) => set({ remindTime: e.target.value })} /></label>}
          {f.remind !== '' && !isNative && <p className="note">El aviso solo llega en el celular.</p>}
        </section>
        <label>Notas (opcional)<textarea rows={3} maxLength={2000} value={f.notes} onChange={(e) => set({ notes: e.target.value })} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn primary big">Guardar</button>
      </form>
      {asking && o && (
        <Sheet title="¿Qué días cambias?" onClose={() => setAsking(undefined)}>
          <div className="form">
            {!ruleChanged && <button className="btn big" onClick={() => {
              const { repeat: _r, until: _u, ...details } = asking
              void finish(asking, () => changeDay(o, details))
            }}>Solo este día</button>}
            <button className="btn primary big" onClick={() => void finish(asking, () => changeFrom(o, asking))}>Este y los siguientes</button>
            <p className="note">{ruleChanged ? 'Cambiaste la repetición, así que se aplica desde este día. ' : ''}Los días anteriores se conservan.</p>
          </div>
        </Sheet>
      )}
    </>
  )
}
