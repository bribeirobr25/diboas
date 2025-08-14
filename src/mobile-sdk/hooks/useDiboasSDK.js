/**
 * React Native Hooks for diBoaS SDK
 * Provides easy-to-use React hooks for SDK integration
 */

import { useState, useEffect, useCallback, useRef, useContext, createContext } from 'react'
import DiboasSDK from '../DiboasSDK.js'

// SDK Context
const DiboasSDKContext = createContext(null)

/**
 * SDK Provider Component
 */
export function DiboasSDKProvider({ config, children }) {
  const [sdk, setSdk] = useState(null)
  const [isInitialized, setIsInitialized] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    const initializeSDK = async () => {
      try {
        const sdkInstance = new DiboasSDK(config)
        await sdkInstance.initialize()
        setSdk(sdkInstance)
        setIsInitialized(true)
      } catch (err) {
        setError(err)
        console.error('Failed to initialize diBoaS SDK:', err)
      }
    }

    initializeSDK()

    return () => {
      if (sdk) {
        sdk.destroy()
      }
    }
  }, [])

  return (
    <DiboasSDKContext.Provider value={{ sdk, isInitialized, error }}>
      {children}
    </DiboasSDKContext.Provider>
  )
}

/**
 * Main SDK hook
 */
export function useDiboasSDK() {
  const context = useContext(DiboasSDKContext)
  
  if (!context) {
    throw new Error('useDiboasSDK must be used within DiboasSDKProvider')
  }

  return context
}

/**
 * Authentication hooks
 */
export function useAuth() {
  const { sdk, isInitialized } = useDiboasSDK()
  const [user, setUser] = useState(null)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!sdk || !isInitialized) return

    // Set initial auth state
    setUser(sdk.user)
    setIsAuthenticated(!!sdk.authToken)

    // Listen for auth events
    const handleLogin = (userData) => {
      setUser(userData)
      setIsAuthenticated(true)
      setError(null)
    }

    const handleLogout = () => {
      setUser(null)
      setIsAuthenticated(false)
      setError(null)
    }

    sdk.on('auth:login', handleLogin)
    sdk.on('auth:logout', handleLogout)

    return () => {
      sdk.off('auth:login', handleLogin)
      sdk.off('auth:logout', handleLogout)
    }
  }, [sdk, isInitialized])

  const login = useCallback(async (credentials) => {
    if (!sdk) return

    setIsLoading(true)
    setError(null)

    try {
      const result = await sdk.login(credentials)
      return result
    } catch (err) {
      setError(err)
      throw err
    } finally {
      setIsLoading(false)
    }
  }, [sdk])

  const loginWithBiometrics = useCallback(async () => {
    if (!sdk) return

    setIsLoading(true)
    setError(null)

    try {
      const result = await sdk.loginWithBiometrics()
      return result
    } catch (err) {
      setError(err)
      throw err
    } finally {
      setIsLoading(false)
    }
  }, [sdk])

  const loginWithSocial = useCallback(async (provider) => {
    if (!sdk) return

    setIsLoading(true)
    setError(null)

    try {
      const result = await sdk.loginWithSocial(provider)
      return result
    } catch (err) {
      setError(err)
      throw err
    } finally {
      setIsLoading(false)
    }
  }, [sdk])

  const loginWithWallet = useCallback(async (walletData) => {
    if (!sdk) return

    setIsLoading(true)
    setError(null)

    try {
      const result = await sdk.loginWithWallet(walletData)
      return result
    } catch (err) {
      setError(err)
      throw err
    } finally {
      setIsLoading(false)
    }
  }, [sdk])

  const logout = useCallback(async () => {
    if (!sdk) return

    setIsLoading(true)
    try {
      await sdk.logout()
    } catch (err) {
      setError(err)
      throw err
    } finally {
      setIsLoading(false)
    }
  }, [sdk])

  return {
    user,
    isAuthenticated,
    isLoading,
    error,
    login,
    loginWithBiometrics,
    loginWithSocial,
    loginWithWallet,
    logout
  }
}

/**
 * Portfolio hooks
 */
export function usePortfolio() {
  const { sdk, isInitialized } = useDiboasSDK()
  const [portfolio, setPortfolio] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [lastUpdate, setLastUpdate] = useState(null)

  const fetchPortfolio = useCallback(async () => {
    if (!sdk || !isInitialized) return

    setLoading(true)
    setError(null)

    try {
      const portfolioData = await sdk.getPortfolio()
      setPortfolio(portfolioData)
      setLastUpdate(new Date())
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }, [sdk, isInitialized])

  useEffect(() => {
    fetchPortfolio()
  }, [fetchPortfolio])

  return {
    portfolio,
    loading,
    error,
    lastUpdate,
    refresh: fetchPortfolio
  }
}

export function usePortfolioPerformance(timeframe = '1M') {
  const { sdk, isInitialized } = useDiboasSDK()
  const [performance, setPerformance] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const fetchPerformance = useCallback(async () => {
    if (!sdk || !isInitialized) return

    setLoading(true)
    setError(null)

    try {
      const performanceData = await sdk.getPortfolioPerformance(timeframe)
      setPerformance(performanceData)
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }, [sdk, isInitialized, timeframe])

  useEffect(() => {
    fetchPerformance()
  }, [fetchPerformance])

  return {
    performance,
    loading,
    error,
    refresh: fetchPerformance
  }
}

/**
 * Transactions hooks
 */
export function useTransactions(filters = {}) {
  const { sdk, isInitialized } = useDiboasSDK()
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const filtersRef = useRef(filters)

  const fetchTransactions = useCallback(async () => {
    if (!sdk || !isInitialized) return

    setLoading(true)
    setError(null)

    try {
      const transactionData = await sdk.getTransactions(filtersRef.current)
      setTransactions(transactionData)
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }, [sdk, isInitialized])

  useEffect(() => {
    filtersRef.current = filters
    fetchTransactions()
  }, [filters, fetchTransactions])

  const createTransaction = useCallback(async (transactionData) => {
    if (!sdk) return

    setError(null)

    try {
      const result = await sdk.createTransaction(transactionData)
      
      // Refresh transactions list
      await fetchTransactions()
      
      return result
    } catch (err) {
      setError(err)
      throw err
    }
  }, [sdk, fetchTransactions])

  return {
    transactions,
    loading,
    error,
    refresh: fetchTransactions,
    createTransaction
  }
}

/**
 * Market data hooks
 */
export function useMarketPrices(symbols = []) {
  const { sdk, isInitialized } = useDiboasSDK()
  const [prices, setPrices] = useState({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [lastUpdate, setLastUpdate] = useState(null)

  const fetchPrices = useCallback(async () => {
    if (!sdk || !isInitialized || symbols.length === 0) return

    setLoading(true)
    setError(null)

    try {
      const priceData = await sdk.getMarketPrices(symbols)
      setPrices(priceData)
      setLastUpdate(new Date())
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }, [sdk, isInitialized, symbols.join(',')])

  useEffect(() => {
    fetchPrices()
  }, [fetchPrices])

  return {
    prices,
    loading,
    error,
    lastUpdate,
    refresh: fetchPrices
  }
}

export function useMarketPrice(symbol) {
  const { sdk, isInitialized } = useDiboasSDK()
  const [price, setPrice] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [lastUpdate, setLastUpdate] = useState(null)

  const fetchPrice = useCallback(async () => {
    if (!sdk || !isInitialized || !symbol) return

    setLoading(true)
    setError(null)

    try {
      const priceData = await sdk.getMarketPrice(symbol)
      setPrice(priceData)
      setLastUpdate(new Date())
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }, [sdk, isInitialized, symbol])

  useEffect(() => {
    fetchPrice()
  }, [fetchPrice])

  return {
    price,
    loading,
    error,
    lastUpdate,
    refresh: fetchPrice
  }
}

/**
 * Real-time WebSocket hooks
 */
export function useRealtimeData(channel, options = {}) {
  const { sdk, isInitialized } = useDiboasSDK()
  const [data, setData] = useState(null)
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState(null)
  const subscriptionRef = useRef(false)

  useEffect(() => {
    if (!sdk || !isInitialized || !channel || subscriptionRef.current) return

    const subscribeToChannel = async () => {
      try {
        subscriptionRef.current = true
        
        await sdk.subscribe(channel, (newData) => {
          setData(newData)
          setError(null)
        })

        setConnected(true)
      } catch (err) {
        setError(err)
        setConnected(false)
      }
    }

    // Listen for WebSocket connection events
    const handleConnected = () => {
      setConnected(true)
      subscribeToChannel()
    }

    const handleDisconnected = () => {
      setConnected(false)
      subscriptionRef.current = false
    }

    const handleError = (err) => {
      setError(err)
    }

    sdk.on('websocket:connected', handleConnected)
    sdk.on('websocket:disconnected', handleDisconnected)
    sdk.on('websocket:error', handleError)

    // Subscribe if already connected
    if (sdk.websocketClient?.isConnected) {
      subscribeToChannel()
    }

    return () => {
      sdk.off('websocket:connected', handleConnected)
      sdk.off('websocket:disconnected', handleDisconnected)
      sdk.off('websocket:error', handleError)

      if (subscriptionRef.current) {
        sdk.unsubscribe(channel)
        subscriptionRef.current = false
      }
    }
  }, [sdk, isInitialized, channel])

  return {
    data,
    connected,
    error
  }
}

export function usePortfolioUpdates() {
  const { data, connected, error } = useRealtimeData('portfolio')
  
  return {
    portfolio: data?.portfolio || null,
    performance: data?.performance || null,
    connected,
    error
  }
}

export function usePriceUpdates(symbols = []) {
  const { data, connected, error } = useRealtimeData('market-prices')
  const [prices, setPrices] = useState({})

  useEffect(() => {
    if (data && data.symbol && symbols.includes(data.symbol)) {
      setPrices(prev => ({
        ...prev,
        [data.symbol]: data
      }))
    }
  }, [data, symbols])

  return {
    prices,
    connected,
    error
  }
}

/**
 * Analytics hook
 */
export function useAnalytics() {
  const { sdk, isInitialized } = useDiboasSDK()

  const track = useCallback((eventType, properties = {}) => {
    if (sdk && isInitialized) {
      sdk.trackEvent(eventType, properties)
    }
  }, [sdk, isInitialized])

  const trackScreenView = useCallback((screenName, properties = {}) => {
    track('screen_view', {
      screenName,
      ...properties
    })
  }, [track])

  const trackButtonPress = useCallback((buttonName, properties = {}) => {
    track('button_press', {
      buttonName,
      ...properties
    })
  }, [track])

  const trackTransaction = useCallback((type, transactionData) => {
    track('transaction', {
      type,
      ...transactionData
    })
  }, [track])

  return {
    track,
    trackScreenView,
    trackButtonPress,
    trackTransaction
  }
}

/**
 * Network status hook
 */
export function useNetworkStatus() {
  const { sdk, isInitialized } = useDiboasSDK()
  const [isConnected, setIsConnected] = useState(true)
  const [connectionType, setConnectionType] = useState(null)

  useEffect(() => {
    if (!sdk || !isInitialized) return

    // Set initial state from device info
    if (sdk.deviceInfo) {
      setIsConnected(sdk.deviceInfo.isConnected)
      setConnectionType(sdk.deviceInfo.connectionType)
    }

    // Listen for network events
    const handleOnline = () => {
      setIsConnected(true)
    }

    const handleOffline = () => {
      setIsConnected(false)
    }

    sdk.on('network:online', handleOnline)
    sdk.on('network:offline', handleOffline)

    return () => {
      sdk.off('network:online', handleOnline)
      sdk.off('network:offline', handleOffline)
    }
  }, [sdk, isInitialized])

  return {
    isConnected,
    connectionType
  }
}

/**
 * Push notifications hook
 */
export function useNotifications() {
  const { sdk, isInitialized } = useDiboasSDK()
  const [notifications, setNotifications] = useState([])
  const [lastNotification, setLastNotification] = useState(null)

  useEffect(() => {
    if (!sdk || !isInitialized) return

    const handleNotificationReceived = (notification) => {
      setLastNotification(notification)
      setNotifications(prev => [notification, ...prev.slice(0, 49)]) // Keep last 50
    }

    const handleNotificationOpened = (notification) => {
      setLastNotification(notification)
      // Handle notification tap
    }

    const handleInitialNotification = (notification) => {
      if (notification) {
        setLastNotification(notification)
        // Handle app opened from notification
      }
    }

    sdk.on('notification:received', handleNotificationReceived)
    sdk.on('notification:opened', handleNotificationOpened)
    sdk.on('notification:initial', handleInitialNotification)

    return () => {
      sdk.off('notification:received', handleNotificationReceived)
      sdk.off('notification:opened', handleNotificationOpened)
      sdk.off('notification:initial', handleInitialNotification)
    }
  }, [sdk, isInitialized])

  return {
    notifications,
    lastNotification
  }
}

/**
 * SDK status hook
 */
export function useSDKStatus() {
  const { sdk, isInitialized, error } = useDiboasSDK()
  const [status, setStatus] = useState(null)

  useEffect(() => {
    if (sdk) {
      setStatus(sdk.getStatus())
    }
  }, [sdk, isInitialized, error])

  return status
}

/**
 * Error handling hook
 */
export function useErrorHandler() {
  const [errors, setErrors] = useState([])

  const addError = useCallback((error) => {
    const errorWithId = {
      id: Date.now(),
      error,
      timestamp: new Date()
    }
    setErrors(prev => [errorWithId, ...prev.slice(0, 9)]) // Keep last 10
  }, [])

  const removeError = useCallback((id) => {
    setErrors(prev => prev.filter(e => e.id !== id))
  }, [])

  const clearErrors = useCallback(() => {
    setErrors([])
  }, [])

  return {
    errors,
    addError,
    removeError,
    clearErrors
  }
}

/**
 * Custom hook for caching
 */
export function useCache() {
  const { sdk } = useDiboasSDK()

  const set = useCallback((key, value, ttl) => {
    if (sdk?.cache) {
      sdk.cache.set(key, value, ttl)
    }
  }, [sdk])

  const get = useCallback((key) => {
    return sdk?.cache?.get(key) || null
  }, [sdk])

  const remove = useCallback((key) => {
    if (sdk?.cache) {
      sdk.cache.delete(key)
    }
  }, [sdk])

  const clear = useCallback(() => {
    if (sdk?.cache) {
      sdk.cache.clear()
    }
  }, [sdk])

  return {
    set,
    get,
    remove,
    clear
  }
}