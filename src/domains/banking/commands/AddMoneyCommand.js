/**
 * Add Money Command - CQRS Command Pattern
 * SECURITY: Validated command structure with audit trail
 * PERFORMANCE: Optimized command processing
 */

import { Money } from '../../shared/value-objects/Money.js'
import { ValidationError } from '../../shared/exceptions/ValidationError.js'

export class AddMoneyCommand {
  constructor(data) {
    this.commandId = data.commandId || this._generateCommandId()
    this.userId = data.userId
    this.amount = data.amount instanceof Money ? data.amount : new Money(data.amount, data.currency)
    this.currency = this.amount.currency
    this.paymentMethod = data.paymentMethod
    this.providerPreference = data.providerPreference || null
    this.metadata = data.metadata || {}
    this.timestamp = new Date()
    this.correlationId = data.correlationId || this._generateCorrelationId()
    
    this.validate()
    Object.freeze(this)
  }

  validate() {
    if (!this.userId) {
      throw new ValidationError('User ID is required', 'userId')
    }

    if (!this.amount || !this.amount.isPositive()) {
      throw new ValidationError('Amount must be positive', 'amount')
    }

    if (!this.paymentMethod) {
      throw new ValidationError('Payment method is required', 'paymentMethod')
    }

    const validPaymentMethods = [
      'bank_account', 'debit_card', 'credit_card',
      'apple_pay', 'google_pay', 'paypal', 'crypto_wallet'
    ]

    if (!validPaymentMethods.includes(this.paymentMethod)) {
      throw new ValidationError(
        `Invalid payment method: ${this.paymentMethod}`,
        'paymentMethod',
        this.paymentMethod
      )
    }
  }

  _generateCommandId() {
    return `cmd_add_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  _generateCorrelationId() {
    return `corr_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  toJSON() {
    return {
      commandId: this.commandId,
      type: 'AddMoneyCommand',
      userId: this.userId,
      amount: this.amount.toJSON(),
      paymentMethod: this.paymentMethod,
      providerPreference: this.providerPreference,
      metadata: this.metadata,
      timestamp: this.timestamp.toISOString(),
      correlationId: this.correlationId
    }
  }
}

export default AddMoneyCommand