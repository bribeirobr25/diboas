/**
 * Analytics React Hooks
 * Provides easy-to-use hooks for analytics tracking in React components
 */

import { useEffect, useCallback, useRef, useState } from 'react'
import analyticsService, { ANALYTICS_CONFIG } from '../services/analytics/AnalyticsService.js'
import { detectCurrentSubdomain } from '../config/subdomains.js'
import { isFeatureEnabled } from '../config/featureFlags.js'
import logger from '../utils/logger.js'

/**
 * Main analytics hook
 */
export function useAnalytics() {
  const [isInitialized, setIsInitialized] = useState(false)
  
  useEffect(() => {
    if (analyticsService.isInitialized) {
      setIsInitialized(true)
    } else {
      // Wait for initialization
      const checkInitialization = () => {
        if (analyticsService.isInitialized) {
          setIsInitialized(true)
        } else {
          setTimeout(checkInitialization, 100)
        }
      }
      checkInitialization()
    }
  }, [])

  const track = useCallback((eventType, properties, options) => {
    analyticsService.trackEvent(eventType, properties, options)
  }, [])

  const trackPageView = useCallback((page, properties) => {
    analyticsService.trackPageView(page, properties)
  }, [])

  const trackUserBehavior = useCallback((action, element, properties) => {
    analyticsService.trackUserBehavior(action, element, properties)
  }, [])

  const trackTransaction = useCallback((type, transactionData) => {
    analyticsService.trackTransaction(type, transactionData)
  }, [])

  const trackFeatureUsage = useCallback((feature, action, properties) => {
    analyticsService.trackFeatureUsage(feature, action, properties)
  }, [])

  const trackError = useCallback((error, context) => {
    analyticsService.trackError(error, context)
  }, [])

  const setUserProperties = useCallback((properties) => {
    analyticsService.setUserProperties(properties)
  }, [])

  return {
    isInitialized,
    track,
    trackPageView,
    trackUserBehavior,
    trackTransaction,
    trackFeatureUsage,
    trackError,
    setUserProperties
  }
}

/**
 * Hook for automatic page view tracking
 */
export function usePageTracking() {
  const { trackPageView, isInitialized } = useAnalytics()
  const previousPath = useRef()

  useEffect(() => {
    if (!isInitialized || !isFeatureEnabled('ANALYTICS_TRACKING')) {
      return
    }

    const currentPath = window.location.pathname + window.location.search

    // Track page view on mount and path changes
    if (currentPath !== previousPath.current) {
      trackPageView()
      previousPath.current = currentPath
    }
  }, [trackPageView, isInitialized])

  // Track page view when URL changes (for SPAs)
  useEffect(() => {
    const handlePopState = () => {
      if (isInitialized) {
        trackPageView()
      }
    }

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [trackPageView, isInitialized])
}

/**
 * Hook for tracking click events
 */
export function useClickTracking() {
  const { trackUserBehavior, isInitialized } = useAnalytics()

  const trackClick = useCallback((element, properties = {}) => {
    if (!isInitialized) return

    const action = element?.dataset?.trackAction || 'click'
    const additionalProps = {
      elementType: element?.tagName?.toLowerCase(),
      elementText: element?.textContent?.slice(0, 50),
      ...properties
    }

    trackUserBehavior(action, element, additionalProps)
  }, [trackUserBehavior, isInitialized])

  return { trackClick }
}

/**
 * Hook for tracking form interactions
 */
export function useFormTracking() {
  const { track, isInitialized } = useAnalytics()

  const trackFormStart = useCallback((formName, properties = {}) => {
    if (!isInitialized) return
    
    track(ANALYTICS_CONFIG.EVENT_TYPES.FORM_SUBMIT, {
      formName,
      action: 'form_started',
      ...properties
    })
  }, [track, isInitialized])

  const trackFormSubmit = useCallback((formName, formData = {}, properties = {}) => {
    if (!isInitialized) return

    track(ANALYTICS_CONFIG.EVENT_TYPES.FORM_SUBMIT, {
      formName,
      action: 'form_submitted',
      fieldCount: Object.keys(formData).length,
      ...properties
    })
  }, [track, isInitialized])

  const trackFormError = useCallback((formName, error, properties = {}) => {
    if (!isInitialized) return

    track(ANALYTICS_CONFIG.EVENT_TYPES.ERROR_OCCURRED, {
      formName,
      action: 'form_error',
      error: error.message,
      ...properties
    })
  }, [track, isInitialized])

  return {
    trackFormStart,
    trackFormSubmit,
    trackFormError
  }
}

/**
 * Hook for tracking search behavior
 */
export function useSearchTracking() {
  const { track, isInitialized } = useAnalytics()

  const trackSearch = useCallback((query, results = {}) => {
    if (!isInitialized) return

    analyticsService.trackSearch(query, results)
  }, [isInitialized])

  const trackSearchFilter = useCallback((filters, resultCount) => {
    if (!isInitialized) return

    track(ANALYTICS_CONFIG.EVENT_TYPES.FILTER, {
      filters,
      resultCount,
      action: 'search_filtered'
    })
  }, [track, isInitialized])

  const trackSearchSort = useCallback((sortBy, sortOrder) => {
    if (!isInitialized) return

    track(ANALYTICS_CONFIG.EVENT_TYPES.SORT, {
      sortBy,
      sortOrder,
      action: 'search_sorted'
    })
  }, [track, isInitialized])

  return {
    trackSearch,
    trackSearchFilter,
    trackSearchSort
  }
}

/**
 * Hook for tracking portfolio interactions
 */
export function usePortfolioTracking() {
  const { isInitialized } = useAnalytics()

  const trackPortfolioView = useCallback((portfolioData) => {
    if (!isInitialized) return
    
    analyticsService.trackPortfolioEvent('view', portfolioData)
  }, [isInitialized])

  const trackAssetView = useCallback((asset, properties = {}) => {
    if (!isInitialized) return

    analyticsService.trackEvent(ANALYTICS_CONFIG.EVENT_TYPES.ASSET_VIEWED, {
      assetSymbol: asset.symbol,
      assetName: asset.name,
      assetType: asset.type,
      currentPrice: asset.price,
      ...properties
    })
  }, [isInitialized])

  const trackPortfolioRebalance = useCallback((strategy, changes = {}) => {
    if (!isInitialized) return

    analyticsService.trackEvent('portfolio_rebalance', {
      strategy,
      changesCount: Object.keys(changes).length,
      ...changes
    })
  }, [isInitialized])

  return {
    trackPortfolioView,
    trackAssetView,
    trackPortfolioRebalance
  }
}

/**
 * Hook for tracking user engagement
 */
export function useEngagementTracking() {
  const { track, isInitialized } = useAnalytics()
  const engagementStartTime = useRef(Date.now())
  const interactionCount = useRef(0)

  const trackEngagement = useCallback((action, properties = {}) => {
    if (!isInitialized) return

    interactionCount.current++
    const sessionDuration = Date.now() - engagementStartTime.current

    track('engagement', {
      action,
      sessionDuration,
      interactionCount: interactionCount.current,
      ...properties
    })
  }, [track, isInitialized])

  const trackContentView = useCallback((contentId, contentType, properties = {}) => {
    if (!isInitialized) return

    track(ANALYTICS_CONFIG.EVENT_TYPES.CONTENT_VIEWED, {
      contentId,
      contentType,
      ...properties
    })
  }, [track, isInitialized])

  const trackVideoPlay = useCallback((videoId, videoTitle, properties = {}) => {
    if (!isInitialized) return

    track(ANALYTICS_CONFIG.EVENT_TYPES.VIDEO_PLAYED, {
      videoId,
      videoTitle,
      action: 'play_started',
      ...properties
    })
  }, [track, isInitialized])

  return {
    trackEngagement,
    trackContentView,
    trackVideoPlay
  }
}

/**
 * Hook for A/B testing and experiments
 */
export function useExperimentTracking() {
  const { isInitialized } = useAnalytics()

  const trackExperimentView = useCallback((experimentName, variation, properties = {}) => {
    if (!isInitialized) return

    analyticsService.trackExperiment(experimentName, variation, {
      action: 'experiment_viewed',
      ...properties
    })
  }, [isInitialized])

  const trackConversion = useCallback((experimentName, variation, conversionType, properties = {}) => {
    if (!isInitialized) return

    analyticsService.trackExperiment(experimentName, variation, {
      action: 'conversion',
      conversionType,
      ...properties
    })
  }, [isInitialized])

  return {
    trackExperimentView,
    trackConversion
  }
}

/**
 * Hook for error tracking
 */
export function useErrorTracking() {
  const { trackError, isInitialized } = useAnalytics()

  // Error boundary integration
  const trackErrorBoundary = useCallback((error, errorInfo) => {
    if (!isInitialized) return

    trackError(error, {
      errorBoundary: true,
      componentStack: errorInfo.componentStack,
      errorInfo
    })
  }, [trackError, isInitialized])

  // API error tracking
  const trackAPIError = useCallback((error, endpoint, method) => {
    if (!isInitialized) return

    analyticsService.trackEvent(ANALYTICS_CONFIG.EVENT_TYPES.API_ERROR, {
      endpoint,
      method,
      statusCode: error.status,
      errorCode: error.code,
      message: error.message
    })
  }, [isInitialized])

  // JavaScript error tracking
  useEffect(() => {
    if (!isInitialized) return

    const handleError = (event) => {
      trackError(event.error || new Error(event.message), {
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        type: 'javascript_error'
      })
    }

    const handleUnhandledRejection = (event) => {
      trackError(new Error(event.reason), {
        type: 'unhandled_promise_rejection'
      })
    }

    window.addEventListener('error', handleError)
    window.addEventListener('unhandledrejection', handleUnhandledRejection)

    return () => {
      window.removeEventListener('error', handleError)
      window.removeEventListener('unhandledrejection', handleUnhandledRejection)
    }
  }, [trackError, isInitialized])

  return {
    trackErrorBoundary,
    trackAPIError
  }
}

/**
 * Hook for performance tracking
 */
export function usePerformanceTracking() {
  const { isInitialized } = useAnalytics()

  const trackPerformance = useCallback((metric, value, properties = {}) => {
    if (!isInitialized) return

    analyticsService.trackPerformance(metric, value, properties)
  }, [isInitialized])

  const trackComponentRender = useCallback((componentName, renderTime) => {
    if (!isInitialized) return

    trackPerformance('component_render', renderTime, {
      componentName,
      subdomain: detectCurrentSubdomain()
    })
  }, [trackPerformance, isInitialized])

  return {
    trackPerformance,
    trackComponentRender
  }
}

/**
 * Hook for getting analytics metrics
 */
export function useAnalyticsMetrics() {
  const [metrics, setMetrics] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const fetchMetrics = useCallback(async (timeframe = '7d', filters = {}) => {
    setLoading(true)
    setError(null)

    try {
      const data = await analyticsService.getMetrics(timeframe, filters)
      setMetrics(data)
    } catch (err) {
      setError(err)
      logger.error('Failed to fetch analytics metrics:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  return {
    metrics,
    loading,
    error,
    fetchMetrics
  }
}

/**
 * HOC for automatic component tracking
 */
export function withAnalytics(WrappedComponent, componentName) {
  return function AnalyticsWrapper(props) {
    const { track, isInitialized } = useAnalytics()

    useEffect(() => {
      if (isInitialized) {
        track('component_mount', {
          componentName,
          props: Object.keys(props)
        })
      }

      return () => {
        if (isInitialized) {
          track('component_unmount', {
            componentName
          })
        }
      }
    }, [track, isInitialized])

    return <WrappedComponent {...props} />
  }
}

/**
 * Hook for custom analytics configuration per component
 */
export function useAnalyticsConfig(config = {}) {
  const { track, isInitialized } = useAnalytics()

  const trackWithConfig = useCallback((eventType, properties = {}) => {
    if (!isInitialized) return

    const enhancedProperties = {
      ...properties,
      ...config.defaultProperties,
      componentConfig: config.componentName
    }

    track(eventType, enhancedProperties, config.options)
  }, [track, isInitialized, config])

  return {
    track: trackWithConfig,
    isInitialized
  }
}