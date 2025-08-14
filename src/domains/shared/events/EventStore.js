/**
 * Event Store - Event Sourcing Implementation
 * ARCHITECTURE: Central event storage and retrieval for state reconstruction
 * PERFORMANCE: Optimized for high-throughput event processing with caching
 * SECURITY: Encrypted event storage with comprehensive audit trails
 */

import secureLogger from '../../../utils/secureLogger.js'
import { EventSnapshot } from './EventSnapshot.js'

/**
 * Event Store for Event Sourcing
 * PERFORMANCE: Optimized event storage with snapshots and caching
 * SECURITY: Encrypted events with tamper detection
 */
export class EventStore {
  constructor(storageAdapter, cacheManager, encryptionService) {
    this.storageAdapter = storageAdapter
    this.cacheManager = cacheManager
    this.encryptionService = encryptionService
    this.storeId = this._generateStoreId()
    this.createdAt = new Date()
    
    // PERFORMANCE: Store metrics and optimization
    this.metrics = {
      totalEventsStored: 0,
      totalEventsRetrieved: 0,
      totalSnapshots: 0,
      cacheHits: 0,
      cacheMisses: 0,
      averageStoreTime: 0,
      averageRetrieveTime: 0,
      lastActivity: null,
      errorCount: 0
    }
    
    // Snapshot configuration
    this.snapshotConfig = {
      frequency: 100, // Create snapshot every 100 events
      retention: 10,  // Keep 10 snapshots per aggregate
      compression: true
    }
    
    // Initialize store
    this._initializeStore()
  }

  /**
   * Store event with security and performance optimization
   * SECURITY: Encrypted storage with integrity verification
   * PERFORMANCE: Optimized batch processing and caching
   */
  async storeEvent(event) {
    const startTime = Date.now()
    
    try {
      // Validate event structure
      this._validateEvent(event)
      
      // SECURITY: Encrypt sensitive event data
      const encryptedEvent = await this._encryptEvent(event)
      
      // Add metadata
      const eventWithMetadata = {
        ...encryptedEvent,
        storeId: this.storeId,
        storedAt: new Date().toISOString(),
        version: event.version || 1,
        checksum: this._calculateChecksum(encryptedEvent)
      }
      
      // Store in database
      const storedEvent = await this.storageAdapter.storeEvent(eventWithMetadata)
      
      // Update cache with decrypted version for performance
      await this._updateCache(event)
      
      // Check if snapshot is needed
      await this._checkSnapshotNeeded(event.aggregateId, event.aggregateType)
      
      // Update metrics
      this._updateStoreMetrics(startTime, true)
      
      // Log event storage
      secureLogger.audit('EVENT_STORED', {
        eventId: event.eventId,
        eventType: event.eventType,
        aggregateId: event.aggregateId,
        aggregateType: event.aggregateType,
        version: event.version,
        storeId: this.storeId
      })
      
      return storedEvent
      
    } catch (error) {
      this._updateStoreMetrics(startTime, false)
      this._recordError(error, 'STORE_EVENT', { eventId: event?.eventId })
      throw error
    }
  }

  /**
   * Store multiple events in batch for performance
   * PERFORMANCE: Optimized batch processing with transactions
   */
  async storeEvents(events) {
    const startTime = Date.now()
    
    try {
      if (!Array.isArray(events) || events.length === 0) {
        throw new Error('Events must be a non-empty array')
      }
      
      // Validate all events first
      for (const event of events) {
        this._validateEvent(event)
      }
      
      // Process events in batch
      const processedEvents = []
      for (const event of events) {
        const encryptedEvent = await this._encryptEvent(event)
        const eventWithMetadata = {
          ...encryptedEvent,
          storeId: this.storeId,
          storedAt: new Date().toISOString(),
          version: event.version || 1,
          checksum: this._calculateChecksum(encryptedEvent)
        }
        processedEvents.push(eventWithMetadata)
      }
      
      // Store all events in transaction
      const storedEvents = await this.storageAdapter.storeEventsInTransaction(processedEvents)
      
      // Update cache for all events
      for (const event of events) {
        await this._updateCache(event)
      }
      
      // Check for snapshots needed
      const aggregateGroups = this._groupEventsByAggregate(events)
      for (const [aggregateKey, aggregateEvents] of aggregateGroups.entries()) {
        const [aggregateId, aggregateType] = aggregateKey.split(':')
        await this._checkSnapshotNeeded(aggregateId, aggregateType)
      }
      
      // Update metrics
      this.metrics.totalEventsStored += events.length
      this.metrics.lastActivity = new Date()
      
      // Log batch storage
      secureLogger.audit('EVENTS_BATCH_STORED', {
        eventCount: events.length,
        aggregateCount: aggregateGroups.size,
        processingTimeMs: Date.now() - startTime,
        storeId: this.storeId
      })
      
      return storedEvents
      
    } catch (error) {
      this._recordError(error, 'STORE_EVENTS_BATCH', { eventCount: events?.length })
      throw error
    }
  }

  /**
   * Retrieve events for aggregate reconstruction
   * PERFORMANCE: Optimized retrieval with caching and snapshots
   */
  async getEvents(aggregateId, aggregateType, fromVersion = 0) {
    const startTime = Date.now()
    
    try {
      // Check cache first
      const cacheKey = this._getCacheKey(aggregateId, aggregateType, fromVersion)
      let events = await this.cacheManager.get(cacheKey)
      
      if (events) {
        this.metrics.cacheHits++
        this._updateRetrieveMetrics(startTime, events.length, true)
        return events
      }
      
      this.metrics.cacheMisses++
      
      // Check if we can use a snapshot to reduce events to retrieve
      const snapshot = await this._getLatestSnapshot(aggregateId, aggregateType)
      let startVersion = fromVersion
      let baseState = null
      
      if (snapshot && snapshot.version >= fromVersion) {
        startVersion = snapshot.version + 1
        baseState = await this._decryptSnapshot(snapshot)
      }
      
      // Retrieve events from storage
      const encryptedEvents = await this.storageAdapter.getEvents(
        aggregateId, 
        aggregateType, 
        startVersion
      )
      
      // Decrypt events
      const decryptedEvents = []
      for (const encryptedEvent of encryptedEvents) {
        // Verify checksum
        this._verifyChecksum(encryptedEvent)
        
        // Decrypt event
        const decryptedEvent = await this._decryptEvent(encryptedEvent)
        decryptedEvents.push(decryptedEvent)
      }
      
      // If we have a base state from snapshot, include it
      const result = {
        events: decryptedEvents,
        baseState: baseState,
        fromSnapshot: !!snapshot,
        snapshotVersion: snapshot?.version || null
      }
      
      // Cache the result
      await this.cacheManager.set(cacheKey, result, 3600) // 1 hour cache
      
      // Update metrics
      this._updateRetrieveMetrics(startTime, decryptedEvents.length, false)
      
      // Log event retrieval
      secureLogger.audit('EVENTS_RETRIEVED', {
        aggregateId,
        aggregateType,
        eventCount: decryptedEvents.length,
        fromVersion,
        usedSnapshot: !!snapshot,
        processingTimeMs: Date.now() - startTime,
        storeId: this.storeId
      })
      
      return result
      
    } catch (error) {
      this._updateRetrieveMetrics(startTime, 0, false)
      this._recordError(error, 'GET_EVENTS', { aggregateId, aggregateType })
      throw error
    }
  }

  /**
   * Get all events for replay/debugging
   * SECURITY: Admin-only operation with audit logging
   */
  async getAllEvents(filters = {}, requestContext = {}) {
    try {
      // SECURITY: Only admin can get all events
      if (!requestContext.isAdmin) {
        throw new Error('Admin access required to retrieve all events')
      }
      
      // Log admin access
      secureLogger.alert('ALL_EVENTS_ACCESSED', {
        requesterId: requestContext.userId,
        filters,
        storeId: this.storeId
      })
      
      const encryptedEvents = await this.storageAdapter.getAllEvents(filters)
      
      // Decrypt events
      const decryptedEvents = []
      for (const encryptedEvent of encryptedEvents) {
        try {
          this._verifyChecksum(encryptedEvent)
          const decryptedEvent = await this._decryptEvent(encryptedEvent)
          decryptedEvents.push(decryptedEvent)
        } catch (decryptError) {
          secureLogger.error('EVENT_DECRYPTION_FAILED', {
            eventId: encryptedEvent.eventId,
            error: decryptError.message
          })
        }
      }
      
      return decryptedEvents
      
    } catch (error) {
      this._recordError(error, 'GET_ALL_EVENTS', { requesterId: requestContext.userId })
      throw error
    }
  }

  /**
   * Create snapshot for performance optimization
   * PERFORMANCE: Reduce event replay time by creating state snapshots
   */
  async createSnapshot(aggregateId, aggregateType, state, version) {
    try {
      // Create snapshot object
      const snapshot = new EventSnapshot({
        aggregateId,
        aggregateType,
        state,
        version,
        createdAt: new Date(),
        storeId: this.storeId
      })
      
      // SECURITY: Encrypt snapshot data
      const encryptedSnapshot = await this._encryptSnapshot(snapshot)
      
      // Store snapshot
      await this.storageAdapter.storeSnapshot(encryptedSnapshot)
      
      // Clean up old snapshots
      await this._cleanupOldSnapshots(aggregateId, aggregateType)
      
      // Update metrics
      this.metrics.totalSnapshots++
      
      // Log snapshot creation
      secureLogger.audit('SNAPSHOT_CREATED', {
        aggregateId,
        aggregateType,
        version,
        storeId: this.storeId
      })
      
      return snapshot
      
    } catch (error) {
      this._recordError(error, 'CREATE_SNAPSHOT', { aggregateId, aggregateType })
      throw error
    }
  }

  /**
   * Get latest snapshot for aggregate
   * PERFORMANCE: Retrieve most recent snapshot for state reconstruction
   */
  async _getLatestSnapshot(aggregateId, aggregateType) {
    try {
      const encryptedSnapshot = await this.storageAdapter.getLatestSnapshot(aggregateId, aggregateType)
      
      if (!encryptedSnapshot) {
        return null
      }
      
      return await this._decryptSnapshot(encryptedSnapshot)
      
    } catch (error) {
      secureLogger.warning('SNAPSHOT_RETRIEVAL_FAILED', {
        aggregateId,
        aggregateType,
        error: error.message
      })
      return null // Fail gracefully, can still reconstruct from events
    }
  }

  /**
   * Check if snapshot is needed based on event count
   * PERFORMANCE: Automatic snapshot creation for performance
   */
  async _checkSnapshotNeeded(aggregateId, aggregateType) {
    try {
      const eventCount = await this.storageAdapter.getEventCount(aggregateId, aggregateType)
      const latestSnapshot = await this._getLatestSnapshot(aggregateId, aggregateType)
      
      const eventsSinceSnapshot = latestSnapshot 
        ? eventCount - latestSnapshot.version 
        : eventCount
      
      if (eventsSinceSnapshot >= this.snapshotConfig.frequency) {
        // Need to create snapshot - this would typically be done by the aggregate
        secureLogger.info('SNAPSHOT_NEEDED', {
          aggregateId,
          aggregateType,
          eventCount,
          eventsSinceSnapshot,
          storeId: this.storeId
        })
      }
      
    } catch (error) {
      secureLogger.warning('SNAPSHOT_CHECK_FAILED', {
        aggregateId,
        aggregateType,
        error: error.message
      })
    }
  }

  /**
   * Validate event structure
   * SECURITY: Ensure events meet required structure and security standards
   */
  _validateEvent(event) {
    if (!event) {
      throw new Error('Event cannot be null or undefined')
    }
    
    const requiredFields = [
      'eventId', 'eventType', 'aggregateId', 'aggregateType', 
      'timestamp', 'eventData'
    ]
    
    for (const field of requiredFields) {
      if (event[field] === undefined || event[field] === null) {
        throw new Error(`Event missing required field: ${field}`)
      }
    }
    
    // Validate event ID format
    if (!/^evt_[a-zA-Z0-9_]+$/.test(event.eventId)) {
      throw new Error('Invalid event ID format')
    }
    
    // Validate timestamp
    const eventTime = new Date(event.timestamp)
    const now = new Date()
    const maxAge = 24 * 60 * 60 * 1000 // 24 hours
    
    if (eventTime.getTime() > now.getTime() + 60000) { // 1 minute future tolerance
      throw new Error('Event timestamp cannot be in the future')
    }
    
    if (now.getTime() - eventTime.getTime() > maxAge) {
      throw new Error('Event timestamp is too old')
    }
  }

  /**
   * Encrypt event data
   * SECURITY: Encrypt sensitive event data before storage
   */
  async _encryptEvent(event) {
    if (!this.encryptionService) {
      return event // No encryption if service not provided
    }
    
    try {
      const sensitiveFields = ['eventData']
      const encrypted = { ...event }
      
      for (const field of sensitiveFields) {
        if (event[field]) {
          encrypted[field] = await this.encryptionService.encrypt(
            JSON.stringify(event[field])
          )
        }
      }
      
      encrypted._encrypted = true
      return encrypted
      
    } catch (error) {
      throw new Error(`Event encryption failed: ${error.message}`)
    }
  }

  /**
   * Decrypt event data
   * SECURITY: Decrypt event data after retrieval
   */
  async _decryptEvent(encryptedEvent) {
    if (!encryptedEvent._encrypted || !this.encryptionService) {
      return encryptedEvent
    }
    
    try {
      const decrypted = { ...encryptedEvent }
      delete decrypted._encrypted
      
      const sensitiveFields = ['eventData']
      for (const field of sensitiveFields) {
        if (encryptedEvent[field]) {
          const decryptedData = await this.encryptionService.decrypt(encryptedEvent[field])
          decrypted[field] = JSON.parse(decryptedData)
        }
      }
      
      return decrypted
      
    } catch (error) {
      throw new Error(`Event decryption failed: ${error.message}`)
    }
  }

  /**
   * Encrypt snapshot data
   */
  async _encryptSnapshot(snapshot) {
    if (!this.encryptionService) {
      return snapshot
    }
    
    try {
      const encrypted = { ...snapshot }
      encrypted.state = await this.encryptionService.encrypt(JSON.stringify(snapshot.state))
      encrypted._encrypted = true
      return encrypted
      
    } catch (error) {
      throw new Error(`Snapshot encryption failed: ${error.message}`)
    }
  }

  /**
   * Decrypt snapshot data
   */
  async _decryptSnapshot(encryptedSnapshot) {
    if (!encryptedSnapshot._encrypted || !this.encryptionService) {
      return encryptedSnapshot
    }
    
    try {
      const decrypted = { ...encryptedSnapshot }
      delete decrypted._encrypted
      
      if (encryptedSnapshot.state) {
        decrypted.state = JSON.parse(
          await this.encryptionService.decrypt(encryptedSnapshot.state)
        )
      }
      
      return decrypted
      
    } catch (error) {
      throw new Error(`Snapshot decryption failed: ${error.message}`)
    }
  }

  /**
   * Calculate checksum for integrity verification
   * SECURITY: Detect data tampering
   */
  _calculateChecksum(event) {
    // Simple checksum - in production would use proper cryptographic hash
    const data = JSON.stringify(event, Object.keys(event).sort())
    let hash = 0
    for (let i = 0; i < data.length; i++) {
      const char = data.charCodeAt(i)
      hash = ((hash << 5) - hash) + char
      hash = hash & hash // Convert to 32-bit integer
    }
    return hash.toString(36)
  }

  /**
   * Verify checksum for integrity
   * SECURITY: Verify data integrity
   */
  _verifyChecksum(event) {
    if (!event.checksum) {
      return // Skip verification if no checksum
    }
    
    const eventWithoutChecksum = { ...event }
    delete eventWithoutChecksum.checksum
    
    const calculatedChecksum = this._calculateChecksum(eventWithoutChecksum)
    
    if (calculatedChecksum !== event.checksum) {
      secureLogger.alert('EVENT_INTEGRITY_VIOLATION', {
        eventId: event.eventId,
        expectedChecksum: event.checksum,
        calculatedChecksum,
        storeId: this.storeId
      })
      throw new Error('Event integrity check failed - possible data tampering')
    }
  }

  /**
   * Update cache with event
   */
  async _updateCache(event) {
    if (!this.cacheManager) {
      return
    }
    
    try {
      const cacheKey = this._getCacheKey(event.aggregateId, event.aggregateType)
      await this.cacheManager.delete(cacheKey) // Invalidate cache
    } catch (error) {
      secureLogger.warning('CACHE_UPDATE_FAILED', {
        eventId: event.eventId,
        error: error.message
      })
    }
  }

  /**
   * Generate cache key
   */
  _getCacheKey(aggregateId, aggregateType, fromVersion = 0) {
    return `events_${aggregateType}_${aggregateId}_${fromVersion}`
  }

  /**
   * Group events by aggregate
   */
  _groupEventsByAggregate(events) {
    const groups = new Map()
    
    for (const event of events) {
      const key = `${event.aggregateId}:${event.aggregateType}`
      if (!groups.has(key)) {
        groups.set(key, [])
      }
      groups.get(key).push(event)
    }
    
    return groups
  }

  /**
   * Clean up old snapshots
   * PERFORMANCE: Prevent snapshot storage from growing unbounded
   */
  async _cleanupOldSnapshots(aggregateId, aggregateType) {
    try {
      await this.storageAdapter.cleanupOldSnapshots(
        aggregateId, 
        aggregateType, 
        this.snapshotConfig.retention
      )
    } catch (error) {
      secureLogger.warning('SNAPSHOT_CLEANUP_FAILED', {
        aggregateId,
        aggregateType,
        error: error.message
      })
    }
  }

  /**
   * Update store metrics
   */
  _updateStoreMetrics(startTime, success) {
    const processingTime = Date.now() - startTime
    
    if (success) {
      this.metrics.totalEventsStored++
      this.metrics.averageStoreTime = 
        (this.metrics.averageStoreTime + processingTime) / 2
    } else {
      this.metrics.errorCount++
    }
    
    this.metrics.lastActivity = new Date()
  }

  /**
   * Update retrieve metrics
   */
  _updateRetrieveMetrics(startTime, eventCount, fromCache) {
    const processingTime = Date.now() - startTime
    
    this.metrics.totalEventsRetrieved += eventCount
    this.metrics.averageRetrieveTime = 
      (this.metrics.averageRetrieveTime + processingTime) / 2
    
    if (fromCache) {
      this.metrics.cacheHits++
    } else {
      this.metrics.cacheMisses++
    }
    
    this.metrics.lastActivity = new Date()
  }

  /**
   * Record error
   */
  _recordError(error, operation, context = {}) {
    this.metrics.errorCount++
    
    secureLogger.error('EVENT_STORE_ERROR', {
      operation,
      error: error.message,
      context,
      storeId: this.storeId
    })
  }

  /**
   * Initialize store
   */
  _initializeStore() {
    secureLogger.info('EVENT_STORE_INITIALIZED', {
      storeId: this.storeId,
      snapshotConfig: this.snapshotConfig,
      timestamp: new Date().toISOString()
    })
  }

  /**
   * Generate unique store ID
   */
  _generateStoreId() {
    return `store_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  /**
   * Get store metrics
   * MONITORING: Return metrics for monitoring and performance tuning
   */
  getMetrics() {
    const cacheTotal = this.metrics.cacheHits + this.metrics.cacheMisses
    
    return {
      ...this.metrics,
      storeId: this.storeId,
      uptime: Date.now() - this.createdAt.getTime(),
      cacheHitRate: cacheTotal > 0 ? this.metrics.cacheHits / cacheTotal : 0,
      errorRate: this.metrics.totalEventsStored > 0 
        ? this.metrics.errorCount / this.metrics.totalEventsStored 
        : 0,
      snapshotConfig: this.snapshotConfig
    }
  }

  /**
   * Health check
   * MONITORING: Check event store health
   */
  async healthCheck() {
    try {
      // Test storage adapter
      await this.storageAdapter.healthCheck()
      
      // Test cache if available
      if (this.cacheManager) {
        await this.cacheManager.healthCheck()
      }
      
      // Check error rate
      const errorRate = this.metrics.totalEventsStored > 0 
        ? this.metrics.errorCount / this.metrics.totalEventsStored 
        : 0
      
      const isHealthy = errorRate < 0.05 // Less than 5% error rate
      
      return {
        healthy: isHealthy,
        metrics: this.getMetrics(),
        message: isHealthy ? 'Event store operating normally' : 'High error rate detected'
      }
      
    } catch (error) {
      return {
        healthy: false,
        message: `Event store health check failed: ${error.message}`
      }
    }
  }
}

export default EventStore