/**
 * Learning Center Subdomain Entry Point
 * Optimized bundle for learn.diboas.com
 */

import React from 'react'
import ReactDOM from 'react-dom/client'
import { HelmetProvider } from 'react-helmet-async'

// Learn-specific imports only
import LearnPage from '../components/subdomains/LearnPage.jsx'
import ErrorBoundary from '../components/errorHandling/ErrorBoundary.jsx'
import { initializeSubdomainConfig } from '../config/subdomains.js'

// Initialize subdomain configuration
const subdomainConfig = initializeSubdomainConfig()

// Learn-specific styling
import '../index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HelmetProvider>
      <ErrorBoundary>
        <LearnPage />
      </ErrorBoundary>
    </HelmetProvider>
  </React.StrictMode>,
)