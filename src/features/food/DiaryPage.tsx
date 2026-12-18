import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { Chips, Empty, FoodTabs, Header, MenuItem, Sheet } from '../../components/ui'
import { db } from '../../db/db'
import { addEntries, dayEntries, daysWithEntries, updateEntry } from '../../db/food'
import type { MealEntry, NutritionGoal, Slot } from '../../db/types'
import { addDays, dayDate, fmtDate, fmtNum, isoDay } from '../../lib/format'
import { goalOn, MACROS, NUTRIENTS, SLOTS, total } from '../../lib/nutrition'
import { GoalHint } from '../body/BodyPage'
import { AmountSheet, amountText, kcalText, NutrientTable } from './AmountSheet'
import { useFoods } from './foods'

const SLOT_LIST = Object.entries(SLOTS) as [Slot, string][]
export const dayName = (day: string) => {
  const today = isoDay()
  return day === today ? 'Hoy' : day === addDays(today, -1) ? 'Ayer' : day === addDays(today, 1) ? 'Mañana' : fmtDate(dayDate(day).getTime())
}
const Bar = ({ value, goal, label }: { value: number; goal?: number; label: string }) => (
  <div className="bar" role="img" aria-label={goal ? `${label}: ${Math.round((value / goal) * 100)} % de la meta` : label}>
    <i style={{ width: `${goal ? Math.min(100, (value / goal) * 100) : 0}%` }} />
  </div>
)

export function DiaryPage() {
  const [params, setParams] = useSearchParams()
  const asked = params.get('dia') ?? ''
  const day = /^\d{4}-\d\d-\d\d$/.test(asked) ? asked : isoDay()
  const setDay = (d: string) => setParams(d === isoDay() ? {} : { dia: d }, { replace: true })
  const data = useLiveQuery(async () => {
    const [entries, goals] = await Promise.all([dayEntries(day), db.nutritionGoals.toArray()])
    return { day, entries, goal: goalOn(goals, day), anyGoal: goals.length > 0 }
  }, [day])
  const [editing, setEditing] = useState<MealEntry>()
  const [menu, setMenu] = useState<Slot>()
  const [copying, setCopying] = useState<Slot>()
  const go = useNavigate()
  const entries = data?.day === day ? data.entries : undefined
  return (
    <>
      <Header title="Alimentación"><Link className="icon-btn" to="/ajustes" aria-label="Ajustes"><Icon name="settings" /></Link></Header>
      <FoodTabs />
      <div className="day-nav">
        <button className="icon-btn" aria-label="Día anterior" onClick={() => setDay(addDays(day, -1))}><Icon name="back" /></button>
        <label className="day-pick"><strong>{dayName(day)}</strong>
          <input type="date" aria-label="Elegir día" value={day} onClick={(e) => e.currentTarget.showPicker?.()} onChange={(e) => e.target.value && setDay(e.target.value)} /></label>
        <button className="icon-btn" aria-label="Día siguiente" onClick={() => setDay(addDays(day, 1))}><Icon name="next" /></button>
      </div>
      {entries && <>
        {day === isoDay() && <GoalHint />}
        <Summary entries={entries} goal={data!.goal} anyGoal={data!.anyGoal} />
        {SLOT_LIST.map(([slot, name]) => {
          const mine = entries.filter((e) => e.slot === slot)
          return (
            <section className="card slot" key={slot}>
              <div className="split">
                <h2>{name}</h2>
                <span className="muted">{mine.length > 0 && kcalText(total(mine).sum.kcal)}</span>
                <button className="icon-btn" aria-label={`Opciones de ${name}`} onClick={() => setMenu(slot)}><Icon name="more" /></button>
              </div>
              {mine.map((e) => (
                <button className="entry" key={e.id} onClick={() => setEditing(e)}>
                  <span className="grow"><b>{e.name}</b><small>{amountText(e)}</small></span><span>{kcalText((e.per.kcal * e.grams) / 100)}</span>
                </button>
              ))}
              <Link className="btn" to={`/alimentacion/agregar?dia=${day}&comida=${slot}`}><Icon name="plus" size={20} />Agregar</Link>
            </section>
          )
        })}
      </>}
      {editing && <EditEntry entry={editing} onClose={() => setEditing(undefined)} />}
      {menu && (
        <Sheet title={SLOTS[menu]} onClose={() => setMenu(undefined)}>
          <MenuItem icon="copy" onClick={() => { setCopying(menu); setMenu(undefined) }}>Copiar de otro día</MenuItem>
          <MenuItem icon="star" disabled={!entries?.some((e) => e.slot === menu)} onClick={() => go('/alimentacion/comidas/nueva', { state: {
            items: entries!.filter((e) => e.slot === menu).map(({ foodId, name, per, base, qty, unit, grams }) => ({ foodId, name, per, base, qty, unit, grams })),
          } })}>Guardar como «Mi comida»</MenuItem>
        </Sheet>
      )}
      {copying && <CopySheet day={day} slot={copying} onClose={() => setCopying(undefined)} />}
    </>
  )
}

function Summary({ entries, goal, anyGoal }: { entries: MealEntry[]; goal?: NutritionGoal; anyGoal: boolean }) {
  const [open, setOpen] = useState(false)
  const { sum, missing } = total(entries)
  const left = goal && goal.kcal - Math.round(sum.kcal)
  return (
    <section className="card summary">
      <div className="split">
        <p><strong className="big-number">{fmtNum(Math.round(sum.kcal))}</strong> <span className="muted">{goal ? `de ${fmtNum(goal.kcal)} kcal` : 'kcal'}</span></p>
        <Link className="btn small" to="/alimentacion/meta">{anyGoal ? 'Mi meta' : 'Calcular meta'}</Link>
      </div>
      {goal && <><Bar value={sum.kcal} goal={goal.kcal} label="Calorías" />
        <p className="muted">{left! >= 0 ? `Quedan ${fmtNum(left!)} kcal` : `${fmtNum(-left!)} kcal por encima de la meta`}</p></>}
      <div className="macros">
        {MACROS.map((k) => (
          <div key={k}><small>{NUTRIENTS[k].name}</small><strong>{fmtNum(Math.round(sum[k]))}<small>{goal ? ` / ${fmtNum(goal[k])}` : ''} g</small></strong>
            {goal && <Bar value={sum[k]} goal={goal[k]} label={NUTRIENTS[k].name} />}</div>
        ))}
      </div>
      {entries.length > 0 && <button className="btn ghost small" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Ocultar detalle' : 'Ver detalle'}</button>}
      {open && entries.length > 0 && <><NutrientTable values={sum} missing={missing} />
        {missing.size > 0 && <p className="note">* Total parcial: algún alimento no trae ese dato.</p>}</>}
    </section>
  )
}

function EditEntry({ entry, onClose }: { entry: MealEntry; onClose: () => void }) {
  const foods = useFoods()
  const [slot, setSlot] = useState(entry.slot)
  // Si el alimento ya no está en la base, se puede editar con lo que guardó el diario.
  const food = foods.get(entry.foodId) ?? {
    id: entry.foodId, name: entry.name, originalName: entry.name, brand: '', source: 'Diario', base: entry.base, per: entry.per,
    units: entry.unit === entry.base ? [] : [{ name: entry.unit, grams: entry.grams / entry.qty }], custom: false, archived: false, favorite: false, es: '', en: '', rank: 0,
  }
  return (
    <AmountSheet food={food} initial={entry} okLabel="Guardar" onClose={onClose}
      onSave={async ({ qty, unit, grams }) => { await updateEntry(entry.id, { qty, unit, grams, slot }); onClose() }}>
      <Chips options={SLOT_LIST} value={[slot]} onToggle={setSlot} />
      <button type="button" className="btn danger-text" onClick={async () => { await db.mealEntries.delete(entry.id); onClose() }}><Icon name="trash" size={20} />Quitar del diario</button>
    </AmountSheet>
  )
}

function CopySheet({ day, slot, onClose }: { day: string; slot: Slot; onClose: () => void }) {
  const options = useLiveQuery(async () => {
    const out: { date: string; slot: Slot; items: MealEntry[] }[] = []
    for (const date of await daysWithEntries(day)) {
      const by = Map.groupBy(await dayEntries(date), (e) => e.slot)
      for (const s of [slot, ...SLOT_LIST.map((x) => x[0]).filter((x) => x !== slot)]) if (by.has(s)) out.push({ date, slot: s, items: by.get(s)! })
    }
    return out.sort((a, b) => Number(b.slot === slot) - Number(a.slot === slot))
  }, [day, slot])
  return (
    <Sheet title={`Copiar a ${SLOTS[slot]}`} onClose={onClose}>
      {options?.map((o) => (
        <button className="item copy" key={o.date + o.slot} onClick={async () => { await addEntries(day, slot, o.items); onClose() }}>
          <span className="grow"><b>{SLOTS[o.slot]} · {dayName(o.date)}</b><small>{o.items.map((i) => i.name).join(', ')}</small></span><span>{kcalText(total(o.items).sum.kcal)}</span>
        </button>
      ))}
      {options?.length === 0 && <Empty>No hay comidas anotadas en los 90 días anteriores.</Empty>}
    </Sheet>
  )
}
