/**
 * @deprecated This file is deprecated. Use FeeCalculationService from domains/fee instead.
 * Keeping minimal implementation for backward compatibility during migration.
 */

import logger from './logger'
import { mockupFeeProviderService } from '../services/fees/MockupFeeProviderService.js'

/**
 * @deprecated Use FeeCalculationService from domains/fee instead
 */
export class CentralizedFeeCalculator {
  constructor(feeProviderService = null) {
    this.feeProvider = feeProviderService || mockupFeeProviderService
    logger.warn('CentralizedFeeCalculator is deprecated. Use FeeCalculationService from domains/fee instead.')
  }

  /**
   * @deprecated Use FeeCalculationService.calculateTransactionFees instead
   */
  async calculateFees(transactionConfig) {
    throw new Error('CentralizedFeeCalculator.calculateFees is deprecated. Use FeeCalculationService from domains/fee instead.')
  }

  // All methods deprecated - use FeeCalculationService instead
}

// @deprecated - Use FeeCalculationService from domains/fee instead
export const centralizedFeeCalculator = new CentralizedFeeCalculator()

// @deprecated - Use FeeCalculationService from domains/fee instead  
export const defaultFeeCalculator = centralizedFeeCalculator

// @deprecated - Use FeeCalculationService from domains/fee instead
export const FeeCalculator = CentralizedFeeCalculator