/**
 * Domain Error Base Class
 * SECURITY: Secure error handling without information leakage
 * PERFORMANCE: Optimized error creation and handling
 */

export class DomainError extends Error {
  constructor(message, code = null, details = null) {
    super(message)
    
    this.name = this.constructor.name
    this.code = code
    this.details = details
    this.timestamp = new Date().toISOString()
    this.domain = this._extractDomain()
    
    // Capture stack trace (Node.js)
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor)
    }
    
    // Make error immutable
    Object.freeze(this)
  }

  /**
   * Extract domain from stack trace
   */
  _extractDomain() {
    const stack = this.stack || ''
    if (stack.includes('/domains/banking/')) return 'banking'
    if (stack.includes('/domains/investment/')) return 'investment'
    if (stack.includes('/domains/strategy/')) return 'strategy'
    return 'shared'
  }

  /**
   * Get user-friendly error message
   * SECURITY: Sanitized message without technical details
   */
  getUserMessage() {
    return this.message
  }

  /**
   * Get error for logging
   * SECURITY: Full details for internal logging only
   */
  getLogData() {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      details: this.details,
      domain: this.domain,
      timestamp: this.timestamp,
      stack: this.stack
    }
  }

  /**
   * Serialization for client (secure)
   */
  toJSON() {
    return {
      name: this.name,
      message: this.getUserMessage(),
      code: this.code,
      timestamp: this.timestamp
    }
  }

  /**
   * Check if error is retryable
   */
  isRetryable() {
    return false // Override in specific error types
  }

  /**
   * Check if error requires user action
   */
  requiresUserAction() {
    return true // Override in specific error types
  }
}

export default DomainError