/**
 * Banking Anti-corruption Layer
 * ARCHITECTURE: Enforces domain boundaries and prevents corruption between bounded contexts
 * SECURITY: Validates and sanitizes all cross-domain communication
 */

import BankingMapper from './BankingMapper.js'
import { 
  BankingTransactionDTO,
  BankingBalanceDTO,
  BankingAccountDTO,
  BankingEventDTO,
  BankingCommandResultDTO,
  BankingQueryResultDTO
} from './BankingDTOs.js'
import secureLogger from '../../../utils/secureLogger.js'

/**
 * Banking Anti-corruption Layer
 * SECURITY: Acts as a secure gateway between banking domain and external domains
 */
export class BankingAnticorruptionLayer {
  constructor(eventBus) {
    this.eventBus = eventBus
    this.layerId = this._generateLayerId()
    this.createdAt = new Date()
    
    // MONITORING: Track anti-corruption layer activities
    this.metrics = {
      totalInteractions: 0,
      validationFailures: 0,
      securityViolations: 0,
      dataTransformations: 0,
      lastActivity: null,
      activeConnections: new Set()
    }

    // Initialize security monitoring
    this._initializeSecurityMonitoring()
  }

  /**
   * Export transaction data to external domains
   * SECURITY: Sanitized transaction export with validation
   */
  async exportTransaction(transaction, targetDomain, requestContext) {
    try {
      // Log export attempt
      secureLogger.audit('BANKING_EXPORT_TRANSACTION_ATTEMPT', {
        transactionId: transaction.id,
        targetDomain,
        requesterId: requestContext.userId,
        layerId: this.layerId
      })

      // SECURITY: Validate export permissions
      await this._validateExportPermissions(requestContext, targetDomain, 'TRANSACTION')

      // SECURITY: Validate transaction access
      await this._validateTransactionAccess(transaction, requestContext.userId)

      // Transform to DTO
      const dto = BankingMapper.transactionToDTO(transaction)

      // SECURITY: Apply domain-specific filters
      const filteredDTO = this._applyDomainFilter(dto, targetDomain)

      // Update metrics
      this._updateInteractionMetrics('EXPORT', 'TRANSACTION', targetDomain)

      // Log successful export
      secureLogger.audit('BANKING_TRANSACTION_EXPORTED', {
        transactionId: transaction.id,
        targetDomain,
        requesterId: requestContext.userId,
        layerId: this.layerId
      })

      return filteredDTO

    } catch (error) {
      this._recordSecurityViolation(error, 'EXPORT_TRANSACTION', requestContext, targetDomain)
      throw error
    }
  }

  /**
   * Export balance data to external domains
   * SECURITY: Sanitized balance export with authorization
   */
  async exportBalance(balance, targetDomain, requestContext) {
    try {
      // Log export attempt
      secureLogger.audit('BANKING_EXPORT_BALANCE_ATTEMPT', {
        userId: balance.userId,
        targetDomain,
        requesterId: requestContext.userId,
        layerId: this.layerId
      })

      // SECURITY: Validate export permissions
      await this._validateExportPermissions(requestContext, targetDomain, 'BALANCE')

      // SECURITY: Ensure user can only export their own balance
      if (balance.userId !== requestContext.userId && !requestContext.isAdmin) {
        throw new Error('Unauthorized balance access attempt')
      }

      // Transform to DTO
      const dto = BankingMapper.balanceToDTO(balance)

      // SECURITY: Apply domain-specific filters
      const filteredDTO = this._applyDomainFilter(dto, targetDomain)

      // Update metrics
      this._updateInteractionMetrics('EXPORT', 'BALANCE', targetDomain)

      return filteredDTO

    } catch (error) {
      this._recordSecurityViolation(error, 'EXPORT_BALANCE', requestContext, targetDomain)
      throw error
    }
  }

  /**
   * Export account data to external domains
   * SECURITY: Sanitized account export with strict validation
   */
  async exportAccount(account, targetDomain, requestContext) {
    try {
      // Log export attempt
      secureLogger.audit('BANKING_EXPORT_ACCOUNT_ATTEMPT', {
        userId: account.userId,
        targetDomain,
        requesterId: requestContext.userId,
        layerId: this.layerId
      })

      // SECURITY: Validate export permissions
      await this._validateExportPermissions(requestContext, targetDomain, 'ACCOUNT')

      // SECURITY: Strict account access validation
      if (account.userId !== requestContext.userId && !requestContext.isAdmin) {
        throw new Error('Unauthorized account access attempt')
      }

      // Transform to DTO
      const dto = BankingMapper.accountToDTO(account)

      // SECURITY: Apply strict domain filters for account data
      const filteredDTO = this._applyStrictDomainFilter(dto, targetDomain)

      // Update metrics
      this._updateInteractionMetrics('EXPORT', 'ACCOUNT', targetDomain)

      return filteredDTO

    } catch (error) {
      this._recordSecurityViolation(error, 'EXPORT_ACCOUNT', requestContext, targetDomain)
      throw error
    }
  }

  /**
   * Import command from external domain
   * SECURITY: Validates and sanitizes incoming commands
   */
  async importCommand(commandData, sourceDomain, requestContext) {
    try {
      // Log import attempt
      secureLogger.audit('BANKING_IMPORT_COMMAND_ATTEMPT', {
        commandType: commandData.type,
        sourceDomain,
        requesterId: requestContext.userId,
        layerId: this.layerId
      })

      // SECURITY: Validate import permissions
      await this._validateImportPermissions(requestContext, sourceDomain, 'COMMAND')

      // SECURITY: Validate command structure
      this._validateCommandStructure(commandData)

      // SECURITY: Apply command sanitization
      const sanitizedCommand = this._sanitizeCommand(commandData, sourceDomain)

      // Update metrics
      this._updateInteractionMetrics('IMPORT', 'COMMAND', sourceDomain)

      return sanitizedCommand

    } catch (error) {
      this._recordSecurityViolation(error, 'IMPORT_COMMAND', requestContext, sourceDomain)
      throw error
    }
  }

  /**
   * Import query from external domain
   * SECURITY: Validates and sanitizes incoming queries
   */
  async importQuery(queryData, sourceDomain, requestContext) {
    try {
      // Log import attempt
      secureLogger.audit('BANKING_IMPORT_QUERY_ATTEMPT', {
        queryType: queryData.type,
        sourceDomain,
        requesterId: requestContext.userId,
        layerId: this.layerId
      })

      // SECURITY: Validate import permissions
      await this._validateImportPermissions(requestContext, sourceDomain, 'QUERY')

      // SECURITY: Validate query structure
      this._validateQueryStructure(queryData)

      // SECURITY: Apply query sanitization
      const sanitizedQuery = this._sanitizeQuery(queryData, sourceDomain)

      // Update metrics
      this._updateInteractionMetrics('IMPORT', 'QUERY', sourceDomain)

      return sanitizedQuery

    } catch (error) {
      this._recordSecurityViolation(error, 'IMPORT_QUERY', requestContext, sourceDomain)
      throw error
    }
  }

  /**
   * Publish domain event to external domains
   * SECURITY: Sanitized event publication
   */
  async publishEvent(event, targetDomains = []) {
    try {
      // Transform event to DTO
      const eventDTO = BankingMapper.eventToDTO(event)

      // Publish to specified domains or all if none specified
      const domains = targetDomains.length > 0 ? targetDomains : this._getAllActiveDomains()

      for (const domain of domains) {
        try {
          // SECURITY: Apply domain-specific event filtering
          const filteredEvent = this._filterEventForDomain(eventDTO, domain)

          if (filteredEvent) {
            await this.eventBus.emit(`domain.${domain}`, filteredEvent)
            
            secureLogger.audit('BANKING_EVENT_PUBLISHED', {
              eventId: event.eventId,
              eventType: event.eventType,
              targetDomain: domain,
              layerId: this.layerId
            })
          }
        } catch (domainError) {
          secureLogger.error('BANKING_EVENT_PUBLISH_FAILED', {
            eventId: event.eventId,
            targetDomain: domain,
            error: domainError.message
          })
        }
      }

      this._updateInteractionMetrics('PUBLISH', 'EVENT', 'MULTIPLE')

    } catch (error) {
      secureLogger.error('BANKING_EVENT_PUBLISH_ERROR', {
        eventId: event.eventId,
        error: error.message,
        layerId: this.layerId
      })
      throw error
    }
  }

  /**
   * Validate export permissions
   * SECURITY: Check if requester can export specified data type to target domain
   */
  async _validateExportPermissions(requestContext, targetDomain, dataType) {
    // Define allowed domain interactions
    const allowedExports = {
      'investment': ['TRANSACTION', 'BALANCE'],
      'strategy': ['BALANCE', 'TRANSACTION'],
      'analytics': ['TRANSACTION'],
      'reporting': ['TRANSACTION', 'BALANCE', 'ACCOUNT'],
      'audit': ['TRANSACTION', 'BALANCE', 'ACCOUNT'] // Admin only
    }

    if (!allowedExports[targetDomain]) {
      throw new Error(`Export to domain '${targetDomain}' is not allowed`)
    }

    if (!allowedExports[targetDomain].includes(dataType)) {
      throw new Error(`Export of '${dataType}' to domain '${targetDomain}' is not allowed`)
    }

    // Special validation for sensitive data
    if (dataType === 'ACCOUNT' && !requestContext.isAdmin) {
      throw new Error('Account data export requires admin privileges')
    }

    return true
  }

  /**
   * Validate import permissions
   * SECURITY: Check if requester can import specified data type from source domain
   */
  async _validateImportPermissions(requestContext, sourceDomain, dataType) {
    // Define allowed domain interactions
    const allowedImports = {
      'investment': ['COMMAND', 'QUERY'],
      'strategy': ['COMMAND', 'QUERY'],
      'user': ['COMMAND', 'QUERY'],
      'admin': ['COMMAND', 'QUERY']
    }

    if (!allowedImports[sourceDomain]) {
      throw new Error(`Import from domain '${sourceDomain}' is not allowed`)
    }

    if (!allowedImports[sourceDomain].includes(dataType)) {
      throw new Error(`Import of '${dataType}' from domain '${sourceDomain}' is not allowed`)
    }

    return true
  }

  /**
   * Validate transaction access
   * SECURITY: Ensure user can access specified transaction
   */
  async _validateTransactionAccess(transaction, userId) {
    const hasAccess = transaction.userId === userId ||
                     transaction.fromUserId === userId ||
                     transaction.toUserId === userId

    if (!hasAccess) {
      throw new Error('Unauthorized transaction access')
    }
  }

  /**
   * Apply domain-specific filtering
   * SECURITY: Filter data based on target domain requirements
   */
  _applyDomainFilter(dto, targetDomain) {
    const filtered = { ...dto }

    switch (targetDomain) {
      case 'analytics':
        // Analytics only needs aggregatable data
        delete filtered.metadata
        if (filtered.amount && filtered.amount.formatted) {
          delete filtered.amount.formatted // Not needed for analytics
        }
        break

      case 'investment':
        // Investment domain needs full transaction context
        // No filtering needed
        break

      case 'strategy':
        // Strategy needs balance and transaction data but not metadata
        delete filtered.metadata
        break

      default:
        // Apply conservative filtering for unknown domains
        delete filtered.metadata
        if (filtered.limits) {
          delete filtered.limits
        }
        break
    }

    return filtered
  }

  /**
   * Apply strict domain filtering for sensitive data
   * SECURITY: Extra strict filtering for account data
   */
  _applyStrictDomainFilter(dto, targetDomain) {
    const filtered = { ...dto }

    // Remove all limits by default
    delete filtered.limits

    switch (targetDomain) {
      case 'reporting':
        // Reporting can see verification status but not limits
        break

      case 'audit':
        // Audit can see everything (already filtered by admin check)
        filtered.limits = dto.limits
        break

      default:
        // Very conservative filtering for other domains
        delete filtered.isVerified
        delete filtered.lastActivity
        break
    }

    return filtered
  }

  /**
   * Validate command structure
   * SECURITY: Ensure command has required security fields
   */
  _validateCommandStructure(commandData) {
    if (!commandData) {
      throw new Error('Command data cannot be null')
    }

    const requiredFields = ['commandId', 'timestamp', 'correlationId']
    for (const field of requiredFields) {
      if (!commandData[field]) {
        throw new Error(`Command missing required field: ${field}`)
      }
    }

    // Validate timestamp age (prevent replay attacks)
    const commandAge = Date.now() - new Date(commandData.timestamp).getTime()
    if (commandAge > 300000) { // 5 minutes
      throw new Error('Command timestamp is too old')
    }
  }

  /**
   * Validate query structure
   * SECURITY: Ensure query has required security fields
   */
  _validateQueryStructure(queryData) {
    if (!queryData) {
      throw new Error('Query data cannot be null')
    }

    const requiredFields = ['queryId', 'timestamp', 'correlationId']
    for (const field of requiredFields) {
      if (!queryData[field]) {
        throw new Error(`Query missing required field: ${field}`)
      }
    }

    // Validate timestamp age
    const queryAge = Date.now() - new Date(queryData.timestamp).getTime()
    if (queryAge > 300000) { // 5 minutes
      throw new Error('Query timestamp is too old')
    }
  }

  /**
   * Sanitize command data
   * SECURITY: Remove or mask sensitive command data
   */
  _sanitizeCommand(commandData, sourceDomain) {
    const sanitized = { ...commandData }

    // Remove internal/system fields that shouldn't come from external domains
    const internalFields = ['_internal', 'systemFlags', 'debugInfo']
    for (const field of internalFields) {
      delete sanitized[field]
    }

    // Domain-specific sanitization
    switch (sourceDomain) {
      case 'user':
        // User domain commands should not have admin flags
        delete sanitized.adminOverride
        delete sanitized.systemCommand
        break
    }

    return sanitized
  }

  /**
   * Sanitize query data
   * SECURITY: Remove or mask sensitive query data
   */
  _sanitizeQuery(queryData, sourceDomain) {
    const sanitized = { ...queryData }

    // Remove internal/system fields
    const internalFields = ['_internal', 'systemFlags', 'debugInfo']
    for (const field of internalFields) {
      delete sanitized[field]
    }

    // Apply query limits to prevent resource abuse
    if (sanitized.limit && sanitized.limit > 1000) {
      sanitized.limit = 1000
    }

    return sanitized
  }

  /**
   * Filter event for specific domain
   * SECURITY: Domain-specific event filtering
   */
  _filterEventForDomain(eventDTO, domain) {
    // Define which events each domain should receive
    const domainEventFilters = {
      'investment': ['MoneyAdded', 'MoneyWithdrawn', 'BalanceUpdated'],
      'strategy': ['BalanceUpdated', 'TransactionStatusChanged'],
      'analytics': ['MoneyAdded', 'MoneyWithdrawn', 'MoneySent'],
      'reporting': ['*'], // All events
      'audit': ['*'] // All events
    }

    const allowedEvents = domainEventFilters[domain] || []

    if (!allowedEvents.includes('*') && !allowedEvents.includes(eventDTO.eventType)) {
      return null // Filter out this event for this domain
    }

    return eventDTO
  }

  /**
   * Update interaction metrics
   * MONITORING: Track anti-corruption layer usage
   */
  _updateInteractionMetrics(operation, dataType, domain) {
    this.metrics.totalInteractions++
    this.metrics.lastActivity = new Date()
    this.metrics.dataTransformations++

    if (domain !== 'MULTIPLE') {
      this.metrics.activeConnections.add(domain)
    }
  }

  /**
   * Record security violation
   * SECURITY: Log and track security violations
   */
  _recordSecurityViolation(error, operation, requestContext, domain) {
    this.metrics.securityViolations++
    
    secureLogger.alert('BANKING_ANTICORRUPTION_SECURITY_VIOLATION', {
      operation,
      error: error.message,
      requesterId: requestContext?.userId,
      domain,
      layerId: this.layerId,
      timestamp: new Date().toISOString()
    })
  }

  /**
   * Get all active domains
   */
  _getAllActiveDomains() {
    return ['investment', 'strategy', 'analytics', 'reporting', 'audit']
  }

  /**
   * Initialize security monitoring
   * SECURITY: Set up security monitoring for the layer
   */
  _initializeSecurityMonitoring() {
    secureLogger.info('BANKING_ANTICORRUPTION_LAYER_INITIALIZED', {
      layerId: this.layerId,
      timestamp: new Date().toISOString()
    })
  }

  /**
   * Generate unique layer ID
   */
  _generateLayerId() {
    return `acl_banking_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  /**
   * Get layer metrics for monitoring
   * MONITORING: Return metrics for health checks and monitoring
   */
  getMetrics() {
    return {
      ...this.metrics,
      layerId: this.layerId,
      uptime: Date.now() - this.createdAt.getTime(),
      activeConnectionCount: this.metrics.activeConnections.size,
      securityViolationRate: this.metrics.totalInteractions > 0 
        ? this.metrics.securityViolations / this.metrics.totalInteractions 
        : 0
    }
  }

  /**
   * Health check for anti-corruption layer
   */
  healthCheck() {
    const metrics = this.getMetrics()
    
    const isHealthy = metrics.securityViolationRate < 0.01 && // Less than 1% violations
                     metrics.validationFailures < 100 // Less than 100 validation failures

    return {
      healthy: isHealthy,
      metrics: metrics,
      message: isHealthy ? 'Anti-corruption layer operating normally' : 'Security concerns detected'
    }
  }
}

export default BankingAnticorruptionLayer