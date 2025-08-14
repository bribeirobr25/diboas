/**
 * Mock Analytics Provider for diBoaS
 * Development and testing implementation
 */

import logger from '../../../../utils/logger.js'

export class MockAnalyticsProvider {
  constructor(config = {}) {
    this.config = {
      logEvents: config.logEvents !== false,
      simulateLatency: config.simulateLatency !== false,
      ...config
    }
    this.events = []
    this.pageViews = []
    this.users = new Map()
    this.sessions = new Map()
  }

  /**
   * Health check for the provider
   */
  async healthCheck() {
    // Simulate some latency
    if (this.config.simulateLatency) {
      await new Promise(resolve => setTimeout(resolve, 10 + Math.random() * 20))
    }

    return {
      healthy: true,
      timestamp: new Date().toISOString(),
      eventsStored: this.events.length,
      pageViewsStored: this.pageViews.length,
      usersTracked: this.users.size
    }
  }

  /**
   * Track an event
   */
  async trackEvent(eventName, properties = {}) {
    if (this.config.simulateLatency) {
      await new Promise(resolve => setTimeout(resolve, 5 + Math.random() * 15))
    }

    const event = {
      eventName,
      properties,
      timestamp: new Date().toISOString(),
      eventId: this.generateEventId()
    }

    this.events.push(event)

    // Keep only last 1000 events to prevent memory issues
    if (this.events.length > 1000) {
      this.events = this.events.slice(-1000)
    }

    if (this.config.logEvents) {
      logger.debug('Mock Analytics - Event tracked:', {
        eventName,
        propertiesCount: Object.keys(properties).length,
        eventId: event.eventId
      })
    }

    return {
      success: true,
      eventId: event.eventId,
      timestamp: event.timestamp
    }
  }

  /**
   * Track a page view
   */
  async trackPageView(pageName, properties = {}) {
    if (this.config.simulateLatency) {
      await new Promise(resolve => setTimeout(resolve, 5 + Math.random() * 15))
    }

    const pageView = {
      pageName,
      properties,
      timestamp: new Date().toISOString(),
      pageViewId: this.generatePageViewId()
    }

    this.pageViews.push(pageView)

    // Keep only last 1000 page views
    if (this.pageViews.length > 1000) {
      this.pageViews = this.pageViews.slice(-1000)
    }

    if (this.config.logEvents) {
      logger.debug('Mock Analytics - Page view tracked:', {
        pageName,
        propertiesCount: Object.keys(properties).length,
        pageViewId: pageView.pageViewId
      })
    }

    return {
      success: true,
      pageViewId: pageView.pageViewId,
      timestamp: pageView.timestamp
    }
  }

  /**
   * Identify a user
   */
  async identify(userId, traits = {}, options = {}) {
    if (this.config.simulateLatency) {
      await new Promise(resolve => setTimeout(resolve, 10 + Math.random() * 20))
    }

    const user = {
      userId,
      traits,
      options,
      firstSeen: this.users.has(userId) ? this.users.get(userId).firstSeen : new Date().toISOString(),
      lastSeen: new Date().toISOString(),
      updateCount: this.users.has(userId) ? this.users.get(userId).updateCount + 1 : 1
    }

    this.users.set(userId, user)

    if (this.config.logEvents) {
      logger.debug('Mock Analytics - User identified:', {
        userId,
        traitsCount: Object.keys(traits).length,
        updateCount: user.updateCount
      })
    }

    return {
      success: true,
      userId,
      firstSeen: user.firstSeen,
      updateCount: user.updateCount
    }
  }

  /**
   * Track user behavior flow
   */
  async trackUserFlow(flowName, step, properties = {}) {
    return this.trackEvent('user_flow', {
      flowName,
      step,
      ...properties
    })
  }

  /**
   * Track conversion events
   */
  async trackConversion(conversionType, value, properties = {}) {
    return this.trackEvent('conversion', {
      conversionType,
      value,
      ...properties
    })
  }

  /**
   * Track performance metrics
   */
  async trackPerformance(metric, value, unit = 'ms', tags = {}) {
    return this.trackEvent('performance', {
      metric,
      value,
      unit,
      ...tags
    })
  }

  /**
   * Batch track multiple events (mock implementation)
   */
  async batchTrack(events = []) {
    const results = []
    
    for (const event of events) {
      try {
        const result = await this.trackEvent(event.name, event.properties)
        results.push({
          success: true,
          event: event.name,
          eventId: result.eventId
        })
      } catch (error) {
        results.push({
          success: false,
          event: event.name,
          error: error.message
        })
      }
    }

    if (this.config.logEvents) {
      logger.debug('Mock Analytics - Batch tracked:', {
        eventsCount: events.length,
        successCount: results.filter(r => r.success).length,
        failureCount: results.filter(r => !r.success).length
      })
    }

    return results
  }

  /**
   * Get analytics dashboard data (mock)
   */
  async getDashboardData(timeRange = '24h') {
    if (this.config.simulateLatency) {
      await new Promise(resolve => setTimeout(resolve, 50 + Math.random() * 100))
    }

    const now = new Date()
    const hoursBack = timeRange === '24h' ? 24 : 
                     timeRange === '7d' ? 168 : 
                     timeRange === '30d' ? 720 : 24

    // Filter events within time range
    const cutoffTime = new Date(now.getTime() - hoursBack * 60 * 60 * 1000)
    const recentEvents = this.events.filter(event => 
      new Date(event.timestamp) >= cutoffTime
    )
    const recentPageViews = this.pageViews.filter(view => 
      new Date(view.timestamp) >= cutoffTime
    )

    // Generate mock analytics data
    const mockData = {
      pageViews: recentPageViews.length || Math.floor(Math.random() * 1000) + 500,
      uniqueUsers: this.users.size || Math.floor(Math.random() * 200) + 100,
      avgSessionDuration: Math.floor(Math.random() * 300) + 120, // seconds
      bounceRate: Math.random() * 0.4 + 0.2, // 20-60%
      conversionRate: Math.random() * 0.05 + 0.02, // 2-7%
      
      topPages: [
        { page: '/app/dashboard', views: Math.floor(Math.random() * 200) + 100 },
        { page: '/app/portfolio', views: Math.floor(Math.random() * 150) + 75 },
        { page: '/app/transactions', views: Math.floor(Math.random() * 120) + 60 },
        { page: '/app/market', views: Math.floor(Math.random() * 100) + 50 },
        { page: '/app/settings', views: Math.floor(Math.random() * 80) + 40 }
      ],
      
      eventTypes: this.getEventTypeCounts(recentEvents),
      
      userFlow: {
        landing: Math.floor(Math.random() * 500) + 300,
        signup: Math.floor(Math.random() * 200) + 150,
        onboarding: Math.floor(Math.random() * 180) + 120,
        firstTransaction: Math.floor(Math.random() * 150) + 100,
        retained: Math.floor(Math.random() * 120) + 80
      },
      
      deviceBreakdown: {
        desktop: Math.random() * 0.4 + 0.4, // 40-80%
        mobile: Math.random() * 0.4 + 0.15, // 15-55%
        tablet: Math.random() * 0.1 + 0.05  // 5-15%
      },
      
      browserBreakdown: {
        chrome: Math.random() * 0.3 + 0.5,   // 50-80%
        safari: Math.random() * 0.2 + 0.1,   // 10-30%
        firefox: Math.random() * 0.15 + 0.05, // 5-20%
        edge: Math.random() * 0.1 + 0.02      // 2-12%
      },
      
      timeRange,
      generatedAt: now.toISOString(),
      dataSource: 'mock',
      realEventsCount: recentEvents.length,
      realPageViewsCount: recentPageViews.length
    }

    return mockData
  }

  /**
   * Get event type counts
   */
  getEventTypeCounts(events) {
    const counts = {}
    
    events.forEach(event => {
      const eventName = event.eventName
      counts[eventName] = (counts[eventName] || 0) + 1
    })

    // Add some common event types if not present
    if (Object.keys(counts).length === 0) {
      counts['page_view'] = Math.floor(Math.random() * 100) + 50
      counts['button_click'] = Math.floor(Math.random() * 80) + 40
      counts['form_submit'] = Math.floor(Math.random() * 30) + 15
      counts['error_occurred'] = Math.floor(Math.random() * 10) + 2
    }

    return counts
  }

  /**
   * Get stored events (for testing/debugging)
   */
  getStoredEvents(limit = 100) {
    return this.events.slice(-limit)
  }

  /**
   * Get stored page views (for testing/debugging)
   */
  getStoredPageViews(limit = 100) {
    return this.pageViews.slice(-limit)
  }

  /**
   * Get stored users (for testing/debugging)
   */
  getStoredUsers() {
    return Array.from(this.users.values())
  }

  /**
   * Clear stored data
   */
  clearData() {
    this.events = []
    this.pageViews = []
    this.users.clear()
    this.sessions.clear()

    if (this.config.logEvents) {
      logger.debug('Mock Analytics - Data cleared')
    }
  }

  /**
   * Get provider statistics
   */
  getProviderStats() {
    return {
      eventsTracked: this.events.length,
      pageViewsTracked: this.pageViews.length,
      usersTracked: this.users.size,
      sessionsTracked: this.sessions.size,
      config: this.config
    }
  }

  /**
   * Utility methods
   */
  generateEventId() {
    return `mock_event_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  generatePageViewId() {
    return `mock_pv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  /**
   * Get provider information
   */
  getProviderInfo() {
    return {
      name: 'MockAnalyticsProvider',
      type: 'analytics',
      supportedFeatures: [
        'event-tracking',
        'page-views',
        'user-identification',
        'user-flows',
        'conversions',
        'performance-tracking',
        'batch-tracking'
      ],
      eventsStored: this.events.length,
      pageViewsStored: this.pageViews.length,
      usersTracked: this.users.size,
      config: this.config
    }
  }
}

export default MockAnalyticsProvider