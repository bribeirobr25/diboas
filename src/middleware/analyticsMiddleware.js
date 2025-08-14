/**
 * Analytics Middleware
 * Automatic tracking for API requests, errors, and performance
 */

import analyticsService, { ANALYTICS_CONFIG } from '../services/analytics/AnalyticsService.js'
import { isFeatureEnabled } from '../config/featureFlags.js'
import logger from '../utils/logger.js'

/**
 * API Request Analytics Middleware
 */
export const apiAnalyticsMiddleware = {
  // Request interceptor
  request: async (config) => {
    if (!isFeatureEnabled('ANALYTICS_TRACKING')) {
      return config
    }

    // Start timing the request
    config._analyticsStartTime = Date.now()
    config._analyticsId = `api_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

    // Track API request initiated
    analyticsService.trackEvent('api_request_started', {
      method: config.method?.toUpperCase(),
      endpoint: config.url,
      requestId: config._analyticsId,
      hasAuth: !!config.headers?.Authorization,
      contentType: config.headers?.['Content-Type']
    })

    return config
  },

  // Response interceptor (success)
  response: (response) => {
    if (!isFeatureEnabled('ANALYTICS_TRACKING')) {
      return response
    }

    const config = response.config
    const responseTime = Date.now() - (config._analyticsStartTime || Date.now())

    // Track successful API response
    analyticsService.trackEvent('api_request_completed', {
      method: config.method?.toUpperCase(),
      endpoint: config.url,
      requestId: config._analyticsId,
      statusCode: response.status,
      responseTime,
      success: true,
      responseSize: JSON.stringify(response.data).length
    })

    return response
  },

  // Response interceptor (error)
  responseError: (error) => {
    if (!isFeatureEnabled('ANALYTICS_TRACKING')) {
      return Promise.reject(error)
    }

    const config = error.config
    const responseTime = config?._analyticsStartTime 
      ? Date.now() - config._analyticsStartTime 
      : null

    // Track API error
    analyticsService.trackEvent(ANALYTICS_CONFIG.EVENT_TYPES.API_ERROR, {
      method: config?.method?.toUpperCase(),
      endpoint: config?.url,
      requestId: config?._analyticsId,
      statusCode: error.response?.status,
      errorCode: error.code,
      errorMessage: error.message,
      responseTime,
      success: false,
      isNetworkError: !error.response,
      isTimeout: error.code === 'ECONNABORTED'
    }, { immediate: true })

    return Promise.reject(error)
  }
}

/**
 * Router Analytics Middleware (for React Router)
 */
export const routerAnalyticsMiddleware = (location, action) => {
  if (!isFeatureEnabled('ANALYTICS_TRACKING')) {
    return
  }

  // Track route changes
  analyticsService.trackPageView({
    pathname: location.pathname,
    search: location.search,
    hash: location.hash,
    state: location.state,
    action // 'PUSH', 'REPLACE', 'POP'
  })

  // Track navigation type
  if (action === 'POP') {
    analyticsService.trackEvent('navigation', {
      type: 'browser_back_forward',
      pathname: location.pathname
    })
  } else if (action === 'PUSH') {
    analyticsService.trackEvent('navigation', {
      type: 'programmatic_navigation',
      pathname: location.pathname
    })
  }
}

/**
 * Error Boundary Analytics Middleware
 */
export const errorBoundaryAnalyticsMiddleware = (error, errorInfo) => {
  if (!isFeatureEnabled('ANALYTICS_TRACKING')) {
    return
  }

  analyticsService.trackError(error, {
    errorBoundary: true,
    componentStack: errorInfo.componentStack,
    errorInfo,
    url: window?.location?.href,
    userAgent: navigator?.userAgent
  })
}

/**
 * Performance Analytics Middleware
 */
export const performanceAnalyticsMiddleware = {
  // Track component render performance
  trackComponentRender: (componentName, renderTime) => {
    if (!isFeatureEnabled('ANALYTICS_TRACKING')) {
      return
    }

    analyticsService.trackPerformance('component_render', renderTime, {
      componentName
    })
  },

  // Track page load performance
  trackPageLoad: () => {
    if (!isFeatureEnabled('ANALYTICS_TRACKING') || typeof window === 'undefined') {
      return
    }

    window.addEventListener('load', () => {
      setTimeout(() => {
        const timing = performance.timing
        const loadTime = timing.loadEventEnd - timing.navigationStart

        analyticsService.trackPerformance('page_load', loadTime, {
          domContentLoaded: timing.domContentLoadedEventEnd - timing.navigationStart,
          firstByte: timing.responseStart - timing.navigationStart,
          domComplete: timing.domComplete - timing.navigationStart,
          loadEventStart: timing.loadEventStart - timing.navigationStart
        })
      }, 0)
    })
  },

  // Track resource loading performance
  trackResourceTiming: () => {
    if (!isFeatureEnabled('ANALYTICS_TRACKING') || typeof window === 'undefined') {
      return
    }

    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.entryType === 'resource') {
          analyticsService.trackPerformance('resource_load', entry.duration, {
            resourceType: entry.initiatorType,
            resourceName: entry.name.split('/').pop(),
            transferSize: entry.transferSize,
            responseStart: entry.responseStart,
            responseEnd: entry.responseEnd
          })
        }
      }
    })

    try {
      observer.observe({ entryTypes: ['resource'] })
    } catch (error) {
      logger.warn('Performance observer not supported:', error)
    }
  }
}

/**
 * User Interaction Analytics Middleware
 */
export const userInteractionMiddleware = {
  // Setup click tracking
  setupClickTracking: () => {
    if (!isFeatureEnabled('ANALYTICS_TRACKING') || typeof document === 'undefined') {
      return
    }

    document.addEventListener('click', (event) => {
      const element = event.target
      
      // Skip if element has data-analytics-ignore
      if (element.closest('[data-analytics-ignore]')) {
        return
      }

      // Track click with enhanced context
      analyticsService.trackUserBehavior('click', element, {
        elementTag: element.tagName.toLowerCase(),
        elementText: element.textContent?.slice(0, 100),
        elementClass: element.className,
        elementId: element.id,
        elementType: element.type,
        elementHref: element.href,
        clickX: event.clientX,
        clickY: event.clientY,
        ctrlKey: event.ctrlKey,
        shiftKey: event.shiftKey,
        altKey: event.altKey,
        metaKey: event.metaKey
      })
    })
  },

  // Setup form tracking
  setupFormTracking: () => {
    if (!isFeatureEnabled('ANALYTICS_TRACKING') || typeof document === 'undefined') {
      return
    }

    document.addEventListener('submit', (event) => {
      const form = event.target
      const formData = new FormData(form)
      const fields = Array.from(formData.keys())

      analyticsService.trackEvent(ANALYTICS_CONFIG.EVENT_TYPES.FORM_SUBMIT, {
        formId: form.id,
        formClass: form.className,
        formAction: form.action,
        formMethod: form.method,
        fieldCount: fields.length,
        fields: fields.filter(field => !field.includes('password')), // Exclude password fields
        formValid: form.checkValidity()
      })
    })

    // Track form focus events
    document.addEventListener('focusin', (event) => {
      const element = event.target
      
      if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA' || element.tagName === 'SELECT') {
        analyticsService.trackEvent('form_field_focus', {
          fieldType: element.type,
          fieldName: element.name,
          fieldId: element.id,
          formId: element.form?.id,
          formClass: element.form?.className
        })
      }
    })
  },

  // Setup scroll tracking
  setupScrollTracking: () => {
    if (!isFeatureEnabled('ANALYTICS_TRACKING') || typeof window === 'undefined') {
      return
    }

    let scrollDepth = 0
    let maxScrollDepth = 0

    const trackScrollDepth = () => {
      const currentScrollDepth = Math.round(
        (window.scrollY / (document.body.scrollHeight - window.innerHeight)) * 100
      )

      if (currentScrollDepth > maxScrollDepth) {
        maxScrollDepth = currentScrollDepth

        // Track scroll milestones
        if (maxScrollDepth >= 25 && scrollDepth < 25) {
          analyticsService.trackEvent('scroll_depth', { depth: 25 })
        } else if (maxScrollDepth >= 50 && scrollDepth < 50) {
          analyticsService.trackEvent('scroll_depth', { depth: 50 })
        } else if (maxScrollDepth >= 75 && scrollDepth < 75) {
          analyticsService.trackEvent('scroll_depth', { depth: 75 })
        } else if (maxScrollDepth >= 100 && scrollDepth < 100) {
          analyticsService.trackEvent('scroll_depth', { depth: 100 })
        }

        scrollDepth = maxScrollDepth
      }
    }

    let scrollTimer = null
    window.addEventListener('scroll', () => {
      if (scrollTimer) {
        clearTimeout(scrollTimer)
      }
      
      scrollTimer = setTimeout(trackScrollDepth, 100)
    })
  }
}

/**
 * Session Analytics Middleware
 */
export const sessionAnalyticsMiddleware = {
  // Track session start
  trackSessionStart: () => {
    if (!isFeatureEnabled('ANALYTICS_TRACKING')) {
      return
    }

    analyticsService.trackEvent('session_start', {
      timestamp: Date.now(),
      referrer: document?.referrer,
      landingPage: window?.location?.href
    })
  },

  // Track session end
  trackSessionEnd: () => {
    if (!isFeatureEnabled('ANALYTICS_TRACKING')) {
      return
    }

    analyticsService.trackEvent('session_end', {
      timestamp: Date.now()
    }, { immediate: true })
  },

  // Setup visibility tracking
  setupVisibilityTracking: () => {
    if (!isFeatureEnabled('ANALYTICS_TRACKING') || typeof document === 'undefined') {
      return
    }

    let sessionStartTime = Date.now()
    let totalVisibleTime = 0
    let lastVisibilityChange = Date.now()

    document.addEventListener('visibilitychange', () => {
      const now = Date.now()

      if (document.visibilityState === 'visible') {
        lastVisibilityChange = now
        analyticsService.trackEvent('page_visible', {
          timestamp: now
        })
      } else {
        const visibleDuration = now - lastVisibilityChange
        totalVisibleTime += visibleDuration

        analyticsService.trackEvent('page_hidden', {
          timestamp: now,
          visibleDuration,
          totalVisibleTime
        })
      }
    })

    // Track session engagement on unload
    window.addEventListener('beforeunload', () => {
      const sessionDuration = Date.now() - sessionStartTime
      
      analyticsService.trackEvent('session_engagement', {
        sessionDuration,
        totalVisibleTime,
        engagementRate: totalVisibleTime / sessionDuration
      }, { immediate: true })
    })
  }
}

/**
 * Initialize all analytics middleware
 */
export const initializeAnalyticsMiddleware = () => {
  if (!isFeatureEnabled('ANALYTICS_TRACKING')) {
    logger.info('Analytics tracking disabled')
    return
  }

  logger.info('Initializing analytics middleware')

  // Initialize user interaction tracking
  userInteractionMiddleware.setupClickTracking()
  userInteractionMiddleware.setupFormTracking()
  userInteractionMiddleware.setupScrollTracking()

  // Initialize performance tracking
  performanceAnalyticsMiddleware.trackPageLoad()
  performanceAnalyticsMiddleware.trackResourceTiming()

  // Initialize session tracking
  sessionAnalyticsMiddleware.trackSessionStart()
  sessionAnalyticsMiddleware.setupVisibilityTracking()

  // Setup unload tracking
  window.addEventListener('beforeunload', () => {
    sessionAnalyticsMiddleware.trackSessionEnd()
  })

  logger.info('Analytics middleware initialized successfully')
}

export default {
  apiAnalyticsMiddleware,
  routerAnalyticsMiddleware,
  errorBoundaryAnalyticsMiddleware,
  performanceAnalyticsMiddleware,
  userInteractionMiddleware,
  sessionAnalyticsMiddleware,
  initializeAnalyticsMiddleware
}