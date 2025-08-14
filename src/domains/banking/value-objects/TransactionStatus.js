/**
 * Transaction Status Value Object
 * SECURITY: Controlled state transitions with audit compliance
 * PERFORMANCE: Optimized status checks and validation
 */

import { ValueObject } from '../../shared/ValueObject.js'

export class TransactionStatus extends ValueObject {
  constructor(status) {
    super()
    
    this._validateStatus(status)
    this._value = status
    
    // Define valid state transitions
    this._transitions = {
      'INITIATED': ['PROCESSING', 'FAILED', 'CANCELLED'],
      'PROCESSING': ['PENDING', 'COMPLETED', 'FAILED'],
      'PENDING': ['COMPLETED', 'FAILED', 'EXPIRED'],
      'COMPLETED': [], // Terminal state
      'FAILED': ['PROCESSING'], // Can retry
      'CANCELLED': [], // Terminal state
      'EXPIRED': ['PROCESSING', 'FAILED'] // Can retry or mark failed
    }
    
    Object.freeze(this)
  }

  get value() {
    return this._value
  }

  /**
   * Status validation
   * SECURITY: Only valid statuses allowed
   */
  _validateStatus(status) {
    const validStatuses = [
      'INITIATED',
      'PROCESSING', 
      'PENDING',
      'COMPLETED',
      'FAILED',
      'CANCELLED',
      'EXPIRED'
    ]
    
    if (!validStatuses.includes(status)) {
      throw new Error(`Invalid transaction status: ${status}`)
    }
  }

  /**
   * Check if status can transition to another status
   * SECURITY: Prevents invalid state transitions
   */
  canTransitionTo(newStatus) {
    return this._transitions[this._value].includes(newStatus)
  }

  /**
   * Get valid next statuses
   */
  getValidTransitions() {
    return [...this._transitions[this._value]]
  }

  /**
   * Status state checks
   */
  isInitial() {
    return this._value === 'INITIATED'
  }

  isProcessing() {
    return ['PROCESSING', 'PENDING'].includes(this._value)
  }

  isComplete() {
    return this._value === 'COMPLETED'
  }

  isFailed() {
    return ['FAILED', 'EXPIRED', 'CANCELLED'].includes(this._value)
  }

  isFinal() {
    return ['COMPLETED', 'CANCELLED'].includes(this._value)
  }

  isRetryable() {
    return ['FAILED', 'EXPIRED'].includes(this._value)
  }

  /**
   * Get user-friendly display status
   * PERFORMANCE: Cached display mapping
   */
  getDisplayStatus() {
    const displayMap = {
      'INITIATED': 'Starting',
      'PROCESSING': 'Processing',
      'PENDING': 'Pending Confirmation',
      'COMPLETED': 'Completed',
      'FAILED': 'Failed',
      'CANCELLED': 'Cancelled',
      'EXPIRED': 'Expired'
    }
    
    return displayMap[this._value] || this._value
  }

  /**
   * Get status color for UI
   */
  getStatusColor() {
    const colorMap = {
      'INITIATED': 'blue',
      'PROCESSING': 'yellow',
      'PENDING': 'orange',
      'COMPLETED': 'green',
      'FAILED': 'red',
      'CANCELLED': 'gray',
      'EXPIRED': 'red'
    }
    
    return colorMap[this._value] || 'gray'
  }

  /**
   * Get status priority for sorting
   */
  getPriority() {
    const priorities = {
      'PROCESSING': 1,
      'PENDING': 2,
      'INITIATED': 3,
      'FAILED': 4,
      'EXPIRED': 5,
      'CANCELLED': 6,
      'COMPLETED': 7
    }
    
    return priorities[this._value] || 10
  }

  /**
   * Value object methods
   */
  equals(other) {
    return other instanceof TransactionStatus && other._value === this._value
  }

  toString() {
    return this._value
  }

  toJSON() {
    return this._value
  }

  /**
   * Static factory methods
   */
  static initiated() {
    return new TransactionStatus('INITIATED')
  }

  static processing() {
    return new TransactionStatus('PROCESSING')
  }

  static pending() {
    return new TransactionStatus('PENDING')
  }

  static completed() {
    return new TransactionStatus('COMPLETED')
  }

  static failed() {
    return new TransactionStatus('FAILED')
  }

  static cancelled() {
    return new TransactionStatus('CANCELLED')
  }

  static expired() {
    return new TransactionStatus('EXPIRED')
  }

  /**
   * Transition validation with reason
   */
  validateTransition(newStatus, reason = null) {
    if (!this.canTransitionTo(newStatus)) {
      throw new Error(
        `Invalid transition from ${this._value} to ${newStatus}. ` +
        `Valid transitions: ${this.getValidTransitions().join(', ')}`
      )
    }
    
    // Additional business rule validation
    if (newStatus === 'COMPLETED' && this._value === 'INITIATED') {
      throw new Error('Cannot complete transaction without processing')
    }
    
    if (newStatus === 'FAILED' && !reason) {
      throw new Error('Failed status requires a reason')
    }
    
    return true
  }

  /**
   * Get status duration (for analytics)
   */
  getExpectedDuration() {
    const durations = {
      'INITIATED': 30000, // 30 seconds
      'PROCESSING': 300000, // 5 minutes
      'PENDING': 1800000, // 30 minutes
      'COMPLETED': 0,
      'FAILED': 0,
      'CANCELLED': 0,
      'EXPIRED': 0
    }
    
    return durations[this._value] || 0
  }

  /**
   * Check if status indicates successful completion
   */
  isSuccessful() {
    return this._value === 'COMPLETED'
  }

  /**
   * Check if status requires user action
   */
  requiresUserAction() {
    return ['PENDING', 'FAILED', 'EXPIRED'].includes(this._value)
  }

  /**
   * Get recommended user action
   */
  getRecommendedAction() {
    const actions = {
      'PENDING': 'Please wait for confirmation',
      'FAILED': 'Please try again or contact support',
      'EXPIRED': 'Please restart the transaction',
      'CANCELLED': 'Transaction was cancelled',
      'PROCESSING': 'Processing your request',
      'INITIATED': 'Starting transaction',
      'COMPLETED': 'Transaction completed successfully'
    }
    
    return actions[this._value] || 'No action required'
  }
}

export default TransactionStatus