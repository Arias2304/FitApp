import { Capacitor } from '@capacitor/core'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { DialogHost } from '../components/dialogs'
import { Icon } from '../components/Icon'
import { RestBar } from '../components/RestBar'
import { buildCatalog } from '../data/catalog'
import { db } from '../db/db'
import { ExerciseDetail } from '../features/gym/ExerciseDetail'
import { ExerciseForm } from '../features/gym/ExerciseForm'
import { ExercisesPage } from '../features/gym/ExercisesPage'
import { GymHome } from '../features/gym/GymHome'
import { HistoryPage } from '../features/gym/HistoryPage'
import { RoutineEditor } from '../features/gym/RoutineEditor'
import { WorkoutDetail } from '../features/gym/WorkoutDetail'
import { EditWorkout, LiveWorkout } from '../features/gym/WorkoutEditor'
import { ActivityForm } from '../features/agenda/ActivityForm'
import { AgendaPage } from '../features/agenda/AgendaPage'
import { AddFoodPage } from '../features/food/AddFoodPage'
import { CustomFoodForm } from '../features/food/CustomFoodForm'
import { DiaryPage } from '../features/food/DiaryPage'
import { FoodLayout } from '../features/food/foods'
import { GoalPage } from '../features/food/GoalPage'
import { MealEditor } from '../features/food/MealEditor'
import { MyFoodsPage } from '../features/food/MyFoodsPage'
import { WeekPage } from '../features/food/WeekPage'
import { BodyHistoryPage, BodyPage } from '../features/body/BodyPage'
import { FieldPage } from '../features/body/FieldPage'
import { MeasureForm } from '../features/body/MeasureForm'
import { SettingsPage } from '../features/settings/SettingsPage'
import { CatalogContext } from './catalog'

const TABS = [
  { to: '/gym', icon: 'gym', label: 'Gym' },
  { to: '/alimentacion', icon: 'food', label: 'Alimentación' },
  { to: '/medidas', icon: 'body', label: 'Medidas' },
  { to: '/agenda', icon: 'agenda', label: 'Agenda' },
] as const

function UpdateNotice() {
  const [update, setUpdate] = useState<(() => void) | null>(null)
  useEffect(() => {
    if (Capacitor.isNativePlatform() || !import.meta.env.PROD) return
    void import('virtual:pwa-register').then(({ registerSW }) => {
      const run = registerSW({ onNeedRefresh: () => setUpdate(() => () => void run(true)) })
    })
  }, [])
  if (!update) return null
  return <div className="notice"><span>Hay una versión nueva.</span><button className="btn small" onClick={update}>Actualizar</button></div>
}

export function App() {
  const extra = useLiveQuery(async () => {
    const [customs, overrides] = await Promise.all([db.customExercises.toArray(), db.exerciseOverrides.toArray()])
    return { customs, overrides }
  })
  const catalog = useMemo(() => extra && buildCatalog(extra.customs, extra.overrides), [extra])
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  if (!catalog) return null

  return (
    <CatalogContext value={catalog}>
      <main>
        <UpdateNotice />
        <Routes>
          <Route path="/gym" element={<GymHome />} />
          <Route path="/gym/ejercicios" element={<ExercisesPage />} />
          <Route path="/gym/ejercicios/nuevo" element={<ExerciseForm />} />
          <Route path="/gym/ejercicios/:id" element={<ExerciseDetail />} />
          <Route path="/gym/ejercicios/:id/editar" element={<ExerciseForm />} />
          <Route path="/gym/rutinas/:id" element={<RoutineEditor />} />
          <Route path="/gym/entreno" element={<LiveWorkout />} />
          <Route path="/gym/historial" element={<HistoryPage />} />
          <Route path="/gym/historial/:id" element={<WorkoutDetail />} />
          <Route path="/gym/historial/:id/editar" element={<EditWorkout />} />
          <Route path="/alimentacion" element={<FoodLayout />}>
            <Route index element={<DiaryPage />} />
            <Route path="agregar" element={<AddFoodPage />} />
            <Route path="mis-alimentos" element={<MyFoodsPage />} />
            <Route path="alimentos/:id" element={<CustomFoodForm />} />
            <Route path="comidas/:id" element={<MealEditor />} />
            <Route path="meta" element={<GoalPage />} />
            <Route path="semana" element={<WeekPage />} />
          </Route>
          <Route path="/medidas" element={<BodyPage />} />
          <Route path="/medidas/historial" element={<BodyHistoryPage />} />
          <Route path="/medidas/registrar" element={<MeasureForm />} />
          <Route path="/medidas/ver/:field" element={<FieldPage />} />
          <Route path="/agenda" element={<AgendaPage />} />
          <Route path="/agenda/actividad/:id" element={<ActivityForm />} />
          <Route path="/ajustes" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/gym" replace />} />
        </Routes>
      </main>
      <RestBar />
      <nav className="tabs" aria-label="Secciones">
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to}><Icon name={t.icon} /><span>{t.label}</span></NavLink>
        ))}
      </nav>
      <DialogHost />
    </CatalogContext>
  )
}
