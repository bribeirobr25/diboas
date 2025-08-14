/**
 * DApp Subdomain Entry Point
 * Full app routing for dapp.diboas.com (production) and /app/* routes (development)
 */

import React from 'react'
import ReactDOM from 'react-dom/client'
import '../index.css'
import App from '../App.jsx'
import { realTimeMonitoring } from '../utils/seoMonitoring.js'
import { initializeConsoleManagement, logAppEvent } from '../utils/consoleUtils.js'

// Initialize console management (filters browser extension warnings)
initializeConsoleManagement()

// Initialize SEO monitoring for dapp subdomain
if (typeof window !== 'undefined') {
  realTimeMonitoring.start()
  logAppEvent('DApp Subdomain Starting', { 
    timestamp: new Date().toISOString(),
    subdomain: 'dapp',
    environment: import.meta.env.MODE
  })
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)