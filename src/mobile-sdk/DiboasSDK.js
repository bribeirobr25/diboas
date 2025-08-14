/**
 * diBoaS Mobile SDK
 * React Native SDK for seamless integration with the diBoaS platform
 */

import AsyncStorage from '@react-native-async-storage/async-storage'
import NetInfo from '@react-native-netinfo/netinfo'
import { Platform, Dimensions, DeviceInfo } from 'react-native'

// SDK Configuration
const SDK_CONFIG = {
  VERSION: '1.0.0',
  API_TIMEOUT: 30000,
  RETRY_ATTEMPTS: 3,
  RETRY_DELAY: 1000,
  CACHE_TTL: 300000, // 5 minutes
  WEBSOCKET_RECONNECT_DELAY: 5000,
  ANALYTICS_BATCH_SIZE: 20,
  ANALYTICS_FLUSH_INTERVAL: 15000,
  ENDPOINTS: {
    AUTH: '/auth',
    PORTFOLIO: '/portfolio',
    TRANSACTIONS: '/transactions',
    MARKET: '/market',
    WEBSOCKET: '/ws'
  }
}

// Default configuration
const DEFAULT_CONFIG = {
  apiUrl: 'https://api.diboas.com',
  wsUrl: 'wss://api.diboas.com/ws',
  environment: 'production',
  enableAnalytics: true,
  enableWebSocket: true,
  enableBiometrics: true,
  enableNotifications: true,
  logLevel: 'info'
}

class DiboasSDK {
  constructor(config = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config }
    this.isInitialized = false
    this.authToken = null
    this.refreshToken = null
    this.user = null
    this.websocket = null
    this.deviceInfo = null
    this.analytics = new AnalyticsModule(this)
    this.auth = new AuthModule(this)
    this.portfolio = new PortfolioModule(this)
    this.transactions = new TransactionsModule(this)
    this.market = new MarketModule(this)
    this.websocketClient = new WebSocketModule(this)
    this.notifications = new NotificationsModule(this)
    this.cache = new CacheModule()
    
    // Event emitter for SDK events
    this.listeners = new Map()
    
    this.logger = new Logger(this.config.logLevel)
  }

  /**
   * Initialize the SDK
   */
  async initialize() {
    try {
      this.logger.info('Initializing diBoaS SDK...')
      
      // Collect device information
      this.deviceInfo = await this.collectDeviceInfo()
      
      // Initialize modules
      await this.auth.initialize()
      await this.analytics.initialize()
      await this.cache.initialize()
      
      // Setup network monitoring
      this.setupNetworkMonitoring()
      
      // Auto-connect WebSocket if enabled and authenticated
      if (this.config.enableWebSocket && await this.auth.isAuthenticated()) {
        await this.websocketClient.connect()
      }
      
      // Setup push notifications
      if (this.config.enableNotifications) {
        await this.notifications.initialize()
      }
      
      this.isInitialized = true
      this.emit('sdk:initialized', { deviceInfo: this.deviceInfo })
      
      this.logger.info('diBoaS SDK initialized successfully')
      
      return {
        success: true,
        version: SDK_CONFIG.VERSION,
        deviceInfo: this.deviceInfo
      }
      
    } catch (error) {
      this.logger.error('Failed to initialize SDK:', error)
      throw new SDKError('INITIALIZATION_FAILED', error.message)
    }
  }

  /**
   * Login with credentials
   */
  async login(credentials) {
    if (!this.isInitialized) {
      throw new SDKError('SDK_NOT_INITIALIZED', 'SDK must be initialized before login')
    }
    
    return this.auth.login(credentials)
  }

  /**
   * Login with biometric authentication
   */
  async loginWithBiometrics() {
    if (!this.config.enableBiometrics) {
      throw new SDKError('BIOMETRICS_DISABLED', 'Biometric authentication is disabled')
    }
    
    return this.auth.loginWithBiometrics()
  }

  /**
   * Social login
   */
  async loginWithSocial(provider) {
    return this.auth.loginWithSocial(provider)
  }

  /**
   * Wallet connect login
   */
  async loginWithWallet(walletData) {
    return this.auth.loginWithWallet(walletData)
  }

  /**
   * Logout
   */
  async logout() {
    return this.auth.logout()
  }

  /**
   * Get user profile
   */
  async getUserProfile() {
    return this.makeRequest('GET', '/user/profile')
  }

  /**
   * Get portfolio data
   */
  async getPortfolio() {
    return this.portfolio.getPortfolio()
  }

  /**
   * Get portfolio performance
   */
  async getPortfolioPerformance(timeframe = '1M') {
    return this.portfolio.getPerformance(timeframe)
  }

  /**
   * Get transactions
   */
  async getTransactions(filters = {}) {
    return this.transactions.getTransactions(filters)
  }

  /**
   * Create transaction
   */
  async createTransaction(transactionData) {
    return this.transactions.createTransaction(transactionData)
  }

  /**
   * Get market prices
   */
  async getMarketPrices(symbols = []) {
    return this.market.getPrices(symbols)
  }

  /**
   * Subscribe to real-time updates
   */
  async subscribe(channel, callback) {
    if (!this.config.enableWebSocket) {
      throw new SDKError('WEBSOCKET_DISABLED', 'WebSocket is disabled')
    }
    
    return this.websocketClient.subscribe(channel, callback)
  }

  /**
   * Unsubscribe from updates
   */
  async unsubscribe(channel) {
    return this.websocketClient.unsubscribe(channel)
  }

  /**
   * Track analytics event
   */
  trackEvent(eventType, properties = {}) {
    if (this.config.enableAnalytics) {
      this.analytics.track(eventType, properties)
    }
  }

  /**
   * Make authenticated API request
   */
  async makeRequest(method, endpoint, options = {}) {
    const url = `${this.config.apiUrl}/api/v1${endpoint}`
    
    const requestOptions = {
      method: method.toUpperCase(),
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': `diBoaS-Mobile-SDK/${SDK_CONFIG.VERSION}`,
        'X-Platform': Platform.OS,
        'X-App-Version': this.deviceInfo?.appVersion || '1.0.0',
        ...options.headers
      },
      timeout: options.timeout || SDK_CONFIG.API_TIMEOUT
    }

    // Add auth token if available
    if (this.authToken) {
      requestOptions.headers.Authorization = `Bearer ${this.authToken}`
    }

    // Add body for POST/PUT requests
    if (options.body) {
      requestOptions.body = JSON.stringify(options.body)
    }

    // Add query parameters
    if (options.query) {
      const params = new URLSearchParams(options.query)
      url += `?${params.toString()}`
    }

    let lastError
    
    // Retry logic
    for (let attempt = 0; attempt < SDK_CONFIG.RETRY_ATTEMPTS; attempt++) {
      try {
        const response = await fetch(url, requestOptions)
        
        if (response.status === 401 && this.refreshToken && !options._isRetry) {
          // Try to refresh token
          await this.auth.refreshAccessToken()
          
          // Retry with new token
          return this.makeRequest(method, endpoint, { ...options, _isRetry: true })
        }
        
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}))
          throw new APIError(response.status, errorData.code, errorData.message)
        }
        
        const data = await response.json()
        
        // Cache successful GET requests
        if (method === 'GET' && options.cache !== false) {
          this.cache.set(`${method}:${endpoint}`, data, options.cacheTTL)
        }
        
        return data
        
      } catch (error) {
        lastError = error
        
        // Don't retry on authentication errors
        if (error.status === 401 || error.status === 403) {
          break
        }
        
        // Wait before retry
        if (attempt < SDK_CONFIG.RETRY_ATTEMPTS - 1) {
          await this.sleep(SDK_CONFIG.RETRY_DELAY * (attempt + 1))
        }
      }
    }
    
    throw lastError
  }

  /**
   * Collect device information
   */
  async collectDeviceInfo() {
    const { width, height } = Dimensions.get('window')
    const netInfo = await NetInfo.fetch()
    
    const deviceInfo = {
      platform: Platform.OS,
      platformVersion: Platform.Version,
      deviceModel: DeviceInfo?.getModel?.() || 'Unknown',
      appVersion: DeviceInfo?.getVersion?.() || '1.0.0',
      buildNumber: DeviceInfo?.getBuildNumber?.() || '1',
      bundleId: DeviceInfo?.getBundleId?.() || 'com.diboas.mobile',
      screenWidth: width,
      screenHeight: height,
      isTablet: DeviceInfo?.isTablet?.() || false,
      hasNotch: DeviceInfo?.hasNotch?.() || false,
      connectionType: netInfo.type,
      isConnected: netInfo.isConnected,
      carrier: netInfo.details?.carrier || null,
      timezone: Intl?.DateTimeFormat()?.resolvedOptions()?.timeZone || 'UTC',
      locale: DeviceInfo?.getDeviceLocale?.() || 'en-US'
    }

    // Add biometric capability if available
    if (this.config.enableBiometrics) {
      try {
        const TouchID = require('react-native-touch-id')
        deviceInfo.biometricsSupported = await TouchID.isSupported()
      } catch (error) {
        deviceInfo.biometricsSupported = false
      }
    }

    return deviceInfo
  }

  /**
   * Setup network monitoring
   */
  setupNetworkMonitoring() {
    NetInfo.addEventListener(state => {
      const wasConnected = this.deviceInfo?.isConnected
      this.deviceInfo.isConnected = state.isConnected
      this.deviceInfo.connectionType = state.type

      if (!wasConnected && state.isConnected) {
        this.emit('network:online')
        
        // Reconnect WebSocket if needed
        if (this.config.enableWebSocket) {
          this.websocketClient.reconnect()
        }
        
        // Flush pending analytics
        this.analytics.flush()
        
      } else if (wasConnected && !state.isConnected) {
        this.emit('network:offline')
      }
    })
  }

  /**
   * Event emitter methods
   */
  on(event, listener) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set())
    }
    this.listeners.get(event).add(listener)
  }

  off(event, listener) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).delete(listener)
    }
  }

  emit(event, data) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).forEach(listener => {
        try {
          listener(data)
        } catch (error) {
          this.logger.error(`Error in event listener for ${event}:`, error)
        }
      })
    }
  }

  /**
   * Utility methods
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms))
  }

  generateId() {
    return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  /**
   * Get SDK status
   */
  getStatus() {
    return {
      version: SDK_CONFIG.VERSION,
      initialized: this.isInitialized,
      authenticated: !!this.authToken,
      connected: this.deviceInfo?.isConnected || false,
      websocketConnected: this.websocketClient?.isConnected || false,
      config: this.config,
      deviceInfo: this.deviceInfo
    }
  }

  /**
   * Cleanup resources
   */
  async destroy() {
    this.logger.info('Destroying diBoaS SDK...')
    
    // Cleanup modules
    await this.websocketClient?.disconnect()
    await this.analytics?.flush()
    await this.notifications?.cleanup()
    
    // Clear listeners
    this.listeners.clear()
    
    this.isInitialized = false
    
    this.logger.info('diBoaS SDK destroyed')
  }
}

/**
 * Authentication Module
 */
class AuthModule {
  constructor(sdk) {
    this.sdk = sdk
  }

  async initialize() {
    // Load stored tokens
    const tokens = await this.loadTokens()
    if (tokens) {
      this.sdk.authToken = tokens.accessToken
      this.sdk.refreshToken = tokens.refreshToken
      this.sdk.user = tokens.user
    }
  }

  async login(credentials) {
    const response = await this.sdk.makeRequest('POST', '/auth/login', {
      body: {
        ...credentials,
        deviceInfo: this.sdk.deviceInfo
      }
    })

    await this.handleAuthSuccess(response)
    return response
  }

  async loginWithBiometrics() {
    const TouchID = require('react-native-touch-id')
    
    // Check if biometrics are available
    const biometryType = await TouchID.isSupported()
    if (!biometryType) {
      throw new SDKError('BIOMETRICS_NOT_AVAILABLE', 'Biometrics not available on this device')
    }

    // Get stored credentials
    const storedCredentials = await AsyncStorage.getItem('diboas_biometric_creds')
    if (!storedCredentials) {
      throw new SDKError('NO_BIOMETRIC_CREDENTIALS', 'No biometric credentials found')
    }

    try {
      // Authenticate with biometrics
      await TouchID.authenticate('Authenticate to access diBoaS', {
        showErrorAlert: true,
        showCancelAlert: true,
        fallbackLabel: 'Show Passcode',
        unifiedErrors: false
      })

      const credentials = JSON.parse(storedCredentials)
      return this.login(credentials)

    } catch (error) {
      throw new SDKError('BIOMETRIC_AUTH_FAILED', error.message)
    }
  }

  async loginWithSocial(provider) {
    // This would integrate with social login libraries
    // For now, return a placeholder implementation
    
    const response = await this.sdk.makeRequest('POST', `/auth/social/${provider}`, {
      body: {
        deviceInfo: this.sdk.deviceInfo
      }
    })

    await this.handleAuthSuccess(response)
    return response
  }

  async loginWithWallet(walletData) {
    const response = await this.sdk.makeRequest('POST', '/auth/wallet', {
      body: {
        ...walletData,
        deviceInfo: this.sdk.deviceInfo
      }
    })

    await this.handleAuthSuccess(response)
    return response
  }

  async logout() {
    try {
      if (this.sdk.authToken) {
        await this.sdk.makeRequest('POST', '/auth/logout')
      }
    } catch (error) {
      this.sdk.logger.warn('Logout request failed:', error)
    } finally {
      // Clear local data regardless
      await this.clearTokens()
      this.sdk.authToken = null
      this.sdk.refreshToken = null
      this.sdk.user = null
      
      // Disconnect WebSocket
      await this.sdk.websocketClient?.disconnect()
      
      this.sdk.emit('auth:logout')
    }
  }

  async refreshAccessToken() {
    if (!this.sdk.refreshToken) {
      throw new SDKError('NO_REFRESH_TOKEN', 'No refresh token available')
    }

    const response = await this.sdk.makeRequest('POST', '/auth/refresh', {
      body: {
        refreshToken: this.sdk.refreshToken,
        deviceInfo: this.sdk.deviceInfo
      }
    })

    await this.handleAuthSuccess(response)
    return response
  }

  async handleAuthSuccess(response) {
    this.sdk.authToken = response.accessToken
    this.sdk.refreshToken = response.refreshToken
    this.sdk.user = response.user

    // Store tokens
    await this.storeTokens({
      accessToken: response.accessToken,
      refreshToken: response.refreshToken,
      user: response.user
    })

    // Connect WebSocket
    if (this.sdk.config.enableWebSocket) {
      await this.sdk.websocketClient.connect()
    }

    this.sdk.emit('auth:login', response.user)
  }

  async storeTokens(tokens) {
    await AsyncStorage.setItem('diboas_auth_tokens', JSON.stringify(tokens))
  }

  async loadTokens() {
    try {
      const tokens = await AsyncStorage.getItem('diboas_auth_tokens')
      return tokens ? JSON.parse(tokens) : null
    } catch (error) {
      this.sdk.logger.error('Failed to load tokens:', error)
      return null
    }
  }

  async clearTokens() {
    await AsyncStorage.multiRemove(['diboas_auth_tokens', 'diboas_biometric_creds'])
  }

  async isAuthenticated() {
    return !!this.sdk.authToken
  }
}

/**
 * Portfolio Module
 */
class PortfolioModule {
  constructor(sdk) {
    this.sdk = sdk
  }

  async getPortfolio() {
    const cached = this.sdk.cache.get('portfolio')
    if (cached) return cached

    const portfolio = await this.sdk.makeRequest('GET', '/portfolio')
    this.sdk.cache.set('portfolio', portfolio, 60000) // 1 minute cache
    
    return portfolio
  }

  async getPerformance(timeframe = '1M') {
    const cacheKey = `portfolio_performance_${timeframe}`
    const cached = this.sdk.cache.get(cacheKey)
    if (cached) return cached

    const performance = await this.sdk.makeRequest('GET', '/portfolio/performance', {
      query: { timeframe }
    })
    
    this.sdk.cache.set(cacheKey, performance, 300000) // 5 minute cache
    
    return performance
  }

  async getAssets() {
    return this.sdk.makeRequest('GET', '/portfolio/assets')
  }

  async rebalance(strategy) {
    return this.sdk.makeRequest('POST', '/portfolio/rebalance', {
      body: { strategy }
    })
  }
}

/**
 * Transactions Module
 */
class TransactionsModule {
  constructor(sdk) {
    this.sdk = sdk
  }

  async getTransactions(filters = {}) {
    return this.sdk.makeRequest('GET', '/transactions', {
      query: filters
    })
  }

  async createTransaction(transactionData) {
    const response = await this.sdk.makeRequest('POST', '/transactions', {
      body: transactionData
    })

    // Track transaction creation
    this.sdk.trackEvent('transaction_created', {
      transactionId: response.id,
      type: transactionData.type,
      amount: transactionData.amount
    })

    return response
  }

  async getTransaction(id) {
    return this.sdk.makeRequest('GET', `/transactions/${id}`)
  }

  async cancelTransaction(id) {
    return this.sdk.makeRequest('PUT', `/transactions/${id}/cancel`)
  }
}

/**
 * Market Module
 */
class MarketModule {
  constructor(sdk) {
    this.sdk = sdk
  }

  async getPrices(symbols = []) {
    const cacheKey = `market_prices_${symbols.join(',')}`
    const cached = this.sdk.cache.get(cacheKey)
    if (cached) return cached

    const prices = await this.sdk.makeRequest('GET', '/market/prices', {
      query: { symbols: symbols.join(',') }
    })
    
    this.sdk.cache.set(cacheKey, prices, 30000) // 30 second cache
    
    return prices
  }

  async getPrice(symbol) {
    return this.sdk.makeRequest('GET', `/market/prices/${symbol}`)
  }

  async getHistory(symbol, timeframe = '1D') {
    return this.sdk.makeRequest('GET', `/market/history/${symbol}`, {
      query: { timeframe }
    })
  }

  async getNews(limit = 20) {
    return this.sdk.makeRequest('GET', '/market/news', {
      query: { limit }
    })
  }
}

/**
 * WebSocket Module
 */
class WebSocketModule {
  constructor(sdk) {
    this.sdk = sdk
    this.ws = null
    this.isConnected = false
    this.subscriptions = new Map()
    this.messageQueue = []
    this.reconnectAttempts = 0
  }

  async connect() {
    if (this.isConnected || !this.sdk.authToken) {
      return
    }

    try {
      const wsUrl = `${this.sdk.config.wsUrl}?token=${this.sdk.authToken}`
      
      this.ws = new WebSocket(wsUrl)
      
      this.ws.onopen = () => {
        this.sdk.logger.info('WebSocket connected')
        this.isConnected = true
        this.reconnectAttempts = 0
        
        // Process queued messages
        this.processMessageQueue()
        
        this.sdk.emit('websocket:connected')
      }

      this.ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data)
          this.handleMessage(message)
        } catch (error) {
          this.sdk.logger.error('Failed to parse WebSocket message:', error)
        }
      }

      this.ws.onclose = () => {
        this.sdk.logger.info('WebSocket disconnected')
        this.isConnected = false
        this.sdk.emit('websocket:disconnected')
        
        // Schedule reconnect
        this.scheduleReconnect()
      }

      this.ws.onerror = (error) => {
        this.sdk.logger.error('WebSocket error:', error)
        this.sdk.emit('websocket:error', error)
      }

    } catch (error) {
      this.sdk.logger.error('Failed to connect WebSocket:', error)
      throw new SDKError('WEBSOCKET_CONNECTION_FAILED', error.message)
    }
  }

  async disconnect() {
    if (this.ws) {
      this.ws.close()
      this.ws = null
    }
    this.isConnected = false
    this.subscriptions.clear()
  }

  async subscribe(channel, callback) {
    this.subscriptions.set(channel, callback)
    
    const message = {
      type: 'subscribe',
      channel,
      timestamp: Date.now()
    }

    this.send(message)
  }

  async unsubscribe(channel) {
    this.subscriptions.delete(channel)
    
    const message = {
      type: 'unsubscribe',
      channel,
      timestamp: Date.now()
    }

    this.send(message)
  }

  send(message) {
    if (this.isConnected && this.ws) {
      this.ws.send(JSON.stringify(message))
    } else {
      this.messageQueue.push(message)
    }
  }

  handleMessage(message) {
    if (message.channel && this.subscriptions.has(message.channel)) {
      const callback = this.subscriptions.get(message.channel)
      callback(message.data)
    }
  }

  processMessageQueue() {
    while (this.messageQueue.length > 0) {
      const message = this.messageQueue.shift()
      this.send(message)
    }
  }

  scheduleReconnect() {
    if (this.reconnectAttempts >= 5) {
      this.sdk.logger.error('Max WebSocket reconnection attempts reached')
      return
    }

    const delay = Math.min(SDK_CONFIG.WEBSOCKET_RECONNECT_DELAY * Math.pow(2, this.reconnectAttempts), 30000)
    this.reconnectAttempts++

    setTimeout(() => {
      if (this.sdk.authToken && !this.isConnected) {
        this.connect()
      }
    }, delay)
  }

  async reconnect() {
    await this.disconnect()
    await this.connect()
  }
}

/**
 * Analytics Module
 */
class AnalyticsModule {
  constructor(sdk) {
    this.sdk = sdk
    this.eventQueue = []
    this.flushTimer = null
  }

  async initialize() {
    this.setupAutoFlush()
  }

  track(eventType, properties = {}) {
    const event = {
      type: eventType,
      properties: {
        ...properties,
        timestamp: Date.now(),
        platform: this.sdk.deviceInfo?.platform,
        appVersion: this.sdk.deviceInfo?.appVersion,
        userId: this.sdk.user?.id,
        sessionId: this.sdk.generateId()
      },
      metadata: {
        sdkVersion: SDK_CONFIG.VERSION,
        environment: this.sdk.config.environment
      }
    }

    this.eventQueue.push(event)
    
    if (this.eventQueue.length >= SDK_CONFIG.ANALYTICS_BATCH_SIZE) {
      this.flush()
    }
  }

  async flush() {
    if (this.eventQueue.length === 0) {
      return
    }

    const events = [...this.eventQueue]
    this.eventQueue = []

    try {
      await this.sdk.makeRequest('POST', '/analytics/events', {
        body: { events },
        cache: false
      })
    } catch (error) {
      this.sdk.logger.error('Failed to flush analytics events:', error)
      // Re-queue events on failure
      this.eventQueue.unshift(...events)
    }
  }

  setupAutoFlush() {
    this.flushTimer = setInterval(() => {
      this.flush()
    }, SDK_CONFIG.ANALYTICS_FLUSH_INTERVAL)
  }

  destroy() {
    if (this.flushTimer) {
      clearInterval(this.flushTimer)
    }
    this.flush() // Final flush
  }
}

/**
 * Notifications Module
 */
class NotificationsModule {
  constructor(sdk) {
    this.sdk = sdk
    this.pushToken = null
  }

  async initialize() {
    // This would integrate with push notification libraries
    // Implementation depends on the chosen library (e.g., @react-native-firebase/messaging)
    
    try {
      // Register for push notifications
      const messaging = require('@react-native-firebase/messaging')
      
      // Request permission
      const authStatus = await messaging().requestPermission()
      
      if (authStatus === messaging.AuthorizationStatus.AUTHORIZED) {
        // Get FCM token
        this.pushToken = await messaging().getToken()
        
        // Register token with backend
        await this.registerPushToken()
        
        // Setup message handlers
        this.setupMessageHandlers()
      }
    } catch (error) {
      this.sdk.logger.warn('Push notifications not available:', error)
    }
  }

  async registerPushToken() {
    if (this.pushToken && this.sdk.authToken) {
      try {
        await this.sdk.makeRequest('POST', '/notifications/register', {
          body: {
            token: this.pushToken,
            platform: this.sdk.deviceInfo?.platform,
            deviceId: this.sdk.deviceInfo?.deviceId
          }
        })
      } catch (error) {
        this.sdk.logger.error('Failed to register push token:', error)
      }
    }
  }

  setupMessageHandlers() {
    const messaging = require('@react-native-firebase/messaging')
    
    // Foreground messages
    messaging().onMessage(async remoteMessage => {
      this.sdk.emit('notification:received', remoteMessage)
    })

    // Background/quit state messages
    messaging().onNotificationOpenedApp(remoteMessage => {
      this.sdk.emit('notification:opened', remoteMessage)
    })

    // Check if app was opened from notification
    messaging().getInitialNotification().then(remoteMessage => {
      if (remoteMessage) {
        this.sdk.emit('notification:initial', remoteMessage)
      }
    })
  }

  async cleanup() {
    // Unregister push token
    if (this.pushToken && this.sdk.authToken) {
      try {
        await this.sdk.makeRequest('DELETE', '/notifications/unregister', {
          body: { token: this.pushToken }
        })
      } catch (error) {
        this.sdk.logger.error('Failed to unregister push token:', error)
      }
    }
  }
}

/**
 * Cache Module
 */
class CacheModule {
  constructor() {
    this.cache = new Map()
  }

  async initialize() {
    // Load persisted cache data if needed
  }

  set(key, value, ttl = SDK_CONFIG.CACHE_TTL) {
    const expiry = Date.now() + ttl
    this.cache.set(key, { value, expiry })
  }

  get(key) {
    const item = this.cache.get(key)
    
    if (!item) {
      return null
    }
    
    if (Date.now() > item.expiry) {
      this.cache.delete(key)
      return null
    }
    
    return item.value
  }

  delete(key) {
    this.cache.delete(key)
  }

  clear() {
    this.cache.clear()
  }
}

/**
 * Logger Module
 */
class Logger {
  constructor(level = 'info') {
    this.level = level
    this.levels = {
      error: 0,
      warn: 1,
      info: 2,
      debug: 3
    }
  }

  log(level, message, ...args) {
    if (this.levels[level] <= this.levels[this.level]) {
      console.log(`[diBoaS SDK] [${level.toUpperCase()}]`, message, ...args)
    }
  }

  error(message, ...args) {
    this.log('error', message, ...args)
  }

  warn(message, ...args) {
    this.log('warn', message, ...args)
  }

  info(message, ...args) {
    this.log('info', message, ...args)
  }

  debug(message, ...args) {
    this.log('debug', message, ...args)
  }
}

/**
 * SDK Error Class
 */
class SDKError extends Error {
  constructor(code, message, details = null) {
    super(message)
    this.name = 'SDKError'
    this.code = code
    this.details = details
  }
}

/**
 * API Error Class
 */
class APIError extends Error {
  constructor(status, code, message) {
    super(message)
    this.name = 'APIError'
    this.status = status
    this.code = code
  }
}

export default DiboasSDK
export { SDKError, APIError, SDK_CONFIG }