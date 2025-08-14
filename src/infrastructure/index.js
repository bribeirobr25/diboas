/**
 * Infrastructure Setup
 * Initializes all infrastructure services for DDD architecture
 */

import { EventBus, globalEventBus } from './EventBus.js'
import { DomainRegistry } from '../domains/index.js'
import { mockupFeeProviderService } from '../services/fees/MockupFeeProviderService.js'
import * as localStorage from '../utils/localStorageHelper.js'
import logger from '../utils/logger.js'

/**
 * Create and configure infrastructure services
 */
export function createInfrastructure(options = {}) {
  const infrastructure = {
    eventBus: options.eventBus || globalEventBus,
    storage: options.storage || localStorage,
    feeProviderService: options.feeProviderService || mockupFeeProviderService
  }

  logger.debug('Infrastructure services initialized', {
    eventBus: !!infrastructure.eventBus,
    storage: !!infrastructure.storage,
    feeProviderService: !!infrastructure.feeProviderService
  })

  return infrastructure
}

/**
 * Create domain registry with infrastructure dependencies
 */
export function createDomainRegistry(options = {}) {
  const infrastructure = createInfrastructure(options.infrastructure)
  
  try {
    const domainRegistry = new DomainRegistry(
      options.repositories || {},
      options.services || {},
      infrastructure
    )

    logger.info('Domain registry created with infrastructure dependencies')
    return domainRegistry
  } catch (error) {
    logger.error('Failed to create domain registry:', error.message)
    
    // Return a minimal fallback registry that won't break the app
    return {
      getAccountService: () => null,
      getBalanceService: () => null,
      getTransactionService: () => null,
      getFeeCalculationService: () => null,
      getFeeRateRepository: () => null,
      getUserRepository: () => null,
      getAccountRepository: () => null,
      getBalanceRepository: () => null,
      getTransactionRepository: () => null
    }
  }
}

/**
 * Setup event handlers for domain events
 */
export function setupEventHandlers(eventBus, domainRegistry) {
  // Fee domain event handlers
  eventBus.subscribe('FeeCalculated', (event) => {
    logger.debug('Fee calculated event received', {
      transactionType: event.transactionType,
      totalFees: event.totalFees.amount,
      paymentMethod: event.paymentMethod
    })
  })

  eventBus.subscribe('FeeCalculationFailed', (event) => {
    logger.error('Fee calculation failed event received', {
      transactionRequest: event.transactionRequest,
      error: event.error
    })
  })

  // Transaction domain event handlers
  eventBus.subscribe('TransactionProcessingStarted', (event) => {
    logger.debug('Transaction processing started', {
      transactionId: event.data.transactionId,
      accountId: event.data.accountId
    })
  })

  eventBus.subscribe('TransactionCompleted', (event) => {
    logger.info('Transaction completed', {
      transactionId: event.data.transactionId,
      accountId: event.data.accountId
    })
  })

  eventBus.subscribe('TransactionFailed', (event) => {
    logger.error('Transaction failed', {
      transactionId: event.data.transactionId,
      error: event.data.error
    })
  })

  // Balance domain event handlers
  eventBus.subscribe('BalanceUpdated', (event) => {
    logger.debug('Balance updated', {
      accountId: event.accountId,
      newBalance: event.newBalance
    })
  })

  logger.info('Event handlers configured for domain events')
}

// Global flag to prevent double initialization
let infrastructureInitialized = false
let cachedInfrastructure = null

/**
 * Initialize complete application infrastructure
 */
export async function initializeInfrastructure(options = {}) {
  try {
    // Return cached infrastructure if already initialized
    if (infrastructureInitialized && cachedInfrastructure) {
      logger.debug('Infrastructure already initialized, returning cached instance')
      return cachedInfrastructure
    }
    
    // Create infrastructure services
    const infrastructure = createInfrastructure(options.infrastructure)
    
    // Create domain registry
    const domainRegistry = createDomainRegistry({
      repositories: options.repositories,
      services: options.services,
      infrastructure
    })
    
    // Setup event handlers
    setupEventHandlers(infrastructure.eventBus, domainRegistry)
    
    // Initialize fee provider service if needed
    if (infrastructure.feeProviderService.initialize) {
      await infrastructure.feeProviderService.initialize()
    }

    logger.info('Application infrastructure initialized successfully')
    
    const result = {
      infrastructure,
      domainRegistry
    }
    
    // Cache the result
    cachedInfrastructure = result
    infrastructureInitialized = true
    
    return result
    
  } catch (error) {
    logger.error('Failed to initialize infrastructure', error)
    
    // Return minimal fallback infrastructure if enabled
    if (import.meta.env.VITE_USE_FALLBACK_INFRASTRUCTURE === 'true') {
      logger.warn('Using fallback infrastructure')
      return {
        eventBus: globalEventBus,
        storage: localStorage,
        feeProviderService: mockupFeeProviderService
      }
    }
    
    throw new Error(`Infrastructure initialization failed: ${error.message}`)
  }
}

/**
 * Reset infrastructure state (for testing and development)
 */
export function resetInfrastructure() {
  infrastructureInitialized = false
  cachedInfrastructure = null
  logger.debug('Infrastructure state reset')
}

export default {
  createInfrastructure,
  createDomainRegistry,
  setupEventHandlers,
  initializeInfrastructure,
  resetInfrastructure,
  EventBus,
  globalEventBus
}