/**
 * Analytics Service Tests
 * Comprehensive test suite for the analytics service
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import analyticsService, { AnalyticsService, ANALYTICS_CONFIG } from '../../src/services/analytics/AnalyticsService.js'

// Mock dependencies
vi.mock('../../src/services/auth/JWTTokenService.js', () => ({
  default: {
    isAuthenticated: vi.fn(() => Promise.resolve(true)),
    getTokenInfo: vi.fn(() => Promise.resolve({
      decoded: {
        sub: 'user123',
        email: 'test@example.com',
        tier: 'PREMIUM',
        roles: ['user']
      }
    })),
    getAccessToken: vi.fn(() => Promise.resolve('mock-token'))
  }
}))

vi.mock('../../src/config/environments.js', () => ({
  getApiConfig: vi.fn(() => ({
    baseUrl: 'https://api.test.com'
  })),
  getCurrentEnvironment: vi.fn(() => 'test'),
  isProduction: vi.fn(() => false)
}))

vi.mock('../../src/config/subdomains.js', () => ({
  detectCurrentSubdomain: vi.fn(() => 'dapp')
}))

vi.mock('../../src/config/featureFlags.js', () => ({
  isFeatureEnabled: vi.fn((flag) => {
    const enabledFlags = [
      'ANALYTICS_TRACKING',
      'ADVANCED_ANALYTICS'
    ]
    return enabledFlags.includes(flag)
  })
}))

vi.mock('../../src/utils/logger.js', () => ({
  default: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn()
  }
}))

// Mock global objects
global.fetch = vi.fn()
global.performance = {
  timing: {
    navigationStart: 0,
    loadEventEnd: 1000,
    domContentLoadedEventEnd: 800,
    responseStart: 200,
    domComplete: 950,
    loadEventStart: 980
  },
  getEntriesByType: vi.fn(() => [])
}

global.document = {
  title: 'Test Page',
  referrer: 'https://google.com',
  visibilityState: 'visible'
}

global.window = {
  location: {
    href: 'https://dapp.test.com/dashboard',
    pathname: '/dashboard',
    search: '?tab=overview',
    hash: '#section1'
  },
  scrollY: 100,
  innerHeight: 800
}

global.navigator = {
  userAgent: 'Mozilla/5.0 (Test Browser)',
  language: 'en-US',
  languages: ['en-US', 'en'],
  platform: 'Test Platform',
  cookieEnabled: true,
  onLine: true
}

global.screen = {
  width: 1920,
  height: 1080,
  colorDepth: 24
}

describe('AnalyticsService', () => {
  let service

  beforeEach(() => {
    vi.clearAllMocks()
    service = new AnalyticsService()
  })

  afterEach(() => {
    service?.destroy()
  })

  describe('Initialization', () => {
    it('should initialize with default configuration', () => {
      expect(service.eventQueue).toEqual([])
      expect(service.isInitialized).toBe(false)
      expect(service.performanceMetrics).toBeInstanceOf(Map)
    })

    it('should initialize user session when authenticated', async () => {
      await service.initialize()
      
      expect(service.userSession).toEqual({
        userId: 'user123',
        email: 'test@example.com',
        tier: 'PREMIUM',
        roles: ['user']
      })
      expect(service.isInitialized).toBe(true)
    })

    it('should generate page session data', async () => {
      await service.initialize()
      
      expect(service.pageSession).toMatchObject({
        sessionId: expect.stringMatching(/^session_\d+_\w+$/),
        startTime: expect.any(Number),
        subdomain: 'dapp',
        environment: 'test',
        url: 'https://dapp.test.com/dashboard'
      })
    })
  })

  describe('Event Tracking', () => {
    beforeEach(async () => {
      await service.initialize()
    })

    it('should track custom events with proper structure', () => {
      const eventType = 'button_click'
      const properties = { buttonText: 'Submit', formId: 'login-form' }
      
      service.trackEvent(eventType, properties)
      
      expect(service.eventQueue).toHaveLength(1)
      const event = service.eventQueue[0]
      
      expect(event.type).toBe(eventType)
      expect(event.properties).toMatchObject({
        ...properties,
        timestamp: expect.any(Number),
        sessionId: service.pageSession.sessionId,
        userId: 'user123',
        subdomain: 'dapp'
      })
      expect(event.metadata.eventId).toMatch(/^event_\d+_\w+$/)
    })

    it('should track page views', () => {
      service.trackPageView()
      
      expect(service.eventQueue).toHaveLength(1)
      const event = service.eventQueue[0]
      
      expect(event.type).toBe(ANALYTICS_CONFIG.EVENT_TYPES.PAGE_VIEW)
      expect(event.properties).toMatchObject({
        title: 'Test Page',
        url: 'https://dapp.test.com/dashboard',
        pathname: '/dashboard',
        search: '?tab=overview'
      })
    })

    it('should track user behavior with element details', () => {
      const mockElement = {
        textContent: 'Click me',
        className: 'btn btn-primary',
        id: 'submit-btn',
        tagName: 'BUTTON'
      }
      
      service.trackUserBehavior('click', mockElement, { page: 'login' })
      
      expect(service.eventQueue).toHaveLength(1)
      const event = service.eventQueue[0]
      
      expect(event.properties).toMatchObject({
        action: 'click',
        elementText: 'Click me',
        elementClass: 'btn btn-primary',
        elementId: 'submit-btn',
        page: 'login'
      })
    })

    it('should track transaction events with immediate flush', () => {
      const transactionData = {
        id: 'tx123',
        amount: 100,
        currency: 'USD',
        type: 'buy',
        method: 'card'
      }
      
      const flushSpy = vi.spyOn(service, 'flush').mockImplementation(() => Promise.resolve())
      
      service.trackTransaction('completed', transactionData)
      
      expect(service.eventQueue).toHaveLength(1)
      expect(service.eventQueue[0].type).toBe(ANALYTICS_CONFIG.EVENT_TYPES.TRANSACTION_COMPLETED)
      expect(flushSpy).toHaveBeenCalled()
    })

    it('should track portfolio events', () => {
      const portfolioData = {
        totalValue: 50000,
        assets: ['BTC', 'ETH'],
        topAsset: 'BTC',
        performance24h: 2.5
      }
      
      service.trackPortfolioEvent('view', portfolioData)
      
      expect(service.eventQueue).toHaveLength(1)
      const event = service.eventQueue[0]
      
      expect(event.type).toBe(ANALYTICS_CONFIG.EVENT_TYPES.PORTFOLIO_VIEWED)
      expect(event.properties).toMatchObject({
        action: 'view',
        totalValue: 50000,
        assetCount: 2,
        topAsset: 'BTC'
      })
    })

    it('should track search events', () => {
      const query = 'bitcoin price'
      const results = {
        count: 25,
        categories: ['crypto', 'news'],
        timeToResults: 150
      }
      
      service.trackSearch(query, results)
      
      expect(service.eventQueue).toHaveLength(1)
      const event = service.eventQueue[0]
      
      expect(event.type).toBe(ANALYTICS_CONFIG.EVENT_TYPES.SEARCH)
      expect(event.properties).toMatchObject({
        query,
        resultCount: 25,
        categories: ['crypto', 'news'],
        timeToResults: 150
      })
    })

    it('should track feature usage', () => {
      service.trackFeatureUsage('DEFI_INVESTMENTS', 'enabled')
      
      expect(service.eventQueue).toHaveLength(1)
      const event = service.eventQueue[0]
      
      expect(event.type).toBe(ANALYTICS_CONFIG.EVENT_TYPES.FEATURE_USED)
      expect(event.properties).toMatchObject({
        feature: 'DEFI_INVESTMENTS',
        action: 'enabled',
        enabled: false // mocked as disabled
      })
    })

    it('should track errors with context', () => {
      const error = new Error('Test error')
      error.stack = 'Error: Test error\n    at test.js:1:1'
      const context = { component: 'LoginForm', userId: 'user123' }
      
      const flushSpy = vi.spyOn(service, 'flush').mockImplementation(() => Promise.resolve())
      
      service.trackError(error, context)
      
      expect(service.eventQueue).toHaveLength(1)
      const event = service.eventQueue[0]
      
      expect(event.type).toBe(ANALYTICS_CONFIG.EVENT_TYPES.ERROR_OCCURRED)
      expect(event.properties).toMatchObject({
        message: 'Test error',
        name: 'Error',
        context
      })
      expect(flushSpy).toHaveBeenCalled()
    })
  })

  describe('Performance Tracking', () => {
    beforeEach(async () => {
      await service.initialize()
    })

    it('should track performance metrics', () => {
      service.trackPerformance('page_load', 1500, { cacheHit: true })
      
      expect(service.performanceMetrics.has('page_load')).toBe(true)
      const metric = service.performanceMetrics.get('page_load')
      
      expect(metric).toMatchObject({
        value: 1500,
        timestamp: expect.any(Number),
        cacheHit: true
      })
    })

    it('should track navigation timing when available', () => {
      service.trackPerformance('page_load', 1000)
      
      expect(service.eventQueue).toHaveLength(1)
      const event = service.eventQueue[0]
      
      expect(event.type).toBe('performance')
      expect(event.properties).toMatchObject({
        metric: 'page_load',
        value: 1000,
        navigationStart: 0,
        loadEventEnd: 1000,
        domContentLoaded: 800
      })
    })
  })

  describe('User Properties', () => {
    beforeEach(async () => {
      await service.initialize()
    })

    it('should set user properties and track update', () => {
      const properties = {
        plan: 'premium',
        onboardingComplete: true,
        lastLoginDate: '2023-01-01'
      }
      
      service.setUserProperties(properties)
      
      expect(service.userSession).toMatchObject(properties)
      expect(service.eventQueue).toHaveLength(1)
      
      const event = service.eventQueue[0]
      expect(event.type).toBe(ANALYTICS_CONFIG.EVENT_TYPES.TRACK_USER)
      expect(event.properties).toMatchObject({
        action: 'properties_updated',
        properties
      })
    })
  })

  describe('Funnel Tracking', () => {
    beforeEach(async () => {
      await service.initialize()
    })

    it('should track funnel steps', () => {
      service.trackFunnelStep('signup', 'email_entered', {
        index: 1,
        total: 4,
        timeToStep: 30000
      })
      
      expect(service.eventQueue).toHaveLength(1)
      const event = service.eventQueue[0]
      
      expect(event.type).toBe('funnel_step')
      expect(event.properties).toMatchObject({
        funnelName: 'signup',
        stepName: 'email_entered',
        stepIndex: 1,
        totalSteps: 4,
        timeToStep: 30000
      })
    })
  })

  describe('A/B Testing', () => {
    beforeEach(async () => {
      await service.initialize()
    })

    it('should track experiments', () => {
      service.trackExperiment('homepage_cta', 'variant_b', { userId: 'user123' })
      
      expect(service.eventQueue).toHaveLength(1)
      const event = service.eventQueue[0]
      
      expect(event.type).toBe('experiment')
      expect(event.properties).toMatchObject({
        experimentName: 'homepage_cta',
        variation: 'variant_b',
        userId: 'user123'
      })
    })
  })

  describe('Event Queue Management', () => {
    beforeEach(async () => {
      await service.initialize()
    })

    it('should queue events and batch them', () => {
      // Add events to fill queue
      for (let i = 0; i < 5; i++) {
        service.trackEvent('test_event', { index: i })
      }
      
      expect(service.eventQueue).toHaveLength(5)
    })

    it('should flush queue when it reaches batch size', () => {
      const flushSpy = vi.spyOn(service, 'flush').mockImplementation(() => Promise.resolve())
      
      // Fill queue to batch size
      for (let i = 0; i < ANALYTICS_CONFIG.BATCH_SIZE; i++) {
        service.queueEvent({ type: 'test', properties: { index: i } })
      }
      
      expect(flushSpy).toHaveBeenCalled()
    })

    it('should flush events to server', async () => {
      global.fetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true })
      })
      
      service.queueEvent({ type: 'test', properties: {} })
      await service.flush()
      
      expect(global.fetch).toHaveBeenCalledWith(
        'https://api.test.com/api/v2/analytics/events',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            'Authorization': 'Bearer mock-token'
          }),
          body: expect.stringContaining('test')
        })
      )
      
      expect(service.eventQueue).toHaveLength(0)
    })

    it('should handle flush errors by re-queuing events', async () => {
      global.fetch.mockRejectedValueOnce(new Error('Network error'))
      
      const testEvent = { type: 'test', properties: {} }
      service.queueEvent(testEvent)
      
      await service.flush()
      
      // Event should be back in queue after failed flush
      expect(service.eventQueue).toContain(testEvent)
    })
  })

  describe('Device Info Collection', () => {
    it('should collect comprehensive device information', async () => {
      const deviceInfo = await service.collectDeviceInfo()
      
      expect(deviceInfo).toMatchObject({
        screenWidth: 1920,
        screenHeight: 1080,
        colorDepth: 24,
        timezone: expect.any(String),
        language: 'en-US',
        languages: ['en-US', 'en'],
        platform: 'Test Platform',
        cookieEnabled: true,
        onLine: true
      })
    })
  })

  describe('Utility Functions', () => {
    beforeEach(async () => {
      await service.initialize()
    })

    it('should check if tracking should occur based on sampling', () => {
      const result = service.shouldTrack()
      expect(typeof result).toBe('boolean')
    })

    it('should identify critical events', () => {
      expect(service.isCriticalEvent(ANALYTICS_CONFIG.EVENT_TYPES.TRANSACTION_COMPLETED)).toBe(true)
      expect(service.isCriticalEvent(ANALYTICS_CONFIG.EVENT_TYPES.ERROR_OCCURRED)).toBe(true)
      expect(service.isCriticalEvent(ANALYTICS_CONFIG.EVENT_TYPES.PAGE_VIEW)).toBe(false)
    })

    it('should generate unique session IDs', () => {
      const id1 = service.generateSessionId()
      const id2 = service.generateSessionId()
      
      expect(id1).toMatch(/^session_\d+_\w+$/)
      expect(id2).toMatch(/^session_\d+_\w+$/)
      expect(id1).not.toBe(id2)
    })

    it('should generate unique event IDs', () => {
      const id1 = service.generateEventId()
      const id2 = service.generateEventId()
      
      expect(id1).toMatch(/^event_\d+_\w+$/)
      expect(id2).toMatch(/^event_\d+_\w+$/)
      expect(id1).not.toBe(id2)
    })

    it('should get XPath for elements', () => {
      const mockElement = {
        id: 'test-button',
        tagName: 'BUTTON',
        parentNode: null
      }
      
      const xpath = service.getElementXPath(mockElement)
      expect(xpath).toBe('//*[@id="test-button"]')
    })
  })

  describe('API Integration', () => {
    beforeEach(async () => {
      await service.initialize()
    })

    it('should get metrics from API', async () => {
      const mockMetrics = {
        pageViews: 1000,
        uniqueUsers: 500,
        sessions: 300
      }
      
      global.fetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ data: mockMetrics })
      })
      
      const result = await service.getMetrics('7d', { subdomain: 'dapp' })
      
      expect(result).toEqual(mockMetrics)
      expect(global.fetch).toHaveBeenCalledWith(
        'https://api.test.com/api/v2/analytics/metrics?timeframe=7d&subdomain=dapp',
        expect.any(Object)
      )
    })

    it('should get funnel analysis from API', async () => {
      const mockFunnelData = {
        funnelName: 'signup',
        steps: [
          { name: 'landing', users: 1000, conversionRate: 100 },
          { name: 'email', users: 500, conversionRate: 50 }
        ]
      }
      
      global.fetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ data: mockFunnelData })
      })
      
      const result = await service.getFunnelAnalysis('signup', '30d')
      
      expect(result).toEqual(mockFunnelData)
    })

    it('should handle API errors gracefully', async () => {
      global.fetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ message: 'API Error' }),
        statusText: 'Internal Server Error'
      })
      
      await expect(service.getMetrics()).rejects.toThrow('Analytics API error: API Error')
    })
  })

  describe('Cleanup', () => {
    it('should clean up resources on destroy', () => {
      const flushSpy = vi.spyOn(service, 'flush').mockImplementation(() => Promise.resolve())
      
      service.eventQueue.push({ type: 'test' })
      service.performanceMetrics.set('test', { value: 100 })
      
      service.destroy()
      
      expect(flushSpy).toHaveBeenCalled()
      expect(service.eventQueue).toHaveLength(0)
      expect(service.performanceMetrics.size).toBe(0)
    })
  })
})