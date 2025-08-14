/**
 * Secure Routing Utilities
 * Implements FinTech-grade URL security with encrypted references and access control
 */

import CryptoJS from 'crypto-js'
import logger from './logger.js'
import { detectCurrentSubdomain } from '../config/subdomains.js'

// Encryption key for route parameters (in production, use environment variable)
const ROUTE_ENCRYPTION_KEY = import.meta.env?.VITE_ROUTE_ENCRYPTION_KEY || 'diboas-secure-routes-key-2024'

// IP whitelist for internal routes (in production, use environment variable)
const INTERNAL_ALLOWED_IPS = (import.meta.env?.VITE_INTERNAL_ALLOWED_IPS || '127.0.0.1,::1,localhost').split(',')

/**
 * Secure Route Configuration
 */
export const SECURE_ROUTES = {
  // Public routes (no authentication required, SEO-optimized)
  PUBLIC: {
    HOME: '/',
    FEATURES_TRADITIONAL: '/features/traditional-finance',
    FEATURES_CRYPTO: '/features/crypto-investing', 
    FEATURES_DEFI: '/features/defi-strategies',
    ABOUT: '/about',
    SECURITY: '/security',
    PRIVACY: '/privacy',
    AUTH: '/auth',
    LEGAL: '/legal',
    CONTACT: '/contact'
  },
  
  // Authenticated routes (security-first, generic names) - Environment-aware
  APP: {
    DASHBOARD: import.meta.env.DEV ? '/app' : '/', // Root in production, /app in dev
    
    // Banking routes (generic actions, no sensitive info) - No prefix needed
    BANKING: '/banking',
    BANKING_ADD: '/banking/add',
    BANKING_SEND: '/banking/send',
    BANKING_WITHDRAW: '/banking/withdraw',
    
    // Investment routes (no asset symbols) - No prefix needed
    INVESTING: '/investing',
    INVESTING_BUY: '/investing/buy',
    INVESTING_SELL: '/investing/sell',
    INVESTING_PORTFOLIO: '/investing/portfolio',
    
    // Strategy routes (no enumerable IDs) - No prefix needed  
    STRATEGY: '/strategy',
    STRATEGY_CREATE: '/strategy/create',
    STRATEGY_MANAGE: '/strategy/manage',
    
    // Account management - No prefix needed
    ACCOUNT: '/account',
    ACCOUNT_PROFILE: '/account/profile',
    ACCOUNT_SECURITY: '/account/security',
    ACCOUNT_PREFERENCES: '/account/preferences',
    
    // Transaction history (generic, no IDs) - No prefix needed
    TRANSACTIONS: '/transactions',
    TRANSACTION_DETAILS: '/transactions/details',
    
    // Market data (no specific symbols) - No prefix needed
    MARKET: '/market',
    MARKET_DETAILS: '/market/details',
    MARKET_ANALYSIS: '/market/analysis'
  },
  
  // Internal routes (IP-restricted, hidden paths)
  INTERNAL: {
    ADMIN: '/_internal/admin',
    ADMIN_PERFORMANCE: '/_internal/admin/performance',
    ADMIN_SECURITY: '/_internal/admin/security', 
    ADMIN_MONITORING: '/_internal/admin/monitoring',
    ADMIN_ERRORS: '/_internal/admin/errors',
    ADMIN_USERS: '/_internal/admin/users',
    HEALTH: '/_internal/health'
  }
}

/**
 * Encrypted Reference System
 * Safely encode sensitive IDs and parameters
 */
export class SecureReferenceManager {
  constructor() {
    this.cache = new Map()
    this.maxCacheSize = 1000
  }
  
  /**
   * Encrypt a sensitive value for URL usage
   */
  encryptReference(value, type = 'generic') {
    try {
      const data = {
        value: typeof value === 'object' ? JSON.stringify(value) : String(value),
        type,
        timestamp: Date.now(),
        subdomain: detectCurrentSubdomain()
      }
      
      const encrypted = CryptoJS.AES.encrypt(
        JSON.stringify(data), 
        ROUTE_ENCRYPTION_KEY
      ).toString()
      
      // URL-safe base64 encoding
      const urlSafe = encrypted.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
      
      // Cache for reverse lookup
      this.cacheReference(urlSafe, data)
      
      return urlSafe
      
    } catch (error) {
      logger.error('Failed to encrypt reference:', error)
      return 'invalid-ref'
    }
  }
  
  /**
   * Decrypt a reference from URL
   */
  decryptReference(encryptedRef, maxAge = 3600000) { // 1 hour default
    try {
      // Check cache first
      const cached = this.cache.get(encryptedRef)
      if (cached && (Date.now() - cached.timestamp) < maxAge) {
        return cached
      }
      
      // Restore base64 padding
      let restored = encryptedRef.replace(/-/g, '+').replace(/_/g, '/')
      while (restored.length % 4) {
        restored += '='
      }
      
      const decrypted = CryptoJS.AES.decrypt(restored, ROUTE_ENCRYPTION_KEY)
      const data = JSON.parse(decrypted.toString(CryptoJS.enc.Utf8))
      
      // Validate timestamp
      if (Date.now() - data.timestamp > maxAge) {
        logger.warn('Expired reference used:', encryptedRef)
        return null
      }
      
      // Validate subdomain context
      const currentSubdomain = detectCurrentSubdomain()
      if (data.subdomain && data.subdomain !== currentSubdomain) {
        logger.warn('Cross-subdomain reference used:', { 
          original: data.subdomain, 
          current: currentSubdomain 
        })
      }
      
      this.cacheReference(encryptedRef, data)
      return data
      
    } catch (error) {
      logger.error('Failed to decrypt reference:', error)
      return null
    }
  }
  
  /**
   * Cache management
   */
  cacheReference(key, data) {
    if (this.cache.size >= this.maxCacheSize) {
      // Remove oldest entry
      const firstKey = this.cache.keys().next().value
      this.cache.delete(firstKey)
    }
    this.cache.set(key, data)
  }
  
  /**
   * Generate secure URL for asset details
   */
  createAssetUrl(symbol, additionalData = {}) {
    const ref = this.encryptReference({ symbol, ...additionalData }, 'asset')
    return `${SECURE_ROUTES.APP.MARKET_DETAILS}?ref=${ref}`
  }
  
  /**
   * Generate secure URL for strategy management
   */
  createStrategyUrl(strategyId, action = 'view', additionalData = {}) {
    const ref = this.encryptReference({ strategyId, action, ...additionalData }, 'strategy')
    return `${SECURE_ROUTES.APP.STRATEGY_MANAGE}?sid=${ref}`
  }
  
  /**
   * Generate secure URL for transaction details
   */
  createTransactionUrl(transactionId, additionalData = {}) {
    const ref = this.encryptReference({ transactionId, ...additionalData }, 'transaction')
    return `${SECURE_ROUTES.APP.TRANSACTION_DETAILS}?tid=${ref}`
  }
  
  /**
   * Generate secure URL for buy operation
   */
  createBuyUrl(asset, additionalData = {}) {
    const ref = this.encryptReference({ asset, action: 'buy', ...additionalData }, 'transaction')
    return `${SECURE_ROUTES.APP.INVESTING_BUY}?ref=${ref}`
  }
  
  /**
   * Generate secure URL for sell operation
   */
  createSellUrl(asset, additionalData = {}) {
    const ref = this.encryptReference({ asset, action: 'sell', ...additionalData }, 'transaction')
    return `${SECURE_ROUTES.APP.INVESTING_SELL}?ref=${ref}`
  }
  
  /**
   * Clear expired references
   */
  cleanup(maxAge = 3600000) {
    const now = Date.now()
    for (const [key, data] of this.cache.entries()) {
      if (now - data.timestamp > maxAge) {
        this.cache.delete(key)
      }
    }
  }
}

/**
 * IP Access Control
 */
export class IPAccessController {
  constructor() {
    this.allowedIPs = new Set(INTERNAL_ALLOWED_IPS.map(ip => ip.trim()))
    this.blockedIPs = new Set()
    this.rateLimits = new Map()
  }
  
  /**
   * Check if IP is allowed for internal routes
   */
  isIPAllowed(ip, route) {
    // Allow all IPs for non-internal routes
    if (!route.startsWith('/_internal')) {
      return true
    }
    
    // In development, allow localhost patterns
    if (import.meta.env?.DEV) {
      const devPatterns = ['127.0.0.1', '::1', 'localhost']
      if (devPatterns.some(pattern => ip.includes(pattern))) {
        return true
      }
    }
    
    // Check explicit allowlist
    return this.allowedIPs.has(ip) || this.allowedIPs.has('*')
  }
  
  /**
   * Block an IP address
   */
  blockIP(ip, reason = 'Security violation') {
    this.blockedIPs.add(ip)
    logger.warn(`IP blocked: ${ip} - ${reason}`)
  }
  
  /**
   * Rate limiting for IP addresses
   */
  checkRateLimit(ip, limit = 100, window = 60000) {
    const now = Date.now()
    const key = `${ip}_${Math.floor(now / window)}`
    
    const current = this.rateLimits.get(key) || 0
    if (current >= limit) {
      return false
    }
    
    this.rateLimits.set(key, current + 1)
    
    // Cleanup old entries
    for (const [rateKey] of this.rateLimits.entries()) {
      const keyTime = parseInt(rateKey.split('_')[1]) * window
      if (now - keyTime > window * 2) {
        this.rateLimits.delete(rateKey)
      }
    }
    
    return true
  }
}

/**
 * Route Security Validator
 */
export class RouteSecurityValidator {
  constructor() {
    this.securePatterns = [
      // No sensitive information in URLs
      /\/app\/market\/details\?ref=/,
      /\/app\/strategies\/manage\?sid=/,
      /\/app\/transactions\/details\?tid=/,
      
      // Internal routes properly hidden
      /^\/_internal\//,
    ]
    
    this.insecurePatterns = [
      // Patterns that should not exist
      /\/asset\/[A-Z]+/,           // No direct asset symbols
      /\/strategy\/\d+/,           // No enumerable strategy IDs
      /\/transaction\/tx_\w+/,     // No direct transaction IDs
      /\/admin(?!.*\/_internal)/,  // Admin routes not hidden
    ]
  }
  
  /**
   * Validate if route follows security patterns
   */
  validateRoute(route) {
    const issues = []
    
    // Check for insecure patterns
    for (const pattern of this.insecurePatterns) {
      if (pattern.test(route)) {
        issues.push(`Insecure route pattern detected: ${route}`)
      }
    }
    
    // Check for direct ID exposure
    if (/\/\d+(?:\/|$)/.test(route)) {
      issues.push(`Potential ID enumeration: ${route}`)
    }
    
    // Check for sensitive information
    const sensitiveTerms = ['bitcoin', 'btc', 'ethereum', 'eth', 'strategy', 'transaction', 'admin']
    const routeLower = route.toLowerCase()
    
    for (const term of sensitiveTerms) {
      if (routeLower.includes(`/${term}/`) || routeLower.includes(`/${term}?`)) {
        issues.push(`Sensitive information in URL: ${term}`)
      }
    }
    
    return {
      isSecure: issues.length === 0,
      issues
    }
  }
  
  /**
   * Audit all routes in application
   */
  auditRoutes(routes) {
    const audit = {
      total: routes.length,
      secure: 0,
      insecure: 0,
      issues: []
    }
    
    for (const route of routes) {
      const validation = this.validateRoute(route)
      if (validation.isSecure) {
        audit.secure++
      } else {
        audit.insecure++
        audit.issues.push({
          route,
          issues: validation.issues
        })
      }
    }
    
    return audit
  }
}

/**
 * Navigation Helper with Security
 */
export class SecureNavigationHelper {
  constructor() {
    this.referenceManager = new SecureReferenceManager()
    this.ipController = new IPAccessController()
    this.validator = new RouteSecurityValidator()
  }
  
  /**
   * Navigate to asset details securely
   */
  navigateToAsset(symbol, navigate, additionalData = {}) {
    const secureUrl = this.referenceManager.createAssetUrl(symbol, additionalData)
    navigate(secureUrl)
    
    // Track navigation for analytics (without exposing symbol)
    this.trackSecureNavigation('market_details', { type: 'asset' })
  }
  
  /**
   * Navigate to strategy securely  
   */
  navigateToStrategy(strategyId, navigate, action = 'view', additionalData = {}) {
    const secureUrl = this.referenceManager.createStrategyUrl(strategyId, action, additionalData)
    navigate(secureUrl)
    
    this.trackSecureNavigation('strategy_manage', { action })
  }
  
  /**
   * Navigate to transaction details securely
   */
  navigateToTransaction(transactionId, navigate, additionalData = {}) {
    const secureUrl = this.referenceManager.createTransactionUrl(transactionId, additionalData)
    navigate(secureUrl)
    
    this.trackSecureNavigation('transaction_details', { type: 'transaction' })
  }
  
  /**
   * Navigate to buy page securely
   */
  navigateToBuy(asset, navigate, additionalData = {}) {
    const secureUrl = this.referenceManager.createBuyUrl(asset, additionalData)
    navigate(secureUrl)
    
    this.trackSecureNavigation('buy_asset', { action: 'buy' })
  }
  
  /**
   * Navigate to sell page securely
   */
  navigateToSell(asset, navigate, additionalData = {}) {
    const secureUrl = this.referenceManager.createSellUrl(asset, additionalData)
    navigate(secureUrl)
    
    this.trackSecureNavigation('sell_asset', { action: 'sell' })
  }
  
  /**
   * Check if user can access internal routes
   */
  canAccessInternalRoute(route) {
    // Get client IP (in production, this would come from server)
    const clientIP = this.getClientIP()
    
    return this.ipController.isIPAllowed(clientIP, route) && 
           this.ipController.checkRateLimit(clientIP)
  }
  
  /**
   * Get client IP address
   */
  getClientIP() {
    // In development/client-side, return localhost
    // In production, this should come from server headers
    return '127.0.0.1'
  }
  
  /**
   * Track secure navigation events
   */
  trackSecureNavigation(action, metadata = {}) {
    // Import analytics service dynamically to avoid circular dependencies
    import('../services/analytics/AnalyticsService.js').then(({ default: analyticsService }) => {
      analyticsService.trackEvent('secure_navigation', {
        action,
        ...metadata,
        timestamp: Date.now(),
        subdomain: detectCurrentSubdomain()
      })
    }).catch(error => {
      logger.warn('Failed to track secure navigation:', error)
    })
  }
}

// Create singleton instances
export const secureReferenceManager = new SecureReferenceManager()
export const ipAccessController = new IPAccessController()
export const routeSecurityValidator = new RouteSecurityValidator()
export const secureNavigationHelper = new SecureNavigationHelper()

// Cleanup interval for expired references
if (typeof window !== 'undefined') {
  setInterval(() => {
    secureReferenceManager.cleanup()
  }, 300000) // 5 minutes
}

/**
 * Environment-aware path resolvers
 * Development: /app prefix (all on localhost:5173)
 * Production: / root (subdomain-specific routing)
 */

export function getDashboardPath() {
  // In production, dashboard is at root on dapp subdomain
  // In development, dashboard stays at /app for clarity
  return import.meta.env.DEV ? '/app' : '/'
}

export function getAppPath(subPath = '') {
  // No longer needed - routes are consistent across environments
  return subPath || '/'
}

/**
 * Get environment-aware asset URL
 * Development: Local assets
 * Production: CDN or local assets
 */
export function getAssetUrl(path) {
  if (import.meta.env.DEV) {
    return path // Use local assets in development
  } else {
    // In production, could use CDN but for now use local
    return path
  }
}

/**
 * Get environment-aware API base URL
 */
export function getApiBaseUrl() {
  return import.meta.env.VITE_API_BASE_URL || 
         (import.meta.env.DEV ? 'http://localhost:3001/api' : 'https://api.diboas.com/api')
}

export default {
  SECURE_ROUTES,
  SecureReferenceManager,
  IPAccessController, 
  RouteSecurityValidator,
  SecureNavigationHelper,
  secureReferenceManager,
  ipAccessController,
  routeSecurityValidator,
  secureNavigationHelper,
  getDashboardPath,
  getAppPath,
  getAssetUrl,
  getApiBaseUrl
}