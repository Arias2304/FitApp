import { createContext, useContext } from 'react'
import type { Exercise } from '../data/catalog'

export const CatalogContext = createContext<Map<string, Exercise>>(new Map())
export const useCatalog = () => useContext(CatalogContext)
