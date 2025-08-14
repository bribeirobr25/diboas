/**
 * Comprehensive Subdomain Configuration Tests
 * Tests all aspects of the subdomain architecture
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  SUBDOMAINS,
  detectCurrentSubdomain,
  getDomainConfig,
  buildSubdomainUrl,
  navigateToSubdomain,
  isOnSubdomain,
  getSubdomainSecurityPolicy,
  getSubdomainPerformanceConfig,
  getRouteForSubdomain,
  isRouteValidForSubdomain,
  initializeSubdomainConfig
} from '../subdomains.js'

describe('Subdomain Configuration', () => {
  let mockWindow

  beforeEach(() => {
    // Mock window object
    mockWindow = {
      location: {
        hostname: 'diboas.com',
        pathname: '/',
        href: 'https://diboas.com/'
      }
    }
    
    vi.stubGlobal('window', mockWindow)
    vi.stubGlobal('document', {
      head: { appendChild: vi.fn() },
      createElement: vi.fn(() => ({ setAttribute: vi.fn() })),
      querySelector: vi.fn()
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('Subdomain Constants', () => {
    it('should have all required subdomain constants', () => {
      expect(SUBDOMAINS.WWW).toBe('www')
      expect(SUBDOMAINS.DAPP).toBe('dapp')
      expect(SUBDOMAINS.B2B).toBe('b2b')
      expect(SUBDOMAINS.API).toBe('api')
      expect(SUBDOMAINS.DOCS).toBe('docs')
      expect(SUBDOMAINS.LEARN).toBe('learn')
      expect(SUBDOMAINS.INVESTOR).toBe('investor')
      expect(SUBDOMAINS.PARTNERS).toBe('partners')
      expect(SUBDOMAINS.CDN).toBe('cdn')
      expect(SUBDOMAINS.WS).toBe('ws')
      expect(SUBDOMAINS.ADMIN).toBe('admin')
    })

    it('should have unique subdomain values', () => {
      const subdomainValues = Object.values(SUBDOMAINS)
      const uniqueValues = new Set(subdomainValues)
      expect(uniqueValues.size).toBe(subdomainValues.length)
    })
  })

  describe('Subdomain Detection', () => {
    it('should detect WWW subdomain from main domain', () => {
      mockWindow.location.hostname = 'diboas.com'
      expect(detectCurrentSubdomain()).toBe(SUBDOMAINS.WWW)
    })

    it('should detect WWW subdomain from www prefix', () => {
      mockWindow.location.hostname = 'www.diboas.com'
      expect(detectCurrentSubdomain()).toBe(SUBDOMAINS.WWW)
    })

    it('should detect DAPP subdomain', () => {
      mockWindow.location.hostname = 'dapp.diboas.com'
      expect(detectCurrentSubdomain()).toBe(SUBDOMAINS.DAPP)
    })

    it('should detect B2B subdomain', () => {
      mockWindow.location.hostname = 'b2b.diboas.com'
      expect(detectCurrentSubdomain()).toBe(SUBDOMAINS.B2B)
    })

    it('should detect DOCS subdomain', () => {
      mockWindow.location.hostname = 'docs.diboas.com'
      expect(detectCurrentSubdomain()).toBe(SUBDOMAINS.DOCS)
    })

    it('should detect LEARN subdomain', () => {
      mockWindow.location.hostname = 'learn.diboas.com'
      expect(detectCurrentSubdomain()).toBe(SUBDOMAINS.LEARN)
    })

    it('should detect INVESTOR subdomain', () => {
      mockWindow.location.hostname = 'investor.diboas.com'
      expect(detectCurrentSubdomain()).toBe(SUBDOMAINS.INVESTOR)
    })

    it('should detect PARTNERS subdomain', () => {
      mockWindow.location.hostname = 'partners.diboas.com'
      expect(detectCurrentSubdomain()).toBe(SUBDOMAINS.PARTNERS)
    })

    it('should fallback to WWW for unknown subdomains', () => {
      mockWindow.location.hostname = 'unknown.diboas.com'
      expect(detectCurrentSubdomain()).toBe(SUBDOMAINS.WWW)
    })

    it('should handle development environment', () => {
      vi.stubEnv('NODE_ENV', 'development')
      mockWindow.location.hostname = 'localhost'
      mockWindow.location.pathname = '/auth'
      expect(detectCurrentSubdomain()).toBe(SUBDOMAINS.WWW)
    })

    it('should default to DAPP in development for app paths', () => {
      vi.stubEnv('NODE_ENV', 'development')
      mockWindow.location.hostname = 'localhost'
      mockWindow.location.pathname = '/category/banking'
      expect(detectCurrentSubdomain()).toBe(SUBDOMAINS.DAPP)
    })

    it('should handle SSR environment', () => {
      vi.stubGlobal('window', undefined)
      expect(detectCurrentSubdomain()).toBe(SUBDOMAINS.DAPP)
    })
  })

  describe('Domain Configuration', () => {
    it('should return development config in development', () => {
      const config = getDomainConfig('development')
      expect(config.baseDomain).toBe('localhost')
      expect(config.protocol).toBe('http')
      expect(config.port).toBe(5173)
    })

    it('should return staging config for staging', () => {
      const config = getDomainConfig('staging')
      expect(config.baseDomain).toBe('staging.diboas.com')
      expect(config.protocol).toBe('https')
      expect(config.subdomains[SUBDOMAINS.DAPP]).toBe('dapp.staging.diboas.com')
    })

    it('should return production config for production', () => {
      const config = getDomainConfig('production')
      expect(config.baseDomain).toBe('diboas.com')
      expect(config.protocol).toBe('https')
      expect(config.subdomains[SUBDOMAINS.DAPP]).toBe('dapp.diboas.com')
    })

    it('should fallback to development for unknown environment', () => {
      const config = getDomainConfig('unknown')
      expect(config.baseDomain).toBe('localhost')
    })

    it('should have all subdomains configured', () => {
      const config = getDomainConfig('production')
      expect(config.subdomains).toHaveProperty(SUBDOMAINS.WWW)
      expect(config.subdomains).toHaveProperty(SUBDOMAINS.DAPP)
      expect(config.subdomains).toHaveProperty(SUBDOMAINS.B2B)
      expect(config.subdomains).toHaveProperty(SUBDOMAINS.DOCS)
      expect(config.subdomains).toHaveProperty(SUBDOMAINS.LEARN)
      expect(config.subdomains).toHaveProperty(SUBDOMAINS.INVESTOR)
      expect(config.subdomains).toHaveProperty(SUBDOMAINS.PARTNERS)
    })
  })

  describe('URL Building', () => {
    it('should build production URLs correctly', () => {
      const url = buildSubdomainUrl(SUBDOMAINS.DAPP, '/dashboard', 'production')
      expect(url).toBe('https://dapp.diboas.com/dashboard')
    })

    it('should build staging URLs correctly', () => {
      const url = buildSubdomainUrl(SUBDOMAINS.B2B, '/pricing', 'staging')
      expect(url).toBe('https://b2b.staging.diboas.com/pricing')
    })

    it('should build development URLs correctly', () => {
      const url = buildSubdomainUrl(SUBDOMAINS.DAPP, '/account', 'development')
      expect(url).toBe('http://localhost:5174/account')
    })

    it('should handle empty paths', () => {
      const url = buildSubdomainUrl(SUBDOMAINS.WWW, '', 'production')
      expect(url).toBe('https://diboas.com/')
    })

    it('should handle paths without leading slash', () => {
      const url = buildSubdomainUrl(SUBDOMAINS.DOCS, 'api/reference', 'production')
      expect(url).toBe('https://docs.diboas.com/api/reference')
    })

    it('should fallback for unknown subdomains', () => {
      const url = buildSubdomainUrl('unknown', '/test', 'production')
      expect(url).toBe('https://dapp.diboas.com/test')
    })
  })

  describe('Security Policies', () => {
    it('should have security policy for WWW subdomain', () => {
      const policy = getSubdomainSecurityPolicy(SUBDOMAINS.WWW)
      expect(policy).toHaveProperty('csp')
      expect(policy).toHaveProperty('hsts')
      expect(policy).toHaveProperty('referrerPolicy')
      expect(policy.csp).toHaveProperty('default-src')
    })

    it('should have stricter security for DAPP subdomain', () => {
      const dappPolicy = getSubdomainSecurityPolicy(SUBDOMAINS.DAPP)
      const wwwPolicy = getSubdomainSecurityPolicy(SUBDOMAINS.WWW)
      
      expect(dappPolicy.referrerPolicy).toBe('same-origin')
      expect(dappPolicy.frameOptions).toBe('DENY')
      expect(dappPolicy).toHaveProperty('xContentTypeOptions')
    })

    it('should have appropriate API security policy', () => {
      const policy = getSubdomainSecurityPolicy(SUBDOMAINS.API)
      expect(policy.csp['default-src']).toEqual(["'none'"])
      expect(policy.referrerPolicy).toBe('no-referrer')
    })

    it('should allow video embeds in LEARN subdomain', () => {
      const policy = getSubdomainSecurityPolicy(SUBDOMAINS.LEARN)
      expect(policy.csp['frame-src']).toContain('https://www.youtube.com')
      expect(policy.csp['frame-src']).toContain('https://player.vimeo.com')
    })

    it('should fallback to DAPP policy for unknown subdomains', () => {
      const unknownPolicy = getSubdomainSecurityPolicy('unknown')
      const dappPolicy = getSubdomainSecurityPolicy(SUBDOMAINS.DAPP)
      expect(unknownPolicy).toEqual(dappPolicy)
    })
  })

  describe('Performance Configuration', () => {
    it('should have performance config for all subdomains', () => {
      const config = getSubdomainPerformanceConfig(SUBDOMAINS.DAPP)
      expect(config).toHaveProperty('cacheStrategy')
      expect(config).toHaveProperty('serviceWorkerEnabled')
      expect(config).toHaveProperty('compressionEnabled')
      expect(config).toHaveProperty('performanceBudget')
    })

    it('should have different cache strategies per subdomain', () => {
      const wwwConfig = getSubdomainPerformanceConfig(SUBDOMAINS.WWW)
      const dappConfig = getSubdomainPerformanceConfig(SUBDOMAINS.DAPP)
      const docsConfig = getSubdomainPerformanceConfig(SUBDOMAINS.DOCS)
      
      expect(wwwConfig.cacheStrategy).toBe('marketing')
      expect(dappConfig.cacheStrategy).toBe('aggressive')
      expect(docsConfig.cacheStrategy).toBe('documentation')
    })

    it('should have appropriate performance budgets', () => {
      const dappConfig = getSubdomainPerformanceConfig(SUBDOMAINS.DAPP)
      expect(dappConfig.performanceBudget.initialBundle).toBe('300KB')
      
      const docsConfig = getSubdomainPerformanceConfig(SUBDOMAINS.DOCS)
      expect(docsConfig.performanceBudget.initialBundle).toBe('200KB')
    })
  })

  describe('Route Validation', () => {
    it('should validate routes for WWW subdomain', () => {
      expect(isRouteValidForSubdomain('/', SUBDOMAINS.WWW)).toBe(true)
      expect(isRouteValidForSubdomain('/auth', SUBDOMAINS.WWW)).toBe(true)
      expect(isRouteValidForSubdomain('/pricing', SUBDOMAINS.WWW)).toBe(true)
      expect(isRouteValidForSubdomain('/category/banking', SUBDOMAINS.WWW)).toBe(false)
    })

    it('should validate routes for DAPP subdomain', () => {
      expect(isRouteValidForSubdomain('/', SUBDOMAINS.DAPP)).toBe(true)
      expect(isRouteValidForSubdomain('/account', SUBDOMAINS.DAPP)).toBe(true)
      expect(isRouteValidForSubdomain('/category/banking', SUBDOMAINS.DAPP)).toBe(true)
      expect(isRouteValidForSubdomain('/category/investment/buy', SUBDOMAINS.DAPP)).toBe(true)
      expect(isRouteValidForSubdomain('/docs/api', SUBDOMAINS.DAPP)).toBe(false)
    })

    it('should validate routes for DOCS subdomain', () => {
      expect(isRouteValidForSubdomain('/', SUBDOMAINS.DOCS)).toBe(true)
      expect(isRouteValidForSubdomain('/api/reference', SUBDOMAINS.DOCS)).toBe(true)
      expect(isRouteValidForSubdomain('/guides/getting-started', SUBDOMAINS.DOCS)).toBe(true)
      expect(isRouteValidForSubdomain('/category/banking', SUBDOMAINS.DOCS)).toBe(false)
    })

    it('should validate wildcard routes', () => {
      expect(isRouteValidForSubdomain('/category/banking/add', SUBDOMAINS.DAPP)).toBe(true)
      expect(isRouteValidForSubdomain('/api/v1/users', SUBDOMAINS.DOCS)).toBe(true)
      expect(isRouteValidForSubdomain('/learn/basics/budgeting', SUBDOMAINS.LEARN)).toBe(true)
    })
  })

  describe('Subdomain Initialization', () => {
    it('should initialize subdomain configuration', () => {
      const result = initializeSubdomainConfig()
      expect(result).toHaveProperty('subdomain')
      expect(result).toHaveProperty('security')
      expect(result).toHaveProperty('performance')
    })

    it('should set meta tags during initialization', () => {
      const mockAddMetaTag = vi.fn()
      vi.stubGlobal('document', {
        querySelector: vi.fn(() => null),
        createElement: vi.fn(() => ({ setAttribute: vi.fn() })),
        head: { appendChild: mockAddMetaTag }
      })

      initializeSubdomainConfig()
      
      // Should have attempted to add meta tags
      expect(mockAddMetaTag).toHaveBeenCalled()
    })
  })

  describe('Regional Domain Support', () => {
    it('should build regional URLs correctly', () => {
      const url = buildSubdomainUrl(SUBDOMAINS.DAPP, '/dashboard', 'production', 'eu-west-1')
      expect(url).toBe('https://dapp-eu.diboas.com/dashboard')
    })

    it('should handle Asia region', () => {
      const url = buildSubdomainUrl(SUBDOMAINS.API, '/v1/users', 'production', 'ap-southeast-1')
      expect(url).toBe('https://api-asia.diboas.com/v1/users')
    })

    it('should fallback to primary region for unknown regions', () => {
      const url = buildSubdomainUrl(SUBDOMAINS.WWW, '/', 'production', 'unknown-region')
      expect(url).toBe('https://diboas.com/')
    })
  })

  describe('Navigation Helpers', () => {
    it('should detect current subdomain correctly', () => {
      mockWindow.location.hostname = 'dapp.diboas.com'
      expect(isOnSubdomain(SUBDOMAINS.DAPP)).toBe(true)
      expect(isOnSubdomain(SUBDOMAINS.WWW)).toBe(false)
    })

    it('should navigate to subdomain', () => {
      const mockAssign = vi.fn()
      vi.stubGlobal('window', {
        ...mockWindow,
        location: { ...mockWindow.location, href: '', replace: vi.fn() }
      })
      
      // Mock window.location.href setter
      Object.defineProperty(window.location, 'href', {
        set: mockAssign,
        configurable: true
      })
      
      navigateToSubdomain(SUBDOMAINS.B2B, '/pricing')
      expect(mockAssign).toHaveBeenCalledWith(expect.stringContaining('b2b.diboas.com/pricing'))
    })
  })

  describe('Error Handling', () => {
    it('should handle missing window gracefully', () => {
      vi.stubGlobal('window', undefined)
      expect(() => detectCurrentSubdomain()).not.toThrow()
      expect(() => buildSubdomainUrl(SUBDOMAINS.WWW)).not.toThrow()
    })

    it('should handle malformed hostnames', () => {
      mockWindow.location.hostname = 'invalid..domain'
      expect(() => detectCurrentSubdomain()).not.toThrow()
      expect(detectCurrentSubdomain()).toBe(SUBDOMAINS.WWW)
    })

    it('should handle empty paths in URL building', () => {
      const url = buildSubdomainUrl(SUBDOMAINS.DAPP, null, 'production')
      expect(url).toBe('https://dapp.diboas.com/')
    })
  })
})