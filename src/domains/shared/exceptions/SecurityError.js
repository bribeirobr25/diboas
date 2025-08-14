/**
 * Security Error - Security-Related Failures
 * SECURITY: Secure error reporting for security incidents
 */

import { DomainError } from './DomainError.js'
import secureLogger from '../../../utils/secureLogger.js'

export class SecurityError extends DomainError {
  constructor(message, securityCode = null, severity = 'medium') {
    super(message, securityCode || 'SECURITY_ERROR')
    
    this.severity = severity // low, medium, high, critical
    this.requiresAlert = severity === 'high' || severity === 'critical'
    
    // Log security error immediately
    this._logSecurityError()
  }

  /**
   * Get sanitized user message
   * SECURITY: Don't reveal security details to users
   */
  getUserMessage() {
    return 'Security validation failed. Please try again or contact support.'
  }

  /**
   * Security errors are not retryable by default
   */
  isRetryable() {
    return false
  }

  /**
   * Most security errors require user action
   */
  requiresUserAction() {
    return true
  }

  /**
   * Log security error for monitoring
   */
  _logSecurityError() {
    secureLogger.alert('SECURITY_ERROR_OCCURRED', {
      message: this.message,
      code: this.code,
      severity: this.severity,
      timestamp: this.timestamp,
      requiresAlert: this.requiresAlert
    })
  }

  /**
   * Check if error requires immediate alert
   */
  requiresImmediateAlert() {
    return this.requiresAlert
  }
}

export default SecurityError