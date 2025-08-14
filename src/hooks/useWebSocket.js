/**
 * WebSocket React Hooks
 * Provides easy-to-use hooks for real-time data in React components
 */

import { useState, useEffect, useCallback, useRef } from 'react'
import webSocketService, { MESSAGE_TYPES } from '../services/websocket/WebSocketService.js'
import logger from '../utils/logger.js'

/**
 * Main WebSocket hook for connection management
 */
export function useWebSocket() {
  const [connectionState, setConnectionState] = useState('disconnected')
  const [lastMessage, setLastMessage] = useState(null)
  const [error, setError] = useState(null)
  
  useEffect(() => {
    // Update connection state
    const updateConnectionState = () => {
      const state = webSocketService.getConnectionState()
      setConnectionState(state.state)
    }
    
    // Set up event listeners
    webSocketService.on('connected', () => {
      setConnectionState('connected')
      setError(null)
    })
    
    webSocketService.on('disconnected', () => {
      setConnectionState('disconnected')
    })
    
    webSocketService.on('error', (error) => {
      setError(error)
    })
    
    webSocketService.on('authenticationFailed', () => {
      setError(new Error('Authentication failed'))
    })
    
    // Auto-connect
    webSocketService.autoConnect()
    
    // Cleanup
    return () => {
      // Note: We don't disconnect here as other components might be using it
    }
  }, [])
  
  const connect = useCallback(() => {
    webSocketService.connect()
  }, [])
  
  const disconnect = useCallback(() => {
    webSocketService.disconnect()
  }, [])
  
  const send = useCallback((message, waitForResponse = false) => {
    return webSocketService.send(message, waitForResponse)
  }, [])
  
  return {
    connectionState,
    lastMessage,
    error,
    connect,
    disconnect,
    send,
    isConnected: connectionState === 'connected'
  }
}

/**
 * Hook for portfolio real-time updates
 */
export function usePortfolioUpdates() {
  const [portfolio, setPortfolio] = useState(null)
  const [performance, setPerformance] = useState(null)
  const [lastUpdate, setLastUpdate] = useState(null)
  const [loading, setLoading] = useState(true)
  
  useEffect(() => {
    const handlePortfolioUpdate = (data) => {
      setPortfolio(data.portfolio)
      setPerformance(data.performance)
      setLastUpdate(new Date())
      setLoading(false)
    }
    
    // Subscribe to portfolio updates
    const subscribe = async () => {
      try {
        await webSocketService.subscribeToPortfolio()
        webSocketService.onMessage(MESSAGE_TYPES.PORTFOLIO_UPDATE, handlePortfolioUpdate)
      } catch (error) {
        logger.error('Failed to subscribe to portfolio updates:', error)
        setLoading(false)
      }
    }
    
    if (webSocketService.getConnectionState().state === 'connected') {
      subscribe()
    } else {
      webSocketService.on('connected', subscribe)
    }
    
    // Cleanup
    return () => {
      webSocketService.offMessage(MESSAGE_TYPES.PORTFOLIO_UPDATE)
      webSocketService.unsubscribe('portfolio').catch(logger.error)
    }
  }, [])
  
  return { portfolio, performance, lastUpdate, loading }
}

/**
 * Hook for market price updates
 */
export function useMarketPrices(symbols = []) {
  const [prices, setPrices] = useState({})
  const [lastUpdate, setLastUpdate] = useState(null)
  const [loading, setLoading] = useState(true)
  
  useEffect(() => {
    if (symbols.length === 0) return
    
    const handlePriceUpdate = (data) => {
      setPrices(prevPrices => ({
        ...prevPrices,
        [data.symbol]: {
          price: data.price,
          change: data.change,
          changePercent: data.changePercent,
          timestamp: data.timestamp
        }
      }))
      setLastUpdate(new Date())
      setLoading(false)
    }
    
    // Subscribe to market price updates
    const subscribe = async () => {
      try {
        await webSocketService.subscribeToMarketPrices(symbols)
        webSocketService.onMessage(MESSAGE_TYPES.PRICE_UPDATE, handlePriceUpdate)
      } catch (error) {
        logger.error('Failed to subscribe to market prices:', error)
        setLoading(false)
      }
    }
    
    if (webSocketService.getConnectionState().state === 'connected') {
      subscribe()
    } else {
      webSocketService.on('connected', subscribe)
    }
    
    // Cleanup
    return () => {
      webSocketService.offMessage(MESSAGE_TYPES.PRICE_UPDATE)
      webSocketService.unsubscribe('market-prices').catch(logger.error)
    }
  }, [symbols.join(',')])
  
  const getPrice = useCallback((symbol) => {
    return prices[symbol] || null
  }, [prices])
  
  return { prices, getPrice, lastUpdate, loading }
}

/**
 * Hook for real-time notifications
 */
export function useNotifications() {
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  
  useEffect(() => {
    const handleNotification = (data) => {
      const notification = {
        id: Date.now(),
        ...data,
        timestamp: new Date(),
        read: false
      }
      
      setNotifications(prev => [notification, ...prev.slice(0, 99)]) // Keep last 100
      setUnreadCount(prev => prev + 1)
      
      // Show browser notification if permission granted
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(notification.title, {
          body: notification.message,
          icon: '/favicon.ico'
        })
      }
    }
    
    // Subscribe to notifications
    const subscribe = async () => {
      try {
        await webSocketService.subscribeToNotifications()
        webSocketService.onMessage(MESSAGE_TYPES.NOTIFICATION, handleNotification)
      } catch (error) {
        logger.error('Failed to subscribe to notifications:', error)
      }
    }
    
    if (webSocketService.getConnectionState().state === 'connected') {
      subscribe()
    } else {
      webSocketService.on('connected', subscribe)
    }
    
    // Cleanup
    return () => {
      webSocketService.offMessage(MESSAGE_TYPES.NOTIFICATION)
      webSocketService.unsubscribe('notifications').catch(logger.error)
    }
  }, [])
  
  const markAsRead = useCallback((notificationId) => {
    setNotifications(prev => 
      prev.map(n => 
        n.id === notificationId ? { ...n, read: true } : n
      )
    )
    setUnreadCount(prev => Math.max(0, prev - 1))
  }, [])
  
  const markAllAsRead = useCallback(() => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })))
    setUnreadCount(0)
  }, [])
  
  const clearNotifications = useCallback(() => {
    setNotifications([])
    setUnreadCount(0)
  }, [])
  
  return {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    clearNotifications
  }
}

/**
 * Hook for transaction updates
 */
export function useTransactionUpdates() {
  const [transactions, setTransactions] = useState([])
  const [lastUpdate, setLastUpdate] = useState(null)
  
  useEffect(() => {
    const handleTransactionUpdate = (data) => {
      setTransactions(prev => {
        const existing = prev.find(t => t.id === data.transaction.id)
        if (existing) {
          // Update existing transaction
          return prev.map(t => 
            t.id === data.transaction.id ? data.transaction : t
          )
        } else {
          // Add new transaction
          return [data.transaction, ...prev.slice(0, 49)] // Keep last 50
        }
      })
      setLastUpdate(new Date())
    }
    
    // Subscribe to transaction updates
    const subscribe = async () => {
      try {
        await webSocketService.subscribeToTransactions()
        webSocketService.onMessage(MESSAGE_TYPES.TRANSACTION_UPDATE, handleTransactionUpdate)
      } catch (error) {
        logger.error('Failed to subscribe to transaction updates:', error)
      }
    }
    
    if (webSocketService.getConnectionState().state === 'connected') {
      subscribe()
    } else {
      webSocketService.on('connected', subscribe)
    }
    
    // Cleanup
    return () => {
      webSocketService.offMessage(MESSAGE_TYPES.TRANSACTION_UPDATE)
      webSocketService.unsubscribe('transactions').catch(logger.error)
    }
  }, [])
  
  return { transactions, lastUpdate }
}

/**
 * Hook for DeFi yield updates
 */
export function useDefiYieldUpdates(protocols = []) {
  const [yields, setYields] = useState({})
  const [lastUpdate, setLastUpdate] = useState(null)
  const [loading, setLoading] = useState(true)
  
  useEffect(() => {
    const handleYieldUpdate = (data) => {
      setYields(prevYields => ({
        ...prevYields,
        [data.protocol]: {
          apy: data.apy,
          tvl: data.tvl,
          risk: data.risk,
          timestamp: data.timestamp
        }
      }))
      setLastUpdate(new Date())
      setLoading(false)
    }
    
    // Subscribe to DeFi yield updates
    const subscribe = async () => {
      try {
        await webSocketService.subscribeToDefiYields(protocols)
        webSocketService.onMessage(MESSAGE_TYPES.DEFI_YIELD_UPDATE, handleYieldUpdate)
      } catch (error) {
        logger.error('Failed to subscribe to DeFi yields:', error)
        setLoading(false)
      }
    }
    
    if (protocols.length > 0) {
      if (webSocketService.getConnectionState().state === 'connected') {
        subscribe()
      } else {
        webSocketService.on('connected', subscribe)
      }
    }
    
    // Cleanup
    return () => {
      webSocketService.offMessage(MESSAGE_TYPES.DEFI_YIELD_UPDATE)
      webSocketService.unsubscribe('defi-yields').catch(logger.error)
    }
  }, [protocols.join(',')])
  
  return { yields, lastUpdate, loading }
}

/**
 * Hook for analytics updates
 */
export function useAnalyticsUpdates() {
  const [analytics, setAnalytics] = useState(null)
  const [lastUpdate, setLastUpdate] = useState(null)
  const [loading, setLoading] = useState(true)
  
  useEffect(() => {
    const handleAnalyticsUpdate = (data) => {
      setAnalytics(data)
      setLastUpdate(new Date())
      setLoading(false)
    }
    
    // Subscribe to analytics updates
    const subscribe = async () => {
      try {
        await webSocketService.subscribeToAnalytics()
        webSocketService.onMessage(MESSAGE_TYPES.ANALYTICS_UPDATE, handleAnalyticsUpdate)
      } catch (error) {
        logger.error('Failed to subscribe to analytics updates:', error)
        setLoading(false)
      }
    }
    
    if (webSocketService.getConnectionState().state === 'connected') {
      subscribe()
    } else {
      webSocketService.on('connected', subscribe)
    }
    
    // Cleanup
    return () => {
      webSocketService.offMessage(MESSAGE_TYPES.ANALYTICS_UPDATE)
      webSocketService.unsubscribe('analytics').catch(logger.error)
    }
  }, [])
  
  return { analytics, lastUpdate, loading }
}

/**
 * Hook for custom message handling
 */
export function useWebSocketMessage(messageType, handler) {
  const handlerRef = useRef(handler)
  handlerRef.current = handler
  
  useEffect(() => {
    const messageHandler = (data, message) => {
      handlerRef.current(data, message)
    }
    
    webSocketService.onMessage(messageType, messageHandler)
    
    return () => {
      webSocketService.offMessage(messageType)
    }
  }, [messageType])
}

/**
 * Hook for requesting browser notification permission
 */
export function useNotificationPermission() {
  const [permission, setPermission] = useState('default')
  
  useEffect(() => {
    if ('Notification' in window) {
      setPermission(Notification.permission)
    }
  }, [])
  
  const requestPermission = useCallback(async () => {
    if ('Notification' in window) {
      const result = await Notification.requestPermission()
      setPermission(result)
      return result
    }
    return 'denied'
  }, [])
  
  return { permission, requestPermission }
}