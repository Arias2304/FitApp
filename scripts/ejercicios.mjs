// Trae free-exercise-db (Unlicense) al proyecto: src/data/exercises.json y public/exercises/*.webp
// Uso: node scripts/ejercicios.mjs [carpeta con el repositorio ya descargado]
// Sin carpeta, descarga lo necesario desde GitHub.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const REMOTE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/'
const local = process.argv[2]
const read = async (p) => {
  if (local) return readFile(path.join(local, p))
  const r = await fetch(REMOTE + p)
  if (!r.ok) throw new Error(`${r.status} ${p}`)
  return Buffer.from(await r.arrayBuffer())
}

const source = JSON.parse((await read('dist/exercises.json')).toString('utf8'))
const imgDir = path.join(ROOT, 'public', 'exercises')
await rm(imgDir, { recursive: true, force: true })
await mkdir(imgDir, { recursive: true })

let bytes = 0
const jobs = []
const out = source.map((e) => {
  if (!/^[\w.,'()-]+$/.test(e.id)) throw new Error(`id inesperado: ${e.id}`)
  const images = e.images.map((src, i) => {
    const name = `${e.id}-${i}.webp`
    jobs.push(async () => {
      const buf = await sharp(await read('exercises/' + src))
        .resize({ width: 640, withoutEnlargement: true }).webp({ quality: 68 }).toBuffer()
      bytes += buf.length
      await writeFile(path.join(imgDir, name), buf)
    })
    return name
  })
  const { id, name, level, mechanic, equipment, primaryMuscles, secondaryMuscles, instructions, category } = e
  return { id, name, level, mechanic, equipment, primaryMuscles, secondaryMuscles, instructions, category, images }
})
const total = jobs.length
await Promise.all(Array.from({ length: 8 }, async () => { while (jobs.length) await jobs.pop()() }))
await writeFile(path.join(ROOT, 'src', 'data', 'exercises.json'), JSON.stringify(out))
console.log(`${out.length} ejercicios, ${total} imágenes, ${(bytes / 1e6).toFixed(1)} MB`)
