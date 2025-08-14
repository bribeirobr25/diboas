/**
 * Event Store - Production-Grade Event Storage
 * Handles event persistence, retrieval, and streaming
 */

import { eventBus } from './EventBus.js'
import secureLogger from '../../utils/secureLogger.js'
import { getCurrentEnvironment } from '../../config/environments.js'

/**
 * Event Store Implementation
 * Provides persistent event storage with snapshots and projections
 */
export class EventStore {
  constructor(config = {}) {
    this.config = {
      batchSize: config.batchSize || 100,
      snapshotInterval: config.snapshotInterval || 100,
      maxEventsPerStream: config.maxEventsPerStream || 10000,
      retentionPeriodDays: config.retentionPeriodDays || 90,
      enableSnapshots: config.enableSnapshots !== false,
      enableProjections: config.enableProjections !== false,
      ...config
    }
    
    // In-memory storage for development/testing
    // In production, this would be replaced with persistent database
    this.events = new Map() // streamId -> events[]
    this.snapshots = new Map() // streamId -> snapshot
    this.projections = new Map() // projectionName -> data
    this.metadata = new Map() // streamId -> metadata
    this.eventIndex = new Map() // eventType -> events[]
    this.globalEventLog = [] // All events in order
    
    this.eventCounter = 0
    this.isInitialized = false
    
    this.setupEventHandlers()
  }

  /**
   * Initialize event store
   */
  async initialize() {
    if (this.isInitialized) {
      return
    }

    try {
      // In production, this would connect to database and create tables/collections
      await this.createSchema()
      
      // Load existing snapshots and projections
      await this.loadSnapshots()
      await this.loadProjections()
      
      this.isInitialized = true
      
      secureLogger.audit('EVENT_STORE_INITIALIZED', {
        environment: getCurrentEnvironment(),
        config: {
          batchSize: this.config.batchSize,
          snapshotInterval: this.config.snapshotInterval,
          enableSnapshots: this.config.enableSnapshots,
          enableProjections: this.config.enableProjections
        }
      })
    } catch (error) {
      secureLogger.audit('EVENT_STORE_INIT_FAILED', {
        error: error.message
      })
      throw error
    }
  }

  /**
   * Append events to a stream
   */
  async appendEvents(streamId, events, expectedVersion = null) {
    if (!this.isInitialized) {
      await this.initialize()
    }

    try {
      // Validate input
      if (!streamId || !Array.isArray(events) || events.length === 0) {
        throw new Error('Invalid stream ID or events')
      }

      // Check optimistic concurrency if expected version provided
      if (expectedVersion !== null) {
        const currentVersion = await this.getStreamVersion(streamId)
        if (currentVersion !== expectedVersion) {
          throw new Error(`Concurrency conflict: expected version ${expectedVersion}, got ${currentVersion}`)
        }
      }

      // Get current stream
      let streamEvents = this.events.get(streamId) || []
      const currentVersion = streamEvents.length

      // Prepare events for storage
      const eventsToStore = events.map((event, index) => ({
        ...event,
        streamId,
        version: currentVersion + index + 1,
        eventId: event.eventId || this.generateEventId(),
        timestamp: event.timestamp || new Date().toISOString(),
        globalPosition: this.eventCounter++,
        metadata: {
          ...event.metadata,
          correlationId: event.metadata?.correlationId || this.generateCorrelationId(),
          causationId: event.metadata?.causationId,
          userId: event.metadata?.userId,
          source: event.metadata?.source || 'event-store'
        }
      }))

      // Append to stream
      streamEvents = [...streamEvents, ...eventsToStore]
      this.events.set(streamId, streamEvents)

      // Add to global event log
      this.globalEventLog.push(...eventsToStore)

      // Update event index by type
      eventsToStore.forEach(event => {
        if (!this.eventIndex.has(event.type)) {
          this.eventIndex.set(event.type, [])
        }
        this.eventIndex.get(event.type).push(event)
      })

      // Update stream metadata
      this.updateStreamMetadata(streamId, eventsToStore.length)

      // Create snapshot if needed
      if (this.config.enableSnapshots && 
          streamEvents.length % this.config.snapshotInterval === 0) {
        await this.createSnapshot(streamId)
      }

      // Update projections
      if (this.config.enableProjections) {
        await this.updateProjections(eventsToStore)
      }

      // Emit events to event bus
      eventsToStore.forEach(event => {
        eventBus.emit(event.type, event)
      })

      secureLogger.audit('EVENTS_APPENDED', {
        streamId,
        eventCount: eventsToStore.length,
        newVersion: currentVersion + eventsToStore.length,
        eventTypes: eventsToStore.map(e => e.type)
      })

      return {
        streamId,
        eventsAppended: eventsToStore.length,
        newVersion: currentVersion + eventsToStore.length,
        eventIds: eventsToStore.map(e => e.eventId)
      }

    } catch (error) {
      secureLogger.audit('EVENTS_APPEND_FAILED', {
        streamId,
        eventCount: events.length,
        error: error.message
      })
      throw error
    }
  }

  /**
   * Read events from a stream
   */
  async readEvents(streamId, fromVersion = 0, maxCount = null) {
    if (!this.isInitialized) {
      await this.initialize()
    }

    try {
      const streamEvents = this.events.get(streamId) || []
      
      // Filter by version
      let filteredEvents = streamEvents.filter(event => event.version > fromVersion)
      
      // Apply max count limit
      if (maxCount && maxCount > 0) {
        filteredEvents = filteredEvents.slice(0, maxCount)
      }

      // Check for snapshot
      let snapshot = null
      if (this.config.enableSnapshots && fromVersion === 0) {
        snapshot = this.snapshots.get(streamId)
      }

      return {
        streamId,
        events: filteredEvents,
        snapshot,
        hasMoreEvents: maxCount ? filteredEvents.length === maxCount : false,
        streamVersion: streamEvents.length
      }

    } catch (error) {
      secureLogger.audit('EVENTS_READ_FAILED', {
        streamId,
        fromVersion,
        error: error.message
      })
      throw error
    }
  }

  /**
   * Read all events from a specific timestamp
   */
  async readEventsFromTimestamp(timestamp, maxCount = 1000) {
    if (!this.isInitialized) {
      await this.initialize()
    }

    try {
      const cutoffTime = new Date(timestamp)
      
      let filteredEvents = this.globalEventLog.filter(event => 
        new Date(event.timestamp) >= cutoffTime
      )

      if (maxCount && maxCount > 0) {
        filteredEvents = filteredEvents.slice(0, maxCount)
      }

      return {
        events: filteredEvents,
        hasMoreEvents: maxCount ? filteredEvents.length === maxCount : false,
        totalEvents: this.globalEventLog.length
      }

    } catch (error) {
      secureLogger.audit('EVENTS_READ_BY_TIMESTAMP_FAILED', {
        timestamp,
        error: error.message
      })
      throw error
    }
  }

  /**
   * Read events by type
   */
  async readEventsByType(eventType, maxCount = null) {
    if (!this.isInitialized) {
      await this.initialize()
    }

    try {
      let events = this.eventIndex.get(eventType) || []
      
      if (maxCount && maxCount > 0) {
        events = events.slice(-maxCount) // Get most recent events
      }

      return {
        eventType,
        events,
        totalCount: events.length
      }

    } catch (error) {
      secureLogger.audit('EVENTS_READ_BY_TYPE_FAILED', {
        eventType,
        error: error.message
      })
      throw error
    }
  }

  /**
   * Create snapshot for a stream
   */
  async createSnapshot(streamId) {
    try {
      const streamEvents = this.events.get(streamId) || []
      if (streamEvents.length === 0) {
        return null
      }

      // Build aggregate state from events
      const aggregateState = await this.buildAggregateState(streamId, streamEvents)
      
      const snapshot = {
        streamId,
        version: streamEvents.length,
        data: aggregateState,
        timestamp: new Date().toISOString(),
        eventCount: streamEvents.length
      }

      this.snapshots.set(streamId, snapshot)

      secureLogger.audit('SNAPSHOT_CREATED', {
        streamId,
        version: snapshot.version,
        eventCount: snapshot.eventCount
      })

      return snapshot

    } catch (error) {
      secureLogger.audit('SNAPSHOT_CREATION_FAILED', {
        streamId,
        error: error.message
      })
      throw error
    }
  }

  /**
   * Get snapshot for a stream
   */
  async getSnapshot(streamId) {
    return this.snapshots.get(streamId) || null
  }

  /**
   * Delete stream and all its events
   */
  async deleteStream(streamId) {
    try {
      const streamEvents = this.events.get(streamId) || []
      
      // Remove from event index
      streamEvents.forEach(event => {
        const typeEvents = this.eventIndex.get(event.type) || []
        const filteredEvents = typeEvents.filter(e => e.streamId !== streamId)
        this.eventIndex.set(event.type, filteredEvents)
      })

      // Remove from global event log
      this.globalEventLog = this.globalEventLog.filter(e => e.streamId !== streamId)

      // Remove stream, snapshot, and metadata
      this.events.delete(streamId)
      this.snapshots.delete(streamId)
      this.metadata.delete(streamId)

      secureLogger.audit('STREAM_DELETED', {
        streamId,
        eventsDeleted: streamEvents.length
      })

      return { deleted: true, eventsRemoved: streamEvents.length }

    } catch (error) {
      secureLogger.audit('STREAM_DELETION_FAILED', {
        streamId,
        error: error.message
      })
      throw error
    }
  }

  /**
   * Get stream version
   */
  async getStreamVersion(streamId) {
    const streamEvents = this.events.get(streamId) || []
    return streamEvents.length
  }

  /**
   * Get all stream IDs
   */
  async getAllStreamIds() {
    return Array.from(this.events.keys())
  }

  /**
   * Get event store statistics
   */
  async getStatistics() {
    const streamIds = Array.from(this.events.keys())
    const totalEvents = this.globalEventLog.length
    const totalStreams = streamIds.length
    const totalSnapshots = this.snapshots.size
    const totalProjections = this.projections.size

    const eventTypeStats = {}
    this.eventIndex.forEach((events, type) => {
      eventTypeStats[type] = events.length
    })

    const streamSizeStats = streamIds.map(streamId => {
      const events = this.events.get(streamId) || []
      return {
        streamId,
        eventCount: events.length,
        hasSnapshot: this.snapshots.has(streamId)
      }
    })

    return {
      totalEvents,
      totalStreams,
      totalSnapshots,
      totalProjections,
      eventTypeStats,
      streamSizeStats: streamSizeStats.slice(0, 10), // Top 10 streams
      config: this.config,
      isInitialized: this.isInitialized,
      lastEventTime: this.globalEventLog.length > 0 
        ? this.globalEventLog[this.globalEventLog.length - 1].timestamp 
        : null
    }
  }

  /**
   * Private methods
   */
  async createSchema() {
    // In production, create database schema
    // For now, just initialize in-memory structures
    return true
  }

  async loadSnapshots() {
    // In production, load snapshots from persistent storage
    return true
  }

  async loadProjections() {
    // In production, load projections from persistent storage
    return true
  }

  updateStreamMetadata(streamId, eventCount) {
    const metadata = this.metadata.get(streamId) || {
      streamId,
      created: new Date().toISOString(),
      eventCount: 0,
      lastUpdated: null
    }

    metadata.eventCount += eventCount
    metadata.lastUpdated = new Date().toISOString()

    this.metadata.set(streamId, metadata)
  }

  async buildAggregateState(streamId, events) {
    // This is a simplified implementation
    // In practice, each aggregate would have its own state builder
    
    const state = {
      streamId,
      version: events.length,
      lastEventType: events.length > 0 ? events[events.length - 1].type : null,
      eventTypes: [...new Set(events.map(e => e.type))],
      firstEventTime: events.length > 0 ? events[0].timestamp : null,
      lastEventTime: events.length > 0 ? events[events.length - 1].timestamp : null
    }

    return state
  }

  async updateProjections(events) {
    // Update projections based on new events
    // This is where read models would be updated
    
    for (const event of events) {
      await this.updateProjectionsForEvent(event)
    }
  }

  async updateProjectionsForEvent(event) {
    // Example projection updates based on event type
    switch (event.type) {
      case 'user.registered':
        await this.updateUserProjection(event)
        break
      case 'transaction.completed':
        await this.updateTransactionProjection(event)
        break
      case 'portfolio.updated':
        await this.updatePortfolioProjection(event)
        break
      default:
        // Handle generic event
        break
    }
  }

  async updateUserProjection(event) {
    // Update user read model
    const projection = this.projections.get('users') || new Map()
    const userId = event.data.userId || event.streamId
    
    projection.set(userId, {
      userId,
      ...event.data,
      lastUpdated: event.timestamp,
      version: event.version
    })
    
    this.projections.set('users', projection)
  }

  async updateTransactionProjection(event) {
    // Update transaction read model
    const projection = this.projections.get('transactions') || []
    
    projection.push({
      transactionId: event.data.transactionId,
      userId: event.data.userId,
      amount: event.data.amount,
      status: event.data.status,
      timestamp: event.timestamp
    })
    
    // Keep only recent transactions
    if (projection.length > 10000) {
      projection.splice(0, projection.length - 10000)
    }
    
    this.projections.set('transactions', projection)
  }

  async updatePortfolioProjection(event) {
    // Update portfolio read model
    const projection = this.projections.get('portfolios') || new Map()
    const userId = event.data.userId || event.streamId.split('-')[1]
    
    projection.set(userId, {
      userId,
      totalValue: event.data.totalValue,
      assets: event.data.assets,
      performance: event.data.performance,
      lastUpdated: event.timestamp,
      version: event.version
    })
    
    this.projections.set('portfolios', projection)
  }

  setupEventHandlers() {
    // Setup cleanup intervals
    if (typeof setInterval !== 'undefined') {
      // Cleanup old events periodically
      setInterval(() => {
        this.cleanupOldEvents()
      }, 60000 * 60) // Every hour
    }
  }

  cleanupOldEvents() {
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - this.config.retentionPeriodDays)

    let removedCount = 0

    // Remove old events from global log
    const originalLength = this.globalEventLog.length
    this.globalEventLog = this.globalEventLog.filter(event => 
      new Date(event.timestamp) >= cutoffDate
    )
    removedCount = originalLength - this.globalEventLog.length

    if (removedCount > 0) {
      secureLogger.audit('OLD_EVENTS_CLEANED', {
        removedCount,
        cutoffDate: cutoffDate.toISOString()
      })
    }
  }

  generateEventId() {
    return `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  generateCorrelationId() {
    return `corr_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  /**
   * Get projection data
   */
  async getProjection(projectionName) {
    return this.projections.get(projectionName) || null
  }

  /**
   * List all available projections
   */
  async listProjections() {
    return Array.from(this.projections.keys())
  }

  /**
   * Shutdown event store
   */
  async shutdown() {
    this.isInitialized = false
    
    // In production, close database connections
    secureLogger.audit('EVENT_STORE_SHUTDOWN', {
      finalStats: await this.getStatistics()
    })
  }
}

// Create and export singleton instance
export const eventStore = new EventStore()

export default eventStore