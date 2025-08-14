/**
 * Base Command Handler - CQRS Pattern Implementation
 * SECURITY: Base security and audit functionality for all command handlers
 * PERFORMANCE: Common optimization patterns and metrics tracking
 */

import secureLogger from '../../utils/secureLogger.js'

export class CommandHandler {
  constructor(commandType) {
    this.commandType = commandType
    this.handlerId = this._generateHandlerId()
    this.createdAt = new Date()
    
    // Base metrics for all command handlers
    this.baseMetrics = {
      totalCommandsProcessed: 0,
      totalCommandsFailed: 0,
      averageProcessingTime: 0,
      lastProcessedAt: null,
      errors: []
    }
  }

  /**
   * Abstract handle method - must be implemented by subclasses
   */
  async handle(command) {
    throw new Error('handle method must be implemented by subclass')
  }

  /**
   * Validate command structure (common validation)
   * SECURITY: Basic command validation
   */
  _validateCommandStructure(command) {
    if (!command) {
      throw new Error('Command cannot be null or undefined')
    }

    if (!command.timestamp) {
      throw new Error('Command must have a timestamp')
    }

    // Check command age to prevent replay attacks
    const commandAge = Date.now() - new Date(command.timestamp).getTime()
    const maxAge = 300000 // 5 minutes

    if (commandAge > maxAge) {
      secureLogger.alert('STALE_COMMAND_DETECTED', {
        commandType: this.commandType,
        commandAge,
        maxAge
      })
      throw new Error('Command is too old and may be a replay attack')
    }

    if (commandAge < -60000) { // Command from future (more than 1 minute)
      secureLogger.alert('FUTURE_COMMAND_DETECTED', {
        commandType: this.commandType,
        commandAge
      })
      throw new Error('Command timestamp is in the future')
    }
  }

  /**
   * Log command processing
   * SECURITY: Comprehensive audit trail
   */
  _logCommandStart(command) {
    secureLogger.audit(`COMMAND_PROCESSING_START`, {
      handlerId: this.handlerId,
      commandType: this.commandType,
      commandId: command.commandId,
      correlationId: command.correlationId,
      timestamp: new Date().toISOString()
    })
  }

  _logCommandSuccess(command, result, processingTime) {
    secureLogger.audit(`COMMAND_PROCESSING_SUCCESS`, {
      handlerId: this.handlerId,
      commandType: this.commandType,
      commandId: command.commandId,
      correlationId: command.correlationId,
      processingTimeMs: processingTime,
      resultSummary: this._sanitizeResultForLog(result),
      timestamp: new Date().toISOString()
    })
  }

  _logCommandFailure(command, error, processingTime) {
    secureLogger.error(`COMMAND_PROCESSING_FAILURE`, {
      handlerId: this.handlerId,
      commandType: this.commandType,
      commandId: command.commandId,
      correlationId: command.correlationId,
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
   * PERFORMANCE: Track command processing performance
   */
  _updateBaseMetrics(processingTime, success) {
    if (success) {
      this.baseMetrics.totalCommandsProcessed++
    } else {
      this.baseMetrics.totalCommandsFailed++
    }

    // Update average processing time
    const totalCommands = this.baseMetrics.totalCommandsProcessed + this.baseMetrics.totalCommandsFailed
    this.baseMetrics.averageProcessingTime = 
      (this.baseMetrics.averageProcessingTime * (totalCommands - 1) + processingTime) / totalCommands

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
   * Get handler information
   */
  getInfo() {
    return {
      handlerId: this.handlerId,
      commandType: this.commandType,
      createdAt: this.createdAt,
      uptime: Date.now() - this.createdAt.getTime()
    }
  }

  /**
   * Get base metrics
   */
  getBaseMetrics() {
    const total = this.baseMetrics.totalCommandsProcessed + this.baseMetrics.totalCommandsFailed
    
    return {
      ...this.baseMetrics,
      successRate: total > 0 ? this.baseMetrics.totalCommandsProcessed / total : 0,
      failureRate: total > 0 ? this.baseMetrics.totalCommandsFailed / total : 0,
      recentErrors: this.baseMetrics.errors.slice(-5), // Last 5 errors
      isHealthy: this._calculateHealthStatus()
    }
  }

  /**
   * Calculate health status
   */
  _calculateHealthStatus() {
    const total = this.baseMetrics.totalCommandsProcessed + this.baseMetrics.totalCommandsFailed
    
    if (total === 0) return true // No commands processed yet

    const failureRate = this.baseMetrics.totalCommandsFailed / total
    const recentErrorCount = this.baseMetrics.errors.filter(
      error => Date.now() - new Date(error.timestamp).getTime() < 300000 // Last 5 minutes
    ).length

    // Unhealthy if:
    // - Failure rate > 20%
    // - More than 10 errors in last 5 minutes
    // - Average processing time > 10 seconds
    return failureRate <= 0.2 && 
           recentErrorCount <= 10 && 
           this.baseMetrics.averageProcessingTime <= 10000
  }

  /**
   * Sanitize result for logging
   * SECURITY: Remove sensitive data from logs
   */
  _sanitizeResultForLog(result) {
    if (!result || typeof result !== 'object') return result

    const sanitized = { ...result }
    
    // Remove sensitive fields
    const sensitiveFields = [
      'password', 'token', 'apiKey', 'secret', 'privateKey',
      'accountNumber', 'routingNumber', 'ssn', 'creditCard'
    ]

    for (const field of sensitiveFields) {
      if (sanitized[field]) {
        sanitized[field] = '[REDACTED]'
      }
    }

    return sanitized
  }

  /**
   * Generate unique handler ID
   */
  _generateHandlerId() {
    return `handler_${this.commandType}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  /**
   * Shutdown handler gracefully
   */
  async shutdown() {
    secureLogger.info(`COMMAND_HANDLER_SHUTDOWN`, {
      handlerId: this.handlerId,
      commandType: this.commandType,
      finalMetrics: this.getBaseMetrics(),
      timestamp: new Date().toISOString()
    })
  }

  /**
   * Common error handling patterns
   */
  _isRetryableError(error) {
    // Define which errors are retryable
    const retryablePatterns = [
      'TIMEOUT', 'CONNECTION_ERROR', 'RATE_LIMIT', 'SERVICE_UNAVAILABLE'
    ]

    return retryablePatterns.some(pattern => 
      error.code?.includes(pattern) || error.message?.includes(pattern)
    )
  }

  _shouldAlert(error) {
    // Define which errors should trigger alerts
    const alertPatterns = [
      'SECURITY', 'FRAUD', 'CORRUPTION', 'CRITICAL'
    ]

    return alertPatterns.some(pattern => 
      error.code?.includes(pattern) || error.message?.includes(pattern)
    )
  }
}

export default CommandHandler