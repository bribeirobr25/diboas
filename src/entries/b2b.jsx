/**
 * B2B Subdomain Entry Point
 * Optimized bundle for b2b.diboas.com
 */

import React from 'react'
import ReactDOM from 'react-dom/client'
import { HelmetProvider } from 'react-helmet-async'

// B2B-specific imports only
import B2BPage from '../components/subdomains/B2BPage.jsx'
import ErrorBoundary from '../components/errorHandling/ErrorBoundary.jsx'
import { initializeSubdomainConfig } from '../config/subdomains.js'

// Initialize subdomain configuration
const subdomainConfig = initializeSubdomainConfig()

// B2B-specific minimal styling
import '../index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HelmetProvider>
      <ErrorBoundary>
        <B2BPage />
      </ErrorBoundary>
    </HelmetProvider>
  </React.StrictMode>,
)