/**
 * Domain Boundary Registry - Central Registry for Anti-corruption Layers
 * ARCHITECTURE: Manages all domain boundaries and enforces isolation
 * SECURITY: Central security checkpoint for all cross-domain communication
 */

import BankingAnticorruptionLayer from '../../banking/anticorruption/BankingAnticorruptionLayer.js'
import secureLogger from '../../../utils/secureLogger.js'

/**
 * Domain Boundary Registry
 * SECURITY: Central registry and security checkpoint for domain interactions
 */
export class DomainBoundaryRegistry {
  constructor(eventBus) {
    this.eventBus = eventBus
    this.registryId = this._generateRegistryId()
    this.createdAt = new Date()
    
    // Registry of anti-corruption layers
    this.anticorruptionLayers = new Map()
    
    // Domain interaction policies
    this.interactionPolicies = new Map()
    
    // MONITORING: Registry metrics
    this.metrics = {
      totalDomains: 0,
      totalInteractions: 0,
      securityViolations: 0,
      policyViolations: 0,
      activeLayers: 0,
      lastActivity: null
    }

    // Initialize default policies
    this._initializeDefaultPolicies()
    
    // Initialize security monitoring
    this._initializeSecurityMonitoring()
  }

  /**
   * Register anti-corruption layer for a domain
   * ARCHITECTURE: Domain registration with security validation
   */
  async registerDomain(domainName, anticorruptionLayer) {
    try {
      // Validate domain name
      this._validateDomainName(domainName)

      // Validate anti-corruption layer
      this._validateAnticorruptionLayer(anticorruptionLayer)

      // Check if domain already registered
      if (this.anticorruptionLayers.has(domainName)) {
        throw new Error(`Domain '${domainName}' is already registered`)
      }

      // Register the layer
      this.anticorruptionLayers.set(domainName, anticorruptionLayer)
      this.metrics.totalDomains++
      this.metrics.activeLayers++

      // Log registration
      secureLogger.audit('DOMAIN_REGISTERED', {
        domainName,
        layerId: anticorruptionLayer.layerId || 'unknown',
        registryId: this.registryId,
        timestamp: new Date().toISOString()
      })

      return true

    } catch (error) {
      secureLogger.error('DOMAIN_REGISTRATION_FAILED', {
        domainName,
        error: error.message,
        registryId: this.registryId
      })
      throw error
    }
  }

  /**
   * Unregister domain
   * ARCHITECTURE: Safe domain removal
   */
  async unregisterDomain(domainName) {
    try {
      if (!this.anticorruptionLayers.has(domainName)) {
        throw new Error(`Domain '${domainName}' is not registered`)
      }

      const layer = this.anticorruptionLayers.get(domainName)
      
      // Shutdown the layer gracefully
      if (layer.shutdown && typeof layer.shutdown === 'function') {
        await layer.shutdown()
      }

      // Remove from registry
      this.anticorruptionLayers.delete(domainName)
      this.metrics.totalDomains--
      this.metrics.activeLayers--

      // Log unregistration
      secureLogger.audit('DOMAIN_UNREGISTERED', {
        domainName,
        registryId: this.registryId,
        timestamp: new Date().toISOString()
      })

      return true

    } catch (error) {
      secureLogger.error('DOMAIN_UNREGISTRATION_FAILED', {
        domainName,
        error: error.message,
        registryId: this.registryId
      })
      throw error
    }
  }

  /**
   * Request cross-domain interaction
   * SECURITY: Central security checkpoint for all cross-domain communication
   */
  async requestInteraction(sourceDomain, targetDomain, operation, data, requestContext) {
    const startTime = Date.now()
    
    try {
      // Log interaction attempt
      secureLogger.audit('CROSS_DOMAIN_INTERACTION_REQUEST', {
        sourceDomain,
        targetDomain,
        operation,
        requesterId: requestContext.userId,
        registryId: this.registryId
      })

      // Validate interaction
      this._validateInteraction(sourceDomain, targetDomain, operation, requestContext)

      // Check interaction policy
      await this._checkInteractionPolicy(sourceDomain, targetDomain, operation, requestContext)

      // Get target domain's anti-corruption layer
      const targetLayer = this.anticorruptionLayers.get(targetDomain)
      if (!targetLayer) {
        throw new Error(`Target domain '${targetDomain}' is not registered`)
      }

      // Process interaction through anti-corruption layer
      let result = null
      switch (operation.type) {
        case 'EXPORT':
          result = await this._processExport(targetLayer, operation, data, requestContext)
          break
        case 'IMPORT':
          result = await this._processImport(targetLayer, operation, data, requestContext)
          break
        case 'QUERY':
          result = await this._processQuery(targetLayer, operation, data, requestContext)
          break
        case 'COMMAND':
          result = await this._processCommand(targetLayer, operation, data, requestContext)
          break
        default:
          throw new Error(`Unsupported operation type: ${operation.type}`)
      }

      // Update metrics
      this._updateInteractionMetrics(sourceDomain, targetDomain, operation, true, Date.now() - startTime)

      // Log success
      secureLogger.audit('CROSS_DOMAIN_INTERACTION_SUCCESS', {
        sourceDomain,
        targetDomain,
        operation: operation.type,
        processingTimeMs: Date.now() - startTime,
        registryId: this.registryId
      })

      return result

    } catch (error) {
      // Update failure metrics
      this._updateInteractionMetrics(sourceDomain, targetDomain, operation, false, Date.now() - startTime)

      // Log failure
      secureLogger.error('CROSS_DOMAIN_INTERACTION_FAILED', {
        sourceDomain,
        targetDomain,
        operation: operation.type,
        error: error.message,
        processingTimeMs: Date.now() - startTime,
        registryId: this.registryId
      })

      throw error
    }
  }

  /**
   * Set interaction policy between domains
   * SECURITY: Configure allowed interactions between domains
   */
  setInteractionPolicy(sourceDomain, targetDomain, policy) {
    const policyKey = `${sourceDomain}->${targetDomain}`
    
    // Validate policy structure
    this._validatePolicy(policy)
    
    this.interactionPolicies.set(policyKey, {
      ...policy,
      createdAt: new Date(),
      createdBy: 'system' // In real implementation, would track who set the policy
    })

    secureLogger.audit('INTERACTION_POLICY_SET', {
      sourceDomain,
      targetDomain,
      policy: policy,
      registryId: this.registryId
    })
  }

  /**
   * Get interaction policy between domains
   */
  getInteractionPolicy(sourceDomain, targetDomain) {
    const policyKey = `${sourceDomain}->${targetDomain}`
    return this.interactionPolicies.get(policyKey) || this._getDefaultPolicy(sourceDomain, targetDomain)
  }

  /**
   * List all registered domains
   */
  listDomains() {
    return Array.from(this.anticorruptionLayers.keys())
  }

  /**
   * Get domain anti-corruption layer
   * SECURITY: Controlled access to anti-corruption layers
   */
  getDomainLayer(domainName, requestContext) {
    // Validate access
    if (!requestContext.isAdmin && requestContext.domain !== domainName) {
      throw new Error('Unauthorized access to domain layer')
    }

    return this.anticorruptionLayers.get(domainName)
  }

  /**
   * Health check for all registered domains
   * MONITORING: Check health of all anti-corruption layers
   */
  async healthCheck() {
    const results = {}
    const domains = this.listDomains()

    for (const domain of domains) {
      const layer = this.anticorruptionLayers.get(domain)
      try {
        if (layer.healthCheck && typeof layer.healthCheck === 'function') {
          results[domain] = await layer.healthCheck()
        } else {
          results[domain] = { healthy: true, message: 'No health check available' }
        }
      } catch (error) {
        results[domain] = { 
          healthy: false, 
          message: `Health check failed: ${error.message}` 
        }
      }
    }

    const overallHealthy = Object.values(results).every(result => result.healthy)

    return {
      healthy: overallHealthy,
      registry: {
        registryId: this.registryId,
        totalDomains: this.metrics.totalDomains,
        activeLayers: this.metrics.activeLayers,
        uptime: Date.now() - this.createdAt.getTime()
      },
      domains: results
    }
  }

  /**
   * Get registry metrics
   * MONITORING: Return metrics for monitoring and alerting
   */
  getMetrics() {
    return {
      ...this.metrics,
      registryId: this.registryId,
      uptime: Date.now() - this.createdAt.getTime(),
      registeredDomains: this.listDomains(),
      policyCount: this.interactionPolicies.size,
      violationRate: this.metrics.totalInteractions > 0 
        ? (this.metrics.securityViolations + this.metrics.policyViolations) / this.metrics.totalInteractions 
        : 0
    }
  }

  /**
   * Validate domain name
   * SECURITY: Ensure domain names follow conventions
   */
  _validateDomainName(domainName) {
    if (!domainName || typeof domainName !== 'string') {
      throw new Error('Domain name must be a non-empty string')
    }

    if (!/^[a-z][a-z0-9_]*$/.test(domainName)) {
      throw new Error('Domain name must start with lowercase letter and contain only lowercase letters, numbers, and underscores')
    }

    if (domainName.length > 50) {
      throw new Error('Domain name must be 50 characters or less')
    }
  }

  /**
   * Validate anti-corruption layer
   * ARCHITECTURE: Ensure layer implements required interface
   */
  _validateAnticorruptionLayer(layer) {
    if (!layer || typeof layer !== 'object') {
      throw new Error('Anti-corruption layer must be an object')
    }

    const requiredMethods = ['getMetrics', 'healthCheck']
    for (const method of requiredMethods) {
      if (typeof layer[method] !== 'function') {
        throw new Error(`Anti-corruption layer must implement ${method} method`)
      }
    }
  }

  /**
   * Validate interaction request
   * SECURITY: Validate cross-domain interaction parameters
   */
  _validateInteraction(sourceDomain, targetDomain, operation, requestContext) {
    if (!sourceDomain || !targetDomain) {
      throw new Error('Source and target domains are required')
    }

    if (!this.anticorruptionLayers.has(targetDomain)) {
      throw new Error(`Target domain '${targetDomain}' is not registered`)
    }

    if (!operation || !operation.type) {
      throw new Error('Operation type is required')
    }

    if (!requestContext || !requestContext.userId) {
      throw new Error('Request context with user ID is required')
    }
  }

  /**
   * Check interaction policy
   * SECURITY: Enforce interaction policies between domains
   */
  async _checkInteractionPolicy(sourceDomain, targetDomain, operation, requestContext) {
    const policy = this.getInteractionPolicy(sourceDomain, targetDomain)
    
    if (!policy.allowed) {
      this.metrics.policyViolations++
      throw new Error(`Interaction from '${sourceDomain}' to '${targetDomain}' is not allowed`)
    }

    if (policy.operations && !policy.operations.includes(operation.type)) {
      this.metrics.policyViolations++
      throw new Error(`Operation '${operation.type}' is not allowed from '${sourceDomain}' to '${targetDomain}'`)
    }

    if (policy.requireAdmin && !requestContext.isAdmin) {
      this.metrics.policyViolations++
      throw new Error(`Admin access required for interaction from '${sourceDomain}' to '${targetDomain}'`)
    }
  }

  /**
   * Process export operation
   */
  async _processExport(targetLayer, operation, data, requestContext) {
    switch (operation.subType) {
      case 'TRANSACTION':
        return await targetLayer.exportTransaction(data, requestContext.sourceDomain, requestContext)
      case 'BALANCE':
        return await targetLayer.exportBalance(data, requestContext.sourceDomain, requestContext)
      case 'ACCOUNT':
        return await targetLayer.exportAccount(data, requestContext.sourceDomain, requestContext)
      default:
        throw new Error(`Unsupported export sub-type: ${operation.subType}`)
    }
  }

  /**
   * Process import operation
   */
  async _processImport(targetLayer, operation, data, requestContext) {
    switch (operation.subType) {
      case 'COMMAND':
        return await targetLayer.importCommand(data, requestContext.sourceDomain, requestContext)
      case 'QUERY':
        return await targetLayer.importQuery(data, requestContext.sourceDomain, requestContext)
      default:
        throw new Error(`Unsupported import sub-type: ${operation.subType}`)
    }
  }

  /**
   * Process query operation
   */
  async _processQuery(targetLayer, operation, data, requestContext) {
    // Queries are processed as imports
    return await targetLayer.importQuery(data, requestContext.sourceDomain, requestContext)
  }

  /**
   * Process command operation
   */
  async _processCommand(targetLayer, operation, data, requestContext) {
    // Commands are processed as imports
    return await targetLayer.importCommand(data, requestContext.sourceDomain, requestContext)
  }

  /**
   * Initialize default policies
   * SECURITY: Set up secure defaults for domain interactions
   */
  _initializeDefaultPolicies() {
    // Banking domain policies
    this.setInteractionPolicy('investment', 'banking', {
      allowed: true,
      operations: ['EXPORT', 'IMPORT', 'QUERY'],
      requireAdmin: false,
      rateLimit: 1000 // requests per minute
    })

    this.setInteractionPolicy('strategy', 'banking', {
      allowed: true,
      operations: ['EXPORT', 'QUERY'],
      requireAdmin: false,
      rateLimit: 500
    })

    this.setInteractionPolicy('analytics', 'banking', {
      allowed: true,
      operations: ['EXPORT', 'QUERY'],
      requireAdmin: false,
      rateLimit: 2000
    })

    // Investment domain policies
    this.setInteractionPolicy('banking', 'investment', {
      allowed: true,
      operations: ['EXPORT', 'IMPORT', 'COMMAND'],
      requireAdmin: false,
      rateLimit: 1000
    })

    this.setInteractionPolicy('strategy', 'investment', {
      allowed: true,
      operations: ['EXPORT', 'QUERY', 'COMMAND'],
      requireAdmin: false,
      rateLimit: 500
    })

    // Admin-only policies
    this.setInteractionPolicy('admin', 'banking', {
      allowed: true,
      operations: ['EXPORT', 'IMPORT', 'QUERY', 'COMMAND'],
      requireAdmin: true,
      rateLimit: 10000
    })

    this.setInteractionPolicy('admin', 'investment', {
      allowed: true,
      operations: ['EXPORT', 'IMPORT', 'QUERY', 'COMMAND'],
      requireAdmin: true,
      rateLimit: 10000
    })
  }

  /**
   * Get default policy for domain interaction
   */
  _getDefaultPolicy(sourceDomain, targetDomain) {
    return {
      allowed: false,
      operations: [],
      requireAdmin: true,
      rateLimit: 0,
      reason: 'No explicit policy set - defaulting to deny'
    }
  }

  /**
   * Validate policy structure
   * SECURITY: Ensure policies have required fields and valid values
   */
  _validatePolicy(policy) {
    if (!policy || typeof policy !== 'object') {
      throw new Error('Policy must be an object')
    }

    if (typeof policy.allowed !== 'boolean') {
      throw new Error('Policy must have boolean "allowed" field')
    }

    if (policy.operations && !Array.isArray(policy.operations)) {
      throw new Error('Policy operations must be an array')
    }

    if (policy.requireAdmin !== undefined && typeof policy.requireAdmin !== 'boolean') {
      throw new Error('Policy requireAdmin must be boolean')
    }

    if (policy.rateLimit !== undefined && (typeof policy.rateLimit !== 'number' || policy.rateLimit < 0)) {
      throw new Error('Policy rateLimit must be a non-negative number')
    }
  }

  /**
   * Update interaction metrics
   * MONITORING: Track interaction patterns and performance
   */
  _updateInteractionMetrics(sourceDomain, targetDomain, operation, success, processingTime) {
    this.metrics.totalInteractions++
    this.metrics.lastActivity = new Date()

    if (!success) {
      if (operation.securityViolation) {
        this.metrics.securityViolations++
      }
    }
  }

  /**
   * Initialize security monitoring
   * SECURITY: Set up security monitoring for the registry
   */
  _initializeSecurityMonitoring() {
    secureLogger.info('DOMAIN_BOUNDARY_REGISTRY_INITIALIZED', {
      registryId: this.registryId,
      timestamp: new Date().toISOString()
    })
  }

  /**
   * Generate unique registry ID
   */
  _generateRegistryId() {
    return `registry_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }
}

export default DomainBoundaryRegistry