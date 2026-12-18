import { useLiveQuery } from 'dexie-react-hooks'
import { type CSSProperties, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useCatalog } from '../../app/catalog'
import { confirmAsk } from '../../components/dialogs'
import { Icon } from '../../components/Icon'
import { Empty, Header, MenuItem, Sheet } from '../../components/ui'
import { agendaBetween, cancelDay, deleteFrom, setDone } from '../../db/agenda'
import { db } from '../../db/db'
import type { Activity, Routine, Workout } from '../../db/types'
import { activeWorkout, startWorkout } from '../../db/workouts'
import { CATEGORIES, type Occurrence, REMINDERS, REMINDERS_ALL_DAY, repeatText, fmtTimeOfDay, timeText, WEEKDAYS, weekday } from '../../lib/agenda'
import { addDays, dayDate, fmtDateYear, fmtDuration, fmtHour, isoDay } from '../../lib/format'
import { unlockAudio } from '../../lib/platform'

type View = 'dia' | 'semana' | 'mes'
const VIEWS: [View, string][] = [['dia', 'Día'], ['semana', 'Semana'], ['mes', 'Mes']]
const isView = (v: string | null): v is View => VIEWS.some(([k]) => k === v)
const KEY = 'agenda-vista'
const longDay = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })
const monthName = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric' })
const short = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short' })
const dayTitle = (day: string) => {
  const today = isoDay()
  return day === today ? 'Hoy' : day === addDays(today, 1) ? 'Mañana' : day === addDays(today, -1) ? 'Ayer' : longDay.format(dayDate(day))
}
const monday = (day: string) => addDays(day, -weekday(day))
const color = (c: Activity['category']) => ({ '--cat': CATEGORIES[c].color }) as CSSProperties

function rangeOf(view: View, day: string): [string, string] {
  if (view === 'dia') return [day, day]
  if (view === 'semana') return [monday(day), addDays(monday(day), 6)]
  const first = `${day.slice(0, 8)}01`, d = dayDate(first)
  const last = isoDay(new Date(d.getFullYear(), d.getMonth() + 1, 0))
  return [monday(first), addDays(monday(last), 6)]
}
/** Mismo día del mes vecino; si no existe, el último. */
function moveMonth(day: string, n: number) {
  const d = dayDate(day), last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0)
  return isoDay(new Date(last.getFullYear(), last.getMonth(), Math.min(d.getDate(), last.getDate())))
}

export function AgendaPage() {
  const [params, setParams] = useSearchParams()
  const asked = params.get('dia') ?? '', askedView = params.get('vista')
  const day = /^\d{4}-\d\d-\d\d$/.test(asked) ? asked : isoDay()
  const stored = localStorage.getItem(KEY)
  const view: View = isView(askedView) ? askedView : isView(stored) ? stored : 'dia'
  const show = (v: View, d: string) => { localStorage.setItem(KEY, v); setParams({ vista: v, dia: d }, { replace: true }) }
  const move = (n: number) => show(view, view === 'dia' ? addDays(day, n) : view === 'semana' ? addDays(day, n * 7) : moveMonth(day, n))
  const [from, to] = rangeOf(view, day)
  const [open, setOpen] = useState<string>()
  const data = useLiveQuery(async () => {
    const [items, workouts, routines, active] = await Promise.all([
      agendaBetween(from, to),
      db.workouts.where('startedAt').between(dayDate(from).getTime(), dayDate(addDays(to, 1)).getTime(), true, false).filter((w) => w.status === 'done').sortBy('startedAt'),
      db.routines.toArray(), activeWorkout(),
    ])
    return { range: from + to, items, workouts, routines, active }
  }, [from, to])
  const ready = data?.range === from + to ? data : undefined
  const trained = (o: Occurrence) => !!o.routineId && !!ready?.workouts.some((w) => w.routineId === o.routineId && isoDay(w.startedAt) === o.date)
  const list = (d: string, quiet = false) => ready && (
    quiet && !ready.items.some((o) => o.date === d) && !ready.workouts.some((w) => isoDay(w.startedAt) === d) ? null :
    <DayList items={ready.items.filter((o) => o.date === d)} workouts={ready.workouts.filter((w) => isoDay(w.startedAt) === d)} trained={trained} onOpen={(o) => setOpen(o.key)} />
  )
  const label = view === 'dia' ? dayTitle(day) : view === 'semana' ? `${short.format(dayDate(from))} – ${short.format(dayDate(to))}` : monthName.format(dayDate(day))
  const unit = view === 'dia' ? 'Día' : view === 'semana' ? 'Semana' : 'Mes'
  const opened = ready?.items.find((o) => o.key === open)
  return (
    <>
      <Header title="Agenda"><Link className="icon-btn" to="/ajustes" aria-label="Ajustes"><Icon name="settings" /></Link></Header>
      <div className="segments" role="group" aria-label="Vista">
        {VIEWS.map(([k, name]) => <button key={k} aria-pressed={view === k} onClick={() => show(k, day)}>{name}</button>)}
      </div>
      <div className="day-nav">
        <button className="icon-btn" aria-label={`${unit} anterior`} onClick={() => move(-1)}><Icon name="back" /></button>
        <label className="day-pick"><strong>{label}</strong>
          <input type="date" aria-label="Elegir día" value={day} onClick={(e) => e.currentTarget.showPicker?.()} onChange={(e) => e.target.value && show(view, e.target.value)} /></label>
        <button className="icon-btn" aria-label={`${unit} siguiente`} onClick={() => move(1)}><Icon name="next" /></button>
      </div>
      {(isoDay() < from || isoDay() > to) && <button className="btn small today" onClick={() => show(view, isoDay())}>Ir a hoy</button>}
      {view === 'dia' && <>{list(day)}<AddLink day={day} /></>}
      {view === 'semana' && Array.from({ length: 7 }, (_, i) => addDays(from, i)).map((d) => (
        <section className={'card week-day' + (d === isoDay() ? ' is-today' : '')} key={d}>
          <div className="split"><button className="plain-title" onClick={() => show('dia', d)}>{dayTitle(d)}</button>
            <Link className="icon-btn" to={`/agenda/actividad/nueva?dia=${d}`} aria-label={`Agregar el ${longDay.format(dayDate(d))}`}><Icon name="plus" size={20} /></Link></div>
          {list(d, true)}
        </section>
      ))}
      {view === 'mes' && <>
        <div className="month-grid" role="group" aria-label={label}>
          {WEEKDAYS.map((w) => <span key={w} className="month-head">{w}</span>)}
          {Array.from({ length: Math.round((dayDate(to).getTime() - dayDate(from).getTime()) / 86_400_000) + 1 }, (_, i) => addDays(from, i)).map((d) => {
            const cats = ready ? [...ready.items.filter((o) => o.date === d).map((o) => o.category), ...ready.workouts.filter((w) => isoDay(w.startedAt) === d).map(() => 'training' as const)] : []
            return (
              <button key={d} aria-pressed={d === day} aria-current={d === isoDay() ? 'date' : undefined} className={d.slice(0, 7) === day.slice(0, 7) ? '' : 'outside'}
                aria-label={`${longDay.format(dayDate(d))}, ${cats.length === 1 ? '1 actividad' : `${cats.length} actividades`}`} onClick={() => show('mes', d)}>
                {Number(d.slice(8))}<span className="dots">{cats.slice(0, 3).map((c, i) => <i key={i} style={color(c)} />)}{cats.length > 3 && <em>+</em>}</span>
              </button>
            )
          })}
        </div>
        <h2 className="section-head cap">{dayTitle(day)}</h2>{list(day)}<AddLink day={day} />
      </>}
      {opened && <Detail o={opened} trained={trained(opened)} routines={ready!.routines} active={ready!.active} onClose={() => setOpen(undefined)} />}
    </>
  )
}
const AddLink = ({ day }: { day: string }) => <Link className="btn primary big" to={`/agenda/actividad/nueva?dia=${day}`}><Icon name="plus" size={22} />Agregar actividad</Link>

function DayList({ items, workouts, trained, onOpen }: {
  items: Occurrence[]; workouts: Workout[]; trained: (o: Occurrence) => boolean; onOpen: (o: Occurrence) => void
}) {
  if (!items.length && !workouts.length) return <p className="muted no-items">Nada anotado.</p>
  return (
    <ul className="list">
      {items.map((o) => {
        const done = o.done || trained(o)
        return (
          <li className={'activity' + (done ? ' done' : '')} key={o.key} style={color(o.category)}>
            <button className="check" aria-pressed={done} aria-label={`Hecha: ${o.title}`} disabled={trained(o) && !o.done} onClick={() => void setDone(o, !o.done)}><Icon name="check" size={20} /></button>
            <button className="activity-main" onClick={() => onOpen(o)}><b>{o.title}</b><small>{timeText(o)} · {CATEGORIES[o.category].name}{trained(o) ? ' · Entrenaste' : ''}</small></button>
          </li>
        )
      })}
      {workouts.map((w) => (
        <li className="activity" key={w.id} style={color('training')}>
          <span className="check-space"><Icon name="gym" size={20} /></span>
          <Link className="activity-main" to={`/gym/historial/${w.id}`}><b>{w.name || 'Entreno'}</b><small>{fmtHour(w.startedAt)}{w.endedAt ? ` · ${fmtDuration(w.endedAt - w.startedAt)}` : ''} · Entreno terminado</small></Link>
        </li>
      ))}
    </ul>
  )
}

function Detail({ o, trained, routines, active, onClose }: { o: Occurrence; trained: boolean; routines: Routine[]; active?: Workout; onClose: () => void }) {
  const go = useNavigate()
  const catalog = useCatalog()
  const [removing, setRemoving] = useState(false)
  const activity = useLiveQuery(() => db.activities.get(o.activityId), [o.activityId])
  const routine = routines.find((r) => r.id === o.routineId)
  const start = async () => {
    unlockAudio()
    if (!active) await startWorkout(catalog, routine)
    go('/gym/entreno')
  }
  const remove = async () => {
    if (o.repeats) return setRemoving(true)
    if (!(await confirmAsk({ title: '¿Borrar esta actividad?', text: o.title, ok: 'Borrar', danger: true }))) return
    await deleteFrom(o)
    onClose()
  }
  if (removing) {
    return (
      <Sheet title={`Borrar «${o.title}»`} onClose={() => setRemoving(false)}>
        <div className="form">
          <button className="btn big" onClick={async () => { await cancelDay(o); onClose() }}>Solo este día</button>
          <button className="btn danger big" onClick={async () => { await deleteFrom(o); onClose() }}>Este y los siguientes</button>
          <p className="note">Los días anteriores se conservan.</p>
        </div>
      </Sheet>
    )
  }
  const reminder = o.remind != null && (o.start ? REMINDERS.find(([m]) => m === o.remind)?.[1]
    : `${REMINDERS_ALL_DAY.find(([m]) => m === o.remind)?.[1]}, ${fmtTimeOfDay(o.remindTime ?? '08:00')}`)
  return (
    <Sheet title={o.title} onClose={onClose}>
      <p><span className="cat-dot" style={color(o.category)} />{CATEGORIES[o.category].name}</p>
      <p className="cap">{longDay.format(dayDate(o.date))} · {timeText(o)}</p>
      {activity?.repeat && <p className="muted">{repeatText(activity)}{activity.until ? `, hasta el ${fmtDateYear(dayDate(activity.until).getTime())}` : ''}</p>}
      {reminder && <p className="muted">Recordatorio: {reminder.toLowerCase()}</p>}
      {o.notes && <p className="pre">{o.notes}</p>}
      {routine && !trained && (active || routine.items.length > 0) && (
        <button className="btn primary big" onClick={start}><Icon name="play" />{active ? 'Continuar entreno en curso' : `Empezar ${routine.name || 'rutina'}`}</button>
      )}
      {routine && !routine.items.length && <p className="note">La rutina «{routine.name}» aún no tiene ejercicios.</p>}
      {!trained && <MenuItem icon="check" onClick={async () => { await setDone(o, !o.done); onClose() }}>{o.done ? 'Marcar como pendiente' : 'Marcar como hecha'}</MenuItem>}
      <MenuItem icon="edit" onClick={() => go(`/agenda/actividad/${o.activityId}?dia=${o.original}`)}>Editar</MenuItem>
      <MenuItem icon="trash" danger onClick={() => void remove()}>Borrar</MenuItem>
    </Sheet>
  )
}
export const NoActivity = () => <Empty>Esta actividad ya no existe.</Empty>
