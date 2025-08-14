/**
 * Analytics Provider Registry
 * Manages analytics providers with abstraction layer
 */

import { BaseProviderRegistry } from '../BaseProviderRegistry.js'
import logger from '../../../utils/logger.js'

export class AnalyticsProviderRegistry extends BaseProviderRegistry {
  constructor() {
    super('analytics')
  }

  /**
   * Track an event through the best available provider
   */
  async trackEvent(eventName, properties = {}, options = {}) {
    return this.executeWithFailover(
      async (provider) => {
        const validatedProperties = this.validateEventProperties(properties)
        
        return await provider.trackEvent(eventName, {
          ...validatedProperties,
          timestamp: new Date().toISOString(),
          sessionId: options.sessionId,
          userId: options.userId
        })
      },
      'trackEvent',
      { eventName, properties }
    )
  }

  /**
   * Track a page view
   */
  async trackPageView(pageName, properties = {}, options = {}) {
    return this.executeWithFailover(
      async (provider) => {
        return await provider.trackPageView(pageName, {
          ...properties,
          url: window?.location?.href,
          referrer: document?.referrer,
          timestamp: new Date().toISOString()
        })
      },
      'trackPageView',
      { pageName, properties }
    )
  }

  /**
   * Identify a user
   */
  async identify(userId, traits = {}, options = {}) {
    return this.executeWithFailover(
      async (provider) => {
        const validatedTraits = this.validateUserTraits(traits)
        
        return await provider.identify(userId, validatedTraits, {
          ...options,
          timestamp: new Date().toISOString()
        })
      },
      'identify',
      { userId, traits }
    )
  }

  /**
   * Track user behavior flow
   */
  async trackUserFlow(flowName, step, properties = {}) {
    return this.executeWithFailover(
      async (provider) => {
        return await provider.trackUserFlow(flowName, step, {
          ...properties,
          timestamp: new Date().toISOString()
        })
      },
      'trackUserFlow',
      { flowName, step, properties }
    )
  }

  /**
   * Track conversion events
   */
  async trackConversion(conversionType, value, properties = {}) {
    return this.executeWithFailover(
      async (provider) => {
        return await provider.trackConversion(conversionType, value, {
          ...properties,
          currency: properties.currency || 'USD',
          timestamp: new Date().toISOString()
        })
      },
      'trackConversion',
      { conversionType, value, properties }
    )
  }

  /**
   * Track performance metrics
   */
  async trackPerformance(metric, value, unit = 'ms', tags = {}) {
    return this.executeWithFailover(
      async (provider) => {
        return await provider.trackPerformance(metric, value, unit, {
          ...tags,
          timestamp: new Date().toISOString()
        })
      },
      'trackPerformance',
      { metric, value, unit, tags }
    )
  }

  /**
   * Batch track multiple events
   */
  async batchTrack(events = []) {
    return this.executeWithFailover(
      async (provider) => {
        if (!provider.batchTrack) {
          // Fallback to individual tracking if batch not supported
          const results = []
          for (const event of events) {
            try {
              const result = await provider.trackEvent(event.name, event.properties)
              results.push({ success: true, event: event.name, result })
            } catch (error) {
              results.push({ success: false, event: event.name, error: error.message })
            }
          }
          return results
        }
        
        return await provider.batchTrack(events)
      },
      'batchTrack',
      { eventCount: events.length }
    )
  }

  /**
   * Validate event properties
   */
  validateEventProperties(properties) {
    const validated = { ...properties }
    
    // Remove any PII data
    const piiFields = ['ssn', 'creditCard', 'password', 'pin']
    piiFields.forEach(field => delete validated[field])
    
    // Ensure proper types
    Object.keys(validated).forEach(key => {
      if (validated[key] === undefined || validated[key] === null) {
        delete validated[key]
      }
    })
    
    return validated
  }

  /**
   * Validate user traits
   */
  validateUserTraits(traits) {
    const validated = { ...traits }
    
    // Standardize common trait names
    if (validated.email) {
      validated.email = validated.email.toLowerCase()
    }
    
    // Remove sensitive data
    delete validated.password
    delete validated.ssn
    delete validated.creditCardNumber
    
    return validated
  }

  /**
   * Get analytics dashboard data
   */
  async getDashboardData(timeRange = '24h') {
    const provider = this.getBestProvider()
    if (!provider) {
      throw new Error('No analytics provider available')
    }

    try {
      return await provider.getDashboardData(timeRange)
    } catch (error) {
      logger.error('Failed to get analytics dashboard data', {
        error: error.message,
        provider: provider.name,
        timeRange
      })
      
      // Return mock data for development
      return this.getMockDashboardData(timeRange)
    }
  }

  /**
   * Get mock dashboard data
   */
  getMockDashboardData(timeRange) {
    return {
      pageViews: 1234,
      uniqueUsers: 567,
      avgSessionDuration: 245, // seconds
      bounceRate: 0.35,
      conversionRate: 0.045,
      topPages: [
        { page: '/app/dashboard', views: 345 },
        { page: '/app/investments', views: 234 },
        { page: '/app/banking', views: 189 }
      ],
      userFlow: {
        landing: 1000,
        signup: 450,
        onboarding: 380,
        firstTransaction: 245,
        retained: 198
      },
      timeRange
    }
  }
}

// Export singleton instance
export const analyticsProviderRegistry = new AnalyticsProviderRegistry()