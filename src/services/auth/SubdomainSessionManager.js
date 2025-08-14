/**
 * Subdomain Session Manager
 * Manages cross-subdomain session synchronization and state
 */

import { SUBDOMAINS, buildSubdomainUrl, detectCurrentSubdomain } from '../../config/subdomains.js'
import { getApiConfig, isProduction } from '../../config/environments.js'
import jwtTokenService from './JWTTokenService.js'
import logger from '../../utils/logger.js'

// Session configuration
const SESSION_CONFIG = {
  SYNC_INTERVAL: 30 * 1000, // 30 seconds
  HEARTBEAT_INTERVAL: 60 * 1000, // 1 minute
  SESSION_TIMEOUT: 30 * 60 * 1000, // 30 minutes
  MAX_SYNC_RETRIES: 3,
  IFRAME_LOAD_TIMEOUT: 5000 // 5 seconds
}

// Session state
const SESSION_STATE = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
  EXPIRED: 'expired',
  SYNCING: 'syncing'
}

class SubdomainSessionManager {
  constructor() {
    this.sessionState = SESSION_STATE.INACTIVE
    this.syncInterval = null
    this.heartbeatInterval = null
    this.lastActivity = Date.now()
    this.syncRetries = 0
    this.subdomainFrames = new Map()
    this.messageHandlers = new Map()
    
    // Bind methods
    this.handleMessage = this.handleMessage.bind(this)
    this.handleVisibilityChange = this.handleVisibilityChange.bind(this)
    this.handleUserActivity = this.handleUserActivity.bind(this)
    
    // Initialize if in browser
    if (typeof window !== 'undefined') {
      this.initialize()
    }
  }

  /**
   * Initialize session manager
   */
  initialize() {
    // Set up message listener for cross-subdomain communication
    window.addEventListener('message', this.handleMessage)
    
    // Set up visibility change listener
    document.addEventListener('visibilitychange', this.handleVisibilityChange)
    
    // Set up activity listeners
    this.setupActivityListeners()
    
    // Check initial authentication state
    this.checkAuthenticationState()
  }

  /**
   * Set up activity listeners
   */
  setupActivityListeners() {
    const events = ['mousedown', 'keydown', 'scroll', 'touchstart']
    
    events.forEach(event => {
      document.addEventListener(event, this.handleUserActivity, { passive: true })
    })
  }

  /**
   * Handle user activity
   */
  handleUserActivity() {
    this.lastActivity = Date.now()
    
    // Reset session timeout if active
    if (this.sessionState === SESSION_STATE.ACTIVE) {
      this.resetSessionTimeout()
    }
  }

  /**
   * Check authentication state
   */
  async checkAuthenticationState() {
    try {
      const isAuthenticated = await jwtTokenService.isAuthenticated()
      
      if (isAuthenticated) {
        await this.startSession()
      } else {
        this.sessionState = SESSION_STATE.INACTIVE
      }
    } catch (error) {
      logger.error('Failed to check authentication state:', error)
    }
  }

  /**
   * Start session management
   */
  async startSession() {
    try {
      this.sessionState = SESSION_STATE.ACTIVE
      this.lastActivity = Date.now()
      
      // Start session sync
      this.startSessionSync()
      
      // Start heartbeat
      this.startHeartbeat()
      
      // Initialize subdomain frames for SSO
      await this.initializeSubdomainFrames()
      
      logger.info('Session management started')
    } catch (error) {
      logger.error('Failed to start session:', error)
      this.sessionState = SESSION_STATE.INACTIVE
    }
  }

  /**
   * Initialize hidden iframes for subdomain communication
   */
  async initializeSubdomainFrames() {
    // Only initialize frames for main subdomains
    const mainSubdomains = [SUBDOMAINS.WWW, SUBDOMAINS.DAPP, SUBDOMAINS.B2B]
    const currentSubdomain = detectCurrentSubdomain()
    
    for (const subdomain of mainSubdomains) {
      if (subdomain === currentSubdomain) continue
      
      try {
        await this.createSubdomainFrame(subdomain)
      } catch (error) {
        logger.warn(`Failed to create frame for ${subdomain}:`, error)
      }
    }
  }

  /**
   * Create hidden iframe for subdomain
   */
  async createSubdomainFrame(subdomain) {
    return new Promise((resolve, reject) => {
      const frameId = `diboas-sso-frame-${subdomain}`
      
      // Check if frame already exists
      if (document.getElementById(frameId)) {
        resolve()
        return
      }
      
      const frame = document.createElement('iframe')
      frame.id = frameId
      frame.style.display = 'none'
      frame.setAttribute('aria-hidden', 'true')
      
      // Build SSO endpoint URL
      const ssoUrl = buildSubdomainUrl(subdomain, '/sso/sync', isProduction() ? 'production' : 'development')
      frame.src = ssoUrl
      
      // Set up load timeout
      const loadTimeout = setTimeout(() => {
        reject(new Error(`Frame load timeout for ${subdomain}`))
      }, SESSION_CONFIG.IFRAME_LOAD_TIMEOUT)
      
      // Handle frame load
      frame.onload = () => {
        clearTimeout(loadTimeout)
        this.subdomainFrames.set(subdomain, frame)
        
        // Send initial sync message
        this.sendMessageToSubdomain(subdomain, {
          type: 'SSO_SYNC_INIT',
          subdomain: detectCurrentSubdomain()
        })
        
        resolve()
      }
      
      // Handle frame error
      frame.onerror = () => {
        clearTimeout(loadTimeout)
        reject(new Error(`Frame load error for ${subdomain}`))
      }
      
      // Append to body
      document.body.appendChild(frame)
    })
  }

  /**
   * Send message to subdomain
   */
  sendMessageToSubdomain(subdomain, message) {
    const frame = this.subdomainFrames.get(subdomain)
    if (!frame || !frame.contentWindow) {
      logger.warn(`No frame available for subdomain: ${subdomain}`)
      return
    }
    
    const targetOrigin = buildSubdomainUrl(subdomain, '', isProduction() ? 'production' : 'development')
    const origin = new URL(targetOrigin).origin
    
    frame.contentWindow.postMessage({
      ...message,
      timestamp: Date.now(),
      source: 'diboas-sso'
    }, origin)
  }

  /**
   * Broadcast message to all subdomains
   */
  broadcastToSubdomains(message) {
    this.subdomainFrames.forEach((frame, subdomain) => {
      this.sendMessageToSubdomain(subdomain, message)
    })
  }

  /**
   * Handle messages from other subdomains
   */
  async handleMessage(event) {
    // Validate origin
    if (!this.isValidOrigin(event.origin)) {
      return
    }
    
    const { type, data, source } = event.data
    
    // Ignore non-SSO messages
    if (source !== 'diboas-sso') return
    
    try {
      switch (type) {
        case 'SSO_SYNC_INIT':
          await this.handleSyncInit(event.origin, data)
          break
          
        case 'SSO_LOGIN':
          await this.handleCrossSubdomainLogin(data)
          break
          
        case 'SSO_LOGOUT':
          await this.handleCrossSubdomainLogout(data)
          break
          
        case 'SSO_REFRESH':
          await this.handleCrossSubdomainRefresh(data)
          break
          
        case 'SSO_HEARTBEAT':
          await this.handleHeartbeat(event.origin, data)
          break
          
        case 'SSO_SYNC_REQUEST':
          await this.handleSyncRequest(event.origin)
          break
          
        default:
          logger.warn(`Unknown SSO message type: ${type}`)
      }
    } catch (error) {
      logger.error('Failed to handle SSO message:', error)
    }
  }

  /**
   * Validate message origin
   */
  isValidOrigin(origin) {
    try {
      const url = new URL(origin)
      
      // Development environment
      if (url.hostname === 'localhost') {
        return true
      }
      
      // Production/staging - must be diboas.com subdomain
      const validDomains = ['diboas.com', 'staging.diboas.com']
      return validDomains.some(domain => 
        url.hostname === domain || url.hostname.endsWith(`.${domain}`)
      )
    } catch (error) {
      return false
    }
  }

  /**
   * Handle sync initialization
   */
  async handleSyncInit(origin, data) {
    // Respond with current auth state
    const isAuthenticated = await jwtTokenService.isAuthenticated()
    const userInfo = jwtTokenService.getUserInfo()
    
    this.postMessageToOrigin(origin, {
      type: 'SSO_SYNC_RESPONSE',
      data: {
        authenticated: isAuthenticated,
        userInfo: userInfo,
        sessionState: this.sessionState
      }
    })
  }

  /**
   * Handle cross-subdomain login
   */
  async handleCrossSubdomainLogin(data) {
    const { accessToken, refreshToken, userInfo } = data
    
    // Store tokens locally
    await jwtTokenService.storeTokens(accessToken, refreshToken, userInfo)
    
    // Start session
    await this.startSession()
    
    // Notify app about login
    window.dispatchEvent(new CustomEvent('diboas:auth:login', {
      detail: { userInfo }
    }))
  }

  /**
   * Handle cross-subdomain logout
   */
  async handleCrossSubdomainLogout(data) {
    const { sessionId } = data
    
    // Verify session ID matches
    const currentSessionId = localStorage.getItem('diboas_session_id')
    if (sessionId !== currentSessionId) return
    
    // Perform logout
    await this.endSession()
    
    // Notify app about logout
    window.dispatchEvent(new CustomEvent('diboas:auth:logout'))
  }

  /**
   * Handle cross-subdomain refresh
   */
  async handleCrossSubdomainRefresh(data) {
    // Reload authentication state
    await jwtTokenService.reloadAuthState()
  }

  /**
   * Handle heartbeat from other subdomain
   */
  async handleHeartbeat(origin, data) {
    // Update last seen time for subdomain
    const subdomain = this.getSubdomainFromOrigin(origin)
    if (subdomain) {
      this.updateSubdomainActivity(subdomain, data.timestamp)
    }
  }

  /**
   * Handle sync request
   */
  async handleSyncRequest(origin) {
    const isAuthenticated = await jwtTokenService.isAuthenticated()
    const accessToken = await jwtTokenService.getAccessToken()
    const refreshToken = await jwtTokenService.getRefreshToken()
    const userInfo = jwtTokenService.getUserInfo()
    
    if (isAuthenticated && accessToken) {
      this.postMessageToOrigin(origin, {
        type: 'SSO_LOGIN',
        data: {
          accessToken,
          refreshToken,
          userInfo
        }
      })
    }
  }

  /**
   * Post message to specific origin
   */
  postMessageToOrigin(origin, message) {
    if (window.parent !== window) {
      // We're in an iframe, post to parent
      window.parent.postMessage({
        ...message,
        source: 'diboas-sso',
        timestamp: Date.now()
      }, origin)
    }
  }

  /**
   * Get subdomain from origin
   */
  getSubdomainFromOrigin(origin) {
    try {
      const url = new URL(origin)
      const hostname = url.hostname
      
      if (hostname === 'localhost') {
        // Development - check port mapping
        const portMap = {
          '5173': SUBDOMAINS.WWW, // In dev, all subdomains use same port
          '5174': SUBDOMAINS.DAPP, // Legacy mapping
          '5175': SUBDOMAINS.B2B
        }
        return portMap[url.port] || null
      }
      
      // Production - extract subdomain
      const parts = hostname.split('.')
      if (parts.length >= 2) {
        const subdomain = parts[0]
        return Object.values(SUBDOMAINS).find(s => s === subdomain) || null
      }
      
      return null
    } catch (error) {
      return null
    }
  }

  /**
   * Start session synchronization
   */
  startSessionSync() {
    // Clear existing interval
    if (this.syncInterval) {
      clearInterval(this.syncInterval)
    }
    
    // Set up periodic sync
    this.syncInterval = setInterval(() => {
      this.performSessionSync()
    }, SESSION_CONFIG.SYNC_INTERVAL)
    
    // Perform initial sync
    this.performSessionSync()
  }

  /**
   * Perform session synchronization
   */
  async performSessionSync() {
    if (this.sessionState !== SESSION_STATE.ACTIVE) return
    
    try {
      this.sessionState = SESSION_STATE.SYNCING
      
      // Validate session with server
      const isValid = await jwtTokenService.validateCrossSubdomainSession()
      
      if (!isValid) {
        logger.warn('Session validation failed')
        await this.endSession()
        return
      }
      
      // Broadcast heartbeat to other subdomains
      this.broadcastToSubdomains({
        type: 'SSO_HEARTBEAT',
        data: {
          timestamp: Date.now(),
          sessionState: this.sessionState
        }
      })
      
      this.sessionState = SESSION_STATE.ACTIVE
      this.syncRetries = 0
    } catch (error) {
      logger.error('Session sync failed:', error)
      this.syncRetries++
      
      if (this.syncRetries >= SESSION_CONFIG.MAX_SYNC_RETRIES) {
        await this.endSession()
      }
    }
  }

  /**
   * Start heartbeat monitoring
   */
  startHeartbeat() {
    // Clear existing interval
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval)
    }
    
    // Set up heartbeat
    this.heartbeatInterval = setInterval(() => {
      this.checkSessionTimeout()
    }, SESSION_CONFIG.HEARTBEAT_INTERVAL)
  }

  /**
   * Check for session timeout
   */
  checkSessionTimeout() {
    const inactiveTime = Date.now() - this.lastActivity
    
    if (inactiveTime >= SESSION_CONFIG.SESSION_TIMEOUT) {
      logger.info('Session timeout due to inactivity')
      this.endSession()
    }
  }

  /**
   * Reset session timeout
   */
  resetSessionTimeout() {
    this.lastActivity = Date.now()
  }

  /**
   * Handle visibility change
   */
  handleVisibilityChange() {
    if (document.visibilityState === 'visible' && this.sessionState === SESSION_STATE.ACTIVE) {
      // Page became visible, sync session
      this.performSessionSync()
    }
  }

  /**
   * Update subdomain activity
   */
  updateSubdomainActivity(subdomain, timestamp) {
    // Track subdomain activity for monitoring
    logger.debug(`Subdomain ${subdomain} active at ${new Date(timestamp).toISOString()}`)
  }

  /**
   * End session
   */
  async endSession() {
    try {
      this.sessionState = SESSION_STATE.EXPIRED
      
      // Clear intervals
      if (this.syncInterval) {
        clearInterval(this.syncInterval)
        this.syncInterval = null
      }
      
      if (this.heartbeatInterval) {
        clearInterval(this.heartbeatInterval)
        this.heartbeatInterval = null
      }
      
      // Broadcast logout to other subdomains
      const sessionId = localStorage.getItem('diboas_session_id')
      this.broadcastToSubdomains({
        type: 'SSO_LOGOUT',
        data: { sessionId }
      })
      
      // Perform logout
      await jwtTokenService.logout()
      
      // Clean up frames
      this.cleanupSubdomainFrames()
      
      logger.info('Session ended')
    } catch (error) {
      logger.error('Failed to end session:', error)
    }
  }

  /**
   * Clean up subdomain frames
   */
  cleanupSubdomainFrames() {
    this.subdomainFrames.forEach((frame, subdomain) => {
      if (frame && frame.parentNode) {
        frame.parentNode.removeChild(frame)
      }
    })
    
    this.subdomainFrames.clear()
  }

  /**
   * Destroy session manager
   */
  destroy() {
    // Remove event listeners
    window.removeEventListener('message', this.handleMessage)
    document.removeEventListener('visibilitychange', this.handleVisibilityChange)
    
    // Remove activity listeners
    const events = ['mousedown', 'keydown', 'scroll', 'touchstart']
    events.forEach(event => {
      document.removeEventListener(event, this.handleUserActivity)
    })
    
    // End session
    this.endSession()
  }
}

// Create singleton instance
const subdomainSessionManager = new SubdomainSessionManager()

export default subdomainSessionManager
export { SubdomainSessionManager, SESSION_CONFIG, SESSION_STATE }