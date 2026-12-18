import type { CustomFood, FoodOverride, FoodUnit, Nutrients } from '../db/types'
import { plain } from './catalog'
import { ES_NAMES, ES_WORDS, portionEs } from './foods.es'

type Row = [number, string, number, 0 | 1, number, number, number, number, number | null, number | null, number | null, number | null, [number, string, number][]]
export interface Food {
  id: string; name: string; originalName: string; brand: string; source: string
  base: 'g' | 'ml'; per: Nutrients; units: FoodUnit[]
  custom: boolean; archived: boolean; favorite: boolean
  /** Texto en español y en inglés, sin tildes, para buscar */
  es: string; en: string
  /** Orden base de los resultados: propios, traducidos, resto, y al final comida de marca o infantil */
  rank: number
}
const LAST = /Baby|Fast Foods|Restaurant|American Indian|Meals, Entrees/

function unitsOf(portions: Row[12]): FoodUnit[] {
  const units = new Map<string, number>()
  for (const [amount, label, grams] of portions) {
    const name = portionEs(label)
    if (!units.has(name)) units.set(name, grams / amount)
  }
  return [...units].map(([name, grams]) => ({ name, grams }))
}
let base: Promise<Food[]> | undefined
/** Carga el catálogo del USDA solo cuando se abre Alimentación. */
export const loadFoods = () => (base ??= import('./foods.json').then((m) => {
  const raw = (m.default ?? m) as unknown as { categories: string[]; foods: Row[] }
  return raw.foods.map((r): Food => {
    const original = r[1].replace(/ ?\(Includes foods for USDA's Food Distribution Program\)/, '')
    const es = ES_NAMES.get(r[0]), per: Nutrients = { kcal: r[4], protein: r[5], fat: r[6], carbs: r[7] }
    if (r[8] != null) per.fiber = r[8]
    if (r[9] != null) per.sugar = r[9]
    if (r[10] != null) per.satFat = r[10]
    if (r[11] != null) per.sodium = r[11]
    return {
      id: `usda:${r[0]}`, name: es ?? original, originalName: original, brand: '', source: r[3] ? 'USDA Foundation' : 'USDA SR Legacy',
      base: 'g', per, units: unitsOf(r[12]), custom: false, archived: false, favorite: false,
      es: es ? plain(es) : '', en: plain(r[1]), rank: es ? 1 : LAST.test(raw.categories[r[2]]) ? 3 : 2,
    }
  })
}))

export function buildFoods(usda: Food[], customs: CustomFood[], overrides: FoodOverride[]): Map<string, Food> {
  const map = new Map(usda.map((f) => [f.id, f]))
  for (const c of customs) {
    map.set(c.id, { ...c, originalName: c.name, source: 'Propio', custom: true, favorite: false, es: plain(`${c.name} ${c.brand}`), en: '', rank: 0 })
  }
  for (const o of overrides) {
    const f = map.get(o.foodId)
    if (!f) continue
    const name = o.nameEs?.trim()
    map.set(f.id, { ...f, favorite: !!o.favorite, ...(name && { name, es: plain(`${name} ${f.es}`), rank: Math.min(f.rank, 1) }) })
  }
  return map
}

const STOP = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'con', 'sin', 'en', 'y', 'a', 'al', 'o'])
/** Posibles singulares de una palabra en español */
const singulars = (w: string) => [w, ...(w.endsWith('s') ? [w.slice(0, -1)] : []), ...(w.endsWith('es') ? [w.slice(0, -2)] : []), ...(w.endsWith('ces') ? [w.slice(0, -3) + 'z'] : [])]
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function searchFoods(all: Iterable<Food>, text: string, limit = 60): Food[] {
  const words = plain(text).split(/[^a-z0-9%]+/).filter((w) => w && !STOP.has(w))
  if (!words.length) return []
  const tests = words.map((w) => {
    const forms = singulars(w)
    const english = forms.flatMap((f) => (Object.hasOwn(ES_WORDS, f) ? ES_WORDS[f] : []))
    // Las palabras inglesas cortas deben coincidir enteras: «ham» no es «hamburger».
    const en = new RegExp('\\b(?:' + [escape(w), ...english.map((e) => (e.length <= 4 ? `${escape(e)}s?\\b` : escape(e)))].join('|') + ')')
    const es = new RegExp('\\b(?:' + forms.map((f) => (f.length <= 3 && f !== w ? `${f}\\b` : escape(f))).join('|') + ')')
    return { es, en }
  })
  const found: [number, Food][] = []
  for (const f of all) {
    if (f.archived) continue
    const inEs = f.es !== '' && tests.every((t) => t.es.test(f.es))
    if (!inEs && !tests.every((t) => t.es.test(f.es) || t.en.test(f.en))) continue
    const first = inEs && f.es.search(tests[0].es) === 0
    found.push([(f.favorite ? -20 : 0) + f.rank * 10 + (first ? 0 : inEs ? 4 : 8) + Math.min(f.name.length, 200) / 100, f])
  }
  return found.sort((a, b) => a[0] - b[0]).slice(0, limit).map((x) => x[1])
}
