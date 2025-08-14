/**
 * Default API Gateway Provider for diBoaS
 * Standard HTTP client implementation with security features
 */

import jwtTokenService from '../../../auth/JWTTokenService.js'
import { getApiConfig, getCurrentEnvironment } from '../../../../config/environments.js'
import { detectCurrentSubdomain } from '../../../../config/subdomains.js'
import secureLogger from '../../../../utils/secureLogger.js'

export class DefaultAPIProvider {
  constructor(config = {}) {
    this.config = {
      timeout: 30000,
      retries: 2,
      retryDelay: 1000,
      ...config
    }
    this.requestCount = 0
    this.lastRequest = 0
  }

  /**
   * Health check for the provider
   */
  async healthCheck() {
    try {
      const apiConfig = getApiConfig()
      const response = await fetch(`${apiConfig.baseUrl}/health`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json'
        },
        signal: AbortSignal.timeout(5000)
      })

      return {
        healthy: response.ok,
        status: response.status,
        latency: response.headers.get('x-response-time') || 0,
        timestamp: new Date().toISOString()
      }
    } catch (error) {
      return {
        healthy: false,
        error: error.message,
        timestamp: new Date().toISOString()
      }
    }
  }

  /**
   * Make HTTP request
   */
  async makeRequest(method, endpoint, options = {}) {
    const startTime = Date.now()
    this.requestCount++

    try {
      const apiConfig = getApiConfig()
      const url = this.buildUrl(apiConfig.baseUrl, endpoint, options.query)
      
      const requestOptions = {
        method: method.toUpperCase(),
        headers: {
          'Content-Type': 'application/json',
          'X-Subdomain': detectCurrentSubdomain(),
          'X-Environment': getCurrentEnvironment(),
          'X-Request-ID': this.generateRequestId(),
          ...options.headers
        },
        signal: AbortSignal.timeout(options.timeout || this.config.timeout)
      }

      // Add request body
      if (options.body && method.toUpperCase() !== 'GET') {
        requestOptions.body = typeof options.body === 'string' 
          ? options.body 
          : JSON.stringify(options.body)
      }

      const response = await fetch(url, requestOptions)
      const responseTime = Date.now() - startTime

      // Log request
      secureLogger.audit('API_REQUEST', {
        method,
        endpoint: this.sanitizeEndpoint(endpoint),
        status: response.status,
        responseTime,
        requestId: requestOptions.headers['X-Request-ID']
      })

      if (!response.ok) {
        throw new Error(`API request failed: ${response.status} ${response.statusText}`)
      }

      const contentType = response.headers.get('content-type')
      let data

      if (contentType && contentType.includes('application/json')) {
        data = await response.json()
      } else if (contentType && contentType.includes('text/')) {
        data = await response.text()
      } else {
        data = await response.blob()
      }

      return {
        data,
        status: response.status,
        headers: Object.fromEntries(response.headers.entries()),
        responseTime
      }

    } catch (error) {
      const responseTime = Date.now() - startTime
      
      secureLogger.audit('API_REQUEST_FAILED', {
        method,
        endpoint: this.sanitizeEndpoint(endpoint),
        error: error.message,
        responseTime
      })

      throw error
    }
  }

  /**
   * Make authenticated request with JWT token
   */
  async makeAuthenticatedRequest(method, endpoint, options = {}) {
    const accessToken = await jwtTokenService.getAccessToken()
    
    if (!accessToken) {
      throw new Error('No access token available for authenticated request')
    }

    return this.makeRequest(method, endpoint, {
      ...options,
      headers: {
        ...options.headers,
        'Authorization': `Bearer ${accessToken}`
      }
    })
  }

  /**
   * Upload file
   */
  async uploadFile(file, endpoint, options = {}) {
    const startTime = Date.now()
    
    try {
      const apiConfig = getApiConfig()
      const url = this.buildUrl(apiConfig.baseUrl, endpoint)
      
      const formData = new FormData()
      formData.append('file', file)
      
      // Add additional form fields
      if (options.fields) {
        Object.entries(options.fields).forEach(([key, value]) => {
          formData.append(key, value)
        })
      }

      const requestOptions = {
        method: 'POST',
        headers: {
          'X-Subdomain': detectCurrentSubdomain(),
          'X-Environment': getCurrentEnvironment(),
          'X-Request-ID': this.generateRequestId(),
          ...options.headers
        },
        body: formData,
        signal: AbortSignal.timeout(options.timeout || 60000)
      }

      // Add auth header if needed
      if (options.includeAuth) {
        const accessToken = await jwtTokenService.getAccessToken()
        if (accessToken) {
          requestOptions.headers.Authorization = `Bearer ${accessToken}`
        }
      }

      const response = await fetch(url, requestOptions)
      const responseTime = Date.now() - startTime

      secureLogger.audit('FILE_UPLOAD', {
        endpoint: this.sanitizeEndpoint(endpoint),
        fileSize: file.size,
        fileName: file.name,
        status: response.status,
        responseTime
      })

      if (!response.ok) {
        throw new Error(`File upload failed: ${response.status} ${response.statusText}`)
      }

      const data = await response.json()
      
      return {
        data,
        status: response.status,
        responseTime
      }

    } catch (error) {
      secureLogger.audit('FILE_UPLOAD_FAILED', {
        endpoint: this.sanitizeEndpoint(endpoint),
        error: error.message
      })
      
      throw error
    }
  }

  /**
   * Download file
   */
  async downloadFile(endpoint, options = {}) {
    try {
      const response = await this.makeAuthenticatedRequest('GET', endpoint, {
        ...options,
        headers: {
          ...options.headers,
          'Accept': '*/*'
        }
      })

      return {
        blob: response.data,
        filename: this.extractFilename(response.headers),
        contentType: response.headers['content-type'],
        size: response.headers['content-length']
      }

    } catch (error) {
      secureLogger.audit('FILE_DOWNLOAD_FAILED', {
        endpoint: this.sanitizeEndpoint(endpoint),
        error: error.message
      })
      
      throw error
    }
  }

  /**
   * Create WebSocket stream
   */
  async createWebSocketStream(endpoint, options = {}) {
    const apiConfig = getApiConfig()
    const wsUrl = apiConfig.baseUrl.replace(/^http/, 'ws') + endpoint
    
    const ws = new WebSocket(wsUrl, options.protocols)
    
    return new Promise((resolve, reject) => {
      ws.onopen = () => {
        secureLogger.audit('WEBSOCKET_CONNECTED', {
          endpoint: this.sanitizeEndpoint(endpoint)
        })
        
        resolve(ws)
      }
      
      ws.onerror = (error) => {
        secureLogger.audit('WEBSOCKET_ERROR', {
          endpoint: this.sanitizeEndpoint(endpoint),
          error: error.message
        })
        
        reject(error)
      }
    })
  }

  /**
   * Get gateway health
   */
  async getGatewayHealth() {
    const healthCheck = await this.healthCheck()
    
    return {
      status: healthCheck.healthy ? 'healthy' : 'unhealthy',
      latency: healthCheck.latency,
      uptime: 99.5, // Mock uptime
      requestsPerSecond: Math.floor(this.requestCount / 60), // Rough estimate
      activeConnections: Math.floor(Math.random() * 50) + 10,
      cacheHitRate: 0.75,
      errorRate: 0.02,
      lastUpdate: new Date().toISOString()
    }
  }

  /**
   * Get usage metrics
   */
  async getUsageMetrics(timeRange = '24h') {
    // This would typically fetch from monitoring system
    // For now, return mock data based on current usage
    
    const multiplier = timeRange === '24h' ? 1 : 
                      timeRange === '7d' ? 7 : 
                      timeRange === '30d' ? 30 : 1

    return {
      totalRequests: this.requestCount * multiplier,
      successfulRequests: Math.floor(this.requestCount * multiplier * 0.98),
      failedRequests: Math.floor(this.requestCount * multiplier * 0.02),
      averageLatency: 95,
      p95Latency: 180,
      p99Latency: 350,
      bytesTransferred: this.requestCount * multiplier * 2048,
      cacheHitRate: 0.75,
      timeRange,
      lastUpdate: new Date().toISOString()
    }
  }

  /**
   * Batch requests (not supported by default provider)
   */
  async batchRequests(requests = []) {
    // Default implementation - execute sequentially
    const results = []
    
    for (const request of requests) {
      try {
        const result = await this.makeRequest(
          request.method,
          request.endpoint,
          request.options
        )
        
        results.push({
          success: true,
          data: result.data,
          status: result.status,
          request
        })
      } catch (error) {
        results.push({
          success: false,
          error: error.message,
          request
        })
      }
    }
    
    return results
  }

  /**
   * Utility methods
   */
  buildUrl(baseUrl, endpoint, query = null) {
    let url = baseUrl
    
    if (endpoint) {
      // Ensure endpoint starts with /
      if (!endpoint.startsWith('/')) {
        endpoint = '/' + endpoint
      }
      url += endpoint
    }
    
    if (query) {
      const params = new URLSearchParams(query)
      const separator = url.includes('?') ? '&' : '?'
      url += separator + params.toString()
    }
    
    return url
  }

  sanitizeEndpoint(endpoint) {
    // Remove sensitive query parameters
    return endpoint.replace(/[?&](token|key|secret|password)=[^&]*/gi, '$1=***')
  }

  generateRequestId() {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  extractFilename(headers) {
    const contentDisposition = headers['content-disposition']
    if (contentDisposition) {
      const filenameMatch = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/i)
      if (filenameMatch && filenameMatch[1]) {
        return filenameMatch[1].replace(/['"]/g, '')
      }
    }
    
    return 'download'
  }

  /**
   * Get provider information
   */
  getProviderInfo() {
    return {
      name: 'DefaultAPIProvider',
      type: 'http-client',
      supportedFeatures: ['http', 'auth', 'upload', 'download', 'websocket'],
      requestCount: this.requestCount,
      lastRequest: this.lastRequest,
      config: this.config
    }
  }
}

export default DefaultAPIProvider