/**
 * Mock Data Service
 * Provides realistic mock data for development and testing
 */

import logger from '../utils/logger.js'

class MockDataService {
  constructor() {
    this._enabled = this.checkMockMode()
    this.storage = new Map()
    this.users = new Map()
    this.currentUserId = null
    
    // Initialize default data
    this.initializeDefaultData()
    
    if (this._enabled) {
      logger.info('Mock Data Service enabled')
    }
  }

  checkMockMode() {
    return (
      import.meta.env?.VITE_USE_MOCK_DATA === 'true' ||
      import.meta.env?.NODE_ENV === 'test' ||
      typeof process !== 'undefined' && process.env?.VITE_USE_MOCK_DATA === 'true'
    )
  }

  initializeDefaultData() {
    // Initialize cryptocurrency addresses for withdrawals
    this.cryptoAddresses = {
      BTC: [
        { name: 'My Bitcoin Wallet', address: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa', verified: true },
        { name: 'Cold Storage', address: '3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy', verified: true },
        { name: 'Hardware Wallet', address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh', verified: false }
      ],
      ETH: [
        { name: 'MetaMask Wallet', address: '0x742d35Cc6481C1A2B8B94034b6C80f7aB9D77d2B', verified: true },
        { name: 'Ledger ETH', address: '0x8ba1f109551bD432803012645Hac136c22ABb1c8', verified: true },
        { name: 'DeFi Wallet', address: '0x6B175474E89094C44Da98b954EedeAC495271d0F', verified: false }
      ],
      SOL: [
        { name: 'Phantom Wallet', address: '7dHbWXmci3dT8UFYWYZweBLXgycu7Y3iL6trKn1Y7ARj', verified: true },
        { name: 'Solflare Wallet', address: 'GrWNH8qfOwKr5B4EbKwn9SYf8fFiNtjdNUE1eoTZDc8g', verified: true },
        { name: 'Mobile SOL', address: 'H6ARHf6YXhGYeQfUzQNGk6rDNnLBQKrenN712K4AQJEG', verified: false }
      ],
      SUI: [
        { name: 'Sui Wallet', address: '0x2a212de6a9dfa3a69e22387acfbafbb1a9e591bd9d636e7895dcfc8de05f331c', verified: true },
        { name: 'Suiet Wallet', address: '0x5a9c6c3c2b8f4d7e1a3b5c8d9e2f4a7b1c5d8e9f2a5b8c1d4e7f0a3b6c9d2e5f8', verified: true },
        { name: 'Martian Wallet', address: '0x8d4e7f0a3b6c9d2e5f8b1c4e7a0d3f6b9c2e5a8d1f4a7b0e3c6f9d2e5a8b1c4e7', verified: false }
      ]
    }

    // Initialize users for send transactions
    this.sendToUsers = [
      { id: 'user1', username: 'alice_investor', name: 'Alice Johnson', verified: true, avatar: '👩‍💼' },
      { id: 'user2', username: 'bob_trader', name: 'Bob Smith', verified: true, avatar: '👨‍💻' },
      { id: 'user3', username: 'charlie_crypto', name: 'Charlie Brown', verified: false, avatar: '👨‍🎓' },
      { id: 'user4', username: 'diana_defi', name: 'Diana Wilson', verified: true, avatar: '👩‍🔬' },
      { id: 'user5', username: 'eve_ethereum', name: 'Eve Davis', verified: false, avatar: '👩‍🎨' },
      { id: 'user6', username: 'frank_finance', name: 'Frank Miller', verified: true, avatar: '👨‍💼' }
    ]

    // Initialize available assets for investment
    this.availableAssets = [
      // Cryptocurrencies
      {
        id: 'btc',
        symbol: 'BTC',
        name: 'Bitcoin',
        category: 'cryptocurrency',
        price: 67234.50,
        change24h: 2.34,
        marketCap: 1320000000000,
        volume24h: 28500000000,
        risk: 'high',
        description: 'The world\'s first and largest cryptocurrency',
        icon: '₿'
      },
      {
        id: 'eth',
        symbol: 'ETH',
        name: 'Ethereum',
        category: 'cryptocurrency',
        price: 3456.78,
        change24h: -1.23,
        marketCap: 415000000000,
        volume24h: 15200000000,
        risk: 'high',
        description: 'Decentralized platform for smart contracts',
        icon: 'Ξ'
      },
      {
        id: 'sol',
        symbol: 'SOL',
        name: 'Solana',
        category: 'cryptocurrency',
        price: 145.67,
        change24h: 4.56,
        marketCap: 68000000000,
        volume24h: 2100000000,
        risk: 'high',
        description: 'High-performance blockchain platform',
        icon: '◎'
      },
      {
        id: 'sui',
        symbol: 'SUI',
        name: 'Sui',
        category: 'cryptocurrency',
        price: 2.34,
        change24h: 8.90,
        marketCap: 6200000000,
        volume24h: 890000000,
        risk: 'very-high',
        description: 'Next-generation smart contract platform',
        icon: '🌊'
      },
      // Traditional Stocks
      {
        id: 'aapl',
        symbol: 'AAPL',
        name: 'Apple Inc.',
        category: 'stock',
        price: 178.25,
        change24h: 0.85,
        marketCap: 2800000000000,
        volume24h: 45000000,
        risk: 'medium',
        description: 'Technology company known for iPhone, iPad, and Mac',
        icon: '🍎'
      },
      {
        id: 'msft',
        symbol: 'MSFT',
        name: 'Microsoft Corporation',
        category: 'stock',
        price: 384.50,
        change24h: 1.20,
        marketCap: 2850000000000,
        volume24h: 23000000,
        risk: 'medium',
        description: 'Software corporation and cloud services provider',
        icon: '🖥️'
      },
      {
        id: 'googl',
        symbol: 'GOOGL',
        name: 'Alphabet Inc.',
        category: 'stock',
        price: 135.75,
        change24h: -0.45,
        marketCap: 1700000000000,
        volume24h: 28000000,
        risk: 'medium',
        description: 'Parent company of Google and other subsidiaries',
        icon: '🔍'
      },
      {
        id: 'amzn',
        symbol: 'AMZN',
        name: 'Amazon.com Inc.',
        category: 'stock',
        price: 147.89,
        change24h: 2.10,
        marketCap: 1520000000000,
        volume24h: 31000000,
        risk: 'medium',
        description: 'E-commerce and cloud computing company',
        icon: '📦'
      },
      {
        id: 'tsla',
        symbol: 'TSLA',
        name: 'Tesla Inc.',
        category: 'stock',
        price: 248.42,
        change24h: -3.25,
        marketCap: 790000000000,
        volume24h: 85000000,
        risk: 'high',
        description: 'Electric vehicle and clean energy company',
        icon: '🚗'
      },
      // ETFs
      {
        id: 'spy',
        symbol: 'SPY',
        name: 'SPDR S&P 500 ETF',
        category: 'etf',
        price: 445.30,
        change24h: 0.65,
        marketCap: 420000000000,
        volume24h: 68000000,
        risk: 'low',
        description: 'Tracks the S&P 500 index',
        icon: '📈'
      },
      {
        id: 'qqq',
        symbol: 'QQQ',
        name: 'Invesco QQQ Trust',
        category: 'etf',
        price: 375.20,
        change24h: 1.15,
        marketCap: 185000000000,
        volume24h: 42000000,
        risk: 'medium',
        description: 'Tracks the Nasdaq 100 index',
        icon: '💻'
      }
    ]

    // Initialize goal strategies
    this.goalStrategies = [
      {
        id: 'emergency_fund',
        name: 'Emergency Fund',
        description: 'Build a 6-month emergency fund for financial security',
        category: 'safety',
        targetAmount: 25000,
        timeframe: '12 months',
        riskLevel: 'very-low',
        expectedReturn: 0.04,
        recommended: true,
        icon: '🛡️',
        features: ['High liquidity', 'Capital preservation', 'FDIC insured'],
        allocation: {
          'Cash': 60,
          'High-yield savings': 30,
          'Short-term bonds': 10
        }
      },
      {
        id: 'retirement_401k',
        name: 'Retirement Planning',
        description: 'Long-term retirement savings with tax advantages',
        category: 'retirement',
        targetAmount: 1000000,
        timeframe: '30 years',
        riskLevel: 'medium',
        expectedReturn: 0.08,
        recommended: true,
        icon: '🏖️',
        features: ['Tax-advantaged', 'Compound growth', 'Employer matching'],
        allocation: {
          'Stock ETFs': 70,
          'Bond ETFs': 20,
          'International': 10
        }
      },
      {
        id: 'house_downpayment',
        name: 'House Down Payment',
        description: 'Save for a 20% down payment on your dream home',
        category: 'major_purchase',
        targetAmount: 80000,
        timeframe: '5 years',
        riskLevel: 'low',
        expectedReturn: 0.06,
        recommended: false,
        icon: '🏠',
        features: ['Moderate growth', 'Capital preservation', 'Time-based'],
        allocation: {
          'Bond ETFs': 50,
          'Stock ETFs': 35,
          'REITs': 15
        }
      },
      {
        id: 'crypto_portfolio',
        name: 'Crypto Investment',
        description: 'Diversified cryptocurrency portfolio for growth',
        category: 'aggressive_growth',
        targetAmount: 50000,
        timeframe: '3 years',
        riskLevel: 'very-high',
        expectedReturn: 0.25,
        recommended: false,
        icon: '₿',
        features: ['High growth potential', 'High volatility', 'Emerging tech'],
        allocation: {
          'Bitcoin': 40,
          'Ethereum': 30,
          'Alt coins': 20,
          'DeFi tokens': 10
        }
      },
      {
        id: 'dividend_income',
        name: 'Dividend Income',
        description: 'Generate steady passive income through dividends',
        category: 'income',
        targetAmount: 200000,
        timeframe: '10 years',
        riskLevel: 'low',
        expectedReturn: 0.07,
        recommended: true,
        icon: '💰',
        features: ['Regular income', 'Dividend growth', 'Lower volatility'],
        allocation: {
          'Dividend stocks': 60,
          'REITs': 25,
          'Dividend ETFs': 15
        }
      },
      {
        id: 'education_fund',
        name: 'Education Savings',
        description: 'Save for college tuition with 529 plan benefits',
        category: 'education',
        targetAmount: 150000,
        timeframe: '18 years',
        riskLevel: 'medium',
        expectedReturn: 0.07,
        recommended: false,
        icon: '🎓',
        features: ['Tax-free growth', 'Education expenses', 'State benefits'],
        allocation: {
          'Age-based portfolio': 80,
          'Conservative bonds': 20
        }
      },
      {
        id: 'travel_fund',
        name: 'Travel Adventures',
        description: 'Save for that dream vacation around the world',
        category: 'lifestyle',
        targetAmount: 15000,
        timeframe: '2 years',
        riskLevel: 'low',
        expectedReturn: 0.05,
        recommended: false,
        icon: '✈️',
        features: ['Short-term savings', 'Low risk', 'Quick access'],
        allocation: {
          'High-yield savings': 70,
          'Short-term bonds': 30
        }
      },
      {
        id: 'small_business',
        name: 'Start a Business',
        description: 'Build capital to launch your entrepreneurial venture',
        category: 'business',
        targetAmount: 100000,
        timeframe: '4 years',
        riskLevel: 'medium',
        expectedReturn: 0.08,
        recommended: false,
        icon: '🚀',
        features: ['Business capital', 'Growth focused', 'Flexible timeline'],
        allocation: {
          'Growth stocks': 50,
          'Small-cap ETFs': 30,
          'Corporate bonds': 20
        }
      }
    ]

    // Initialize fee structure (these are shown but wallet starts with $0)
    this.feeStructure = {
      trading: {
        stock: 0, // $0 commission
        crypto: 0.0025, // 0.25% of trade value
        etf: 0,
        options: 0.50 // per contract
      },
      withdrawal: {
        bank_transfer: 0,
        wire_transfer: 25,
        crypto: {
          BTC: 0.0005, // Network fee
          ETH: 0.002,
          SOL: 0.000025,
          SUI: 0.001
        }
      },
      deposit: {
        bank_transfer: 0,
        wire_transfer: 0,
        crypto: 0
      },
      account: {
        monthly_maintenance: 0,
        inactivity: 0, // after 12 months
        paper_statements: 2
      }
    }
  }

  // User Management
  createMockUser(userData = {}) {
    const userId = userData.id || `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    
    const defaultUser = {
      id: userId,
      email: userData.email || 'user@example.com',
      name: userData.name || 'Mock User',
      avatar: userData.avatar || '👤',
      tier: userData.tier || 'FREE',
      verified: userData.verified || false,
      createdAt: new Date().toISOString(),
      profile: {
        firstName: userData.firstName || 'Mock',
        lastName: userData.lastName || 'User',
        phone: '+1 (555) 123-4567',
        address: {
          street: '123 Mock Street',
          city: 'Demo City',
          state: 'CA',
          zip: '12345',
          country: 'US'
        },
        preferences: {
          currency: 'USD',
          language: 'en',
          timezone: 'America/New_York',
          notifications: {
            email: true,
            push: true,
            sms: false
          }
        }
      },
      // WALLET STARTS WITH $0 AS REQUESTED
      wallet: {
        totalBalance: 0,
        availableBalance: 0,
        pendingBalance: 0,
        currencies: {
          USD: { balance: 0, available: 0 },
          BTC: { balance: 0, available: 0 },
          ETH: { balance: 0, available: 0 },
          SOL: { balance: 0, available: 0 },
          SUI: { balance: 0, available: 0 }
        }
      }
    }

    this.users.set(userId, defaultUser)
    this.currentUserId = userId
    
    return defaultUser
  }

  getCurrentUser() {
    if (!this.currentUserId) {
      return this.createMockUser()
    }
    return this.users.get(this.currentUserId)
  }

  // Authentication Mocks
  mockLogin(credentials) {
    return new Promise((resolve) => {
      setTimeout(() => {
        const user = this.createMockUser({
          email: credentials.email,
          name: credentials.email?.split('@')[0] || 'Mock User'
        })

        resolve({
          success: true,
          user,
          accessToken: this.generateMockToken(),
          refreshToken: this.generateMockToken(),
          expiresIn: 3600
        })
      }, 1000) // Simulate network delay
    })
  }

  mockSocialLogin(provider) {
    return new Promise((resolve) => {
      setTimeout(() => {
        const user = this.createMockUser({
          email: `user@${provider}.com`,
          name: `${provider} User`,
          avatar: provider === 'google' ? '🔍' : provider === 'apple' ? '🍎' : '👤'
        })

        resolve({
          success: true,
          user,
          accessToken: this.generateMockToken(),
          refreshToken: this.generateMockToken(),
          provider
        })
      }, 1200)
    })
  }

  // Portfolio Mocks (STARTS EMPTY AS REQUESTED)
  mockGetPortfolio() {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          success: true,
          data: {
            totalValue: 0, // STARTS WITH $0
            availableCash: 0,
            investedAmount: 0,
            assets: [], // NO ASSETS INITIALLY
            performance: {
              totalReturn: 0,
              totalReturnPercent: 0,
              dayChange: 0,
              dayChangePercent: 0
            },
            allocation: {
              cash: 100, // 100% cash initially
              stocks: 0,
              crypto: 0,
              etf: 0,
              other: 0
            },
            lastUpdated: new Date().toISOString()
          }
        })
      }, 800)
    })
  }

  // Transaction Mocks (STARTS EMPTY AS REQUESTED)
  mockGetTransactions(filters = {}) {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          success: true,
          data: [], // NO TRANSACTIONS INITIALLY
          pagination: {
            total: 0,
            page: 1,
            limit: filters.limit || 50,
            pages: 0
          }
        })
      }, 600)
    })
  }

  mockCreateTransaction(transactionData) {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        // Simulate validation
        if (!transactionData.type || !transactionData.amount) {
          reject({
            success: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Missing required fields'
            }
          })
          return
        }

        const transaction = {
          id: `tx_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          ...transactionData,
          status: 'pending',
          createdAt: new Date().toISOString(),
          fees: this.calculateMockFees(transactionData)
        }

        resolve({
          success: true,
          data: transaction
        })
      }, 1200)
    })
  }

  // Market Data Mocks
  mockGetMarketPrices(symbols = []) {
    return new Promise((resolve) => {
      setTimeout(() => {
        const prices = {}
        
        symbols.forEach(symbol => {
          const asset = this.availableAssets.find(a => a.symbol === symbol.toUpperCase())
          if (asset) {
            prices[symbol] = {
              symbol: asset.symbol,
              name: asset.name,
              price: asset.price,
              change: asset.change24h,
              changePercent: asset.change24h,
              volume: asset.volume24h,
              marketCap: asset.marketCap,
              lastUpdated: new Date().toISOString()
            }
          }
        })

        resolve({
          success: true,
          data: prices
        })
      }, 400)
    })
  }

  // Analytics Mocks
  mockGetAnalytics(timeframe = '7d') {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          success: true,
          data: {
            pageViews: 1250,
            uniqueUsers: 847,
            sessions: 1156,
            bounceRate: 0.35,
            avgSessionDuration: 245,
            conversionRate: 0.045,
            topPages: [
              { path: '/dashboard', views: 485, avgTime: 180 },
              { path: '/portfolio', views: 321, avgTime: 240 },
              { path: '/market', views: 276, avgTime: 95 }
            ],
            userFlow: [
              { page: 'Landing', users: 1000, dropoffRate: 15 },
              { page: 'Signup', users: 850, dropoffRate: 25 },
              { page: 'Verification', users: 637, dropoffRate: 10 },
              { page: 'Dashboard', users: 573, dropoffRate: 5 }
            ]
          }
        })
      }, 600)
    })
  }

  // Utility Methods
  generateMockToken() {
    return `mock_${Date.now()}_${Math.random().toString(36).substr(2, 16)}`
  }

  calculateMockFees(transactionData) {
    const fees = { total: 0, breakdown: {} }
    
    if (transactionData.type === 'buy' || transactionData.type === 'sell') {
      if (transactionData.assetType === 'crypto') {
        fees.trading = (transactionData.amount || 0) * this.feeStructure.trading.crypto
        fees.total += fees.trading
      }
    }
    
    return fees
  }

  // Mock Data Getters
  getCryptoAddresses(currency) {
    return this.cryptoAddresses[currency?.toUpperCase()] || []
  }

  getSendToUsers() {
    return [...this.sendToUsers]
  }

  getAvailableAssets(category = null) {
    if (category) {
      return this.availableAssets.filter(asset => asset.category === category)
    }
    return [...this.availableAssets]
  }

  getGoalStrategies(category = null) {
    if (category) {
      return this.goalStrategies.filter(goal => goal.category === category)
    }
    return [...this.goalStrategies]
  }

  getFeeStructure() {
    return { ...this.feeStructure }
  }

  // WebSocket Mock
  createMockWebSocket() {
    const mockWs = {
      readyState: WebSocket.CONNECTING,
      send: (data) => {
        logger.debug('Mock WebSocket send:', data)
      },
      close: () => {
        mockWs.readyState = WebSocket.CLOSED
        if (mockWs.onclose) mockWs.onclose({ code: 1000, reason: 'Mock close' })
      },
      addEventListener: (event, handler) => {
        mockWs[`on${event}`] = handler
      }
    }

    // Simulate connection
    setTimeout(() => {
      mockWs.readyState = WebSocket.OPEN
      if (mockWs.onopen) mockWs.onopen({ type: 'open' })
    }, 1000)

    // Simulate periodic messages
    const interval = setInterval(() => {
      if (mockWs.readyState === WebSocket.OPEN && mockWs.onmessage) {
        const mockData = {
          type: 'price_update',
          channel: 'market-prices',
          data: {
            symbol: 'BTC',
            price: 67234.50 + (Math.random() - 0.5) * 1000,
            change: (Math.random() - 0.5) * 5,
            timestamp: Date.now()
          }
        }
        
        mockWs.onmessage({
          data: JSON.stringify(mockData)
        })
      }
    }, 3000)

    // Cleanup on close
    const originalClose = mockWs.close
    mockWs.close = () => {
      clearInterval(interval)
      originalClose()
    }

    return mockWs
  }

  // Mock API Response Wrapper
  wrapMockResponse(data, delay = 500) {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          success: true,
          data,
          meta: {
            timestamp: new Date().toISOString(),
            mock: true
          }
        })
      }, delay)
    })
  }

  // Health Check
  isEnabled() {
    return this._enabled
  }

  getStatus() {
    return {
      enabled: this._enabled,
      usersCount: this.users.size,
      currentUser: this.currentUserId,
      availableAssets: this.availableAssets.length,
      goalStrategies: this.goalStrategies.length,
      sendToUsers: this.sendToUsers.length
    }
  }
}

// Create singleton instance
const mockDataService = new MockDataService()

export default mockDataService
export { MockDataService }