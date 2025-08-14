/**
 * API Gateway Service
 * Handles API routing, rate limiting, authentication, and versioning
 */

import jwtTokenService from '../auth/JWTTokenService.js'
import { getApiConfig, getCurrentEnvironment, isProduction } from '../../config/environments.js'
import { detectCurrentSubdomain } from '../../config/subdomains.js'
import { isFeatureEnabled } from '../../config/featureFlags.js'
import logger from '../../utils/logger.js'

// API Configuration
const API_CONFIG = {
  SUPPORTED_VERSIONS: ['v1', 'v2'],
  DEFAULT_VERSION: 'v1',
  RATE_LIMITS: {
    // Requests per minute by user tier
    FREE: 100,
    PREMIUM: 500,
    ENTERPRISE: 2000,
    INTERNAL: 10000
  },
  TIMEOUT: {
    DEFAULT: 30000, // 30 seconds
    LONG_RUNNING: 120000, // 2 minutes
    STREAMING: 300000 // 5 minutes
  },
  RETRY: {
    MAX_ATTEMPTS: 3,
    BACKOFF_BASE: 1000, // 1 second
    MAX_BACKOFF: 10000 // 10 seconds
  }
}

// API Endpoints Configuration
const API_ENDPOINTS = {
  v1: {
    // Authentication
    'POST /auth/login': { handler: 'auth.login', rateLimit: 'STRICT', timeout: 'DEFAULT' },
    'POST /auth/signup': { handler: 'auth.signup', rateLimit: 'STRICT', timeout: 'DEFAULT' },
    'POST /auth/logout': { handler: 'auth.logout', rateLimit: 'NORMAL', timeout: 'DEFAULT' },
    'POST /auth/refresh': { handler: 'auth.refresh', rateLimit: 'NORMAL', timeout: 'DEFAULT' },
    'POST /auth/social/:provider': { handler: 'auth.social', rateLimit: 'STRICT', timeout: 'DEFAULT' },
    'POST /auth/wallet': { handler: 'auth.wallet', rateLimit: 'STRICT', timeout: 'DEFAULT' },
    
    // User Management
    'GET /user/profile': { handler: 'user.getProfile', auth: true, rateLimit: 'NORMAL' },
    'PUT /user/profile': { handler: 'user.updateProfile', auth: true, rateLimit: 'NORMAL' },
    'GET /user/preferences': { handler: 'user.getPreferences', auth: true, rateLimit: 'NORMAL' },
    'PUT /user/preferences': { handler: 'user.updatePreferences', auth: true, rateLimit: 'NORMAL' },
    'DELETE /user/account': { handler: 'user.deleteAccount', auth: true, rateLimit: 'STRICT' },
    
    // Portfolio Management
    'GET /portfolio': { handler: 'portfolio.get', auth: true, rateLimit: 'NORMAL' },
    'GET /portfolio/performance': { handler: 'portfolio.getPerformance', auth: true, rateLimit: 'NORMAL' },
    'GET /portfolio/assets': { handler: 'portfolio.getAssets', auth: true, rateLimit: 'NORMAL' },
    'POST /portfolio/rebalance': { handler: 'portfolio.rebalance', auth: true, rateLimit: 'STRICT', timeout: 'LONG_RUNNING' },
    
    // Transactions
    'GET /transactions': { handler: 'transactions.list', auth: true, rateLimit: 'NORMAL' },
    'POST /transactions': { handler: 'transactions.create', auth: true, rateLimit: 'STRICT', timeout: 'LONG_RUNNING' },
    'GET /transactions/:id': { handler: 'transactions.get', auth: true, rateLimit: 'NORMAL' },
    'PUT /transactions/:id/cancel': { handler: 'transactions.cancel', auth: true, rateLimit: 'NORMAL' },
    
    // Market Data
    'GET /market/prices': { handler: 'market.getPrices', rateLimit: 'HIGH' },
    'GET /market/prices/:symbol': { handler: 'market.getPrice', rateLimit: 'HIGH' },
    'GET /market/history/:symbol': { handler: 'market.getHistory', rateLimit: 'NORMAL' },
    'GET /market/news': { handler: 'market.getNews', rateLimit: 'NORMAL' },
    
    // DeFi Services
    'GET /defi/protocols': { handler: 'defi.getProtocols', auth: true, rateLimit: 'NORMAL', feature: 'DEFI_INVESTMENTS' },
    'POST /defi/stake': { handler: 'defi.stake', auth: true, rateLimit: 'STRICT', timeout: 'LONG_RUNNING', feature: 'DEFI_INVESTMENTS' },
    'POST /defi/unstake': { handler: 'defi.unstake', auth: true, rateLimit: 'STRICT', timeout: 'LONG_RUNNING', feature: 'DEFI_INVESTMENTS' },
    'GET /defi/yields': { handler: 'defi.getYields', auth: true, rateLimit: 'NORMAL', feature: 'DEFI_INVESTMENTS' },
    
    // Analytics
    'GET /analytics/portfolio': { handler: 'analytics.getPortfolioAnalytics', auth: true, rateLimit: 'NORMAL' },
    'GET /analytics/performance': { handler: 'analytics.getPerformanceAnalytics', auth: true, rateLimit: 'NORMAL' },
    'GET /analytics/risk': { handler: 'analytics.getRiskAnalytics', auth: true, rateLimit: 'NORMAL' },
    
    // B2B Endpoints
    'GET /b2b/entities': { handler: 'b2b.getEntities', auth: true, rateLimit: 'NORMAL', subdomain: 'b2b' },
    'POST /b2b/entities': { handler: 'b2b.createEntity', auth: true, rateLimit: 'STRICT', subdomain: 'b2b' },
    'GET /b2b/team': { handler: 'b2b.getTeam', auth: true, rateLimit: 'NORMAL', subdomain: 'b2b' },
    'POST /b2b/team/invite': { handler: 'b2b.inviteTeamMember', auth: true, rateLimit: 'STRICT', subdomain: 'b2b' },
    'GET /b2b/reports': { handler: 'b2b.getReports', auth: true, rateLimit: 'NORMAL', subdomain: 'b2b' },
    
    // Learning Platform
    'GET /learn/courses': { handler: 'learn.getCourses', rateLimit: 'NORMAL', subdomain: 'learn' },
    'GET /learn/courses/:id': { handler: 'learn.getCourse', rateLimit: 'NORMAL', subdomain: 'learn' },
    'POST /learn/progress': { handler: 'learn.updateProgress', auth: true, rateLimit: 'NORMAL', subdomain: 'learn' },
    'GET /learn/certificates': { handler: 'learn.getCertificates', auth: true, rateLimit: 'NORMAL', subdomain: 'learn' }
  },
  
  v2: {
    // Enhanced endpoints with improved response formats
    'GET /portfolio/enhanced': { handler: 'portfolio.getEnhanced', auth: true, rateLimit: 'NORMAL' },
    'GET /market/realtime/:symbol': { handler: 'market.getRealtime', rateLimit: 'HIGH', streaming: true },
    'POST /ai/recommendations': { handler: 'ai.getRecommendations', auth: true, rateLimit: 'STRICT', feature: 'AI_FINANCIAL_ADVISOR' },
    'GET /analytics/advanced': { handler: 'analytics.getAdvanced', auth: true, rateLimit: 'NORMAL', feature: 'ADVANCED_ANALYTICS' }
  }
}

class APIGatewayService {
  constructor() {
    this.rateLimitStore = new Map()
    this.requestCache = new Map()
    this.metrics = {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      rateLimitedRequests: 0,
      averageResponseTime: 0
    }
    
    // Clean up rate limit store every 5 minutes
    setInterval(() => this.cleanupRateLimitStore(), 5 * 60 * 1000)
    
    // Clean up request cache every hour
    setInterval(() => this.cleanupRequestCache(), 60 * 60 * 1000)
  }

  /**
   * Main API request handler
   */
  async handleRequest(method, path, options = {}) {
    const startTime = Date.now()
    const requestId = this.generateRequestId()
    
    try {
      this.metrics.totalRequests++
      
      // Parse API version and clean path
      const { version, cleanPath } = this.parseVersionFromPath(path)
      const endpoint = `${method.toUpperCase()} ${cleanPath}`
      
      logger.info(`API Request: ${requestId} - ${endpoint}`, {
        version,
        subdomain: options.subdomain || detectCurrentSubdomain(),
        userAgent: options.userAgent
      })
      
      // Get endpoint configuration
      const endpointConfig = this.getEndpointConfig(version, endpoint)
      if (!endpointConfig) {
        throw new APIError(404, 'ENDPOINT_NOT_FOUND', `Endpoint ${endpoint} not found in version ${version}`)
      }
      
      // Validate subdomain access
      if (endpointConfig.subdomain && endpointConfig.subdomain !== options.subdomain) {
        throw new APIError(403, 'SUBDOMAIN_ACCESS_DENIED', `Endpoint only available on ${endpointConfig.subdomain} subdomain`)
      }
      
      // Check feature flags
      if (endpointConfig.feature && !isFeatureEnabled(endpointConfig.feature, options.userContext)) {
        throw new APIError(404, 'FEATURE_DISABLED', `Feature ${endpointConfig.feature} is not enabled`)
      }
      
      // Authentication check
      if (endpointConfig.auth) {
        await this.validateAuthentication(options)
      }
      
      // Rate limiting
      await this.checkRateLimit(endpoint, options)
      
      // Check cache first
      const cacheKey = this.generateCacheKey(method, cleanPath, options)
      const cachedResponse = this.getFromCache(cacheKey)
      if (cachedResponse && this.isCacheable(endpointConfig)) {
        logger.debug(`Cache hit for ${requestId}`)
        return cachedResponse
      }
      
      // Execute request with timeout
      const timeout = API_CONFIG.TIMEOUT[endpointConfig.timeout] || API_CONFIG.TIMEOUT.DEFAULT
      const response = await this.executeWithTimeout(
        () => this.forwardRequest(method, cleanPath, version, options),
        timeout
      )
      
      // Cache response if applicable
      if (this.isCacheable(endpointConfig)) {
        this.setCache(cacheKey, response, endpointConfig.cacheTTL || 300) // 5 minutes default
      }
      
      // Update metrics
      this.metrics.successfulRequests++
      const responseTime = Date.now() - startTime
      this.updateAverageResponseTime(responseTime)
      
      logger.info(`API Success: ${requestId} - ${responseTime}ms`)
      
      return {
        success: true,
        data: response,
        meta: {
          requestId,
          version,
          responseTime,
          cached: !!cachedResponse
        }
      }
      
    } catch (error) {
      this.metrics.failedRequests++
      
      if (error.code === 'RATE_LIMITED') {
        this.metrics.rateLimitedRequests++
      }
      
      const responseTime = Date.now() - startTime
      logger.error(`API Error: ${requestId} - ${responseTime}ms`, error)
      
      return {
        success: false,
        error: {
          code: error.code || 'INTERNAL_ERROR',
          message: error.message,
          details: error.details
        },
        meta: {
          requestId,
          responseTime
        }
      }
    }
  }

  /**
   * Parse API version from path
   */
  parseVersionFromPath(path) {
    const versionMatch = path.match(/^\/api\/(v\d+)\/(.*)/)
    
    if (versionMatch) {
      const [, version, cleanPath] = versionMatch
      return {
        version: API_CONFIG.SUPPORTED_VERSIONS.includes(version) ? version : API_CONFIG.DEFAULT_VERSION,
        cleanPath: `/${cleanPath}`
      }
    }
    
    return {
      version: API_CONFIG.DEFAULT_VERSION,
      cleanPath: path.startsWith('/api/') ? path.substring(4) : path
    }
  }

  /**
   * Get endpoint configuration
   */
  getEndpointConfig(version, endpoint) {
    const endpoints = API_ENDPOINTS[version]
    if (!endpoints) return null
    
    // Try exact match first
    if (endpoints[endpoint]) {
      return endpoints[endpoint]
    }
    
    // Try pattern matching for dynamic routes
    for (const [pattern, config] of Object.entries(endpoints)) {
      if (this.matchesPattern(endpoint, pattern)) {
        return config
      }
    }
    
    return null
  }

  /**
   * Match endpoint pattern with parameters
   */
  matchesPattern(endpoint, pattern) {
    // Convert pattern to regex (e.g., "GET /users/:id" -> /^GET \/users\/[^\/]+$/)
    const regexPattern = pattern
      .replace(/:\w+/g, '[^/]+')
      .replace(/\//g, '\\/')
    
    const regex = new RegExp(`^${regexPattern}$`)
    return regex.test(endpoint)
  }

  /**
   * Validate authentication
   */
  async validateAuthentication(options) {
    if (!options.accessToken) {
      throw new APIError(401, 'AUTHENTICATION_REQUIRED', 'Authentication token required')
    }
    
    const validation = await jwtTokenService.validateToken(options.accessToken)
    if (!validation.valid) {
      throw new APIError(401, 'INVALID_TOKEN', validation.reason)
    }
    
    // Add user context from token
    options.userContext = {
      userId: validation.decoded.sub,
      email: validation.decoded.email,
      roles: validation.decoded.roles || [],
      tier: validation.decoded.tier || 'FREE'
    }
  }

  /**
   * Rate limiting check
   */
  async checkRateLimit(endpoint, options) {
    const userTier = options.userContext?.tier || 'FREE'
    const limit = API_CONFIG.RATE_LIMITS[userTier]
    const windowMs = 60 * 1000 // 1 minute window
    
    const key = `${options.userContext?.userId || options.clientIp}_${endpoint}`
    const now = Date.now()
    
    // Get or create rate limit entry
    let rateLimitEntry = this.rateLimitStore.get(key)
    if (!rateLimitEntry) {
      rateLimitEntry = { count: 0, resetTime: now + windowMs }
      this.rateLimitStore.set(key, rateLimitEntry)
    }
    
    // Reset if window has passed
    if (now > rateLimitEntry.resetTime) {
      rateLimitEntry.count = 0
      rateLimitEntry.resetTime = now + windowMs
    }
    
    // Check limit
    if (rateLimitEntry.count >= limit) {
      const retryAfter = Math.ceil((rateLimitEntry.resetTime - now) / 1000)
      throw new APIError(429, 'RATE_LIMITED', `Rate limit exceeded. Try again in ${retryAfter} seconds`, {
        limit,
        remaining: 0,
        resetTime: rateLimitEntry.resetTime,
        retryAfter
      })
    }
    
    // Increment count
    rateLimitEntry.count++
  }

  /**
   * Forward request to actual API service
   */
  async forwardRequest(method, path, version, options) {
    const apiConfig = getApiConfig()
    const baseUrl = `${apiConfig.baseUrl}/${version}`
    const url = `${baseUrl}${path}`
    
    const headers = {
      'Content-Type': 'application/json',
      'X-API-Version': version,
      'X-Request-ID': options.requestId,
      'X-Subdomain': options.subdomain || detectCurrentSubdomain(),
      ...options.headers
    }
    
    // Add auth headers if available
    if (options.accessToken) {
      headers.Authorization = `Bearer ${options.accessToken}`
    }
    
    const requestOptions = {
      method: method.toUpperCase(),
      headers,
      ...(options.body && { body: JSON.stringify(options.body) })
    }
    
    const response = await fetch(url, requestOptions)
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      throw new APIError(
        response.status,
        errorData.code || 'API_ERROR',
        errorData.message || `API request failed with status ${response.status}`,
        errorData.details
      )
    }
    
    return response.json()
  }

  /**
   * Execute request with timeout
   */
  async executeWithTimeout(fn, timeoutMs) {
    return Promise.race([
      fn(),
      new Promise((_, reject) => {
        setTimeout(() => {
          reject(new APIError(408, 'REQUEST_TIMEOUT', `Request timed out after ${timeoutMs}ms`))
        }, timeoutMs)
      })
    ])
  }

  /**
   * Cache management
   */
  generateCacheKey(method, path, options) {
    const userId = options.userContext?.userId || 'anonymous'
    const query = options.query ? JSON.stringify(options.query) : ''
    return `${method}:${path}:${userId}:${query}`
  }

  isCacheable(endpointConfig) {
    return endpointConfig.cache !== false && !endpointConfig.auth
  }

  getFromCache(key) {
    const entry = this.requestCache.get(key)
    if (!entry) return null
    
    if (Date.now() > entry.expiresAt) {
      this.requestCache.delete(key)
      return null
    }
    
    return entry.data
  }

  setCache(key, data, ttlSeconds) {
    this.requestCache.set(key, {
      data,
      expiresAt: Date.now() + (ttlSeconds * 1000)
    })
  }

  /**
   * Cleanup methods
   */
  cleanupRateLimitStore() {
    const now = Date.now()
    for (const [key, entry] of this.rateLimitStore.entries()) {
      if (now > entry.resetTime) {
        this.rateLimitStore.delete(key)
      }
    }
    
    logger.debug(`Rate limit store cleanup: ${this.rateLimitStore.size} entries remaining`)
  }

  cleanupRequestCache() {
    const now = Date.now()
    for (const [key, entry] of this.requestCache.entries()) {
      if (now > entry.expiresAt) {
        this.requestCache.delete(key)
      }
    }
    
    logger.debug(`Request cache cleanup: ${this.requestCache.size} entries remaining`)
  }

  /**
   * Metrics helpers
   */
  updateAverageResponseTime(responseTime) {
    const totalTime = this.metrics.averageResponseTime * (this.metrics.successfulRequests - 1)
    this.metrics.averageResponseTime = (totalTime + responseTime) / this.metrics.successfulRequests
  }

  generateRequestId() {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  /**
   * Get API metrics
   */
  getMetrics() {
    return {
      ...this.metrics,
      rateLimitStoreSize: this.rateLimitStore.size,
      requestCacheSize: this.requestCache.size,
      successRate: this.metrics.totalRequests > 0 
        ? (this.metrics.successfulRequests / this.metrics.totalRequests * 100).toFixed(2) + '%'
        : '0%'
    }
  }

  /**
   * Health check
   */
  async healthCheck() {
    return {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      version: API_CONFIG.DEFAULT_VERSION,
      supportedVersions: API_CONFIG.SUPPORTED_VERSIONS,
      metrics: this.getMetrics(),
      environment: getCurrentEnvironment()
    }
  }
}

/**
 * API Error class
 */
class APIError extends Error {
  constructor(status, code, message, details = null) {
    super(message)
    this.name = 'APIError'
    this.status = status
    this.code = code
    this.details = details
  }
}

// Create singleton instance
const apiGatewayService = new APIGatewayService()

export default apiGatewayService
export { APIGatewayService, APIError, API_CONFIG, API_ENDPOINTS }