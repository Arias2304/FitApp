import { useLiveQuery } from 'dexie-react-hooks'
import { createContext, use, useEffect, useMemo, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Header } from '../../components/ui'
import { buildFoods, type Food, loadFoods } from '../../data/foods'
import { db } from '../../db/db'

const FoodsContext = createContext<Map<string, Food>>(new Map())
export const useFoods = () => use(FoodsContext)

export function FoodLayout() {
  const [usda, setUsda] = useState<Food[]>()
  const [failed, setFailed] = useState(false)
  useEffect(() => { loadFoods().then(setUsda, () => setFailed(true)) }, [])
  const mine = useLiveQuery(async () => {
    const [customs, overrides] = await Promise.all([db.foods.toArray(), db.foodOverrides.toArray()])
    return { customs, overrides }
  })
  const foods = useMemo(() => usda && mine && buildFoods(usda, mine.customs, mine.overrides), [usda, mine])
  if (!foods) {
    return (
      <>
        <Header title="Alimentación" />
        <p className="empty" role="status">{failed ? 'No se pudo abrir la base de alimentos. Cierra la app y vuelve a abrirla.' : 'Abriendo alimentos…'}</p>
      </>
    )
  }
  return <FoodsContext value={foods}><Outlet /></FoodsContext>
}
