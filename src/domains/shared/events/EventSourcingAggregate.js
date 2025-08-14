/**
 * Event Sourcing Aggregate - Base class for Event Sourced Aggregates
 * ARCHITECTURE: Implements event sourcing pattern for aggregate state management
 * PERFORMANCE: Optimized event application with snapshot support
 * SECURITY: Secure event handling with validation and audit trails
 */

import { AggregateRoot } from '../AggregateRoot.js'
import { EventSnapshot } from './EventSnapshot.js'
import secureLogger from '../../../utils/secureLogger.js'

/**
 * Event Sourcing Aggregate Base Class
 * ARCHITECTURE: Base implementation for event-sourced aggregates
 */
export class EventSourcingAggregate extends AggregateRoot {
  constructor(id, type) {
    super(id, type)
    
    // Event sourcing specific properties
    this.version = 0
    this.appliedEvents = []
    this.uncommittedEvents = []
    this.lastSnapshotVersion = 0
    this.createdFromSnapshot = false
    
    // Performance tracking
    this.eventApplicationMetrics = {
      totalEventsApplied: 0,
      averageApplicationTime: 0,
      lastEventAppliedAt: null
    }
  }

  /**
   * Apply event to aggregate state
   * ARCHITECTURE: Core event sourcing - apply events to rebuild state
   * PERFORMANCE: Optimized event application with metrics
   */
  applyEvent(event, isReplay = false) {
    const startTime = Date.now()
    
    try {
      // Validate event
      this._validateEvent(event)
      
      // Check event version sequence
      if (!isReplay) {
        if (event.version && event.version <= this.version) {
          throw new Error(`Event version ${event.version} is not greater than aggregate version ${this.version}`)
        }
      }
      
      // Apply event using specific handler
      const handlerMethod = this._getEventHandlerMethod(event.eventType)
      if (typeof this[handlerMethod] === 'function') {
        this[handlerMethod](event.eventData, event)
      } else {
        // Log unknown event type but don't fail
        secureLogger.warning('UNKNOWN_EVENT_TYPE', {
          eventType: event.eventType,
          aggregateId: this.id,
          aggregateType: this.type,
          eventId: event.eventId
        })
      }
      
      // Update version and tracking
      if (event.version) {
        this.version = event.version
      } else {
        this.version++
        event.version = this.version
      }
      
      // Track applied event
      this.appliedEvents.push(event)
      if (!isReplay) {
        this.uncommittedEvents.push(event)
      }
      
      // Update metrics
      this._updateEventApplicationMetrics(startTime)
      
      // Log event application (only for non-replay events to reduce noise)
      if (!isReplay) {
        secureLogger.audit('EVENT_APPLIED_TO_AGGREGATE', {
          eventId: event.eventId,
          eventType: event.eventType,
          aggregateId: this.id,
          aggregateType: this.type,
          version: this.version
        })
      }
      
      return this
      
    } catch (error) {
      secureLogger.error('EVENT_APPLICATION_FAILED', {
        eventId: event?.eventId,
        eventType: event?.eventType,
        aggregateId: this.id,
        aggregateType: this.type,
        error: error.message
      })
      throw error
    }
  }

  /**
   * Apply multiple events in sequence
   * PERFORMANCE: Batch event application for replay scenarios
   */
  applyEvents(events, isReplay = true) {
    if (!Array.isArray(events)) {
      throw new Error('Events must be an array')
    }
    
    const startTime = Date.now()
    let appliedCount = 0
    
    try {
      // Sort events by version to ensure correct order
      const sortedEvents = events.sort((a, b) => (a.version || 0) - (b.version || 0))
      
      for (const event of sortedEvents) {
        this.applyEvent(event, isReplay)
        appliedCount++
      }
      
      if (isReplay) {
        secureLogger.info('EVENTS_REPLAYED_TO_AGGREGATE', {
          aggregateId: this.id,
          aggregateType: this.type,
          eventCount: appliedCount,
          finalVersion: this.version,
          processingTimeMs: Date.now() - startTime
        })
      }
      
      return this
      
    } catch (error) {
      secureLogger.error('BATCH_EVENT_APPLICATION_FAILED', {
        aggregateId: this.id,
        aggregateType: this.type,
        appliedCount,
        totalEvents: events.length,
        error: error.message
      })
      throw error
    }
  }

  /**
   * Load aggregate from event history
   * ARCHITECTURE: Reconstruct aggregate state from events
   * PERFORMANCE: Uses snapshots when available to reduce replay
   */
  static async fromHistory(eventStore, aggregateId, aggregateType) {
    try {
      // Get events and potential snapshot
      const history = await eventStore.getEvents(aggregateId, aggregateType, 0)
      
      // Create new aggregate instance
      const aggregate = new this(aggregateId, aggregateType)
      
      // Apply base state from snapshot if available
      if (history.baseState) {
        aggregate._loadFromSnapshot(history.baseState, history.snapshotVersion)
      }
      
      // Apply events on top of snapshot (or from beginning if no snapshot)
      if (history.events && history.events.length > 0) {
        aggregate.applyEvents(history.events, true)
      }
      
      // Clear uncommitted events since this is reconstruction
      aggregate.uncommittedEvents = []
      
      secureLogger.audit('AGGREGATE_LOADED_FROM_HISTORY', {
        aggregateId,
        aggregateType,
        version: aggregate.version,
        eventCount: history.events.length,
        usedSnapshot: !!history.baseState,
        snapshotVersion: history.snapshotVersion
      })
      
      return aggregate
      
    } catch (error) {
      secureLogger.error('AGGREGATE_LOAD_FROM_HISTORY_FAILED', {
        aggregateId,
        aggregateType,
        error: error.message
      })
      throw error
    }
  }

  /**
   * Get uncommitted events
   * ARCHITECTURE: Return events that haven't been persisted yet
   */
  getUncommittedEvents() {
    return [...this.uncommittedEvents]
  }

  /**
   * Mark events as committed
   * ARCHITECTURE: Clear uncommitted events after successful persistence
   */
  markEventsAsCommitted() {
    const committedCount = this.uncommittedEvents.length
    this.uncommittedEvents = []
    
    if (committedCount > 0) {
      secureLogger.audit('EVENTS_MARKED_COMMITTED', {
        aggregateId: this.id,
        aggregateType: this.type,
        eventCount: committedCount,
        version: this.version
      })
    }
    
    return committedCount
  }

  /**
   * Create snapshot of current state
   * PERFORMANCE: Create snapshot for faster future reconstruction
   */
  createSnapshot() {
    try {
      // Get current state for snapshot
      const state = this._getSnapshotState()
      
      const snapshot = new EventSnapshot({
        aggregateId: this.id,
        aggregateType: this.type,
        state: state,
        version: this.version,
        createdAt: new Date(),
        storeId: null, // Will be set by event store
        metadata: {
          eventsSinceLastSnapshot: this.version - this.lastSnapshotVersion,
          totalEventsApplied: this.eventApplicationMetrics.totalEventsApplied
        }
      })
      
      this.lastSnapshotVersion = this.version
      
      secureLogger.audit('SNAPSHOT_CREATED_BY_AGGREGATE', {
        aggregateId: this.id,
        aggregateType: this.type,
        version: this.version,
        snapshotId: snapshot.snapshotId
      })
      
      return snapshot
      
    } catch (error) {
      secureLogger.error('SNAPSHOT_CREATION_FAILED', {
        aggregateId: this.id,
        aggregateType: this.type,
        error: error.message
      })
      throw error
    }
  }

  /**
   * Check if snapshot is needed
   * PERFORMANCE: Determine if a snapshot should be created
   */
  shouldCreateSnapshot(snapshotFrequency = 100) {
    const eventsSinceSnapshot = this.version - this.lastSnapshotVersion
    return eventsSinceSnapshot >= snapshotFrequency
  }

  /**
   * Load aggregate from snapshot
   * PERFORMANCE: Restore state from snapshot
   */
  _loadFromSnapshot(snapshotState, snapshotVersion) {
    try {
      // Restore state from snapshot
      this._restoreFromSnapshotState(snapshotState)
      
      // Update version tracking
      this.version = snapshotVersion
      this.lastSnapshotVersion = snapshotVersion
      this.createdFromSnapshot = true
      
      secureLogger.audit('AGGREGATE_LOADED_FROM_SNAPSHOT', {
        aggregateId: this.id,
        aggregateType: this.type,
        snapshotVersion: snapshotVersion
      })
      
    } catch (error) {
      secureLogger.error('SNAPSHOT_LOAD_FAILED', {
        aggregateId: this.id,
        aggregateType: this.type,
        snapshotVersion,
        error: error.message
      })
      throw error
    }
  }

  /**
   * Get event handler method name
   * ARCHITECTURE: Convention-based event handler discovery
   */
  _getEventHandlerMethod(eventType) {
    // Convert EventType to handleEventType
    // e.g., "MoneyAdded" -> "handleMoneyAdded"
    return `handle${eventType}`
  }

  /**
   * Validate event before application
   * SECURITY: Ensure event is valid and safe to apply
   */
  _validateEvent(event) {
    if (!event) {
      throw new Error('Event cannot be null or undefined')
    }
    
    if (!event.eventId) {
      throw new Error('Event must have an eventId')
    }
    
    if (!event.eventType) {
      throw new Error('Event must have an eventType')
    }
    
    if (!event.aggregateId || event.aggregateId !== this.id) {
      throw new Error('Event aggregateId must match aggregate id')
    }
    
    if (!event.aggregateType || event.aggregateType !== this.type) {
      throw new Error('Event aggregateType must match aggregate type')
    }
    
    if (!event.timestamp) {
      throw new Error('Event must have a timestamp')
    }
  }

  /**
   * Update event application metrics
   * PERFORMANCE: Track event application performance
   */
  _updateEventApplicationMetrics(startTime) {
    const applicationTime = Date.now() - startTime
    
    this.eventApplicationMetrics.totalEventsApplied++
    this.eventApplicationMetrics.averageApplicationTime = 
      (this.eventApplicationMetrics.averageApplicationTime + applicationTime) / 2
    this.eventApplicationMetrics.lastEventAppliedAt = new Date()
  }

  /**
   * Get current state for snapshot (must be implemented by subclasses)
   * ARCHITECTURE: Abstract method for state extraction
   */
  _getSnapshotState() {
    throw new Error('_getSnapshotState must be implemented by subclass')
  }

  /**
   * Restore state from snapshot (must be implemented by subclasses)
   * ARCHITECTURE: Abstract method for state restoration
   */
  _restoreFromSnapshotState(snapshotState) {
    throw new Error('_restoreFromSnapshotState must be implemented by subclass')
  }

  /**
   * Get aggregate info including event sourcing metadata
   * MONITORING: Extended info for event-sourced aggregates
   */
  getInfo() {
    const baseInfo = super.getInfo()
    
    return {
      ...baseInfo,
      version: this.version,
      appliedEventsCount: this.appliedEvents.length,
      uncommittedEventsCount: this.uncommittedEvents.length,
      lastSnapshotVersion: this.lastSnapshotVersion,
      createdFromSnapshot: this.createdFromSnapshot,
      eventApplicationMetrics: this.eventApplicationMetrics,
      shouldCreateSnapshot: this.shouldCreateSnapshot()
    }
  }

  /**
   * Get aggregate metrics for monitoring
   * MONITORING: Event sourcing specific metrics
   */
  getEventSourcingMetrics() {
    return {
      aggregateId: this.id,
      aggregateType: this.type,
      version: this.version,
      totalEventsApplied: this.appliedEvents.length,
      uncommittedEvents: this.uncommittedEvents.length,
      eventsSinceSnapshot: this.version - this.lastSnapshotVersion,
      createdFromSnapshot: this.createdFromSnapshot,
      eventApplicationMetrics: this.eventApplicationMetrics
    }
  }
}

export default EventSourcingAggregate