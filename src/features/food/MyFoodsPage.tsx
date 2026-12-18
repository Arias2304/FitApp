import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { Empty, FoodTabs, Header } from '../../components/ui'
import { db } from '../../db/db'
import { MealRow } from './AddFoodPage'
import { FoodRow } from './FoodPicker'
import { useFoods } from './foods'

export function MyFoodsPage() {
  const go = useNavigate()
  const foods = [...useFoods().values()].filter((f) => f.custom && !f.archived).sort((a, b) => a.name.localeCompare(b.name, 'es'))
  const meals = useLiveQuery(() => db.meals.orderBy('name').toArray())
  return (
    <>
      <Header title="Alimentación" />
      <FoodTabs />
      <div className="split section-head"><h2>Mis comidas</h2><Link className="btn small" to="/alimentacion/comidas/nueva"><Icon name="plus" size={18} />Nueva</Link></div>
      <div className="list">
        {meals?.map((m) => <MealRow key={m.id} meal={m} onClick={() => go(`/alimentacion/comidas/${m.id}`)} />)}
        {meals?.length === 0 && <Empty>Combinaciones que repites, para agregarlas con un toque.</Empty>}
      </div>
      <div className="split section-head"><h2>Mis alimentos</h2><Link className="btn small" to="/alimentacion/alimentos/nuevo"><Icon name="plus" size={18} />Nuevo</Link></div>
      <div className="list">
        {foods.map((f) => <FoodRow key={f.id} food={f} onClick={() => go(`/alimentacion/alimentos/${f.id}`)} />)}
        {!foods.length && <Empty>Alimentos con los datos de su etiqueta.</Empty>}
      </div>
    </>
  )
}
