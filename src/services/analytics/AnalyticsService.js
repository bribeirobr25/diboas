/**
 * Advanced Analytics Service
 * Comprehensive user behavior tracking and analytics
 */

import { analyticsProviderRegistry } from '../integrations/analytics/AnalyticsProviderRegistry.js'
import { apiGatewayProviderRegistry } from '../integrations/api/APIGatewayProviderRegistry.js'
import jwtTokenService from '../auth/JWTTokenService.js'
import { getApiConfig, getCurrentEnvironment, isProduction } from '../../config/environments.js'
import { detectCurrentSubdomain } from '../../config/subdomains.js'
import { isFeatureEnabled } from '../../config/featureFlags.js'
import logger from '../../utils/logger.js'

// Analytics Configuration
const ANALYTICS_CONFIG = {
  BATCH_SIZE: 50,
  FLUSH_INTERVAL: 30000, // 30 seconds
  RETENTION_DAYS: 90,
  ENDPOINTS: {
    TRACK_EVENT: '/analytics/events',
    TRACK_PAGE: '/analytics/pageviews',
    TRACK_USER: '/analytics/users',
    GET_METRICS: '/analytics/metrics',
    GET_FUNNEL: '/analytics/funnel',
    GET_COHORT: '/analytics/cohort'
  },
  EVENT_TYPES: {
    // Page Navigation
    PAGE_VIEW: 'page_view',
    PAGE_EXIT: 'page_exit',
    
    // User Actions
    BUTTON_CLICK: 'button_click',
    FORM_SUBMIT: 'form_submit',
    SEARCH: 'search',
    FILTER: 'filter',
    SORT: 'sort',
    
    // Financial Actions
    TRANSACTION_INITIATED: 'transaction_initiated',
    TRANSACTION_COMPLETED: 'transaction_completed',
    TRANSACTION_FAILED: 'transaction_failed',
    PORTFOLIO_VIEWED: 'portfolio_viewed',
    ASSET_VIEWED: 'asset_viewed',
    
    // Engagement
    CONTENT_VIEWED: 'content_viewed',
    VIDEO_PLAYED: 'video_played',
    DOCUMENT_DOWNLOADED: 'document_downloaded',
    FEATURE_USED: 'feature_used',
    
    // Errors
    ERROR_OCCURRED: 'error_occurred',
    API_ERROR: 'api_error',
    
    // Custom Events
    CUSTOM: 'custom'
  },
  SAMPLING_RATES: {
    development: 1.0,
    staging: 0.5,
    production: 0.1
  }
}

class AnalyticsService {
  constructor() {
    this.eventQueue = []
    this.userSession = null
    this.pageSession = null
    this.isInitialized = false
    this.flushTimer = null
    this.deviceInfo = null
    this.performanceMetrics = new Map()
    
    // Initialize immediately
    this.initialize()
    
    // Setup automatic flushing
    this.setupAutoFlush()
    
    // Setup page visibility tracking
    this.setupPageVisibility()
    
    // Setup performance monitoring
    this.setupPerformanceMonitoring()
  }

  /**
   * Initialize analytics service
   */
  async initialize() {
    try {
      // Get user info if authenticated
      const isAuthenticated = await jwtTokenService.isAuthenticated()
      if (isAuthenticated) {
        const tokenInfo = await jwtTokenService.getTokenInfo()
        this.userSession = {
          userId: tokenInfo?.decoded?.sub,
          email: tokenInfo?.decoded?.email,
          tier: tokenInfo?.decoded?.tier || 'FREE',
          roles: tokenInfo?.decoded?.roles || []
        }
      }
      
      // Generate session ID
      this.pageSession = {
        sessionId: this.generateSessionId(),
        startTime: Date.now(),
        subdomain: detectCurrentSubdomain(),
        environment: getCurrentEnvironment(),
        userAgent: navigator?.userAgent,
        referrer: document?.referrer,
        url: window?.location?.href
      }
      
      // Collect device info
      this.deviceInfo = await this.collectDeviceInfo()
      
      // Track initial page view
      this.trackPageView()
      
      this.isInitialized = true
      logger.info('Analytics service initialized', {
        sessionId: this.pageSession.sessionId,
        subdomain: this.pageSession.subdomain
      })
      
    } catch (error) {
      logger.error('Failed to initialize analytics service:', error)
    }
  }

  /**
   * Track custom event
   */
  async trackEvent(eventType, properties = {}, options = {}) {
    if (!this.shouldTrack()) {
      return
    }

    try {
      // Use analytics provider registry for tracking
      await analyticsProviderRegistry.trackEvent(eventType, {
        ...properties,
        sessionId: this.pageSession?.sessionId,
        userId: this.userSession?.userId,
        subdomain: detectCurrentSubdomain(),
        url: window?.location?.href,
        pathname: window?.location?.pathname,
        userAgent: navigator?.userAgent,
        ...this.deviceInfo,
        ...this.getFeatureFlagContext()
      }, {
        ...options,
        sessionId: this.pageSession?.sessionId,
        userId: this.userSession?.userId
      })
      
      // Also queue for local batch processing as fallback
      const event = {
        type: eventType,
        properties: {
          ...properties,
          timestamp: Date.now(),
          sessionId: this.pageSession?.sessionId,
          userId: this.userSession?.userId,
          subdomain: detectCurrentSubdomain(),
          url: window?.location?.href,
          pathname: window?.location?.pathname,
          userAgent: navigator?.userAgent,
          ...this.deviceInfo,
          ...this.getFeatureFlagContext()
        },
        metadata: {
          eventId: this.generateEventId(),
          environment: getCurrentEnvironment(),
          version: '1.0.0',
          ...options
        }
      }
      
      this.queueEvent(event)
      
      // Immediate flush for critical events
      if (options.immediate || this.isCriticalEvent(eventType)) {
        this.flush()
      }
      
    } catch (error) {
      logger.error('Failed to track event through provider registry:', error)
      
      // Fallback to local queueing
      const event = {
        type: eventType,
        properties: {
          ...properties,
          timestamp: Date.now(),
          sessionId: this.pageSession?.sessionId,
          userId: this.userSession?.userId,
          subdomain: detectCurrentSubdomain(),
          url: window?.location?.href,
          pathname: window?.location?.pathname,
          userAgent: navigator?.userAgent,
          ...this.deviceInfo,
          ...this.getFeatureFlagContext()
        },
        metadata: {
          eventId: this.generateEventId(),
          environment: getCurrentEnvironment(),
          version: '1.0.0',
          ...options
        }
      }
      
      this.queueEvent(event)
    }
  }

  /**
   * Track page view
   */
  async trackPageView(page = null, properties = {}) {
    const pageInfo = page || {
      title: document?.title,
      url: window?.location?.href,
      pathname: window?.location?.pathname,
      search: window?.location?.search,
      hash: window?.location?.hash,
      referrer: document?.referrer
    }
    
    try {
      // Use analytics provider registry for page view tracking
      await analyticsProviderRegistry.trackPageView(pageInfo.pathname, {
        ...pageInfo,
        ...properties
      })
    } catch (error) {
      logger.error('Failed to track page view through provider registry:', error)
    }
    
    // Also use local tracking as fallback
    await this.trackEvent(ANALYTICS_CONFIG.EVENT_TYPES.PAGE_VIEW, {
      ...pageInfo,
      ...properties
    })
  }

  /**
   * Track user behavior
   */
  trackUserBehavior(action, element, properties = {}) {
    this.trackEvent(ANALYTICS_CONFIG.EVENT_TYPES.BUTTON_CLICK, {
      action,
      element,
      elementText: element?.textContent?.slice(0, 100),
      elementClass: element?.className,
      elementId: element?.id,
      xpath: this.getElementXPath(element),
      ...properties
    })
  }

  /**
   * Track transaction event
   */
  trackTransaction(type, transactionData = {}) {
    const eventType = type === 'initiated' ? ANALYTICS_CONFIG.EVENT_TYPES.TRANSACTION_INITIATED
                    : type === 'completed' ? ANALYTICS_CONFIG.EVENT_TYPES.TRANSACTION_COMPLETED
                    : ANALYTICS_CONFIG.EVENT_TYPES.TRANSACTION_FAILED
    
    this.trackEvent(eventType, {
      transactionId: transactionData.id,
      amount: transactionData.amount,
      currency: transactionData.currency,
      type: transactionData.type,
      method: transactionData.method,
      fees: transactionData.fees,
      ...transactionData
    }, { immediate: true })
  }

  /**
   * Track portfolio interaction
   */
  trackPortfolioEvent(action, portfolioData = {}) {
    this.trackEvent(ANALYTICS_CONFIG.EVENT_TYPES.PORTFOLIO_VIEWED, {
      action,
      totalValue: portfolioData.totalValue,
      assetCount: portfolioData.assets?.length,
      topAsset: portfolioData.topAsset,
      performance24h: portfolioData.performance24h,
      performanceTotal: portfolioData.performanceTotal,
      ...portfolioData
    })
  }

  /**
   * Track search behavior
   */
  trackSearch(query, results = {}) {
    this.trackEvent(ANALYTICS_CONFIG.EVENT_TYPES.SEARCH, {
      query: query?.slice(0, 100), // Limit query length
      resultCount: results.count,
      categories: results.categories,
      filters: results.filters,
      sortBy: results.sortBy,
      timeToResults: results.timeToResults
    })
  }

  /**
   * Track feature usage
   */
  trackFeatureUsage(feature, action = 'used', properties = {}) {
    this.trackEvent(ANALYTICS_CONFIG.EVENT_TYPES.FEATURE_USED, {
      feature,
      action,
      enabled: isFeatureEnabled(feature),
      ...properties
    })
  }

  /**
   * Track error events
   */
  trackError(error, context = {}) {
    const errorEvent = {
      message: error.message,
      stack: error.stack?.slice(0, 1000), // Limit stack trace
      name: error.name,
      code: error.code,
      context,
      url: window?.location?.href,
      userAgent: navigator?.userAgent
    }
    
    this.trackEvent(ANALYTICS_CONFIG.EVENT_TYPES.ERROR_OCCURRED, errorEvent, {
      immediate: true
    })
  }

  /**
   * Track performance metrics
   */
  trackPerformance(metric, value, properties = {}) {
    this.performanceMetrics.set(metric, {
      value,
      timestamp: Date.now(),
      ...properties
    })
    
    // Track navigation timing
    if (metric === 'page_load' && performance.timing) {
      const timing = performance.timing
      this.trackEvent('performance', {
        metric,
        value,
        navigationStart: timing.navigationStart,
        loadEventEnd: timing.loadEventEnd,
        domContentLoaded: timing.domContentLoadedEventEnd - timing.navigationStart,
        firstContentfulPaint: this.getFirstContentfulPaint(),
        ...properties
      })
    }
  }

  /**
   * Set user properties
   */
  setUserProperties(properties) {
    if (!this.userSession) {
      this.userSession = {}
    }
    
    Object.assign(this.userSession, properties)
    
    this.trackEvent(ANALYTICS_CONFIG.EVENT_TYPES.TRACK_USER, {
      action: 'properties_updated',
      properties
    })
  }

  /**
   * Track conversion funnel
   */
  trackFunnelStep(funnelName, stepName, stepData = {}) {
    this.trackEvent('funnel_step', {
      funnelName,
      stepName,
      stepIndex: stepData.index,
      totalSteps: stepData.total,
      timeToStep: stepData.timeToStep,
      ...stepData
    })
  }

  /**
   * Track A/B test variation
   */
  trackExperiment(experimentName, variation, properties = {}) {
    this.trackEvent('experiment', {
      experimentName,
      variation,
      ...properties
    })
  }

  /**
   * Get analytics metrics
   */
  async getMetrics(timeframe = '7d', filters = {}) {
    try {
      const response = await this.makeRequest('GET', ANALYTICS_CONFIG.ENDPOINTS.GET_METRICS, {
        query: {
          timeframe,
          ...filters
        }
      })
      
      return response.data
      
    } catch (error) {
      logger.error('Failed to get analytics metrics:', error)
      throw error
    }
  }

  /**
   * Get funnel analysis
   */
  async getFunnelAnalysis(funnelName, timeframe = '30d') {
    try {
      const response = await this.makeRequest('GET', ANALYTICS_CONFIG.ENDPOINTS.GET_FUNNEL, {
        query: {
          funnel: funnelName,
          timeframe
        }
      })
      
      return response.data
      
    } catch (error) {
      logger.error('Failed to get funnel analysis:', error)
      throw error
    }
  }

  /**
   * Get cohort analysis
   */
  async getCohortAnalysis(cohortType = 'weekly', timeframe = '12w') {
    try {
      const response = await this.makeRequest('GET', ANALYTICS_CONFIG.ENDPOINTS.GET_COHORT, {
        query: {
          type: cohortType,
          timeframe
        }
      })
      
      return response.data
      
    } catch (error) {
      logger.error('Failed to get cohort analysis:', error)
      throw error
    }
  }

  /**
   * Flush events to server
   */
  async flush() {
    if (this.eventQueue.length === 0) {
      return
    }
    
    const events = [...this.eventQueue]
    this.eventQueue = []
    
    try {
      await this.makeRequest('POST', ANALYTICS_CONFIG.ENDPOINTS.TRACK_EVENT, {
        body: {
          events,
          session: this.pageSession,
          user: this.userSession,
          device: this.deviceInfo
        }
      })
      
      logger.debug(`Flushed ${events.length} analytics events`)
      
    } catch (error) {
      logger.error('Failed to flush analytics events:', error)
      // Re-queue events on failure
      this.eventQueue.unshift(...events)
    }
  }

  /**
   * Queue event for batch processing
   */
  queueEvent(event) {
    this.eventQueue.push(event)
    
    // Flush if queue is full
    if (this.eventQueue.length >= ANALYTICS_CONFIG.BATCH_SIZE) {
      this.flush()
    }
  }

  /**
   * Setup automatic event flushing
   */
  setupAutoFlush() {
    this.flushTimer = setInterval(() => {
      this.flush()
    }, ANALYTICS_CONFIG.FLUSH_INTERVAL)
    
    // Flush on page unload
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', () => {
        this.flush()
      })
      
      window.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
          this.flush()
        }
      })
    }
  }

  /**
   * Setup page visibility tracking
   */
  setupPageVisibility() {
    if (typeof document === 'undefined') return
    
    let startTime = Date.now()
    
    document.addEventListener('visibilitychange', () => {
      const now = Date.now()
      
      if (document.visibilityState === 'hidden') {
        const timeOnPage = now - startTime
        this.trackEvent('page_engagement', {
          timeOnPage,
          visibilityState: 'hidden'
        })
      } else {
        startTime = now
        this.trackEvent('page_engagement', {
          visibilityState: 'visible'
        })
      }
    })
  }

  /**
   * Setup performance monitoring
   */
  setupPerformanceMonitoring() {
    if (typeof window === 'undefined' || !window.performance) return
    
    // Track page load performance
    window.addEventListener('load', () => {
      setTimeout(() => {
        const timing = performance.timing
        const loadTime = timing.loadEventEnd - timing.navigationStart
        
        this.trackPerformance('page_load', loadTime, {
          domContentLoaded: timing.domContentLoadedEventEnd - timing.navigationStart,
          firstByte: timing.responseStart - timing.navigationStart,
          domComplete: timing.domComplete - timing.navigationStart
        })
      }, 0)
    })
    
    // Track Core Web Vitals
    if ('web-vital' in window) {
      this.trackWebVitals()
    }
  }

  /**
   * Track Core Web Vitals
   */
  trackWebVitals() {
    // This would integrate with web-vitals library
    // For now, we'll track basic metrics
    try {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.entryType === 'navigation') {
            this.trackPerformance('navigation', entry.duration, {
              type: entry.type,
              redirectCount: entry.redirectCount
            })
          }
        }
      })
      
      observer.observe({ entryTypes: ['navigation'] })
    } catch (error) {
      logger.warn('Performance observer not supported:', error)
    }
  }

  /**
   * Utility methods
   */
  shouldTrack() {
    if (!isFeatureEnabled('ANALYTICS_TRACKING')) {
      return false
    }
    
    const environment = getCurrentEnvironment()
    const samplingRate = ANALYTICS_CONFIG.SAMPLING_RATES[environment] || 0.1
    
    return Math.random() < samplingRate
  }

  isCriticalEvent(eventType) {
    return [
      ANALYTICS_CONFIG.EVENT_TYPES.TRANSACTION_COMPLETED,
      ANALYTICS_CONFIG.EVENT_TYPES.TRANSACTION_FAILED,
      ANALYTICS_CONFIG.EVENT_TYPES.ERROR_OCCURRED,
      ANALYTICS_CONFIG.EVENT_TYPES.API_ERROR
    ].includes(eventType)
  }

  getFeatureFlagContext() {
    // Get enabled feature flags for context
    const flags = {}
    // This would iterate through feature flags
    // For now, return basic context
    return {
      featureFlags: flags,
      subdomain: detectCurrentSubdomain()
    }
  }

  async collectDeviceInfo() {
    const deviceInfo = {
      screenWidth: screen?.width,
      screenHeight: screen?.height,
      colorDepth: screen?.colorDepth,
      pixelRatio: window?.devicePixelRatio,
      timezone: Intl?.DateTimeFormat()?.resolvedOptions()?.timeZone,
      language: navigator?.language,
      languages: navigator?.languages,
      platform: navigator?.platform,
      cookieEnabled: navigator?.cookieEnabled,
      onLine: navigator?.onLine
    }
    
    // Add connection info if available
    if ('connection' in navigator) {
      deviceInfo.connection = {
        effectiveType: navigator.connection.effectiveType,
        downlink: navigator.connection.downlink,
        rtt: navigator.connection.rtt
      }
    }
    
    return deviceInfo
  }

  getElementXPath(element) {
    if (!element) return null
    
    if (element.id) {
      return `//*[@id="${element.id}"]`
    }
    
    if (element === document.body) {
      return '/html/body'
    }
    
    let ix = 0
    const siblings = element.parentNode?.childNodes || []
    
    for (let i = 0; i < siblings.length; i++) {
      const sibling = siblings[i]
      if (sibling === element) {
        return this.getElementXPath(element.parentNode) + '/' + element.tagName.toLowerCase() + '[' + (ix + 1) + ']'
      }
      if (sibling.nodeType === 1 && sibling.tagName === element.tagName) {
        ix++
      }
    }
  }

  getFirstContentfulPaint() {
    try {
      const paintEntries = performance.getEntriesByType('paint')
      const fcp = paintEntries.find(entry => entry.name === 'first-contentful-paint')
      return fcp?.startTime || null
    } catch (error) {
      return null
    }
  }

  generateSessionId() {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  generateEventId() {
    return `event_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  async makeRequest(method, endpoint, options = {}) {
    try {
      // Use API Gateway provider registry for all requests
      const result = await apiGatewayProviderRegistry.makeAuthenticatedRequest(method, `/api/v2${endpoint}`, {
        body: options.body,
        query: options.query,
        headers: {
          'Content-Type': 'application/json',
          'X-Subdomain': detectCurrentSubdomain(),
          ...options.headers
        },
        timeout: options.timeout || 30000
      })
      
      return result.data
      
    } catch (error) {
      logger.error('Analytics API request failed through provider registry:', error)
      
      // Fallback to direct request if provider registry fails
      const apiConfig = getApiConfig()
      let url = `${apiConfig.baseUrl}/api/v2${endpoint}`
      
      const requestOptions = {
        method,
        headers: {
          'Content-Type': 'application/json',
          'X-Subdomain': detectCurrentSubdomain()
        }
      }
      
      // Add auth header if available
      const accessToken = await jwtTokenService.getAccessToken()
      if (accessToken) {
        requestOptions.headers.Authorization = `Bearer ${accessToken}`
      }
      
      // Add body for POST requests
      if (options.body) {
        requestOptions.body = JSON.stringify(options.body)
      }
      
      // Add query parameters
      if (options.query) {
        const params = new URLSearchParams(options.query)
        const separator = url.includes('?') ? '&' : '?'
        url += separator + params.toString()
      }
      
      const response = await fetch(url, requestOptions)
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(`Analytics API error: ${errorData.message || response.statusText}`)
      }
      
      return response.json()
    }
  }

  /**
   * Cleanup when service is destroyed
   */
  destroy() {
    if (this.flushTimer) {
      clearInterval(this.flushTimer)
    }
    
    // Final flush
    this.flush()
    
    this.eventQueue = []
    this.performanceMetrics.clear()
  }
}

// Create singleton instance
const analyticsService = new AnalyticsService()

export default analyticsService
export { AnalyticsService, ANALYTICS_CONFIG }