import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { Empty, Header } from '../../components/ui'
import { db } from '../../db/db'
import { addEntries, refresh } from '../../db/food'
import type { Amount, Meal, Slot } from '../../db/types'
import { isoDay, plural } from '../../lib/format'
import { SLOTS, total } from '../../lib/nutrition'
import { AmountSheet, kcalText } from './AmountSheet'
import { dayName } from './DiaryPage'
import { FoodPicker } from './FoodPicker'
import { useFoods } from './foods'

export const MealRow = ({ meal, onClick }: { meal: Meal; onClick: () => void }) => {
  const foods = useFoods()
  const items = meal.items.map((i) => refresh(i, foods))
  return (
    <button className="item copy" onClick={onClick}>
      <span className="grow"><b>{meal.name}</b><small>{items.map((i) => i.name).join(', ')}</small></span><span>{kcalText(total(items).sum.kcal)}</span>
    </button>
  )
}

export function AddFoodPage() {
  const foods = useFoods()
  const go = useNavigate()
  const [params] = useSearchParams()
  const day = /^\d{4}-\d\d-\d\d$/.test(params.get('dia') ?? '') ? params.get('dia')! : isoDay()
  const asked = params.get('comida') ?? ''
  const slot: Slot = Object.hasOwn(SLOTS, asked) ? (asked as Slot) : 'snack'
  const [pickedId, setPicked] = useState<string>()
  const [added, setAdded] = useState<{ count: number; last: string }>()
  const meals = useLiveQuery(() => db.meals.orderBy('name').toArray())
  const picked = pickedId ? foods.get(pickedId) : undefined
  const add = async (items: Amount[], name: string) => {
    await addEntries(day, slot, items)
    setPicked(undefined)
    setAdded((a) => ({ count: (a?.count ?? 0) + items.length, last: name }))
  }
  return (
    <>
      <Header title={SLOTS[slot]} back={`/alimentacion${day === isoDay() ? '' : `?dia=${day}`}`} />
      <p className="muted lead">{dayName(day)}</p>
      <FoodPicker onPick={(f) => setPicked(f.id)} meals={
        <div className="list">
          {meals?.map((m) => <MealRow key={m.id} meal={m} onClick={() => void add(m.items.map((i) => refresh(i, foods)), m.name)} />)}
          {meals?.length === 0 && <Empty>Guarda aquí combinaciones que repites, como «Desayuno de siempre».</Empty>}
          <Link className="btn" to="/alimentacion/comidas/nueva"><Icon name="plus" size={20} />Crear comida</Link>
        </div>
      } />
      {added && (
        <div className="added" role="status">
          <span className="grow"><b>{added.last}</b><small>{plural(added.count, 'alimento agregado', 'alimentos agregados')}</small></span>
          <button className="btn" onClick={() => go(`/alimentacion${day === isoDay() ? '' : `?dia=${day}`}`, { replace: true })}>Listo</button>
        </div>
      )}
      {picked && <AmountSheet key={picked.id} food={picked} okLabel="Agregar" onClose={() => setPicked(undefined)} onSave={(a) => void add([a], a.name)} />}
    </>
  )
}
