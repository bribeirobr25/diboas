/**
 * Transaction ID Value Object
 * SECURITY: Secure, non-enumerable transaction identifiers
 * PERFORMANCE: Optimized generation and validation
 */

import { ValueObject } from '../../shared/ValueObject.js'
import { v4 as uuidv4 } from 'uuid'

export class TransactionId extends ValueObject {
  constructor(value) {
    super()
    
    if (value && !this._isValidTransactionId(value)) {
      throw new Error('Invalid transaction ID format')
    }
    
    this._value = value || this._generateTransactionId()
    
    // Make immutable
    Object.freeze(this)
  }

  get value() {
    return this._value
  }

  /**
   * Generate secure transaction ID
   * SECURITY: Non-sequential, non-enumerable IDs
   */
  _generateTransactionId() {
    const timestamp = Date.now().toString(36)
    const random = uuidv4().replace(/-/g, '').substring(0, 16)
    const prefix = this._getPrefix()
    
    return `${prefix}_${timestamp}_${random}`
  }

  _getPrefix() {
    // Environment-specific prefixes for easy identification
    const env = process.env.NODE_ENV || 'development'
    const prefixes = {
      production: 'tx',
      staging: 'stx',
      development: 'dtx',
      test: 'ttx'
    }
    
    return prefixes[env] || 'tx'
  }

  _isValidTransactionId(value) {
    if (typeof value !== 'string') return false
    
    // Match pattern: prefix_timestamp_random
    const pattern = /^[a-z]{2,3}tx_[0-9a-z]{8,12}_[0-9a-f]{16}$/i
    return pattern.test(value)
  }

  /**
   * Static factory methods
   */
  static generate() {
    return new TransactionId()
  }

  static fromString(value) {
    return new TransactionId(value)
  }

  /**
   * Value object comparison
   */
  equals(other) {
    return other instanceof TransactionId && other._value === this._value
  }

  toString() {
    return this._value
  }

  toJSON() {
    return this._value
  }

  /**
   * Extract information from ID (for debugging/analytics)
   */
  getMetadata() {
    const parts = this._value.split('_')
    if (parts.length !== 3) return null
    
    const [prefix, timestamp, random] = parts
    
    return {
      prefix,
      timestamp: parseInt(timestamp, 36),
      random,
      createdAt: new Date(parseInt(timestamp, 36))
    }
  }
}

export default TransactionId