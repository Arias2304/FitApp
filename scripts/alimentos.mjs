// Trae FoodData Central (USDA, dominio público) a src/data/foods.json: solo Foundation y SR Legacy.
// Uso: node scripts/alimentos.mjs [carpeta con los dos JSON ya descargados]
// Sin carpeta, los descarga del USDA. Los valores son por 100 g, tal como los publica la fuente.
import { execFileSync } from 'node:child_process'
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const BASE = 'https://fdc.nal.usda.gov/fdc-datasets/'
const ZIPS = ['FoodData_Central_foundation_food_json_2026-10-29.zip', 'FoodData_Central_sr_legacy_food_json_2018-04.zip']

async function download() {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'usda-'))
  for (const z of ZIPS) {
    const r = await fetch(BASE + z)
    if (!r.ok) throw new Error(`${r.status} ${z}`)
    await writeFile(path.join(dir, z), Buffer.from(await r.arrayBuffer()))
    execFileSync('tar', ['-xf', z], { cwd: dir })
  }
  return dir
}
const given = process.argv[2]
const dir = given ?? await download()
const files = (await readdir(dir, { recursive: true })).filter((f) => f.endsWith('.json'))
const load = async (kind) => Object.values(JSON.parse(await readFile(path.join(dir, files.find((f) => f.includes(kind))), 'utf8')))[0]

// Identificadores de nutriente del USDA, en orden de preferencia.
const NUTRIENTS = [
  [1008, 2048, 2047], // energía (kcal)
  [1003], // proteína
  [1004, 1085], // grasa
  [1005, 1050], // carbohidratos
  [1079, 2033], // fibra
  [2000, 1063], // azúcares
  [1258], // grasa saturada
  [1093], // sodio (mg)
]
const round = (n) => Math.round(n * 100) / 100
const categories = []
let skipped = 0
const rows = []
for (const [kind, foundation] of [['foundation', 1], ['sr_legacy', 0]]) {
  for (const f of await load(kind)) {
    const by = new Map((f.foodNutrients ?? []).filter((n) => n.amount != null).map((n) => [n.nutrient.id, n.amount]))
    const values = NUTRIENTS.map((ids) => { const id = ids.find((i) => by.has(i)); return id ? round(Math.max(0, by.get(id))) : null })
    // Sin calorías o algún macro no sirve para el diario: se omite en vez de completar el dato.
    if (values.slice(0, 4).includes(null)) { skipped++; continue }
    const cat = f.foodCategory?.description ?? ''
    if (!categories.includes(cat)) categories.push(cat)
    const portions = [], seen = new Set()
    for (const p of [...(f.foodPortions ?? [])].sort((a, b) => a.sequenceNumber - b.sequenceNumber)) {
      const unit = p.measureUnit?.name && p.measureUnit.name !== 'undetermined' ? p.measureUnit.name : ''
      const label = [unit, p.modifier].filter(Boolean).join(', ').trim()
      const amount = p.amount ?? p.value ?? 1, key = `${amount} ${label}`
      if (!label || label === 'RACC' || !(p.gramWeight > 0) || !(amount > 0) || seen.has(key)) continue
      seen.add(key)
      portions.push([amount, label, round(p.gramWeight)])
    }
    rows.push([f.fdcId, f.description.trim(), categories.indexOf(cat), foundation, ...values, portions])
  }
}
await writeFile(path.join(ROOT, 'src', 'data', 'foods.json'), JSON.stringify({ categories, foods: rows }))
if (!given) await rm(dir, { recursive: true, force: true })
console.log(`${rows.length} alimentos; ${skipped} omitidos por no traer calorías y macros completos`)
