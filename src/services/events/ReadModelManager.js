/**
 * Read Model Manager - Production-Grade Read Model Management
 * Handles read model creation, updates, and querying for CQRS
 */

import { eventBus } from './EventBus.js'
import { eventStore } from './EventStore.js'
import secureLogger from '../../utils/secureLogger.js'

/**
 * Read Model Manager
 * Manages read models for efficient querying in CQRS architecture
 */
export class ReadModelManager {
  constructor(config = {}) {
    this.config = {
      rebuildThreshold: config.rebuildThreshold || 1000,
      maxCacheSize: config.maxCacheSize || 10000,
      refreshInterval: config.refreshInterval || 60000, // 1 minute
      enableCaching: config.enableCaching !== false,
      ...config
    }
    
    this.readModels = new Map()
    this.projections = new Map()
    this.subscriptions = new Map()
    this.cache = new Map()
    this.isInitialized = false
    
    this.setupEventHandlers()
  }

  /**
   * Initialize read model manager
   */
  async initialize() {
    if (this.isInitialized) {
      return
    }

    try {
      // Register default read models
      await this.registerDefaultReadModels()
      
      // Start background processes
      this.startBackgroundProcesses()
      
      this.isInitialized = true
      
      secureLogger.audit('READ_MODEL_MANAGER_INITIALIZED', {
        readModelCount: this.readModels.size,
        projectionCount: this.projections.size
      })
      
    } catch (error) {
      secureLogger.audit('READ_MODEL_MANAGER_INIT_FAILED', {
        error: error.message
      })
      throw error
    }
  }

  /**
   * Register a read model
   */
  async registerReadModel(name, definition) {
    try {
      const readModel = {
        name,
        eventTypes: definition.eventTypes || [],
        projectionFunction: definition.projectionFunction,
        initialState: definition.initialState || {},
        reducer: definition.reducer,
        query: definition.query || this.defaultQuery,
        cache: new Map(),
        lastUpdated: null,
        version: 0,
        eventCount: 0
      }

      this.readModels.set(name, readModel)

      // Subscribe to relevant events
      if (readModel.eventTypes.length > 0) {
        readModel.eventTypes.forEach(eventType => {
          const subscription = (event) => this.handleEventForReadModel(name, event)
          eventBus.on(eventType, subscription)
          
          if (!this.subscriptions.has(name)) {
            this.subscriptions.set(name, [])
          }
          this.subscriptions.get(name).push({ eventType, handler: subscription })
        })
      }

      // Build initial state
      await this.rebuildReadModel(name)

      secureLogger.audit('READ_MODEL_REGISTERED', {
        name,
        eventTypes: readModel.eventTypes,
        initialStateKeys: Object.keys(readModel.initialState)
      })

      return readModel

    } catch (error) {
      secureLogger.audit('READ_MODEL_REGISTRATION_FAILED', {
        name,
        error: error.message
      })
      throw error
    }
  }

  /**
   * Handle event for specific read model
   */
  async handleEventForReadModel(readModelName, event) {
    const readModel = this.readModels.get(readModelName)
    if (!readModel) {
      return
    }

    try {
      // Apply event to read model
      if (readModel.reducer) {
        const currentState = await this.getReadModelState(readModelName)
        const newState = readModel.reducer(currentState, event)
        
        // Update projection
        this.projections.set(readModelName, newState)
        
        // Clear relevant cache entries
        if (this.config.enableCaching) {
          this.invalidateCache(readModelName, event)
        }
        
        // Update metadata
        readModel.lastUpdated = new Date().toISOString()
        readModel.version++
        readModel.eventCount++
        
        secureLogger.debug('READ_MODEL_UPDATED', {
          readModelName,
          eventType: event.type,
          version: readModel.version
        })
      }

    } catch (error) {
      secureLogger.audit('READ_MODEL_UPDATE_FAILED', {
        readModelName,
        eventType: event.type,
        error: error.message
      })
    }
  }

  /**
   * Query a read model
   */
  async queryReadModel(readModelName, query = {}, options = {}) {
    if (!this.isInitialized) {
      await this.initialize()
    }

    const readModel = this.readModels.get(readModelName)
    if (!readModel) {
      throw new Error(`Read model '${readModelName}' not found`)
    }

    try {
      // Check cache first
      const cacheKey = this.generateCacheKey(readModelName, query)
      if (this.config.enableCaching && this.cache.has(cacheKey)) {
        const cached = this.cache.get(cacheKey)
        if (Date.now() - cached.timestamp < (options.maxAge || 60000)) {
          return cached.data
        }
      }

      // Get current state
      const state = await this.getReadModelState(readModelName)
      
      // Apply query
      let result
      if (readModel.query) {
        result = await readModel.query(state, query, options)
      } else {
        result = this.defaultQuery(state, query, options)
      }

      // Cache result
      if (this.config.enableCaching) {
        this.cache.set(cacheKey, {
          data: result,
          timestamp: Date.now()
        })
        
        // Cleanup cache if too large
        this.cleanupCache()
      }

      return result

    } catch (error) {
      secureLogger.audit('READ_MODEL_QUERY_FAILED', {
        readModelName,
        query,
        error: error.message
      })
      throw error
    }
  }

  /**
   * Get read model state
   */
  async getReadModelState(readModelName) {
    const readModel = this.readModels.get(readModelName)
    if (!readModel) {
      throw new Error(`Read model '${readModelName}' not found`)
    }

    let state = this.projections.get(readModelName)
    if (!state) {
      state = readModel.initialState
    }

    return state
  }

  /**
   * Rebuild read model from events
   */
  async rebuildReadModel(readModelName) {
    const readModel = this.readModels.get(readModelName)
    if (!readModel) {
      throw new Error(`Read model '${readModelName}' not found`)
    }

    try {
      secureLogger.audit('READ_MODEL_REBUILD_STARTED', { readModelName })

      let state = readModel.initialState
      
      // Process events for each relevant event type
      for (const eventType of readModel.eventTypes) {
        const { events } = await eventStore.readEventsByType(eventType)
        
        for (const event of events) {
          if (readModel.reducer) {
            state = readModel.reducer(state, event)
          }
        }
      }

      // Update projection
      this.projections.set(readModelName, state)
      
      // Update metadata
      readModel.lastUpdated = new Date().toISOString()
      readModel.version++
      
      // Clear cache for this read model
      this.invalidateCache(readModelName)

      secureLogger.audit('READ_MODEL_REBUILD_COMPLETED', {
        readModelName,
        newVersion: readModel.version
      })

      return state

    } catch (error) {
      secureLogger.audit('READ_MODEL_REBUILD_FAILED', {
        readModelName,
        error: error.message
      })
      throw error
    }
  }

  /**
   * Get read model statistics
   */
  getReadModelStats(readModelName) {
    const readModel = this.readModels.get(readModelName)
    if (!readModel) {
      return null
    }

    return {
      name: readModel.name,
      eventTypes: readModel.eventTypes,
      version: readModel.version,
      eventCount: readModel.eventCount,
      lastUpdated: readModel.lastUpdated,
      cacheSize: readModel.cache.size
    }
  }

  /**
   * List all read models
   */
  listReadModels() {
    return Array.from(this.readModels.keys()).map(name => ({
      name,
      ...this.getReadModelStats(name)
    }))
  }

  /**
   * Register default read models
   */
  async registerDefaultReadModels() {
    // User Profile Read Model
    await this.registerReadModel('user-profiles', {
      eventTypes: ['user.registered', 'user.updated', 'user.preferences.updated'],
      initialState: { users: new Map() },
      reducer: this.userProfileReducer,
      query: this.userProfileQuery
    })

    // Portfolio Read Model
    await this.registerReadModel('portfolios', {
      eventTypes: ['portfolio.created', 'portfolio.updated', 'asset.added', 'asset.removed'],
      initialState: { portfolios: new Map() },
      reducer: this.portfolioReducer,
      query: this.portfolioQuery
    })

    // Transaction History Read Model
    await this.registerReadModel('transaction-history', {
      eventTypes: ['transaction.initiated', 'transaction.completed', 'transaction.failed'],
      initialState: { transactions: [], transactionsByUser: new Map() },
      reducer: this.transactionReducer,
      query: this.transactionQuery
    })

    // Market Data Read Model
    await this.registerReadModel('market-data', {
      eventTypes: ['market.price.updated', 'market.data.refreshed'],
      initialState: { prices: new Map(), lastUpdated: null },
      reducer: this.marketDataReducer,
      query: this.marketDataQuery
    })

    // Analytics Read Model
    await this.registerReadModel('analytics', {
      eventTypes: ['user.action', 'page.viewed', 'feature.used'],
      initialState: { events: [], userStats: new Map(), pageViews: new Map() },
      reducer: this.analyticsReducer,
      query: this.analyticsQuery
    })
  }

  /**
   * Reducers for default read models
   */
  userProfileReducer(state, event) {
    const newState = { ...state, users: new Map(state.users) }
    
    switch (event.type) {
      case 'user.registered':
        newState.users.set(event.data.userId, {
          userId: event.data.userId,
          email: event.data.email,
          profile: event.data.profile,
          createdAt: event.timestamp,
          updatedAt: event.timestamp
        })
        break
        
      case 'user.updated':
      case 'user.preferences.updated':
        const existingUser = newState.users.get(event.data.userId)
        if (existingUser) {
          newState.users.set(event.data.userId, {
            ...existingUser,
            ...event.data,
            updatedAt: event.timestamp
          })
        }
        break
    }
    
    return newState
  }

  portfolioReducer(state, event) {
    const newState = { ...state, portfolios: new Map(state.portfolios) }
    
    switch (event.type) {
      case 'portfolio.created':
        newState.portfolios.set(event.data.userId, {
          userId: event.data.userId,
          totalValue: 0,
          assets: [],
          performance: { daily: 0, total: 0 },
          createdAt: event.timestamp,
          updatedAt: event.timestamp
        })
        break
        
      case 'portfolio.updated':
        const existing = newState.portfolios.get(event.data.userId)
        if (existing) {
          newState.portfolios.set(event.data.userId, {
            ...existing,
            totalValue: event.data.totalValue,
            performance: event.data.performance,
            updatedAt: event.timestamp
          })
        }
        break
        
      case 'asset.added':
        const portfolio = newState.portfolios.get(event.data.userId)
        if (portfolio) {
          portfolio.assets.push(event.data.asset)
          portfolio.updatedAt = event.timestamp
        }
        break
        
      case 'asset.removed':
        const portfolioToUpdate = newState.portfolios.get(event.data.userId)
        if (portfolioToUpdate) {
          portfolioToUpdate.assets = portfolioToUpdate.assets.filter(
            asset => asset.symbol !== event.data.assetSymbol
          )
          portfolioToUpdate.updatedAt = event.timestamp
        }
        break
    }
    
    return newState
  }

  transactionReducer(state, event) {
    const newState = { 
      ...state, 
      transactions: [...state.transactions],
      transactionsByUser: new Map(state.transactionsByUser)
    }
    
    const transaction = {
      transactionId: event.data.transactionId,
      userId: event.data.userId,
      type: event.data.type,
      amount: event.data.amount,
      status: event.type.split('.')[1], // initiated, completed, failed
      timestamp: event.timestamp,
      details: event.data
    }
    
    // Add to main list
    newState.transactions.push(transaction)
    
    // Add to user-specific list
    if (!newState.transactionsByUser.has(event.data.userId)) {
      newState.transactionsByUser.set(event.data.userId, [])
    }
    newState.transactionsByUser.get(event.data.userId).push(transaction)
    
    // Keep only recent transactions
    if (newState.transactions.length > 10000) {
      newState.transactions = newState.transactions.slice(-10000)
    }
    
    return newState
  }

  marketDataReducer(state, event) {
    const newState = { ...state, prices: new Map(state.prices) }
    
    switch (event.type) {
      case 'market.price.updated':
        newState.prices.set(event.data.symbol, {
          symbol: event.data.symbol,
          price: event.data.price,
          change24h: event.data.change24h,
          volume: event.data.volume,
          timestamp: event.timestamp
        })
        newState.lastUpdated = event.timestamp
        break
        
      case 'market.data.refreshed':
        event.data.prices.forEach(priceData => {
          newState.prices.set(priceData.symbol, {
            ...priceData,
            timestamp: event.timestamp
          })
        })
        newState.lastUpdated = event.timestamp
        break
    }
    
    return newState
  }

  analyticsReducer(state, event) {
    const newState = { 
      ...state, 
      events: [...state.events].slice(-1000), // Keep last 1000 events
      userStats: new Map(state.userStats),
      pageViews: new Map(state.pageViews)
    }
    
    // Add event
    newState.events.push({
      type: event.type,
      userId: event.data.userId,
      timestamp: event.timestamp,
      data: event.data
    })
    
    // Update user stats
    if (event.data.userId) {
      const userStats = newState.userStats.get(event.data.userId) || { eventCount: 0, lastSeen: null }
      userStats.eventCount++
      userStats.lastSeen = event.timestamp
      newState.userStats.set(event.data.userId, userStats)
    }
    
    // Update page view stats
    if (event.type === 'page.viewed' && event.data.page) {
      const pageStats = newState.pageViews.get(event.data.page) || { count: 0, uniqueUsers: new Set() }
      pageStats.count++
      if (event.data.userId) {
        pageStats.uniqueUsers.add(event.data.userId)
      }
      newState.pageViews.set(event.data.page, pageStats)
    }
    
    return newState
  }

  /**
   * Query functions for default read models
   */
  userProfileQuery(state, query, options) {
    if (query.userId) {
      return state.users.get(query.userId) || null
    }
    
    const users = Array.from(state.users.values())
    
    if (query.email) {
      return users.find(user => user.email === query.email) || null
    }
    
    // Return paginated list
    const offset = query.offset || 0
    const limit = query.limit || 50
    
    return {
      users: users.slice(offset, offset + limit),
      total: users.length,
      offset,
      limit
    }
  }

  portfolioQuery(state, query, options) {
    if (query.userId) {
      return state.portfolios.get(query.userId) || null
    }
    
    const portfolios = Array.from(state.portfolios.values())
    
    return {
      portfolios: portfolios.slice(0, query.limit || 50),
      total: portfolios.length
    }
  }

  transactionQuery(state, query, options) {
    let transactions = state.transactions
    
    if (query.userId) {
      transactions = state.transactionsByUser.get(query.userId) || []
    }
    
    if (query.type) {
      transactions = transactions.filter(tx => tx.type === query.type)
    }
    
    if (query.status) {
      transactions = transactions.filter(tx => tx.status === query.status)
    }
    
    if (query.fromDate) {
      transactions = transactions.filter(tx => new Date(tx.timestamp) >= new Date(query.fromDate))
    }
    
    if (query.toDate) {
      transactions = transactions.filter(tx => new Date(tx.timestamp) <= new Date(query.toDate))
    }
    
    // Sort by timestamp (newest first)
    transactions.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    
    const offset = query.offset || 0
    const limit = query.limit || 50
    
    return {
      transactions: transactions.slice(offset, offset + limit),
      total: transactions.length,
      offset,
      limit
    }
  }

  marketDataQuery(state, query, options) {
    if (query.symbol) {
      return state.prices.get(query.symbol) || null
    }
    
    const prices = Array.from(state.prices.values())
    
    if (query.symbols && Array.isArray(query.symbols)) {
      return prices.filter(price => query.symbols.includes(price.symbol))
    }
    
    return {
      prices: prices.slice(0, query.limit || 100),
      total: prices.length,
      lastUpdated: state.lastUpdated
    }
  }

  analyticsQuery(state, query, options) {
    if (query.type === 'user-stats' && query.userId) {
      return state.userStats.get(query.userId) || null
    }
    
    if (query.type === 'page-views') {
      const pageViews = Array.from(state.pageViews.entries()).map(([page, stats]) => ({
        page,
        count: stats.count,
        uniqueUsers: stats.uniqueUsers.size
      }))
      
      return pageViews.sort((a, b) => b.count - a.count).slice(0, query.limit || 10)
    }
    
    // Default: return recent events
    const events = state.events.slice(-(query.limit || 100))
    
    return {
      events,
      total: state.events.length,
      totalUsers: state.userStats.size,
      totalPageViews: state.pageViews.size
    }
  }

  defaultQuery(state, query, options) {
    return state
  }

  /**
   * Utility methods
   */
  generateCacheKey(readModelName, query) {
    return `${readModelName}:${JSON.stringify(query)}`
  }

  invalidateCache(readModelName, event = null) {
    if (!this.config.enableCaching) {
      return
    }

    // Remove all cache entries for this read model
    for (const [key, _] of this.cache) {
      if (key.startsWith(readModelName + ':')) {
        this.cache.delete(key)
      }
    }
  }

  cleanupCache() {
    if (this.cache.size > this.config.maxCacheSize) {
      // Remove oldest entries
      const entries = Array.from(this.cache.entries())
      entries.sort((a, b) => a[1].timestamp - b[1].timestamp)
      
      const toRemove = entries.slice(0, Math.floor(this.config.maxCacheSize * 0.2))
      toRemove.forEach(([key]) => this.cache.delete(key))
    }
  }

  setupEventHandlers() {
    // Setup cache cleanup
    if (typeof setInterval !== 'undefined') {
      setInterval(() => {
        this.cleanupCache()
      }, this.config.refreshInterval)
    }
  }

  startBackgroundProcesses() {
    // Start any background processes needed
  }

  /**
   * Shutdown
   */
  async shutdown() {
    // Unsubscribe from all events
    for (const [readModelName, subscriptions] of this.subscriptions) {
      subscriptions.forEach(({ eventType, handler }) => {
        eventBus.off(eventType, handler)
      })
    }
    
    this.isInitialized = false
    
    secureLogger.audit('READ_MODEL_MANAGER_SHUTDOWN', {
      readModelCount: this.readModels.size,
      projectionCount: this.projections.size
    })
  }
}

// Create and export singleton instance
export const readModelManager = new ReadModelManager()

export default readModelManager