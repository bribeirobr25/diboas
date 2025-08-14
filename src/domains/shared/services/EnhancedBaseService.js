/**
 * Enhanced Base Service - Perfect Service Abstraction Layer
 * ARCHITECTURE: Advanced service abstraction with complete DDD compliance
 * PERFORMANCE: Optimized service patterns with caching and metrics
 * SECURITY: Enterprise-grade security with comprehensive audit trails
 */

import secureLogger from '../../../utils/secureLogger.js'
import { DomainError } from '../exceptions/DomainError.js'
import { ValidationError } from '../exceptions/ValidationError.js'
import { SecurityError } from '../exceptions/SecurityError.js'

/**
 * Enhanced Base Service Class
 * ARCHITECTURE: Perfect abstraction layer for all domain services
 */
export class EnhancedBaseService {
  constructor(serviceName, dependencies = {}) {
    this.serviceName = serviceName
    this.serviceId = this._generateServiceId()
    this.createdAt = new Date()
    
    // Inject dependencies
    this.eventBus = dependencies.eventBus
    this.cacheManager = dependencies.cacheManager
    this.securityService = dependencies.securityService
    this.validationService = dependencies.validationService
    this.auditLogger = dependencies.auditLogger || secureLogger
    this.performanceMonitor = dependencies.performanceMonitor
    this.configurationService = dependencies.configurationService
    
    // Service state and metrics
    this.isInitialized = false
    this.isHealthy = true
    this.metrics = {
      totalOperations: 0,
      successfulOperations: 0,
      failedOperations: 0,
      averageExecutionTime: 0,
      lastOperationAt: null,
      operationTypes: new Map(),
      errors: []
    }
    
    // Service configuration
    this.config = {
      cacheTTL: 3600000, // 1 hour
      timeoutMs: 30000,  // 30 seconds
      maxRetries: 3,
      circuitBreakerThreshold: 10,
      rateLimitPerMinute: 1000
    }
    
    // Initialize service
    this._initialize()
  }

  /**
   * Initialize service with dependency validation
   * ARCHITECTURE: Comprehensive service initialization
   */
  async _initialize() {
    try {
      // Validate required dependencies
      await this._validateDependencies()
      
      // Load service configuration
      await this._loadConfiguration()
      
      // Initialize service-specific resources
      await this._initializeServiceResources()
      
      // Register event handlers if event bus is available
      await this._registerEventHandlers()
      
      // Set up health monitoring
      this._setupHealthMonitoring()
      
      this.isInitialized = true
      
      this.auditLogger.audit('SERVICE_INITIALIZED', {
        serviceName: this.serviceName,
        serviceId: this.serviceId,
        timestamp: new Date().toISOString()
      })
      
    } catch (error) {
      this.isHealthy = false
      this.auditLogger.error('SERVICE_INITIALIZATION_FAILED', {
        serviceName: this.serviceName,
        error: error.message
      })
      throw new DomainError('Service initialization failed', 'SERVICE_INIT_ERROR', { serviceName: this.serviceName })
    }
  }

  /**
   * Execute operation with comprehensive service patterns
   * ARCHITECTURE: Perfect service execution with all enterprise patterns
   */
  async executeOperation(operationName, operationFunc, context = {}) {
    if (!this.isInitialized) {
      throw new DomainError('Service not initialized', 'SERVICE_NOT_INITIALIZED')
    }

    const operationId = this._generateOperationId()
    const startTime = Date.now()
    
    try {
      // Security: Validate operation authorization
      await this._validateOperationAuthorization(operationName, context)
      
      // Rate limiting check
      await this._checkRateLimit(operationName, context)
      
      // Circuit breaker check
      this._checkCircuitBreaker(operationName)
      
      // Log operation start
      this.auditLogger.audit('OPERATION_STARTED', {
        serviceName: this.serviceName,
        operationName,
        operationId,
        userId: context.userId,
        timestamp: new Date().toISOString()
      })
      
      // Check cache if applicable
      let result = null
      const cacheKey = this._generateCacheKey(operationName, context)
      
      if (this._shouldUseCache(operationName, context)) {
        result = await this._getFromCache(cacheKey)
        if (result) {
          this._updateOperationMetrics(operationName, startTime, true, true)
          this.auditLogger.audit('OPERATION_CACHE_HIT', {
            serviceName: this.serviceName,
            operationName,
            operationId,
            cacheKey
          })
          return result
        }
      }
      
      // Execute operation with timeout protection
      result = await this._executeWithTimeout(operationFunc, this.config.timeoutMs)
      
      // Validate result
      await this._validateOperationResult(operationName, result, context)
      
      // Cache result if applicable
      if (this._shouldCacheResult(operationName, result, context)) {
        await this._setCacheWithTTL(cacheKey, result, this.config.cacheTTL)
      }
      
      // Emit success event
      await this._emitOperationEvent('OperationCompleted', {
        serviceName: this.serviceName,
        operationName,
        operationId,
        result: this._sanitizeResultForEvent(result),
        executionTimeMs: Date.now() - startTime
      })
      
      // Update metrics
      this._updateOperationMetrics(operationName, startTime, true, false)
      
      // Log success
      this.auditLogger.audit('OPERATION_COMPLETED', {
        serviceName: this.serviceName,
        operationName,
        operationId,
        userId: context.userId,
        executionTimeMs: Date.now() - startTime,
        timestamp: new Date().toISOString()
      })
      
      return result
      
    } catch (error) {
      // Update failure metrics
      this._updateOperationMetrics(operationName, startTime, false, false)
      
      // Record error
      this._recordError(error, operationName, operationId, context)
      
      // Emit failure event
      await this._emitOperationEvent('OperationFailed', {
        serviceName: this.serviceName,
        operationName,
        operationId,
        error: {
          message: error.message,
          code: error.code,
          type: error.constructor.name
        },
        executionTimeMs: Date.now() - startTime
      })
      
      // Log failure
      this.auditLogger.error('OPERATION_FAILED', {
        serviceName: this.serviceName,
        operationName,
        operationId,
        userId: context.userId,
        error: error.message,
        executionTimeMs: Date.now() - startTime,
        timestamp: new Date().toISOString()
      })
      
      // Re-throw with enhanced context
      if (error instanceof DomainError) {
        throw error
      } else {
        throw new DomainError(
          `Operation ${operationName} failed: ${error.message}`,
          'OPERATION_EXECUTION_ERROR',
          { operationName, operationId, originalError: error.message }
        )
      }
    }
  }

  /**
   * Execute operation with retry logic
   * PERFORMANCE: Resilient operation execution
   */
  async executeWithRetry(operationName, operationFunc, context = {}, maxRetries = null) {
    const retries = maxRetries || this.config.maxRetries
    let lastError = null
    
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        return await this.executeOperation(operationName, operationFunc, {
          ...context,
          attempt
        })
      } catch (error) {
        lastError = error
        
        // Don't retry certain error types
        if (error instanceof ValidationError || error instanceof SecurityError) {
          throw error
        }
        
        // Don't retry on last attempt
        if (attempt === retries) {
          throw error
        }
        
        // Wait before retry with exponential backoff
        const delay = Math.min(1000 * Math.pow(2, attempt - 1), 30000)
        await new Promise(resolve => setTimeout(resolve, delay))
        
        this.auditLogger.warning('OPERATION_RETRY_ATTEMPT', {
          serviceName: this.serviceName,
          operationName,
          attempt,
          maxRetries: retries,
          error: error.message
        })
      }
    }
    
    throw lastError
  }

  /**
   * Validate operation authorization
   * SECURITY: Operation-level security validation
   */
  async _validateOperationAuthorization(operationName, context) {
    if (!this.securityService) {
      return // No security service configured
    }
    
    try {
      const authResult = await this.securityService.validateOperationAccess(
        context.userId,
        this.serviceName,
        operationName,
        context
      )
      
      if (!authResult.authorized) {
        throw new SecurityError(
          `Unauthorized access to operation ${operationName}`,
          'OPERATION_UNAUTHORIZED',
          { operationName, userId: context.userId, reason: authResult.reason }
        )
      }
      
    } catch (error) {
      if (error instanceof SecurityError) {
        throw error
      }
      throw new SecurityError(
        'Authorization validation failed',
        'AUTHORIZATION_ERROR',
        { operationName, originalError: error.message }
      )
    }
  }

  /**
   * Check rate limiting
   * PERFORMANCE: Protect against abuse and ensure fair usage
   */
  async _checkRateLimit(operationName, context) {
    // Implementation would check rate limits based on user, IP, or service
    // For now, return true (no rate limiting)
    return true
  }

  /**
   * Check circuit breaker
   * PERFORMANCE: Prevent cascading failures
   */
  _checkCircuitBreaker(operationName) {
    const operationStats = this.metrics.operationTypes.get(operationName)
    if (!operationStats) {
      return // No stats yet
    }
    
    const failureRate = operationStats.failures / operationStats.total
    const recentFailures = operationStats.recentFailures || 0
    
    if (recentFailures >= this.config.circuitBreakerThreshold) {
      throw new DomainError(
        `Circuit breaker open for operation ${operationName}`,
        'CIRCUIT_BREAKER_OPEN',
        { operationName, recentFailures }
      )
    }
  }

  /**
   * Execute with timeout protection
   * PERFORMANCE: Prevent hanging operations
   */
  async _executeWithTimeout(operationFunc, timeoutMs) {
    return Promise.race([
      operationFunc(),
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Operation timeout')), timeoutMs)
      )
    ])
  }

  /**
   * Validate operation result
   * SECURITY: Ensure operation results meet expectations
   */
  async _validateOperationResult(operationName, result, context) {
    if (!this.validationService) {
      return
    }
    
    try {
      const validationResult = await this.validationService.validateOperationResult(
        operationName,
        result,
        context
      )
      
      if (!validationResult.valid) {
        throw new ValidationError(
          `Invalid operation result for ${operationName}`,
          'INVALID_OPERATION_RESULT',
          { operationName, errors: validationResult.errors }
        )
      }
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error
      }
      // Log validation error but don't fail the operation
      this.auditLogger.warning('RESULT_VALIDATION_ERROR', {
        serviceName: this.serviceName,
        operationName,
        error: error.message
      })
    }
  }

  /**
   * Cache management methods
   * PERFORMANCE: Intelligent caching strategies
   */
  async _getFromCache(cacheKey) {
    if (!this.cacheManager) {
      return null
    }
    
    try {
      return await this.cacheManager.get(cacheKey)
    } catch (error) {
      this.auditLogger.warning('CACHE_READ_ERROR', {
        serviceName: this.serviceName,
        cacheKey,
        error: error.message
      })
      return null
    }
  }

  async _setCacheWithTTL(cacheKey, value, ttl) {
    if (!this.cacheManager) {
      return
    }
    
    try {
      await this.cacheManager.setWithTTL(cacheKey, value, ttl)
    } catch (error) {
      this.auditLogger.warning('CACHE_WRITE_ERROR', {
        serviceName: this.serviceName,
        cacheKey,
        error: error.message
      })
    }
  }

  _shouldUseCache(operationName, context) {
    // Override in subclasses for operation-specific caching logic
    return context.useCache !== false && this.cacheManager
  }

  _shouldCacheResult(operationName, result, context) {
    // Override in subclasses for result-specific caching logic
    return result && !context.skipCache && this.cacheManager
  }

  _generateCacheKey(operationName, context) {
    const keyParts = [
      this.serviceName,
      operationName,
      context.userId || 'anonymous'
    ]
    
    // Add context-specific parameters
    if (context.cacheKeyParams) {
      keyParts.push(...Object.values(context.cacheKeyParams))
    }
    
    return keyParts.join(':')
  }

  /**
   * Event handling methods
   * ARCHITECTURE: Event-driven service integration
   */
  async _emitOperationEvent(eventType, eventData) {
    if (!this.eventBus) {
      return
    }
    
    try {
      await this.eventBus.emit({
        eventType,
        eventId: this._generateEventId(),
        timestamp: new Date().toISOString(),
        aggregateType: 'Service',
        aggregateId: this.serviceId,
        eventData
      })
    } catch (error) {
      this.auditLogger.warning('EVENT_EMISSION_ERROR', {
        serviceName: this.serviceName,
        eventType,
        error: error.message
      })
    }
  }

  async _registerEventHandlers() {
    // Override in subclasses to register specific event handlers
    if (this.eventBus && typeof this.onServiceEvent === 'function') {
      this.eventBus.subscribe('service.*', this.onServiceEvent.bind(this))
    }
  }

  /**
   * Metrics and monitoring methods
   * MONITORING: Comprehensive service observability
   */
  _updateOperationMetrics(operationName, startTime, success, fromCache) {
    const executionTime = Date.now() - startTime
    
    // Update overall metrics
    this.metrics.totalOperations++
    if (success) {
      this.metrics.successfulOperations++
    } else {
      this.metrics.failedOperations++
    }
    
    this.metrics.averageExecutionTime = 
      (this.metrics.averageExecutionTime + executionTime) / 2
    this.metrics.lastOperationAt = new Date()
    
    // Update operation-specific metrics
    const operationStats = this.metrics.operationTypes.get(operationName) || {
      total: 0,
      successes: 0,
      failures: 0,
      averageTime: 0,
      cacheHits: 0,
      recentFailures: 0
    }
    
    operationStats.total++
    if (success) {
      operationStats.successes++
      operationStats.recentFailures = Math.max(0, operationStats.recentFailures - 1)
    } else {
      operationStats.failures++
      operationStats.recentFailures++
    }
    
    operationStats.averageTime = (operationStats.averageTime + executionTime) / 2
    if (fromCache) {
      operationStats.cacheHits++
    }
    
    this.metrics.operationTypes.set(operationName, operationStats)
  }

  _recordError(error, operationName, operationId, context) {
    const errorRecord = {
      timestamp: new Date().toISOString(),
      operationName,
      operationId,
      error: {
        message: error.message,
        code: error.code,
        type: error.constructor.name,
        stack: error.stack
      },
      context: this._sanitizeContextForError(context)
    }
    
    this.metrics.errors.push(errorRecord)
    
    // Keep only last 100 errors to prevent memory growth
    if (this.metrics.errors.length > 100) {
      this.metrics.errors = this.metrics.errors.slice(-100)
    }
    
    // Update circuit breaker if needed
    const operationStats = this.metrics.operationTypes.get(operationName)
    if (operationStats) {
      operationStats.recentFailures = (operationStats.recentFailures || 0) + 1
    }
  }

  /**
   * Configuration management
   * ARCHITECTURE: Dynamic service configuration
   */
  async _loadConfiguration() {
    if (!this.configurationService) {
      return
    }
    
    try {
      const serviceConfig = await this.configurationService.getServiceConfiguration(this.serviceName)
      this.config = { ...this.config, ...serviceConfig }
    } catch (error) {
      this.auditLogger.warning('CONFIGURATION_LOAD_ERROR', {
        serviceName: this.serviceName,
        error: error.message
      })
    }
  }

  /**
   * Health monitoring
   * MONITORING: Continuous health assessment
   */
  _setupHealthMonitoring() {
    // Set up periodic health checks
    this.healthCheckInterval = setInterval(() => {
      this._performHealthCheck()
    }, 60000) // Every minute
  }

  _performHealthCheck() {
    try {
      const successRate = this.metrics.totalOperations > 0 
        ? this.metrics.successfulOperations / this.metrics.totalOperations 
        : 1
      
      const recentErrors = this.metrics.errors.filter(
        error => Date.now() - new Date(error.timestamp).getTime() < 300000 // Last 5 minutes
      ).length
      
      this.isHealthy = successRate >= 0.95 && recentErrors < 10
      
      if (!this.isHealthy) {
        this.auditLogger.alert('SERVICE_UNHEALTHY', {
          serviceName: this.serviceName,
          successRate,
          recentErrors,
          metrics: this.getServiceMetrics()
        })
      }
    } catch (error) {
      this.auditLogger.error('HEALTH_CHECK_ERROR', {
        serviceName: this.serviceName,
        error: error.message
      })
    }
  }

  /**
   * Service lifecycle management
   * ARCHITECTURE: Proper service lifecycle handling
   */
  async _validateDependencies() {
    // Override in subclasses to validate specific dependencies
    return true
  }

  async _initializeServiceResources() {
    // Override in subclasses to initialize service-specific resources
    return true
  }

  async shutdown() {
    try {
      // Clear health monitoring
      if (this.healthCheckInterval) {
        clearInterval(this.healthCheckInterval)
      }
      
      // Cleanup service-specific resources
      await this._cleanupServiceResources()
      
      this.auditLogger.audit('SERVICE_SHUTDOWN', {
        serviceName: this.serviceName,
        serviceId: this.serviceId,
        finalMetrics: this.getServiceMetrics(),
        timestamp: new Date().toISOString()
      })
      
    } catch (error) {
      this.auditLogger.error('SERVICE_SHUTDOWN_ERROR', {
        serviceName: this.serviceName,
        error: error.message
      })
    }
  }

  async _cleanupServiceResources() {
    // Override in subclasses to cleanup service-specific resources
    return true
  }

  /**
   * Utility methods
   * ARCHITECTURE: Service utility functions
   */
  _generateServiceId() {
    return `service_${this.serviceName}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  _generateOperationId() {
    return `op_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  _generateEventId() {
    return `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  _sanitizeResultForEvent(result) {
    // Remove sensitive data from results when emitting events
    if (!result || typeof result !== 'object') {
      return result
    }
    
    const sanitized = { ...result }
    const sensitiveFields = ['password', 'token', 'apiKey', 'secret', 'privateKey']
    
    for (const field of sensitiveFields) {
      if (sanitized[field]) {
        sanitized[field] = '[REDACTED]'
      }
    }
    
    return sanitized
  }

  _sanitizeContextForError(context) {
    // Remove sensitive data from context when logging errors
    const sanitized = { ...context }
    const sensitiveFields = ['password', 'token', 'apiKey', 'secret']
    
    for (const field of sensitiveFields) {
      if (sanitized[field]) {
        sanitized[field] = '[REDACTED]'
      }
    }
    
    return sanitized
  }

  /**
   * Public API methods
   * ARCHITECTURE: Service interface for external consumption
   */
  getServiceMetrics() {
    const operationMetrics = {}
    for (const [operationName, stats] of this.metrics.operationTypes.entries()) {
      operationMetrics[operationName] = {
        ...stats,
        successRate: stats.total > 0 ? stats.successes / stats.total : 0,
        failureRate: stats.total > 0 ? stats.failures / stats.total : 0,
        cacheHitRate: stats.total > 0 ? stats.cacheHits / stats.total : 0
      }
    }
    
    return {
      serviceName: this.serviceName,
      serviceId: this.serviceId,
      isHealthy: this.isHealthy,
      uptime: Date.now() - this.createdAt.getTime(),
      overall: {
        totalOperations: this.metrics.totalOperations,
        successfulOperations: this.metrics.successfulOperations,
        failedOperations: this.metrics.failedOperations,
        successRate: this.metrics.totalOperations > 0 
          ? this.metrics.successfulOperations / this.metrics.totalOperations 
          : 0,
        averageExecutionTime: this.metrics.averageExecutionTime,
        lastOperationAt: this.metrics.lastOperationAt
      },
      operations: operationMetrics,
      recentErrors: this.metrics.errors.slice(-5) // Last 5 errors
    }
  }

  async healthCheck() {
    const metrics = this.getServiceMetrics()
    
    return {
      healthy: this.isHealthy,
      serviceName: this.serviceName,
      serviceId: this.serviceId,
      checks: {
        initialized: this.isInitialized,
        dependencies: await this._checkDependenciesHealth(),
        operationalMetrics: {
          successRate: metrics.overall.successRate,
          recentErrors: metrics.recentErrors.length,
          averageResponseTime: metrics.overall.averageExecutionTime
        }
      },
      timestamp: new Date().toISOString()
    }
  }

  async _checkDependenciesHealth() {
    const dependencyHealth = {}
    
    if (this.eventBus && typeof this.eventBus.healthCheck === 'function') {
      dependencyHealth.eventBus = await this.eventBus.healthCheck()
    }
    
    if (this.cacheManager && typeof this.cacheManager.healthCheck === 'function') {
      dependencyHealth.cacheManager = await this.cacheManager.healthCheck()
    }
    
    return dependencyHealth
  }

  getServiceInfo() {
    return {
      serviceName: this.serviceName,
      serviceId: this.serviceId,
      createdAt: this.createdAt,
      isInitialized: this.isInitialized,
      isHealthy: this.isHealthy,
      config: this.config
    }
  }
}

export default EnhancedBaseService