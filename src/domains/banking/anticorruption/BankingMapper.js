/**
 * Banking Domain Mapper - Anti-corruption Layer
 * ARCHITECTURE: Maps between domain objects and DTOs for cross-domain communication
 * SECURITY: Ensures proper data transformation with validation
 */

import { Money } from '../../shared/value-objects/Money.js'
import { BankingTransaction } from '../entities/BankingTransaction.js'
import { 
  BankingTransactionDTO, 
  BankingBalanceDTO, 
  BankingAccountDTO,
  BankingEventDTO,
  BankingCommandResultDTO,
  BankingQueryResultDTO
} from './BankingDTOs.js'
import secureLogger from '../../../utils/secureLogger.js'

/**
 * Banking Domain Mapper
 * SECURITY: Secure transformation between internal domain objects and external DTOs
 */
export class BankingMapper {
  /**
   * Map domain transaction to DTO for external consumption
   * SECURITY: Removes sensitive internal data
   */
  static transactionToDTO(transaction) {
    try {
      if (!transaction) {
        throw new Error('Transaction cannot be null')
      }

      // Create DTO with sanitized data
      return new BankingTransactionDTO({
        id: transaction.id,
        type: transaction.type,
        status: transaction.status,
        amount: {
          amount: transaction.amount.amount,
          currency: transaction.amount.currency,
          formatted: transaction.amount.formatted
        },
        userId: transaction.userId,
        createdAt: transaction.createdAt,
        updatedAt: transaction.updatedAt,
        completedAt: transaction.completedAt,
        metadata: transaction.getMetadata ? transaction.getMetadata() : transaction.metadata
      })
    } catch (error) {
      secureLogger.error('BANKING_MAPPER_TRANSACTION_TO_DTO_ERROR', {
        error: error.message,
        transactionId: transaction?.id
      })
      throw error
    }
  }

  /**
   * Map DTO to domain transaction (for internal processing)
   * SECURITY: Validates incoming data before creating domain object
   */
  static dtoToTransaction(dto) {
    try {
      if (!dto || !(dto instanceof BankingTransactionDTO)) {
        throw new Error('Invalid transaction DTO provided')
      }

      // Create Money value object
      const money = new Money(dto.amount.amount, dto.amount.currency)

      // Create domain transaction
      return new BankingTransaction({
        id: dto.id,
        type: dto.type,
        status: dto.status,
        amount: money,
        userId: dto.userId,
        createdAt: dto.createdAt,
        updatedAt: dto.updatedAt,
        completedAt: dto.completedAt,
        metadata: dto.metadata
      })
    } catch (error) {
      secureLogger.error('BANKING_MAPPER_DTO_TO_TRANSACTION_ERROR', {
        error: error.message,
        dtoId: dto?.id
      })
      throw error
    }
  }

  /**
   * Map multiple transactions to DTOs
   * PERFORMANCE: Batch processing with error isolation
   */
  static transactionArrayToDTO(transactions) {
    if (!Array.isArray(transactions)) {
      return []
    }

    const results = []
    const errors = []

    for (const transaction of transactions) {
      try {
        const dto = this.transactionToDTO(transaction)
        results.push(dto)
      } catch (error) {
        errors.push({
          transactionId: transaction?.id,
          error: error.message
        })
      }
    }

    // Log mapping errors for monitoring
    if (errors.length > 0) {
      secureLogger.warning('BANKING_MAPPER_BATCH_ERRORS', {
        totalTransactions: transactions.length,
        successfulMappings: results.length,
        failedMappings: errors.length,
        errors: errors.slice(0, 5) // Log first 5 errors only
      })
    }

    return results
  }

  /**
   * Map balance domain object to DTO
   * SECURITY: Safe balance representation
   */
  static balanceToDTO(balance) {
    try {
      if (!balance) {
        throw new Error('Balance cannot be null')
      }

      return new BankingBalanceDTO({
        userId: balance.userId,
        totalBalance: {
          amount: balance.totalBalance.amount,
          currency: balance.totalBalance.currency,
          formatted: balance.totalBalance.formatted
        },
        availableBalance: {
          amount: balance.availableBalance.amount,
          currency: balance.availableBalance.currency,
          formatted: balance.availableBalance.formatted
        },
        pendingBalance: {
          amount: balance.pendingBalance.amount,
          currency: balance.pendingBalance.currency,
          formatted: balance.pendingBalance.formatted
        },
        lastUpdated: balance.lastUpdated
      })
    } catch (error) {
      secureLogger.error('BANKING_MAPPER_BALANCE_TO_DTO_ERROR', {
        error: error.message,
        userId: balance?.userId
      })
      throw error
    }
  }

  /**
   * Map account domain object to DTO
   * SECURITY: Safe account representation without sensitive data
   */
  static accountToDTO(account) {
    try {
      if (!account) {
        throw new Error('Account cannot be null')
      }

      return new BankingAccountDTO({
        userId: account.userId,
        status: account.status,
        accountType: account.accountType,
        isVerified: account.isVerified,
        createdAt: account.createdAt,
        lastActivity: account.lastActivity,
        limits: account.limits ? {
          dailyTransaction: account.limits.dailyTransaction,
          monthlyTransaction: account.limits.monthlyTransaction,
          singleTransaction: account.limits.singleTransaction
        } : null
      })
    } catch (error) {
      secureLogger.error('BANKING_MAPPER_ACCOUNT_TO_DTO_ERROR', {
        error: error.message,
        userId: account?.userId
      })
      throw error
    }
  }

  /**
   * Map domain event to DTO for cross-domain communication
   * SECURITY: Sanitized event data only
   */
  static eventToDTO(event) {
    try {
      if (!event) {
        throw new Error('Event cannot be null')
      }

      return new BankingEventDTO({
        eventId: event.eventId,
        eventType: event.eventType,
        aggregateId: event.aggregateId,
        aggregateType: event.aggregateType,
        timestamp: event.timestamp,
        version: event.version,
        eventData: event.eventData
      })
    } catch (error) {
      secureLogger.error('BANKING_MAPPER_EVENT_TO_DTO_ERROR', {
        error: error.message,
        eventId: event?.eventId
      })
      throw error
    }
  }

  /**
   * Map command result to DTO
   * SECURITY: Safe command result representation
   */
  static commandResultToDTO(result) {
    try {
      if (!result) {
        throw new Error('Command result cannot be null')
      }

      return new BankingCommandResultDTO({
        success: result.success,
        commandId: result.commandId,
        transactionId: result.transactionId,
        status: result.status,
        processingTime: result.processingTime,
        correlationId: result.correlationId,
        error: result.error
      })
    } catch (error) {
      secureLogger.error('BANKING_MAPPER_COMMAND_RESULT_TO_DTO_ERROR', {
        error: error.message,
        commandId: result?.commandId
      })
      throw error
    }
  }

  /**
   * Map query result to DTO
   * SECURITY: Safe query result representation
   */
  static queryResultToDTO(result) {
    try {
      if (!result) {
        throw new Error('Query result cannot be null')
      }

      // Map data array to DTOs if it contains transactions
      let mappedData = result.data
      if (Array.isArray(result.data) && result.data.length > 0) {
        // Check if first item looks like a transaction
        const firstItem = result.data[0]
        if (firstItem && firstItem.type && firstItem.amount && firstItem.status) {
          mappedData = this.transactionArrayToDTO(result.data)
        }
      }

      return new BankingQueryResultDTO({
        queryId: result.queryId,
        data: mappedData,
        totalCount: result.totalCount,
        hasMore: result.hasMore,
        processingTime: result.processingTime,
        fromCache: result.fromCache,
        correlationId: result.correlationId,
        pagination: result.pagination
      })
    } catch (error) {
      secureLogger.error('BANKING_MAPPER_QUERY_RESULT_TO_DTO_ERROR', {
        error: error.message,
        queryId: result?.queryId
      })
      throw error
    }
  }

  /**
   * Validate DTO structure
   * SECURITY: Ensure DTOs meet expected structure
   */
  static validateDTO(dto, expectedType) {
    if (!dto) {
      throw new Error('DTO cannot be null')
    }

    const validTypes = [
      'BankingTransactionDTO',
      'BankingBalanceDTO', 
      'BankingAccountDTO',
      'BankingEventDTO',
      'BankingCommandResultDTO',
      'BankingQueryResultDTO'
    ]

    if (!validTypes.includes(expectedType)) {
      throw new Error(`Invalid expected DTO type: ${expectedType}`)
    }

    if (dto.constructor.name !== expectedType) {
      throw new Error(`DTO type mismatch. Expected ${expectedType}, got ${dto.constructor.name}`)
    }

    // Type-specific validation
    switch (expectedType) {
      case 'BankingTransactionDTO':
        if (!dto.id || !dto.type || !dto.status || !dto.amount) {
          throw new Error('Invalid BankingTransactionDTO structure')
        }
        break

      case 'BankingBalanceDTO':
        if (!dto.userId || !dto.totalBalance || !dto.availableBalance) {
          throw new Error('Invalid BankingBalanceDTO structure')
        }
        break

      case 'BankingAccountDTO':
        if (!dto.userId || !dto.status) {
          throw new Error('Invalid BankingAccountDTO structure')
        }
        break

      case 'BankingEventDTO':
        if (!dto.eventId || !dto.eventType) {
          throw new Error('Invalid BankingEventDTO structure')
        }
        break

      case 'BankingCommandResultDTO':
        if (typeof dto.success !== 'boolean') {
          throw new Error('Invalid BankingCommandResultDTO structure')
        }
        break

      case 'BankingQueryResultDTO':
        if (!dto.queryId || !Array.isArray(dto.data)) {
          throw new Error('Invalid BankingQueryResultDTO structure')
        }
        break
    }

    return true
  }

  /**
   * Get mapping statistics for monitoring
   * PERFORMANCE: Track mapping performance and errors
   */
  static getMappingStats() {
    // In a real implementation, this would return actual stats
    // For now, return a placeholder structure
    return {
      transactionMappings: {
        total: 0,
        successful: 0,
        failed: 0,
        averageTime: 0
      },
      balanceMappings: {
        total: 0,
        successful: 0,
        failed: 0,
        averageTime: 0
      },
      lastReset: new Date().toISOString()
    }
  }

  /**
   * Clear mapping statistics
   * MONITORING: Reset stats for clean monitoring periods
   */
  static clearMappingStats() {
    // Implementation would clear actual stats
    secureLogger.info('BANKING_MAPPER_STATS_CLEARED', {
      timestamp: new Date().toISOString()
    })
  }
}

export default BankingMapper