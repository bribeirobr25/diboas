/**
 * Investment Domain DTOs (Data Transfer Objects)
 * ARCHITECTURE: Anti-corruption layer for investment domain
 * SECURITY: Sanitized data structures for cross-domain communication
 */

/**
 * Investment Transaction DTO for cross-domain communication
 * SECURITY: Only exposes safe investment transaction data to other domains
 */
export class InvestmentTransactionDTO {
  constructor(transaction) {
    this.id = transaction.id
    this.type = transaction.type // 'BUY', 'SELL', 'DIVIDEND'
    this.status = transaction.status
    this.asset = {
      symbol: transaction.asset.symbol,
      name: transaction.asset.name,
      type: transaction.asset.type // 'STOCK', 'ETF', 'CRYPTO'
    }
    this.quantity = transaction.quantity
    this.price = {
      amount: transaction.price.amount,
      currency: transaction.price.currency,
      formatted: transaction.price.formatted
    }
    this.totalValue = {
      amount: transaction.totalValue.amount,
      currency: transaction.totalValue.currency,
      formatted: transaction.totalValue.formatted
    }
    this.userId = transaction.userId
    this.createdAt = transaction.createdAt
    this.executedAt = transaction.executedAt
    this.settledAt = transaction.settledAt
    
    // Safe metadata only
    this.metadata = {
      source: transaction.metadata?.source,
      category: transaction.metadata?.category,
      strategy: transaction.metadata?.strategy
    }
  }

  toJSON() {
    return {
      id: this.id,
      type: this.type,
      status: this.status,
      asset: this.asset,
      quantity: this.quantity,
      price: this.price,
      totalValue: this.totalValue,
      userId: this.userId,
      createdAt: this.createdAt,
      executedAt: this.executedAt,
      settledAt: this.settledAt,
      metadata: this.metadata
    }
  }

  static fromExternalData(data) {
    if (!data || typeof data !== 'object') {
      throw new Error('Invalid investment transaction data provided')
    }

    if (!data.id || !data.type || !data.asset || !data.quantity) {
      throw new Error('Missing required investment transaction fields')
    }

    return new InvestmentTransactionDTO(data)
  }
}

/**
 * Investment Portfolio DTO for cross-domain communication
 * SECURITY: Safe portfolio representation without sensitive market data
 */
export class InvestmentPortfolioDTO {
  constructor(portfolio) {
    this.userId = portfolio.userId
    this.totalValue = {
      amount: portfolio.totalValue.amount,
      currency: portfolio.totalValue.currency,
      formatted: portfolio.totalValue.formatted
    }
    this.totalCost = {
      amount: portfolio.totalCost.amount,
      currency: portfolio.totalCost.currency,
      formatted: portfolio.totalCost.formatted
    }
    this.gainLoss = {
      amount: portfolio.gainLoss.amount,
      currency: portfolio.gainLoss.currency,
      formatted: portfolio.gainLoss.formatted,
      percentage: portfolio.gainLoss.percentage
    }
    this.positions = portfolio.positions.map(position => ({
      symbol: position.symbol,
      name: position.name,
      type: position.type,
      quantity: position.quantity,
      currentValue: position.currentValue,
      costBasis: position.costBasis,
      gainLoss: position.gainLoss
    }))
    this.lastUpdated = portfolio.lastUpdated
  }

  toJSON() {
    return {
      userId: this.userId,
      totalValue: this.totalValue,
      totalCost: this.totalCost,
      gainLoss: this.gainLoss,
      positions: this.positions,
      lastUpdated: this.lastUpdated
    }
  }

  static fromExternalData(data) {
    if (!data || typeof data !== 'object') {
      throw new Error('Invalid portfolio data provided')
    }

    if (!data.userId) {
      throw new Error('User ID is required for portfolio')
    }

    return new InvestmentPortfolioDTO(data)
  }
}

/**
 * Investment Order DTO for cross-domain communication
 * SECURITY: Safe order representation without sensitive trading data
 */
export class InvestmentOrderDTO {
  constructor(order) {
    this.id = order.id
    this.type = order.type // 'MARKET', 'LIMIT', 'STOP'
    this.side = order.side // 'BUY', 'SELL'
    this.status = order.status
    this.asset = {
      symbol: order.asset.symbol,
      name: order.asset.name,
      type: order.asset.type
    }
    this.quantity = order.quantity
    this.requestedPrice = order.requestedPrice ? {
      amount: order.requestedPrice.amount,
      currency: order.requestedPrice.currency,
      formatted: order.requestedPrice.formatted
    } : null
    this.executedPrice = order.executedPrice ? {
      amount: order.executedPrice.amount,
      currency: order.executedPrice.currency,
      formatted: order.executedPrice.formatted
    } : null
    this.userId = order.userId
    this.createdAt = order.createdAt
    this.updatedAt = order.updatedAt
    this.expiresAt = order.expiresAt
  }

  toJSON() {
    return {
      id: this.id,
      type: this.type,
      side: this.side,
      status: this.status,
      asset: this.asset,
      quantity: this.quantity,
      requestedPrice: this.requestedPrice,
      executedPrice: this.executedPrice,
      userId: this.userId,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      expiresAt: this.expiresAt
    }
  }

  static fromExternalData(data) {
    if (!data || typeof data !== 'object') {
      throw new Error('Invalid order data provided')
    }

    if (!data.id || !data.type || !data.side || !data.asset) {
      throw new Error('Missing required order fields')
    }

    return new InvestmentOrderDTO(data)
  }
}

/**
 * Investment Balance DTO for cross-domain communication
 * SECURITY: Safe investment balance representation
 */
export class InvestmentBalanceDTO {
  constructor(balance) {
    this.userId = balance.userId
    this.totalPortfolioValue = {
      amount: balance.totalPortfolioValue.amount,
      currency: balance.totalPortfolioValue.currency,
      formatted: balance.totalPortfolioValue.formatted
    }
    this.availableCash = {
      amount: balance.availableCash.amount,
      currency: balance.availableCash.currency,
      formatted: balance.availableCash.formatted
    }
    this.pendingOrders = {
      amount: balance.pendingOrders.amount,
      currency: balance.pendingOrders.currency,
      formatted: balance.pendingOrders.formatted
    }
    this.totalGainLoss = {
      amount: balance.totalGainLoss.amount,
      currency: balance.totalGainLoss.currency,
      formatted: balance.totalGainLoss.formatted,
      percentage: balance.totalGainLoss.percentage
    }
    this.lastUpdated = balance.lastUpdated
  }

  toJSON() {
    return {
      userId: this.userId,
      totalPortfolioValue: this.totalPortfolioValue,
      availableCash: this.availableCash,
      pendingOrders: this.pendingOrders,
      totalGainLoss: this.totalGainLoss,
      lastUpdated: this.lastUpdated
    }
  }

  static fromExternalData(data) {
    if (!data || typeof data !== 'object') {
      throw new Error('Invalid investment balance data provided')
    }

    if (!data.userId) {
      throw new Error('User ID is required for investment balance')
    }

    return new InvestmentBalanceDTO(data)
  }
}

/**
 * Investment Event DTO for cross-domain communication
 * SECURITY: Safe event data for other domains to consume
 */
export class InvestmentEventDTO {
  constructor(event) {
    this.eventId = event.eventId
    this.eventType = event.eventType
    this.aggregateId = event.aggregateId
    this.aggregateType = event.aggregateType
    this.timestamp = event.timestamp
    this.version = event.version
    
    // Sanitized event data - no sensitive trading information
    this.eventData = this._sanitizeEventData(event.eventData, event.eventType)
  }

  /**
   * Sanitize event data based on event type
   * SECURITY: Remove sensitive trading information from event data
   */
  _sanitizeEventData(data, eventType) {
    if (!data) return null

    const sanitized = {}

    switch (eventType) {
      case 'OrderPlaced':
      case 'OrderExecuted':
      case 'OrderCancelled':
        sanitized.orderId = data.orderId
        sanitized.assetSymbol = data.assetSymbol
        sanitized.quantity = data.quantity
        sanitized.side = data.side
        sanitized.status = data.status
        break

      case 'TransactionExecuted':
        sanitized.transactionId = data.transactionId
        sanitized.type = data.type
        sanitized.assetSymbol = data.assetSymbol
        sanitized.quantity = data.quantity
        sanitized.value = data.value
        break

      case 'PortfolioValueUpdated':
        sanitized.userId = data.userId
        sanitized.newValue = data.newValue
        sanitized.previousValue = data.previousValue
        sanitized.changePercentage = data.changePercentage
        break

      case 'DividendReceived':
        sanitized.assetSymbol = data.assetSymbol
        sanitized.amount = data.amount
        sanitized.currency = data.currency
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
      throw new Error('Invalid investment event data provided')
    }

    if (!data.eventId || !data.eventType) {
      throw new Error('Missing required event fields')
    }

    return new InvestmentEventDTO(data)
  }
}

/**
 * Investment Command Result DTO
 * SECURITY: Safe command result for cross-domain responses
 */
export class InvestmentCommandResultDTO {
  constructor(result) {
    this.success = result.success
    this.commandId = result.commandId
    this.orderId = result.orderId || null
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
      orderId: this.orderId,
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
      throw new Error('Invalid investment command result data provided')
    }

    if (typeof data.success !== 'boolean') {
      throw new Error('Success status is required for investment command result')
    }

    return new InvestmentCommandResultDTO(data)
  }
}

/**
 * Investment Query Result DTO
 * SECURITY: Safe query result for cross-domain responses
 */
export class InvestmentQueryResultDTO {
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
      throw new Error('Invalid investment query result data provided')
    }

    if (!data.queryId) {
      throw new Error('Query ID is required for investment query result')
    }

    return new InvestmentQueryResultDTO(data)
  }
}

export default {
  InvestmentTransactionDTO,
  InvestmentPortfolioDTO,
  InvestmentOrderDTO,
  InvestmentBalanceDTO,
  InvestmentEventDTO,
  InvestmentCommandResultDTO,
  InvestmentQueryResultDTO
}