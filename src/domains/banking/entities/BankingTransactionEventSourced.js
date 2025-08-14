/**
 * Banking Transaction - Event Sourced Implementation
 * ARCHITECTURE: Event-sourced banking transaction aggregate
 * PERFORMANCE: Optimized event application with snapshot support
 * SECURITY: Secure event handling for financial transactions
 */

import { EventSourcingAggregate } from '../../shared/events/EventSourcingAggregate.js'
import { Money } from '../../shared/value-objects/Money.js'
import { TransactionStatus } from '../value-objects/TransactionStatus.js'
import { TransactionId } from '../value-objects/TransactionId.js'
import secureLogger from '../../../utils/secureLogger.js'

/**
 * Event-Sourced Banking Transaction Aggregate
 * ARCHITECTURE: Implements banking transaction as event-sourced aggregate
 */
export class BankingTransactionEventSourced extends EventSourcingAggregate {
  constructor(id, type = 'BankingTransaction') {
    super(id, type)
    
    // Transaction state
    this.transactionId = null
    this.transactionType = null
    this.status = null
    this.amount = null
    this.currency = null
    this.userId = null
    this.paymentMethod = null
    this.providerPreference = null
    this.fees = new Map()
    this.metadata = {}
    this.confirmationCode = null
    this.failureReason = null
    this.timestamps = {}
    
    // Validation rules state
    this.validationResults = new Map()
    this.securityChecks = new Map()
  }

  /**
   * Create new banking transaction (command method)
   * ARCHITECTURE: Command that generates events
   */
  static createTransaction(commandData) {
    const transactionId = TransactionId.generate()
    const aggregate = new BankingTransactionEventSourced(transactionId.value)
    
    // Raise transaction created event
    const event = {
      eventId: `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      eventType: 'BankingTransactionCreated',
      aggregateId: transactionId.value,
      aggregateType: 'BankingTransaction',
      timestamp: new Date().toISOString(),
      version: 1,
      eventData: {
        transactionId: transactionId.value,
        type: commandData.type,
        amount: commandData.amount,
        currency: commandData.currency,
        userId: commandData.userId,
        paymentMethod: commandData.paymentMethod,
        providerPreference: commandData.providerPreference,
        metadata: commandData.metadata || {},
        createdAt: new Date().toISOString()
      }
    }
    
    aggregate.raiseEvent(event)
    return aggregate
  }

  /**
   * Process transaction (command method)
   * ARCHITECTURE: State transition through events
   */
  processTransaction(processingData) {
    if (this.status?.value !== 'PENDING') {
      throw new Error('Transaction must be in PENDING status to process')
    }
    
    const event = {
      eventId: `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      eventType: 'BankingTransactionProcessing',
      aggregateId: this.id,
      aggregateType: this.type,
      timestamp: new Date().toISOString(),
      eventData: {
        transactionId: this.transactionId?.value,
        processingData,
        processedAt: new Date().toISOString()
      }
    }
    
    this.raiseEvent(event)
  }

  /**
   * Complete transaction (command method)
   */
  completeTransaction(completionData) {
    if (this.status?.value !== 'PROCESSING') {
      throw new Error('Transaction must be in PROCESSING status to complete')
    }
    
    const event = {
      eventId: `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      eventType: 'BankingTransactionCompleted',
      aggregateId: this.id,
      aggregateType: this.type,
      timestamp: new Date().toISOString(),
      eventData: {
        transactionId: this.transactionId?.value,
        confirmationCode: completionData.confirmationCode,
        fees: completionData.fees || {},
        completedAt: new Date().toISOString()
      }
    }
    
    this.raiseEvent(event)
  }

  /**
   * Fail transaction (command method)
   */
  failTransaction(failureData) {
    if (this.status?.value === 'COMPLETED' || this.status?.value === 'FAILED') {
      throw new Error('Transaction cannot be failed from current status')
    }
    
    const event = {
      eventId: `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      eventType: 'BankingTransactionFailed',
      aggregateId: this.id,
      aggregateType: this.type,
      timestamp: new Date().toISOString(),
      eventData: {
        transactionId: this.transactionId?.value,
        failureReason: failureData.reason,
        errorCode: failureData.errorCode,
        failedAt: new Date().toISOString()
      }
    }
    
    this.raiseEvent(event)
  }

  /**
   * Add validation result (command method)
   */
  addValidationResult(validationType, result) {
    const event = {
      eventId: `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      eventType: 'ValidationResultAdded',
      aggregateId: this.id,
      aggregateType: this.type,
      timestamp: new Date().toISOString(),
      eventData: {
        transactionId: this.transactionId?.value,
        validationType,
        result,
        validatedAt: new Date().toISOString()
      }
    }
    
    this.raiseEvent(event)
  }

  /**
   * Add security check result (command method)
   */
  addSecurityCheck(checkType, result) {
    const event = {
      eventId: `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      eventType: 'SecurityCheckAdded',
      aggregateId: this.id,
      aggregateType: this.type,
      timestamp: new Date().toISOString(),
      eventData: {
        transactionId: this.transactionId?.value,
        checkType,
        result,
        checkedAt: new Date().toISOString()
      }
    }
    
    this.raiseEvent(event)
  }

  // Event Handlers - Apply events to aggregate state

  /**
   * Handle Banking Transaction Created event
   * ARCHITECTURE: Event handler for transaction creation
   */
  handleBankingTransactionCreated(eventData) {
    this.transactionId = new TransactionId(eventData.transactionId)
    this.transactionType = eventData.type
    this.status = new TransactionStatus('PENDING')
    this.amount = new Money(eventData.amount, eventData.currency)
    this.currency = eventData.currency
    this.userId = eventData.userId
    this.paymentMethod = eventData.paymentMethod
    this.providerPreference = eventData.providerPreference
    this.metadata = { ...eventData.metadata }
    
    this.timestamps.createdAt = eventData.createdAt
  }

  /**
   * Handle Banking Transaction Processing event
   */
  handleBankingTransactionProcessing(eventData) {
    this.status = new TransactionStatus('PROCESSING')
    this.timestamps.processingStartedAt = eventData.processedAt
    
    // Merge processing data into metadata
    this.metadata = {
      ...this.metadata,
      processingData: eventData.processingData
    }
  }

  /**
   * Handle Banking Transaction Completed event
   */
  handleBankingTransactionCompleted(eventData) {
    this.status = new TransactionStatus('COMPLETED')
    this.confirmationCode = eventData.confirmationCode
    this.timestamps.completedAt = eventData.completedAt
    
    // Store fees
    if (eventData.fees) {
      for (const [feeType, feeAmount] of Object.entries(eventData.fees)) {
        this.fees.set(feeType, new Money(feeAmount.amount, feeAmount.currency))
      }
    }
  }

  /**
   * Handle Banking Transaction Failed event
   */
  handleBankingTransactionFailed(eventData) {
    this.status = new TransactionStatus('FAILED')
    this.failureReason = eventData.failureReason
    this.timestamps.failedAt = eventData.failedAt
    
    this.metadata = {
      ...this.metadata,
      errorCode: eventData.errorCode
    }
  }

  /**
   * Handle Validation Result Added event
   */
  handleValidationResultAdded(eventData) {
    this.validationResults.set(eventData.validationType, {
      result: eventData.result,
      validatedAt: eventData.validatedAt
    })
  }

  /**
   * Handle Security Check Added event
   */
  handleSecurityCheckAdded(eventData) {
    this.securityChecks.set(eventData.checkType, {
      result: eventData.result,
      checkedAt: eventData.checkedAt
    })
  }

  // Query methods (read-only operations)

  /**
   * Get transaction summary
   * ARCHITECTURE: Query method for transaction summary
   */
  getSummary() {
    return {
      id: this.transactionId?.value,
      type: this.transactionType,
      status: this.status?.value,
      amount: this.amount?.toJSON(),
      userId: this.userId,
      paymentMethod: this.paymentMethod,
      confirmationCode: this.confirmationCode,
      timestamps: this.timestamps,
      version: this.version
    }
  }

  /**
   * Get validation status
   */
  getValidationStatus() {
    const results = {}
    for (const [type, validation] of this.validationResults.entries()) {
      results[type] = validation
    }
    return results
  }

  /**
   * Get security check status
   */
  getSecurityStatus() {
    const results = {}
    for (const [type, check] of this.securityChecks.entries()) {
      results[type] = check
    }
    return results
  }

  /**
   * Check if transaction can be processed
   * ARCHITECTURE: Business rule implementation
   */
  canBeProcessed() {
    return this.status?.value === 'PENDING'
  }

  /**
   * Check if transaction is complete
   */
  isComplete() {
    return this.status?.value === 'COMPLETED'
  }

  /**
   * Check if transaction has failed
   */
  hasFailed() {
    return this.status?.value === 'FAILED'
  }

  /**
   * Get total fees
   * ARCHITECTURE: Calculated value from fees
   */
  getTotalFees() {
    if (this.fees.size === 0) {
      return new Money(0, this.currency)
    }
    
    let total = new Money(0, this.currency)
    for (const fee of this.fees.values()) {
      total = total.add(fee)
    }
    return total
  }

  // Event Sourcing Implementation Methods

  /**
   * Get snapshot state
   * PERFORMANCE: Create snapshot of current aggregate state
   */
  _getSnapshotState() {
    return {
      transactionId: this.transactionId?.value,
      transactionType: this.transactionType,
      status: this.status?.value,
      amount: this.amount?.toJSON(),
      currency: this.currency,
      userId: this.userId,
      paymentMethod: this.paymentMethod,
      providerPreference: this.providerPreference,
      fees: this._serializeFees(),
      metadata: this.metadata,
      confirmationCode: this.confirmationCode,
      failureReason: this.failureReason,
      timestamps: this.timestamps,
      validationResults: this._serializeValidationResults(),
      securityChecks: this._serializeSecurityChecks()
    }
  }

  /**
   * Restore from snapshot state
   * PERFORMANCE: Restore aggregate state from snapshot
   */
  _restoreFromSnapshotState(snapshotState) {
    this.transactionId = snapshotState.transactionId ? new TransactionId(snapshotState.transactionId) : null
    this.transactionType = snapshotState.transactionType
    this.status = snapshotState.status ? new TransactionStatus(snapshotState.status) : null
    this.amount = snapshotState.amount ? Money.fromJSON(snapshotState.amount) : null
    this.currency = snapshotState.currency
    this.userId = snapshotState.userId
    this.paymentMethod = snapshotState.paymentMethod
    this.providerPreference = snapshotState.providerPreference
    this.metadata = snapshotState.metadata || {}
    this.confirmationCode = snapshotState.confirmationCode
    this.failureReason = snapshotState.failureReason
    this.timestamps = snapshotState.timestamps || {}
    
    // Restore maps
    this.fees = this._deserializeFees(snapshotState.fees || {})
    this.validationResults = this._deserializeValidationResults(snapshotState.validationResults || {})
    this.securityChecks = this._deserializeSecurityChecks(snapshotState.securityChecks || {})
  }

  /**
   * Serialize fees for snapshot
   */
  _serializeFees() {
    const serialized = {}
    for (const [feeType, fee] of this.fees.entries()) {
      serialized[feeType] = fee.toJSON()
    }
    return serialized
  }

  /**
   * Deserialize fees from snapshot
   */
  _deserializeFees(serializedFees) {
    const fees = new Map()
    for (const [feeType, feeData] of Object.entries(serializedFees)) {
      fees.set(feeType, Money.fromJSON(feeData))
    }
    return fees
  }

  /**
   * Serialize validation results
   */
  _serializeValidationResults() {
    const serialized = {}
    for (const [type, result] of this.validationResults.entries()) {
      serialized[type] = result
    }
    return serialized
  }

  /**
   * Deserialize validation results
   */
  _deserializeValidationResults(serialized) {
    const results = new Map()
    for (const [type, result] of Object.entries(serialized)) {
      results.set(type, result)
    }
    return results
  }

  /**
   * Serialize security checks
   */
  _serializeSecurityChecks() {
    const serialized = {}
    for (const [type, check] of this.securityChecks.entries()) {
      serialized[type] = check
    }
    return serialized
  }

  /**
   * Deserialize security checks
   */
  _deserializeSecurityChecks(serialized) {
    const checks = new Map()
    for (const [type, check] of Object.entries(serialized)) {
      checks.set(type, check)
    }
    return checks
  }

  /**
   * Get extended info for event-sourced transaction
   * MONITORING: Extended information including event sourcing data
   */
  getExtendedInfo() {
    const baseInfo = this.getInfo()
    
    return {
      ...baseInfo,
      transaction: this.getSummary(),
      validationStatus: this.getValidationStatus(),
      securityStatus: this.getSecurityStatus(),
      totalFees: this.getTotalFees()?.toJSON(),
      canBeProcessed: this.canBeProcessed(),
      isComplete: this.isComplete(),
      hasFailed: this.hasFailed()
    }
  }
}

export default BankingTransactionEventSourced