/**
 * API Client Service
 * Provides easy-to-use client for API Gateway with automatic auth and error handling
 */

import apiGatewayService from './APIGatewayService.js'
import jwtTokenService from '../auth/JWTTokenService.js'
import { detectCurrentSubdomain } from '../../config/subdomains.js'
import { getApiConfig } from '../../config/environments.js'
import logger from '../../utils/logger.js'

class APIClient {
  constructor(options = {}) {
    this.baseURL = options.baseURL || getApiConfig().baseUrl
    this.defaultVersion = options.version || 'v1'
    this.timeout = options.timeout || 30000
    this.retryConfig = {
      maxRetries: options.maxRetries || 3,
      retryDelay: options.retryDelay || 1000
    }
    
    // Request/response interceptors
    this.requestInterceptors = []
    this.responseInterceptors = []
    
    // Add default interceptors
    this.setupDefaultInterceptors()
  }

  /**
   * Setup default interceptors
   */
  setupDefaultInterceptors() {
    // Request interceptor for auth
    this.addRequestInterceptor(async (config) => {
      // Add auth token if available
      const accessToken = await jwtTokenService.getAccessToken()
      if (accessToken) {
        config.accessToken = accessToken
      }
      
      // Add subdomain context
      config.subdomain = detectCurrentSubdomain()
      
      // Add client IP (if available)
      config.clientIp = this.getClientIp()
      
      return config
    })
    
    // Response interceptor for error handling
    this.addResponseInterceptor(
      (response) => response, // Success handler
      async (error) => {
        // Handle token refresh on 401
        if (error.status === 401 && error.code === 'INVALID_TOKEN') {
          try {
            await jwtTokenService.refreshAccessToken()
            
            // Retry the original request once
            if (!error.config._retry) {
              error.config._retry = true
              return this.request(error.config)
            }
          } catch (refreshError) {
            logger.error('Token refresh failed:', refreshError)
            // Redirect to login or handle as needed
          }
        }
        
        throw error
      }
    )
  }

  /**
   * Add request interceptor
   */
  addRequestInterceptor(fulfilled, rejected) {
    this.requestInterceptors.push({ fulfilled, rejected })
  }

  /**
   * Add response interceptor
   */
  addResponseInterceptor(fulfilled, rejected) {
    this.responseInterceptors.push({ fulfilled, rejected })
  }

  /**
   * Main request method
   */
  async request(config) {
    let requestConfig = { ...config }
    
    // Apply request interceptors
    for (const interceptor of this.requestInterceptors) {
      try {
        requestConfig = await interceptor.fulfilled(requestConfig)
      } catch (error) {
        if (interceptor.rejected) {
          requestConfig = await interceptor.rejected(error)
        } else {
          throw error
        }
      }
    }
    
    // Execute request with retries
    let lastError
    for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
      try {
        const response = await this.executeRequest(requestConfig)
        
        // Apply response interceptors (success)
        let finalResponse = response
        for (const interceptor of this.responseInterceptors) {
          finalResponse = await interceptor.fulfilled(finalResponse)
        }
        
        return finalResponse
        
      } catch (error) {
        lastError = error
        
        // Apply response interceptors (error)
        let handledError = error
        for (const interceptor of this.responseInterceptors) {
          if (interceptor.rejected) {
            try {
              handledError = await interceptor.rejected(handledError)
              // If interceptor returns a value, treat as recovery
              if (handledError && !handledError.status) {
                return handledError
              }
            } catch (interceptorError) {
              handledError = interceptorError
            }
          }
        }
        
        // Check if we should retry
        if (attempt < this.retryConfig.maxRetries && this.shouldRetry(handledError)) {
          const delay = this.calculateRetryDelay(attempt)
          logger.warn(`Request failed, retrying in ${delay}ms (attempt ${attempt + 1}/${this.retryConfig.maxRetries})`)
          await this.sleep(delay)
          continue
        }
        
        throw handledError
      }
    }
    
    throw lastError
  }

  /**
   * Execute the actual request
   */
  async executeRequest(config) {
    const method = (config.method || 'GET').toUpperCase()
    const path = this.buildPath(config.url, config.version || this.defaultVersion)
    
    const options = {
      ...config,
      requestId: this.generateRequestId(),
      userAgent: navigator?.userAgent || 'diBoaS-APIClient/1.0'
    }
    
    const response = await apiGatewayService.handleRequest(method, path, options)
    
    if (!response.success) {
      const error = new APIClientError(
        response.error.code,
        response.error.message,
        response.error.details,
        response.meta
      )
      error.config = config
      throw error
    }
    
    return response
  }

  /**
   * HTTP Method shortcuts
   */
  async get(url, config = {}) {
    return this.request({ ...config, method: 'GET', url })
  }

  async post(url, data = null, config = {}) {
    return this.request({ ...config, method: 'POST', url, body: data })
  }

  async put(url, data = null, config = {}) {
    return this.request({ ...config, method: 'PUT', url, body: data })
  }

  async patch(url, data = null, config = {}) {
    return this.request({ ...config, method: 'PATCH', url, body: data })
  }

  async delete(url, config = {}) {
    return this.request({ ...config, method: 'DELETE', url })
  }

  /**
   * API-specific methods
   */

  // Authentication
  async login(credentials) {
    return this.post('/auth/login', credentials)
  }

  async signup(userData) {
    return this.post('/auth/signup', userData)
  }

  async logout() {
    return this.post('/auth/logout')
  }

  async refreshToken() {
    return this.post('/auth/refresh')
  }

  // User Management
  async getUserProfile() {
    return this.get('/user/profile')
  }

  async updateUserProfile(profileData) {
    return this.put('/user/profile', profileData)
  }

  async getUserPreferences() {
    return this.get('/user/preferences')
  }

  async updateUserPreferences(preferences) {
    return this.put('/user/preferences', preferences)
  }

  // Portfolio Management
  async getPortfolio() {
    return this.get('/portfolio')
  }

  async getPortfolioPerformance(timeframe = '1M') {
    return this.get('/portfolio/performance', { query: { timeframe } })
  }

  async getPortfolioAssets() {
    return this.get('/portfolio/assets')
  }

  async rebalancePortfolio(strategy) {
    return this.post('/portfolio/rebalance', { strategy })
  }

  // Enhanced Portfolio (v2)
  async getEnhancedPortfolio() {
    return this.get('/portfolio/enhanced', { version: 'v2' })
  }

  // Transactions
  async getTransactions(filters = {}) {
    return this.get('/transactions', { query: filters })
  }

  async createTransaction(transactionData) {
    return this.post('/transactions', transactionData)
  }

  async getTransaction(transactionId) {
    return this.get(`/transactions/${transactionId}`)
  }

  async cancelTransaction(transactionId) {
    return this.put(`/transactions/${transactionId}/cancel`)
  }

  // Market Data
  async getMarketPrices(symbols = []) {
    return this.get('/market/prices', { query: { symbols: symbols.join(',') } })
  }

  async getMarketPrice(symbol) {
    return this.get(`/market/prices/${symbol}`)
  }

  async getMarketHistory(symbol, timeframe = '1D') {
    return this.get(`/market/history/${symbol}`, { query: { timeframe } })
  }

  async getMarketNews(limit = 20) {
    return this.get('/market/news', { query: { limit } })
  }

  // Realtime Market Data (v2)
  async getRealtimePrice(symbol) {
    return this.get(`/market/realtime/${symbol}`, { version: 'v2' })
  }

  // DeFi Services
  async getDeFiProtocols() {
    return this.get('/defi/protocols')
  }

  async stakeTokens(protocol, amount, token) {
    return this.post('/defi/stake', { protocol, amount, token })
  }

  async unstakeTokens(protocol, amount, token) {
    return this.post('/defi/unstake', { protocol, amount, token })
  }

  async getDeFiYields() {
    return this.get('/defi/yields')
  }

  // Analytics
  async getPortfolioAnalytics(timeframe = '1M') {
    return this.get('/analytics/portfolio', { query: { timeframe } })
  }

  async getPerformanceAnalytics(timeframe = '1M') {
    return this.get('/analytics/performance', { query: { timeframe } })
  }

  async getRiskAnalytics() {
    return this.get('/analytics/risk')
  }

  async getAdvancedAnalytics(options = {}) {
    return this.get('/analytics/advanced', { version: 'v2', query: options })
  }

  // AI Services
  async getAIRecommendations(portfolioData) {
    return this.post('/ai/recommendations', portfolioData, { version: 'v2' })
  }

  // B2B Services
  async getB2BEntities() {
    return this.get('/b2b/entities')
  }

  async createB2BEntity(entityData) {
    return this.post('/b2b/entities', entityData)
  }

  async getB2BTeam() {
    return this.get('/b2b/team')
  }

  async inviteTeamMember(inviteData) {
    return this.post('/b2b/team/invite', inviteData)
  }

  async getB2BReports(reportType, timeframe) {
    return this.get('/b2b/reports', { query: { type: reportType, timeframe } })
  }

  // Learning Platform
  async getLearningCourses(category = null) {
    return this.get('/learn/courses', { query: category ? { category } : {} })
  }

  async getLearningCourse(courseId) {
    return this.get(`/learn/courses/${courseId}`)
  }

  async updateLearningProgress(courseId, progress) {
    return this.post('/learn/progress', { courseId, progress })
  }

  async getLearningCertificates() {
    return this.get('/learn/certificates')
  }

  /**
   * Utility methods
   */
  buildPath(url, version) {
    if (url.startsWith('/api/')) {
      return url // Already includes API prefix
    }
    return `/api/${version}${url.startsWith('/') ? url : '/' + url}`
  }

  shouldRetry(error) {
    // Retry on network errors, 5xx errors, and timeouts
    return (
      error.code === 'REQUEST_TIMEOUT' ||
      error.code === 'NETWORK_ERROR' ||
      (error.status >= 500 && error.status < 600)
    )
  }

  calculateRetryDelay(attempt) {
    // Exponential backoff with jitter
    const baseDelay = this.retryConfig.retryDelay
    const exponentialDelay = baseDelay * Math.pow(2, attempt)
    const jitter = Math.random() * 1000 // Add up to 1 second of jitter
    
    return Math.min(exponentialDelay + jitter, 10000) // Max 10 seconds
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms))
  }

  generateRequestId() {
    return `client_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  getClientIp() {
    // In a real browser environment, this would be handled by the server
    // For now, return a placeholder
    return '127.0.0.1'
  }

  /**
   * Get API health status
   */
  async healthCheck() {
    return this.get('/health', { version: 'v1' })
  }

  /**
   * Get API metrics (if authorized)
   */
  async getMetrics() {
    return this.get('/metrics', { version: 'v1' })
  }
}

/**
 * API Client Error class
 */
class APIClientError extends Error {
  constructor(code, message, details = null, meta = null) {
    super(message)
    this.name = 'APIClientError'
    this.code = code
    this.details = details
    this.meta = meta
  }
}

// Create default instance
const apiClient = new APIClient()

export default apiClient
export { APIClient, APIClientError }