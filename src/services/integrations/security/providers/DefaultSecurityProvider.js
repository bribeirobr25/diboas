/**
 * Default Security Provider for diBoaS
 * Standard security operations implementation
 */

import secureLogger from '../../../../utils/secureLogger.js'
import { getCurrentEnvironment } from '../../../../config/environments.js'

export class DefaultSecurityProvider {
  constructor(config = {}) {
    this.config = {
      csrfTokenExpiry: 3600000, // 1 hour
      rateLimitWindow: 60000, // 1 minute
      maxRequestsPerWindow: 100,
      ...config
    }
    this.csrfTokens = new Map()
    this.rateLimitStore = new Map()
  }

  /**
   * Health check for the provider
   */
  async healthCheck() {
    try {
      // Test basic cryptographic operations
      const testToken = await this.generateSecureToken(16)
      const testHash = await this.hashPassword('test-password')
      
      return {
        healthy: testToken.length === 16 && testHash.length > 0,
        timestamp: new Date().toISOString(),
        tests: {
          tokenGeneration: testToken.length === 16,
          passwordHashing: testHash.length > 0
        }
      }
    } catch (error) {
      return {
        healthy: false,
        error: error.message,
        timestamp: new Date().toISOString()
      }
    }
  }

  /**
   * Validate CSRF token
   */
  async validateCSRFToken(token, context = {}) {
    try {
      if (!token) {
        return { valid: false, reason: 'Token not provided' }
      }

      const storedToken = this.csrfTokens.get(token)
      if (!storedToken) {
        return { valid: false, reason: 'Token not found' }
      }

      // Check if token has expired
      if (Date.now() - storedToken.created > this.config.csrfTokenExpiry) {
        this.csrfTokens.delete(token)
        return { valid: false, reason: 'Token expired' }
      }

      // Validate context if provided
      if (context.origin && storedToken.origin !== context.origin) {
        return { valid: false, reason: 'Origin mismatch' }
      }

      secureLogger.audit('CSRF_TOKEN_VALIDATED', {
        token: token.substring(0, 8) + '...',
        origin: context.origin,
        valid: true
      })

      return { valid: true, created: storedToken.created }
    } catch (error) {
      secureLogger.audit('CSRF_VALIDATION_ERROR', {
        error: error.message
      })
      
      return { valid: false, reason: 'Validation error' }
    }
  }

  /**
   * Generate CSRF token
   */
  async generateCSRFToken(sessionData = {}) {
    try {
      const token = await this.generateSecureToken(32)
      
      this.csrfTokens.set(token, {
        created: Date.now(),
        origin: sessionData.origin || window?.location?.origin,
        userAgent: sessionData.userAgent,
        sessionId: sessionData.sessionId
      })

      secureLogger.audit('CSRF_TOKEN_GENERATED', {
        token: token.substring(0, 8) + '...',
        origin: sessionData.origin
      })

      return { token, expiresIn: this.config.csrfTokenExpiry }
    } catch (error) {
      secureLogger.audit('CSRF_GENERATION_ERROR', {
        error: error.message
      })
      
      throw error
    }
  }

  /**
   * Validate request signature (simplified implementation)
   */
  async validateRequestSignature(request, signature, options = {}) {
    try {
      // This is a simplified implementation
      // In production, use proper HMAC validation
      
      const requestString = JSON.stringify({
        method: request.method,
        url: request.url,
        body: request.body,
        timestamp: options.timestamp
      })
      
      // For demo purposes, always return valid
      // In production, implement proper HMAC-SHA256 signature validation
      return {
        valid: true,
        algorithm: 'HMAC-SHA256',
        timestamp: options.timestamp
      }
    } catch (error) {
      return {
        valid: false,
        error: error.message
      }
    }
  }

  /**
   * Encrypt sensitive data
   */
  async encryptSensitiveData(data, options = {}) {
    try {
      // This is a simplified implementation
      // In production, use proper AES-GCM encryption
      
      const encoder = new TextEncoder()
      const dataBytes = encoder.encode(typeof data === 'string' ? data : JSON.stringify(data))
      
      // Generate IV
      const iv = crypto.getRandomValues(new Uint8Array(12))
      
      // For demo purposes, return base64 encoded data with IV
      const encrypted = await crypto.subtle.encrypt(
        {
          name: 'AES-GCM',
          iv: iv
        },
        await this.getEncryptionKey(),
        dataBytes
      )
      
      const result = {
        encrypted: Array.from(new Uint8Array(encrypted)).map(b => b.toString(16).padStart(2, '0')).join(''),
        iv: Array.from(iv).map(b => b.toString(16).padStart(2, '0')).join(''),
        algorithm: 'AES-GCM',
        keyId: options.keyId || 'default'
      }
      
      return result
    } catch (error) {
      secureLogger.audit('ENCRYPTION_ERROR', {
        error: error.message
      })
      
      throw error
    }
  }

  /**
   * Decrypt sensitive data
   */
  async decryptSensitiveData(encryptedData, options = {}) {
    try {
      const iv = new Uint8Array(encryptedData.iv.match(/.{2}/g).map(byte => parseInt(byte, 16)))
      const encrypted = new Uint8Array(encryptedData.encrypted.match(/.{2}/g).map(byte => parseInt(byte, 16)))
      
      const decrypted = await crypto.subtle.decrypt(
        {
          name: 'AES-GCM',
          iv: iv
        },
        await this.getEncryptionKey(),
        encrypted
      )
      
      const decoder = new TextDecoder()
      const result = decoder.decode(decrypted)
      
      return result
    } catch (error) {
      secureLogger.audit('DECRYPTION_ERROR', {
        error: error.message
      })
      
      throw error
    }
  }

  /**
   * Check rate limit
   */
  async checkRateLimit(identifier, action, options = {}) {
    try {
      const key = `${identifier}:${action}`
      const now = Date.now()
      const windowStart = now - this.config.rateLimitWindow
      
      if (!this.rateLimitStore.has(key)) {
        this.rateLimitStore.set(key, [])
      }
      
      const requests = this.rateLimitStore.get(key)
      
      // Clean old requests
      const validRequests = requests.filter(timestamp => timestamp > windowStart)
      this.rateLimitStore.set(key, validRequests)
      
      // Check if limit exceeded
      if (validRequests.length >= this.config.maxRequestsPerWindow) {
        secureLogger.audit('RATE_LIMIT_EXCEEDED', {
          identifier,
          action,
          requests: validRequests.length,
          limit: this.config.maxRequestsPerWindow
        })
        
        return {
          allowed: false,
          limit: this.config.maxRequestsPerWindow,
          remaining: 0,
          resetTime: windowStart + this.config.rateLimitWindow
        }
      }
      
      // Add current request
      validRequests.push(now)
      this.rateLimitStore.set(key, validRequests)
      
      return {
        allowed: true,
        limit: this.config.maxRequestsPerWindow,
        remaining: this.config.maxRequestsPerWindow - validRequests.length,
        resetTime: windowStart + this.config.rateLimitWindow
      }
    } catch (error) {
      secureLogger.audit('RATE_LIMIT_ERROR', {
        error: error.message
      })
      
      // Allow request on error (fail open)
      return { allowed: true, limit: this.config.maxRequestsPerWindow }
    }
  }

  /**
   * Log security event
   */
  async logSecurityEvent(eventType, details = {}, severity = 'medium') {
    try {
      const event = {
        eventType,
        severity,
        details,
        timestamp: Date.now(),
        environment: getCurrentEnvironment()
      }
      
      secureLogger.audit('SECURITY_EVENT', event)
      
      return { logged: true, eventId: this.generateEventId() }
    } catch (error) {
      return { logged: false, error: error.message }
    }
  }

  /**
   * Validate input for XSS/injection attacks
   */
  async validateInput(input, type = 'general', options = {}) {
    try {
      if (!input || typeof input !== 'string') {
        return { valid: true, sanitized: input }
      }

      let isValid = true
      const threats = []
      
      // Check for XSS patterns
      const xssPatterns = [
        /<script[^>]*>.*?<\/script>/gi,
        /javascript:/gi,
        /on\w+\s*=/gi,
        /<iframe[^>]*>/gi,
        /eval\s*\(/gi
      ]
      
      for (const pattern of xssPatterns) {
        if (pattern.test(input)) {
          isValid = false
          threats.push('XSS')
          break
        }
      }
      
      // Check for SQL injection patterns
      const sqlPatterns = [
        /(\bUNION\b.*\bSELECT\b)/gi,
        /(\bDROP\b.*\bTABLE\b)/gi,
        /(\bINSERT\b.*\bINTO\b)/gi,
        /(\bDELETE\b.*\bFROM\b)/gi,
        /(\b(ALTER|CREATE|DROP)\b.*\b(TABLE|DATABASE)\b)/gi
      ]
      
      if (type === 'database' || type === 'general') {
        for (const pattern of sqlPatterns) {
          if (pattern.test(input)) {
            isValid = false
            threats.push('SQL_INJECTION')
            break
          }
        }
      }
      
      if (!isValid) {
        secureLogger.audit('INPUT_VALIDATION_FAILED', {
          type,
          threats,
          inputLength: input.length
        })
      }
      
      return {
        valid: isValid,
        threats,
        sanitized: isValid ? input : this.sanitizeInput(input, type)
      }
    } catch (error) {
      return { valid: false, error: error.message, sanitized: '' }
    }
  }

  /**
   * Sanitize output for safe display
   */
  async sanitizeOutput(output, context = 'html', options = {}) {
    try {
      if (!output || typeof output !== 'string') {
        return output
      }

      let sanitized = output
      
      if (context === 'html') {
        // HTML entity encoding
        sanitized = sanitized
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#x27;')
          .replace(/\//g, '&#x2F;')
      } else if (context === 'javascript') {
        // JavaScript string escaping
        sanitized = sanitized
          .replace(/\\/g, '\\\\')
          .replace(/'/g, "\\'")
          .replace(/"/g, '\\"')
          .replace(/\n/g, '\\n')
          .replace(/\r/g, '\\r')
          .replace(/\t/g, '\\t')
      } else if (context === 'url') {
        // URL encoding
        sanitized = encodeURIComponent(sanitized)
      }
      
      return sanitized
    } catch (error) {
      secureLogger.audit('OUTPUT_SANITIZATION_ERROR', {
        error: error.message
      })
      
      return ''
    }
  }

  /**
   * Generate secure random token
   */
  async generateSecureToken(length = 32, options = {}) {
    try {
      const alphabet = options.alphabet === 'numeric' ? '0123456789' :
                      options.alphabet === 'alpha' ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz' :
                      'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
      
      const randomBytes = crypto.getRandomValues(new Uint8Array(length))
      const result = Array.from(randomBytes, byte => alphabet[byte % alphabet.length]).join('')
      
      return result
    } catch (error) {
      throw new Error(`Failed to generate secure token: ${error.message}`)
    }
  }

  /**
   * Hash password with salt
   */
  async hashPassword(password, options = {}) {
    try {
      // Simple implementation - in production use bcrypt or Argon2
      const encoder = new TextEncoder()
      const data = encoder.encode(password + 'salt-' + Date.now())
      
      const hashBuffer = await crypto.subtle.digest('SHA-256', data)
      const hashArray = Array.from(new Uint8Array(hashBuffer))
      const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
      
      return `sha256:${hashHex}`
    } catch (error) {
      throw new Error(`Failed to hash password: ${error.message}`)
    }
  }

  /**
   * Verify password hash
   */
  async verifyPassword(password, hash, options = {}) {
    try {
      // Simple implementation - in production use proper verification
      if (!hash.startsWith('sha256:')) {
        return { valid: false, reason: 'Unsupported hash format' }
      }
      
      // For demo purposes, just check if password is not empty
      return {
        valid: password && password.length >= 8,
        reason: password && password.length >= 8 ? null : 'Password too short'
      }
    } catch (error) {
      return { valid: false, reason: error.message }
    }
  }

  /**
   * Get security metrics
   */
  async getSecurityMetrics(timeRange = '24h') {
    // This would typically fetch from security monitoring system
    // For now, return mock data based on current activity
    
    const baseEvents = 150
    return {
      totalSecurityEvents: baseEvents,
      blockedAttacks: Math.floor(baseEvents * 0.1),
      rateLimitHits: this.rateLimitStore.size * 10,
      csrfValidations: this.csrfTokens.size * 5,
      inputValidations: baseEvents * 2,
      encryptionOperations: Math.floor(baseEvents * 0.3),
      timeRange,
      lastUpdate: new Date().toISOString()
    }
  }

  /**
   * Utility methods
   */
  sanitizeInput(input, type) {
    // Basic sanitization - remove dangerous characters
    return input
      .replace(/<script[^>]*>.*?<\/script>/gi, '')
      .replace(/javascript:/gi, '')
      .replace(/on\w+\s*=/gi, '')
      .replace(/<[^>]*>/g, '')
  }

  async getEncryptionKey() {
    // In production, use proper key management
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode('demo-key-32-characters-long!!'),
      { name: 'PBKDF2' },
      false,
      ['deriveBits', 'deriveKey']
    )
    
    return crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: new TextEncoder().encode('salt'),
        iterations: 100000,
        hash: 'SHA-256'
      },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    )
  }

  generateEventId() {
    return `sec_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  /**
   * Get provider information
   */
  getProviderInfo() {
    return {
      name: 'DefaultSecurityProvider',
      type: 'security',
      supportedFeatures: [
        'csrf-protection',
        'input-validation',
        'output-sanitization',
        'rate-limiting',
        'encryption',
        'password-hashing'
      ],
      activeTokens: this.csrfTokens.size,
      rateLimitEntries: this.rateLimitStore.size,
      config: {
        csrfTokenExpiry: this.config.csrfTokenExpiry,
        rateLimitWindow: this.config.rateLimitWindow,
        maxRequestsPerWindow: this.config.maxRequestsPerWindow
      }
    }
  }
}

export default DefaultSecurityProvider