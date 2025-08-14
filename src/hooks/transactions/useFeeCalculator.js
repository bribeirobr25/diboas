/**
 * Fee Calculator Hook - Domain-Driven Design Implementation
 * Modern implementation using Fee domain service
 */

import { useState, useCallback, useRef, useEffect } from 'react'
import { useDomainService } from '../useDomainService.jsx'
import logger from '../../utils/logger.js'

export const useFeeCalculator = () => {
  const [fees, setFees] = useState({
    platform: '0.00',
    network: '0.00',
    provider: '0.00',
    dex: '0.00',
    defi: '0.00',
    total: '0.00'
  })
  const [isCalculating, setIsCalculating] = useState(false)
  const [error, setError] = useState(null)
  const [isTimeout, setIsTimeout] = useState(false)
  
  const feeCalculationService = useDomainService('fee', { throwOnError: true })
  const calculationTimeoutRef = useRef(null)

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (calculationTimeoutRef.current) {
        clearTimeout(calculationTimeoutRef.current)
      }
    }
  }, [])

  // Calculate fees for transaction
  const calculateFees = useCallback(async (transactionData) => {
    const transactionRequest = {
      type: transactionData.type,
      amount: parseFloat(transactionData.amount) || 0,
      asset: transactionData.asset || 'USD',
      paymentMethod: transactionData.paymentMethod || 'diboas_wallet',
      chains: transactionData.chains || [transactionData.asset || 'SOL']
    }

    setIsCalculating(true)
    setError(null)
    setIsTimeout(false)

    // Set up timeout
    calculationTimeoutRef.current = setTimeout(() => {
      setIsTimeout(true)
      setIsCalculating(false)
      logger.warn('Fee calculation timeout', { transactionRequest })
    }, 5000)

    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => {
        reject(new Error('Fee calculation timeout - please try again'))
      }, 5000)
    })

    try {
      const feeStructure = await Promise.race([
        feeCalculationService.calculateTransactionFees(transactionRequest),
        timeoutPromise
      ])

      if (calculationTimeoutRef.current) {
        clearTimeout(calculationTimeoutRef.current)
      }

      const formattedFees = {
        platform: feeStructure.getPlatformFee().amount.amount.toFixed(2),
        network: feeStructure.getNetworkFee().amount.amount.toFixed(2),
        provider: feeStructure.getProviderFee().amount.amount.toFixed(2),
        dex: feeStructure.getDexFee().amount.amount.toFixed(2),
        defi: feeStructure.getDefiFee().amount.amount.toFixed(2),
        total: feeStructure.getTotal().amount.toFixed(2)
      }

      setFees(formattedFees)
      
      const result = {
        diBoaS: feeStructure.getPlatformFee().amount.amount,
        network: feeStructure.getNetworkFee().amount.amount,
        provider: feeStructure.getProviderFee().amount.amount,
        dex: feeStructure.getDexFee().amount.amount,
        defi: feeStructure.getDefiFee().amount.amount,
        total: feeStructure.getTotal().amount,
        feeStructure,
        breakdown: feeStructure.getSummary().breakdown
      }
      
      logger.debug('Fee calculation completed', {
        transactionType: transactionRequest.type,
        totalFees: result.total,
        currency: transactionRequest.asset
      })
      
      return result
      
    } catch (err) {
      if (calculationTimeoutRef.current) {
        clearTimeout(calculationTimeoutRef.current)
      }
      
      logger.error('Fee calculation failed', {
        transactionRequest,
        error: err.message
      })
      
      setError(err)
      throw err
      
    } finally {
      setIsCalculating(false)
    }
  }, [feeCalculationService])

  // Compare fee options across different payment methods
  const compareFeeOptions = useCallback(async (transactionData, paymentMethods) => {
    setIsCalculating(true)
    setError(null)

    try {
      const transactionRequest = {
        type: transactionData.type,
        amount: parseFloat(transactionData.amount) || 0,
        asset: transactionData.asset || 'USD',
        chains: transactionData.chains || [transactionData.asset || 'SOL']
      }

      const comparisons = await feeCalculationService.calculateFeeComparison(
        transactionRequest, 
        paymentMethods
      )

      logger.debug('Fee comparison completed', {
        transactionType: transactionRequest.type,
        paymentMethods: paymentMethods.length,
        cheapestMethod: comparisons[0]?.paymentMethod
      })

      return comparisons.map(comparison => ({
        paymentMethod: comparison.paymentMethod,
        totalFees: comparison.totalFees.amount,
        breakdown: comparison.breakdown,
        recommended: comparison.recommended,
        total: comparison.totalFees.amount,
        diBoaS: comparison.breakdown.breakdown?.platform?.amount || 0,
        network: comparison.breakdown.breakdown?.network?.amount || 0,
        provider: comparison.breakdown.breakdown?.provider?.amount || 0,
        dex: comparison.breakdown.breakdown?.dex?.amount || 0,
        defi: comparison.breakdown.breakdown?.defi?.amount || 0
      }))

    } catch (err) {
      logger.error('Fee comparison failed', {
        transactionData,
        error: err.message
      })
      
      setError(err)
      throw err
      
    } finally {
      setIsCalculating(false)
    }
  }, [feeCalculationService])

  // Calculate fee impact on transaction amount
  const calculateFeeImpact = useCallback(async (transactionData) => {
    setIsCalculating(true)
    setError(null)

    try {
      const transactionRequest = {
        type: transactionData.type,
        amount: parseFloat(transactionData.amount) || 0,
        asset: transactionData.asset || 'USD',
        paymentMethod: transactionData.paymentMethod || 'diboas_wallet',
        chains: transactionData.chains || [transactionData.asset || 'SOL']
      }

      const impact = await feeCalculationService.calculateFeeImpact(transactionRequest)

      return {
        originalAmount: impact.originalAmount.amount,
        totalFees: impact.totalFees.amount,
        netAmount: impact.netAmount.amount,
        impactPercentage: impact.impactPercentage,
        currency: impact.originalAmount.currency
      }

    } catch (err) {
      logger.error('Fee impact calculation failed', {
        transactionData,
        error: err.message
      })
      
      setError(err)
      throw err
      
    } finally {
      setIsCalculating(false)
    }
  }, [feeCalculationService])

  // Get quick fee estimate
  const getQuickEstimate = useCallback(async (type, amount, asset = 'USD') => {
    const transactionRequest = {
      type,
      amount: parseFloat(amount) || 0,
      asset,
      paymentMethod: 'diboas_wallet',
      chains: [asset === 'BTC' ? 'BTC' : asset === 'ETH' ? 'ETH' : 'SOL']
    }

    try {
      const feeStructure = await feeCalculationService.calculateTransactionFees(transactionRequest)
      return {
        total: feeStructure.getTotal().amount,
        platform: feeStructure.getPlatformFee().amount.amount,
        network: feeStructure.getNetworkFee().amount.amount
      }
    } catch (err) {
      logger.error('Quick fee estimate failed', { type, amount, asset, error: err.message })
      throw err
    }
  }, [feeCalculationService])

  return {
    fees,
    isCalculating,
    error,
    isTimeout,
    calculateFees,
    getQuickEstimate,
    compareFeeOptions,
    calculateFeeImpact
  }
}