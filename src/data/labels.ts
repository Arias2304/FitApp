import type { Muscle, SetType, Track } from '../db/types'

export const MUSCLES: Record<Muscle, string> = {
  chest: 'Pecho', shoulders: 'Hombros', triceps: 'Tríceps', biceps: 'Bíceps', forearms: 'Antebrazos',
  lats: 'Dorsales', 'middle back': 'Espalda media', 'lower back': 'Espalda baja', traps: 'Trapecios',
  abdominals: 'Abdominales', quadriceps: 'Cuádriceps', hamstrings: 'Isquiotibiales', glutes: 'Glúteos',
  calves: 'Pantorrillas', adductors: 'Aductores', abductors: 'Abductores', neck: 'Cuello',
}
export const MUSCLE_KEYS = Object.keys(MUSCLES) as Muscle[]

export const EQUIPMENT: Record<string, string> = {
  barbell: 'Barra', dumbbell: 'Mancuernas', machine: 'Máquina', cable: 'Polea', 'body only': 'Peso corporal',
  kettlebells: 'Pesas rusas', 'e-z curl bar': 'Barra Z', bands: 'Bandas elásticas',
  'medicine ball': 'Balón medicinal', 'exercise ball': 'Pelota de ejercicio', 'foam roll': 'Rodillo de espuma', other: 'Otro',
}
export const CATEGORIES: Record<string, string> = {
  strength: 'Fuerza', powerlifting: 'Powerlifting', 'olympic weightlifting': 'Halterofilia', strongman: 'Strongman',
  plyometrics: 'Pliometría', cardio: 'Cardio', stretching: 'Estiramiento',
}
export const LEVELS: Record<string, string> = { beginner: 'Principiante', intermediate: 'Intermedio', expert: 'Avanzado' }
export const TRACKS: Record<Track, string> = { weight: 'Peso y repeticiones', reps: 'Solo repeticiones', time: 'Tiempo' }
export const SET_TYPES: Record<SetType, { name: string; short: string }> = {
  normal: { name: 'Normal', short: '' },
  warmup: { name: 'Calentamiento', short: 'C' },
  drop: { name: 'Drop set', short: 'D' },
  failure: { name: 'Al fallo', short: 'F' },
}
