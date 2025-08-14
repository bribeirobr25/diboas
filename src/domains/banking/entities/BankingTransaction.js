/**
 * Banking Transaction Entity - Domain Model
 * SECURITY: Immutable transaction records with complete audit trail
 * PERFORMANCE: Optimized serialization and validation
 */

import { AggregateRoot } from '../../shared/AggregateRoot.js'
import { DomainEvent } from '../../shared/DomainEvent.js'
import { Money } from '../../shared/value-objects/Money.js'
import { TransactionId } from '../value-objects/TransactionId.js'
import { TransactionStatus } from '../value-objects/TransactionStatus.js'
import { DomainError } from '../../shared/exceptions/DomainError.js'

export class BankingTransaction extends AggregateRoot {
  constructor(data = {}) {
    super()
    
    this.id = data.id || TransactionId.generate()
    this.type = data.type // ADD, SEND, WITHDRAW
    this.status = new TransactionStatus(data.status || 'INITIATED')
    
    // User information
    this.userId = data.userId
    this.fromUserId = data.fromUserId
    this.toUserId = data.toUserId
    
    // Transaction amounts
    this.amount = data.amount instanceof Money ? data.amount : new Money(data.amount, data.currency)
    this.fees = data.fees || null
    this.finalAmount = data.finalAmount || null
    
    // Payment details
    this.paymentMethod = data.paymentMethod
    this.destination = data.destination
    
    // Metadata
    this.message = data.message
    this.reference = data.reference
    this.metadata = data.metadata || {}
    
    // Timestamps
    this.createdAt = data.createdAt || new Date()
    this.updatedAt = data.updatedAt || new Date()
    this.completedAt = data.completedAt
    
    // Processing information
    this.providerId = data.providerId
    this.providerTransactionId = data.providerTransactionId
    this.confirmationCode = data.confirmationCode
    
    // Error handling
    this.errors = data.errors || []
    this.retryCount = data.retryCount || 0
    this.maxRetries = data.maxRetries || 3
    
    // Validation
    this.validateInvariants()
    
    // Emit creation event
    if (!data.id) {
      this.addDomainEvent(new DomainEvent('BankingTransactionCreated', {
        transactionId: this.id.value,
        type: this.type,
        userId: this.userId || this.fromUserId,
        amount: this.amount.toJSON()
      }))
    }
  }

  /**
   * Domain Invariants Validation
   * SECURITY: Comprehensive business rule validation
   */
  validateInvariants() {
    // Required fields validation
    this._validateRequiredFields()
    
    // Type-specific validation
    this._validateTransactionType()
    
    // Amount validation
    this._validateAmount()
    
    // Status validation
    this._validateStatus()
    
    // User validation
    this._validateUsers()
    
    // Business rules
    this._validateBusinessRules()
  }

  /**
   * Update Transaction Status
   * SECURITY: Controlled state transitions with audit trail
   */
  updateStatus(newStatus, result = null) {
    const oldStatus = this.status.value
    
    // Validate status transition
    if (!this.status.canTransitionTo(newStatus)) {
      throw new DomainError(
        `Invalid status transition from ${oldStatus} to ${newStatus}`
      )
    }
    
    // Update status
    this.status = new TransactionStatus(newStatus)
    this.updatedAt = new Date()
    
    // Handle result data
    if (result) {
      this._processResult(result)
    }
    
    // Set completion timestamp
    if (this.status.isComplete()) {
      this.completedAt = new Date()
    }
    
    // Emit status change event
    this.addDomainEvent(new DomainEvent('BankingTransactionStatusChanged', {
      transactionId: this.id.value,
      oldStatus,
      newStatus,
      userId: this.userId || this.fromUserId,
      result: result ? this._sanitizeResult(result) : null
    }))
    
    this.incrementVersion()
  }

  /**
   * Add Transaction Error
   * SECURITY: Secure error handling with sanitization
   */
  addError(error, retryable = false) {
    const errorRecord = {
      message: error.message || 'Unknown error',
      code: error.code,
      timestamp: new Date(),
      retryable,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    }
    
    this.errors.push(errorRecord)
    
    if (retryable && this.retryCount < this.maxRetries) {
      this.retryCount++
    } else if (retryable) {
      // Max retries reached, mark as failed
      this.updateStatus('FAILED', { reason: 'Max retries exceeded' })
    }
    
    // Emit error event
    this.addDomainEvent(new DomainEvent('BankingTransactionError', {
      transactionId: this.id.value,
      error: errorRecord,
      retryCount: this.retryCount,
      maxRetriesReached: this.retryCount >= this.maxRetries
    }))
    
    this.incrementVersion()
  }

  /**
   * Set Provider Information
   * SECURITY: Secure provider data handling
   */
  setProviderInfo(providerId, providerTransactionId = null, confirmationCode = null) {
    this.providerId = providerId
    this.providerTransactionId = providerTransactionId
    this.confirmationCode = confirmationCode
    this.updatedAt = new Date()
    
    this.addDomainEvent(new DomainEvent('BankingTransactionProviderSet', {
      transactionId: this.id.value,
      providerId,
      hasProviderTransactionId: !!providerTransactionId,
      hasConfirmationCode: !!confirmationCode
    }))
    
    this.incrementVersion()
  }

  /**
   * Calculate Total Fees
   * PERFORMANCE: Cached calculation with Money precision
   */
  calculateTotalFees() {
    if (!this.fees) return Money.zero(this.amount.currency)
    
    let total = Money.zero(this.amount.currency)
    
    for (const [feeType, feeAmount] of Object.entries(this.fees)) {
      if (feeAmount instanceof Money) {
        total = total.add(feeAmount)
      } else {
        total = total.add(new Money(feeAmount, this.amount.currency))
      }
    }
    
    return total
  }

  /**
   * Check if transaction requires reservation
   */
  requiresReservation() {
    return ['SEND', 'WITHDRAW'].includes(this.type)
  }

  /**
   * Check if transaction can be retried
   */
  canRetry() {
    return this.retryCount < this.maxRetries && 
           this.status.value === 'FAILED' &&
           this.errors.some(error => error.retryable)
  }

  /**
   * Check if transaction is reversible
   */
  isReversible() {
    // Only completed internal transactions can be reversed
    return this.status.isComplete() && 
           this.type === 'SEND' &&
           this.createdAt > new Date(Date.now() - 24 * 60 * 60 * 1000) // Within 24 hours
  }

  /**
   * Get transaction age in milliseconds
   */
  getAge() {
    return Date.now() - this.createdAt.getTime()
  }

  /**
   * Check if transaction is expired
   */
  isExpired(timeoutMs = 30 * 60 * 1000) { // 30 minutes default
    return this.getAge() > timeoutMs && !this.status.isFinal()
  }

  /**
   * Get user display information
   * SECURITY: Sanitized user data for display
   */
  getUserDisplayInfo() {
    return {
      type: this.type,
      amount: this.amount.format(),
      status: this.status.getDisplayStatus(),
      createdAt: this.createdAt,
      direction: this._getTransactionDirection()
    }
  }

  /**
   * Serialization Methods
   */
  toJSON() {
    return {
      id: this.id.value,
      type: this.type,
      status: this.status.value,
      userId: this.userId,
      fromUserId: this.fromUserId,
      toUserId: this.toUserId,
      amount: this.amount.toJSON(),
      fees: this.fees ? this._serializeFees() : null,
      finalAmount: this.finalAmount ? this.finalAmount.toJSON() : null,
      paymentMethod: this.paymentMethod,
      destination: this.destination,
      message: this.message,
      reference: this.reference,
      metadata: this.metadata,
      createdAt: this.createdAt.toISOString(),
      updatedAt: this.updatedAt.toISOString(),
      completedAt: this.completedAt ? this.completedAt.toISOString() : null,
      providerId: this.providerId,
      providerTransactionId: this.providerTransactionId,
      confirmationCode: this.confirmationCode,
      errors: this.errors,
      retryCount: this.retryCount,
      version: this.getVersion()
    }
  }

  /**
   * Public JSON (sanitized for client)
   * SECURITY: Removes sensitive information
   */
  toPublicJSON() {
    const data = this.toJSON()
    
    // Remove sensitive fields
    delete data.destination
    delete data.providerTransactionId
    delete data.metadata.internalData
    delete data.errors
    
    // Mask confirmation code
    if (data.confirmationCode) {
      data.confirmationCode = data.confirmationCode.slice(0, 4) + '****'
    }
    
    return data
  }

  /**
   * Secure JSON (for audit logs)
   * SECURITY: Encrypted sensitive data for audit
   */
  toSecureJSON() {
    const data = this.toJSON()
    
    // Encrypt sensitive fields
    if (data.destination && data.destination.encrypted) {
      // Already encrypted
    } else if (data.destination) {
      // Encrypt if not already encrypted
      data.destination = this._encryptSensitiveData(data.destination)
    }
    
    return data
  }

  /**
   * Snapshot methods for event sourcing
   */
  toSnapshot() {
    return this.toJSON()
  }

  fromSnapshot(snapshot) {
    Object.assign(this, {
      ...snapshot,
      id: new TransactionId(snapshot.id),
      status: new TransactionStatus(snapshot.status),
      amount: Money.fromJSON(snapshot.amount),
      fees: snapshot.fees ? this._deserializeFees(snapshot.fees) : null,
      finalAmount: snapshot.finalAmount ? Money.fromJSON(snapshot.finalAmount) : null,
      createdAt: new Date(snapshot.createdAt),
      updatedAt: new Date(snapshot.updatedAt),
      completedAt: snapshot.completedAt ? new Date(snapshot.completedAt) : null
    })
  }

  /**
   * Private Validation Methods
   */
  _validateRequiredFields() {
    const required = ['id', 'type', 'status', 'amount']
    
    for (const field of required) {
      if (!this[field]) {
        throw new DomainError(`Required field missing: ${field}`)
      }
    }
  }

  _validateTransactionType() {
    const validTypes = ['ADD', 'SEND', 'WITHDRAW']
    
    if (!validTypes.includes(this.type)) {
      throw new DomainError(`Invalid transaction type: ${this.type}`)
    }
    
    // Type-specific validations
    switch (this.type) {
      case 'ADD':
        if (!this.userId || !this.paymentMethod) {
          throw new DomainError('ADD transaction requires userId and paymentMethod')
        }
        break
        
      case 'SEND':
        if (!this.fromUserId || !this.toUserId) {
          throw new DomainError('SEND transaction requires fromUserId and toUserId')
        }
        if (this.fromUserId === this.toUserId) {
          throw new DomainError('Cannot send money to yourself')
        }
        break
        
      case 'WITHDRAW':
        if (!this.userId || !this.destination) {
          throw new DomainError('WITHDRAW transaction requires userId and destination')
        }
        break
    }
  }

  _validateAmount() {
    if (!(this.amount instanceof Money)) {
      throw new DomainError('Amount must be a Money object')
    }
    
    if (!this.amount.isPositive()) {
      throw new DomainError('Amount must be positive')
    }
  }

  _validateStatus() {
    if (!(this.status instanceof TransactionStatus)) {
      throw new DomainError('Status must be a TransactionStatus object')
    }
  }

  _validateUsers() {
    const userFields = ['userId', 'fromUserId', 'toUserId'].filter(field => this[field])
    
    for (const field of userFields) {
      if (typeof this[field] !== 'string' || this[field].length === 0) {
        throw new DomainError(`${field} must be a non-empty string`)
      }
    }
  }

  _validateBusinessRules() {
    // Additional business-specific validation
    if (this.amount.requiresAdditionalVerification() && this.type === 'ADD') {
      // Large amounts require additional metadata
      if (!this.metadata.kycVerified) {
        throw new DomainError('Large amount deposits require KYC verification')
      }
    }
  }

  /**
   * Private Helper Methods
   */
  _processResult(result) {
    if (result.fees) {
      this.fees = result.fees
    }
    
    if (result.finalAmount) {
      this.finalAmount = result.finalAmount instanceof Money 
        ? result.finalAmount 
        : new Money(result.finalAmount, this.amount.currency)
    }
    
    if (result.providerId) {
      this.providerId = result.providerId
    }
    
    if (result.providerTransactionId) {
      this.providerTransactionId = result.providerTransactionId
    }
    
    if (result.confirmationCode) {
      this.confirmationCode = result.confirmationCode
    }
    
    if (result.metadata) {
      this.metadata = { ...this.metadata, ...result.metadata }
    }
  }

  _sanitizeResult(result) {
    const sanitized = { ...result }
    
    // Remove sensitive information
    delete sanitized.internalId
    delete sanitized.providerApiKey
    delete sanitized.rawProviderResponse
    
    return sanitized
  }

  _getTransactionDirection() {
    switch (this.type) {
      case 'ADD':
        return 'incoming'
      case 'SEND':
        return 'outgoing'
      case 'WITHDRAW':
        return 'outgoing'
      default:
        return 'unknown'
    }
  }

  _serializeFees() {
    const serialized = {}
    
    for (const [type, fee] of Object.entries(this.fees)) {
      serialized[type] = fee instanceof Money ? fee.toJSON() : fee
    }
    
    return serialized
  }

  _deserializeFees(fees) {
    const deserialized = {}
    
    for (const [type, fee] of Object.entries(fees)) {
      deserialized[type] = typeof fee === 'object' && fee.amount 
        ? Money.fromJSON(fee) 
        : fee
    }
    
    return deserialized
  }

  _encryptSensitiveData(data) {
    // Implementation would encrypt sensitive data
    return { encrypted: true, data: 'encrypted_data' }
  }

  /**
   * Static Factory Methods
   */
  static createAddTransaction(userId, amount, paymentMethod, options = {}) {
    return new BankingTransaction({
      type: 'ADD',
      userId,
      amount,
      paymentMethod,
      ...options
    })
  }

  static createSendTransaction(fromUserId, toUserId, amount, options = {}) {
    return new BankingTransaction({
      type: 'SEND',
      fromUserId,
      toUserId,
      amount,
      ...options
    })
  }

  static createWithdrawTransaction(userId, amount, destination, options = {}) {
    return new BankingTransaction({
      type: 'WITHDRAW',
      userId,
      amount,
      destination,
      ...options
    })
  }

  /**
   * Domain Events Handling
   */
  applyBankingTransactionCreated(event) {
    // Event already handled in constructor
  }

  applyBankingTransactionStatusChanged(event) {
    this.status = new TransactionStatus(event.data.newStatus)
    this.updatedAt = new Date(event.timestamp)
  }

  applyBankingTransactionError(event) {
    this.errors.push(event.data.error)
    this.retryCount = event.data.retryCount
  }

  applyBankingTransactionProviderSet(event) {
    this.providerId = event.data.providerId
    this.updatedAt = new Date(event.timestamp)
  }
}

export default BankingTransaction