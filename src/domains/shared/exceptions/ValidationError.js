/**
 * Validation Error - Domain-Specific Validation Failures
 * SECURITY: Secure validation error reporting
 */

import { DomainError } from './DomainError.js'

export class ValidationError extends DomainError {
  constructor(message, field = null, value = null) {
    super(message, 'VALIDATION_ERROR', { field, value })
    
    this.field = field
    this.value = value // Be careful not to expose sensitive data
  }

  /**
   * Get user-friendly message
   */
  getUserMessage() {
    if (this.field) {
      return `Validation failed for ${this.field}: ${this.message}`
    }
    return this.message
  }

  /**
   * Validation errors don't require retry
   */
  isRetryable() {
    return false
  }

  /**
   * User needs to fix input
   */
  requiresUserAction() {
    return true
  }
}

export default ValidationError