/**
 * Service Registry - Central Service Management and Discovery
 * ARCHITECTURE: Comprehensive service registry with health monitoring and dependency injection
 * PERFORMANCE: Optimized service discovery and lifecycle management
 * SECURITY: Secure service registration and access control
 */

import secureLogger from '../../../utils/secureLogger.js'
import { DomainError } from '../exceptions/DomainError.js'
import { SecurityError } from '../exceptions/SecurityError.js'

/**
 * Service Registry
 * ARCHITECTURE: Central registry for all domain services with dependency injection
 */
export class ServiceRegistry {
  constructor(options = {}) {
    this.registryId = this._generateRegistryId()
    this.createdAt = new Date()
    
    // Registry storage
    this.services = new Map()
    this.serviceFactories = new Map()
    this.serviceDependencies = new Map()
    this.serviceInstances = new Map()
    this.serviceHealthStatus = new Map()
    
    // Configuration
    this.options = {
      healthCheckInterval: options.healthCheckInterval || 60000, // 1 minute
      dependencyResolutionTimeout: options.dependencyResolutionTimeout || 30000,
      maxServiceStartupTime: options.maxServiceStartupTime || 120000, // 2 minutes
      enableHealthMonitoring: options.enableHealthMonitoring !== false,
      enableDependencyInjection: options.enableDependencyInjection !== false,
      ...options
    }
    
    // Monitoring and metrics
    this.metrics = {
      totalServices: 0,
      runningServices: 0,
      healthyServices: 0,
      serviceRegistrations: 0,
      serviceStartups: 0,
      serviceShutdowns: 0,
      dependencyResolutions: 0,
      lastActivity: null
    }
    
    // Initialize registry
    this._initializeRegistry()
  }

  /**
   * Register service with factory function
   * ARCHITECTURE: Service registration with dependency injection support
   */
  async registerService(serviceName, serviceFactory, dependencies = [], options = {}) {
    try {
      // Validate service registration
      this._validateServiceRegistration(serviceName, serviceFactory, dependencies)
      
      // Store service registration
      const registration = {
        serviceName,
        serviceFactory,
        dependencies,
        singleton: options.singleton !== false,
        lazy: options.lazy !== false,
        healthCheck: options.healthCheck !== false,
        priority: options.priority || 1,
        tags: options.tags || [],
        registeredAt: new Date(),
        options
      }
      
      this.services.set(serviceName, registration)
      this.serviceDependencies.set(serviceName, dependencies)
      
      // Update metrics
      this.metrics.totalServices++
      this.metrics.serviceRegistrations++
      this.metrics.lastActivity = new Date()
      
      // Log registration
      secureLogger.audit('SERVICE_REGISTERED', {
        registryId: this.registryId,
        serviceName,
        dependencies,
        singleton: registration.singleton,
        lazy: registration.lazy,
        timestamp: new Date().toISOString()
      })
      
      // Initialize service if not lazy
      if (!registration.lazy) {
        await this._initializeService(serviceName)
      }
      
      return true
      
    } catch (error) {
      secureLogger.error('SERVICE_REGISTRATION_FAILED', {
        registryId: this.registryId,
        serviceName,
        error: error.message
      })
      throw new DomainError(
        `Failed to register service ${serviceName}: ${error.message}`,
        'SERVICE_REGISTRATION_ERROR'
      )
    }
  }

  /**
   * Get service instance with dependency resolution
   * ARCHITECTURE: Service discovery and dependency injection
   */
  async getService(serviceName, context = {}) {
    try {
      // Check if service is registered
      const registration = this.services.get(serviceName)
      if (!registration) {
        throw new DomainError(`Service ${serviceName} is not registered`, 'SERVICE_NOT_FOUND')
      }
      
      // Check authorization
      this._validateServiceAccess(serviceName, context)
      
      // Return existing instance if singleton
      if (registration.singleton && this.serviceInstances.has(serviceName)) {
        const instance = this.serviceInstances.get(serviceName)
        if (instance && instance.isHealthy !== false) {
          return instance
        }
      }
      
      // Create new instance with dependency resolution
      const instance = await this._createServiceInstance(serviceName, context)
      
      // Store instance if singleton
      if (registration.singleton) {
        this.serviceInstances.set(serviceName, instance)
      }
      
      // Update metrics
      this.metrics.runningServices = this.serviceInstances.size
      this.metrics.lastActivity = new Date()
      
      return instance
      
    } catch (error) {
      secureLogger.error('SERVICE_RETRIEVAL_FAILED', {
        registryId: this.registryId,
        serviceName,
        error: error.message,
        context: this._sanitizeContext(context)
      })
      throw error
    }
  }

  /**
   * Create service instance with dependency injection
   * ARCHITECTURE: Complete dependency resolution and injection
   */
  async _createServiceInstance(serviceName, context = {}) {
    const startTime = Date.now()
    
    try {
      const registration = this.services.get(serviceName)
      if (!registration) {
        throw new DomainError(`Service ${serviceName} not found`, 'SERVICE_NOT_FOUND')
      }
      
      // Resolve dependencies
      const resolvedDependencies = await this._resolveDependencies(serviceName, context)
      
      // Create service instance
      const instance = await this._executeWithTimeout(
        () => registration.serviceFactory(resolvedDependencies),
        this.options.maxServiceStartupTime
      )
      
      // Validate instance
      this._validateServiceInstance(serviceName, instance)
      
      // Initialize instance if needed
      if (typeof instance.initialize === 'function') {
        await instance.initialize()
      }
      
      // Set up health monitoring
      if (registration.healthCheck && this.options.enableHealthMonitoring) {
        this._setupServiceHealthMonitoring(serviceName, instance)
      }
      
      // Update metrics
      this.metrics.serviceStartups++
      
      // Log service creation
      secureLogger.audit('SERVICE_INSTANCE_CREATED', {
        registryId: this.registryId,
        serviceName,
        creationTimeMs: Date.now() - startTime,
        dependencies: registration.dependencies,
        timestamp: new Date().toISOString()
      })
      
      return instance
      
    } catch (error) {
      secureLogger.error('SERVICE_INSTANCE_CREATION_FAILED', {
        registryId: this.registryId,
        serviceName,
        error: error.message,
        creationTimeMs: Date.now() - startTime
      })
      throw error
    }
  }

  /**
   * Resolve service dependencies recursively
   * ARCHITECTURE: Deep dependency resolution with circular dependency detection
   */
  async _resolveDependencies(serviceName, context = {}, resolutionStack = new Set()) {
    try {
      // Check for circular dependencies
      if (resolutionStack.has(serviceName)) {
        const cycle = Array.from(resolutionStack).join(' -> ') + ' -> ' + serviceName
        throw new DomainError(
          `Circular dependency detected: ${cycle}`,
          'CIRCULAR_DEPENDENCY_ERROR'
        )
      }
      
      resolutionStack.add(serviceName)
      
      const dependencies = this.serviceDependencies.get(serviceName) || []
      const resolvedDependencies = {}
      
      // Resolve each dependency
      for (const dependencyName of dependencies) {
        if (typeof dependencyName === 'string') {
          // Simple dependency
          resolvedDependencies[dependencyName] = await this._resolveSingleDependency(
            dependencyName,
            context,
            new Set(resolutionStack)
          )
        } else if (typeof dependencyName === 'object') {
          // Complex dependency with options
          const { name, optional = false, alias } = dependencyName
          const key = alias || name
          
          try {
            resolvedDependencies[key] = await this._resolveSingleDependency(
              name,
              context,
              new Set(resolutionStack)
            )
          } catch (error) {
            if (!optional) {
              throw error
            }
            resolvedDependencies[key] = null
          }
        }
      }
      
      resolutionStack.delete(serviceName)
      
      // Update metrics
      this.metrics.dependencyResolutions++
      
      return resolvedDependencies
      
    } catch (error) {
      resolutionStack.delete(serviceName)
      throw error
    }
  }

  /**
   * Resolve single dependency
   */
  async _resolveSingleDependency(dependencyName, context, resolutionStack) {
    // Check if it's a registered service
    if (this.services.has(dependencyName)) {
      return await this.getService(dependencyName, context)
    }
    
    // Check if it's an external dependency (passed in context)
    if (context.externalDependencies && context.externalDependencies[dependencyName]) {
      return context.externalDependencies[dependencyName]
    }
    
    throw new DomainError(
      `Dependency ${dependencyName} not found`,
      'DEPENDENCY_NOT_FOUND'
    )
  }

  /**
   * Initialize service (for non-lazy services)
   */
  async _initializeService(serviceName) {
    try {
      await this.getService(serviceName)
    } catch (error) {
      secureLogger.error('SERVICE_INITIALIZATION_FAILED', {
        registryId: this.registryId,
        serviceName,
        error: error.message
      })
    }
  }

  /**
   * Set up health monitoring for service
   * MONITORING: Continuous health monitoring of services
   */
  _setupServiceHealthMonitoring(serviceName, instance) {
    if (!instance || typeof instance.healthCheck !== 'function') {
      return
    }
    
    const checkHealth = async () => {
      try {
        const healthResult = await instance.healthCheck()
        
        this.serviceHealthStatus.set(serviceName, {
          healthy: healthResult.healthy !== false,
          lastCheck: new Date(),
          result: healthResult,
          consecutiveFailures: 0
        })
        
        if (!healthResult.healthy) {
          secureLogger.warning('SERVICE_HEALTH_DEGRADED', {
            registryId: this.registryId,
            serviceName,
            healthResult,
            timestamp: new Date().toISOString()
          })
        }
        
      } catch (error) {
        const healthStatus = this.serviceHealthStatus.get(serviceName) || { consecutiveFailures: 0 }
        healthStatus.healthy = false
        healthStatus.lastCheck = new Date()
        healthStatus.error = error.message
        healthStatus.consecutiveFailures = (healthStatus.consecutiveFailures || 0) + 1
        
        this.serviceHealthStatus.set(serviceName, healthStatus)
        
        secureLogger.error('SERVICE_HEALTH_CHECK_FAILED', {
          registryId: this.registryId,
          serviceName,
          error: error.message,
          consecutiveFailures: healthStatus.consecutiveFailures
        })
      }
    }
    
    // Initial health check
    setTimeout(checkHealth, 1000)
    
    // Periodic health checks
    const healthCheckInterval = setInterval(checkHealth, this.options.healthCheckInterval)
    
    // Store interval reference for cleanup
    if (!instance._registryHealthCheckInterval) {
      instance._registryHealthCheckInterval = healthCheckInterval
    }
  }

  /**
   * Shutdown service and cleanup resources
   * ARCHITECTURE: Proper service lifecycle management
   */
  async shutdownService(serviceName, context = {}) {
    try {
      // Check authorization
      this._validateServiceAccess(serviceName, context, 'SHUTDOWN')
      
      const instance = this.serviceInstances.get(serviceName)
      if (!instance) {
        return false
      }
      
      // Clear health monitoring
      if (instance._registryHealthCheckInterval) {
        clearInterval(instance._registryHealthCheckInterval)
        delete instance._registryHealthCheckInterval
      }
      
      // Shutdown service instance
      if (typeof instance.shutdown === 'function') {
        await instance.shutdown()
      }
      
      // Remove from registry
      this.serviceInstances.delete(serviceName)
      this.serviceHealthStatus.delete(serviceName)
      
      // Update metrics
      this.metrics.runningServices = this.serviceInstances.size
      this.metrics.serviceShutdowns++
      this.metrics.lastActivity = new Date()
      
      // Log shutdown
      secureLogger.audit('SERVICE_SHUTDOWN', {
        registryId: this.registryId,
        serviceName,
        timestamp: new Date().toISOString()
      })
      
      return true
      
    } catch (error) {
      secureLogger.error('SERVICE_SHUTDOWN_FAILED', {
        registryId: this.registryId,
        serviceName,
        error: error.message
      })
      throw error
    }
  }

  /**
   * Shutdown all services
   * ARCHITECTURE: Registry shutdown with proper cleanup order
   */
  async shutdownAll() {
    try {
      // Get shutdown order (reverse dependency order)
      const shutdownOrder = this._calculateShutdownOrder()
      
      // Shutdown services in order
      for (const serviceName of shutdownOrder) {
        try {
          await this.shutdownService(serviceName, { isRegistryShutdown: true })
        } catch (error) {
          secureLogger.error('SERVICE_SHUTDOWN_ERROR_DURING_REGISTRY_SHUTDOWN', {
            registryId: this.registryId,
            serviceName,
            error: error.message
          })
        }
      }
      
      // Clear health monitoring
      if (this.registryHealthCheckInterval) {
        clearInterval(this.registryHealthCheckInterval)
      }
      
      // Log registry shutdown
      secureLogger.audit('SERVICE_REGISTRY_SHUTDOWN', {
        registryId: this.registryId,
        totalServicesShutdown: shutdownOrder.length,
        finalMetrics: this.getMetrics(),
        timestamp: new Date().toISOString()
      })
      
    } catch (error) {
      secureLogger.error('SERVICE_REGISTRY_SHUTDOWN_FAILED', {
        registryId: this.registryId,
        error: error.message
      })
      throw error
    }
  }

  /**
   * Get service health status
   * MONITORING: Service health information
   */
  getServiceHealth(serviceName = null) {
    if (serviceName) {
      return this.serviceHealthStatus.get(serviceName) || { healthy: false, message: 'Service not found' }
    }
    
    const healthMap = {}
    for (const [name, health] of this.serviceHealthStatus.entries()) {
      healthMap[name] = health
    }
    return healthMap
  }

  /**
   * Get registry metrics
   * MONITORING: Comprehensive registry metrics
   */
  getMetrics() {
    const serviceList = Array.from(this.services.keys())
    const runningServices = Array.from(this.serviceInstances.keys())
    const healthyServices = Array.from(this.serviceHealthStatus.entries())
      .filter(([_, health]) => health.healthy).length
    
    return {
      registryId: this.registryId,
      uptime: Date.now() - this.createdAt.getTime(),
      services: {
        total: this.metrics.totalServices,
        running: runningServices.length,
        healthy: healthyServices,
        registered: serviceList,
        runningInstances: runningServices
      },
      operations: {
        registrations: this.metrics.serviceRegistrations,
        startups: this.metrics.serviceStartups,
        shutdowns: this.metrics.serviceShutdowns,
        dependencyResolutions: this.metrics.dependencyResolutions
      },
      lastActivity: this.metrics.lastActivity
    }
  }

  /**
   * Perform registry health check
   * MONITORING: Overall registry health
   */
  async healthCheck() {
    try {
      const metrics = this.getMetrics()
      const serviceHealthStats = this.getServiceHealth()
      
      const totalServices = metrics.services.running
      const healthyServices = metrics.services.healthy
      const healthPercentage = totalServices > 0 ? (healthyServices / totalServices) * 100 : 100
      
      const isHealthy = healthPercentage >= 90 && totalServices === this.serviceInstances.size
      
      return {
        healthy: isHealthy,
        registryId: this.registryId,
        healthPercentage,
        metrics,
        serviceHealth: serviceHealthStats,
        timestamp: new Date().toISOString()
      }
      
    } catch (error) {
      return {
        healthy: false,
        registryId: this.registryId,
        error: error.message,
        timestamp: new Date().toISOString()
      }
    }
  }

  /**
   * List all registered services
   * ARCHITECTURE: Service discovery
   */
  listServices(filter = {}) {
    const services = []
    
    for (const [serviceName, registration] of this.services.entries()) {
      // Apply filters
      if (filter.tags && !filter.tags.every(tag => registration.tags.includes(tag))) {
        continue
      }
      
      if (filter.running && !this.serviceInstances.has(serviceName)) {
        continue
      }
      
      const health = this.serviceHealthStatus.get(serviceName)
      const instance = this.serviceInstances.get(serviceName)
      
      services.push({
        serviceName,
        dependencies: registration.dependencies,
        singleton: registration.singleton,
        lazy: registration.lazy,
        tags: registration.tags,
        registeredAt: registration.registeredAt,
        running: !!instance,
        healthy: health?.healthy || false,
        lastHealthCheck: health?.lastCheck
      })
    }
    
    return services
  }

  /**
   * Validation methods
   * SECURITY: Service validation and access control
   */
  _validateServiceRegistration(serviceName, serviceFactory, dependencies) {
    if (!serviceName || typeof serviceName !== 'string') {
      throw new DomainError('Service name must be a non-empty string', 'INVALID_SERVICE_NAME')
    }
    
    if (typeof serviceFactory !== 'function') {
      throw new DomainError('Service factory must be a function', 'INVALID_SERVICE_FACTORY')
    }
    
    if (!Array.isArray(dependencies)) {
      throw new DomainError('Dependencies must be an array', 'INVALID_DEPENDENCIES')
    }
    
    if (this.services.has(serviceName)) {
      throw new DomainError(`Service ${serviceName} is already registered`, 'DUPLICATE_SERVICE')
    }
  }

  _validateServiceInstance(serviceName, instance) {
    if (!instance || typeof instance !== 'object') {
      throw new DomainError(`Service ${serviceName} factory must return an object`, 'INVALID_SERVICE_INSTANCE')
    }
  }

  _validateServiceAccess(serviceName, context, operation = 'GET') {
    // Basic access control - can be extended with more sophisticated rules
    if (context.restrictedAccess && !context.allowedServices?.includes(serviceName)) {
      throw new SecurityError(
        `Access denied to service ${serviceName}`,
        'SERVICE_ACCESS_DENIED',
        { serviceName, operation }
      )
    }
  }

  /**
   * Utility methods
   */
  _calculateShutdownOrder() {
    // Calculate shutdown order based on dependencies (reverse topological sort)
    const visited = new Set()
    const order = []
    
    const visit = (serviceName) => {
      if (visited.has(serviceName)) {
        return
      }
      
      visited.add(serviceName)
      
      // Visit dependents first (services that depend on this service)
      for (const [name, dependencies] of this.serviceDependencies.entries()) {
        if (dependencies.includes(serviceName) && this.serviceInstances.has(name)) {
          visit(name)
        }
      }
      
      if (this.serviceInstances.has(serviceName)) {
        order.push(serviceName)
      }
    }
    
    for (const serviceName of this.serviceInstances.keys()) {
      visit(serviceName)
    }
    
    return order
  }

  async _executeWithTimeout(operation, timeoutMs) {
    return Promise.race([
      operation(),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Operation timeout')), timeoutMs)
      )
    ])
  }

  _sanitizeContext(context) {
    // Remove sensitive data from context for logging
    const sanitized = { ...context }
    const sensitiveFields = ['password', 'token', 'apiKey', 'secret']
    
    for (const field of sensitiveFields) {
      if (sanitized[field]) {
        sanitized[field] = '[REDACTED]'
      }
    }
    
    return sanitized
  }

  _generateRegistryId() {
    return `registry_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  _initializeRegistry() {
    secureLogger.audit('SERVICE_REGISTRY_INITIALIZED', {
      registryId: this.registryId,
      options: this.options,
      timestamp: new Date().toISOString()
    })
    
    // Set up registry health monitoring
    if (this.options.enableHealthMonitoring) {
      this.registryHealthCheckInterval = setInterval(async () => {
        await this.healthCheck()
      }, this.options.healthCheckInterval)
    }
  }
}

export default ServiceRegistry