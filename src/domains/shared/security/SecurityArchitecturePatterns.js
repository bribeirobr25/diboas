/**
 * Security Architecture Patterns - Security-First Architecture Implementation
 * SECURITY: Comprehensive enterprise security patterns and controls
 * ARCHITECTURE: Security-by-design patterns for domain-driven systems
 * PERFORMANCE: Optimized security with minimal performance impact
 */

import secureLogger from '../../../utils/secureLogger.js'
import { SecurityError } from '../exceptions/SecurityError.js'
import { DomainError } from '../exceptions/DomainError.js'

/**
 * Security Context - Carries security information through operations
 * SECURITY: Immutable security context for request tracing and authorization
 */
export class SecurityContext {
  constructor({ userId, sessionId, roles, permissions, ipAddress, userAgent, correlationId, timestamp = new Date() }) {
    this.userId = userId
    this.sessionId = sessionId
    this.roles = new Set(roles || [])
    this.permissions = new Set(permissions || [])
    this.ipAddress = ipAddress
    this.userAgent = userAgent
    this.correlationId = correlationId || this._generateCorrelationId()
    this.timestamp = timestamp
    this.securityLevel = this._calculateSecurityLevel()
    
    // Make immutable
    Object.freeze(this)
  }

  hasRole(role) {
    return this.roles.has(role)
  }

  hasPermission(permission) {
    return this.permissions.has(permission)
  }

  hasAnyRole(roles) {
    return roles.some(role => this.roles.has(role))
  }

  hasAllPermissions(permissions) {
    return permissions.every(permission => this.permissions.has(permission))
  }

  isAdmin() {
    return this.hasRole('admin') || this.hasRole('super_admin')
  }

  getSecurityLevel() {
    return this.securityLevel
  }

  _calculateSecurityLevel() {
    if (this.hasRole('super_admin')) return 'SUPER_ADMIN'
    if (this.hasRole('admin')) return 'ADMIN'
    if (this.hasRole('manager')) return 'MANAGER'
    if (this.hasRole('user')) return 'USER'
    return 'ANONYMOUS'
  }

  _generateCorrelationId() {
    return `corr_${Date.now()}_${Math.random().toString(36).substr(2, 12)}`
  }

  toJSON() {
    return {
      userId: this.userId,
      sessionId: this.sessionId,
      roles: Array.from(this.roles),
      permissions: Array.from(this.permissions),
      ipAddress: this.ipAddress,
      correlationId: this.correlationId,
      securityLevel: this.securityLevel,
      timestamp: this.timestamp.toISOString()
    }
  }
}

/**
 * Security Validator - Validates security constraints and policies
 * SECURITY: Centralized security validation with comprehensive checks
 */
export class SecurityValidator {
  constructor(options = {}) {
    this.validatorId = this._generateValidatorId()
    this.options = {
      enableSessionValidation: options.enableSessionValidation !== false,
      sessionTimeoutMs: options.sessionTimeoutMs || 3600000, // 1 hour
      maxFailedAttempts: options.maxFailedAttempts || 5,
      lockoutDurationMs: options.lockoutDurationMs || 900000, // 15 minutes
      enableIpValidation: options.enableIpValidation !== false,
      enableUserAgentValidation: options.enableUserAgentValidation !== false,
      ...options
    }
    
    this.failedAttempts = new Map()
    this.lockedAccounts = new Map()
  }

  /**
   * Validate security context
   * SECURITY: Comprehensive security context validation
   */
  async validateSecurityContext(context) {
    if (!(context instanceof SecurityContext)) {
      throw new SecurityError('Invalid security context', 'INVALID_SECURITY_CONTEXT')
    }

    // Session validation
    if (this.options.enableSessionValidation) {
      await this._validateSession(context)
    }

    // Account lockout check
    await this._checkAccountLockout(context.userId)

    // IP address validation
    if (this.options.enableIpValidation && context.ipAddress) {
      await this._validateIpAddress(context.ipAddress, context)
    }

    // User agent validation
    if (this.options.enableUserAgentValidation && context.userAgent) {
      await this._validateUserAgent(context.userAgent, context)
    }

    return true
  }

  /**
   * Validate operation authorization
   * SECURITY: Operation-level authorization validation
   */
  async validateOperationAuthorization(context, operation, resource = null) {
    if (!context) {
      throw new SecurityError('Security context required', 'SECURITY_CONTEXT_REQUIRED')
    }

    // Check if user has required permissions
    const requiredPermission = this._getRequiredPermission(operation, resource)
    if (requiredPermission && !context.hasPermission(requiredPermission)) {
      secureLogger.alert('UNAUTHORIZED_OPERATION_ATTEMPT', {
        userId: context.userId,
        operation,
        resource,
        requiredPermission,
        userPermissions: Array.from(context.permissions),
        correlationId: context.correlationId
      })
      
      throw new SecurityError(
        'Insufficient permissions',
        'INSUFFICIENT_PERMISSIONS',
        { operation, requiredPermission }
      )
    }

    // Check role-based access
    const requiredRole = this._getRequiredRole(operation, resource)
    if (requiredRole && !context.hasRole(requiredRole)) {
      secureLogger.alert('UNAUTHORIZED_ROLE_ACCESS_ATTEMPT', {
        userId: context.userId,
        operation,
        resource,
        requiredRole,
        userRoles: Array.from(context.roles),
        correlationId: context.correlationId
      })
      
      throw new SecurityError(
        'Insufficient role privileges',
        'INSUFFICIENT_ROLE_PRIVILEGES',
        { operation, requiredRole }
      )
    }

    return true
  }

  /**
   * Validate data access authorization
   * SECURITY: Data-level authorization validation
   */
  async validateDataAccess(context, dataType, dataId, action = 'READ') {
    if (!context) {
      throw new SecurityError('Security context required', 'SECURITY_CONTEXT_REQUIRED')
    }

    // Check data ownership
    const hasOwnership = await this._checkDataOwnership(context.userId, dataType, dataId)
    if (!hasOwnership && !context.isAdmin()) {
      secureLogger.alert('UNAUTHORIZED_DATA_ACCESS_ATTEMPT', {
        userId: context.userId,
        dataType,
        dataId,
        action,
        correlationId: context.correlationId
      })
      
      throw new SecurityError(
        'Access denied to data',
        'DATA_ACCESS_DENIED',
        { dataType, dataId, action }
      )
    }

    return true
  }

  /**
   * Record failed authentication attempt
   * SECURITY: Track failed attempts for account lockout
   */
  async recordFailedAttempt(userId, context = {}) {
    const attempts = this.failedAttempts.get(userId) || []
    const now = new Date()
    
    // Add new attempt
    attempts.push({
      timestamp: now,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      correlationId: context.correlationId
    })
    
    // Keep only recent attempts (last hour)
    const recentAttempts = attempts.filter(
      attempt => now - attempt.timestamp < 3600000 // 1 hour
    )
    
    this.failedAttempts.set(userId, recentAttempts)
    
    // Check for lockout threshold
    if (recentAttempts.length >= this.options.maxFailedAttempts) {
      await this._lockAccount(userId, now)
    }
    
    secureLogger.alert('FAILED_AUTHENTICATION_ATTEMPT', {
      userId,
      attemptCount: recentAttempts.length,
      maxAttempts: this.options.maxFailedAttempts,
      ipAddress: context.ipAddress,
      correlationId: context.correlationId
    })
  }

  /**
   * Clear failed attempts on successful authentication
   * SECURITY: Reset failed attempt counter
   */
  async clearFailedAttempts(userId) {
    this.failedAttempts.delete(userId)
    this.lockedAccounts.delete(userId)
  }

  /**
   * Session validation
   * SECURITY: Validate session state and timeout
   */
  async _validateSession(context) {
    if (!context.sessionId) {
      throw new SecurityError('Session ID required', 'SESSION_ID_REQUIRED')
    }

    // Check session timeout
    const sessionAge = Date.now() - context.timestamp.getTime()
    if (sessionAge > this.options.sessionTimeoutMs) {
      throw new SecurityError('Session expired', 'SESSION_EXPIRED')
    }

    // Additional session validation logic would go here
    // (e.g., check session store, validate session token)
  }

  /**
   * Check account lockout status
   * SECURITY: Prevent access to locked accounts
   */
  async _checkAccountLockout(userId) {
    const lockInfo = this.lockedAccounts.get(userId)
    if (!lockInfo) {
      return // Not locked
    }

    const now = new Date()
    if (now - lockInfo.lockedAt < this.options.lockoutDurationMs) {
      const remainingLockTime = this.options.lockoutDurationMs - (now - lockInfo.lockedAt)
      
      throw new SecurityError(
        'Account temporarily locked due to too many failed attempts',
        'ACCOUNT_LOCKED',
        { 
          remainingLockTimeMs: remainingLockTime,
          lockedAt: lockInfo.lockedAt
        }
      )
    } else {
      // Lock expired, remove it
      this.lockedAccounts.delete(userId)
      this.failedAttempts.delete(userId)
    }
  }

  /**
   * Lock account due to failed attempts
   * SECURITY: Account lockout mechanism
   */
  async _lockAccount(userId, timestamp) {
    this.lockedAccounts.set(userId, {
      lockedAt: timestamp,
      reason: 'MAX_FAILED_ATTEMPTS',
      failedAttempts: this.failedAttempts.get(userId)?.length || 0
    })

    secureLogger.alert('ACCOUNT_LOCKED', {
      userId,
      lockedAt: timestamp.toISOString(),
      failedAttempts: this.failedAttempts.get(userId)?.length || 0,
      lockoutDurationMs: this.options.lockoutDurationMs
    })
  }

  /**
   * IP address validation
   * SECURITY: Validate IP address patterns and blacklists
   */
  async _validateIpAddress(ipAddress, context) {
    // Basic IP validation
    if (!this._isValidIpAddress(ipAddress)) {
      throw new SecurityError('Invalid IP address format', 'INVALID_IP_ADDRESS')
    }

    // Check against known malicious IPs (would be actual blacklist in production)
    if (this._isBlacklistedIp(ipAddress)) {
      secureLogger.alert('BLACKLISTED_IP_ACCESS_ATTEMPT', {
        ipAddress,
        userId: context.userId,
        correlationId: context.correlationId
      })
      
      throw new SecurityError('Access denied from this IP address', 'IP_BLACKLISTED')
    }
  }

  /**
   * User agent validation
   * SECURITY: Validate user agent patterns
   */
  async _validateUserAgent(userAgent, context) {
    // Check for suspicious user agents
    if (this._isSuspiciousUserAgent(userAgent)) {
      secureLogger.warning('SUSPICIOUS_USER_AGENT_DETECTED', {
        userAgent,
        userId: context.userId,
        correlationId: context.correlationId
      })
    }
  }

  /**
   * Check data ownership
   * SECURITY: Verify user owns the data they're trying to access
   */
  async _checkDataOwnership(userId, dataType, dataId) {
    // Implementation would check actual data ownership
    // For now, return true (assume user owns their data)
    return true
  }

  /**
   * Get required permission for operation
   * SECURITY: Operation to permission mapping
   */
  _getRequiredPermission(operation, resource) {
    const permissionMap = {
      'CREATE_TRANSACTION': 'transaction:create',
      'VIEW_TRANSACTION': 'transaction:read',
      'CANCEL_TRANSACTION': 'transaction:cancel',
      'VIEW_BALANCE': 'balance:read',
      'TRANSFER_MONEY': 'money:transfer',
      'VIEW_USER_DATA': 'user:read',
      'MODIFY_USER_DATA': 'user:write',
      'ADMIN_ACCESS': 'admin:access',
      'SYSTEM_CONFIG': 'system:config'
    }
    
    return permissionMap[operation]
  }

  /**
   * Get required role for operation
   * SECURITY: Operation to role mapping
   */
  _getRequiredRole(operation, resource) {
    const roleMap = {
      'ADMIN_ACCESS': 'admin',
      'SYSTEM_CONFIG': 'super_admin',
      'VIEW_ALL_TRANSACTIONS': 'manager'
    }
    
    return roleMap[operation]
  }

  /**
   * Utility methods for validation
   */
  _isValidIpAddress(ip) {
    const ipv4Regex = /^(\d{1,3}\.){3}\d{1,3}$/
    const ipv6Regex = /^[0-9a-fA-F:]+$/
    return ipv4Regex.test(ip) || ipv6Regex.test(ip)
  }

  _isBlacklistedIp(ip) {
    // Placeholder - would check against actual blacklist
    const blacklistedIps = ['192.168.1.100', '10.0.0.50']
    return blacklistedIps.includes(ip)
  }

  _isSuspiciousUserAgent(userAgent) {
    const suspiciousPatterns = [
      /bot/i,
      /crawler/i,
      /spider/i,
      /scanner/i
    ]
    
    return suspiciousPatterns.some(pattern => pattern.test(userAgent))
  }

  _generateValidatorId() {
    return `validator_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }
}

/**
 * Security Audit Logger - Specialized logging for security events
 * SECURITY: Comprehensive security event logging and analysis
 */
export class SecurityAuditLogger {
  constructor(options = {}) {
    this.loggerId = this._generateLoggerId()
    this.options = {
      enableRealTimeAlerts: options.enableRealTimeAlerts !== false,
      alertThresholds: {
        failedLogins: options.alertThresholds?.failedLogins || 10,
        suspiciousActivity: options.alertThresholds?.suspiciousActivity || 5,
        dataAccess: options.alertThresholds?.dataAccess || 100
      },
      retentionDays: options.retentionDays || 365,
      ...options
    }
    
    this.eventCounters = new Map()
    this.alertHistory = []
  }

  /**
   * Log security event with enhanced context
   * SECURITY: Comprehensive security event logging
   */
  async logSecurityEvent(eventType, eventData, context = null) {
    const securityEvent = {
      eventId: this._generateEventId(),
      eventType,
      timestamp: new Date().toISOString(),
      severity: this._calculateSeverity(eventType),
      data: this._sanitizeEventData(eventData),
      context: context ? context.toJSON() : null,
      source: 'SecurityArchitecturePatterns',
      loggerId: this.loggerId
    }

    // Log to secure logger
    switch (securityEvent.severity) {
      case 'CRITICAL':
        secureLogger.alert(`SECURITY_EVENT_${eventType}`, securityEvent)
        break
      case 'HIGH':
        secureLogger.error(`SECURITY_EVENT_${eventType}`, securityEvent)
        break
      case 'MEDIUM':
        secureLogger.warning(`SECURITY_EVENT_${eventType}`, securityEvent)
        break
      default:
        secureLogger.audit(`SECURITY_EVENT_${eventType}`, securityEvent)
        break
    }

    // Update counters
    this._updateEventCounters(eventType)

    // Check for alert conditions
    if (this.options.enableRealTimeAlerts) {
      await this._checkAlertConditions(eventType, securityEvent)
    }

    return securityEvent.eventId
  }

  /**
   * Log authentication event
   * SECURITY: Specialized authentication event logging
   */
  async logAuthenticationEvent(eventType, userId, success, context = null, details = {}) {
    const authEvent = {
      eventType: `AUTH_${eventType}`,
      userId,
      success,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
      correlationId: context?.correlationId,
      ...details
    }

    return await this.logSecurityEvent(`AUTHENTICATION_${eventType}`, authEvent, context)
  }

  /**
   * Log authorization event
   * SECURITY: Specialized authorization event logging
   */
  async logAuthorizationEvent(eventType, userId, resource, action, granted, context = null, details = {}) {
    const authzEvent = {
      eventType: `AUTHZ_${eventType}`,
      userId,
      resource,
      action,
      granted,
      ...details
    }

    return await this.logSecurityEvent(`AUTHORIZATION_${eventType}`, authzEvent, context)
  }

  /**
   * Log data access event
   * SECURITY: Data access audit trail
   */
  async logDataAccessEvent(operation, userId, dataType, dataId, context = null, details = {}) {
    const dataAccessEvent = {
      operation,
      userId,
      dataType,
      dataId,
      ...details
    }

    return await this.logSecurityEvent('DATA_ACCESS', dataAccessEvent, context)
  }

  /**
   * Calculate event severity
   * SECURITY: Risk-based event severity classification
   */
  _calculateSeverity(eventType) {
    const severityMap = {
      'AUTHENTICATION_FAILED': 'MEDIUM',
      'ACCOUNT_LOCKED': 'HIGH',
      'UNAUTHORIZED_ACCESS': 'HIGH',
      'DATA_BREACH_ATTEMPT': 'CRITICAL',
      'PRIVILEGE_ESCALATION': 'CRITICAL',
      'SUSPICIOUS_ACTIVITY': 'MEDIUM',
      'IP_BLACKLISTED': 'HIGH',
      'SESSION_HIJACK_ATTEMPT': 'CRITICAL',
      'DATA_ACCESS': 'LOW',
      'SUCCESSFUL_LOGIN': 'LOW'
    }

    return severityMap[eventType] || 'LOW'
  }

  /**
   * Sanitize event data for logging
   * SECURITY: Remove sensitive data from logs
   */
  _sanitizeEventData(data) {
    if (!data || typeof data !== 'object') {
      return data
    }

    const sanitized = { ...data }
    const sensitiveFields = [
      'password', 'token', 'apiKey', 'secret', 'privateKey',
      'ssn', 'creditCard', 'accountNumber', 'routingNumber'
    ]

    for (const field of sensitiveFields) {
      if (sanitized[field]) {
        sanitized[field] = '[REDACTED]'
      }
    }

    return sanitized
  }

  /**
   * Update event counters for alerting
   * MONITORING: Track security event frequencies
   */
  _updateEventCounters(eventType) {
    const now = new Date()
    const hourKey = `${eventType}_${now.getHours()}`
    const dayKey = `${eventType}_${now.getDate()}`

    // Update hourly counter
    const hourlyCount = this.eventCounters.get(hourKey) || { count: 0, firstSeen: now }
    hourlyCount.count++
    hourlyCount.lastSeen = now
    this.eventCounters.set(hourKey, hourlyCount)

    // Update daily counter
    const dailyCount = this.eventCounters.get(dayKey) || { count: 0, firstSeen: now }
    dailyCount.count++
    dailyCount.lastSeen = now
    this.eventCounters.set(dayKey, dailyCount)

    // Cleanup old counters (keep only last 24 hours)
    this._cleanupOldCounters()
  }

  /**
   * Check alert conditions
   * SECURITY: Real-time security alerting
   */
  async _checkAlertConditions(eventType, securityEvent) {
    const now = new Date()
    const hourKey = `${eventType}_${now.getHours()}`
    const hourlyCount = this.eventCounters.get(hourKey)

    if (hourlyCount && hourlyCount.count >= this.options.alertThresholds.failedLogins) {
      await this._triggerAlert('HIGH_FREQUENCY_EVENTS', {
        eventType,
        count: hourlyCount.count,
        threshold: this.options.alertThresholds.failedLogins,
        timeWindow: 'HOURLY',
        securityEvent
      })
    }
  }

  /**
   * Trigger security alert
   * SECURITY: Alert generation and notification
   */
  async _triggerAlert(alertType, alertData) {
    const alert = {
      alertId: this._generateAlertId(),
      alertType,
      severity: 'HIGH',
      timestamp: new Date().toISOString(),
      data: alertData,
      loggerId: this.loggerId
    }

    this.alertHistory.push(alert)

    // Keep only last 100 alerts
    if (this.alertHistory.length > 100) {
      this.alertHistory = this.alertHistory.slice(-100)
    }

    secureLogger.alert(`SECURITY_ALERT_${alertType}`, alert)

    // Additional alerting mechanisms would be implemented here
    // (e.g., email, SMS, Slack notifications)
  }

  /**
   * Cleanup old event counters
   * PERFORMANCE: Prevent memory growth
   */
  _cleanupOldCounters() {
    const now = new Date()
    const cutoffTime = new Date(now.getTime() - 24 * 60 * 60 * 1000) // 24 hours ago

    for (const [key, counter] of this.eventCounters.entries()) {
      if (counter.lastSeen < cutoffTime) {
        this.eventCounters.delete(key)
      }
    }
  }

  /**
   * Get security metrics
   * MONITORING: Security event statistics
   */
  getSecurityMetrics() {
    const now = new Date()
    const last24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000)

    const recentEvents = {}
    for (const [key, counter] of this.eventCounters.entries()) {
      if (counter.lastSeen > last24Hours) {
        const [eventType] = key.split('_')
        recentEvents[eventType] = (recentEvents[eventType] || 0) + counter.count
      }
    }

    return {
      loggerId: this.loggerId,
      recentEvents,
      totalAlerts: this.alertHistory.length,
      recentAlerts: this.alertHistory.filter(alert => 
        new Date(alert.timestamp) > last24Hours
      ).length,
      lastActivity: this._getLastActivity()
    }
  }

  _getLastActivity() {
    let lastActivity = null
    for (const counter of this.eventCounters.values()) {
      if (!lastActivity || counter.lastSeen > lastActivity) {
        lastActivity = counter.lastSeen
      }
    }
    return lastActivity
  }

  _generateEventId() {
    return `evt_${Date.now()}_${Math.random().toString(36).substr(2, 12)}`
  }

  _generateAlertId() {
    return `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  _generateLoggerId() {
    return `logger_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }
}

/**
 * Security Policy Engine - Enforce security policies across the system
 * SECURITY: Centralized policy enforcement and evaluation
 */
export class SecurityPolicyEngine {
  constructor(options = {}) {
    this.engineId = this._generateEngineId()
    this.policies = new Map()
    this.policyEvaluations = []
    this.options = {
      enablePolicyAudit: options.enablePolicyAudit !== false,
      maxEvaluationHistory: options.maxEvaluationHistory || 1000,
      ...options
    }
  }

  /**
   * Register security policy
   * SECURITY: Policy registration and validation
   */
  registerPolicy(policyId, policyDefinition) {
    if (!policyId || !policyDefinition) {
      throw new DomainError('Policy ID and definition are required', 'INVALID_POLICY')
    }

    const policy = {
      policyId,
      ...policyDefinition,
      registeredAt: new Date(),
      enabled: policyDefinition.enabled !== false
    }

    this.policies.set(policyId, policy)

    secureLogger.audit('SECURITY_POLICY_REGISTERED', {
      engineId: this.engineId,
      policyId,
      policyType: policy.type,
      enabled: policy.enabled
    })
  }

  /**
   * Evaluate security policy
   * SECURITY: Policy evaluation engine
   */
  async evaluatePolicy(policyId, context, data = {}) {
    const policy = this.policies.get(policyId)
    if (!policy) {
      throw new DomainError(`Policy ${policyId} not found`, 'POLICY_NOT_FOUND')
    }

    if (!policy.enabled) {
      return { allowed: true, reason: 'Policy disabled' }
    }

    const startTime = Date.now()
    let result = null

    try {
      // Evaluate policy rules
      result = await this._evaluatePolicyRules(policy, context, data)
      
      // Log evaluation
      if (this.options.enablePolicyAudit) {
        const evaluation = {
          evaluationId: this._generateEvaluationId(),
          policyId,
          context: context?.toJSON(),
          result,
          evaluationTimeMs: Date.now() - startTime,
          timestamp: new Date().toISOString()
        }

        this.policyEvaluations.push(evaluation)

        // Keep only recent evaluations
        if (this.policyEvaluations.length > this.options.maxEvaluationHistory) {
          this.policyEvaluations = this.policyEvaluations.slice(-this.options.maxEvaluationHistory)
        }

        secureLogger.audit('POLICY_EVALUATED', evaluation)
      }

      return result

    } catch (error) {
      secureLogger.error('POLICY_EVALUATION_ERROR', {
        engineId: this.engineId,
        policyId,
        error: error.message,
        evaluationTimeMs: Date.now() - startTime
      })

      // Default to deny on error
      return { allowed: false, reason: 'Policy evaluation error' }
    }
  }

  /**
   * Evaluate policy rules
   * SECURITY: Core policy rule evaluation logic
   */
  async _evaluatePolicyRules(policy, context, data) {
    switch (policy.type) {
      case 'RBAC':
        return this._evaluateRBACPolicy(policy, context, data)
      case 'ABAC':
        return this._evaluateABACPolicy(policy, context, data)
      case 'TIME_BASED':
        return this._evaluateTimeBasedPolicy(policy, context, data)
      case 'RATE_LIMIT':
        return this._evaluateRateLimitPolicy(policy, context, data)
      default:
        throw new DomainError(`Unknown policy type: ${policy.type}`, 'UNKNOWN_POLICY_TYPE')
    }
  }

  /**
   * Evaluate Role-Based Access Control policy
   */
  _evaluateRBACPolicy(policy, context, data) {
    const requiredRoles = policy.rules.requiredRoles || []
    const forbiddenRoles = policy.rules.forbiddenRoles || []

    // Check forbidden roles first
    for (const role of forbiddenRoles) {
      if (context.hasRole(role)) {
        return { allowed: false, reason: `Forbidden role: ${role}` }
      }
    }

    // Check required roles
    if (requiredRoles.length > 0) {
      const hasRequiredRole = requiredRoles.some(role => context.hasRole(role))
      if (!hasRequiredRole) {
        return { allowed: false, reason: `Missing required role: ${requiredRoles.join(' or ')}` }
      }
    }

    return { allowed: true, reason: 'RBAC policy satisfied' }
  }

  /**
   * Evaluate Attribute-Based Access Control policy
   */
  _evaluateABACPolicy(policy, context, data) {
    const rules = policy.rules.attributes || []

    for (const rule of rules) {
      const { attribute, operator, value } = rule
      const contextValue = this._getContextAttribute(context, data, attribute)

      if (!this._evaluateAttributeRule(contextValue, operator, value)) {
        return { allowed: false, reason: `ABAC rule failed: ${attribute} ${operator} ${value}` }
      }
    }

    return { allowed: true, reason: 'ABAC policy satisfied' }
  }

  /**
   * Evaluate time-based policy
   */
  _evaluateTimeBasedPolicy(policy, context, data) {
    const now = new Date()
    const rules = policy.rules

    // Check time windows
    if (rules.allowedHours) {
      const currentHour = now.getHours()
      if (!rules.allowedHours.includes(currentHour)) {
        return { allowed: false, reason: 'Access not allowed at this time' }
      }
    }

    // Check day of week
    if (rules.allowedDays) {
      const currentDay = now.getDay()
      if (!rules.allowedDays.includes(currentDay)) {
        return { allowed: false, reason: 'Access not allowed on this day' }
      }
    }

    return { allowed: true, reason: 'Time-based policy satisfied' }
  }

  /**
   * Evaluate rate limit policy
   */
  _evaluateRateLimitPolicy(policy, context, data) {
    // This would integrate with actual rate limiting implementation
    // For now, return allowed
    return { allowed: true, reason: 'Rate limit policy satisfied' }
  }

  /**
   * Get context attribute for ABAC evaluation
   */
  _getContextAttribute(context, data, attribute) {
    const attributePath = attribute.split('.')
    let value = { ...context.toJSON(), ...data }

    for (const part of attributePath) {
      value = value[part]
      if (value === undefined) break
    }

    return value
  }

  /**
   * Evaluate attribute rule
   */
  _evaluateAttributeRule(contextValue, operator, expectedValue) {
    switch (operator) {
      case 'equals':
        return contextValue === expectedValue
      case 'not_equals':
        return contextValue !== expectedValue
      case 'greater_than':
        return Number(contextValue) > Number(expectedValue)
      case 'less_than':
        return Number(contextValue) < Number(expectedValue)
      case 'contains':
        return Array.isArray(contextValue) ? contextValue.includes(expectedValue) : String(contextValue).includes(expectedValue)
      case 'in':
        return Array.isArray(expectedValue) ? expectedValue.includes(contextValue) : false
      default:
        return false
    }
  }

  _generateEngineId() {
    return `engine_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  _generateEvaluationId() {
    return `eval_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }
}

export default {
  SecurityContext,
  SecurityValidator,
  SecurityAuditLogger,
  SecurityPolicyEngine
}