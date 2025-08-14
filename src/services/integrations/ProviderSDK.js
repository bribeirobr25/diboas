/**
 * Provider SDK - Central Integration Manager
 * Initializes and manages all provider registries
 */

import { analyticsProviderRegistry } from './analytics/AnalyticsProviderRegistry.js'
import { apiGatewayProviderRegistry } from './api/APIGatewayProviderRegistry.js'
import { securityProviderRegistry } from './security/SecurityProviderRegistry.js'
import { marketDataProviderRegistry } from './marketData/MarketDataProviderRegistry.js'
import { transactionStatusRegistry } from './transactions/TransactionStatusRegistry.js'

// Provider implementations
import DefaultAPIProvider from './api/providers/DefaultAPIProvider.js'
import DefaultSecurityProvider from './security/providers/DefaultSecurityProvider.js'
import CoinGeckoProvider from './marketData/providers/CoinGeckoProvider.js'
import MockAnalyticsProvider from './analytics/providers/MockAnalyticsProvider.js'

import logger from '../../utils/logger.js'
import { getCurrentEnvironment } from '../../config/environments.js'

/**
 * Provider SDK Class
 * Manages all integration providers and registries
 */
export class ProviderSDK {
  constructor() {
    this.registries = new Map()
    this.initialized = false
    this.environment = getCurrentEnvironment()
  }

  /**
   * Initialize all provider registries
   */
  async initialize() {
    if (this.initialized) {
      return
    }

    try {
      logger.info('Initializing Provider SDK...')

      // Register all registries
      this.registries.set('analytics', analyticsProviderRegistry)
      this.registries.set('api-gateway', apiGatewayProviderRegistry)
      this.registries.set('security', securityProviderRegistry)
      this.registries.set('market-data', marketDataProviderRegistry)
      this.registries.set('transaction-status', transactionStatusRegistry)

      // Initialize providers based on environment
      await this.initializeProviders()

      this.initialized = true
      logger.info('Provider SDK initialized successfully', {
        registries: this.registries.size,
        environment: this.environment
      })

    } catch (error) {
      logger.error('Failed to initialize Provider SDK:', error)
      throw error
    }
  }

  /**
   * Initialize all providers for each registry
   */
  async initializeProviders() {
    // Initialize API Gateway providers
    await this.initializeAPIGatewayProviders()
    
    // Initialize Security providers
    await this.initializeSecurityProviders()
    
    // Initialize Analytics providers
    await this.initializeAnalyticsProviders()
    
    // Initialize Market Data providers
    await this.initializeMarketDataProviders()
    
    // Initialize Transaction Status providers
    await this.initializeTransactionProviders()
  }

  /**
   * Initialize API Gateway providers
   */
  async initializeAPIGatewayProviders() {
    const apiRegistry = this.registries.get('api-gateway')
    
    // Default API Provider (always available)
    const defaultAPIProvider = new DefaultAPIProvider({
      timeout: 30000,
      retries: 2
    })
    
    await apiRegistry.registerProvider('default', defaultAPIProvider, {
      priority: 1,
      weight: 1,
      enabled: true,
      features: ['http', 'auth', 'upload', 'download', 'websocket'],
      environments: ['development', 'staging', 'production']
    })

    logger.info('API Gateway providers initialized', {
      providers: 1
    })
  }

  /**
   * Initialize Security providers
   */
  async initializeSecurityProviders() {
    const securityRegistry = this.registries.get('security')
    
    // Default Security Provider
    const defaultSecurityProvider = new DefaultSecurityProvider({
      csrfTokenExpiry: 3600000, // 1 hour
      rateLimitWindow: 60000, // 1 minute
      maxRequestsPerWindow: this.environment === 'production' ? 100 : 1000
    })
    
    await securityRegistry.registerProvider('default', defaultSecurityProvider, {
      priority: 1,
      weight: 1,
      enabled: true,
      features: [
        'csrf-protection',
        'input-validation',
        'output-sanitization',
        'rate-limiting',
        'encryption',
        'password-hashing'
      ],
      environments: ['development', 'staging', 'production']
    })

    logger.info('Security providers initialized', {
      providers: 1
    })
  }

  /**
   * Initialize Analytics providers
   */
  async initializeAnalyticsProviders() {
    const analyticsRegistry = this.registries.get('analytics')
    
    // Mock Analytics Provider (for development)
    const mockAnalyticsProvider = new MockAnalyticsProvider()
    
    await analyticsRegistry.registerProvider('mock', mockAnalyticsProvider, {
      priority: this.environment === 'development' ? 10 : 1,
      weight: 1,
      enabled: true,
      features: ['event-tracking', 'page-views', 'user-identification'],
      environments: ['development', 'staging', 'production']
    })

    // In production, additional providers would be registered here
    // await analyticsRegistry.registerProvider('segment', segmentProvider, { ... })
    // await analyticsRegistry.registerProvider('mixpanel', mixpanelProvider, { ... })

    logger.info('Analytics providers initialized', {
      providers: 1
    })
  }

  /**
   * Initialize Market Data providers
   */
  async initializeMarketDataProviders() {
    const marketDataRegistry = this.registries.get('market-data')
    
    // CoinGecko Provider
    const coinGeckoProvider = new CoinGeckoProvider()
    
    await marketDataRegistry.registerProvider('coingecko', coinGeckoProvider, {
      priority: 10,
      weight: 10,
      enabled: true,
      features: ['crypto-prices', 'market-data'],
      environments: ['development', 'staging', 'production']
    })

    logger.info('Market Data providers initialized', {
      providers: 1
    })
  }

  /**
   * Initialize Transaction providers
   */
  async initializeTransactionProviders() {
    const transactionRegistry = this.registries.get('transaction-status')
    
    // Mock Transaction Provider would be registered here
    // const mockTransactionProvider = new MockTransactionProvider()
    // await transactionRegistry.registerProvider('mock', mockTransactionProvider, { ... })

    logger.info('Transaction Status providers initialized', {
      providers: 0 // Currently no providers registered
    })
  }

  /**
   * Get specific registry
   */
  getRegistry(registryType) {
    if (!this.initialized) {
      throw new Error('Provider SDK not initialized. Call initialize() first.')
    }

    const registry = this.registries.get(registryType)
    if (!registry) {
      throw new Error(`Registry '${registryType}' not found`)
    }

    return registry
  }

  /**
   * Get analytics registry
   */
  getAnalyticsRegistry() {
    return this.getRegistry('analytics')
  }

  /**
   * Get API gateway registry
   */
  getAPIGatewayRegistry() {
    return this.getRegistry('api-gateway')
  }

  /**
   * Get security registry
   */
  getSecurityRegistry() {
    return this.getRegistry('security')
  }

  /**
   * Get market data registry
   */
  getMarketDataRegistry() {
    return this.getRegistry('market-data')
  }

  /**
   * Get transaction status registry
   */
  getTransactionStatusRegistry() {
    return this.getRegistry('transaction-status')
  }

  /**
   * Get health status of all registries
   */
  async getOverallHealth() {
    if (!this.initialized) {
      return { status: 'not_initialized' }
    }

    const registryHealths = {}
    let totalHealthy = 0
    let totalRegistries = 0

    for (const [name, registry] of this.registries) {
      try {
        const health = registry.getHealthStatus()
        registryHealths[name] = health
        
        if (health.overallHealth > 80) {
          totalHealthy++
        }
        totalRegistries++
      } catch (error) {
        registryHealths[name] = {
          status: 'error',
          error: error.message
        }
        totalRegistries++
      }
    }

    const overallHealthPercentage = totalRegistries > 0 
      ? (totalHealthy / totalRegistries) * 100 
      : 0

    return {
      status: overallHealthPercentage > 80 ? 'healthy' : 
              overallHealthPercentage > 50 ? 'degraded' : 'unhealthy',
      overallHealth: overallHealthPercentage,
      totalRegistries,
      healthyRegistries: totalHealthy,
      registries: registryHealths,
      lastUpdate: new Date().toISOString()
    }
  }

  /**
   * Get all registry metrics
   */
  getAllMetrics() {
    if (!this.initialized) {
      return { error: 'SDK not initialized' }
    }

    const metrics = {}

    for (const [name, registry] of this.registries) {
      try {
        metrics[name] = registry.getMetrics()
      } catch (error) {
        metrics[name] = { error: error.message }
      }
    }

    return {
      sdk: {
        initialized: this.initialized,
        environment: this.environment,
        registriesCount: this.registries.size
      },
      registries: metrics,
      timestamp: new Date().toISOString()
    }
  }

  /**
   * Refresh all provider configurations
   */
  async refreshProviders() {
    logger.info('Refreshing all provider configurations...')
    
    for (const [name, registry] of this.registries) {
      try {
        // Trigger health checks for all providers in registry
        const providers = registry.providers.keys()
        for (const providerId of providers) {
          await registry.checkProviderHealth(providerId)
        }
      } catch (error) {
        logger.error(`Failed to refresh providers for registry ${name}:`, error)
      }
    }

    logger.info('Provider refresh completed')
  }

  /**
   * Shutdown all registries and clean up resources
   */
  async shutdown() {
    if (!this.initialized) {
      return
    }

    logger.info('Shutting down Provider SDK...')

    for (const [name, registry] of this.registries) {
      try {
        if (typeof registry.destroy === 'function') {
          registry.destroy()
        }
      } catch (error) {
        logger.error(`Error shutting down registry ${name}:`, error)
      }
    }

    this.registries.clear()
    this.initialized = false

    logger.info('Provider SDK shutdown completed')
  }

  /**
   * Enable/disable provider across all registries
   */
  setProviderEnabled(providerId, enabled) {
    for (const [name, registry] of this.registries) {
      if (registry.providers.has(providerId)) {
        registry.setProviderEnabled(providerId, enabled)
      }
    }
  }

  /**
   * Get provider status across all registries
   */
  getProviderStatus(providerId) {
    const status = {}
    
    for (const [name, registry] of this.registries) {
      if (registry.providers.has(providerId)) {
        status[name] = registry.getProviderStats(providerId)
      }
    }

    return status
  }
}

// Create and export singleton instance
export const providerSDK = new ProviderSDK()

// Auto-initialize in browser environment
if (typeof window !== 'undefined') {
  // Initialize after DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      providerSDK.initialize().catch(error => {
        logger.error('Failed to auto-initialize Provider SDK:', error)
      })
    })
  } else {
    providerSDK.initialize().catch(error => {
      logger.error('Failed to auto-initialize Provider SDK:', error)
    })
  }
}

export default providerSDK