/**
 * Domain Registry - Central Domain Management
 * Manages all bounded contexts and ensures proper isolation
 */

import { eventBus } from '../../services/events/EventBus.js'
import secureLogger from '../../utils/secureLogger.js'

/**
 * Domain Registry
 * Centralizes domain management and bounded context isolation
 */
export class DomainRegistry {
  constructor() {
    this.boundedContexts = new Map()
    this.domainEvents = new Map()
    this.crossContextMappings = new Map()
    this.aggregateRoots = new Map()
    this.repositories = new Map()
    this.domainServices = new Map()
    this.isInitialized = false
  }

  /**
   * Initialize domain registry
   */
  async initialize() {
    if (this.isInitialized) {
      return
    }

    try {
      // Register core bounded contexts
      await this.registerBoundedContexts()
      
      // Setup cross-context event handlers
      this.setupCrossContextEventHandlers()
      
      this.isInitialized = true
      
      secureLogger.audit('DOMAIN_REGISTRY_INITIALIZED', {
        boundedContexts: Array.from(this.boundedContexts.keys()),
        aggregateRoots: Array.from(this.aggregateRoots.keys()),
        repositories: Array.from(this.repositories.keys())
      })
      
    } catch (error) {
      secureLogger.audit('DOMAIN_REGISTRY_INIT_FAILED', {
        error: error.message
      })
      throw error
    }
  }

  /**
   * Register a bounded context
   */
  registerBoundedContext(name, context) {
    if (this.boundedContexts.has(name)) {
      throw new Error(`Bounded context '${name}' already registered`)
    }

    const contextInfo = {
      name,
      context,
      aggregates: new Map(),
      repositories: new Map(),
      services: new Map(),
      events: new Set(),
      policies: new Map(),
      registeredAt: new Date().toISOString()
    }

    this.boundedContexts.set(name, contextInfo)

    secureLogger.audit('BOUNDED_CONTEXT_REGISTERED', {
      name,
      aggregateCount: contextInfo.aggregates.size,
      repositoryCount: contextInfo.repositories.size
    })

    return contextInfo
  }

  /**
   * Register aggregate root within a bounded context
   */
  registerAggregateRoot(boundedContextName, aggregateName, aggregateClass) {
    const context = this.boundedContexts.get(boundedContextName)
    if (!context) {
      throw new Error(`Bounded context '${boundedContextName}' not found`)
    }

    const aggregateInfo = {
      boundedContext: boundedContextName,
      name: aggregateName,
      class: aggregateClass,
      instances: new Map(),
      events: new Set(),
      registeredAt: new Date().toISOString()
    }

    context.aggregates.set(aggregateName, aggregateInfo)
    this.aggregateRoots.set(`${boundedContextName}.${aggregateName}`, aggregateInfo)

    secureLogger.audit('AGGREGATE_ROOT_REGISTERED', {
      boundedContext: boundedContextName,
      aggregate: aggregateName,
      className: aggregateClass.name
    })

    return aggregateInfo
  }

  /**
   * Register repository within a bounded context
   */
  registerRepository(boundedContextName, repositoryName, repository) {
    const context = this.boundedContexts.get(boundedContextName)
    if (!context) {
      throw new Error(`Bounded context '${boundedContextName}' not found`)
    }

    const repositoryInfo = {
      boundedContext: boundedContextName,
      name: repositoryName,
      instance: repository,
      aggregateName: repository.aggregateName || null,
      registeredAt: new Date().toISOString()
    }

    context.repositories.set(repositoryName, repositoryInfo)
    this.repositories.set(`${boundedContextName}.${repositoryName}`, repositoryInfo)

    secureLogger.audit('REPOSITORY_REGISTERED', {
      boundedContext: boundedContextName,
      repository: repositoryName,
      aggregate: repositoryInfo.aggregateName
    })

    return repositoryInfo
  }

  /**
   * Register domain service within a bounded context
   */
  registerDomainService(boundedContextName, serviceName, service) {
    const context = this.boundedContexts.get(boundedContextName)
    if (!context) {
      throw new Error(`Bounded context '${boundedContextName}' not found`)
    }

    const serviceInfo = {
      boundedContext: boundedContextName,
      name: serviceName,
      instance: service,
      registeredAt: new Date().toISOString()
    }

    context.services.set(serviceName, serviceInfo)
    this.domainServices.set(`${boundedContextName}.${serviceName}`, serviceInfo)

    secureLogger.audit('DOMAIN_SERVICE_REGISTERED', {
      boundedContext: boundedContextName,
      service: serviceName
    })

    return serviceInfo
  }

  /**
   * Register domain event
   */
  registerDomainEvent(boundedContextName, eventName, eventClass) {
    const context = this.boundedContexts.get(boundedContextName)
    if (!context) {
      throw new Error(`Bounded context '${boundedContextName}' not found`)
    }

    context.events.add(eventName)
    
    if (!this.domainEvents.has(eventName)) {
      this.domainEvents.set(eventName, {
        name: eventName,
        class: eventClass,
        boundedContexts: new Set(),
        handlers: new Map()
      })
    }

    this.domainEvents.get(eventName).boundedContexts.add(boundedContextName)

    secureLogger.audit('DOMAIN_EVENT_REGISTERED', {
      boundedContext: boundedContextName,
      event: eventName
    })
  }

  /**
   * Register cross-context mapping
   */
  registerCrossContextMapping(sourceContext, targetContext, mapping) {
    const mappingKey = `${sourceContext}->${targetContext}`
    
    this.crossContextMappings.set(mappingKey, {
      sourceContext,
      targetContext,
      mapping,
      registeredAt: new Date().toISOString()
    })

    secureLogger.audit('CROSS_CONTEXT_MAPPING_REGISTERED', {
      sourceContext,
      targetContext,
      mappingType: mapping.type || 'unknown'
    })
  }

  /**
   * Get bounded context
   */
  getBoundedContext(name) {
    return this.boundedContexts.get(name)
  }

  /**
   * Get aggregate root
   */
  getAggregateRoot(boundedContextName, aggregateName) {
    return this.aggregateRoots.get(`${boundedContextName}.${aggregateName}`)
  }

  /**
   * Get repository
   */
  getRepository(boundedContextName, repositoryName) {
    return this.repositories.get(`${boundedContextName}.${repositoryName}`)
  }

  /**
   * Get domain service
   */
  getDomainService(boundedContextName, serviceName) {
    return this.domainServices.get(`${boundedContextName}.${serviceName}`)
  }

  /**
   * Create aggregate instance
   */
  async createAggregate(boundedContextName, aggregateName, data = {}) {
    const aggregateInfo = this.getAggregateRoot(boundedContextName, aggregateName)
    if (!aggregateInfo) {
      throw new Error(`Aggregate '${aggregateName}' not found in context '${boundedContextName}'`)
    }

    try {
      const instance = new aggregateInfo.class(data)
      const instanceId = instance.id || this.generateId()
      
      aggregateInfo.instances.set(instanceId, {
        id: instanceId,
        instance,
        createdAt: new Date().toISOString(),
        version: 0
      })

      secureLogger.audit('AGGREGATE_INSTANCE_CREATED', {
        boundedContext: boundedContextName,
        aggregate: aggregateName,
        instanceId
      })

      return instance

    } catch (error) {
      secureLogger.audit('AGGREGATE_CREATION_FAILED', {
        boundedContext: boundedContextName,
        aggregate: aggregateName,
        error: error.message
      })
      throw error
    }
  }

  /**
   * Handle domain event
   */
  async handleDomainEvent(eventName, eventData, context = null) {
    const eventInfo = this.domainEvents.get(eventName)
    if (!eventInfo) {
      secureLogger.audit('UNKNOWN_DOMAIN_EVENT', {
        eventName,
        context
      })
      return
    }

    try {
      // Emit to event bus for cross-context communication
      eventBus.emit(eventName, eventData)

      // Handle cross-context mappings
      await this.handleCrossContextMappings(eventName, eventData, context)

      secureLogger.audit('DOMAIN_EVENT_HANDLED', {
        eventName,
        context,
        handlerCount: eventInfo.handlers.size
      })

    } catch (error) {
      secureLogger.audit('DOMAIN_EVENT_HANDLING_FAILED', {
        eventName,
        context,
        error: error.message
      })
      throw error
    }
  }

  /**
   * Handle cross-context mappings
   */
  async handleCrossContextMappings(eventName, eventData, sourceContext) {
    if (!sourceContext) return

    for (const [key, mapping] of this.crossContextMappings) {
      if (mapping.sourceContext === sourceContext) {
        try {
          await this.applyCrossContextMapping(mapping, eventName, eventData)
        } catch (error) {
          secureLogger.audit('CROSS_CONTEXT_MAPPING_FAILED', {
            mapping: key,
            eventName,
            error: error.message
          })
        }
      }
    }
  }

  /**
   * Apply cross-context mapping
   */
  async applyCrossContextMapping(mapping, eventName, eventData) {
    const { targetContext, mapping: mappingConfig } = mapping

    // Transform event data according to mapping
    const transformedData = await this.transformEventData(eventData, mappingConfig)

    // Send to target context
    const targetContextInfo = this.boundedContexts.get(targetContext)
    if (targetContextInfo && mappingConfig.handler) {
      await mappingConfig.handler(transformedData, eventName)
    }
  }

  /**
   * Transform event data
   */
  async transformEventData(eventData, mappingConfig) {
    if (typeof mappingConfig.transform === 'function') {
      return mappingConfig.transform(eventData)
    }

    return eventData
  }

  /**
   * Register core bounded contexts
   */
  async registerBoundedContexts() {
    // User Management Context
    this.registerBoundedContext('user-management', {
      description: 'Handles user authentication, profiles, and preferences',
      aggregates: ['User', 'UserProfile'],
      events: ['user.registered', 'user.updated', 'user.preferences.changed'],
      services: ['UserAuthenticationService', 'UserProfileService']
    })

    // Portfolio Management Context
    this.registerBoundedContext('portfolio-management', {
      description: 'Manages user portfolios, assets, and performance tracking',
      aggregates: ['Portfolio', 'Asset', 'Performance'],
      events: ['portfolio.created', 'asset.added', 'asset.removed', 'performance.updated'],
      services: ['PortfolioAnalyticsService', 'AssetValuationService']
    })

    // Transaction Context
    this.registerBoundedContext('transaction', {
      description: 'Handles all financial transactions and transfers',
      aggregates: ['Transaction', 'Transfer', 'Fee'],
      events: ['transaction.initiated', 'transaction.completed', 'transaction.failed'],
      services: ['TransactionProcessingService', 'FeeCalculationService']
    })

    // Market Data Context
    this.registerBoundedContext('market-data', {
      description: 'Manages market data, prices, and analytics',
      aggregates: ['MarketData', 'PriceHistory', 'MarketAnalytics'],
      events: ['market.price.updated', 'market.data.refreshed'],
      services: ['MarketDataService', 'PriceAnalyticsService']
    })

    // Goal Strategy Context
    this.registerBoundedContext('goal-strategy', {
      description: 'Manages investment goals and strategies',
      aggregates: ['Goal', 'Strategy', 'StrategyExecution'],
      events: ['goal.created', 'strategy.launched', 'strategy.completed'],
      services: ['GoalPlanningService', 'StrategyOptimizationService']
    })

    // Compliance Context
    this.registerBoundedContext('compliance', {
      description: 'Handles regulatory compliance and reporting',
      aggregates: ['ComplianceReport', 'RegulatoryRequirement', 'AuditTrail'],
      events: ['compliance.report.generated', 'regulatory.requirement.updated'],
      services: ['ComplianceService', 'ReportingService']
    })

    // Risk Management Context
    this.registerBoundedContext('risk-management', {
      description: 'Manages risk assessment and mitigation',
      aggregates: ['RiskProfile', 'RiskAssessment', 'RiskMitigation'],
      events: ['risk.assessed', 'risk.threshold.exceeded', 'risk.mitigated'],
      services: ['RiskAssessmentService', 'RiskMitigationService']
    })
  }

  /**
   * Setup cross-context event handlers
   */
  setupCrossContextEventHandlers() {
    // User Management -> Portfolio Management
    this.registerCrossContextMapping('user-management', 'portfolio-management', {
      type: 'event-translation',
      events: ['user.registered'],
      handler: async (eventData, eventName) => {
        if (eventName === 'user.registered') {
          // Create initial portfolio for new user
          eventBus.emit('portfolio.create.requested', {
            userId: eventData.userId,
            initialBalance: 0,
            riskProfile: eventData.riskProfile || 'moderate'
          })
        }
      },
      transform: (data) => ({
        userId: data.userId,
        riskProfile: data.riskProfile,
        preferences: data.preferences
      })
    })

    // Transaction -> Portfolio Management
    this.registerCrossContextMapping('transaction', 'portfolio-management', {
      type: 'event-translation',
      events: ['transaction.completed'],
      handler: async (eventData, eventName) => {
        if (eventName === 'transaction.completed' && eventData.type === 'investment') {
          // Update portfolio with new transaction
          eventBus.emit('portfolio.transaction.recorded', {
            userId: eventData.userId,
            transaction: eventData
          })
        }
      },
      transform: (data) => ({
        userId: data.userId,
        transaction: {
          id: data.transactionId,
          type: data.type,
          amount: data.amount,
          asset: data.asset,
          timestamp: data.timestamp
        }
      })
    })

    // Market Data -> Portfolio Management
    this.registerCrossContextMapping('market-data', 'portfolio-management', {
      type: 'event-translation',
      events: ['market.price.updated'],
      handler: async (eventData, eventName) => {
        if (eventName === 'market.price.updated') {
          // Trigger portfolio valuation update
          eventBus.emit('portfolio.valuation.update.requested', {
            asset: eventData.symbol,
            newPrice: eventData.price,
            timestamp: eventData.timestamp
          })
        }
      },
      transform: (data) => ({
        symbol: data.symbol,
        price: data.price,
        change: data.change,
        timestamp: data.timestamp
      })
    })

    // Goal Strategy -> Transaction
    this.registerCrossContextMapping('goal-strategy', 'transaction', {
      type: 'command-translation',
      events: ['strategy.execution.requested'],
      handler: async (eventData, eventName) => {
        if (eventName === 'strategy.execution.requested') {
          // Execute strategy transactions
          eventBus.emit('transaction.batch.requested', {
            userId: eventData.userId,
            strategyId: eventData.strategyId,
            transactions: eventData.transactions
          })
        }
      },
      transform: (data) => ({
        userId: data.userId,
        strategyId: data.strategyId,
        transactions: data.transactions
      })
    })

    // Risk Management -> Goal Strategy
    this.registerCrossContextMapping('risk-management', 'goal-strategy', {
      type: 'policy-enforcement',
      events: ['risk.threshold.exceeded'],
      handler: async (eventData, eventName) => {
        if (eventName === 'risk.threshold.exceeded') {
          // Pause or adjust strategies
          eventBus.emit('strategy.risk.adjustment.required', {
            userId: eventData.userId,
            riskLevel: eventData.riskLevel,
            affectedStrategies: eventData.strategies
          })
        }
      },
      transform: (data) => ({
        userId: data.userId,
        riskLevel: data.currentRiskLevel,
        threshold: data.thresholdExceeded,
        strategies: data.affectedStrategies
      })
    })
  }

  /**
   * Get domain statistics
   */
  getDomainStatistics() {
    const stats = {
      boundedContexts: this.boundedContexts.size,
      aggregateRoots: this.aggregateRoots.size,
      repositories: this.repositories.size,
      domainServices: this.domainServices.size,
      domainEvents: this.domainEvents.size,
      crossContextMappings: this.crossContextMappings.size,
      
      contextDetails: {},
      aggregateInstances: 0
    }

    // Collect detailed stats for each bounded context
    for (const [name, context] of this.boundedContexts) {
      let instanceCount = 0
      for (const [_, aggregateInfo] of context.aggregates) {
        instanceCount += aggregateInfo.instances.size
      }

      stats.contextDetails[name] = {
        aggregates: context.aggregates.size,
        repositories: context.repositories.size,
        services: context.services.size,
        events: context.events.size,
        instances: instanceCount
      }

      stats.aggregateInstances += instanceCount
    }

    return stats
  }

  /**
   * Validate domain integrity
   */
  async validateDomainIntegrity() {
    const issues = []

    // Check bounded context isolation
    for (const [contextName, context] of this.boundedContexts) {
      // Check for circular dependencies
      const dependencies = this.analyzeDependencies(contextName)
      if (dependencies.circular.length > 0) {
        issues.push({
          type: 'circular_dependency',
          context: contextName,
          dependencies: dependencies.circular
        })
      }

      // Check for missing repositories
      for (const [aggregateName, aggregateInfo] of context.aggregates) {
        const repoName = `${aggregateName}Repository`
        if (!context.repositories.has(repoName)) {
          issues.push({
            type: 'missing_repository',
            context: contextName,
            aggregate: aggregateName,
            expectedRepository: repoName
          })
        }
      }
    }

    // Check event handler coverage
    for (const [eventName, eventInfo] of this.domainEvents) {
      if (eventInfo.handlers.size === 0) {
        issues.push({
          type: 'unhandled_event',
          event: eventName,
          contexts: Array.from(eventInfo.boundedContexts)
        })
      }
    }

    return {
      isValid: issues.length === 0,
      issues,
      checkedAt: new Date().toISOString()
    }
  }

  /**
   * Analyze dependencies between bounded contexts
   */
  analyzeDependencies(contextName) {
    const dependencies = {
      direct: [],
      indirect: [],
      circular: []
    }

    // Analyze cross-context mappings
    for (const [key, mapping] of this.crossContextMappings) {
      if (mapping.sourceContext === contextName) {
        dependencies.direct.push(mapping.targetContext)
      }
    }

    // Check for circular dependencies (simplified)
    for (const dep of dependencies.direct) {
      for (const [key, mapping] of this.crossContextMappings) {
        if (mapping.sourceContext === dep && mapping.targetContext === contextName) {
          dependencies.circular.push(dep)
        }
      }
    }

    return dependencies
  }

  /**
   * Utility methods
   */
  generateId() {
    return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  /**
   * List all bounded contexts
   */
  listBoundedContexts() {
    return Array.from(this.boundedContexts.entries()).map(([name, context]) => ({
      name,
      description: context.context.description,
      aggregatesCount: context.aggregates.size,
      repositoriesCount: context.repositories.size,
      servicesCount: context.services.size,
      eventsCount: context.events.size,
      registeredAt: context.registeredAt
    }))
  }

  /**
   * Shutdown domain registry
   */
  async shutdown() {
    this.isInitialized = false
    
    // Clear all mappings and handlers
    this.crossContextMappings.clear()
    this.domainEvents.clear()
    
    secureLogger.audit('DOMAIN_REGISTRY_SHUTDOWN', {
      boundedContexts: this.boundedContexts.size
    })
    
    // Clear all contexts
    this.boundedContexts.clear()
    this.aggregateRoots.clear()
    this.repositories.clear()
    this.domainServices.clear()
  }
}

// Create and export singleton instance
export const domainRegistry = new DomainRegistry()

export default domainRegistry