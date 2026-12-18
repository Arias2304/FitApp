import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { Empty, FoodTabs, Header } from '../../components/ui'
import { db } from '../../db/db'
import { addDays, dayDate, fmtDate, fmtNum, isoDay, plural, weekStart } from '../../lib/format'
import { dailyAverage, goalOn, total } from '../../lib/nutrition'
import { kcalText, NutrientTable } from './AmountSheet'

const weekday = new Intl.DateTimeFormat('es-CO', { weekday: 'short', day: 'numeric' })

export function WeekPage() {
  const current = isoDay(weekStart(Date.now()))
  const [from, setFrom] = useState(current)
  const to = addDays(from, 6)
  const data = useLiveQuery(async () => {
    const [entries, goals] = await Promise.all([db.mealEntries.where('date').between(from, to, true, true).toArray(), db.nutritionGoals.toArray()])
    return { from, entries, goals }
  }, [from])
  const rows = data?.from === from ? Array.from({ length: 7 }, (_, i) => {
    const day = addDays(from, i), mine = data.entries.filter((e) => e.date === day)
    return { day, count: mine.length, kcal: total(mine).sum.kcal, goal: goalOn(data.goals, day)?.kcal }
  }) : []
  const max = Math.max(1, ...rows.map((r) => Math.max(r.kcal, r.goal ?? 0)))
  const avg = data && dailyAverage(data.entries)
  return (
    <>
      <Header title="Alimentación" />
      <FoodTabs />
      <div className="day-nav">
        <button className="icon-btn" aria-label="Semana anterior" onClick={() => setFrom(addDays(from, -7))}><Icon name="back" /></button>
        <strong>{from === current ? 'Esta semana' : `${fmtDate(dayDate(from).getTime())} – ${fmtDate(dayDate(to).getTime())}`}</strong>
        <button className="icon-btn" aria-label="Semana siguiente" disabled={from >= current} onClick={() => setFrom(addDays(from, 7))}><Icon name="next" /></button>
      </div>
      <section className="card"><h2>Calorías por día</h2>
        <ul className="week">
          {rows.map((r) => (
            <li key={r.day}><Link to={`/alimentacion?dia=${r.day}`}>
              <span>{weekday.format(dayDate(r.day))}</span>
              <span className="week-bar" aria-hidden="true">
                <i style={{ width: `${(r.kcal / max) * 100}%` }} />
                {r.goal != null && <b style={{ left: `${(r.goal / max) * 100}%` }} />}
              </span>
              <span className="value">{r.count ? fmtNum(Math.round(r.kcal)) : '–'}</span>
            </Link></li>
          ))}
        </ul>
        {rows.some((r) => r.goal != null) && <p className="note week-key"><b />Tu meta de ese día</p>}
      </section>
      {avg && (avg.days ? (
        <section className="card"><h2>Promedio diario</h2>
          <p className="muted">{kcalText(avg.sum.kcal)} en {plural(avg.days, 'día con registros', 'días con registros')}. Los días vacíos no cuentan.</p>
          <NutrientTable values={avg.sum} missing={avg.missing} />
          {avg.missing.size > 0 && <p className="note">* Promedio parcial: algún alimento no trae ese dato.</p>}
        </section>
      ) : <Empty>No hay comidas anotadas esta semana.</Empty>)}
    </>
  )
}
