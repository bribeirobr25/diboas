/**
 * Banking Operations Component - DDD Compliant Implementation
 * SECURITY: Uses domain services for all business logic
 * PERFORMANCE: Optimized with proper separation of concerns
 * SEO: Clean component structure with semantic markup
 */

import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'

// Domain Layer - Pure business logic
import { AddMoneyCommand } from '../../domains/banking/commands/AddMoneyCommand.js'
import { TransactionHistoryQuery } from '../../domains/banking/queries/TransactionHistoryQuery.js'
import { useBankingDomain } from '../../hooks/domains/useBankingDomain.js'

// UI Components - Pure presentation
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.jsx'
import { Button } from '@/components/ui/button.jsx'
import { Badge } from '@/components/ui/badge.jsx'
import { Alert, AlertDescription } from '@/components/ui/alert.jsx'
import { Skeleton } from '@/components/ui/skeleton.jsx'

// Icons
import { 
  ArrowDownLeft, ArrowUpRight, Send, Wallet, 
  CreditCard, Smartphone, AlertTriangle, CheckCircle 
} from 'lucide-react'

// Hooks for cross-cutting concerns
import { useErrorHandler } from '../../hooks/useErrorHandler.jsx'
import { usePerformanceMonitoring } from '../../hooks/usePerformanceMonitoring.jsx'
import { useSecurityMonitoring } from '../../hooks/useSecurityMonitoring.jsx'

/**
 * Banking Operations Component
 * ARCHITECTURE: Pure UI component using domain services
 */
export const BankingOperations = ({ userId }) => {
  // Domain hook - handles all business logic
  const {
    executeCommand,
    executeQuery,
    isLoading,
    error: domainError
  } = useBankingDomain()

  // Cross-cutting concerns
  const { handleError, clearError } = useErrorHandler()
  const { trackOperation } = usePerformanceMonitoring('banking_operations')
  const { logSecurityEvent } = useSecurityMonitoring()

  // Component state - only UI state
  const [selectedOperation, setSelectedOperation] = useState(null)
  const [transactionHistory, setTransactionHistory] = useState([])
  const [recentTransactions, setRecentTransactions] = useState([])
  const [balanceSummary, setBalanceSummary] = useState(null)

  const navigate = useNavigate()

  /**
   * Load transaction history using domain query
   * PERFORMANCE: Optimized with caching and pagination
   */
  const loadTransactionHistory = useCallback(async (filters = {}) => {
    const operationStart = trackOperation('load_transaction_history')
    
    try {
      // Create domain query - business logic in domain layer
      const query = new TransactionHistoryQuery({
        userId,
        limit: 10,
        offset: 0,
        sortBy: 'createdAt',
        sortOrder: 'desc',
        ...filters
      })

      // Execute query through domain service
      const result = await executeQuery(query)

      if (result.success) {
        setTransactionHistory(result.data.data)
        setRecentTransactions(result.data.data.slice(0, 3)) // Most recent 3
        
        // Log successful data access
        logSecurityEvent('TRANSACTION_HISTORY_ACCESSED', {
          userId,
          resultCount: result.data.data.length,
          fromCache: result.fromCache
        })
      }

      operationStart.complete()
    } catch (error) {
      operationStart.fail(error)
      handleError(error, 'Failed to load transaction history')
    }
  }, [userId, executeQuery, trackOperation, handleError, logSecurityEvent])

  /**
   * Execute add money command
   * SECURITY: All validation and business rules in domain layer
   */
  const handleAddMoney = async (addMoneyData) => {
    const operationStart = trackOperation('add_money_command')
    
    try {
      // Create domain command - business logic validation in domain
      const command = new AddMoneyCommand({
        userId,
        amount: addMoneyData.amount,
        currency: addMoneyData.currency,
        paymentMethod: addMoneyData.paymentMethod,
        providerPreference: addMoneyData.providerPreference,
        metadata: {
          source: 'web_app',
          userAgent: navigator.userAgent,
          timestamp: new Date().toISOString()
        }
      })

      // Execute command through domain service
      const result = await executeCommand(command)

      if (result.success) {
        // Navigate to transaction status page
        navigate(`/banking/transaction/${result.transactionId}`, {
          state: { 
            type: 'ADD',
            amount: addMoneyData.amount,
            currency: addMoneyData.currency 
          }
        })

        // Reload transaction history to show new transaction
        await loadTransactionHistory()
      }

      operationStart.complete()
    } catch (error) {
      operationStart.fail(error)
      handleError(error, 'Failed to process add money request')
    }
  }

  /**
   * Load initial data
   */
  useEffect(() => {
    if (userId) {
      loadTransactionHistory()
    }
  }, [userId, loadTransactionHistory])

  /**
   * Banking actions configuration
   * UI: Pure presentation configuration
   */
  const bankingActions = [
    {
      id: 'add',
      title: 'Add Money',
      description: 'Deposit funds to your wallet',
      icon: ArrowDownLeft,
      color: 'bg-green-100 text-green-800',
      action: () => setSelectedOperation('add'),
      methods: ['Bank Transfer', 'Debit Card', 'Crypto Wallet']
    },
    {
      id: 'send',
      title: 'Send Money',
      description: 'Transfer to other users',
      icon: Send,
      color: 'bg-blue-100 text-blue-800',
      action: () => navigate('/banking/send'),
      methods: ['Username', 'Email']
    },
    {
      id: 'withdraw',
      title: 'Withdraw',
      description: 'Transfer to external accounts',
      icon: ArrowUpRight,
      color: 'bg-orange-100 text-orange-800',
      action: () => navigate('/banking/withdraw'),
      methods: ['Bank Account', 'Crypto Wallet']
    }
  ]

  /**
   * Render transaction item
   * UI: Pure presentation component
   */
  const renderTransactionItem = (transaction) => (
    <div key={transaction.id} className="flex items-center justify-between p-3 border-b last:border-b-0">
      <div className="flex items-center space-x-3">
        <div className={`p-2 rounded-full ${getTransactionIconColor(transaction.type)}`}>
          {getTransactionIcon(transaction.type)}
        </div>
        <div>
          <p className="font-medium text-sm">{getTransactionTitle(transaction)}</p>
          <p className="text-xs text-gray-500">
            {new Date(transaction.createdAt).toLocaleDateString()}
          </p>
        </div>
      </div>
      <div className="text-right">
        <p className={`font-medium ${getAmountColor(transaction.direction)}`}>
          {transaction.direction === 'incoming' ? '+' : '-'}{transaction.amount.formatted}
        </p>
        <Badge variant={getStatusVariant(transaction.status)} className="text-xs">
          {transaction.status}
        </Badge>
      </div>
    </div>
  )

  // Helper functions for UI rendering
  const getTransactionIcon = (type) => {
    const icons = {
      ADD: <ArrowDownLeft className="h-4 w-4" />,
      SEND: <Send className="h-4 w-4" />,
      WITHDRAW: <ArrowUpRight className="h-4 w-4" />
    }
    return icons[type] || <Wallet className="h-4 w-4" />
  }

  const getTransactionIconColor = (type) => {
    const colors = {
      ADD: 'bg-green-100 text-green-600',
      SEND: 'bg-blue-100 text-blue-600',
      WITHDRAW: 'bg-orange-100 text-orange-600'
    }
    return colors[type] || 'bg-gray-100 text-gray-600'
  }

  const getTransactionTitle = (transaction) => {
    const titles = {
      ADD: 'Money Added',
      SEND: transaction.direction === 'sent' ? 'Money Sent' : 'Money Received',
      WITHDRAW: 'Money Withdrawn'
    }
    return titles[transaction.type] || 'Transaction'
  }

  const getAmountColor = (direction) => {
    return direction === 'incoming' ? 'text-green-600' : 'text-red-600'
  }

  const getStatusVariant = (status) => {
    const variants = {
      COMPLETED: 'success',
      PENDING: 'warning',
      FAILED: 'destructive',
      PROCESSING: 'default'
    }
    return variants[status] || 'default'
  }

  // Error display
  if (domainError) {
    return (
      <Alert variant="destructive" className="m-4">
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>
          {domainError.getUserMessage()}
          <Button 
            variant="outline" 
            size="sm" 
            className="ml-2"
            onClick={clearError}
          >
            Try Again
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <div className="p-6 space-y-6">
      {/* SEO: Semantic header */}
      <header>
        <h1 className="text-3xl font-bold text-gray-900">Banking Operations</h1>
        <p className="text-gray-600 mt-2">Manage your money with secure banking operations</p>
      </header>

      {/* Banking Actions Grid */}
      <section aria-labelledby="banking-actions-title">
        <h2 id="banking-actions-title" className="text-xl font-semibold mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {bankingActions.map((action) => (
            <Card key={action.id} className="cursor-pointer hover:shadow-md transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className={`p-2 rounded-lg ${action.color}`}>
                    <action.icon className="h-6 w-6" />
                  </div>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={action.action}
                    aria-label={`${action.title} - ${action.description}`}
                  >
                    Select
                  </Button>
                </div>
                <CardTitle className="text-lg">{action.title}</CardTitle>
                <CardDescription>{action.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-sm text-gray-500">
                  <strong>Methods:</strong> {action.methods.join(', ')}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Recent Transactions */}
      <section aria-labelledby="recent-transactions-title">
        <h2 id="recent-transactions-title" className="text-xl font-semibold mb-4">Recent Transactions</h2>
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Transaction History</CardTitle>
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => navigate('/banking/history')}
              >
                View All
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="space-y-3 p-4">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="flex items-center space-x-3">
                    <Skeleton className="h-10 w-10 rounded-full" />
                    <div className="space-y-2 flex-1">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-20" />
                      <Skeleton className="h-3 w-16" />
                    </div>
                  </div>
                ))}
              </div>
            ) : recentTransactions.length > 0 ? (
              <div>
                {recentTransactions.map(renderTransactionItem)}
              </div>
            ) : (
              <div className="p-8 text-center text-gray-500">
                <Wallet className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No transactions yet</p>
                <p className="text-sm">Start by adding money to your wallet</p>
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Add Money Modal/Form - if selected */}
      {selectedOperation === 'add' && (
        <AddMoneyForm 
          onSubmit={handleAddMoney}
          onCancel={() => setSelectedOperation(null)}
          isLoading={isLoading}
        />
      )}
    </div>
  )
}

/**
 * Add Money Form Component
 * UI: Pure form component with validation
 */
const AddMoneyForm = ({ onSubmit, onCancel, isLoading }) => {
  const [formData, setFormData] = useState({
    amount: '',
    currency: 'USD',
    paymentMethod: 'bank_account'
  })

  const [errors, setErrors] = useState({})

  const validateForm = () => {
    const newErrors = {}

    if (!formData.amount || parseFloat(formData.amount) <= 0) {
      newErrors.amount = 'Amount must be greater than 0'
    }

    if (parseFloat(formData.amount) < 1) {
      newErrors.amount = 'Minimum amount is $1.00'
    }

    if (parseFloat(formData.amount) > 50000) {
      newErrors.amount = 'Maximum amount is $50,000'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    
    if (validateForm()) {
      onSubmit({
        ...formData,
        amount: parseFloat(formData.amount)
      })
    }
  }

  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle>Add Money</CardTitle>
        <CardDescription>Add funds to your diBoaS wallet</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="amount" className="block text-sm font-medium mb-2">
              Amount
            </label>
            <input
              id="amount"
              type="number"
              step="0.01"
              min="1"
              max="50000"
              value={formData.amount}
              onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
              className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500"
              placeholder="Enter amount"
              required
              aria-describedby={errors.amount ? "amount-error" : undefined}
            />
            {errors.amount && (
              <p id="amount-error" className="text-red-500 text-sm mt-1">
                {errors.amount}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="paymentMethod" className="block text-sm font-medium mb-2">
              Payment Method
            </label>
            <select
              id="paymentMethod"
              value={formData.paymentMethod}
              onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
              className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500"
              required
            >
              <option value="bank_account">Bank Account</option>
              <option value="debit_card">Debit Card</option>
              <option value="credit_card">Credit Card</option>
              <option value="apple_pay">Apple Pay</option>
              <option value="google_pay">Google Pay</option>
              <option value="crypto_wallet">Crypto Wallet</option>
            </select>
          </div>

          <div className="flex space-x-3 pt-4">
            <Button 
              type="submit" 
              disabled={isLoading}
              className="flex-1"
            >
              {isLoading ? 'Processing...' : 'Add Money'}
            </Button>
            <Button 
              type="button" 
              variant="outline" 
              onClick={onCancel}
              disabled={isLoading}
            >
              Cancel
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

export default BankingOperations