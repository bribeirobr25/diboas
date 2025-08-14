/**
 * JWT Token Service for Cross-Subdomain SSO
 * Handles token generation, validation, and management across all subdomains
 */

import { jwtDecode } from 'jwt-decode'
import { getApiConfig, getCurrentEnvironment, isProduction } from '../../config/environments.js'
import { SUBDOMAINS, buildSubdomainUrl } from '../../config/subdomains.js'
import logger from '../../utils/logger.js'
import cryptoService from './CryptoService.js'

// Token configuration
const TOKEN_CONFIG = {
  ACCESS_TOKEN_EXPIRY: 15 * 60 * 1000, // 15 minutes
  REFRESH_TOKEN_EXPIRY: 7 * 24 * 60 * 60 * 1000, // 7 days
  TOKEN_REFRESH_THRESHOLD: 5 * 60 * 1000, // 5 minutes before expiry
  MAX_REFRESH_ATTEMPTS: 3,
  CLOCK_SKEW_TOLERANCE: 60 * 1000 // 1 minute
}

// Storage keys
const STORAGE_KEYS = {
  ACCESS_TOKEN: 'diboas_access_token',
  REFRESH_TOKEN: 'diboas_refresh_token',
  TOKEN_EXPIRY: 'diboas_token_expiry',
  USER_INFO: 'diboas_user_info',
  SESSION_ID: 'diboas_session_id',
  SUBDOMAIN_SYNC: 'diboas_subdomain_sync'
}

class JWTTokenService {
  constructor() {
    this.cryptoService = cryptoService
    this.refreshPromise = null
    this.refreshAttempts = 0
    this.tokenRefreshTimer = null
    this.subdomainSyncHandlers = new Map()
    
    // Initialize cross-subdomain communication
    this.initializeCrossSubdomainSync()
  }

  /**
   * Initialize cross-subdomain synchronization
   */
  initializeCrossSubdomainSync() {
    if (typeof window === 'undefined') return
    
    // Listen for storage events from other subdomains
    window.addEventListener('storage', this.handleStorageChange.bind(this))
    
    // Listen for custom SSO events
    window.addEventListener('diboas:sso:login', this.handleSSOLogin.bind(this))
    window.addEventListener('diboas:sso:logout', this.handleSSOLogout.bind(this))
    window.addEventListener('diboas:sso:refresh', this.handleSSORefresh.bind(this))
  }

  /**
   * Store tokens securely
   */
  async storeTokens(accessToken, refreshToken, userInfo = null) {
    try {
      const decodedToken = jwtDecode(accessToken)
      const expiryTime = decodedToken.exp * 1000 // Convert to milliseconds
      
      // Encrypt sensitive data
      const encryptedAccess = await this.cryptoService.encrypt(accessToken)
      const encryptedRefresh = await this.cryptoService.encrypt(refreshToken)
      
      // Store in localStorage for persistence
      localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, encryptedAccess)
      localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, encryptedRefresh)
      localStorage.setItem(STORAGE_KEYS.TOKEN_EXPIRY, expiryTime.toString())
      localStorage.setItem(STORAGE_KEYS.SESSION_ID, decodedToken.sessionId || '')
      
      if (userInfo) {
        localStorage.setItem(STORAGE_KEYS.USER_INFO, JSON.stringify(userInfo))
      }
      
      // Store subdomain sync timestamp
      localStorage.setItem(STORAGE_KEYS.SUBDOMAIN_SYNC, Date.now().toString())
      
      // Set up automatic token refresh
      this.scheduleTokenRefresh(expiryTime)
      
      // Broadcast login event to other subdomains
      this.broadcastAuthEvent('login', { sessionId: decodedToken.sessionId })
      
      logger.info('Tokens stored successfully')
      return true
    } catch (error) {
      logger.error('Failed to store tokens:', error)
      return false
    }
  }

  /**
   * Retrieve access token
   */
  async getAccessToken() {
    try {
      const encryptedToken = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN)
      if (!encryptedToken) return null
      
      const expiryTime = parseInt(localStorage.getItem(STORAGE_KEYS.TOKEN_EXPIRY) || '0')
      
      // Check if token is expired or about to expire
      if (this.isTokenExpiring(expiryTime)) {
        logger.info('Access token is expiring, attempting refresh')
        return await this.refreshAccessToken()
      }
      
      // Decrypt and return token
      const accessToken = await this.cryptoService.decrypt(encryptedToken)
      return accessToken
    } catch (error) {
      logger.error('Failed to retrieve access token:', error)
      return null
    }
  }

  /**
   * Get refresh token
   */
  async getRefreshToken() {
    try {
      const encryptedToken = localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN)
      if (!encryptedToken) return null
      
      const refreshToken = await this.cryptoService.decrypt(encryptedToken)
      return refreshToken
    } catch (error) {
      logger.error('Failed to retrieve refresh token:', error)
      return null
    }
  }

  /**
   * Refresh access token
   */
  async refreshAccessToken() {
    // Prevent multiple simultaneous refresh attempts
    if (this.refreshPromise) {
      return this.refreshPromise
    }
    
    this.refreshPromise = this._performTokenRefresh()
    
    try {
      const newAccessToken = await this.refreshPromise
      return newAccessToken
    } finally {
      this.refreshPromise = null
    }
  }

  /**
   * Perform the actual token refresh
   */
  async _performTokenRefresh() {
    try {
      if (this.refreshAttempts >= TOKEN_CONFIG.MAX_REFRESH_ATTEMPTS) {
        throw new Error('Max refresh attempts exceeded')
      }
      
      const refreshToken = await this.getRefreshToken()
      if (!refreshToken) {
        throw new Error('No refresh token available')
      }
      
      const apiConfig = getApiConfig()
      const response = await fetch(`${apiConfig.authUrl}/token/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Subdomain': detectCurrentSubdomain()
        },
        credentials: 'include',
        body: JSON.stringify({ refreshToken })
      })
      
      if (!response.ok) {
        throw new Error(`Token refresh failed: ${response.status}`)
      }
      
      const data = await response.json()
      const { accessToken, refreshToken: newRefreshToken } = data
      
      // Store new tokens
      await this.storeTokens(accessToken, newRefreshToken)
      
      // Reset refresh attempts
      this.refreshAttempts = 0
      
      // Broadcast refresh event
      this.broadcastAuthEvent('refresh', { success: true })
      
      return accessToken
    } catch (error) {
      this.refreshAttempts++
      logger.error('Token refresh failed:', error)
      
      if (this.refreshAttempts >= TOKEN_CONFIG.MAX_REFRESH_ATTEMPTS) {
        // Force logout on max attempts
        await this.logout()
      }
      
      throw error
    }
  }

  /**
   * Check if token is expiring soon
   */
  isTokenExpiring(expiryTime) {
    const now = Date.now()
    const timeUntilExpiry = expiryTime - now
    
    // Account for clock skew
    return timeUntilExpiry <= TOKEN_CONFIG.TOKEN_REFRESH_THRESHOLD + TOKEN_CONFIG.CLOCK_SKEW_TOLERANCE
  }

  /**
   * Schedule automatic token refresh
   */
  scheduleTokenRefresh(expiryTime) {
    // Clear existing timer
    if (this.tokenRefreshTimer) {
      clearTimeout(this.tokenRefreshTimer)
    }
    
    const now = Date.now()
    const timeUntilRefresh = expiryTime - now - TOKEN_CONFIG.TOKEN_REFRESH_THRESHOLD
    
    if (timeUntilRefresh > 0) {
      this.tokenRefreshTimer = setTimeout(() => {
        this.refreshAccessToken().catch(error => {
          logger.error('Scheduled token refresh failed:', error)
        })
      }, timeUntilRefresh)
    }
  }

  /**
   * Validate token
   */
  async validateToken(token) {
    try {
      const decoded = jwtDecode(token)
      const now = Date.now() / 1000
      
      // Check expiration
      if (decoded.exp <= now) {
        return { valid: false, reason: 'Token expired' }
      }
      
      // Check not before
      if (decoded.nbf && decoded.nbf > now) {
        return { valid: false, reason: 'Token not yet valid' }
      }
      
      // Validate issuer
      const environment = getCurrentEnvironment()
      const expectedIssuer = `diboas.com:${environment}`
      if (decoded.iss !== expectedIssuer) {
        return { valid: false, reason: 'Invalid issuer' }
      }
      
      // Additional production validations
      if (isProduction()) {
        // Validate audience
        if (!decoded.aud || !decoded.aud.includes('diboas.com')) {
          return { valid: false, reason: 'Invalid audience' }
        }
        
        // Validate token ID
        if (!decoded.jti) {
          return { valid: false, reason: 'Missing token ID' }
        }
      }
      
      return { valid: true, decoded }
    } catch (error) {
      return { valid: false, reason: error.message }
    }
  }

  /**
   * Get current user info
   */
  getUserInfo() {
    try {
      const userInfoStr = localStorage.getItem(STORAGE_KEYS.USER_INFO)
      return userInfoStr ? JSON.parse(userInfoStr) : null
    } catch (error) {
      logger.error('Failed to get user info:', error)
      return null
    }
  }

  /**
   * Check if user is authenticated
   */
  async isAuthenticated() {
    const accessToken = await this.getAccessToken()
    if (!accessToken) return false
    
    const validation = await this.validateToken(accessToken)
    return validation.valid
  }

  /**
   * Logout user from all subdomains
   */
  async logout() {
    try {
      // Clear timers
      if (this.tokenRefreshTimer) {
        clearTimeout(this.tokenRefreshTimer)
      }
      
      // Get session ID before clearing
      const sessionId = localStorage.getItem(STORAGE_KEYS.SESSION_ID)
      
      // Clear all auth data
      Object.values(STORAGE_KEYS).forEach(key => {
        localStorage.removeItem(key)
      })
      
      // Reset state
      this.refreshAttempts = 0
      this.refreshPromise = null
      
      // Notify server about logout
      try {
        const apiConfig = getApiConfig()
        await fetch(`${apiConfig.authUrl}/logout`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          credentials: 'include',
          body: JSON.stringify({ sessionId })
        })
      } catch (error) {
        logger.error('Server logout notification failed:', error)
      }
      
      // Broadcast logout event to other subdomains
      this.broadcastAuthEvent('logout', { sessionId })
      
      logger.info('User logged out successfully')
      return true
    } catch (error) {
      logger.error('Logout failed:', error)
      return false
    }
  }

  /**
   * Handle storage changes from other subdomains
   */
  handleStorageChange(event) {
    // Ignore non-auth related changes
    if (!event.key || !event.key.startsWith('diboas_')) return
    
    // Handle subdomain sync
    if (event.key === STORAGE_KEYS.SUBDOMAIN_SYNC) {
      const syncTime = parseInt(event.newValue || '0')
      const lastSync = parseInt(event.oldValue || '0')
      
      // If sync time is newer, reload auth state
      if (syncTime > lastSync) {
        logger.info('Auth state changed in another subdomain')
        this.reloadAuthState()
      }
    }
  }

  /**
   * Handle SSO login event
   */
  async handleSSOLogin(event) {
    const { accessToken, refreshToken, userInfo } = event.detail
    await this.storeTokens(accessToken, refreshToken, userInfo)
  }

  /**
   * Handle SSO logout event
   */
  handleSSOLogout(event) {
    const { sessionId } = event.detail
    const currentSessionId = localStorage.getItem(STORAGE_KEYS.SESSION_ID)
    
    if (sessionId === currentSessionId) {
      this.logout()
    }
  }

  /**
   * Handle SSO refresh event
   */
  handleSSORefresh(event) {
    const { success } = event.detail
    if (success) {
      this.reloadAuthState()
    }
  }

  /**
   * Broadcast auth event to other subdomains
   */
  broadcastAuthEvent(type, data) {
    if (typeof window === 'undefined') return
    
    // Use BroadcastChannel if available (same-origin subdomains)
    if ('BroadcastChannel' in window) {
      const channel = new BroadcastChannel('diboas_sso')
      channel.postMessage({ type, data, subdomain: detectCurrentSubdomain() })
      channel.close()
    }
    
    // Fallback to custom event
    window.dispatchEvent(new CustomEvent(`diboas:sso:${type}`, { detail: data }))
  }

  /**
   * Reload authentication state
   */
  async reloadAuthState() {
    // Re-check authentication status
    const isAuth = await this.isAuthenticated()
    
    // Notify listeners about auth state change
    window.dispatchEvent(new CustomEvent('diboas:auth:statechange', {
      detail: { authenticated: isAuth }
    }))
  }

  /**
   * Get auth headers for API requests
   */
  async getAuthHeaders() {
    const accessToken = await this.getAccessToken()
    if (!accessToken) return {}
    
    return {
      'Authorization': `Bearer ${accessToken}`,
      'X-Session-ID': localStorage.getItem(STORAGE_KEYS.SESSION_ID) || ''
    }
  }

  /**
   * Check if current session is valid across subdomains
   */
  async validateCrossSubdomainSession() {
    try {
      const sessionId = localStorage.getItem(STORAGE_KEYS.SESSION_ID)
      if (!sessionId) return false
      
      const apiConfig = getApiConfig()
      const response = await fetch(`${apiConfig.authUrl}/session/validate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(await this.getAuthHeaders())
        },
        body: JSON.stringify({ sessionId })
      })
      
      return response.ok
    } catch (error) {
      logger.error('Session validation failed:', error)
      return false
    }
  }
}

// Helper function to detect current subdomain
function detectCurrentSubdomain() {
  if (typeof window === 'undefined') return SUBDOMAINS.DAPP
  
  const hostname = window.location.hostname
  const subdomain = hostname.split('.')[0]
  
  // Map subdomain to constant
  const subdomainMap = {
    'www': SUBDOMAINS.WWW,
    'dapp': SUBDOMAINS.DAPP,
    'b2b': SUBDOMAINS.B2B,
    'docs': SUBDOMAINS.DOCS,
    'learn': SUBDOMAINS.LEARN,
    'investor': SUBDOMAINS.INVESTOR,
    'partners': SUBDOMAINS.PARTNERS
  }
  
  return subdomainMap[subdomain] || SUBDOMAINS.WWW
}

// Create singleton instance
const jwtTokenService = new JWTTokenService()

export default jwtTokenService
export { JWTTokenService, TOKEN_CONFIG, STORAGE_KEYS }