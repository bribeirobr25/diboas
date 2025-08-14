import logger from '../utils/logger.js'

/**
 * Subdomain Configuration for diBoaS Platform
 * Implements subdomain-based architecture for better security, performance, and SEO
 */

/**
 * Subdomain types and their purposes
 * Updated architecture with security-first approach
 */
export const SUBDOMAINS = {
  WWW: 'www',           // Marketing and landing pages
  DAPP: 'dapp',         // Main application (decentralized app)
  B2B: 'b2b',           // Business-to-business platform
  API: 'api',           // API endpoints
  DOCS: 'docs',         // Documentation
  LEARN: 'learn',       // Learning center
  INVESTOR: 'investor', // Investor relations
  PARTNERS: 'partners', // Partner portal
  CDN: 'cdn',           // Content delivery
  WS: 'ws',             // WebSocket connections
  ADMIN: 'admin'        // Administrative interface (internal only)
}

/**
 * Domain configuration per environment
 */
const domainConfigs = {
  development: {
    baseDomain: 'localhost',
    port: 5173,
    protocol: 'http',
    subdomains: {
      [SUBDOMAINS.WWW]: 'localhost:5173',
      [SUBDOMAINS.DAPP]: 'localhost:5173',     // Same port in dev
      [SUBDOMAINS.B2B]: 'localhost:5173',      // Same port in dev
      [SUBDOMAINS.API]: 'localhost:3001',
      [SUBDOMAINS.DOCS]: 'localhost:5173',     // Same port in dev
      [SUBDOMAINS.LEARN]: 'localhost:5173',    // Same port in dev
      [SUBDOMAINS.INVESTOR]: 'localhost:5173', // Same port in dev
      [SUBDOMAINS.PARTNERS]: 'localhost:5173', // Same port in dev
      [SUBDOMAINS.CDN]: 'localhost:3001',
      [SUBDOMAINS.WS]: 'localhost:3001',
      [SUBDOMAINS.ADMIN]: 'localhost:5173'     // Same port in dev
    }
  },
  
  staging: {
    baseDomain: 'staging.diboas.com',
    protocol: 'https',
    subdomains: {
      [SUBDOMAINS.WWW]: 'www.staging.diboas.com',
      [SUBDOMAINS.DAPP]: 'dapp.staging.diboas.com',
      [SUBDOMAINS.B2B]: 'b2b.staging.diboas.com',
      [SUBDOMAINS.API]: 'api.staging.diboas.com',
      [SUBDOMAINS.DOCS]: 'docs.staging.diboas.com',
      [SUBDOMAINS.LEARN]: 'learn.staging.diboas.com',
      [SUBDOMAINS.INVESTOR]: 'investor.staging.diboas.com',
      [SUBDOMAINS.PARTNERS]: 'partners.staging.diboas.com',
      [SUBDOMAINS.CDN]: 'cdn.staging.diboas.com',
      [SUBDOMAINS.WS]: 'ws.staging.diboas.com',
      [SUBDOMAINS.ADMIN]: 'admin.staging.diboas.com'
    }
  },
  
  production: {
    baseDomain: 'diboas.com',
    protocol: 'https',
    subdomains: {
      [SUBDOMAINS.WWW]: 'diboas.com',                    // Main domain for marketing
      [SUBDOMAINS.DAPP]: 'dapp.diboas.com',              // Main application
      [SUBDOMAINS.B2B]: 'b2b.diboas.com',                // Business platform
      [SUBDOMAINS.API]: 'api.diboas.com',                // API endpoints
      [SUBDOMAINS.DOCS]: 'docs.diboas.com',              // Documentation
      [SUBDOMAINS.LEARN]: 'learn.diboas.com',            // Learning center
      [SUBDOMAINS.INVESTOR]: 'investor.diboas.com',      // Investor relations
      [SUBDOMAINS.PARTNERS]: 'partners.diboas.com',      // Partner portal
      [SUBDOMAINS.CDN]: 'cdn.diboas.com',                // Content delivery
      [SUBDOMAINS.WS]: 'ws.diboas.com',                  // WebSocket
      [SUBDOMAINS.ADMIN]: 'admin.diboas.com'             // Internal admin
    }
  }
}

/**
 * Regional domain variations
 */
export const REGIONAL_DOMAINS = {
  'us-east-1': {
    suffix: '',  // Primary region
    priority: 1
  },
  'us-west-1': {
    suffix: '-west',
    priority: 2
  },
  'eu-west-1': {
    suffix: '-eu',
    priority: 3
  },
  'ap-southeast-1': {
    suffix: '-asia',
    priority: 4
  },
  'global': {
    suffix: '',
    priority: 1
  }
}

/**
 * Get current environment for domain detection
 */
const getCurrentEnvironment = () => {
  if (import.meta.env.VITE_APP_ENV) {
    return import.meta.env.VITE_APP_ENV
  }
  
  if (import.meta.env.DEV) {
    return 'development'
  }
  
  if (import.meta.env.PROD) {
    return 'production'
  }
  
  return 'development'
}

/**
 * Detect current subdomain from window.location
 */
export const detectCurrentSubdomain = () => {
  if (typeof window === 'undefined') {
    return SUBDOMAINS.DAPP // Default for SSR
  }
  
  const hostname = window.location.hostname
  const environment = getCurrentEnvironment()
  
  // In development, everything runs on localhost
  if (environment === 'development') {
    // Check URL path to determine context
    const path = window.location.pathname
    if (path === '/' || path === '/auth') {
      return SUBDOMAINS.WWW
    }
    return SUBDOMAINS.DAPP
  }
  
  // Production/staging subdomain detection
  if (hostname.startsWith('www.') || hostname === 'diboas.com') {
    return SUBDOMAINS.WWW
  } else if (hostname.startsWith('dapp.')) {
    return SUBDOMAINS.DAPP
  } else if (hostname.startsWith('b2b.')) {
    return SUBDOMAINS.B2B
  } else if (hostname.startsWith('api.')) {
    return SUBDOMAINS.API
  } else if (hostname.startsWith('docs.')) {
    return SUBDOMAINS.DOCS
  } else if (hostname.startsWith('learn.')) {
    return SUBDOMAINS.LEARN
  } else if (hostname.startsWith('investor.')) {
    return SUBDOMAINS.INVESTOR
  } else if (hostname.startsWith('partners.')) {
    return SUBDOMAINS.PARTNERS
  } else if (hostname.startsWith('admin.')) {
    return SUBDOMAINS.ADMIN
  }
  
  // Default to www for marketing
  return SUBDOMAINS.WWW
}

/**
 * Get domain configuration for current environment
 */
export const getDomainConfig = (environment = null) => {
  const env = environment || getCurrentEnvironment()
  const config = domainConfigs[env]
  
  if (!config) {
    logger.warn(`Unknown environment for domain config: ${env}, falling back to development`)
    return domainConfigs.development
  }
  
  return config
}

/**
 * Build URL for specific subdomain and path
 */
export const buildSubdomainUrl = (subdomain, path = '', environment = null, region = null) => {
  const config = getDomainConfig(environment)
  const baseUrl = config.subdomains[subdomain]
  
  if (!baseUrl) {
    logger.warn(`Unknown subdomain: ${subdomain}, falling back to dapp subdomain`)
    return buildSubdomainUrl(SUBDOMAINS.DAPP, path, environment, region)
  }
  
  // Add regional suffix if specified
  let finalUrl = baseUrl
  if (region && REGIONAL_DOMAINS[region] && REGIONAL_DOMAINS[region].suffix) {
    const suffix = REGIONAL_DOMAINS[region].suffix
    // For production subdomains like app.diboas.com, convert to app-eu.diboas.com
    if (finalUrl.includes('.diboas.com')) {
      const parts = finalUrl.split('.')
      if (parts.length >= 3 && parts[0] !== 'www') {
        parts[0] = `${parts[0]}${suffix}`
        finalUrl = parts.join('.')
      } else {
        // For www or other cases, add suffix before base domain
        finalUrl = baseUrl.replace(config.baseDomain, `${suffix.substring(1)}.${config.baseDomain}`)
      }
    }
  }
  
  // Ensure path starts with /
  const cleanPath = path.startsWith('/') ? path : `/${path}`
  
  return `${config.protocol}://${finalUrl}${cleanPath}`
}

/**
 * Get current full URL with subdomain
 */
export const getCurrentSubdomainUrl = () => {
  if (typeof window === 'undefined') {
    return ''
  }
  
  return window.location.href
}

/**
 * Navigate to different subdomain
 * @param {string} subdomain - Target subdomain
 * @param {string} path - Optional path
 * @param {boolean} replace - Whether to replace current history entry
 * @param {Function} navigate - Optional React Router navigate function
 */
export const navigateToSubdomain = (subdomain, path = '', replace = false, navigate = null) => {
  const url = buildSubdomainUrl(subdomain, path)
  
  // Check if it's the same origin (can use React Router)
  if (navigate && typeof window !== 'undefined') {
    try {
      const currentOrigin = window.location.origin
      const targetUrl = new URL(url)
      
      // If same origin, use React Router
      if (targetUrl.origin === currentOrigin) {
        const relativePath = targetUrl.pathname + targetUrl.search + targetUrl.hash
        navigate(relativePath, { replace })
        return
      }
    } catch (e) {
      // If URL parsing fails, fall back to window.location
    }
  }
  
  // For external URLs or when navigate is not available, use window.location
  if (replace) {
    window.location.replace(url)
  } else {
    window.location.href = url
  }
}

/**
 * Check if current page is on specific subdomain
 */
export const isOnSubdomain = (subdomain) => {
  return detectCurrentSubdomain() === subdomain
}

/**
 * Security policies per subdomain
 * Enhanced security for FinTech application with subdomain-specific policies
 */
export const getSubdomainSecurityPolicy = (subdomain) => {
  const policies = {
    [SUBDOMAINS.WWW]: {
      csp: {
        'default-src': ["'self'"],
        'script-src': ["'self'", "'unsafe-inline'", 'https://www.google-analytics.com', 'https://www.googletagmanager.com'],
        'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        'img-src': ["'self'", 'data:', 'https:', 'https://cdn.diboas.com'],
        'font-src': ["'self'", 'https://fonts.gstatic.com', 'https://cdn.diboas.com'],
        'connect-src': ["'self'", 'https://api.diboas.com', 'https://www.google-analytics.com'],
        'frame-src': ["'none'"],
        'object-src': ["'none'"]
      },
      hsts: 'max-age=31536000; includeSubDomains; preload',
      referrerPolicy: 'strict-origin-when-cross-origin'
    },
    
    [SUBDOMAINS.DAPP]: {
      csp: {
        'default-src': ["'self'"],
        'script-src': ["'self'", 'https://cdn.diboas.com'],
        'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        'img-src': ["'self'", 'data:', 'https://cdn.diboas.com'],
        'font-src': ["'self'", 'https://fonts.gstatic.com', 'https://cdn.diboas.com'],
        'connect-src': ["'self'", 'https://api.diboas.com', 'wss://ws.diboas.com', 'https://api.coingecko.com'],
        'frame-ancestors': ["'none'"],
        'base-uri': ["'self'"],
        'form-action': ["'self'"],
        'frame-src': ["'none'"],
        'object-src': ["'none'"]
      },
      hsts: 'max-age=31536000; includeSubDomains; preload',
      referrerPolicy: 'same-origin',
      frameOptions: 'DENY',
      xContentTypeOptions: 'nosniff'
    },
    
    [SUBDOMAINS.B2B]: {
      csp: {
        'default-src': ["'self'"],
        'script-src': ["'self'", 'https://cdn.diboas.com'],
        'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        'img-src': ["'self'", 'data:', 'https://cdn.diboas.com'],
        'font-src': ["'self'", 'https://fonts.gstatic.com', 'https://cdn.diboas.com'],
        'connect-src': ["'self'", 'https://api.diboas.com', 'wss://ws.diboas.com'],
        'frame-ancestors': ["'none'"],
        'base-uri': ["'self'"],
        'form-action': ["'self'"],
        'frame-src': ["'none'"],
        'object-src': ["'none'"]
      },
      hsts: 'max-age=31536000; includeSubDomains; preload',
      referrerPolicy: 'same-origin',
      frameOptions: 'DENY',
      xContentTypeOptions: 'nosniff'
    },
    
    [SUBDOMAINS.API]: {
      csp: {
        'default-src': ["'none'"],
        'connect-src': ["'self'"]
      },
      hsts: 'max-age=31536000; includeSubDomains; preload',
      referrerPolicy: 'no-referrer',
      frameOptions: 'DENY',
      xContentTypeOptions: 'nosniff'
    },
    
    [SUBDOMAINS.DOCS]: {
      csp: {
        'default-src': ["'self'"],
        'script-src': ["'self'", "'unsafe-inline'"],
        'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        'img-src': ["'self'", 'data:', 'https://cdn.diboas.com'],
        'font-src': ["'self'", 'https://fonts.gstatic.com'],
        'connect-src': ["'self'", 'https://api.diboas.com']
      },
      hsts: 'max-age=31536000; includeSubDomains; preload',
      referrerPolicy: 'strict-origin-when-cross-origin'
    },
    
    [SUBDOMAINS.LEARN]: {
      csp: {
        'default-src': ["'self'"],
        'script-src': ["'self'", "'unsafe-inline'", 'https://cdn.diboas.com'],
        'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        'img-src': ["'self'", 'data:', 'https:', 'https://cdn.diboas.com'],
        'font-src': ["'self'", 'https://fonts.gstatic.com'],
        'connect-src': ["'self'", 'https://api.diboas.com'],
        'frame-src': ['https://www.youtube.com', 'https://player.vimeo.com'], // For educational videos
        'object-src': ["'none'"]
      },
      hsts: 'max-age=31536000; includeSubDomains; preload',
      referrerPolicy: 'strict-origin-when-cross-origin'
    },
    
    [SUBDOMAINS.INVESTOR]: {
      csp: {
        'default-src': ["'self'"],
        'script-src': ["'self'", "'unsafe-inline'"],
        'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        'img-src': ["'self'", 'data:', 'https://cdn.diboas.com'],
        'font-src': ["'self'", 'https://fonts.gstatic.com'],
        'connect-src': ["'self'", 'https://api.diboas.com'],
        'object-src': ["'none'"]
      },
      hsts: 'max-age=31536000; includeSubDomains; preload',
      referrerPolicy: 'same-origin'
    },
    
    [SUBDOMAINS.PARTNERS]: {
      csp: {
        'default-src': ["'self'"],
        'script-src': ["'self'", "'unsafe-inline'"],
        'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        'img-src': ["'self'", 'data:', 'https://cdn.diboas.com'],
        'font-src': ["'self'", 'https://fonts.gstatic.com'],
        'connect-src': ["'self'", 'https://api.diboas.com'],
        'object-src': ["'none'"]
      },
      hsts: 'max-age=31536000; includeSubDomains; preload',
      referrerPolicy: 'same-origin'
    },
    
    [SUBDOMAINS.ADMIN]: {
      csp: {
        'default-src': ["'self'"],
        'script-src': ["'self'"],
        'style-src': ["'self'", "'unsafe-inline'"],
        'img-src': ["'self'", 'data:'],
        'font-src': ["'self'"],
        'connect-src': ["'self'", 'https://api.diboas.com'],
        'frame-ancestors': ["'none'"],
        'base-uri': ["'self'"],
        'object-src': ["'none'"]
      },
      hsts: 'max-age=31536000; includeSubDomains; preload',
      referrerPolicy: 'no-referrer',
      frameOptions: 'DENY',
      xContentTypeOptions: 'nosniff'
    }
  }
  
  return policies[subdomain] || policies[SUBDOMAINS.DAPP]
}

/**
 * Performance configurations per subdomain
 */
export const getSubdomainPerformanceConfig = (subdomain) => {
  const configs = {
    [SUBDOMAINS.WWW]: {
      cacheStrategy: 'marketing',
      serviceWorkerEnabled: true,
      compressionEnabled: true,
      cdnEnabled: true,
      performanceBudget: {
        initialBundle: '400KB',
        totalAssets: '1MB'
      }
    },
    
    [SUBDOMAINS.DAPP]: {
      cacheStrategy: 'aggressive',
      serviceWorkerEnabled: true,
      compressionEnabled: true,
      cdnEnabled: true,
      performanceBudget: {
        initialBundle: '300KB',
        routeChunks: '150KB',
        totalAssets: '800KB'
      }
    },
    
    [SUBDOMAINS.B2B]: {
      cacheStrategy: 'business',
      serviceWorkerEnabled: true,
      compressionEnabled: true,
      cdnEnabled: true,
      performanceBudget: {
        initialBundle: '350KB',
        routeChunks: '180KB',
        totalAssets: '900KB'
      }
    },
    
    [SUBDOMAINS.LEARN]: {
      cacheStrategy: 'educational',
      serviceWorkerEnabled: true,
      compressionEnabled: true,
      cdnEnabled: true,
      performanceBudget: {
        initialBundle: '250KB',
        routeChunks: '120KB',
        totalAssets: '600KB'
      }
    },
    
    [SUBDOMAINS.INVESTOR]: {
      cacheStrategy: 'conservative',
      serviceWorkerEnabled: true,
      compressionEnabled: true,
      cdnEnabled: true,
      performanceBudget: {
        initialBundle: '200KB',
        routeChunks: '100KB',
        totalAssets: '500KB'
      }
    },
    
    [SUBDOMAINS.PARTNERS]: {
      cacheStrategy: 'business',
      serviceWorkerEnabled: true,
      compressionEnabled: true,
      cdnEnabled: true,
      performanceBudget: {
        initialBundle: '300KB',
        routeChunks: '150KB',
        totalAssets: '700KB'
      }
    },
    
    [SUBDOMAINS.DOCS]: {
      cacheStrategy: 'documentation',
      serviceWorkerEnabled: true,
      compressionEnabled: true,
      cdnEnabled: true,
      performanceBudget: {
        initialBundle: '200KB',
        totalAssets: '500KB'
      }
    }
  }
  
  return configs[subdomain] || configs[SUBDOMAINS.DAPP]
}

/**
 * Initialize subdomain configuration
 */
export const initializeSubdomainConfig = () => {
  const currentSubdomain = detectCurrentSubdomain()
  const securityPolicy = getSubdomainSecurityPolicy(currentSubdomain)
  const performanceConfig = getSubdomainPerformanceConfig(currentSubdomain)
  
  // Apply security headers (in a real implementation, this would be done server-side)
  if (typeof document !== 'undefined') {
    // Add meta tags for security policies
    const addMetaTag = (name, content) => {
      const existing = document.querySelector(`meta[name="${name}"]`)
      if (existing) {
        existing.setAttribute('content', content)
      } else {
        const meta = document.createElement('meta')
        meta.setAttribute('name', name)
        meta.setAttribute('content', content)
        document.head.appendChild(meta)
      }
    }
    
    addMetaTag('referrer', securityPolicy.referrerPolicy)
    
    // Set X-Frame-Options equivalent
    if (securityPolicy.frameOptions) {
      addMetaTag('frame-options', securityPolicy.frameOptions)
    }
  }
  
  return {
    subdomain: currentSubdomain,
    security: securityPolicy,
    performance: performanceConfig
  }
}

/**
 * Subdomain routing helpers
 */
export const getRouteForSubdomain = (subdomain) => {
  const routes = {
    [SUBDOMAINS.WWW]: ['/', '/auth', '/about', '/contact', '/pricing'],
    [SUBDOMAINS.DAPP]: [
      '/',
      '/account',
      '/account/*',
      '/banking',
      '/banking/*',
      '/investing',
      '/investing/*',
      '/strategy',
      '/strategy/*',
      '/portfolio',
      '/transactions',
      '/transactions/*',
      '/market',
      '/market/*',
      '/asset/*',
      '/app',
      '/settings'
    ],
    [SUBDOMAINS.B2B]: [
      '/',
      '/dashboard',
      '/accounts',
      '/users',
      '/analytics',
      '/settings',
      '/compliance',
      '/reports'
    ],
    [SUBDOMAINS.DOCS]: [
      '/',
      '/api/*',
      '/guides/*',
      '/tutorials/*',
      '/reference/*',
      '/changelog'
    ],
    [SUBDOMAINS.LEARN]: [
      '/',
      '/basics/*',
      '/investing/*',
      '/crypto/*',
      '/defi/*',
      '/courses/*',
      '/quizzes/*'
    ],
    [SUBDOMAINS.INVESTOR]: [
      '/',
      '/overview',
      '/financials',
      '/reports',
      '/presentations',
      '/contact'
    ],
    [SUBDOMAINS.PARTNERS]: [
      '/',
      '/program',
      '/resources',
      '/portal',
      '/support',
      '/apply'
    ],
    [SUBDOMAINS.ADMIN]: ['/admin/*']
  }
  
  return routes[subdomain] || []
}

/**
 * Check if route belongs to subdomain
 */
export const isRouteValidForSubdomain = (route, subdomain) => {
  const validRoutes = getRouteForSubdomain(subdomain)
  
  return validRoutes.some(validRoute => {
    if (validRoute.endsWith('/*')) {
      const prefix = validRoute.slice(0, -2)
      return route.startsWith(prefix)
    }
    return route === validRoute
  })
}