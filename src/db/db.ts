import Dexie, { type EntityTable } from 'dexie'
import type {
  Activity, ActivityDay, BodyMeasurement, CustomExercise, CustomFood, ExerciseOverride, FoodOverride, Meal, MealEntry, NutritionGoal, Profile, Routine, SetRow, Settings, Workout, WorkoutExercise,
} from './types'

export const DEFAULT_SETTINGS: Settings = {
  id: 'app', restSec: 90, autoRest: true, sound: true, vibrate: true, notify: true, keepAwake: true, updatedAt: 0,
}

export class AppDB extends Dexie {
  customExercises!: EntityTable<CustomExercise, 'id'>
  exerciseOverrides!: EntityTable<ExerciseOverride, 'exerciseId'>
  routines!: EntityTable<Routine, 'id'>
  workouts!: EntityTable<Workout, 'id'>
  workoutExercises!: EntityTable<WorkoutExercise, 'id'>
  sets!: EntityTable<SetRow, 'id'>
  profile!: EntityTable<Profile, 'id'>
  settings!: EntityTable<Settings, 'id'>
  foods!: EntityTable<CustomFood, 'id'>
  foodOverrides!: EntityTable<FoodOverride, 'foodId'>
  meals!: EntityTable<Meal, 'id'>
  mealEntries!: EntityTable<MealEntry, 'id'>
  nutritionGoals!: EntityTable<NutritionGoal, 'id'>
  bodyMeasurements!: EntityTable<BodyMeasurement, 'id'>
  activities!: EntityTable<Activity, 'id'>
  activityDays!: EntityTable<ActivityDay, 'id'>

  constructor(name = 'gym-y-calendario') {
    super(name)
    this.version(1).stores({
      customExercises: 'id',
      exerciseOverrides: 'exerciseId',
      routines: 'id, order',
      workouts: 'id, status, startedAt',
      workoutExercises: 'id, workoutId, exerciseId',
      sets: 'id, workoutId, workoutExerciseId, [exerciseId+completedAt], completedAt',
      profile: 'id',
      settings: 'id',
    })
    this.version(2).stores({
      foods: 'id',
      foodOverrides: 'foodId',
      meals: 'id, name',
      mealEntries: 'id, date, foodId, updatedAt',
      nutritionGoals: 'id',
      bodyMeasurements: 'id',
    })
    this.version(3).stores({ activities: 'id', activityDays: 'id, activityId' })
    // Para agregar tablas: this.version(4).stores({ ... }) solo con las nuevas. Dexie conserva las anteriores.
    // Al agregarlas, incluirlas también en db/backup.ts.
  }
}
export const db = new AppDB()
export const newId = () => crypto.randomUUID()

export const getSettings = async () => ({ ...DEFAULT_SETTINGS, ...(await db.settings.get('app')) })
export const saveSettings = (patch: Partial<Settings>) =>
  db.transaction('rw', db.settings, async () => {
    await db.settings.put({ ...(await getSettings()), ...patch, updatedAt: Date.now() })
  })
export const saveOverride = (exerciseId: string, patch: Partial<ExerciseOverride>) =>
  db.transaction('rw', db.exerciseOverrides, async () => {
    const old = await db.exerciseOverrides.get(exerciseId)
    await db.exerciseOverrides.put({ ...old, ...patch, exerciseId, updatedAt: Date.now() })
  })
