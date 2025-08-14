/**
 * diBoaS Mobile SDK Components
 * Ready-to-use React Native components for common diBoaS functionality
 */

import React, { useState, useEffect, useCallback } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Alert,
  StyleSheet,
  Modal,
  TextInput,
  ScrollView
} from 'react-native'
import {
  useAuth,
  usePortfolio,
  useTransactions,
  useMarketPrices,
  usePortfolioUpdates,
  useAnalytics
} from '../hooks/useDiboasSDK.js'

/**
 * Authentication Components
 */
export function LoginForm({ 
  onSuccess, 
  onError, 
  style,
  showBiometrics = true,
  showSocial = true 
}) {
  const { login, loginWithBiometrics, loginWithSocial, isLoading, error } = useAuth()
  const { track } = useAnalytics()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const handleLogin = async () => {
    try {
      track('login_attempted', { method: 'email' })
      const result = await login({ email, password })
      track('login_success', { method: 'email' })
      onSuccess?.(result)
    } catch (err) {
      track('login_failed', { method: 'email', error: err.message })
      onError?.(err)
    }
  }

  const handleBiometricLogin = async () => {
    try {
      track('login_attempted', { method: 'biometric' })
      const result = await loginWithBiometrics()
      track('login_success', { method: 'biometric' })
      onSuccess?.(result)
    } catch (err) {
      track('login_failed', { method: 'biometric', error: err.message })
      onError?.(err)
    }
  }

  const handleSocialLogin = async (provider) => {
    try {
      track('login_attempted', { method: 'social', provider })
      const result = await loginWithSocial(provider)
      track('login_success', { method: 'social', provider })
      onSuccess?.(result)
    } catch (err) {
      track('login_failed', { method: 'social', provider, error: err.message })
      onError?.(err)
    }
  }

  return (
    <View style={[styles.loginContainer, style]}>
      <Text style={styles.title}>Login to diBoaS</Text>
      
      {error && (
        <Text style={styles.error}>{error.message}</Text>
      )}

      <TextInput
        style={styles.input}
        placeholder="Email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        editable={!isLoading}
      />

      <TextInput
        style={styles.input}
        placeholder="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        editable={!isLoading}
      />

      <TouchableOpacity
        style={[styles.button, styles.primaryButton]}
        onPress={handleLogin}
        disabled={isLoading || !email || !password}
      >
        {isLoading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>Login</Text>
        )}
      </TouchableOpacity>

      {showBiometrics && (
        <TouchableOpacity
          style={[styles.button, styles.biometricButton]}
          onPress={handleBiometricLogin}
          disabled={isLoading}
        >
          <Text style={styles.buttonText}>Login with Biometrics</Text>
        </TouchableOpacity>
      )}

      {showSocial && (
        <View style={styles.socialContainer}>
          <Text style={styles.socialLabel}>Or login with:</Text>
          <View style={styles.socialButtons}>
            <TouchableOpacity
              style={[styles.button, styles.socialButton]}
              onPress={() => handleSocialLogin('google')}
              disabled={isLoading}
            >
              <Text style={styles.buttonText}>Google</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.button, styles.socialButton]}
              onPress={() => handleSocialLogin('apple')}
              disabled={isLoading}
            >
              <Text style={styles.buttonText}>Apple</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  )
}

/**
 * Portfolio Components
 */
export function PortfolioOverview({ 
  style,
  showPerformance = true,
  refreshable = true 
}) {
  const { portfolio, loading, error, refresh } = usePortfolio()
  const { portfolio: livePortfolio } = usePortfolioUpdates()
  const { track } = useAnalytics()

  useEffect(() => {
    track('portfolio_viewed')
  }, [track])

  const currentPortfolio = livePortfolio || portfolio

  const handleRefresh = useCallback(() => {
    track('portfolio_refreshed')
    refresh()
  }, [refresh, track])

  if (loading && !currentPortfolio) {
    return (
      <View style={[styles.centered, style]}>
        <ActivityIndicator size="large" />
        <Text style={styles.loadingText}>Loading portfolio...</Text>
      </View>
    )
  }

  if (error) {
    return (
      <View style={[styles.centered, style]}>
        <Text style={styles.error}>Failed to load portfolio</Text>
        <TouchableOpacity style={styles.retryButton} onPress={handleRefresh}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    )
  }

  if (!currentPortfolio) {
    return (
      <View style={[styles.centered, style]}>
        <Text style={styles.emptyState}>No portfolio data available</Text>
      </View>
    )
  }

  return (
    <ScrollView
      style={[styles.portfolioContainer, style]}
      refreshControl={
        refreshable ? (
          <RefreshControl refreshing={loading} onRefresh={handleRefresh} />
        ) : undefined
      }
    >
      <View style={styles.portfolioHeader}>
        <Text style={styles.portfolioTitle}>Portfolio Value</Text>
        <Text style={styles.portfolioValue}>
          ${currentPortfolio.totalValue?.toLocaleString()}
        </Text>
        
        {showPerformance && currentPortfolio.performance && (
          <View style={styles.performanceContainer}>
            <Text style={[
              styles.performanceText,
              currentPortfolio.performance.change >= 0 ? styles.positive : styles.negative
            ]}>
              {currentPortfolio.performance.change >= 0 ? '+' : ''}
              ${Math.abs(currentPortfolio.performance.change).toLocaleString()} 
              ({currentPortfolio.performance.changePercent.toFixed(2)}%)
            </Text>
          </View>
        )}
      </View>

      {currentPortfolio.assets && (
        <View style={styles.assetsContainer}>
          <Text style={styles.sectionTitle}>Assets</Text>
          {currentPortfolio.assets.map((asset, index) => (
            <View key={asset.symbol || index} style={styles.assetItem}>
              <View style={styles.assetInfo}>
                <Text style={styles.assetSymbol}>{asset.symbol}</Text>
                <Text style={styles.assetName}>{asset.name}</Text>
              </View>
              <View style={styles.assetValues}>
                <Text style={styles.assetValue}>${asset.value?.toLocaleString()}</Text>
                <Text style={styles.assetQuantity}>{asset.quantity} shares</Text>
              </View>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  )
}

/**
 * Transaction Components
 */
export function TransactionsList({ 
  filters,
  style,
  onTransactionPress,
  refreshable = true 
}) {
  const { transactions, loading, error, refresh } = useTransactions(filters)
  const { track } = useAnalytics()

  useEffect(() => {
    track('transactions_viewed', { filters })
  }, [track, filters])

  const handleRefresh = useCallback(() => {
    track('transactions_refreshed')
    refresh()
  }, [refresh, track])

  const handleTransactionPress = useCallback((transaction) => {
    track('transaction_selected', { transactionId: transaction.id })
    onTransactionPress?.(transaction)
  }, [onTransactionPress, track])

  const renderTransaction = ({ item: transaction }) => (
    <TouchableOpacity
      style={styles.transactionItem}
      onPress={() => handleTransactionPress(transaction)}
    >
      <View style={styles.transactionInfo}>
        <Text style={styles.transactionType}>{transaction.type}</Text>
        <Text style={styles.transactionDate}>
          {new Date(transaction.createdAt).toLocaleDateString()}
        </Text>
      </View>
      <View style={styles.transactionValues}>
        <Text style={[
          styles.transactionAmount,
          transaction.type === 'buy' ? styles.negative : styles.positive
        ]}>
          {transaction.type === 'buy' ? '-' : '+'}${Math.abs(transaction.amount).toLocaleString()}
        </Text>
        <Text style={[
          styles.transactionStatus,
          { color: getStatusColor(transaction.status) }
        ]}>
          {transaction.status}
        </Text>
      </View>
    </TouchableOpacity>
  )

  if (loading && transactions.length === 0) {
    return (
      <View style={[styles.centered, style]}>
        <ActivityIndicator size="large" />
        <Text style={styles.loadingText}>Loading transactions...</Text>
      </View>
    )
  }

  if (error) {
    return (
      <View style={[styles.centered, style]}>
        <Text style={styles.error}>Failed to load transactions</Text>
        <TouchableOpacity style={styles.retryButton} onPress={handleRefresh}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <FlatList
      style={style}
      data={transactions}
      renderItem={renderTransaction}
      keyExtractor={(item) => item.id}
      refreshControl={
        refreshable ? (
          <RefreshControl refreshing={loading} onRefresh={handleRefresh} />
        ) : undefined
      }
      ListEmptyComponent={
        <View style={styles.emptyStateContainer}>
          <Text style={styles.emptyState}>No transactions found</Text>
        </View>
      }
    />
  )
}

/**
 * Market Data Components
 */
export function MarketPricesList({ 
  symbols,
  style,
  onPricePress,
  refreshable = true 
}) {
  const { prices, loading, error, refresh } = useMarketPrices(symbols)
  const { track } = useAnalytics()

  useEffect(() => {
    track('market_prices_viewed', { symbols })
  }, [track, symbols])

  const handleRefresh = useCallback(() => {
    track('market_prices_refreshed')
    refresh()
  }, [refresh, track])

  const handlePricePress = useCallback((symbol, price) => {
    track('market_price_selected', { symbol })
    onPricePress?.(symbol, price)
  }, [onPricePress, track])

  const renderPrice = ({ item: symbol }) => {
    const price = prices[symbol]
    if (!price) return null

    return (
      <TouchableOpacity
        style={styles.priceItem}
        onPress={() => handlePricePress(symbol, price)}
      >
        <View style={styles.priceInfo}>
          <Text style={styles.priceSymbol}>{symbol}</Text>
          <Text style={styles.priceName}>{price.name}</Text>
        </View>
        <View style={styles.priceValues}>
          <Text style={styles.priceValue}>${price.price?.toFixed(2)}</Text>
          {price.change !== undefined && (
            <Text style={[
              styles.priceChange,
              price.change >= 0 ? styles.positive : styles.negative
            ]}>
              {price.change >= 0 ? '+' : ''}{price.change.toFixed(2)}%
            </Text>
          )}
        </View>
      </TouchableOpacity>
    )
  }

  if (loading && Object.keys(prices).length === 0) {
    return (
      <View style={[styles.centered, style]}>
        <ActivityIndicator size="large" />
        <Text style={styles.loadingText}>Loading prices...</Text>
      </View>
    )
  }

  if (error) {
    return (
      <View style={[styles.centered, style]}>
        <Text style={styles.error}>Failed to load prices</Text>
        <TouchableOpacity style={styles.retryButton} onPress={handleRefresh}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <FlatList
      style={style}
      data={symbols}
      renderItem={renderPrice}
      keyExtractor={(item) => item}
      refreshControl={
        refreshable ? (
          <RefreshControl refreshing={loading} onRefresh={handleRefresh} />
        ) : undefined
      }
      ListEmptyComponent={
        <View style={styles.emptyStateContainer}>
          <Text style={styles.emptyState}>No price data available</Text>
        </View>
      }
    />
  )
}

/**
 * Trade Execution Component
 */
export function TradeModal({ 
  visible,
  onClose,
  symbol,
  currentPrice,
  onTradeExecuted 
}) {
  const { createTransaction } = useTransactions()
  const { track } = useAnalytics()
  const [tradeType, setTradeType] = useState('buy')
  const [quantity, setQuantity] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const totalValue = parseFloat(quantity) * currentPrice || 0

  const handleTrade = async () => {
    if (!quantity || parseFloat(quantity) <= 0) {
      setError('Please enter a valid quantity')
      return
    }

    setLoading(true)
    setError(null)

    try {
      track('trade_attempted', {
        symbol,
        type: tradeType,
        quantity: parseFloat(quantity),
        price: currentPrice
      })

      const result = await createTransaction({
        type: tradeType,
        symbol,
        quantity: parseFloat(quantity),
        price: currentPrice,
        totalAmount: totalValue
      })

      track('trade_executed', {
        symbol,
        type: tradeType,
        quantity: parseFloat(quantity),
        transactionId: result.id
      })

      onTradeExecuted?.(result)
      onClose()
      
      Alert.alert(
        'Trade Executed',
        `Your ${tradeType} order for ${quantity} shares of ${symbol} has been placed.`
      )
    } catch (err) {
      track('trade_failed', {
        symbol,
        type: tradeType,
        error: err.message
      })
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Trade {symbol}</Text>
            <TouchableOpacity onPress={onClose}>
              <Text style={styles.closeButton}>✕</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.tradeForm}>
            <Text style={styles.currentPrice}>
              Current Price: ${currentPrice?.toFixed(2)}
            </Text>

            {error && (
              <Text style={styles.error}>{error}</Text>
            )}

            <View style={styles.tradeTypeContainer}>
              <TouchableOpacity
                style={[
                  styles.tradeTypeButton,
                  tradeType === 'buy' ? styles.buyActive : styles.inactive
                ]}
                onPress={() => setTradeType('buy')}
              >
                <Text style={styles.tradeTypeText}>Buy</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[
                  styles.tradeTypeButton,
                  tradeType === 'sell' ? styles.sellActive : styles.inactive
                ]}
                onPress={() => setTradeType('sell')}
              >
                <Text style={styles.tradeTypeText}>Sell</Text>
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.quantityInput}
              placeholder="Quantity"
              value={quantity}
              onChangeText={setQuantity}
              keyboardType="numeric"
              editable={!loading}
            />

            <Text style={styles.totalValue}>
              Total: ${totalValue.toFixed(2)}
            </Text>

            <TouchableOpacity
              style={[
                styles.button,
                styles.executeButton,
                tradeType === 'buy' ? styles.buyButton : styles.sellButton
              ]}
              onPress={handleTrade}
              disabled={loading || !quantity}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>
                  Execute {tradeType.toUpperCase()}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  )
}

/**
 * Utility Functions
 */
function getStatusColor(status) {
  switch (status?.toLowerCase()) {
    case 'completed': return '#4CAF50'
    case 'pending': return '#FF9800'
    case 'failed': return '#F44336'
    case 'cancelled': return '#9E9E9E'
    default: return '#757575'
  }
}

/**
 * Styles
 */
const styles = StyleSheet.create({
  // Common styles
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  },
  error: {
    color: '#F44336',
    fontSize: 14,
    marginBottom: 10,
    textAlign: 'center'
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#757575'
  },
  emptyState: {
    fontSize: 16,
    color: '#757575',
    textAlign: 'center'
  },
  emptyStateContainer: {
    padding: 40,
    alignItems: 'center'
  },
  retryButton: {
    marginTop: 10,
    backgroundColor: '#2196F3',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 5
  },
  retryButtonText: {
    color: '#fff',
    fontWeight: 'bold'
  },
  positive: {
    color: '#4CAF50'
  },
  negative: {
    color: '#F44336'
  },

  // Login styles
  loginContainer: {
    padding: 20,
    backgroundColor: '#fff'
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 30,
    color: '#333'
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 15,
    paddingVertical: 12,
    marginBottom: 15,
    fontSize: 16
  },
  button: {
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 10
  },
  primaryButton: {
    backgroundColor: '#2196F3'
  },
  biometricButton: {
    backgroundColor: '#4CAF50'
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold'
  },
  socialContainer: {
    marginTop: 20,
    alignItems: 'center'
  },
  socialLabel: {
    fontSize: 14,
    color: '#757575',
    marginBottom: 10
  },
  socialButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%'
  },
  socialButton: {
    backgroundColor: '#757575',
    flex: 0.45
  },

  // Portfolio styles
  portfolioContainer: {
    flex: 1,
    backgroundColor: '#f5f5f5'
  },
  portfolioHeader: {
    backgroundColor: '#fff',
    padding: 20,
    marginBottom: 10,
    alignItems: 'center'
  },
  portfolioTitle: {
    fontSize: 16,
    color: '#757575',
    marginBottom: 5
  },
  portfolioValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10
  },
  performanceContainer: {
    alignItems: 'center'
  },
  performanceText: {
    fontSize: 18,
    fontWeight: 'bold'
  },
  assetsContainer: {
    backgroundColor: '#fff',
    padding: 20
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15
  },
  assetItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee'
  },
  assetInfo: {
    flex: 1
  },
  assetSymbol: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333'
  },
  assetName: {
    fontSize: 14,
    color: '#757575'
  },
  assetValues: {
    alignItems: 'flex-end'
  },
  assetValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333'
  },
  assetQuantity: {
    fontSize: 14,
    color: '#757575'
  },

  // Transaction styles
  transactionItem: {
    backgroundColor: '#fff',
    padding: 15,
    marginBottom: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  transactionInfo: {
    flex: 1
  },
  transactionType: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    textTransform: 'capitalize'
  },
  transactionDate: {
    fontSize: 14,
    color: '#757575',
    marginTop: 2
  },
  transactionValues: {
    alignItems: 'flex-end'
  },
  transactionAmount: {
    fontSize: 16,
    fontWeight: 'bold'
  },
  transactionStatus: {
    fontSize: 12,
    textTransform: 'uppercase',
    marginTop: 2
  },

  // Market price styles
  priceItem: {
    backgroundColor: '#fff',
    padding: 15,
    marginBottom: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  priceInfo: {
    flex: 1
  },
  priceSymbol: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333'
  },
  priceName: {
    fontSize: 14,
    color: '#757575',
    marginTop: 2
  },
  priceValues: {
    alignItems: 'flex-end'
  },
  priceValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333'
  },
  priceChange: {
    fontSize: 14,
    fontWeight: 'bold',
    marginTop: 2
  },

  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center'
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    width: '90%',
    maxHeight: '80%'
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333'
  },
  closeButton: {
    fontSize: 24,
    color: '#757575'
  },
  tradeForm: {
    alignItems: 'center'
  },
  currentPrice: {
    fontSize: 18,
    color: '#333',
    marginBottom: 20
  },
  tradeTypeContainer: {
    flexDirection: 'row',
    marginBottom: 20,
    borderRadius: 8,
    overflow: 'hidden'
  },
  tradeTypeButton: {
    paddingVertical: 12,
    paddingHorizontal: 30,
    borderWidth: 1,
    borderColor: '#ddd'
  },
  buyActive: {
    backgroundColor: '#4CAF50',
    borderColor: '#4CAF50'
  },
  sellActive: {
    backgroundColor: '#F44336',
    borderColor: '#F44336'
  },
  inactive: {
    backgroundColor: '#f5f5f5'
  },
  tradeTypeText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333'
  },
  quantityInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 15,
    paddingVertical: 12,
    width: '100%',
    marginBottom: 15,
    fontSize: 16,
    textAlign: 'center'
  },
  totalValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 20
  },
  executeButton: {
    width: '100%'
  },
  buyButton: {
    backgroundColor: '#4CAF50'
  },
  sellButton: {
    backgroundColor: '#F44336'
  }
})

export default {
  LoginForm,
  PortfolioOverview,
  TransactionsList,
  MarketPricesList,
  TradeModal
}