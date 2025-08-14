/**
 * WebSocket Service for Real-time Data
 * Handles real-time portfolio updates, market data, and notifications
 */

import jwtTokenService from '../auth/JWTTokenService.js'
import { getApiConfig, getCurrentEnvironment } from '../../config/environments.js'
import { detectCurrentSubdomain } from '../../config/subdomains.js'
import { isFeatureEnabled } from '../../config/featureFlags.js'
import logger from '../../utils/logger.js'

// WebSocket Configuration
const WS_CONFIG = {
  RECONNECT_INTERVAL: 5000, // 5 seconds
  MAX_RECONNECT_ATTEMPTS: 10,
  HEARTBEAT_INTERVAL: 30000, // 30 seconds
  MESSAGE_TIMEOUT: 10000, // 10 seconds
  MAX_QUEUE_SIZE: 100,
  SUPPORTED_CHANNELS: [
    'portfolio',
    'market-prices',
    'market-news',
    'notifications',
    'transactions',
    'defi-yields',
    'analytics',
    'chat'
  ]
}

// Message Types
const MESSAGE_TYPES = {
  // Connection
  CONNECT: 'connect',
  DISCONNECT: 'disconnect',
  AUTHENTICATE: 'authenticate',
  HEARTBEAT: 'heartbeat',
  
  // Subscriptions
  SUBSCRIBE: 'subscribe',
  UNSUBSCRIBE: 'unsubscribe',
  
  // Data Updates
  PORTFOLIO_UPDATE: 'portfolio_update',
  PRICE_UPDATE: 'price_update',
  NEWS_UPDATE: 'news_update',
  NOTIFICATION: 'notification',
  TRANSACTION_UPDATE: 'transaction_update',
  DEFI_YIELD_UPDATE: 'defi_yield_update',
  ANALYTICS_UPDATE: 'analytics_update',
  
  // Errors
  ERROR: 'error',
  AUTH_ERROR: 'auth_error',
  RATE_LIMIT_ERROR: 'rate_limit_error'
}

class WebSocketService {
  constructor() {
    this.ws = null
    this.connectionState = 'disconnected'
    this.subscriptions = new Set()
    this.messageHandlers = new Map()
    this.messageQueue = []
    this.reconnectAttempts = 0
    this.heartbeatInterval = null
    this.messageId = 0
    this.pendingMessages = new Map()
    
    // Bind methods
    this.onOpen = this.onOpen.bind(this)
    this.onMessage = this.onMessage.bind(this)
    this.onClose = this.onClose.bind(this)
    this.onError = this.onError.bind(this)
    
    // Setup default handlers
    this.setupDefaultHandlers()
  }

  /**
   * Setup default message handlers
   */
  setupDefaultHandlers() {
    this.onMessage(MESSAGE_TYPES.HEARTBEAT, () => {
      // Respond to heartbeat
      this.send({ type: MESSAGE_TYPES.HEARTBEAT, timestamp: Date.now() })
    })
    
    this.onMessage(MESSAGE_TYPES.AUTH_ERROR, (data) => {
      logger.error('WebSocket auth error:', data)
      this.disconnect()
      // Attempt to refresh token and reconnect
      this.handleAuthError()
    })
    
    this.onMessage(MESSAGE_TYPES.ERROR, (data) => {
      logger.error('WebSocket error:', data)
    })
  }

  /**
   * Connect to WebSocket server
   */
  async connect() {
    if (this.connectionState === 'connected' || this.connectionState === 'connecting') {
      return
    }
    
    try {
      this.connectionState = 'connecting'
      
      const wsUrl = await this.buildWebSocketUrl()
      logger.info('Connecting to WebSocket:', wsUrl)
      
      this.ws = new WebSocket(wsUrl)
      this.ws.onopen = this.onOpen
      this.ws.onmessage = this.onMessage
      this.ws.onclose = this.onClose
      this.ws.onerror = this.onError
      
    } catch (error) {
      logger.error('Failed to connect to WebSocket:', error)
      this.connectionState = 'disconnected'
      this.scheduleReconnect()
    }
  }

  /**
   * Build WebSocket URL with authentication
   */
  async buildWebSocketUrl() {
    const apiConfig = getApiConfig()
    const wsUrl = apiConfig.wsUrl || apiConfig.baseUrl.replace('https://', 'wss://').replace('http://', 'ws://')
    
    const accessToken = await jwtTokenService.getAccessToken()
    const subdomain = detectCurrentSubdomain()
    
    const params = new URLSearchParams({
      token: accessToken || '',
      subdomain,
      version: 'v1',
      clientId: this.generateClientId()
    })
    
    return `${wsUrl}?${params.toString()}`
  }

  /**
   * Connection opened
   */
  onOpen() {
    logger.info('WebSocket connected')
    this.connectionState = 'connected'
    this.reconnectAttempts = 0
    
    // Start heartbeat
    this.startHeartbeat()
    
    // Process queued messages
    this.processMessageQueue()
    
    // Resubscribe to channels
    this.resubscribeToChannels()
    
    // Emit connection event
    this.emit('connected')
  }

  /**
   * Message received
   */
  onMessage(event) {
    try {
      const message = JSON.parse(event.data)
      
      // Handle response to pending message
      if (message.id && this.pendingMessages.has(message.id)) {
        const { resolve } = this.pendingMessages.get(message.id)
        this.pendingMessages.delete(message.id)
        resolve(message)
        return
      }
      
      // Handle message by type
      const handler = this.messageHandlers.get(message.type)
      if (handler) {
        handler(message.data, message)
      } else {
        logger.warn('Unhandled WebSocket message type:', message.type)
      }
      
    } catch (error) {
      logger.error('Failed to parse WebSocket message:', error)
    }
  }

  /**
   * Connection closed
   */
  onClose(event) {
    logger.info('WebSocket disconnected:', event.code, event.reason)
    this.connectionState = 'disconnected'
    
    // Stop heartbeat
    this.stopHeartbeat()
    
    // Clear pending messages
    this.clearPendingMessages()
    
    // Emit disconnection event
    this.emit('disconnected', { code: event.code, reason: event.reason })
    
    // Schedule reconnect if not intentional
    if (event.code !== 1000) { // Normal closure
      this.scheduleReconnect()
    }
  }

  /**
   * Connection error
   */
  onError(error) {
    logger.error('WebSocket error:', error)
    this.emit('error', error)
  }

  /**
   * Disconnect WebSocket
   */
  disconnect() {
    if (this.ws) {
      this.connectionState = 'disconnecting'
      this.ws.close(1000, 'Client disconnecting')
      this.ws = null
    }
    
    this.stopHeartbeat()
    this.clearPendingMessages()
  }

  /**
   * Send message
   */
  async send(message, waitForResponse = false) {
    if (this.connectionState !== 'connected') {
      // Queue message for later
      if (this.messageQueue.length < WS_CONFIG.MAX_QUEUE_SIZE) {
        this.messageQueue.push({ message, waitForResponse })
      }
      return
    }
    
    const messageWithId = {
      ...message,
      id: waitForResponse ? ++this.messageId : undefined,
      timestamp: Date.now()
    }
    
    try {
      this.ws.send(JSON.stringify(messageWithId))
      
      if (waitForResponse) {
        return this.waitForResponse(messageWithId.id)
      }
      
    } catch (error) {
      logger.error('Failed to send WebSocket message:', error)
      throw error
    }
  }

  /**
   * Wait for message response
   */
  waitForResponse(messageId) {
    return new Promise((resolve, reject) => {
      this.pendingMessages.set(messageId, { resolve, reject })
      
      // Set timeout
      setTimeout(() => {
        if (this.pendingMessages.has(messageId)) {
          this.pendingMessages.delete(messageId)
          reject(new Error('Message timeout'))
        }
      }, WS_CONFIG.MESSAGE_TIMEOUT)
    })
  }

  /**
   * Subscribe to channel
   */
  async subscribe(channel, options = {}) {
    if (!WS_CONFIG.SUPPORTED_CHANNELS.includes(channel)) {
      throw new Error(`Unsupported channel: ${channel}`)
    }
    
    // Check feature flags for certain channels
    if (channel === 'defi-yields' && !isFeatureEnabled('DEFI_INVESTMENTS')) {
      throw new Error('DeFi features not enabled')
    }
    
    const subscribeMessage = {
      type: MESSAGE_TYPES.SUBSCRIBE,
      channel,
      options
    }
    
    try {
      await this.send(subscribeMessage, true)
      this.subscriptions.add(channel)
      logger.info(`Subscribed to channel: ${channel}`)
    } catch (error) {
      logger.error(`Failed to subscribe to channel ${channel}:`, error)
      throw error
    }
  }

  /**
   * Unsubscribe from channel
   */
  async unsubscribe(channel) {
    const unsubscribeMessage = {
      type: MESSAGE_TYPES.UNSUBSCRIBE,
      channel
    }
    
    try {
      await this.send(unsubscribeMessage, true)
      this.subscriptions.delete(channel)
      logger.info(`Unsubscribed from channel: ${channel}`)
    } catch (error) {
      logger.error(`Failed to unsubscribe from channel ${channel}:`, error)
      throw error
    }
  }

  /**
   * Subscribe to portfolio updates
   */
  async subscribeToPortfolio() {
    await this.subscribe('portfolio', {
      includePerformance: true,
      includeAllocations: true
    })
  }

  /**
   * Subscribe to market price updates
   */
  async subscribeToMarketPrices(symbols = []) {
    await this.subscribe('market-prices', {
      symbols,
      throttle: 1000 // Max 1 update per second per symbol
    })
  }

  /**
   * Subscribe to market news
   */
  async subscribeToMarketNews(categories = []) {
    await this.subscribe('market-news', {
      categories,
      priority: 'medium'
    })
  }

  /**
   * Subscribe to notifications
   */
  async subscribeToNotifications() {
    await this.subscribe('notifications', {
      types: ['portfolio', 'transaction', 'security', 'market']
    })
  }

  /**
   * Subscribe to transaction updates
   */
  async subscribeToTransactions() {
    await this.subscribe('transactions', {
      includeHistory: false // Only live updates
    })
  }

  /**
   * Subscribe to DeFi yield updates
   */
  async subscribeToDefiYields(protocols = []) {
    if (!isFeatureEnabled('DEFI_INVESTMENTS')) {
      throw new Error('DeFi features not enabled')
    }
    
    await this.subscribe('defi-yields', {
      protocols,
      minYield: 0.01 // 1% minimum yield
    })
  }

  /**
   * Subscribe to analytics updates
   */
  async subscribeToAnalytics() {
    await this.subscribe('analytics', {
      metrics: ['performance', 'risk', 'allocation'],
      frequency: 'medium' // Update every 30 seconds
    })
  }

  /**
   * Register message handler
   */
  onMessage(type, handler) {
    this.messageHandlers.set(type, handler)
  }

  /**
   * Remove message handler
   */
  offMessage(type) {
    this.messageHandlers.delete(type)
  }

  /**
   * Process queued messages
   */
  processMessageQueue() {
    while (this.messageQueue.length > 0) {
      const { message, waitForResponse } = this.messageQueue.shift()
      this.send(message, waitForResponse).catch(error => {
        logger.error('Failed to send queued message:', error)
      })
    }
  }

  /**
   * Resubscribe to channels after reconnect
   */
  resubscribeToChannels() {
    this.subscriptions.forEach(channel => {
      this.subscribe(channel).catch(error => {
        logger.error(`Failed to resubscribe to channel ${channel}:`, error)
      })
    })
  }

  /**
   * Schedule reconnect
   */
  scheduleReconnect() {
    if (this.reconnectAttempts >= WS_CONFIG.MAX_RECONNECT_ATTEMPTS) {
      logger.error('Max reconnect attempts reached')
      this.emit('maxReconnectAttemptsReached')
      return
    }
    
    this.reconnectAttempts++
    const delay = Math.min(
      WS_CONFIG.RECONNECT_INTERVAL * Math.pow(2, this.reconnectAttempts - 1),
      30000 // Max 30 seconds
    )
    
    logger.info(`Scheduling reconnect attempt ${this.reconnectAttempts} in ${delay}ms`)
    
    setTimeout(() => {
      if (this.connectionState === 'disconnected') {
        this.connect()
      }
    }, delay)
  }

  /**
   * Handle authentication errors
   */
  async handleAuthError() {
    try {
      await jwtTokenService.refreshAccessToken()
      
      // Wait a bit before reconnecting
      setTimeout(() => {
        this.connect()
      }, 2000)
      
    } catch (error) {
      logger.error('Failed to refresh token for WebSocket:', error)
      // Redirect to login or handle as needed
      this.emit('authenticationFailed')
    }
  }

  /**
   * Start heartbeat
   */
  startHeartbeat() {
    this.heartbeatInterval = setInterval(() => {
      if (this.connectionState === 'connected') {
        this.send({ type: MESSAGE_TYPES.HEARTBEAT })
      }
    }, WS_CONFIG.HEARTBEAT_INTERVAL)
  }

  /**
   * Stop heartbeat
   */
  stopHeartbeat() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval)
      this.heartbeatInterval = null
    }
  }

  /**
   * Clear pending messages
   */
  clearPendingMessages() {
    this.pendingMessages.forEach(({ reject }) => {
      reject(new Error('Connection closed'))
    })
    this.pendingMessages.clear()
  }

  /**
   * Generate unique client ID
   */
  generateClientId() {
    return `client_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  /**
   * Event emitter functionality
   */
  emit(event, data) {
    const handlers = this.eventHandlers?.get(event) || []
    handlers.forEach(handler => {
      try {
        handler(data)
      } catch (error) {
        logger.error(`Error in event handler for ${event}:`, error)
      }
    })
  }

  on(event, handler) {
    if (!this.eventHandlers) {
      this.eventHandlers = new Map()
    }
    
    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, [])
    }
    
    this.eventHandlers.get(event).push(handler)
  }

  off(event, handler) {
    if (!this.eventHandlers?.has(event)) return
    
    const handlers = this.eventHandlers.get(event)
    const index = handlers.indexOf(handler)
    if (index > -1) {
      handlers.splice(index, 1)
    }
  }

  /**
   * Get connection status
   */
  getConnectionState() {
    return {
      state: this.connectionState,
      subscriptions: Array.from(this.subscriptions),
      reconnectAttempts: this.reconnectAttempts,
      queuedMessages: this.messageQueue.length,
      pendingMessages: this.pendingMessages.size
    }
  }

  /**
   * Auto-connect based on feature flags and authentication
   */
  async autoConnect() {
    const isAuthenticated = await jwtTokenService.isAuthenticated()
    
    if (isAuthenticated && this.connectionState === 'disconnected') {
      await this.connect()
      
      // Auto-subscribe to essential channels
      try {
        await this.subscribeToPortfolio()
        await this.subscribeToNotifications()
        
        // Subscribe to market prices for common symbols
        const commonSymbols = ['BTC', 'ETH', 'SPY', 'QQQ']
        await this.subscribeToMarketPrices(commonSymbols)
        
      } catch (error) {
        logger.error('Failed to setup auto-subscriptions:', error)
      }
    }
  }

  /**
   * Cleanup when service is destroyed
   */
  destroy() {
    this.disconnect()
    this.messageHandlers.clear()
    this.subscriptions.clear()
    this.messageQueue.length = 0
    
    if (this.eventHandlers) {
      this.eventHandlers.clear()
    }
  }
}

// Create singleton instance
const webSocketService = new WebSocketService()

export default webSocketService
export { WebSocketService, MESSAGE_TYPES, WS_CONFIG }