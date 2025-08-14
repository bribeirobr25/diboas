/**
 * JWT Token Service Tests
 * Tests the JWT token management and cross-subdomain SSO functionality
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { jwtDecode } from 'jwt-decode'
import { JWTTokenService, TOKEN_CONFIG, STORAGE_KEYS } from '../JWTTokenService.js'
import CryptoService from '../CryptoService.js'

// Mock dependencies
vi.mock('jwt-decode')
vi.mock('../CryptoService.js')
vi.mock('../../config/environments.js', () => ({
  getApiConfig: vi.fn(() => ({
    authUrl: 'https://auth.diboas.com',
    baseUrl: 'https://api.diboas.com'
  })),
  getCurrentEnvironment: vi.fn(() => 'development'),
  isProduction: vi.fn(() => false)
}))

vi.mock('../../config/subdomains.js', () => ({
  detectCurrentSubdomain: vi.fn(() => 'dapp'),
  SUBDOMAINS: {
    WWW: 'www',
    DAPP: 'dapp',
    B2B: 'b2b'
  }
}))

describe('JWTTokenService', () => {
  let tokenService
  let mockLocalStorage
  let mockCrypto
  let mockFetch

  beforeEach(() => {
    // Mock localStorage
    mockLocalStorage = new Map()
    const localStorageMock = {
      getItem: vi.fn((key) => mockLocalStorage.get(key) || null),
      setItem: vi.fn((key, value) => mockLocalStorage.set(key, value)),
      removeItem: vi.fn((key) => mockLocalStorage.delete(key)),
      clear: vi.fn(() => mockLocalStorage.clear())
    }
    
    vi.stubGlobal('localStorage', localStorageMock)
    
    // Mock window
    vi.stubGlobal('window', {
      addEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
      location: { href: 'https://dapp.diboas.com' }
    })
    
    // Mock crypto service
    mockCrypto = {
      encrypt: vi.fn(async (data) => `encrypted_${data}`),
      decrypt: vi.fn(async (data) => data.replace('encrypted_', ''))
    }
    CryptoService.mockImplementation(() => mockCrypto)
    
    // Mock fetch
    mockFetch = vi.fn()
    vi.stubGlobal('fetch', mockFetch)
    
    // Mock Date.now for consistent testing
    vi.spyOn(Date, 'now').mockReturnValue(1640000000000) // Fixed timestamp
    
    tokenService = new JWTTokenService()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.clearAllMocks()
    mockLocalStorage.clear()
  })

  describe('Token Storage', () => {
    it('should store tokens securely', async () => {
      const mockAccessToken = 'access.token.here'
      const mockRefreshToken = 'refresh.token.here'
      const mockUserInfo = { id: '123', email: 'test@example.com' }
      
      const mockDecodedToken = {
        exp: Math.floor(Date.now() / 1000) + 900, // 15 minutes
        sessionId: 'session123',
        iss: 'diboas.com:development'
      }
      
      jwtDecode.mockReturnValue(mockDecodedToken)
      
      const result = await tokenService.storeTokens(
        mockAccessToken, 
        mockRefreshToken, 
        mockUserInfo
      )
      
      expect(result).toBe(true)
      expect(mockCrypto.encrypt).toHaveBeenCalledWith(mockAccessToken)
      expect(mockCrypto.encrypt).toHaveBeenCalledWith(mockRefreshToken)
      expect(localStorage.setItem).toHaveBeenCalledWith(
        STORAGE_KEYS.ACCESS_TOKEN, 
        `encrypted_${mockAccessToken}`
      )
      expect(localStorage.setItem).toHaveBeenCalledWith(
        STORAGE_KEYS.USER_INFO, 
        JSON.stringify(mockUserInfo)
      )
    })

    it('should handle storage errors gracefully', async () => {
      mockCrypto.encrypt.mockRejectedValue(new Error('Encryption failed'))
      
      const result = await tokenService.storeTokens('token', 'refresh')
      
      expect(result).toBe(false)
    })
  })

  describe('Token Retrieval', () => {
    it('should retrieve valid access token', async () => {
      const mockToken = 'access.token.here'
      const futureExpiry = Date.now() + (10 * 60 * 1000) // 10 minutes from now
      
      mockLocalStorage.set(STORAGE_KEYS.ACCESS_TOKEN, `encrypted_${mockToken}`)
      mockLocalStorage.set(STORAGE_KEYS.TOKEN_EXPIRY, futureExpiry.toString())
      
      const result = await tokenService.getAccessToken()
      
      expect(result).toBe(mockToken)
      expect(mockCrypto.decrypt).toHaveBeenCalledWith(`encrypted_${mockToken}`)
    })

    it('should refresh token when expiring', async () => {
      const oldToken = 'old.token.here'
      const newToken = 'new.token.here'
      const newRefreshToken = 'new.refresh.token'
      const nearExpiry = Date.now() + (2 * 60 * 1000) // 2 minutes (within refresh threshold)
      
      mockLocalStorage.set(STORAGE_KEYS.ACCESS_TOKEN, `encrypted_${oldToken}`)
      mockLocalStorage.set(STORAGE_KEYS.TOKEN_EXPIRY, nearExpiry.toString())
      mockLocalStorage.set(STORAGE_KEYS.REFRESH_TOKEN, `encrypted_refresh.token`)
      
      // Mock successful refresh
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          accessToken: newToken,
          refreshToken: newRefreshToken
        })
      })
      
      const mockDecodedToken = {
        exp: Math.floor((Date.now() + 15 * 60 * 1000) / 1000), // 15 minutes
        sessionId: 'session123',
        iss: 'diboas.com:development'
      }
      jwtDecode.mockReturnValue(mockDecodedToken)
      
      const result = await tokenService.getAccessToken()
      
      expect(mockFetch).toHaveBeenCalledWith(
        'https://auth.diboas.com/token/refresh',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ refreshToken: 'refresh.token' })
        })
      )
      expect(result).toBe(newToken)
    })

    it('should return null for missing token', async () => {
      const result = await tokenService.getAccessToken()
      
      expect(result).toBe(null)
    })
  })

  describe('Token Refresh', () => {
    beforeEach(() => {
      mockLocalStorage.set(STORAGE_KEYS.REFRESH_TOKEN, 'encrypted_refresh.token')
    })

    it('should refresh access token successfully', async () => {
      const newAccessToken = 'new.access.token'
      const newRefreshToken = 'new.refresh.token'
      
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          accessToken: newAccessToken,
          refreshToken: newRefreshToken
        })
      })
      
      const mockDecodedToken = {
        exp: Math.floor((Date.now() + 15 * 60 * 1000) / 1000),
        sessionId: 'session123',
        iss: 'diboas.com:development'
      }
      jwtDecode.mockReturnValue(mockDecodedToken)
      
      const result = await tokenService.refreshAccessToken()
      
      expect(result).toBe(newAccessToken)
      expect(mockFetch).toHaveBeenCalledWith(
        'https://auth.diboas.com/token/refresh',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json'
          })
        })
      )
    })

    it('should handle refresh failure', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 401
      })
      
      await expect(tokenService.refreshAccessToken()).rejects.toThrow('Token refresh failed: 401')
    })

    it('should prevent concurrent refresh attempts', async () => {
      const newToken = 'new.token'
      
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          accessToken: newToken,
          refreshToken: 'new.refresh'
        })
      })
      
      const mockDecodedToken = {
        exp: Math.floor((Date.now() + 15 * 60 * 1000) / 1000),
        sessionId: 'session123',
        iss: 'diboas.com:development'
      }
      jwtDecode.mockReturnValue(mockDecodedToken)
      
      // Start two concurrent refresh attempts
      const promise1 = tokenService.refreshAccessToken()
      const promise2 = tokenService.refreshAccessToken()
      
      const [result1, result2] = await Promise.all([promise1, promise2])
      
      // Both should return the same result
      expect(result1).toBe(newToken)
      expect(result2).toBe(newToken)
      
      // But fetch should only be called once
      expect(mockFetch).toHaveBeenCalledTimes(1)
    })
  })

  describe('Token Validation', () => {
    it('should validate valid token', async () => {
      const mockToken = 'valid.jwt.token'
      const mockDecoded = {
        exp: Math.floor(Date.now() / 1000) + 900, // 15 minutes from now
        nbf: Math.floor(Date.now() / 1000) - 60,  // 1 minute ago
        iss: 'diboas.com:development',
        aud: ['diboas.com'],
        jti: 'token-id-123'
      }
      
      jwtDecode.mockReturnValue(mockDecoded)
      
      const result = await tokenService.validateToken(mockToken)
      
      expect(result.valid).toBe(true)
      expect(result.decoded).toEqual(mockDecoded)
    })

    it('should reject expired token', async () => {
      const mockToken = 'expired.jwt.token'
      const mockDecoded = {
        exp: Math.floor(Date.now() / 1000) - 60, // 1 minute ago
        iss: 'diboas.com:development'
      }
      
      jwtDecode.mockReturnValue(mockDecoded)
      
      const result = await tokenService.validateToken(mockToken)
      
      expect(result.valid).toBe(false)
      expect(result.reason).toBe('Token expired')
    })

    it('should reject token with invalid issuer', async () => {
      const mockToken = 'invalid.issuer.token'
      const mockDecoded = {
        exp: Math.floor(Date.now() / 1000) + 900,
        iss: 'malicious.com'
      }
      
      jwtDecode.mockReturnValue(mockDecoded)
      
      const result = await tokenService.validateToken(mockToken)
      
      expect(result.valid).toBe(false)
      expect(result.reason).toBe('Invalid issuer')
    })

    it('should handle malformed tokens', async () => {
      jwtDecode.mockImplementation(() => {
        throw new Error('Invalid token format')
      })
      
      const result = await tokenService.validateToken('malformed.token')
      
      expect(result.valid).toBe(false)
      expect(result.reason).toBe('Invalid token format')
    })
  })

  describe('Authentication State', () => {
    it('should return true for authenticated user', async () => {
      const mockToken = 'valid.token'
      const futureExpiry = Date.now() + (10 * 60 * 1000)
      
      mockLocalStorage.set(STORAGE_KEYS.ACCESS_TOKEN, `encrypted_${mockToken}`)
      mockLocalStorage.set(STORAGE_KEYS.TOKEN_EXPIRY, futureExpiry.toString())
      
      const mockDecoded = {
        exp: Math.floor(Date.now() / 1000) + 900,
        iss: 'diboas.com:development'
      }
      jwtDecode.mockReturnValue(mockDecoded)
      
      const result = await tokenService.isAuthenticated()
      
      expect(result).toBe(true)
    })

    it('should return false for unauthenticated user', async () => {
      const result = await tokenService.isAuthenticated()
      
      expect(result).toBe(false)
    })
  })

  describe('User Info', () => {
    it('should return stored user info', () => {
      const mockUserInfo = { id: '123', email: 'test@example.com', name: 'Test User' }
      
      mockLocalStorage.set(STORAGE_KEYS.USER_INFO, JSON.stringify(mockUserInfo))
      
      const result = tokenService.getUserInfo()
      
      expect(result).toEqual(mockUserInfo)
    })

    it('should return null for missing user info', () => {
      const result = tokenService.getUserInfo()
      
      expect(result).toBe(null)
    })

    it('should handle corrupted user info', () => {
      mockLocalStorage.set(STORAGE_KEYS.USER_INFO, 'invalid-json')
      
      const result = tokenService.getUserInfo()
      
      expect(result).toBe(null)
    })
  })

  describe('Logout', () => {
    beforeEach(() => {
      mockLocalStorage.set(STORAGE_KEYS.ACCESS_TOKEN, 'encrypted_token')
      mockLocalStorage.set(STORAGE_KEYS.REFRESH_TOKEN, 'encrypted_refresh')
      mockLocalStorage.set(STORAGE_KEYS.SESSION_ID, 'session123')
      mockLocalStorage.set(STORAGE_KEYS.USER_INFO, '{"id":"123"}')
    })

    it('should clear all auth data', async () => {
      mockFetch.mockResolvedValue({ ok: true })
      
      const result = await tokenService.logout()
      
      expect(result).toBe(true)
      expect(mockLocalStorage.size).toBe(0)
    })

    it('should notify server about logout', async () => {
      mockFetch.mockResolvedValue({ ok: true })
      
      await tokenService.logout()
      
      expect(mockFetch).toHaveBeenCalledWith(
        'https://auth.diboas.com/logout',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ sessionId: 'session123' })
        })
      )
    })

    it('should handle server notification failure', async () => {
      mockFetch.mockRejectedValue(new Error('Network error'))
      
      const result = await tokenService.logout()
      
      // Should still succeed even if server notification fails
      expect(result).toBe(true)
      expect(mockLocalStorage.size).toBe(0)
    })
  })

  describe('Auth Headers', () => {
    it('should generate auth headers with valid token', async () => {
      const mockToken = 'valid.bearer.token'
      const futureExpiry = Date.now() + (10 * 60 * 1000)
      
      mockLocalStorage.set(STORAGE_KEYS.ACCESS_TOKEN, `encrypted_${mockToken}`)
      mockLocalStorage.set(STORAGE_KEYS.TOKEN_EXPIRY, futureExpiry.toString())
      mockLocalStorage.set(STORAGE_KEYS.SESSION_ID, 'session123')
      
      const headers = await tokenService.getAuthHeaders()
      
      expect(headers).toEqual({
        'Authorization': `Bearer ${mockToken}`,
        'X-Session-ID': 'session123'
      })
    })

    it('should return empty headers for unauthenticated user', async () => {
      const headers = await tokenService.getAuthHeaders()
      
      expect(headers).toEqual({})
    })
  })

  describe('Cross-Subdomain Session Validation', () => {
    it('should validate session successfully', async () => {
      const mockToken = 'valid.token'
      const futureExpiry = Date.now() + (10 * 60 * 1000)
      
      mockLocalStorage.set(STORAGE_KEYS.ACCESS_TOKEN, `encrypted_${mockToken}`)
      mockLocalStorage.set(STORAGE_KEYS.TOKEN_EXPIRY, futureExpiry.toString())
      mockLocalStorage.set(STORAGE_KEYS.SESSION_ID, 'session123')
      
      mockFetch.mockResolvedValue({ ok: true })
      
      const result = await tokenService.validateCrossSubdomainSession()
      
      expect(result).toBe(true)
      expect(mockFetch).toHaveBeenCalledWith(
        'https://auth.diboas.com/session/validate',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ sessionId: 'session123' })
        })
      )
    })

    it('should handle validation failure', async () => {
      mockLocalStorage.set(STORAGE_KEYS.SESSION_ID, 'invalid-session')
      mockFetch.mockResolvedValue({ ok: false })
      
      const result = await tokenService.validateCrossSubdomainSession()
      
      expect(result).toBe(false)
    })
  })

  describe('Event Handling', () => {
    it('should handle storage changes from other subdomains', () => {
      const mockEvent = {
        key: STORAGE_KEYS.SUBDOMAIN_SYNC,
        newValue: '1640000001000',
        oldValue: '1640000000000'
      }
      
      const reloadSpy = vi.spyOn(tokenService, 'reloadAuthState').mockImplementation(() => {})
      
      tokenService.handleStorageChange(mockEvent)
      
      expect(reloadSpy).toHaveBeenCalled()
    })

    it('should ignore non-auth storage changes', () => {
      const mockEvent = {
        key: 'some-other-key',
        newValue: 'value',
        oldValue: 'old-value'
      }
      
      const reloadSpy = vi.spyOn(tokenService, 'reloadAuthState').mockImplementation(() => {})
      
      tokenService.handleStorageChange(mockEvent)
      
      expect(reloadSpy).not.toHaveBeenCalled()
    })
  })

  describe('Error Handling', () => {
    it('should handle network errors gracefully', async () => {
      mockLocalStorage.set(STORAGE_KEYS.REFRESH_TOKEN, 'encrypted_refresh.token')
      mockFetch.mockRejectedValue(new Error('Network error'))
      
      await expect(tokenService.refreshAccessToken()).rejects.toThrow('Network error')
    })

    it('should handle malformed API responses', async () => {
      mockLocalStorage.set(STORAGE_KEYS.REFRESH_TOKEN, 'encrypted_refresh.token')
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => { throw new Error('Invalid JSON') }
      })
      
      await expect(tokenService.refreshAccessToken()).rejects.toThrow('Invalid JSON')
    })
  })
})