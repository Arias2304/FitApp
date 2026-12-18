export type Muscle =
  | 'abdominals' | 'abductors' | 'adductors' | 'biceps' | 'calves' | 'chest' | 'forearms' | 'glutes'
  | 'hamstrings' | 'lats' | 'lower back' | 'middle back' | 'neck' | 'quadriceps' | 'shoulders' | 'traps' | 'triceps'
export type SetType = 'warmup' | 'normal' | 'drop' | 'failure'
/** Qué se anota en cada serie */
export type Track = 'weight' | 'reps' | 'time'

export interface SetValues { kg?: number; reps?: number; sec?: number }

export interface CustomExercise {
  id: string; name: string
  primaryMuscles: Muscle[]; secondaryMuscles: Muscle[]
  equipment: string; category: string; instructions: string[]
  track: Track; archived: boolean; updatedAt: number
}
/** Lo que la persona cambia de un ejercicio; el catálogo nunca se modifica. */
export interface ExerciseOverride {
  exerciseId: string; nameEs?: string; instructionsEs?: string; notes?: string
  restSec?: number; track?: Track; updatedAt: number
}
export interface RoutineSet extends SetValues { type: SetType }
export interface RoutineItem {
  id: string; exerciseId: string
  /** Los ejercicios seguidos con el mismo valor forman una superserie */
  superset?: string
  restSec?: number; sets: RoutineSet[]
}
export interface Routine {
  id: string; name: string; notes: string; order: number; items: RoutineItem[]; updatedAt: number
}
export interface Workout {
  id: string; routineId?: string; name: string; notes: string
  status: 'active' | 'done'; startedAt: number; endedAt?: number; updatedAt: number
}
export interface WorkoutExercise {
  id: string; workoutId: string; exerciseId: string; order: number
  superset?: string; restSec?: number
}
export interface SetRow extends SetValues {
  id: string; workoutId: string; workoutExerciseId: string; exerciseId: string
  order: number; type: SetType
  /** Solo existe si la serie está hecha; así el índice contiene únicamente series hechas */
  completedAt?: number
}
export interface Nutrients {
  kcal: number; protein: number; fat: number; carbs: number
  /** Si faltan, la fuente no los publica: nunca se toman como cero */
  fiber?: number; sugar?: number; satFat?: number; sodium?: number
}
export type Slot = 'breakfast' | 'lunch' | 'dinner' | 'snack'
export interface FoodUnit { name: string; grams: number }
/** Alimento propio. Los valores son por 100 g (o 100 ml). */
export interface CustomFood {
  id: string; name: string; brand: string; base: 'g' | 'ml'; per: Nutrients; units: FoodUnit[]
  archived: boolean; updatedAt: number
}
export interface FoodOverride { foodId: string; nameEs?: string; favorite?: boolean; updatedAt: number }
/** Cantidad de un alimento, con sus valores por 100 g de ese momento */
export interface Amount {
  foodId: string; name: string; per: Nutrients; base: 'g' | 'ml'
  qty: number; unit: string; grams: number
}
export interface Meal { id: string; name: string; items: Amount[]; updatedAt: number }
/** date es el día local, AAAA-MM-DD */
export interface MealEntry extends Amount { id: string; date: string; slot: Slot; createdAt: number; updatedAt: number }
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'high' | 'extreme'
export type Aim = 'lose' | 'keep' | 'gain'
/** Rige desde su fecha (que es también el id) hasta la siguiente meta */
export interface NutritionGoal {
  id: string; kcal: number; protein: number; fat: number; carbs: number
  activity?: ActivityLevel; aim?: Aim; adjust?: number
  /** Peso con el que se calculó */
  kg?: number; updatedAt: number
}
/** Peso en kg, grasa en % y el resto en cm. L y R son izquierda y derecha. */
export type BodyField =
  | 'weightKg' | 'fatPct' | 'neck' | 'shoulders' | 'chest' | 'waist' | 'abdomen' | 'hips'
  | 'bicepsL' | 'bicepsR' | 'forearmL' | 'forearmR' | 'thighL' | 'thighR' | 'calfL' | 'calfR'
/** Una fila por día; el id es la fecha */
export interface BodyMeasurement extends Partial<Record<BodyField, number>> { id: string; updatedAt: number }
export type ActivityCategory = 'training' | 'food' | 'health' | 'work' | 'personal' | 'other'
/** days: 0 es lunes. day: día del mes elegido, aunque algún mes no lo tenga. */
export type Repeat = { type: 'daily' } | { type: 'weekly'; days: number[] } | { type: 'monthly' | 'yearly'; day: number }
export interface ActivityDetails {
  title: string; category: ActivityCategory; notes: string
  /** Día local, AAAA-MM-DD */
  date: string
  /** HH:MM. Sin inicio, dura todo el día; un fin menor que el inicio es del día siguiente */
  start?: string; end?: string
  /** Minutos antes; sin valor, no avisa. remindTime es la hora del aviso si dura todo el día */
  remind?: number; remindTime?: string
  routineId?: string
}
export interface Activity extends ActivityDetails { id: string; repeat?: Repeat; until?: string; updatedAt: number }
/** Lo que cambia en un día concreto de una actividad. El id es «actividad|día». */
export interface ActivityDay {
  id: string; activityId: string; date: string
  done?: boolean; cancelled?: boolean; change?: ActivityDetails; updatedAt: number
}
export interface Profile { id: 'me'; sex?: 'male' | 'female'; birthDate?: string; heightCm?: number; updatedAt: number }
export interface Settings {
  id: 'app'; restSec: number; autoRest: boolean; sound: boolean; vibrate: boolean
  notify: boolean; keepAwake: boolean; lastBackupAt?: number; updatedAt: number
}
