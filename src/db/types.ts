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
export interface Profile { id: 'me'; sex?: 'male' | 'female'; birthDate?: string; heightCm?: number; updatedAt: number }
export interface Settings {
  id: 'app'; restSec: number; autoRest: boolean; sound: boolean; vibrate: boolean
  notify: boolean; keepAwake: boolean; lastBackupAt?: number; updatedAt: number
}
