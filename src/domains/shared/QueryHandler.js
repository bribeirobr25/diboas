/**
 * Base Query Handler - CQRS Pattern Implementation
 * PERFORMANCE: Base optimization patterns with caching and metrics
 * SECURITY: Base security functionality for all query handlers
 */

import secureLogger from '../../utils/secureLogger.js'

export class QueryHandler {
  constructor(queryType) {
    this.queryType = queryType
    this.handlerId = this._generateHandlerId()
    this.createdAt = new Date()
    
    // Base metrics for all query handlers
    this.baseMetrics = {
      totalQueriesProcessed: 0,
      totalQueriesFailed: 0,
      averageQueryTime: 0,
      totalCacheHits: 0,
      totalCacheMisses: 0,
      averageResultSize: 0,
      lastProcessedAt: null,
      errors: []
    }
  }

  /**
   * Abstract handle method - must be implemented by subclasses
   */
  async handle(query) {
    throw new Error('handle method must be implemented by subclass')
  }

  /**
   * Validate query structure (common validation)
   * SECURITY: Basic query validation and authorization
   */
  _validateQueryStructure(query) {
    if (!query) {
      throw new Error('Query cannot be null or undefined')
    }

    if (!query.timestamp) {
      throw new Error('Query must have a timestamp')
    }

    // Check query age
    const queryAge = Date.now() - new Date(query.timestamp).getTime()
    const maxAge = 300000 // 5 minutes

    if (queryAge > maxAge) {
      secureLogger.alert('STALE_QUERY_DETECTED', {
        queryType: this.queryType,
        queryAge,
        maxAge
      })
      throw new Error('Query is too old')
    }

    // Validate required fields
    if (!query.queryId) {
      throw new Error('Query must have a queryId')
    }

    if (!query.correlationId) {
      throw new Error('Query must have a correlationId for tracing')
    }
  }

  /**
   * Log query processing
   * SECURITY: Comprehensive audit trail for data access
   */
  _logQueryStart(query) {
    secureLogger.audit(`QUERY_PROCESSING_START`, {
      handlerId: this.handlerId,
      queryType: this.queryType,
      queryId: query.queryId,
      correlationId: query.correlationId,
      userId: query.userId, // For data access auditing
      timestamp: new Date().toISOString()
    })
  }

  _logQuerySuccess(query, result, processingTime, fromCache) {
    secureLogger.audit(`QUERY_PROCESSING_SUCCESS`, {
      handlerId: this.handlerId,
      queryType: this.queryType,
      queryId: query.queryId,
      correlationId: query.correlationId,
      userId: query.userId,
      processingTimeMs: processingTime,
      resultCount: this._getResultCount(result),
      fromCache,
      timestamp: new Date().toISOString()
    })
  }

  _logQueryFailure(query, error, processingTime) {
    secureLogger.error(`QUERY_PROCESSING_FAILURE`, {
      handlerId: this.handlerId,
      queryType: this.queryType,
      queryId: query.queryId,
      correlationId: query.correlationId,
      userId: query.userId,
      processingTimeMs: processingTime,
      error: {
        message: error.message,
        code: error.code,
        type: error.constructor.name
      },
      timestamp: new Date().toISOString()
    })
  }

  /**
   * Update base metrics
   * PERFORMANCE: Track query processing performance and caching efficiency
   */
  _updateBaseMetrics(processingTime, success, resultCount = 0, fromCache = false) {
    if (success) {
      this.baseMetrics.totalQueriesProcessed++
      
      if (fromCache) {
        this.baseMetrics.totalCacheHits++
      } else {
        this.baseMetrics.totalCacheMisses++
      }
    } else {
      this.baseMetrics.totalQueriesFailed++
    }

    // Update average query time
    const totalQueries = this.baseMetrics.totalQueriesProcessed + this.baseMetrics.totalQueriesFailed
    this.baseMetrics.averageQueryTime = 
      (this.baseMetrics.averageQueryTime * (totalQueries - 1) + processingTime) / totalQueries

    // Update average result size
    if (success && resultCount > 0) {
      const successfulQueries = this.baseMetrics.totalQueriesProcessed
      this.baseMetrics.averageResultSize = 
        (this.baseMetrics.averageResultSize * (successfulQueries - 1) + resultCount) / successfulQueries
    }

    this.baseMetrics.lastProcessedAt = new Date()
  }

  /**
   * Record error for metrics
   */
  _recordError(error) {
    const errorRecord = {
      message: error.message,
      code: error.code,
      type: error.constructor.name,
      timestamp: new Date().toISOString()
    }

    this.baseMetrics.errors.push(errorRecord)

    // Keep only last 50 errors to prevent memory growth
    if (this.baseMetrics.errors.length > 50) {
      this.baseMetrics.errors = this.baseMetrics.errors.slice(-50)
    }
  }

  /**
   * Cache key generation helpers
   * PERFORMANCE: Consistent cache key patterns
   */
  _generateCacheKey(query, prefix = null) {
    const baseKey = prefix ? `${prefix}_` : `${this.queryType}_`
    
    // Create deterministic key from query parameters
    const keyParts = [
      baseKey,
      query.userId || 'anonymous',
      this._hashQueryParameters(query)
    ]
    
    return keyParts.join('_')
  }

  _hashQueryParameters(query) {
    // Simple hash of query parameters for cache key
    const params = { ...query }
    delete params.queryId
    delete params.correlationId
    delete params.timestamp
    
    const paramString = JSON.stringify(params, Object.keys(params).sort())
    return this._simpleHash(paramString)
  }

  _simpleHash(str) {
    let hash = 0
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i)
      hash = ((hash << 5) - hash) + char
      hash = hash & hash // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(36)
  }

  /**
   * Result sanitization helpers
   * SECURITY: Data sanitization patterns
   */
  _sanitizeResultForUser(result, userId) {
    if (!result) return result

    if (Array.isArray(result)) {
      return result.map(item => this._sanitizeItemForUser(item, userId))
    }

    return this._sanitizeItemForUser(result, userId)
  }

  _sanitizeItemForUser(item, userId) {
    if (!item || typeof item !== 'object') return item

    const sanitized = { ...item }
    
    // Remove internal/system fields
    const internalFields = [
      '_id', '__v', 'createdBy', 'updatedBy', 'internalNotes',
      'systemFlags', 'debugInfo', 'providerRawData'
    ]

    for (const field of internalFields) {
      delete sanitized[field]
    }

    // User-specific access control
    if (item.userId && item.userId !== userId) {
      // User can only see their own data
      return null
    }

    return sanitized
  }

  /**
   * Pagination helpers
   * PERFORMANCE: Standard pagination patterns
   */
  _validatePagination(limit, offset) {
    const maxLimit = 1000
    const minLimit = 1

    if (limit < minLimit || limit > maxLimit) {
      throw new Error(`Limit must be between ${minLimit} and ${maxLimit}`)
    }

    if (offset < 0) {
      throw new Error('Offset must be non-negative')
    }
  }

  _createPaginationResponse(data, totalCount, limit, offset) {
    return {
      data,
      pagination: {
        limit,
        offset,
        total: totalCount,
        hasNext: offset + limit < totalCount,
        hasPrevious: offset > 0,
        totalPages: Math.ceil(totalCount / limit),
        currentPage: Math.floor(offset / limit) + 1
      }
    }
  }

  /**
   * Get handler information
   */
  getInfo() {
    return {
      handlerId: this.handlerId,
      queryType: this.queryType,
      createdAt: this.createdAt,
      uptime: Date.now() - this.createdAt.getTime()
    }
  }

  /**
   * Get base metrics
   */
  getBaseMetrics() {
    const totalQueries = this.baseMetrics.totalQueriesProcessed + this.baseMetrics.totalQueriesFailed
    const totalCacheAttempts = this.baseMetrics.totalCacheHits + this.baseMetrics.totalCacheMisses
    
    return {
      ...this.baseMetrics,
      successRate: totalQueries > 0 ? this.baseMetrics.totalQueriesProcessed / totalQueries : 0,
      failureRate: totalQueries > 0 ? this.baseMetrics.totalQueriesFailed / totalQueries : 0,
      cacheHitRate: totalCacheAttempts > 0 ? this.baseMetrics.totalCacheHits / totalCacheAttempts : 0,
      recentErrors: this.baseMetrics.errors.slice(-5), // Last 5 errors
      isHealthy: this._calculateHealthStatus()
    }
  }

  /**
   * Calculate health status
   */
  _calculateHealthStatus() {
    const totalQueries = this.baseMetrics.totalQueriesProcessed + this.baseMetrics.totalQueriesFailed
    
    if (totalQueries === 0) return true // No queries processed yet

    const failureRate = this.baseMetrics.totalQueriesFailed / totalQueries
    const recentErrorCount = this.baseMetrics.errors.filter(
      error => Date.now() - new Date(error.timestamp).getTime() < 300000 // Last 5 minutes
    ).length

    // Unhealthy if:
    // - Failure rate > 10%
    // - More than 20 errors in last 5 minutes
    // - Average query time > 5 seconds
    return failureRate <= 0.1 && 
           recentErrorCount <= 20 && 
           this.baseMetrics.averageQueryTime <= 5000
  }

  /**
   * Get result count for metrics
   */
  _getResultCount(result) {
    if (!result) return 0
    if (Array.isArray(result)) return result.length
    if (result.data && Array.isArray(result.data)) return result.data.length
    return 1
  }

  /**
   * Generate unique handler ID
   */
  _generateHandlerId() {
    return `handler_${this.queryType}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  /**
   * Shutdown handler gracefully
   */
  async shutdown() {
    secureLogger.info(`QUERY_HANDLER_SHUTDOWN`, {
      handlerId: this.handlerId,
      queryType: this.queryType,
      finalMetrics: this.getBaseMetrics(),
      timestamp: new Date().toISOString()
    })
  }

  /**
   * Common error handling patterns
   */
  _isRetryableError(error) {
    // Define which errors are retryable for queries
    const retryablePatterns = [
      'TIMEOUT', 'CONNECTION_ERROR', 'DATABASE_BUSY', 'SERVICE_UNAVAILABLE'
    ]

    return retryablePatterns.some(pattern => 
      error.code?.includes(pattern) || error.message?.includes(pattern)
    )
  }

  _shouldAlert(error) {
    // Define which errors should trigger alerts
    const alertPatterns = [
      'SECURITY', 'UNAUTHORIZED_ACCESS', 'DATA_CORRUPTION', 'CRITICAL'
    ]

    return alertPatterns.some(pattern => 
      error.code?.includes(pattern) || error.message?.includes(pattern)
    )
  }
}

export default QueryHandler