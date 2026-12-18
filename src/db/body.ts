import { FIELD_KEYS } from '../lib/body'
import { db } from './db'
import type { BodyField, BodyMeasurement } from './types'

export const allMeasurements = async () => (await db.bodyMeasurements.toArray()).sort((a, b) => a.id.localeCompare(b.id))

/** Cambia solo las medidas indicadas de ese día; undefined borra una. Un día sin medidas no se guarda. */
export const saveMeasurements = (day: string, patch: Partial<Record<BodyField, number | undefined>>) =>
  db.transaction('rw', db.bodyMeasurements, async () => {
    const row: BodyMeasurement = { ...(await db.bodyMeasurements.get(day)), ...patch, id: day, updatedAt: Date.now() }
    for (const k of FIELD_KEYS) if (row[k] == null) delete row[k]
    if (FIELD_KEYS.some((k) => row[k] != null)) await db.bodyMeasurements.put(row)
    else await db.bodyMeasurements.delete(day)
  })
