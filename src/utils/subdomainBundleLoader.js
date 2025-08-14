/**
 * Subdomain-aware Bundle Loader
 * Optimizes JavaScript loading by only loading necessary chunks per subdomain
 */

import { detectCurrentSubdomain, SUBDOMAINS } from '../config/subdomains.js'
import logger from './logger'

/**
 * Subdomain bundle configurations
 * Maps each subdomain to its required chunks and dependencies
 */
const SUBDOMAIN_BUNDLES = {
  [SUBDOMAINS.WWW]: {
    critical: ['landing-page', 'auth-page'],
    secondary: ['vendor-react-core', 'vendor-react-dom', 'ui-kit'],
    lazy: ['seo-utils'],
    exclude: ['dapp-core', 'transaction-', 'financial-core']
  },
  
  [SUBDOMAINS.DAPP]: {
    critical: ['dapp-core', 'transaction-components', 'financial-core'],
    secondary: [
      'vendor-react-core', 'vendor-react-dom', 'vendor-react-router',
      'transaction-forms', 'transaction-hooks', 'ui-kit'
    ],
    lazy: [
      'transaction-history', 'performance', 'security',
      'integration-manager', 'payment-core'
    ],
    exclude: ['landing-page', 'b2b-page', 'docs-page', 'learn-page', 'investor-page', 'partners-page']
  },
  
  [SUBDOMAINS.B2B]: {
    critical: ['b2b-page'],
    secondary: ['vendor-react-core', 'vendor-react-dom', 'ui-kit'],
    lazy: ['payment-providers', 'integration-adapters'],
    exclude: ['dapp-core', 'transaction-', 'docs-page', 'learn-page', 'investor-page', 'partners-page']
  },
  
  [SUBDOMAINS.DOCS]: {
    critical: ['docs-page'],
    secondary: ['vendor-react-core', 'vendor-react-dom', 'ui-kit'],
    lazy: ['debug'],
    exclude: ['dapp-core', 'transaction-', 'financial-core', 'b2b-page', 'learn-page', 'investor-page', 'partners-page']
  },
  
  [SUBDOMAINS.LEARN]: {
    critical: ['learn-page'],
    secondary: ['vendor-react-core', 'vendor-react-dom', 'ui-kit'],
    lazy: ['seo-utils', 'accessibility'],
    exclude: ['dapp-core', 'transaction-', 'financial-core', 'b2b-page', 'docs-page', 'investor-page', 'partners-page']
  },
  
  [SUBDOMAINS.INVESTOR]: {
    critical: ['investor-page'],
    secondary: ['vendor-react-core', 'vendor-react-dom', 'ui-kit'],
    lazy: ['vendor-datetime', 'seo-utils'],
    exclude: ['dapp-core', 'transaction-', 'financial-core', 'b2b-page', 'docs-page', 'learn-page', 'partners-page']
  },
  
  [SUBDOMAINS.PARTNERS]: {
    critical: ['partners-page'],
    secondary: ['vendor-react-core', 'vendor-react-dom', 'ui-kit', 'vendor-forms'],
    lazy: ['integration-providers'],
    exclude: ['dapp-core', 'transaction-', 'financial-core', 'b2b-page', 'docs-page', 'learn-page', 'investor-page']
  }
}

/**
 * Performance budgets per subdomain (in KB)
 */
const PERFORMANCE_BUDGETS = {
  [SUBDOMAINS.WWW]: { initial: 400, total: 800 },
  [SUBDOMAINS.DAPP]: { initial: 300, total: 1200 },
  [SUBDOMAINS.B2B]: { initial: 350, total: 700 },
  [SUBDOMAINS.DOCS]: { initial: 200, total: 500 },
  [SUBDOMAINS.LEARN]: { initial: 250, total: 600 },
  [SUBDOMAINS.INVESTOR]: { initial: 200, total: 500 },
  [SUBDOMAINS.PARTNERS]: { initial: 300, total: 700 }
}

/**
 * Initialize subdomain-specific bundle loading
 */
export const initializeSubdomainBundleLoader = () => {
  const currentSubdomain = detectCurrentSubdomain()
  const bundleConfig = SUBDOMAIN_BUNDLES[currentSubdomain]
  
  if (!bundleConfig) {
    logger.warn(`No bundle configuration found for subdomain: ${currentSubdomain}`)
    return
  }
  
  logger.info(`Initializing bundle loader for subdomain: ${currentSubdomain}`)
  
  // Skip preloading if disabled via environment variable
  if (import.meta.env.VITE_DISABLE_BUNDLE_PRELOAD === 'true') {
    logger.debug('Bundle preloading disabled via environment variable')
    return
  }
  
  // Preload critical chunks
  preloadChunks(bundleConfig.critical, 'critical')
  
  // Preload secondary chunks with delay
  setTimeout(() => {
    preloadChunks(bundleConfig.secondary, 'secondary')
  }, 1000)
  
  // Setup lazy loading for non-critical chunks
  setupLazyChunkLoading(bundleConfig.lazy)
  
  // Monitor performance budget
  monitorPerformanceBudget(currentSubdomain)
}

/**
 * Preload specific chunks
 */
const preloadChunks = (chunkPatterns, priority) => {
  if (!chunkPatterns || !Array.isArray(chunkPatterns)) return
  
  chunkPatterns.forEach(pattern => {
    // Create link preload for chunks matching pattern
    const link = document.createElement('link')
    link.rel = 'modulepreload'
    link.as = 'script'
    link.crossOrigin = 'anonymous'
    
    // In production, chunk names will have hashes
    // This is a simplified example - in practice, you'd need to know actual chunk names
    link.href = `/chunks/${pattern}-[hash].js`
    
    document.head.appendChild(link)
    logger.debug(`Preloading ${priority} chunk: ${pattern}`)
  })
}

/**
 * Setup lazy loading for non-critical chunks
 */
const setupLazyChunkLoading = (lazyChunks) => {
  if (!lazyChunks || !Array.isArray(lazyChunks)) return
  
  // Use Intersection Observer to lazy load chunks when needed
  const lazyLoadObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const chunkName = entry.target.dataset.chunk
        if (chunkName && lazyChunks.some(pattern => chunkName.includes(pattern))) {
          loadChunkOnDemand(chunkName)
          lazyLoadObserver.unobserve(entry.target)
        }
      }
    })
  }, {
    rootMargin: '100px' // Load chunks 100px before they're needed
  })
  
  // Observe elements that might need lazy chunks
  document.querySelectorAll('[data-chunk]').forEach(el => {
    lazyLoadObserver.observe(el)
  })
}

/**
 * Load chunk on demand
 */
const loadChunkOnDemand = async (chunkName) => {
  try {
    logger.debug(`Loading chunk on demand: ${chunkName}`)
    // Dynamic import would happen here in actual implementation
    // await import(`/chunks/${chunkName}-[hash].js`)
  } catch (error) {
    logger.error(`Failed to load chunk: ${chunkName}`, error)
  }
}

/**
 * Monitor performance budget compliance
 */
const monitorPerformanceBudget = (subdomain) => {
  const budget = PERFORMANCE_BUDGETS[subdomain]
  if (!budget) return
  
  // Monitor using Performance API
  if ('performance' in window && 'getEntriesByType' in performance) {
    const observer = new PerformanceObserver((list) => {
      let totalSize = 0
      
      list.getEntries().forEach(entry => {
        if (entry.name.includes('.js') || entry.name.includes('.css')) {
          totalSize += entry.transferSize || 0
        }
      })
      
      if (totalSize > budget.total * 1024) {
        logger.warn(`Performance budget exceeded for ${subdomain}: ${Math.round(totalSize/1024)}KB > ${budget.total}KB`)
      }
    })
    
    observer.observe({ entryTypes: ['resource'] })
  }
}

/**
 * Get bundle configuration for current subdomain
 */
export const getCurrentSubdomainBundleConfig = () => {
  const currentSubdomain = detectCurrentSubdomain()
  return SUBDOMAIN_BUNDLES[currentSubdomain] || SUBDOMAIN_BUNDLES[SUBDOMAINS.WWW]
}

/**
 * Check if chunk should be loaded for current subdomain
 */
export const shouldLoadChunk = (chunkName) => {
  const config = getCurrentSubdomainBundleConfig()
  
  // Check if chunk is explicitly excluded
  if (config.exclude && config.exclude.some(pattern => chunkName.includes(pattern))) {
    return false
  }
  
  // Check if chunk is in critical, secondary, or lazy lists
  const allAllowedChunks = [
    ...(config.critical || []),
    ...(config.secondary || []),
    ...(config.lazy || [])
  ]
  
  return allAllowedChunks.some(pattern => chunkName.includes(pattern)) || 
         chunkName.includes('vendor-') // Always allow vendor chunks
}

/**
 * Generate webpack-like chunk loading optimization
 */
export const generateChunkLoadingStrategy = () => {
  const currentSubdomain = detectCurrentSubdomain()
  const config = getCurrentSubdomainBundleConfig()
  
  return {
    subdomain: currentSubdomain,
    strategy: {
      // Preload critical chunks immediately
      preload: config.critical || [],
      
      // Prefetch secondary chunks after initial load
      prefetch: config.secondary || [],
      
      // Lazy load when needed
      lazy: config.lazy || [],
      
      // Never load these chunks
      exclude: config.exclude || []
    },
    performanceBudget: PERFORMANCE_BUDGETS[currentSubdomain] || PERFORMANCE_BUDGETS[SUBDOMAINS.WWW]
  }
}

export default {
  initializeSubdomainBundleLoader,
  getCurrentSubdomainBundleConfig,
  shouldLoadChunk,
  generateChunkLoadingStrategy
}