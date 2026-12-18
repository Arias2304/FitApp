import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { App } from './app/App'
import { listenBackButton } from './app/back'
import { startReminders } from './lib/reminders'
import { restoreRest } from './lib/rest'
import './styles/app.css'

// Pide al navegador que no borre los datos si falta espacio
void navigator.storage?.persist?.()
listenBackButton()
restoreRest()
startReminders()

createRoot(document.getElementById('root')!).render(
  <StrictMode><HashRouter><App /></HashRouter></StrictMode>,
)
