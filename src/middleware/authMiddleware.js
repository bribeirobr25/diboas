/**
 * Authentication Middleware
 * Protects routes and API calls with JWT authentication
 */

import React from 'react'
import { useNavigate } from 'react-router-dom'
import jwtTokenService from '../services/auth/JWTTokenService.js'
import subdomainSessionManager from '../services/auth/SubdomainSessionManager.js'
import { buildSubdomainUrl, SUBDOMAINS } from '../config/subdomains.js'
import { isProduction } from '../config/environments.js'
import logger from '../utils/logger.js'

// Auth configuration
const AUTH_CONFIG = {
  PUBLIC_ROUTES: [
    '/',
    '/auth',
    '/auth/login',
    '/auth/signup',
    '/auth/forgot-password',
    '/auth/reset-password',
    '/pricing',
    '/about',
    '/contact',
    '/terms',
    '/privacy',
    '/sso/sync'
  ],
  
  PROTECTED_SUBDOMAINS: [
    SUBDOMAINS.DAPP,
    SUBDOMAINS.B2B,
    SUBDOMAINS.ADMIN
  ],
  
  REDIRECT_AFTER_LOGIN: {
    [SUBDOMAINS.WWW]: '/auth',
    [SUBDOMAINS.DAPP]: '/',
    [SUBDOMAINS.B2B]: '/dashboard',
    [SUBDOMAINS.ADMIN]: '/admin'
  }
}

/**
 * Route authentication guard
 * @param {Object} to - Target route
 * @param {Object} from - Source route 
 * @param {Function} next - Next function for route guards
 * @param {Function} navigate - Optional React Router navigate function
 */
export const requireAuth = async (to, from, next, navigate = null) => {
  try {
    const isAuthenticated = await jwtTokenService.isAuthenticated()
    const currentPath = to.path || to.pathname || window.location.pathname
    const isPublicRoute = AUTH_CONFIG.PUBLIC_ROUTES.includes(currentPath)
    
    // Check if route requires authentication
    if (!isPublicRoute && !isAuthenticated) {
      logger.info('Unauthenticated access to protected route:', currentPath)
      
      // Redirect to auth page
      const authUrl = buildAuthUrl(currentPath)
      
      if (next) {
        next(authUrl)
      } else if (navigate) {
        navigate(authUrl)
      } else {
        window.location.href = authUrl
      }
      
      return false
    }
    
    // Check subdomain-specific access
    const currentSubdomain = detectCurrentSubdomain()
    if (AUTH_CONFIG.PROTECTED_SUBDOMAINS.includes(currentSubdomain) && !isAuthenticated) {
      logger.info('Unauthenticated access to protected subdomain:', currentSubdomain)
      
      const authUrl = buildAuthUrl(currentPath, currentSubdomain)
      
      if (next) {
        next(authUrl)
      } else if (navigate) {
        navigate(authUrl)
      } else {
        window.location.href = authUrl
      }
      
      return false
    }
    
    // Allow access
    if (next) {
      next()
    }
    
    return true
  } catch (error) {
    logger.error('Auth middleware error:', error)
    
    // Fail closed - redirect to auth on error
    const authUrl = buildAuthUrl()
    
    if (next) {
      next(authUrl)
    } else if (navigate) {
      navigate(authUrl)
    } else {
      window.location.href = authUrl
    }
    
    return false
  }
}

/**
 * API request interceptor
 */
export const setupApiInterceptor = (apiClient) => {
  // Request interceptor
  apiClient.interceptors.request.use(
    async (config) => {
      try {
        // Add auth headers
        const authHeaders = await jwtTokenService.getAuthHeaders()
        config.headers = {
          ...config.headers,
          ...authHeaders
        }
        
        // Add subdomain context
        config.headers['X-Subdomain'] = detectCurrentSubdomain()
        
        // Add request ID for tracing
        config.headers['X-Request-ID'] = generateRequestId()
        
        return config
      } catch (error) {
        logger.error('Request interceptor error:', error)
        return config
      }
    },
    (error) => {
      return Promise.reject(error)
    }
  )
  
  // Response interceptor
  apiClient.interceptors.response.use(
    (response) => {
      // Handle successful responses
      return response
    },
    async (error) => {
      const originalRequest = error.config
      
      // Handle 401 Unauthorized
      if (error.response?.status === 401 && !originalRequest._retry) {
        originalRequest._retry = true
        
        try {
          // Attempt token refresh
          const newAccessToken = await jwtTokenService.refreshAccessToken()
          
          if (newAccessToken) {
            // Retry request with new token
            const authHeaders = await jwtTokenService.getAuthHeaders()
            originalRequest.headers = {
              ...originalRequest.headers,
              ...authHeaders
            }
            
            return apiClient(originalRequest)
          }
        } catch (refreshError) {
          logger.error('Token refresh failed:', refreshError)
          
          // Redirect to auth
          const authUrl = buildAuthUrl()
          // In interceptor context, we don't have navigate function
          window.location.href = authUrl
        }
      }
      
      // Handle 403 Forbidden
      if (error.response?.status === 403) {
        logger.warn('Access forbidden:', error.response.data)
        
        // Check if user needs to upgrade plan
        if (error.response.data?.code === 'PLAN_UPGRADE_REQUIRED') {
          // In interceptor context, we don't have navigate function
          window.location.href = '/pricing'
        }
      }
      
      return Promise.reject(error)
    }
  )
}

/**
 * React Router auth wrapper
 */
export const AuthRoute = ({ children, requireAuth = true, allowedRoles = [] }) => {
  const navigate = useNavigate()
  const [isChecking, setIsChecking] = React.useState(true)
  const [isAuthenticated, setIsAuthenticated] = React.useState(false)
  const [userInfo, setUserInfo] = React.useState(null)
  
  React.useEffect(() => {
    checkAuthentication()
  }, [])
  
  const checkAuthentication = async () => {
    try {
      const authenticated = await jwtTokenService.isAuthenticated()
      const info = jwtTokenService.getUserInfo()
      
      setIsAuthenticated(authenticated)
      setUserInfo(info)
      
      // Check role-based access
      if (authenticated && allowedRoles.length > 0) {
        const hasRole = allowedRoles.some(role => info?.roles?.includes(role))
        
        if (!hasRole) {
          logger.warn('User lacks required role:', allowedRoles)
          navigate('/unauthorized')
          return
        }
      }
      
      // Redirect if auth not required but user is authenticated
      if (!requireAuth && authenticated) {
        const redirectUrl = getPostAuthRedirect()
        // Check if it's an external URL
        if (redirectUrl.startsWith('http://') || redirectUrl.startsWith('https://')) {
          window.location.href = redirectUrl
        } else {
          navigate(redirectUrl)
        }
        return
      }
      
      // Redirect if auth required but user not authenticated
      if (requireAuth && !authenticated) {
        const authUrl = buildAuthUrl(window.location.pathname)
        // Check if it's an external URL
        if (authUrl.startsWith('http://') || authUrl.startsWith('https://')) {
          window.location.href = authUrl
        } else {
          navigate(authUrl)
        }
        return
      }
      
      setIsChecking(false)
    } catch (error) {
      logger.error('Auth check failed:', error)
      
      if (requireAuth) {
        const authUrl = buildAuthUrl()
        // Check if it's an external URL
        if (authUrl.startsWith('http://') || authUrl.startsWith('https://')) {
          window.location.href = authUrl
        } else {
          navigate(authUrl)
        }
      } else {
        setIsChecking(false)
      }
    }
  }
  
  if (isChecking) {
    return <LoadingSpinner />
  }
  
  return children
}

/**
 * Hook for authentication state
 */
export const useAuth = () => {
  const navigate = useNavigate()
  const [authState, setAuthState] = React.useState({
    isAuthenticated: false,
    isLoading: true,
    user: null,
    error: null
  })
  
  React.useEffect(() => {
    loadAuthState()
    
    // Listen for auth events
    window.addEventListener('diboas:auth:login', handleAuthLogin)
    window.addEventListener('diboas:auth:logout', handleAuthLogout)
    window.addEventListener('diboas:auth:statechange', handleAuthStateChange)
    
    return () => {
      window.removeEventListener('diboas:auth:login', handleAuthLogin)
      window.removeEventListener('diboas:auth:logout', handleAuthLogout)
      window.removeEventListener('diboas:auth:statechange', handleAuthStateChange)
    }
  }, [])
  
  const loadAuthState = async () => {
    try {
      const isAuthenticated = await jwtTokenService.isAuthenticated()
      const user = jwtTokenService.getUserInfo()
      
      setAuthState({
        isAuthenticated,
        isLoading: false,
        user,
        error: null
      })
    } catch (error) {
      setAuthState({
        isAuthenticated: false,
        isLoading: false,
        user: null,
        error: error.message
      })
    }
  }
  
  const handleAuthLogin = (event) => {
    const { userInfo } = event.detail
    setAuthState({
      isAuthenticated: true,
      isLoading: false,
      user: userInfo,
      error: null
    })
  }
  
  const handleAuthLogout = () => {
    setAuthState({
      isAuthenticated: false,
      isLoading: false,
      user: null,
      error: null
    })
  }
  
  const handleAuthStateChange = (event) => {
    const { authenticated } = event.detail
    if (!authenticated) {
      handleAuthLogout()
    } else {
      loadAuthState()
    }
  }
  
  const login = async (credentials) => {
    try {
      setAuthState(prev => ({ ...prev, isLoading: true, error: null }))
      
      // Perform login
      const response = await performLogin(credentials)
      const { accessToken, refreshToken, user } = response
      
      // Store tokens
      await jwtTokenService.storeTokens(accessToken, refreshToken, user)
      
      // Start session
      await subdomainSessionManager.startSession()
      
      setAuthState({
        isAuthenticated: true,
        isLoading: false,
        user,
        error: null
      })
      
      return { success: true, user }
    } catch (error) {
      setAuthState(prev => ({
        ...prev,
        isLoading: false,
        error: error.message
      }))
      
      return { success: false, error: error.message }
    }
  }
  
  const logout = async () => {
    try {
      setAuthState(prev => ({ ...prev, isLoading: true }))
      
      // End session
      await subdomainSessionManager.endSession()
      
      setAuthState({
        isAuthenticated: false,
        isLoading: false,
        user: null,
        error: null
      })
      
      // Redirect to home
      navigate('/')
    } catch (error) {
      logger.error('Logout failed:', error)
      
      // Force logout anyway
      setAuthState({
        isAuthenticated: false,
        isLoading: false,
        user: null,
        error: null
      })
      
      navigate('/')
    }
  }
  
  const refreshAuth = async () => {
    try {
      await jwtTokenService.refreshAccessToken()
      await loadAuthState()
    } catch (error) {
      logger.error('Auth refresh failed:', error)
      await logout()
    }
  }
  
  return {
    ...authState,
    login,
    logout,
    refreshAuth
  }
}

/**
 * Helper function to build auth URL
 */
function buildAuthUrl(returnPath = null, subdomain = null) {
  const authBase = buildSubdomainUrl(
    SUBDOMAINS.WWW,
    '/auth',
    isProduction() ? 'production' : 'development'
  )
  
  const url = new URL(authBase)
  
  if (returnPath) {
    url.searchParams.set('returnUrl', returnPath)
  }
  
  if (subdomain) {
    url.searchParams.set('subdomain', subdomain)
  }
  
  return url.toString()
}

/**
 * Helper function to detect current subdomain
 */
function detectCurrentSubdomain() {
  if (typeof window === 'undefined') return SUBDOMAINS.WWW
  
  const hostname = window.location.hostname
  
  // Development environment
  if (hostname === 'localhost') {
    const port = window.location.port
    const portMap = {
      '5173': SUBDOMAINS.WWW, // In dev, all subdomains use same port
      '5174': SUBDOMAINS.DAPP, // Legacy mapping 
      '5175': SUBDOMAINS.B2B,
      '5176': SUBDOMAINS.DOCS,
      '5177': SUBDOMAINS.LEARN,
      '5178': SUBDOMAINS.INVESTOR,
      '5179': SUBDOMAINS.PARTNERS
    }
    return portMap[port] || SUBDOMAINS.WWW
  }
  
  // Production environment
  const subdomain = hostname.split('.')[0]
  return Object.values(SUBDOMAINS).find(s => s === subdomain) || SUBDOMAINS.WWW
}

/**
 * Get post-authentication redirect URL
 */
function getPostAuthRedirect() {
  const subdomain = detectCurrentSubdomain()
  const defaultRedirect = AUTH_CONFIG.REDIRECT_AFTER_LOGIN[subdomain] || '/'
  
  // Check for return URL in query params
  const urlParams = new URLSearchParams(window.location.search)
  const returnUrl = urlParams.get('returnUrl')
  
  if (returnUrl && isValidReturnUrl(returnUrl)) {
    return returnUrl
  }
  
  return buildSubdomainUrl(subdomain, defaultRedirect, isProduction() ? 'production' : 'development')
}

/**
 * Validate return URL to prevent open redirects
 */
function isValidReturnUrl(url) {
  try {
    const parsed = new URL(url, window.location.origin)
    
    // Must be same origin
    if (parsed.origin !== window.location.origin) {
      // Check if it's a valid subdomain
      const validDomains = ['diboas.com', 'staging.diboas.com', 'localhost']
      const isValidDomain = validDomains.some(domain => 
        parsed.hostname === domain || parsed.hostname.endsWith(`.${domain}`)
      )
      
      return isValidDomain
    }
    
    return true
  } catch {
    // If it's not a valid URL, treat it as a path
    return url.startsWith('/')
  }
}

/**
 * Generate request ID for tracing
 */
function generateRequestId() {
  const timestamp = Date.now().toString(36)
  const random = Math.random().toString(36).substr(2, 9)
  return `${timestamp}-${random}`
}

/**
 * Placeholder loading spinner component
 */
const LoadingSpinner = () => {
  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
    </div>
  )
}

/**
 * Placeholder login function
 */
async function performLogin(credentials) {
  // This would be replaced with actual API call
  const apiConfig = getApiConfig()
  const response = await fetch(`${apiConfig.authUrl}/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(credentials)
  })
  
  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.message || 'Login failed')
  }
  
  return response.json()
}

// Export middleware functions
export default {
  requireAuth,
  setupApiInterceptor,
  AuthRoute,
  useAuth
}