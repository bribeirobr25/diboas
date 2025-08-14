/**
 * Crypto Service for Secure Token Storage
 * Provides encryption/decryption for sensitive auth data
 */

import { getCredentials, getCurrentEnvironment, isProduction } from '../../config/environments.js'
import logger from '../../utils/logger.js'

class CryptoService {
  constructor() {
    this.algorithm = 'AES-GCM'
    this.keyLength = 256
    this.ivLength = 16
    this.saltLength = 32
    this.tagLength = 128
    this.pbkdf2Iterations = 100000
    
    // Cache derived keys for performance
    this.keyCache = new Map()
    this.maxCacheSize = 10
  }

  /**
   * Get or derive encryption key
   */
  async getOrDeriveKey(password, salt) {
    const cacheKey = `${password}:${salt}`
    
    if (this.keyCache.has(cacheKey)) {
      return this.keyCache.get(cacheKey)
    }
    
    const key = await this.deriveKey(password, salt)
    
    // Manage cache size
    if (this.keyCache.size >= this.maxCacheSize) {
      const firstKey = this.keyCache.keys().next().value
      this.keyCache.delete(firstKey)
    }
    
    this.keyCache.set(cacheKey, key)
    return key
  }

  /**
   * Derive key from password and salt
   */
  async deriveKey(password, salt) {
    const encoder = new TextEncoder()
    const passwordBuffer = encoder.encode(password)
    
    // Import password as key material
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      passwordBuffer,
      'PBKDF2',
      false,
      ['deriveBits', 'deriveKey']
    )
    
    // Derive key using PBKDF2
    const key = await crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: salt,
        iterations: this.pbkdf2Iterations,
        hash: 'SHA-256'
      },
      keyMaterial,
      { name: this.algorithm, length: this.keyLength },
      false,
      ['encrypt', 'decrypt']
    )
    
    return key
  }

  /**
   * Generate random bytes
   */
  generateRandomBytes(length) {
    return crypto.getRandomValues(new Uint8Array(length))
  }

  /**
   * Get encryption password based on environment
   */
  getEncryptionPassword() {
    try {
      const credentials = getCredentials()
      const encryptionKey = credentials.encryptionKey
      
      if (!encryptionKey && !isProduction()) {
        // Use a development key if none provided
        logger.warn('Using default development encryption key')
        return 'diboas-dev-encryption-key-do-not-use-in-production'
      }
      
      if (!encryptionKey) {
        throw new Error('Encryption key not configured')
      }
      
      // Add environment-specific suffix for additional security
      const environment = getCurrentEnvironment()
      return `${encryptionKey}:${environment}`
    } catch (error) {
      if (!isProduction()) {
        return 'diboas-dev-encryption-key-do-not-use-in-production'
      }
      throw error
    }
  }

  /**
   * Encrypt data
   */
  async encrypt(plaintext) {
    try {
      if (!plaintext) return null
      
      const encoder = new TextEncoder()
      const data = encoder.encode(plaintext)
      
      // Generate random salt and IV
      const salt = this.generateRandomBytes(this.saltLength)
      const iv = this.generateRandomBytes(this.ivLength)
      
      // Get encryption key
      const password = this.getEncryptionPassword()
      const key = await this.getOrDeriveKey(password, salt)
      
      // Encrypt data
      const encrypted = await crypto.subtle.encrypt(
        {
          name: this.algorithm,
          iv: iv,
          tagLength: this.tagLength
        },
        key,
        data
      )
      
      // Combine salt, IV, and encrypted data
      const encryptedArray = new Uint8Array(encrypted)
      const combined = new Uint8Array(salt.length + iv.length + encryptedArray.length)
      combined.set(salt, 0)
      combined.set(iv, salt.length)
      combined.set(encryptedArray, salt.length + iv.length)
      
      // Convert to base64 for storage
      const base64 = btoa(String.fromCharCode(...combined))
      return base64
    } catch (error) {
      logger.error('Encryption failed:', error)
      throw new Error('Failed to encrypt data')
    }
  }

  /**
   * Decrypt data
   */
  async decrypt(encryptedBase64) {
    try {
      if (!encryptedBase64) return null
      
      // Convert from base64
      const combined = Uint8Array.from(atob(encryptedBase64), c => c.charCodeAt(0))
      
      // Extract salt, IV, and encrypted data
      const salt = combined.slice(0, this.saltLength)
      const iv = combined.slice(this.saltLength, this.saltLength + this.ivLength)
      const encrypted = combined.slice(this.saltLength + this.ivLength)
      
      // Get decryption key
      const password = this.getEncryptionPassword()
      const key = await this.getOrDeriveKey(password, salt)
      
      // Decrypt data
      const decrypted = await crypto.subtle.decrypt(
        {
          name: this.algorithm,
          iv: iv,
          tagLength: this.tagLength
        },
        key,
        encrypted
      )
      
      // Convert to string
      const decoder = new TextDecoder()
      const plaintext = decoder.decode(decrypted)
      return plaintext
    } catch (error) {
      logger.error('Decryption failed:', error)
      throw new Error('Failed to decrypt data')
    }
  }

  /**
   * Hash data (for non-reversible storage)
   */
  async hash(data) {
    try {
      const encoder = new TextEncoder()
      const dataBuffer = encoder.encode(data)
      
      const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer)
      const hashArray = Array.from(new Uint8Array(hashBuffer))
      const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
      
      return hashHex
    } catch (error) {
      logger.error('Hashing failed:', error)
      throw new Error('Failed to hash data')
    }
  }

  /**
   * Generate secure random token
   */
  generateSecureToken(length = 32) {
    const bytes = this.generateRandomBytes(length)
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
    let token = ''
    
    for (let i = 0; i < bytes.length; i++) {
      token += chars[bytes[i] % chars.length]
    }
    
    return token
  }

  /**
   * Clear key cache
   */
  clearCache() {
    this.keyCache.clear()
  }

  /**
   * Verify data integrity using HMAC
   */
  async sign(data, secret) {
    try {
      const encoder = new TextEncoder()
      const dataBuffer = encoder.encode(data)
      const secretBuffer = encoder.encode(secret || this.getEncryptionPassword())
      
      // Import secret key
      const key = await crypto.subtle.importKey(
        'raw',
        secretBuffer,
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
      )
      
      // Sign data
      const signature = await crypto.subtle.sign('HMAC', key, dataBuffer)
      
      // Convert to hex
      const signatureArray = Array.from(new Uint8Array(signature))
      const signatureHex = signatureArray.map(b => b.toString(16).padStart(2, '0')).join('')
      
      return signatureHex
    } catch (error) {
      logger.error('Signing failed:', error)
      throw new Error('Failed to sign data')
    }
  }

  /**
   * Verify signature
   */
  async verify(data, signature, secret) {
    try {
      const expectedSignature = await this.sign(data, secret)
      return signature === expectedSignature
    } catch (error) {
      logger.error('Verification failed:', error)
      return false
    }
  }
}

// Create singleton instance
const cryptoService = new CryptoService()

export default cryptoService
export { CryptoService }