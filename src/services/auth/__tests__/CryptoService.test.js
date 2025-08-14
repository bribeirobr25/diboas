/**
 * Crypto Service Tests
 * Tests the encryption and decryption functionality for secure token storage
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { CryptoService } from '../CryptoService.js'

// Mock Web Crypto API
const mockCrypto = {
  subtle: {
    importKey: vi.fn(),
    deriveKey: vi.fn(),
    encrypt: vi.fn(),
    decrypt: vi.fn(),
    digest: vi.fn(),
    sign: vi.fn()
  },
  getRandomValues: vi.fn()
}

// Mock environment functions
vi.mock('../../config/environments.js', () => ({
  getCredentials: vi.fn(() => ({
    encryptionKey: 'test-encryption-key-for-testing'
  })),
  getCurrentEnvironment: vi.fn(() => 'development'),
  isProduction: vi.fn(() => false)
}))

describe('CryptoService', () => {
  let cryptoService
  let mockArrayBuffer
  let mockUint8Array

  beforeEach(() => {
    // Mock global crypto
    vi.stubGlobal('crypto', mockCrypto)
    
    // Mock TextEncoder/TextDecoder
    const mockTextEncoder = vi.fn().mockImplementation(() => ({
      encode: vi.fn((text) => new Uint8Array(Buffer.from(text, 'utf8')))
    }))
    const mockTextDecoder = vi.fn().mockImplementation(() => ({
      decode: vi.fn((buffer) => Buffer.from(buffer).toString('utf8'))
    }))
    
    vi.stubGlobal('TextEncoder', mockTextEncoder)
    vi.stubGlobal('TextDecoder', mockTextDecoder)
    
    // Mock btoa/atob
    vi.stubGlobal('btoa', vi.fn((str) => Buffer.from(str, 'binary').toString('base64')))
    vi.stubGlobal('atob', vi.fn((b64) => Buffer.from(b64, 'base64').toString('binary')))
    
    // Create test data
    mockArrayBuffer = new ArrayBuffer(32)
    mockUint8Array = new Uint8Array(32)
    mockUint8Array.fill(42) // Fill with test data
    
    // Mock crypto methods
    mockCrypto.getRandomValues.mockImplementation((array) => {
      array.fill(42)
      return array
    })
    
    mockCrypto.subtle.importKey.mockResolvedValue('mock-key-material')
    mockCrypto.subtle.deriveKey.mockResolvedValue('mock-derived-key')
    mockCrypto.subtle.encrypt.mockResolvedValue(mockArrayBuffer)
    mockCrypto.subtle.decrypt.mockResolvedValue(new ArrayBuffer(16))
    mockCrypto.subtle.digest.mockResolvedValue(mockArrayBuffer)
    mockCrypto.subtle.sign.mockResolvedValue(mockArrayBuffer)
    
    cryptoService = new CryptoService()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  describe('Key Derivation', () => {
    it('should derive key from password and salt', async () => {
      const password = 'test-password'
      const salt = new Uint8Array(32)
      
      const key = await cryptoService.deriveKey(password, salt)
      
      expect(mockCrypto.subtle.importKey).toHaveBeenCalledWith(
        'raw',
        expect.any(Uint8Array),
        'PBKDF2',
        false,
        ['deriveBits', 'deriveKey']
      )
      
      expect(mockCrypto.subtle.deriveKey).toHaveBeenCalledWith(
        {
          name: 'PBKDF2',
          salt: salt,
          iterations: 100000,
          hash: 'SHA-256'
        },
        'mock-key-material',
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
      )
      
      expect(key).toBe('mock-derived-key')
    })

    it('should cache derived keys for performance', async () => {
      const password = 'test-password'
      const salt = new Uint8Array(32)
      
      // Call twice with same parameters
      await cryptoService.getOrDeriveKey(password, salt)
      await cryptoService.getOrDeriveKey(password, salt)
      
      // Should only derive once due to caching
      expect(mockCrypto.subtle.deriveKey).toHaveBeenCalledTimes(1)
    })

    it('should manage cache size properly', async () => {
      const password = 'test-password'
      
      // Fill cache beyond max size
      for (let i = 0; i < 15; i++) {
        const salt = new Uint8Array(32)
        salt[0] = i // Make each salt unique
        await cryptoService.getOrDeriveKey(password, salt)
      }
      
      // Should have called deriveKey for each unique combination
      expect(mockCrypto.subtle.deriveKey).toHaveBeenCalledTimes(15)
      
      // Cache should be limited to maxCacheSize
      expect(cryptoService.keyCache.size).toBeLessThanOrEqual(10)
    })
  })

  describe('Random Bytes Generation', () => {
    it('should generate random bytes of specified length', () => {
      const length = 16
      const randomBytes = cryptoService.generateRandomBytes(length)
      
      expect(mockCrypto.getRandomValues).toHaveBeenCalledWith(expect.any(Uint8Array))
      expect(randomBytes).toBeInstanceOf(Uint8Array)
      expect(randomBytes.length).toBe(length)
    })
  })

  describe('Encryption', () => {
    it('should encrypt plaintext successfully', async () => {
      const plaintext = 'sensitive data to encrypt'
      
      const result = await cryptoService.encrypt(plaintext)
      
      expect(result).toEqual(expect.any(String))
      expect(mockCrypto.subtle.encrypt).toHaveBeenCalledWith(
        {
          name: 'AES-GCM',
          iv: expect.any(Uint8Array),
          tagLength: 128
        },
        'mock-derived-key',
        expect.any(Uint8Array)
      )
    })

    it('should handle null input', async () => {
      const result = await cryptoService.encrypt(null)
      
      expect(result).toBe(null)
      expect(mockCrypto.subtle.encrypt).not.toHaveBeenCalled()
    })

    it('should handle empty string', async () => {
      const result = await cryptoService.encrypt('')
      
      expect(result).toBe(null)
      expect(mockCrypto.subtle.encrypt).not.toHaveBeenCalled()
    })

    it('should handle encryption errors', async () => {
      mockCrypto.subtle.encrypt.mockRejectedValue(new Error('Encryption failed'))
      
      await expect(cryptoService.encrypt('test')).rejects.toThrow('Failed to encrypt data')
    })
  })

  describe('Decryption', () => {
    it('should decrypt encrypted data successfully', async () => {
      // Create a mock base64 encoded encrypted data
      const salt = new Uint8Array(32)
      const iv = new Uint8Array(16)
      const encrypted = new Uint8Array(16)
      const combined = new Uint8Array(64) // salt + iv + encrypted
      combined.set(salt, 0)
      combined.set(iv, 32)
      combined.set(encrypted, 48)
      
      const base64Data = btoa(String.fromCharCode(...combined))
      
      // Mock successful decryption
      const mockDecrypted = new ArrayBuffer(16)
      new Uint8Array(mockDecrypted).set([116, 101, 115, 116]) // 'test' in bytes
      mockCrypto.subtle.decrypt.mockResolvedValue(mockDecrypted)
      
      const result = await cryptoService.decrypt(base64Data)
      
      expect(mockCrypto.subtle.decrypt).toHaveBeenCalledWith(
        {
          name: 'AES-GCM',
          iv: expect.any(Uint8Array),
          tagLength: 128
        },
        'mock-derived-key',
        expect.any(Uint8Array)
      )
      expect(result).toEqual(expect.any(String))
    })

    it('should handle null input', async () => {
      const result = await cryptoService.decrypt(null)
      
      expect(result).toBe(null)
      expect(mockCrypto.subtle.decrypt).not.toHaveBeenCalled()
    })

    it('should handle decryption errors', async () => {
      mockCrypto.subtle.decrypt.mockRejectedValue(new Error('Decryption failed'))
      
      const mockData = btoa('invalid-encrypted-data')
      
      await expect(cryptoService.decrypt(mockData)).rejects.toThrow('Failed to decrypt data')
    })
  })

  describe('Hashing', () => {
    it('should hash data successfully', async () => {
      const data = 'data to hash'
      
      // Mock hash result
      const mockHashBuffer = new ArrayBuffer(32)
      const mockHashArray = new Uint8Array(mockHashBuffer)
      mockHashArray.fill(255) // Fill with test data for consistent hex output
      
      mockCrypto.subtle.digest.mockResolvedValue(mockHashBuffer)
      
      const result = await cryptoService.hash(data)
      
      expect(mockCrypto.subtle.digest).toHaveBeenCalledWith('SHA-256', expect.any(Uint8Array))
      expect(result).toEqual(expect.any(String))
      expect(result).toMatch(/^[a-f0-9]{64}$/) // Should be 64 character hex string
    })

    it('should handle hashing errors', async () => {
      mockCrypto.subtle.digest.mockRejectedValue(new Error('Hash failed'))
      
      await expect(cryptoService.hash('test')).rejects.toThrow('Failed to hash data')
    })
  })

  describe('Secure Token Generation', () => {
    it('should generate secure token of specified length', () => {
      const length = 32
      const token = cryptoService.generateSecureToken(length)
      
      expect(token).toEqual(expect.any(String))
      expect(token.length).toBe(length)
      expect(token).toMatch(/^[A-Za-z0-9_-]+$/) // Should only contain valid characters
    })

    it('should generate secure token with default length', () => {
      const token = cryptoService.generateSecureToken()
      
      expect(token).toEqual(expect.any(String))
      expect(token.length).toBe(32) // Default length
    })

    it('should generate different tokens on multiple calls', () => {
      const token1 = cryptoService.generateSecureToken()
      const token2 = cryptoService.generateSecureToken()
      
      expect(token1).not.toBe(token2)
    })
  })

  describe('HMAC Signing', () => {
    it('should sign data successfully', async () => {
      const data = 'data to sign'
      const secret = 'signing-secret'
      
      const mockSignature = new ArrayBuffer(32)
      new Uint8Array(mockSignature).fill(128) // Fill with test data
      
      mockCrypto.subtle.importKey.mockResolvedValue('mock-hmac-key')
      mockCrypto.subtle.sign.mockResolvedValue(mockSignature)
      
      const signature = await cryptoService.sign(data, secret)
      
      expect(mockCrypto.subtle.importKey).toHaveBeenCalledWith(
        'raw',
        expect.any(Uint8Array),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
      )
      
      expect(mockCrypto.subtle.sign).toHaveBeenCalledWith(
        'HMAC',
        'mock-hmac-key',
        expect.any(Uint8Array)
      )
      
      expect(signature).toEqual(expect.any(String))
      expect(signature).toMatch(/^[a-f0-9]{64}$/) // Should be hex string
    })

    it('should handle signing errors', async () => {
      mockCrypto.subtle.sign.mockRejectedValue(new Error('Signing failed'))
      
      await expect(cryptoService.sign('test', 'secret')).rejects.toThrow('Failed to sign data')
    })
  })

  describe('Signature Verification', () => {
    it('should verify valid signature', async () => {
      const data = 'data to verify'
      const signature = 'valid-signature'
      const secret = 'signing-secret'
      
      // Mock sign to return the expected signature
      vi.spyOn(cryptoService, 'sign').mockResolvedValue(signature)
      
      const isValid = await cryptoService.verify(data, signature, secret)
      
      expect(isValid).toBe(true)
      expect(cryptoService.sign).toHaveBeenCalledWith(data, secret)
    })

    it('should reject invalid signature', async () => {
      const data = 'data to verify'
      const signature = 'invalid-signature'
      const secret = 'signing-secret'
      
      // Mock sign to return a different signature
      vi.spyOn(cryptoService, 'sign').mockResolvedValue('different-signature')
      
      const isValid = await cryptoService.verify(data, signature, secret)
      
      expect(isValid).toBe(false)
    })

    it('should handle verification errors', async () => {
      vi.spyOn(cryptoService, 'sign').mockRejectedValue(new Error('Signing failed'))
      
      const isValid = await cryptoService.verify('data', 'signature', 'secret')
      
      expect(isValid).toBe(false)
    })
  })

  describe('Environment Integration', () => {
    it('should use environment-specific encryption password', () => {
      const password = cryptoService.getEncryptionPassword()
      
      expect(password).toBe('test-encryption-key-for-testing:development')
    })

    it('should use fallback password in development when credentials missing', () => {
      const { getCredentials } = vi.mocked(await import('../../config/environments.js'))
      getCredentials.mockImplementation(() => {
        throw new Error('Missing credentials')
      })
      
      const password = cryptoService.getEncryptionPassword()
      
      expect(password).toBe('diboas-dev-encryption-key-do-not-use-in-production')
    })
  })

  describe('Cache Management', () => {
    it('should clear key cache', async () => {
      // Add some keys to cache
      await cryptoService.getOrDeriveKey('password1', new Uint8Array(32))
      await cryptoService.getOrDeriveKey('password2', new Uint8Array(32))
      
      expect(cryptoService.keyCache.size).toBeGreaterThan(0)
      
      cryptoService.clearCache()
      
      expect(cryptoService.keyCache.size).toBe(0)
    })
  })

  describe('Error Resilience', () => {
    it('should handle corrupt base64 data gracefully', async () => {
      const invalidBase64 = 'not-valid-base64!'
      
      await expect(cryptoService.decrypt(invalidBase64)).rejects.toThrow('Failed to decrypt data')
    })

    it('should handle insufficient encrypted data length', async () => {
      // Create data shorter than expected salt + iv + encrypted
      const shortData = new Uint8Array(10)
      const base64Data = btoa(String.fromCharCode(...shortData))
      
      await expect(cryptoService.decrypt(base64Data)).rejects.toThrow('Failed to decrypt data')
    })

    it('should handle crypto API unavailability', async () => {
      mockCrypto.subtle.encrypt.mockImplementation(() => {
        throw new Error('crypto.subtle not available')
      })
      
      await expect(cryptoService.encrypt('test')).rejects.toThrow('Failed to encrypt data')
    })
  })
})