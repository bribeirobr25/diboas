/**
 * Banking Security Service - Domain-Specific Security Controls
 * SECURITY: Comprehensive security measures for banking operations
 * PERFORMANCE: Optimized security checks with intelligent caching
 */

import CryptoJS from 'crypto-js'
import { SecurityError } from '../../shared/exceptions/SecurityError.js'
import secureLogger from '../../../utils/secureLogger.js'
import { checkAuthRateLimit } from '../../../utils/advancedRateLimiter.js'

export class BankingSecurityService {
  constructor() {
    this.encryptionKey = process.env.VITE_BANKING_ENCRYPTION_KEY || 'default-key-change-in-prod'
    this.maxMessageLength = 500
    this.suspiciousPatterns = [
      /money.?laund/i,
      /terror/i,
      /drug/i,
      /illegal/i
    ]
    
    // PERFORMANCE: Security check cache
    this.securityCache = new Map()
    this.cacheTimeout = 60000 // 1 minute for security checks
  }

  /**
   * Validate Add Money Command Security
   * SECURITY: Comprehensive input validation and sanitization
   */
  async validateAddMoneyCommand(command) {
    this._logSecurityCheck('ADD_MONEY_COMMAND_VALIDATION', command.userId)
    
    // Rate limiting check
    const rateLimitResult = await checkAuthRateLimit(command.userId, {
      operation: 'add_money',
      context: 'banking'
    })
    
    if (!rateLimitResult.allowed) {
      throw new SecurityError('Rate limit exceeded for add money operations')
    }
    
    // Input sanitization
    this._sanitizeCommand(command)
    
    // Validate command structure
    this._validateCommandStructure(command, [
      'userId', 'amount', 'currency', 'paymentMethod'
    ])
    
    // Check for injection attempts
    await this._detectInjectionAttempts(command)
    
    // IP geolocation check
    await this._validateRequestOrigin(command)
    
    return true
  }

  /**
   * Validate Send Money Command Security
   * SECURITY: P2P transfer security with enhanced fraud detection
   */
  async validateSendMoneyCommand(command) {
    this._logSecurityCheck('SEND_MONEY_COMMAND_VALIDATION', command.fromUserId)
    
    // Rate limiting for send operations
    const rateLimitResult = await checkAuthRateLimit(command.fromUserId, {
      operation: 'send_money',
      context: 'banking'
    })
    
    if (!rateLimitResult.allowed) {
      throw new SecurityError('Rate limit exceeded for send money operations')
    }
    
    // Sanitize inputs
    this._sanitizeCommand(command)
    
    // Validate required fields
    this._validateCommandStructure(command, [
      'fromUserId', 'toUserId', 'amount', 'currency'
    ])
    
    // Check message for suspicious content
    if (command.message) {
      this._validateMessage(command.message)
    }
    
    // Prevent circular transfers
    await this._detectCircularTransfers(command.fromUserId, command.toUserId)
    
    return true
  }

  /**
   * Validate Withdraw Command Security
   * SECURITY: External withdrawal security with enhanced validation
   */
  async validateWithdrawCommand(command) {
    this._logSecurityCheck('WITHDRAW_COMMAND_VALIDATION', command.userId)
    
    // Rate limiting for withdrawals
    const rateLimitResult = await checkAuthRateLimit(command.userId, {
      operation: 'withdraw_money',
      context: 'banking'
    })
    
    if (!rateLimitResult.allowed) {
      throw new SecurityError('Rate limit exceeded for withdrawal operations')
    }
    
    // Sanitize inputs
    this._sanitizeCommand(command)
    
    // Validate structure
    this._validateCommandStructure(command, [
      'userId', 'amount', 'currency', 'destination'
    ])
    
    // Enhanced validation for external destinations
    await this._validateExternalDestinationSecurity(command.destination)
    
    // Check for withdrawal pattern anomalies
    await this._detectWithdrawalAnomalies(command.userId, command.amount)
    
    return true
  }

  /**
   * Validate User Access
   * SECURITY: Comprehensive user authorization
   */
  async validateUserAccess(userId, operation = 'banking_access') {
    const cacheKey = `user_access_${userId}_${operation}`
    const cached = this._getFromSecurityCache(cacheKey)
    if (cached) return cached
    
    // Check user status
    const userStatus = await this._getUserSecurityStatus(userId)
    
    if (!userStatus.active) {
      throw new SecurityError('User account is inactive')
    }
    
    if (userStatus.suspended) {
      throw new SecurityError('User account is suspended')
    }
    
    if (userStatus.requiresTwoFactor && !userStatus.twoFactorVerified) {
      throw new SecurityError('Two-factor authentication required')
    }
    
    // Check for account restrictions
    if (userStatus.restrictions && userStatus.restrictions.includes(operation)) {
      throw new SecurityError(`Operation ${operation} is restricted for this user`)
    }
    
    this._setSecurityCache(cacheKey, true)
    return true
  }

  /**
   * Perform KYC Verification Check
   * SECURITY: Enhanced KYC validation for high-value transactions
   */
  async performKYCVerification(userId, amount) {
    this._logSecurityCheck('KYC_VERIFICATION', userId)
    
    const kycStatus = await this._getKYCStatus(userId)
    
    if (kycStatus.level === 'NONE') {
      throw new SecurityError('KYC verification required')
    }
    
    // Check if amount requires higher KYC level
    const requiredLevel = this._getRequiredKYCLevel(amount)
    
    if (!this._isKYCLevelSufficient(kycStatus.level, requiredLevel)) {
      throw new SecurityError(`Enhanced KYC verification required for this amount`)
    }
    
    // Verify KYC documents are not expired
    if (kycStatus.expiryDate && new Date(kycStatus.expiryDate) < new Date()) {
      throw new SecurityError('KYC verification has expired')
    }
    
    return true
  }

  /**
   * Sanitize Message Content
   * SECURITY: Content filtering and sanitization
   */
  sanitizeMessage(message) {
    if (!message) return ''
    
    // Length check
    if (message.length > this.maxMessageLength) {
      message = message.substring(0, this.maxMessageLength)
    }
    
    // Remove HTML tags
    message = message.replace(/<[^>]*>/g, '')
    
    // Remove suspicious content
    for (const pattern of this.suspiciousPatterns) {
      if (pattern.test(message)) {
        secureLogger.alert('SUSPICIOUS_MESSAGE_CONTENT', {
          pattern: pattern.toString(),
          originalMessage: message
        })
        
        // Replace with generic message
        return '[Message filtered for security]'
      }
    }
    
    // Basic XSS prevention
    message = message
      .replace(/javascript:/gi, '')
      .replace(/on\w+\s*=/gi, '')
      .replace(/<script/gi, '&lt;script')
    
    return message.trim()
  }

  /**
   * Encrypt External Destination
   * SECURITY: Encrypt sensitive destination information
   */
  encryptDestination(destination) {
    const sensitiveData = {
      type: destination.type,
      address: destination.address,
      accountNumber: destination.accountNumber,
      routingNumber: destination.routingNumber,
      timestamp: Date.now()
    }
    
    const encrypted = CryptoJS.AES.encrypt(
      JSON.stringify(sensitiveData),
      this.encryptionKey
    ).toString()
    
    return {
      encrypted: encrypted,
      type: destination.type // Keep type unencrypted for processing
    }
  }

  /**
   * Validate External Destination Security
   * SECURITY: Comprehensive external destination validation
   */
  async validateExternalDestination(destination) {
    this._logSecurityCheck('EXTERNAL_DESTINATION_VALIDATION', 'system')
    
    if (destination.type === 'crypto_wallet') {
      await this._validateCryptoAddress(destination.address, destination.network)
    } else if (destination.type === 'bank_account') {
      await this._validateBankAccount(destination)
    }
    
    // Check against blacklisted addresses/accounts
    await this._checkDestinationBlacklist(destination)
    
    // Verify destination hasn't been flagged
    await this._checkDestinationFlags(destination)
    
    return true
  }

  /**
   * Private Security Methods
   */
  _sanitizeCommand(command) {
    // Remove any unexpected properties
    const allowedProps = [
      'userId', 'fromUserId', 'toUserId', 'amount', 'currency',
      'paymentMethod', 'destination', 'message', 'metadata'
    ]
    
    Object.keys(command).forEach(key => {
      if (!allowedProps.includes(key)) {
        delete command[key]
      }
    })
    
    // Sanitize string values
    Object.keys(command).forEach(key => {
      if (typeof command[key] === 'string') {
        command[key] = command[key].trim()
        
        // Prevent code injection
        command[key] = command[key]
          .replace(/javascript:/gi, '')
          .replace(/data:/gi, '')
          .replace(/<script/gi, '&lt;script')
      }
    })
  }

  _validateCommandStructure(command, requiredFields) {
    for (const field of requiredFields) {
      if (!command.hasOwnProperty(field) || command[field] == null) {
        throw new SecurityError(`Required field missing: ${field}`)
      }
    }
    
    // Validate field types
    if (command.userId && typeof command.userId !== 'string') {
      throw new SecurityError('Invalid userId format')
    }
    
    if (command.amount && (typeof command.amount !== 'number' || command.amount <= 0)) {
      throw new SecurityError('Invalid amount format')
    }
    
    if (command.currency && typeof command.currency !== 'string') {
      throw new SecurityError('Invalid currency format')
    }
  }

  async _detectInjectionAttempts(command) {
    const injectionPatterns = [
      /[\'\";]/,  // SQL injection
      /\$\{/,     // Template injection
      /eval\(/,   // Code injection
      /<script/i, // XSS
      /union\s+select/i // SQL union
    ]
    
    const checkString = JSON.stringify(command)
    
    for (const pattern of injectionPatterns) {
      if (pattern.test(checkString)) {
        secureLogger.alert('INJECTION_ATTEMPT_DETECTED', {
          pattern: pattern.toString(),
          command: this._sanitizeForLog(command)
        })
        
        throw new SecurityError('Potentially malicious input detected')
      }
    }
  }

  _validateMessage(message) {
    if (message.length > this.maxMessageLength) {
      throw new SecurityError(`Message too long. Max ${this.maxMessageLength} characters`)
    }
    
    for (const pattern of this.suspiciousPatterns) {
      if (pattern.test(message)) {
        secureLogger.alert('SUSPICIOUS_MESSAGE_REJECTED', {
          pattern: pattern.toString()
        })
        
        throw new SecurityError('Message contains prohibited content')
      }
    }
  }

  async _detectCircularTransfers(fromUserId, toUserId) {
    // Check for rapid back-and-forth transfers
    const recentTransfers = await this._getRecentTransfers(fromUserId, toUserId)
    
    if (recentTransfers.circular && recentTransfers.count > 3) {
      secureLogger.alert('CIRCULAR_TRANSFER_DETECTED', {
        fromUserId,
        toUserId,
        count: recentTransfers.count
      })
      
      throw new SecurityError('Suspicious transfer pattern detected')
    }
  }

  async _detectWithdrawalAnomalies(userId, amount) {
    const patterns = await this._analyzeWithdrawalPatterns(userId, amount)
    
    if (patterns.anomalyScore > 0.8) {
      secureLogger.alert('WITHDRAWAL_ANOMALY_DETECTED', {
        userId,
        amount,
        anomalyScore: patterns.anomalyScore
      })
      
      throw new SecurityError('Unusual withdrawal pattern detected')
    }
  }

  async _validateCryptoAddress(address, network) {
    // Basic format validation for different networks
    const patterns = {
      bitcoin: /^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$/,
      ethereum: /^0x[a-fA-F0-9]{40}$/,
      solana: /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
    }
    
    const pattern = patterns[network?.toLowerCase()]
    if (pattern && !pattern.test(address)) {
      throw new SecurityError(`Invalid ${network} address format`)
    }
  }

  async _validateBankAccount(destination) {
    // Validate bank account format
    if (!destination.accountNumber || !destination.routingNumber) {
      throw new SecurityError('Bank account details incomplete')
    }
    
    // Basic format checks
    if (!/^\d{8,17}$/.test(destination.accountNumber)) {
      throw new SecurityError('Invalid account number format')
    }
    
    if (!/^\d{9}$/.test(destination.routingNumber)) {
      throw new SecurityError('Invalid routing number format')
    }
  }

  _getRequiredKYCLevel(amount) {
    if (amount.amount >= 50000) return 'ENHANCED'
    if (amount.amount >= 10000) return 'STANDARD'
    return 'BASIC'
  }

  _isKYCLevelSufficient(currentLevel, requiredLevel) {
    const levels = { 'BASIC': 1, 'STANDARD': 2, 'ENHANCED': 3 }
    return levels[currentLevel] >= levels[requiredLevel]
  }

  // Security cache methods
  _getFromSecurityCache(key) {
    const cached = this.securityCache.get(key)
    if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
      return cached.data
    }
    return null
  }

  _setSecurityCache(key, data) {
    this.securityCache.set(key, {
      data,
      timestamp: Date.now()
    })
  }

  _logSecurityCheck(operation, userId) {
    secureLogger.audit(`SECURITY_CHECK_${operation}`, {
      userId,
      timestamp: new Date().toISOString(),
      userAgent: typeof window !== 'undefined' ? window.navigator?.userAgent : 'server'
    })
  }

  _sanitizeForLog(data) {
    const sanitized = { ...data }
    delete sanitized.accountNumber
    delete sanitized.routingNumber
    delete sanitized.address
    return sanitized
  }

  // Placeholder methods for external integrations
  async _getUserSecurityStatus(userId) {
    return {
      active: true,
      suspended: false,
      requiresTwoFactor: false,
      twoFactorVerified: true,
      restrictions: []
    }
  }

  async _getKYCStatus(userId) {
    return {
      level: 'STANDARD',
      expiryDate: null
    }
  }

  async _validateRequestOrigin(command) {
    // Implementation would check IP geolocation
    return true
  }

  async _getRecentTransfers(fromUserId, toUserId) {
    return { circular: false, count: 0 }
  }

  async _analyzeWithdrawalPatterns(userId, amount) {
    return { anomalyScore: 0 }
  }

  async _checkDestinationBlacklist(destination) {
    // Implementation would check against blacklist
    return true
  }

  async _checkDestinationFlags(destination) {
    // Implementation would check for flags
    return true
  }

  async _validateExternalDestinationSecurity(destination) {
    // Additional security validation
    return true
  }
}

export default BankingSecurityService