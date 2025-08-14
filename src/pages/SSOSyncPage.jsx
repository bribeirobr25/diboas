/**
 * SSO Sync Page
 * Hidden page loaded in iframes for cross-subdomain authentication
 */

import { useEffect } from 'react'
import subdomainSessionManager from '../services/auth/SubdomainSessionManager.js'
import jwtTokenService from '../services/auth/JWTTokenService.js'
import { detectCurrentSubdomain } from '../config/subdomains.js'
import logger from '../utils/logger.js'

export default function SSOSyncPage() {
  useEffect(() => {
    // Initialize SSO sync handler
    initializeSSOSync()
  }, [])
  
  const initializeSSOSync = async () => {
    try {
      // Log current context
      logger.info('SSO Sync Page loaded', {
        subdomain: detectCurrentSubdomain(),
        origin: window.location.origin,
        isIframe: window.parent !== window
      })
      
      // Only proceed if we're in an iframe
      if (window.parent === window) {
        logger.warn('SSO Sync Page accessed directly, not in iframe')
        return
      }
      
      // Set up message handler
      window.addEventListener('message', handleSSOMessage)
      
      // Notify parent frame that we're ready
      window.parent.postMessage({
        type: 'SSO_SYNC_READY',
        subdomain: detectCurrentSubdomain(),
        source: 'diboas-sso'
      }, '*')
      
    } catch (error) {
      logger.error('Failed to initialize SSO sync:', error)
    }
  }
  
  const handleSSOMessage = async (event) => {
    try {
      // Validate origin
      if (!isValidOrigin(event.origin)) {
        logger.warn('Invalid origin for SSO message:', event.origin)
        return
      }
      
      const { type, data, source } = event.data
      
      // Ignore non-SSO messages
      if (source !== 'diboas-sso') return
      
      logger.debug('Handling SSO message:', { type, subdomain: detectCurrentSubdomain() })
      
      switch (type) {
        case 'SSO_SYNC_INIT':
          await handleSyncInit(event)
          break
          
        case 'SSO_SYNC_REQUEST':
          await handleSyncRequest(event)
          break
          
        case 'SSO_LOGIN':
          await handleLogin(event)
          break
          
        case 'SSO_LOGOUT':
          await handleLogout(event)
          break
          
        case 'SSO_REFRESH':
          await handleRefresh(event)
          break
          
        default:
          logger.warn('Unknown SSO message type:', type)
      }
    } catch (error) {
      logger.error('Error handling SSO message:', error)
      
      // Send error response
      event.source.postMessage({
        type: 'SSO_ERROR',
        error: error.message,
        source: 'diboas-sso'
      }, event.origin)
    }
  }
  
  const isValidOrigin = (origin) => {
    try {
      const url = new URL(origin)
      
      // Allow localhost for development
      if (url.hostname === 'localhost') {
        return true
      }
      
      // Allow diboas.com domains
      const validDomains = ['diboas.com', 'staging.diboas.com']
      return validDomains.some(domain => 
        url.hostname === domain || url.hostname.endsWith(`.${domain}`)
      )
    } catch {
      return false
    }
  }
  
  const handleSyncInit = async (event) => {
    // Check current authentication state
    const isAuthenticated = await jwtTokenService.isAuthenticated()
    const userInfo = jwtTokenService.getUserInfo()
    const sessionId = localStorage.getItem('diboas_session_id')
    
    // Send response
    event.source.postMessage({
      type: 'SSO_SYNC_RESPONSE',
      data: {
        authenticated: isAuthenticated,
        userInfo,
        sessionId,
        subdomain: detectCurrentSubdomain()
      },
      source: 'diboas-sso'
    }, event.origin)
  }
  
  const handleSyncRequest = async (event) => {
    // Get current tokens
    const isAuthenticated = await jwtTokenService.isAuthenticated()
    
    if (isAuthenticated) {
      const accessToken = await jwtTokenService.getAccessToken()
      const refreshToken = await jwtTokenService.getRefreshToken()
      const userInfo = jwtTokenService.getUserInfo()
      
      // Send tokens to requesting subdomain
      event.source.postMessage({
        type: 'SSO_LOGIN',
        data: {
          accessToken,
          refreshToken,
          userInfo
        },
        source: 'diboas-sso'
      }, event.origin)
    } else {
      // Not authenticated
      event.source.postMessage({
        type: 'SSO_SYNC_RESPONSE',
        data: {
          authenticated: false
        },
        source: 'diboas-sso'
      }, event.origin)
    }
  }
  
  const handleLogin = async (event) => {
    const { accessToken, refreshToken, userInfo } = event.data.data
    
    // Store tokens
    await jwtTokenService.storeTokens(accessToken, refreshToken, userInfo)
    
    // Notify session manager
    await subdomainSessionManager.handleCrossSubdomainLogin(event.data.data)
    
    // Send confirmation
    event.source.postMessage({
      type: 'SSO_LOGIN_COMPLETE',
      source: 'diboas-sso'
    }, event.origin)
  }
  
  const handleLogout = async (event) => {
    const { sessionId } = event.data.data
    
    // Verify session ID
    const currentSessionId = localStorage.getItem('diboas_session_id')
    if (sessionId === currentSessionId) {
      // Perform logout
      await jwtTokenService.logout()
      
      // Notify session manager
      await subdomainSessionManager.handleCrossSubdomainLogout(event.data.data)
    }
    
    // Send confirmation
    event.source.postMessage({
      type: 'SSO_LOGOUT_COMPLETE',
      source: 'diboas-sso'
    }, event.origin)
  }
  
  const handleRefresh = async (event) => {
    // Refresh tokens
    try {
      await jwtTokenService.refreshAccessToken()
      
      // Send updated tokens
      const accessToken = await jwtTokenService.getAccessToken()
      const refreshToken = await jwtTokenService.getRefreshToken()
      
      event.source.postMessage({
        type: 'SSO_REFRESH_COMPLETE',
        data: {
          accessToken,
          refreshToken
        },
        source: 'diboas-sso'
      }, event.origin)
    } catch (error) {
      event.source.postMessage({
        type: 'SSO_REFRESH_FAILED',
        error: error.message,
        source: 'diboas-sso'
      }, event.origin)
    }
  }
  
  // Minimal UI for the hidden iframe
  return (
    <div style={{ display: 'none' }}>
      <p>SSO Sync Frame - {detectCurrentSubdomain()}</p>
    </div>
  )
}