/**
 * Mock API Service
 * Intercepts API calls and returns mock data when enabled
 */

import mockDataService from './MockDataService.js'
import logger from '../utils/logger.js'

class MockAPIService {
  constructor() {
    this.isEnabled = mockDataService.isEnabled()
    this.interceptedEndpoints = new Map()
    this.setupInterceptors()
  }

  setupInterceptors() {
    if (!this.isEnabled) {
      return
    }

    // Store original fetch
    this.originalFetch = globalThis.fetch
    
    // Override global fetch
    globalThis.fetch = this.mockFetch.bind(this)
    
    logger.info('Mock API Service enabled - intercepting fetch requests')
  }

  async mockFetch(url, options = {}) {
    const method = (options.method || 'GET').toUpperCase()
    const urlObj = new URL(url, window.location.origin)
    const pathname = urlObj.pathname
    const searchParams = urlObj.searchParams

    logger.debug(`Mock API intercept: ${method} ${pathname}`)

    // Check if this endpoint should be mocked
    const mockResponse = await this.getMockResponse(method, pathname, options, searchParams)
    
    if (mockResponse) {
      return this.createMockResponse(mockResponse)
    }

    // Fallback to original fetch if not mocked
    return this.originalFetch(url, options)
  }

  async getMockResponse(method, pathname, options, searchParams) {
    const body = options.body ? JSON.parse(options.body) : null

    // Authentication endpoints
    if (pathname.includes('/api/v1/auth/login')) {
      return mockDataService.mockLogin(body)
    }

    if (pathname.includes('/api/v1/auth/social/')) {
      const provider = pathname.split('/').pop()
      return mockDataService.mockSocialLogin(provider)
    }

    if (pathname.includes('/api/v1/auth/logout')) {
      return { success: true, message: 'Logged out successfully' }
    }

    if (pathname.includes('/api/v1/auth/refresh')) {
      return {
        success: true,
        accessToken: mockDataService.generateMockToken(),
        refreshToken: mockDataService.generateMockToken(),
        expiresIn: 3600
      }
    }

    // User endpoints
    if (pathname.includes('/api/v1/user/profile')) {
      if (method === 'GET') {
        return { success: true, data: mockDataService.getCurrentUser() }
      }
      if (method === 'PUT') {
        // Update user profile
        const user = mockDataService.getCurrentUser()
        return { success: true, data: { ...user, ...body } }
      }
    }

    // Portfolio endpoints
    if (pathname.includes('/api/v1/portfolio')) {
      if (pathname.endsWith('/portfolio') && method === 'GET') {
        return mockDataService.mockGetPortfolio()
      }
      
      if (pathname.includes('/performance')) {
        const timeframe = searchParams.get('timeframe') || '1M'
        return this.getMockPerformance(timeframe)
      }
      
      if (pathname.includes('/assets')) {
        return { success: true, data: [] } // Empty assets initially
      }
    }

    // Transaction endpoints
    if (pathname.includes('/api/v1/transactions')) {
      if (method === 'GET') {
        const filters = Object.fromEntries(searchParams)
        return mockDataService.mockGetTransactions(filters)
      }
      
      if (method === 'POST') {
        return mockDataService.mockCreateTransaction(body)
      }
    }

    // Market data endpoints
    if (pathname.includes('/api/v1/market/prices')) {
      if (method === 'GET') {
        const symbolsParam = searchParams.get('symbols')
        const symbols = symbolsParam ? symbolsParam.split(',') : []
        return mockDataService.mockGetMarketPrices(symbols)
      }
    }

    if (pathname.match(/\/api\/v1\/market\/prices\/(\w+)/)) {
      const symbol = pathname.split('/').pop()
      return mockDataService.mockGetMarketPrices([symbol])
    }

    if (pathname.includes('/api/v1/market/news')) {
      return this.getMockMarketNews()
    }

    // Analytics endpoints
    if (pathname.includes('/api/v2/analytics')) {
      if (pathname.includes('/events') && method === 'POST') {
        return { success: true, message: 'Events tracked successfully' }
      }
      
      if (pathname.includes('/metrics')) {
        const timeframe = searchParams.get('timeframe') || '7d'
        return mockDataService.mockGetAnalytics(timeframe)
      }
    }

    // Mock data endpoints for UI components
    if (pathname.includes('/mock/crypto-addresses')) {
      const currency = searchParams.get('currency')
      return {
        success: true,
        data: mockDataService.getCryptoAddresses(currency)
      }
    }

    if (pathname.includes('/mock/send-to-users')) {
      return {
        success: true,
        data: mockDataService.getSendToUsers()
      }
    }

    if (pathname.includes('/mock/available-assets')) {
      const category = searchParams.get('category')
      return {
        success: true,
        data: mockDataService.getAvailableAssets(category)
      }
    }

    if (pathname.includes('/mock/goal-strategies')) {
      const category = searchParams.get('category')
      return {
        success: true,
        data: mockDataService.getGoalStrategies(category)
      }
    }

    if (pathname.includes('/mock/fee-structure')) {
      return {
        success: true,
        data: mockDataService.getFeeStructure()
      }
    }

    // Health check
    if (pathname.includes('/api/v1/health')) {
      return {
        success: true,
        status: 'healthy',
        timestamp: new Date().toISOString(),
        mock: true
      }
    }

    return null // Not mocked
  }

  async getMockPerformance(timeframe) {
    const periods = {
      '1D': 1,
      '1W': 7,
      '1M': 30,
      '3M': 90,
      '1Y': 365
    }

    const days = periods[timeframe] || 30
    const dataPoints = Math.min(days, 100) // Limit data points

    const performanceData = []
    let value = 0 // START WITH $0

    for (let i = 0; i < dataPoints; i++) {
      const date = new Date()
      date.setDate(date.getDate() - (dataPoints - i - 1))
      
      performanceData.push({
        date: date.toISOString().split('T')[0],
        value: value, // Always $0 initially
        change: 0,
        changePercent: 0
      })
    }

    return {
      success: true,
      data: {
        timeframe,
        totalReturn: 0,
        totalReturnPercent: 0,
        performance: performanceData,
        benchmarks: {
          sp500: 0.08, // Annual return
          nasdaq: 0.12,
          bonds: 0.04
        }
      }
    }
  }

  async getMockMarketNews() {
    const news = [
      {
        id: 'news1',
        title: 'Bitcoin Reaches New All-Time High',
        summary: 'Bitcoin surges past $70,000 as institutional adoption continues.',
        source: 'CryptoNews',
        publishedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        url: '#',
        category: 'crypto'
      },
      {
        id: 'news2',
        title: 'Fed Maintains Interest Rates',
        summary: 'Federal Reserve keeps rates steady amid economic uncertainty.',
        source: 'Financial Times',
        publishedAt: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
        url: '#',
        category: 'economics'
      },
      {
        id: 'news3',
        title: 'Apple Reports Strong Q4 Earnings',
        summary: 'iPhone sales drive Apple\'s revenue growth in latest quarter.',
        source: 'TechCrunch',
        publishedAt: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
        url: '#',
        category: 'stocks'
      }
    ]

    return {
      success: true,
      data: news
    }
  }

  createMockResponse(data) {
    const response = new Response(JSON.stringify(data), {
      status: data.success ? 200 : 400,
      statusText: data.success ? 'OK' : 'Bad Request',
      headers: {
        'Content-Type': 'application/json',
        'X-Mock-Response': 'true'
      }
    })

    return Promise.resolve(response)
  }

  // WebSocket Mock
  createMockWebSocket(url) {
    if (!this.isEnabled) {
      return new WebSocket(url)
    }

    logger.info('Creating mock WebSocket connection')
    return mockDataService.createMockWebSocket()
  }

  // Utility methods
  addMockEndpoint(method, path, handler) {
    const key = `${method.toUpperCase()} ${path}`
    this.interceptedEndpoints.set(key, handler)
  }

  removeMockEndpoint(method, path) {
    const key = `${method.toUpperCase()} ${path}`
    this.interceptedEndpoints.delete(key)
  }

  disable() {
    if (this.originalFetch && globalThis.fetch !== this.originalFetch) {
      globalThis.fetch = this.originalFetch
      logger.info('Mock API Service disabled')
    }
    this.isEnabled = false
  }

  enable() {
    if (!this.isEnabled) {
      this.setupInterceptors()
      this.isEnabled = true
    }
  }

  getStatus() {
    return {
      enabled: this.isEnabled,
      interceptedEndpoints: this.interceptedEndpoints.size,
      mockDataService: mockDataService.getStatus()
    }
  }
}

// Create singleton instance
const mockAPIService = new MockAPIService()

// Override WebSocket constructor when mocking is enabled
if (mockAPIService.isEnabled && typeof window !== 'undefined') {
  const OriginalWebSocket = window.WebSocket
  window.WebSocket = function(url, protocols) {
    if (mockAPIService.isEnabled) {
      return mockAPIService.createMockWebSocket(url, protocols)
    }
    return new OriginalWebSocket(url, protocols)
  }
  
  // Copy static properties
  Object.setPrototypeOf(window.WebSocket, OriginalWebSocket)
  Object.defineProperty(window.WebSocket, 'CONNECTING', { value: 0 })
  Object.defineProperty(window.WebSocket, 'OPEN', { value: 1 })
  Object.defineProperty(window.WebSocket, 'CLOSING', { value: 2 })
  Object.defineProperty(window.WebSocket, 'CLOSED', { value: 3 })
}

export default mockAPIService
export { MockAPIService }