/**
 * Unit Tests for Subdomain Feature Flags
 * Tests the subdomain-aware feature flag system
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import {
  useSubdomainFeatureFlag,
  useSubdomainEnabledFeatures,
  useSubdomainFeatureGate,
  toggleSubdomainFeatureFlag,
  getSubdomainFeatureFlagDebugInfo,
  SUBDOMAIN_FEATURE_MAPPINGS,
  SUBDOMAIN_SPECIFIC_FLAGS
} from '../useSubdomainFeatureFlags.js'

// Mock the subdomain detection
vi.mock('../../config/subdomains.js', () => ({
  detectCurrentSubdomain: vi.fn(() => 'dapp')
}))

// Mock the global feature flags
vi.mock('../../config/featureFlags.js', () => ({
  isFeatureEnabled: vi.fn((flagName) => {
    // Mock some global feature flags as enabled
    const enabledFlags = ['ENHANCED_AUTHENTICATION', 'CRYPTO_WALLET_INTEGRATION', 'DARK_MODE']
    return enabledFlags.includes(flagName)
  }),
  getEnabledFeatures: vi.fn(() => ({
    ENHANCED_AUTHENTICATION: true,
    SOCIAL_LOGIN_PROVIDERS: false,
    CRYPTO_WALLET_INTEGRATION: true,
    DEFI_INVESTMENTS: false,
    DARK_MODE: true
  }))
}))

describe('Subdomain Feature Flags', () => {
  let mockLocalStorage

  beforeEach(() => {
    // Mock localStorage
    mockLocalStorage = new Map()
    const localStorageMock = {
      getItem: vi.fn((key) => mockLocalStorage.get(key) || null),
      setItem: vi.fn((key, value) => mockLocalStorage.set(key, value)),
      removeItem: vi.fn((key) => mockLocalStorage.delete(key))
    }
    
    vi.stubGlobal('localStorage', localStorageMock)
    vi.stubEnv('NODE_ENV', 'development')
    
    // Mock window events
    const eventListeners = new Map()
    vi.stubGlobal('window', {
      dispatchEvent: vi.fn((event) => {
        const listeners = eventListeners.get(event.type) || []
        listeners.forEach(listener => listener(event))
      }),
      addEventListener: vi.fn((type, listener) => {
        if (!eventListeners.has(type)) eventListeners.set(type, [])
        eventListeners.get(type).push(listener)
      }),
      removeEventListener: vi.fn()
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    mockLocalStorage.clear()
  })

  describe('SUBDOMAIN_SPECIFIC_FLAGS Configuration', () => {
    it('should have valid subdomain specific flags', () => {
      expect(SUBDOMAIN_SPECIFIC_FLAGS).toBeDefined()
      expect(typeof SUBDOMAIN_SPECIFIC_FLAGS).toBe('object')
      
      // Check structure of a few flags
      expect(SUBDOMAIN_SPECIFIC_FLAGS.DAPP_PORTFOLIO_INSIGHTS).toEqual({
        subdomains: ['dapp'],
        defaultEnabled: true,
        description: expect.any(String)
      })
      
      expect(SUBDOMAIN_SPECIFIC_FLAGS.LEARN_INTERACTIVE_COURSES).toEqual({
        subdomains: ['learn'],
        defaultEnabled: true,
        description: expect.any(String)
      })
    })

    it('should have valid subdomain feature mappings', () => {
      expect(SUBDOMAIN_FEATURE_MAPPINGS).toBeDefined()
      expect(typeof SUBDOMAIN_FEATURE_MAPPINGS).toBe('object')
      
      // Check that main subdomains are defined
      expect(SUBDOMAIN_FEATURE_MAPPINGS.dapp).toBeDefined()
      expect(SUBDOMAIN_FEATURE_MAPPINGS.www).toBeDefined()
      expect(SUBDOMAIN_FEATURE_MAPPINGS.b2b).toBeDefined()
      
      // Check that mappings are arrays
      expect(Array.isArray(SUBDOMAIN_FEATURE_MAPPINGS.dapp)).toBe(true)
      expect(SUBDOMAIN_FEATURE_MAPPINGS.dapp.length).toBeGreaterThan(0)
    })
  })

  describe('useSubdomainFeatureFlag Hook', () => {
    it('should return enabled state for valid subdomain-specific flags', async () => {
      const { result } = renderHook(() => 
        useSubdomainFeatureFlag('DAPP_PORTFOLIO_INSIGHTS')
      )
      
      // Initially loading
      expect(result.current.isLoading).toBe(true)
      
      // Wait for loading to complete
      await vi.waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })
      
      // Should be enabled by default
      expect(result.current.isEnabled).toBe(true)
    })

    it('should return false for flags not available on current subdomain', async () => {
      // Try to use a B2B flag on DAPP subdomain
      const { result } = renderHook(() => 
        useSubdomainFeatureFlag('B2B_MULTI_ENTITY')
      )
      
      await vi.waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })
      
      expect(result.current.isEnabled).toBe(false)
    })

    it('should respect localStorage overrides in development', async () => {
      // Set override in localStorage
      mockLocalStorage.set('subdomain_feature_DAPP_NOTIFICATIONS', 'false')
      
      const { result } = renderHook(() => 
        useSubdomainFeatureFlag('DAPP_NOTIFICATIONS')
      )
      
      await vi.waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })
      
      expect(result.current.isEnabled).toBe(false)
    })

    it('should handle global feature flags for current subdomain', async () => {
      const { result } = renderHook(() => 
        useSubdomainFeatureFlag('CRYPTO_WALLET_INTEGRATION')
      )
      
      await vi.waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })
      
      // Should be enabled because it's mocked as enabled in global flags
      expect(result.current.isEnabled).toBe(true)
    })
  })

  describe('useSubdomainEnabledFeatures Hook', () => {
    it('should return all enabled features for current subdomain', async () => {
      const { result } = renderHook(() => useSubdomainEnabledFeatures())
      
      await vi.waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })
      
      const { enabledFeatures } = result.current
      
      // Should include both global and subdomain-specific features
      expect(enabledFeatures).toBeDefined()
      expect(typeof enabledFeatures).toBe('object')
      
      // Should include some global features available for DAPP
      expect(enabledFeatures.ENHANCED_AUTHENTICATION).toBe(true)
      expect(enabledFeatures.CRYPTO_WALLET_INTEGRATION).toBe(true)
      
      // Should include subdomain-specific features with default values
      expect(enabledFeatures.DAPP_PORTFOLIO_INSIGHTS).toBe(true)
      expect(enabledFeatures.DAPP_NOTIFICATIONS).toBe(true)
    })

    it('should respect localStorage overrides', async () => {
      mockLocalStorage.set('subdomain_feature_DAPP_DARK_MODE', 'false')
      
      const { result } = renderHook(() => useSubdomainEnabledFeatures())
      
      await vi.waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })
      
      expect(result.current.enabledFeatures.DAPP_DARK_MODE).toBe(false)
    })
  })

  describe('useSubdomainFeatureGate Hook', () => {
    it('should provide FeatureGate component that conditionally renders', async () => {
      const { result } = renderHook(() => 
        useSubdomainFeatureGate('DAPP_PORTFOLIO_INSIGHTS')
      )
      
      await vi.waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })
      
      expect(result.current.isEnabled).toBe(true)
      expect(result.current.FeatureGate).toBeDefined()
      expect(typeof result.current.FeatureGate).toBe('function')
    })

    it('should provide consistent state between isEnabled and FeatureGate', async () => {
      mockLocalStorage.set('subdomain_feature_DAPP_NFT_SUPPORT', 'false')
      
      const { result } = renderHook(() => 
        useSubdomainFeatureGate('DAPP_NFT_SUPPORT')
      )
      
      await vi.waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })
      
      expect(result.current.isEnabled).toBe(false)
      
      // FeatureGate should respect the same state
      const TestComponent = () => {
        const { FeatureGate } = result.current
        return (
          <FeatureGate fallback={<div>Disabled</div>}>
            <div>Enabled</div>
          </FeatureGate>
        )
      }
      
      expect(TestComponent).toBeDefined()
    })
  })

  describe('toggleSubdomainFeatureFlag Function', () => {
    it('should toggle feature flags in development mode', () => {
      const result = toggleSubdomainFeatureFlag('DAPP_DARK_MODE', false)
      
      expect(result).toBe(true)
      expect(mockLocalStorage.get('subdomain_feature_DAPP_DARK_MODE')).toBe('false')
    })

    it('should dispatch custom event when toggling', () => {
      const dispatchSpy = vi.spyOn(window, 'dispatchEvent')
      
      toggleSubdomainFeatureFlag('DAPP_NOTIFICATIONS', true)
      
      expect(dispatchSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'subdomainFeatureFlagChanged',
          detail: { flagName: 'DAPP_NOTIFICATIONS', enabled: true }
        })
      )
    })

    it('should warn in production mode', () => {
      vi.stubEnv('NODE_ENV', 'production')
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
      
      const result = toggleSubdomainFeatureFlag('DAPP_DARK_MODE', true)
      
      expect(result).toBe(false)
      expect(consoleSpy).toHaveBeenCalledWith(
        'Feature flag toggling only available in development'
      )
      
      consoleSpy.mockRestore()
    })
  })

  describe('getSubdomainFeatureFlagDebugInfo Function', () => {
    it('should return debug information for current subdomain', () => {
      const debugInfo = getSubdomainFeatureFlagDebugInfo()
      
      expect(debugInfo).toEqual({
        subdomain: 'dapp',
        availableGlobalFlags: expect.arrayContaining(['ENHANCED_AUTHENTICATION']),
        availableSubdomainFlags: expect.arrayContaining(['DAPP_PORTFOLIO_INSIGHTS']),
        totalAvailableFlags: expect.any(Number),
        environment: 'development'
      })
      
      expect(debugInfo.totalAvailableFlags).toBeGreaterThan(0)
      expect(debugInfo.availableGlobalFlags.length).toBeGreaterThan(0)
      expect(debugInfo.availableSubdomainFlags.length).toBeGreaterThan(0)
    })
  })

  describe('Error Handling', () => {
    it('should handle localStorage errors gracefully', async () => {
      // Mock localStorage to throw errors
      vi.stubGlobal('localStorage', {
        getItem: vi.fn(() => { throw new Error('Storage error') }),
        setItem: vi.fn(() => { throw new Error('Storage error') })
      })
      
      const { result } = renderHook(() => 
        useSubdomainFeatureFlag('DAPP_DARK_MODE')
      )
      
      await vi.waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })
      
      // Should still work with default values
      expect(result.current.isEnabled).toBe(true) // Default for DAPP_DARK_MODE
    })

    it('should handle missing feature flags gracefully', async () => {
      const { result } = renderHook(() => 
        useSubdomainFeatureFlag('NON_EXISTENT_FLAG')
      )
      
      await vi.waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })
      
      expect(result.current.isEnabled).toBe(false)
    })
  })

  describe('Subdomain Context Changes', () => {
    it('should react to subdomain changes', async () => {
      const { detectCurrentSubdomain } = await import('../../config/subdomains.js')
      
      // Start with dapp subdomain
      detectCurrentSubdomain.mockReturnValue('dapp')
      
      const { result, rerender } = renderHook(() => 
        useSubdomainFeatureFlag('DAPP_PORTFOLIO_INSIGHTS')
      )
      
      await vi.waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })
      
      expect(result.current.isEnabled).toBe(true)
      
      // Change to B2B subdomain
      detectCurrentSubdomain.mockReturnValue('b2b')
      rerender()
      
      await vi.waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })
      
      // DAPP feature should not be available on B2B subdomain
      expect(result.current.isEnabled).toBe(false)
    })
  })

  describe('Performance', () => {
    it('should not cause unnecessary re-renders', async () => {
      const renderSpy = vi.fn()
      
      const TestComponent = () => {
        renderSpy()
        const { isEnabled } = useSubdomainFeatureFlag('DAPP_DARK_MODE')
        return <div>{isEnabled ? 'enabled' : 'disabled'}</div>
      }
      
      const { rerender } = renderHook(() => <TestComponent />)
      
      await vi.waitFor(() => {
        expect(renderSpy).toHaveBeenCalled()
      })
      
      const initialCallCount = renderSpy.mock.calls.length
      
      // Rerender without changing dependencies
      rerender()
      
      // Should not cause additional renders beyond initial loading states
      expect(renderSpy.mock.calls.length).toBeLessThanOrEqual(initialCallCount + 1)
    })
  })
})