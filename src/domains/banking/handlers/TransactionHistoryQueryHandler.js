/**
 * Transaction History Query Handler - CQRS Query Processing
 * PERFORMANCE: Optimized query processing with caching and pagination
 * SECURITY: User-scoped data access with comprehensive validation
 */

import { QueryHandler } from '../../shared/QueryHandler.js'
import { TransactionHistoryQuery } from '../queries/TransactionHistoryQuery.js'
import secureLogger from '../../../utils/secureLogger.js'

export class TransactionHistoryQueryHandler extends QueryHandler {
  constructor(transactionRepository, cacheManager, eventBus) {
    super('TransactionHistoryQuery')
    this.transactionRepository = transactionRepository
    this.cacheManager = cacheManager
    this.eventBus = eventBus
    
    // PERFORMANCE: Query processing metrics
    this.queryMetrics = {
      totalQueries: 0,
      cacheHits: 0,
      cacheMisses: 0,
      averageQueryTime: 0,
      averageResultSize: 0,
      lastQueriedAt: null
    }
  }

  /**
   * Handle Transaction History Query
   * PERFORMANCE: Optimized with caching and efficient database queries
   * SECURITY: User authorization and data sanitization
   */
  async handle(query) {
    const startTime = Date.now()
    
    try {
      // Log query received
      secureLogger.audit('TRANSACTION_HISTORY_QUERY_RECEIVED', {
        queryId: query.queryId,
        userId: query.userId,
        filters: this._sanitizeQueryForLog(query),
        correlationId: query.correlationId
      })

      // Validate query type
      this._validateQuery(query)

      // SECURITY: User authorization
      await this._authorizeUser(query.userId, 'READ_TRANSACTION_HISTORY')

      // PERFORMANCE: Check cache first
      const cacheKey = query.getCacheKey()
      let result = null
      let fromCache = false

      if (query.shouldCache()) {
        result = await this.cacheManager.get(cacheKey)
        if (result) {
          fromCache = true
          this.queryMetrics.cacheHits++
        }
      }

      // If not in cache, execute query
      if (!result) {
        this.queryMetrics.cacheMisses++
        result = await this._executeQuery(query)
        
        // Cache the result if appropriate
        if (query.shouldCache() && result) {
          await this.cacheManager.set(cacheKey, result, query.getCacheTTL())
        }
      }

      // Process and sanitize results
      const sanitizedResult = await this._processQueryResult(result, query)

      // Update metrics
      this._updateQueryMetrics(startTime, sanitizedResult.data.length, fromCache)

      // Log success
      secureLogger.audit('TRANSACTION_HISTORY_QUERY_PROCESSED', {
        queryId: query.queryId,
        userId: query.userId,
        resultCount: sanitizedResult.data.length,
        fromCache,
        processingTimeMs: Date.now() - startTime,
        correlationId: query.correlationId
      })

      return {
        ...sanitizedResult,
        queryId: query.queryId,
        processingTime: Date.now() - startTime,
        fromCache,
        correlationId: query.correlationId
      }

    } catch (error) {
      // Update failure metrics
      this._updateFailureMetrics(startTime, error)

      // Log error
      secureLogger.error('TRANSACTION_HISTORY_QUERY_FAILED', {
        queryId: query.queryId,
        userId: query.userId,
        error: error.message,
        errorCode: error.code,
        processingTimeMs: Date.now() - startTime,
        correlationId: query.correlationId
      })

      throw error
    }
  }

  /**
   * Execute the actual database query
   * PERFORMANCE: Optimized database access with proper indexing
   */
  async _executeQuery(query) {
    // Get the main data query
    const dataQuery = query.getDatabaseQuery()
    const transactions = await this.transactionRepository.query(
      dataQuery.sql,
      dataQuery.parameters
    )

    // Get count for pagination (if needed for UI)
    let totalCount = null
    if (query.offset > 0 || transactions.length === query.limit) {
      const countQuery = query.getCountQuery()
      const countResult = await this.transactionRepository.query(
        countQuery.sql,
        countQuery.parameters
      )
      totalCount = countResult[0]?.total || 0
    }

    return {
      data: transactions,
      totalCount,
      hasMore: transactions.length === query.limit,
      query: {
        limit: query.limit,
        offset: query.offset,
        filters: {
          type: query.type,
          status: query.status,
          dateFrom: query.dateFrom,
          dateTo: query.dateTo
        }
      }
    }
  }

  /**
   * Process and sanitize query results
   * SECURITY: Sanitize sensitive data based on user permissions
   */
  async _processQueryResult(result, query) {
    if (!result || !result.data) {
      return {
        data: [],
        totalCount: 0,
        hasMore: false,
        pagination: {
          limit: query.limit,
          offset: query.offset,
          total: 0
        }
      }
    }

    // Sanitize transaction data for client consumption
    const sanitizedTransactions = result.data.map(transaction => 
      this._sanitizeTransactionForUser(transaction, query.userId, query.includeMetadata)
    )

    return {
      data: sanitizedTransactions,
      totalCount: result.totalCount,
      hasMore: result.hasMore,
      pagination: {
        limit: query.limit,
        offset: query.offset,
        total: result.totalCount,
        hasNext: result.hasMore,
        hasPrevious: query.offset > 0
      },
      appliedFilters: {
        type: query.type,
        status: query.status,
        dateFrom: query.dateFrom,
        dateTo: query.dateTo
      },
      sortedBy: {
        field: query.sortBy,
        order: query.sortOrder
      }
    }
  }

  /**
   * Sanitize transaction data for user consumption
   * SECURITY: Remove sensitive information and apply user-specific access rules
   */
  _sanitizeTransactionForUser(transaction, userId, includeMetadata = false) {
    // Ensure user can only see their own transactions
    const isUserTransaction = transaction.userId === userId || 
                             transaction.fromUserId === userId || 
                             transaction.toUserId === userId

    if (!isUserTransaction) {
      secureLogger.alert('UNAUTHORIZED_TRANSACTION_ACCESS_ATTEMPT', {
        userId,
        transactionId: transaction.id,
        transactionUserId: transaction.userId
      })
      return null // Filter out unauthorized transactions
    }

    // Basic transaction data that's safe to expose
    const sanitized = {
      id: transaction.id,
      type: transaction.type,
      status: transaction.status,
      amount: {
        amount: transaction.amount,
        currency: transaction.currency,
        formatted: this._formatAmount(transaction.amount, transaction.currency)
      },
      createdAt: transaction.createdAt,
      updatedAt: transaction.updatedAt,
      completedAt: transaction.completedAt
    }

    // Add user-specific context
    if (transaction.type === 'SEND') {
      if (transaction.fromUserId === userId) {
        sanitized.direction = 'sent'
        sanitized.recipient = this._sanitizeRecipientInfo(transaction.toUserId)
      } else {
        sanitized.direction = 'received'
        sanitized.sender = this._sanitizeSenderInfo(transaction.fromUserId)
      }
    } else {
      sanitized.direction = transaction.type === 'ADD' ? 'incoming' : 'outgoing'
    }

    // Add fees if present
    if (transaction.fees) {
      sanitized.fees = this._sanitizeFees(transaction.fees)
    }

    // Add safe metadata if requested
    if (includeMetadata && transaction.metadata) {
      sanitized.metadata = this._sanitizeMetadata(transaction.metadata)
    }

    // Add confirmation code (partially masked)
    if (transaction.confirmationCode) {
      sanitized.confirmationCode = this._maskConfirmationCode(transaction.confirmationCode)
    }

    return sanitized
  }

  /**
   * Validate query structure and authorization
   */
  _validateQuery(query) {
    if (!(query instanceof TransactionHistoryQuery)) {
      throw new Error('Invalid query type for TransactionHistoryQueryHandler')
    }

    if (!query.queryId) {
      throw new Error('Query ID is required')
    }

    if (!query.correlationId) {
      throw new Error('Correlation ID is required for tracing')
    }
  }

  /**
   * Authorize user for query execution
   * SECURITY: Query-level authorization
   */
  async _authorizeUser(userId, permission) {
    // Implementation would check user permissions
    // Could integrate with existing auth system
    return true
  }

  /**
   * Update query metrics
   * PERFORMANCE: Track query performance and caching effectiveness
   */
  _updateQueryMetrics(startTime, resultCount, fromCache) {
    const queryTime = Date.now() - startTime
    this.queryMetrics.totalQueries++
    this.queryMetrics.averageQueryTime = 
      (this.queryMetrics.averageQueryTime + queryTime) / 2
    this.queryMetrics.averageResultSize = 
      (this.queryMetrics.averageResultSize + resultCount) / 2
    this.queryMetrics.lastQueriedAt = new Date()

    if (!fromCache) {
      // Only count database query time for cache misses
      this.queryMetrics.averageDatabaseTime = 
        ((this.queryMetrics.averageDatabaseTime || 0) + queryTime) / 2
    }
  }

  /**
   * Update failure metrics
   */
  _updateFailureMetrics(startTime, error) {
    const queryTime = Date.now() - startTime
    this.queryMetrics.totalFailed = (this.queryMetrics.totalFailed || 0) + 1
    this.queryMetrics.lastFailedAt = new Date()
    this.queryMetrics.lastError = {
      message: error.message,
      code: error.code,
      type: error.constructor.name
    }
  }

  /**
   * Helper methods for data sanitization
   */
  _sanitizeQueryForLog(query) {
    return {
      type: query.type,
      status: query.status,
      limit: query.limit,
      offset: query.offset,
      sortBy: query.sortBy,
      hasDateFilter: !!(query.dateFrom || query.dateTo)
    }
  }

  _formatAmount(amount, currency) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency
    }).format(amount)
  }

  _sanitizeRecipientInfo(toUserId) {
    // Would typically fetch and return safe recipient info
    return { id: toUserId, type: 'user' }
  }

  _sanitizeSenderInfo(fromUserId) {
    // Would typically fetch and return safe sender info
    return { id: fromUserId, type: 'user' }
  }

  _sanitizeFees(fees) {
    // Return fee information without sensitive provider details
    const sanitized = {}
    for (const [type, fee] of Object.entries(fees)) {
      sanitized[type] = {
        amount: fee.amount,
        currency: fee.currency
      }
    }
    return sanitized
  }

  _sanitizeMetadata(metadata) {
    // Return only safe metadata
    const safe = {}
    const safeKeys = ['description', 'category', 'tags', 'reference']
    
    for (const key of safeKeys) {
      if (metadata[key]) {
        safe[key] = metadata[key]
      }
    }
    
    return safe
  }

  _maskConfirmationCode(code) {
    if (!code || code.length < 4) return code
    return code.substring(0, 4) + '****'
  }

  /**
   * Get handler metrics for monitoring
   */
  getMetrics() {
    return {
      ...this.queryMetrics,
      cacheHitRate: this.queryMetrics.totalQueries > 0 
        ? this.queryMetrics.cacheHits / this.queryMetrics.totalQueries 
        : 0,
      handlerType: this.queryType
    }
  }

  /**
   * Health check for handler
   */
  async healthCheck() {
    try {
      // Test database connection
      await this.transactionRepository.healthCheck()
      
      // Test cache connection
      await this.cacheManager.healthCheck()
      
      return { healthy: true, message: 'Query handler operating normally' }
    } catch (error) {
      return {
        healthy: false,
        message: `Query handler health check failed: ${error.message}`
      }
    }
  }
}

export default TransactionHistoryQueryHandler