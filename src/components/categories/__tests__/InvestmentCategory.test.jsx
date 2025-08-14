/**
 * InvestmentCategory Component Tests
 */

import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { vi } from 'vitest'
import InvestmentCategory from '../InvestmentCategory.jsx'

// Mock the navigation
const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate
  }
})

// Mock PageHeader
vi.mock('../../shared/PageHeader.jsx', () => ({
  default: () => <div data-testid="page-header">Page Header</div>
}))

// Mock secureNavigationHelper
vi.mock('../../../utils/secureRouting.js', () => ({
  secureNavigationHelper: {
    navigateToAsset: vi.fn(),
    navigateToBuy: vi.fn(),
    navigateToSell: vi.fn()
  }
}))

// Mock dataManager
vi.mock('../../../services/DataManager.js', () => ({
  dataManager: {
    getBalance: vi.fn(() => ({
      investedAmount: 1000,
      assets: {
        BTC: { quantity: 0.5, investedAmount: 500 },
        ETH: { quantity: 2, investedAmount: 300 }
      }
    })),
    subscribe: vi.fn(() => () => {})
  }
}))

// Mock assetDataService
vi.mock('../../../services/assetDataService.js', () => ({
  assetDataService: {
    getCompleteAssetData: vi.fn((symbol) => {
      const mockAssets = {
        BTC: {
          symbol: 'BTC',
          name: 'Bitcoin',
          price: 45000,
          change24h: 5.2,
          trend: 'up',
          description: 'Digital gold standard cryptocurrency'
        },
        ETH: {
          symbol: 'ETH',
          name: 'Ethereum',
          price: 2500,
          change24h: -2.1,
          trend: 'down',
          description: 'Smart contract platform'
        },
        SOL: {
          symbol: 'SOL',
          name: 'Solana',
          price: 120,
          change24h: 8.5,
          trend: 'up',
          description: 'High-performance blockchain'
        },
        SUI: {
          symbol: 'SUI',
          name: 'Sui',
          price: 1.2,
          change24h: 3.2,
          trend: 'up',
          description: 'Next-gen Layer 1 blockchain'
        },
        PAXG: {
          symbol: 'PAXG',
          name: 'PAX Gold',
          price: 2100,
          change24h: 0.5,
          trend: 'up',
          description: 'Gold-backed cryptocurrency'
        },
        XAUT: {
          symbol: 'XAUT',
          name: 'Tether Gold',
          price: 2095,
          change24h: 0.3,
          trend: 'up',
          description: 'Gold-backed stablecoin'
        }
      }
      return Promise.resolve(mockAssets[symbol] || mockAssets.BTC)
    }),
    formatPrice: vi.fn((price) => `$${price.toFixed(2)}`),
    formatPercentage: vi.fn((percent) => `${percent >= 0 ? '+' : ''}${percent.toFixed(2)}%`),
    subscribeToPriceUpdates: vi.fn(() => () => {})
  }
}))

describe('InvestmentCategory', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  test('renders investment category page with correct title and description', () => {
    render(
      <BrowserRouter>
        <InvestmentCategory />
      </BrowserRouter>
    )

    expect(screen.getByText('Buy/Sell')).toBeInTheDocument()
    expect(screen.getByText('Investment & Trading')).toBeInTheDocument()
    expect(screen.getByText(/Build your portfolio with cryptocurrencies/)).toBeInTheDocument()
  })

  test('displays investment actions', () => {
    render(
      <BrowserRouter>
        <InvestmentCategory />
      </BrowserRouter>
    )

    expect(screen.getByText('Buy Assets')).toBeInTheDocument()
    expect(screen.getByText('Sell Assets')).toBeInTheDocument()
  })

  test('displays crypto assets by default', async () => {
    render(
      <BrowserRouter>
        <InvestmentCategory />
      </BrowserRouter>
    )

    await waitFor(() => {
      expect(screen.getByText('Bitcoin')).toBeInTheDocument()
    })
    
    expect(screen.getByText('Ethereum')).toBeInTheDocument()
    expect(screen.getByText('Solana')).toBeInTheDocument()
    expect(screen.getByText('Sui')).toBeInTheDocument()
  })

  test('switches to tokenized assets when tab is clicked', async () => {
    render(
      <BrowserRouter>
        <InvestmentCategory />
      </BrowserRouter>
    )

    // Wait for initial crypto assets to load
    await waitFor(() => {
      expect(screen.getByText('Bitcoin')).toBeInTheDocument()
    })

    const goldTab = screen.getByText('Gold')
    fireEvent.click(goldTab)

    await waitFor(() => {
      expect(screen.getByText('PAX Gold')).toBeInTheDocument()
    })
    
    expect(screen.getByText('Tether Gold')).toBeInTheDocument()
  })

  test('navigates to asset detail page when asset is clicked', async () => {
    const { secureNavigationHelper } = await import('../../../utils/secureRouting.js')
    
    render(
      <BrowserRouter>
        <InvestmentCategory />
      </BrowserRouter>
    )

    // Wait for assets to load
    await waitFor(() => {
      expect(screen.getByText('Bitcoin')).toBeInTheDocument()
    })

    const bitcoinCard = screen.getByText('Bitcoin').closest('.asset-card')
    fireEvent.click(bitcoinCard)

    expect(secureNavigationHelper.navigateToAsset).toHaveBeenCalledWith('BTC', mockNavigate)
  })

  test('displays portfolio stats', () => {
    render(
      <BrowserRouter>
        <InvestmentCategory />
      </BrowserRouter>
    )

    expect(screen.getByText('Invested Balance')).toBeInTheDocument()
    expect(screen.getByText('Total Gain/Loss')).toBeInTheDocument()
    expect(screen.getByText('Assets Owned')).toBeInTheDocument()
  })
})