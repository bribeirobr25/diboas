/**
 * Event Snapshot - State Snapshot for Event Sourcing
 * PERFORMANCE: Optimizes aggregate reconstruction by providing state checkpoints
 * ARCHITECTURE: Represents aggregate state at a specific version
 */

/**
 * Event Snapshot
 * PERFORMANCE: Stores aggregate state at specific points to reduce event replay
 */
export class EventSnapshot {
  constructor({ aggregateId, aggregateType, state, version, createdAt, storeId, metadata = {} }) {
    this.aggregateId = aggregateId
    this.aggregateType = aggregateType
    this.state = state
    this.version = version
    this.createdAt = createdAt
    this.storeId = storeId
    this.snapshotId = this._generateSnapshotId()
    
    // Snapshot metadata
    this.metadata = {
      size: this._calculateSize(state),
      eventCount: version,
      ...metadata
    }
  }

  /**
   * Get the state data
   * PERFORMANCE: Direct access to snapshot state
   */
  getState() {
    return this.state
  }

  /**
   * Check if snapshot is for specific aggregate
   * ARCHITECTURE: Validate snapshot matches requested aggregate
   */
  isForAggregate(aggregateId, aggregateType) {
    return this.aggregateId === aggregateId && this.aggregateType === aggregateType
  }

  /**
   * Check if snapshot is newer than specific version
   * PERFORMANCE: Determine if snapshot can be used for state reconstruction
   */
  isNewerThan(version) {
    return this.version > version
  }

  /**
   * Get snapshot age in milliseconds
   * MONITORING: Track snapshot age for cleanup and performance monitoring
   */
  getAge() {
    return Date.now() - new Date(this.createdAt).getTime()
  }

  /**
   * Convert to JSON for serialization
   */
  toJSON() {
    return {
      snapshotId: this.snapshotId,
      aggregateId: this.aggregateId,
      aggregateType: this.aggregateType,
      state: this.state,
      version: this.version,
      createdAt: this.createdAt,
      storeId: this.storeId,
      metadata: this.metadata
    }
  }

  /**
   * Create from stored data
   * ARCHITECTURE: Reconstruct snapshot from stored representation
   */
  static fromStoredData(data) {
    if (!data || typeof data !== 'object') {
      throw new Error('Invalid snapshot data provided')
    }

    const requiredFields = ['aggregateId', 'aggregateType', 'state', 'version', 'createdAt']
    for (const field of requiredFields) {
      if (data[field] === undefined || data[field] === null) {
        throw new Error(`Snapshot missing required field: ${field}`)
      }
    }

    return new EventSnapshot(data)
  }

  /**
   * Calculate state size for monitoring
   * MONITORING: Track snapshot size for performance optimization
   */
  _calculateSize(state) {
    try {
      return JSON.stringify(state).length
    } catch (error) {
      return 0
    }
  }

  /**
   * Generate unique snapshot ID
   */
  _generateSnapshotId() {
    return `snapshot_${this.aggregateType}_${this.aggregateId}_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
  }

  /**
   * Validate snapshot integrity
   * SECURITY: Basic validation for snapshot data
   */
  validate() {
    if (!this.aggregateId || !this.aggregateType) {
      throw new Error('Snapshot must have aggregateId and aggregateType')
    }

    if (this.version < 0) {
      throw new Error('Snapshot version must be non-negative')
    }

    if (!this.state) {
      throw new Error('Snapshot must have state data')
    }

    if (!this.createdAt || isNaN(new Date(this.createdAt).getTime())) {
      throw new Error('Snapshot must have valid createdAt timestamp')
    }

    return true
  }

  /**
   * Compare with another snapshot
   * ARCHITECTURE: Determine relationship between snapshots
   */
  compareTo(otherSnapshot) {
    if (!otherSnapshot || !(otherSnapshot instanceof EventSnapshot)) {
      throw new Error('Cannot compare with non-snapshot object')
    }

    if (!this.isForAggregate(otherSnapshot.aggregateId, otherSnapshot.aggregateType)) {
      throw new Error('Cannot compare snapshots for different aggregates')
    }

    if (this.version < otherSnapshot.version) {
      return -1
    } else if (this.version > otherSnapshot.version) {
      return 1
    } else {
      return 0
    }
  }

  /**
   * Create summary for logging/monitoring
   * MONITORING: Provide snapshot summary without sensitive data
   */
  getSummary() {
    return {
      snapshotId: this.snapshotId,
      aggregateId: this.aggregateId,
      aggregateType: this.aggregateType,
      version: this.version,
      age: this.getAge(),
      size: this.metadata.size,
      createdAt: this.createdAt
    }
  }
}

export default EventSnapshot