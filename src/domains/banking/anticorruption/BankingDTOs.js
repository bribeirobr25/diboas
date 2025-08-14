/**
 * Banking Domain DTOs (Data Transfer Objects)
 * ARCHITECTURE: Anti-corruption layer for banking domain
 * SECURITY: Sanitized data structures for cross-domain communication
 */

/**
 * Banking Transaction DTO for cross-domain communication
 * SECURITY: Only exposes safe transaction data to other domains
 */
export class BankingTransactionDTO {
  constructor(transaction) {
    this.id = transaction.id
    this.type = transaction.type
    this.status = transaction.status
    this.amount = {
      amount: transaction.amount.amount,
      currency: transaction.amount.currency,
      formatted: transaction.amount.formatted
    }
    this.userId = transaction.userId
    this.createdAt = transaction.createdAt
    this.updatedAt = transaction.updatedAt
    this.completedAt = transaction.completedAt
    
    // Safe metadata only
    this.metadata = {
      source: transaction.metadata?.source,
      category: transaction.metadata?.category,
      description: transaction.metadata?.description
    }
  }

  /**
   * Convert to plain object for serialization
   */
  toJSON() {
    return {
      id: this.id,
      type: this.type,
      status: this.status,
      amount: this.amount,
      userId: this.userId,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      completedAt: this.completedAt,
      metadata: this.metadata
    }
  }

  /**
   * Create from external domain data
   * SECURITY: Validates and sanitizes incoming data
   */
  static fromExternalData(data) {
    if (!data || typeof data !== 'object') {
      throw new Error('Invalid transaction data provided')
    }

    if (!data.id || !data.type || !data.status) {
      throw new Error('Missing required transaction fields')
    }

    return new BankingTransactionDTO(data)
  }
}

/**
 * Banking Balance DTO for cross-domain communication
 * SECURITY: Safe balance representation without sensitive details
 */
export class BankingBalanceDTO {
  constructor(balance) {
    this.userId = balance.userId
    this.totalBalance = {
      amount: balance.totalBalance.amount,
      currency: balance.totalBalance.currency,
      formatted: balance.totalBalance.formatted
    }
    this.availableBalance = {
      amount: balance.availableBalance.amount,
      currency: balance.availableBalance.currency,
      formatted: balance.availableBalance.formatted
    }
    this.pendingBalance = {
      amount: balance.pendingBalance.amount,
      currency: balance.pendingBalance.currency,
      formatted: balance.pendingBalance.formatted
    }
    this.lastUpdated = balance.lastUpdated
  }

  toJSON() {
    return {
      userId: this.userId,
      totalBalance: this.totalBalance,
      availableBalance: this.availableBalance,
      pendingBalance: this.pendingBalance,
      lastUpdated: this.lastUpdated
    }
  }

  static fromExternalData(data) {
    if (!data || typeof data !== 'object') {
      throw new Error('Invalid balance data provided')
    }

    if (!data.userId) {
      throw new Error('User ID is required for balance')
    }

    return new BankingBalanceDTO(data)
  }
}

/**
 * Banking Account DTO for cross-domain communication
 * SECURITY: Safe account representation without sensitive financial data
 */
export class BankingAccountDTO {
  constructor(account) {
    this.userId = account.userId
    this.status = account.status
    this.accountType = account.accountType
    this.isVerified = account.isVerified
    this.createdAt = account.createdAt
    this.lastActivity = account.lastActivity
    
    // Safe limits without exposing internal calculations
    this.limits = {
      dailyTransaction: account.limits?.dailyTransaction || null,
      monthlyTransaction: account.limits?.monthlyTransaction || null,
      singleTransaction: account.limits?.singleTransaction || null
    }
  }

  toJSON() {
    return {
      userId: this.userId,
      status: this.status,
      accountType: this.accountType,
      isVerified: this.isVerified,
      createdAt: this.createdAt,
      lastActivity: this.lastActivity,
      limits: this.limits
    }
  }

  static fromExternalData(data) {
    if (!data || typeof data !== 'object') {
      throw new Error('Invalid account data provided')
    }

    if (!data.userId) {
      throw new Error('User ID is required for account')
    }

    return new BankingAccountDTO(data)
  }
}

/**
 * Banking Event DTO for cross-domain communication
 * SECURITY: Safe event data for other domains to consume
 */
export class BankingEventDTO {
  constructor(event) {
    this.eventId = event.eventId
    this.eventType = event.eventType
    this.aggregateId = event.aggregateId
    this.aggregateType = event.aggregateType
    this.timestamp = event.timestamp
    this.version = event.version
    
    // Sanitized event data - no sensitive information
    this.eventData = this._sanitizeEventData(event.eventData, event.eventType)
  }

  /**
   * Sanitize event data based on event type
   * SECURITY: Remove sensitive information from event data
   */
  _sanitizeEventData(data, eventType) {
    if (!data) return null

    const sanitized = {}

    switch (eventType) {
      case 'MoneyAdded':
      case 'MoneyWithdrawn':
      case 'MoneySent':
        sanitized.transactionId = data.transactionId
        sanitized.amount = data.amount
        sanitized.currency = data.currency
        sanitized.status = data.status
        break

      case 'TransactionStatusChanged':
        sanitized.transactionId = data.transactionId
        sanitized.oldStatus = data.oldStatus
        sanitized.newStatus = data.newStatus
        break

      case 'BalanceUpdated':
        sanitized.userId = data.userId
        sanitized.newBalance = data.newBalance
        sanitized.previousBalance = data.previousBalance
        break

      default:
        // For unknown event types, only include basic safe fields
        sanitized.id = data.id
        sanitized.type = data.type
        sanitized.timestamp = data.timestamp
        break
    }

    return sanitized
  }

  toJSON() {
    return {
      eventId: this.eventId,
      eventType: this.eventType,
      aggregateId: this.aggregateId,
      aggregateType: this.aggregateType,
      timestamp: this.timestamp,
      version: this.version,
      eventData: this.eventData
    }
  }

  static fromExternalData(data) {
    if (!data || typeof data !== 'object') {
      throw new Error('Invalid event data provided')
    }

    if (!data.eventId || !data.eventType) {
      throw new Error('Missing required event fields')
    }

    return new BankingEventDTO(data)
  }
}

/**
 * Banking Command Result DTO
 * SECURITY: Safe command result for cross-domain responses
 */
export class BankingCommandResultDTO {
  constructor(result) {
    this.success = result.success
    this.commandId = result.commandId
    this.transactionId = result.transactionId || null
    this.status = result.status || null
    this.processingTime = result.processingTime || null
    this.correlationId = result.correlationId || null
    this.timestamp = new Date().toISOString()
    
    // Safe error information if command failed
    if (!result.success && result.error) {
      this.error = {
        message: result.error.message,
        code: result.error.code,
        type: result.error.type
      }
    }
  }

  toJSON() {
    return {
      success: this.success,
      commandId: this.commandId,
      transactionId: this.transactionId,
      status: this.status,
      processingTime: this.processingTime,
      correlationId: this.correlationId,
      timestamp: this.timestamp,
      error: this.error || null
    }
  }

  static fromExternalData(data) {
    if (!data || typeof data !== 'object') {
      throw new Error('Invalid command result data provided')
    }

    if (typeof data.success !== 'boolean') {
      throw new Error('Success status is required for command result')
    }

    return new BankingCommandResultDTO(data)
  }
}

/**
 * Banking Query Result DTO
 * SECURITY: Safe query result for cross-domain responses
 */
export class BankingQueryResultDTO {
  constructor(result) {
    this.queryId = result.queryId
    this.data = result.data || []
    this.totalCount = result.totalCount || 0
    this.hasMore = result.hasMore || false
    this.processingTime = result.processingTime || null
    this.fromCache = result.fromCache || false
    this.correlationId = result.correlationId || null
    this.timestamp = new Date().toISOString()
    
    // Pagination information
    if (result.pagination) {
      this.pagination = {
        limit: result.pagination.limit,
        offset: result.pagination.offset,
        total: result.pagination.total,
        hasNext: result.pagination.hasNext,
        hasPrevious: result.pagination.hasPrevious
      }
    }
  }

  toJSON() {
    return {
      queryId: this.queryId,
      data: this.data,
      totalCount: this.totalCount,
      hasMore: this.hasMore,
      processingTime: this.processingTime,
      fromCache: this.fromCache,
      correlationId: this.correlationId,
      timestamp: this.timestamp,
      pagination: this.pagination || null
    }
  }

  static fromExternalData(data) {
    if (!data || typeof data !== 'object') {
      throw new Error('Invalid query result data provided')
    }

    if (!data.queryId) {
      throw new Error('Query ID is required for query result')
    }

    return new BankingQueryResultDTO(data)
  }
}

export default {
  BankingTransactionDTO,
  BankingBalanceDTO,
  BankingAccountDTO,
  BankingEventDTO,
  BankingCommandResultDTO,
  BankingQueryResultDTO
}