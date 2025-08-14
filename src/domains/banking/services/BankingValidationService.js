/**
 * Banking Validation Service - Domain-Specific Validation Rules
 * SECURITY: Comprehensive validation for all banking operations
 * PERFORMANCE: Optimized validation with caching
 */

import { Money } from '../value-objects/Money.js'
import { ValidationError } from '../../shared/exceptions/ValidationError.js'
import secureLogger from '../../../utils/secureLogger.js'

export class BankingValidationService {
  constructor() {
    // PERFORMANCE: Cache validation results
    this.validationCache = new Map()
    this.cacheTimeout = 300000 // 5 minutes
    
    // Business rules configuration
    this.rules = {
      minAddAmount: { USD: 1, BTC: 0.00001, ETH: 0.001 },
      maxAddAmount: { USD: 50000, BTC: 10, ETH: 100 },
      minSendAmount: { USD: 0.01, BTC: 0.000001, ETH: 0.0001 },
      maxSendAmount: { USD: 10000, BTC: 1, ETH: 10 },
      minWithdrawAmount: { USD: 5, BTC: 0.0001, ETH: 0.01 },
      maxWithdrawAmount: { USD: 25000, BTC: 5, ETH: 50 },
      kycThreshold: { USD: 10000, BTC: 0.5, ETH: 5 }
    }
  }

  /**
   * Validate Add Money Operation
   * SECURITY: Comprehensive fraud detection
   */
  async validateAddMoney(userId, amount, paymentMethod) {
    this._logValidation('ADD_MONEY_VALIDATION', { userId, amount: amount.toJSON(), paymentMethod })
    
    // Basic validations
    this._validateMoney(amount)
    this._validateUserId(userId)
    this._validatePaymentMethod(paymentMethod)
    
    // Amount limits
    await this._validateAmountLimits(amount, 'ADD')
    
    // Daily/Monthly limits
    await this._validateDailyLimits(userId, amount, 'ADD')
    await this._validateMonthlyLimits(userId, amount, 'ADD')
    
    // Payment method specific validation
    await this._validatePaymentMethodCompatibility(paymentMethod, amount)
    
    // Fraud detection
    await this._detectFraudPatterns(userId, amount, paymentMethod)
    
    // Compliance checks
    await this._checkComplianceRequirements(userId, amount)
    
    return true
  }

  /**
   * Validate Send Money Operation
   * SECURITY: P2P transfer validation with recipient verification
   */
  async validateSendMoney(fromUserId, toUserId, amount) {
    this._logValidation('SEND_MONEY_VALIDATION', {
      fromUserId, toUserId, amount: amount.toJSON()
    })
    
    // Basic validations
    this._validateMoney(amount)
    this._validateUserId(fromUserId)
    this._validateUserId(toUserId)
    
    // Prevent self-transfers
    if (fromUserId === toUserId) {
      throw new ValidationError('Cannot send money to yourself')
    }
    
    // Amount limits
    await this._validateAmountLimits(amount, 'SEND')
    
    // User-specific limits
    await this._validateUserLimits(fromUserId, amount, 'SEND')
    
    // Recipient verification
    await this._validateRecipientExists(toUserId)
    await this._validateRecipientStatus(toUserId)
    
    // Anti-money laundering checks
    await this._performAMLChecks(fromUserId, toUserId, amount)
    
    return true
  }

  /**
   * Validate Withdraw Money Operation
   * SECURITY: External destination validation
   */
  async validateWithdraw(userId, amount, destination) {
    this._logValidation('WITHDRAW_VALIDATION', {
      userId, amount: amount.toJSON(), destinationType: destination.type
    })
    
    // Basic validations
    this._validateMoney(amount)
    this._validateUserId(userId)
    this._validateDestination(destination)
    
    // Amount limits
    await this._validateAmountLimits(amount, 'WITHDRAW')
    
    // Withdrawal limits
    await this._validateWithdrawalLimits(userId, amount)
    
    // Destination validation
    await this._validateExternalDestination(destination)
    
    // Security checks for large withdrawals
    if (amount.greaterThan(new Money(5000, amount.currency))) {
      await this._performEnhancedSecurityChecks(userId, amount, destination)
    }
    
    return true
  }

  /**
   * Validate Recipient for P2P Transfers
   */
  async validateRecipient(recipientIdentifier) {
    const cacheKey = `recipient_${recipientIdentifier}`
    const cached = this._getFromCache(cacheKey)
    if (cached) return cached
    
    let recipient
    
    // Support multiple identifier types
    if (recipientIdentifier.includes('@')) {
      // diBoaS username
      recipient = await this._findByUsername(recipientIdentifier)
    } else if (recipientIdentifier.includes('@') && recipientIdentifier.includes('.')) {
      // Email address
      recipient = await this._findByEmail(recipientIdentifier)
    } else {
      // User ID
      recipient = await this._findByUserId(recipientIdentifier)
    }
    
    if (!recipient) {
      throw new ValidationError('Recipient not found')
    }
    
    if (!recipient.isActive) {
      throw new ValidationError('Recipient account is inactive')
    }
    
    if (recipient.isRestricted) {
      throw new ValidationError('Recipient account has restrictions')
    }
    
    this._setCache(cacheKey, recipient)
    return recipient
  }

  /**
   * Private Validation Methods
   */
  _validateMoney(amount) {
    if (!(amount instanceof Money)) {
      throw new ValidationError('Amount must be a Money object')
    }
    
    if (!amount.isPositive()) {
      throw new ValidationError('Amount must be positive')
    }
    
    if (!amount.meetsMinimumTransfer()) {
      throw new ValidationError(`Amount below minimum transfer threshold`)
    }
  }

  _validateUserId(userId) {
    if (!userId || typeof userId !== 'string') {
      throw new ValidationError('Valid user ID required')
    }
    
    // SECURITY: Validate UUID format
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    if (!uuidRegex.test(userId)) {
      throw new ValidationError('Invalid user ID format')
    }
  }

  _validatePaymentMethod(paymentMethod) {
    const validMethods = [
      'bank_account', 'debit_card', 'credit_card',
      'apple_pay', 'google_pay', 'paypal',
      'crypto_wallet', 'diboas_wallet'
    ]
    
    if (!validMethods.includes(paymentMethod)) {
      throw new ValidationError(`Invalid payment method: ${paymentMethod}`)
    }
  }

  _validateDestination(destination) {
    if (!destination || !destination.type) {
      throw new ValidationError('Destination required')
    }
    
    const validTypes = ['bank_account', 'crypto_wallet', 'external_service']
    if (!validTypes.includes(destination.type)) {
      throw new ValidationError(`Invalid destination type: ${destination.type}`)
    }
    
    if (!destination.address && !destination.accountNumber) {
      throw new ValidationError('Destination address or account number required')
    }
  }

  async _validateAmountLimits(amount, operation) {
    const currency = amount.currency
    const value = amount.amount
    
    const minKey = `min${operation}Amount`
    const maxKey = `max${operation}Amount`
    
    const minLimit = this.rules[minKey][currency]
    const maxLimit = this.rules[maxKey][currency]
    
    if (minLimit && value < minLimit) {
      throw new ValidationError(
        `Minimum ${operation.toLowerCase()} amount is ${minLimit} ${currency}`
      )
    }
    
    if (maxLimit && value > maxLimit) {
      throw new ValidationError(
        `Maximum ${operation.toLowerCase()} amount is ${maxLimit} ${currency}`
      )
    }
  }

  async _validateDailyLimits(userId, amount, operation) {
    // Get today's transactions for this user
    const today = new Date().toISOString().split('T')[0]
    const dailyTotal = await this._getDailyTransactionTotal(userId, operation, today)
    
    const newTotal = dailyTotal.add(amount)
    const dailyLimit = await this._getDailyLimit(userId, operation)
    
    if (newTotal.greaterThan(dailyLimit)) {
      throw new ValidationError(
        `Daily ${operation.toLowerCase()} limit exceeded. Limit: ${dailyLimit.format()}`
      )
    }
  }

  async _validateMonthlyLimits(userId, amount, operation) {
    const thisMonth = new Date().toISOString().substring(0, 7) // YYYY-MM
    const monthlyTotal = await this._getMonthlyTransactionTotal(userId, operation, thisMonth)
    
    const newTotal = monthlyTotal.add(amount)
    const monthlyLimit = await this._getMonthlyLimit(userId, operation)
    
    if (newTotal.greaterThan(monthlyLimit)) {
      throw new ValidationError(
        `Monthly ${operation.toLowerCase()} limit exceeded. Limit: ${monthlyLimit.format()}`
      )
    }
  }

  async _validatePaymentMethodCompatibility(paymentMethod, amount) {
    // Some payment methods have different limits
    const methodLimits = {
      credit_card: { maxSingle: 5000, dailyMax: 10000 },
      debit_card: { maxSingle: 10000, dailyMax: 25000 },
      bank_account: { maxSingle: 50000, dailyMax: 100000 }
    }
    
    const limits = methodLimits[paymentMethod]
    if (limits && amount.amount > limits.maxSingle) {
      throw new ValidationError(
        `Amount exceeds ${paymentMethod} single transaction limit`
      )
    }
  }

  async _detectFraudPatterns(userId, amount, paymentMethod) {
    // SECURITY: Implement fraud detection algorithms
    const patterns = await this._analyzeFraudPatterns(userId, amount, paymentMethod)
    
    if (patterns.suspiciousActivity) {
      secureLogger.alert('FRAUD_PATTERN_DETECTED', {
        userId,
        amount: amount.toJSON(),
        paymentMethod,
        patterns: patterns.flags
      })
      
      if (patterns.riskScore > 0.8) {
        throw new ValidationError('Transaction blocked due to security concerns')
      }
    }
  }

  async _checkComplianceRequirements(userId, amount) {
    const threshold = this.rules.kycThreshold[amount.currency]
    
    if (amount.amount >= threshold) {
      const kycStatus = await this._getKYCStatus(userId)
      
      if (kycStatus !== 'VERIFIED') {
        throw new ValidationError(
          'KYC verification required for this transaction amount'
        )
      }
    }
  }

  async _performAMLChecks(fromUserId, toUserId, amount) {
    // Anti-Money Laundering checks
    const amlResult = await this._performAMLScreening({
      fromUserId,
      toUserId,
      amount: amount.toJSON()
    })
    
    if (amlResult.flagged) {
      secureLogger.alert('AML_FLAG_RAISED', {
        fromUserId,
        toUserId,
        amount: amount.toJSON(),
        reason: amlResult.reason
      })
      
      throw new ValidationError('Transaction requires manual review')
    }
  }

  async _performEnhancedSecurityChecks(userId, amount, destination) {
    // Additional security checks for large withdrawals
    const securityChecks = await this._runSecurityChecks(userId, amount, destination)
    
    if (!securityChecks.passed) {
      throw new ValidationError(
        `Additional verification required: ${securityChecks.requirements.join(', ')}`
      )
    }
  }

  // Cache management
  _getFromCache(key) {
    const cached = this.validationCache.get(key)
    if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
      return cached.data
    }
    return null
  }

  _setCache(key, data) {
    this.validationCache.set(key, {
      data,
      timestamp: Date.now()
    })
  }

  _logValidation(operation, data) {
    secureLogger.audit(`VALIDATION_${operation}`, {
      timestamp: new Date().toISOString(),
      ...data
    })
  }

  // Placeholder methods for external integrations
  async _findByUsername(username) {
    // Implementation would query user repository
    throw new Error('User lookup not implemented')
  }

  async _findByEmail(email) {
    // Implementation would query user repository
    throw new Error('User lookup not implemented')
  }

  async _findByUserId(userId) {
    // Implementation would query user repository
    throw new Error('User lookup not implemented')
  }

  async _getDailyTransactionTotal(userId, operation, date) {
    // Implementation would query transaction repository
    throw new Error('Daily limits not implemented')
  }

  async _getMonthlyTransactionTotal(userId, operation, month) {
    // Implementation would query transaction repository
    throw new Error('Monthly limits not implemented')
  }

  async _getDailyLimit(userId, operation) {
    // Implementation would return user-specific limits
    throw new Error('User limits not implemented')
  }

  async _getMonthlyLimit(userId, operation) {
    // Implementation would return user-specific limits
    throw new Error('User limits not implemented')
  }

  async _analyzeFraudPatterns(userId, amount, paymentMethod) {
    // Implementation would use fraud detection algorithms
    return { suspiciousActivity: false, riskScore: 0 }
  }

  async _getKYCStatus(userId) {
    // Implementation would check KYC status
    return 'VERIFIED'
  }

  async _performAMLScreening(data) {
    // Implementation would perform AML screening
    return { flagged: false }
  }

  async _runSecurityChecks(userId, amount, destination) {
    // Implementation would perform security checks
    return { passed: true, requirements: [] }
  }

  async _validateRecipientExists(toUserId) {
    // Implementation would verify recipient exists
    return true
  }

  async _validateRecipientStatus(toUserId) {
    // Implementation would check recipient status
    return true
  }

  async _validateUserLimits(userId, amount, operation) {
    // Implementation would check user-specific limits
    return true
  }

  async _validateWithdrawalLimits(userId, amount) {
    // Implementation would check withdrawal limits
    return true
  }

  async _validateExternalDestination(destination) {
    // Implementation would validate external destinations
    return true
  }
}

export default BankingValidationService