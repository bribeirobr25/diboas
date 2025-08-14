/**
 * Transaction History Query - CQRS Query Pattern
 * PERFORMANCE: Optimized querying with pagination and filtering
 * SECURITY: User-scoped data access with validation
 */

import { ValidationError } from '../../shared/exceptions/ValidationError.js'
import { SecurityError } from '../../shared/exceptions/SecurityError.js'

export class TransactionHistoryQuery {
  constructor(data) {
    this.queryId = data.queryId || this._generateQueryId()
    this.userId = data.userId
    this.limit = data.limit || 50
    this.offset = data.offset || 0
    this.type = data.type || null
    this.status = data.status || null
    this.dateFrom = data.dateFrom ? new Date(data.dateFrom) : null
    this.dateTo = data.dateTo ? new Date(data.dateTo) : null
    this.sortBy = data.sortBy || 'createdAt'
    this.sortOrder = data.sortOrder || 'desc'
    this.includeMetadata = data.includeMetadata || false
    this.timestamp = new Date()
    this.correlationId = data.correlationId || this._generateCorrelationId()
    
    this.validate()
    Object.freeze(this)
  }

  validate() {
    // SECURITY: User ID is required for all queries
    if (!this.userId) {
      throw new SecurityError('User ID is required for transaction history access')
    }

    // PERFORMANCE: Limit pagination size
    if (this.limit < 1 || this.limit > 1000) {
      throw new ValidationError('Limit must be between 1 and 1000', 'limit', this.limit)
    }

    if (this.offset < 0) {
      throw new ValidationError('Offset must be non-negative', 'offset', this.offset)
    }

    // Validate transaction type filter
    if (this.type) {
      const validTypes = ['ADD', 'SEND', 'WITHDRAW']
      if (!validTypes.includes(this.type)) {
        throw new ValidationError(
          `Invalid transaction type: ${this.type}`,
          'type',
          this.type
        )
      }
    }

    // Validate status filter
    if (this.status) {
      const validStatuses = [
        'INITIATED', 'PROCESSING', 'PENDING', 
        'COMPLETED', 'FAILED', 'CANCELLED', 'EXPIRED'
      ]
      if (!validStatuses.includes(this.status)) {
        throw new ValidationError(
          `Invalid status: ${this.status}`,
          'status',
          this.status
        )
      }
    }

    // Validate date range
    if (this.dateFrom && this.dateTo && this.dateFrom > this.dateTo) {
      throw new ValidationError('Date from must be before date to', 'dateRange')
    }

    // PERFORMANCE: Limit date range to prevent expensive queries
    if (this.dateFrom && this.dateTo) {
      const daysDiff = (this.dateTo - this.dateFrom) / (1000 * 60 * 60 * 24)
      if (daysDiff > 365) {
        throw new ValidationError('Date range cannot exceed 365 days', 'dateRange')
      }
    }

    // Validate sort parameters
    const validSortFields = ['createdAt', 'updatedAt', 'amount', 'status', 'type']
    if (!validSortFields.includes(this.sortBy)) {
      throw new ValidationError(
        `Invalid sort field: ${this.sortBy}`,
        'sortBy',
        this.sortBy
      )
    }

    const validSortOrders = ['asc', 'desc']
    if (!validSortOrders.includes(this.sortOrder.toLowerCase())) {
      throw new ValidationError(
        `Invalid sort order: ${this.sortOrder}`,
        'sortOrder',
        this.sortOrder
      )
    }
  }

  /**
   * Get cache key for query result caching
   */
  getCacheKey() {
    const keyParts = [
      'tx_history',
      this.userId,
      this.limit,
      this.offset,
      this.type || 'all',
      this.status || 'all',
      this.dateFrom ? this.dateFrom.getTime() : 'no_from',
      this.dateTo ? this.dateTo.getTime() : 'no_to',
      this.sortBy,
      this.sortOrder,
      this.includeMetadata ? 'with_meta' : 'no_meta'
    ]
    
    return keyParts.join('_')
  }

  /**
   * Get query for database execution
   */
  getDatabaseQuery() {
    const conditions = ['userId = ?']
    const parameters = [this.userId]

    if (this.type) {
      conditions.push('type = ?')
      parameters.push(this.type)
    }

    if (this.status) {
      conditions.push('status = ?')
      parameters.push(this.status)
    }

    if (this.dateFrom) {
      conditions.push('createdAt >= ?')
      parameters.push(this.dateFrom)
    }

    if (this.dateTo) {
      conditions.push('createdAt <= ?')
      parameters.push(this.dateTo)
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''
    const orderBy = `ORDER BY ${this.sortBy} ${this.sortOrder.toUpperCase()}`
    const limitClause = `LIMIT ${this.limit} OFFSET ${this.offset}`

    return {
      sql: `SELECT * FROM banking_transactions ${whereClause} ${orderBy} ${limitClause}`,
      parameters
    }
  }

  /**
   * Get count query for pagination
   */
  getCountQuery() {
    const conditions = ['userId = ?']
    const parameters = [this.userId]

    if (this.type) {
      conditions.push('type = ?')
      parameters.push(this.type)
    }

    if (this.status) {
      conditions.push('status = ?')
      parameters.push(this.status)
    }

    if (this.dateFrom) {
      conditions.push('createdAt >= ?')
      parameters.push(this.dateFrom)
    }

    if (this.dateTo) {
      conditions.push('createdAt <= ?')
      parameters.push(this.dateTo)
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

    return {
      sql: `SELECT COUNT(*) as total FROM banking_transactions ${whereClause}`,
      parameters
    }
  }

  /**
   * Check if results should be cached
   */
  shouldCache() {
    // Cache queries that:
    // - Have date filters (historical data unlikely to change)
    // - Are for completed/failed transactions
    // - Don't include real-time data
    return this.dateFrom && 
           this.dateTo && 
           (this.status === 'COMPLETED' || this.status === 'FAILED')
  }

  /**
   * Get cache TTL in milliseconds
   */
  getCacheTTL() {
    if (this.shouldCache()) {
      // Historical data can be cached for longer
      return 300000 // 5 minutes
    }
    
    // Recent data should have shorter cache
    return 60000 // 1 minute
  }

  _generateQueryId() {
    return `qry_tx_hist_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  _generateCorrelationId() {
    return `corr_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  toJSON() {
    return {
      queryId: this.queryId,
      type: 'TransactionHistoryQuery',
      userId: this.userId,
      limit: this.limit,
      offset: this.offset,
      type: this.type,
      status: this.status,
      dateFrom: this.dateFrom ? this.dateFrom.toISOString() : null,
      dateTo: this.dateTo ? this.dateTo.toISOString() : null,
      sortBy: this.sortBy,
      sortOrder: this.sortOrder,
      includeMetadata: this.includeMetadata,
      timestamp: this.timestamp.toISOString(),
      correlationId: this.correlationId
    }
  }
}

export default TransactionHistoryQuery