/**
 * Subdomain-Aware Feature Flag Hook
 * Integrates existing feature flag system with subdomain context
 */

import { useState, useEffect, useMemo } from 'react'
import { detectCurrentSubdomain } from '../config/subdomains.js'
import { isFeatureEnabled, getEnabledFeatures } from '../config/featureFlags.js'

// Subdomain-specific feature flag mappings
export const SUBDOMAIN_FEATURE_MAPPINGS = {
  www: [
    'ENHANCED_AUTHENTICATION',
    'SOCIAL_LOGIN_PROVIDERS', 
    'ADVANCED_ANALYTICS',
    'NEW_DASHBOARD_DESIGN'
  ],
  
  dapp: [
    'ENHANCED_AUTHENTICATION',
    'SOCIAL_LOGIN_PROVIDERS',
    'CRYPTO_WALLET_INTEGRATION',
    'DEFI_INVESTMENTS',
    'HIGH_FREQUENCY_TRADING',
    'NEW_DASHBOARD_DESIGN',
    'CATEGORIES_NAVIGATION',
    'DARK_MODE',
    'AI_FINANCIAL_ADVISOR',
    'ADVANCED_ANALYTICS',
    'DISABLE_TRADING',
    'DISABLE_WITHDRAWALS'
  ],
  
  b2b: [
    'ENHANCED_AUTHENTICATION',
    'SOCIAL_LOGIN_PROVIDERS',
    'ADVANCED_ANALYTICS',
    'AI_FINANCIAL_ADVISOR',
    'DARK_MODE'
  ],
  
  learn: [
    'ENHANCED_AUTHENTICATION',
    'SOCIAL_LOGIN_PROVIDERS',
    'ADVANCED_ANALYTICS',
    'DARK_MODE'
  ],
  
  docs: [
    'ADVANCED_ANALYTICS',
    'DARK_MODE'
  ],
  
  investor: [
    'ADVANCED_ANALYTICS',
    'DARK_MODE'
  ],
  
  partners: [
    'ENHANCED_AUTHENTICATION',
    'SOCIAL_LOGIN_PROVIDERS',
    'ADVANCED_ANALYTICS',
    'DARK_MODE'
  ]
}

// Additional subdomain-specific feature flags not in the main system
export const SUBDOMAIN_SPECIFIC_FLAGS = {
  // WWW Landing page features
  'LANDING_HERO_VIDEO': {
    subdomains: ['www'],
    defaultEnabled: true,
    description: 'Hero video background on landing page'
  },
  
  'LANDING_TESTIMONIALS': {
    subdomains: ['www'],
    defaultEnabled: true,
    description: 'Customer testimonials section'
  },
  
  'LANDING_LIVE_CHAT': {
    subdomains: ['www'],
    defaultEnabled: true,
    description: 'Live chat support widget'
  },
  
  'LANDING_A_B_TESTING': {
    subdomains: ['www'],
    defaultEnabled: false,
    description: 'A/B testing for landing page variants'
  },
  
  // DAPP specific features
  'DAPP_PORTFOLIO_INSIGHTS': {
    subdomains: ['dapp'],
    defaultEnabled: true,
    description: 'Advanced portfolio analytics and insights'
  },
  
  'DAPP_NOTIFICATIONS': {
    subdomains: ['dapp'],
    defaultEnabled: true,
    description: 'Real-time notifications for portfolio changes'
  },
  
  'DAPP_NFT_SUPPORT': {
    subdomains: ['dapp'],
    defaultEnabled: true,
    description: 'NFT portfolio tracking and management'
  },
  
  // B2B specific features
  'B2B_MULTI_ENTITY': {
    subdomains: ['b2b'],
    defaultEnabled: true,
    description: 'Multi-entity business management'
  },
  
  'B2B_TEAM_COLLABORATION': {
    subdomains: ['b2b'],
    defaultEnabled: true,
    description: 'Team collaboration and permissions'
  },
  
  'B2B_ADVANCED_REPORTING': {
    subdomains: ['b2b'],
    defaultEnabled: true,
    description: 'Advanced business reporting and analytics'
  },
  
  'B2B_API_ACCESS': {
    subdomains: ['b2b'],
    defaultEnabled: true,
    description: 'Full API access for integrations'
  },
  
  'B2B_WHITE_LABELING': {
    subdomains: ['b2b'],
    defaultEnabled: false,
    description: 'White-label solution customization'
  },
  
  // LEARN specific features
  'LEARN_INTERACTIVE_COURSES': {
    subdomains: ['learn'],
    defaultEnabled: true,
    description: 'Interactive learning modules and quizzes'
  },
  
  'LEARN_VIDEO_STREAMING': {
    subdomains: ['learn'],
    defaultEnabled: true,
    description: 'Video course streaming and playback'
  },
  
  'LEARN_PROGRESS_TRACKING': {
    subdomains: ['learn'],
    defaultEnabled: true,
    description: 'Learning progress and completion tracking'
  },
  
  'LEARN_CERTIFICATES': {
    subdomains: ['learn'],
    defaultEnabled: true,
    description: 'Course completion certificates'
  },
  
  'LEARN_GAMIFICATION': {
    subdomains: ['learn'],
    defaultEnabled: true,
    description: 'Gamification elements and achievements'
  },
  
  'LEARN_COMMUNITY_FEATURES': {
    subdomains: ['learn'],
    defaultEnabled: false,
    description: 'Community discussions and peer learning'
  },
  
  // DOCS specific features
  'DOCS_API_PLAYGROUND': {
    subdomains: ['docs'],
    defaultEnabled: true,
    description: 'Interactive API testing playground'
  },
  
  'DOCS_CODE_GENERATION': {
    subdomains: ['docs'],
    defaultEnabled: true,
    description: 'Automatic code example generation'
  },
  
  'DOCS_INTERACTIVE_EXAMPLES': {
    subdomains: ['docs'],
    defaultEnabled: true,
    description: 'Interactive code examples and demos'
  },
  
  'DOCS_SEARCH_AI': {
    subdomains: ['docs'],
    defaultEnabled: false,
    description: 'AI-powered documentation search'
  },
  
  'DOCS_FEEDBACK_SYSTEM': {
    subdomains: ['docs'],
    defaultEnabled: true,
    description: 'Documentation feedback and improvement system'
  },
  
  // INVESTOR specific features
  'INVESTOR_REAL_TIME_METRICS': {
    subdomains: ['investor'],
    defaultEnabled: true,
    description: 'Real-time financial metrics and KPIs'
  },
  
  'INVESTOR_ADVANCED_CHARTS': {
    subdomains: ['investor'],
    defaultEnabled: true,
    description: 'Advanced financial charts and visualizations'
  },
  
  'INVESTOR_ESG_REPORTING': {
    subdomains: ['investor'],
    defaultEnabled: true,
    description: 'ESG (Environmental, Social, Governance) reporting'
  },
  
  'INVESTOR_FINANCIAL_MODELING': {
    subdomains: ['investor'],
    defaultEnabled: false,
    description: 'Interactive financial modeling tools'
  },
  
  // PARTNERS specific features
  'PARTNERS_APPLICATION_PORTAL': {
    subdomains: ['partners'],
    defaultEnabled: true,
    description: 'Partner application and onboarding portal'
  },
  
  'PARTNERS_RESOURCE_CENTER': {
    subdomains: ['partners'],
    defaultEnabled: true,
    description: 'Partner resources and documentation'
  },
  
  'PARTNERS_MARKETING_TOOLS': {
    subdomains: ['partners'],
    defaultEnabled: true,
    description: 'Marketing materials and co-branding tools'
  },
  
  'PARTNERS_COMMISSION_TRACKING': {
    subdomains: ['partners'],
    defaultEnabled: false,
    description: 'Commission tracking and analytics'
  }
}

/**
 * Hook to check if a feature flag is enabled for the current subdomain
 */
export const useSubdomainFeatureFlag = (flagName, userContext = {}) => {
  const [isEnabled, setIsEnabled] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const currentSubdomain = detectCurrentSubdomain()
  
  useEffect(() => {
    const checkFeatureFlag = async () => {
      setIsLoading(true)
      
      try {
        let enabled = false
        
        // Check if it's a global feature flag
        if (Object.keys(SUBDOMAIN_FEATURE_MAPPINGS).some(subdomain => 
          SUBDOMAIN_FEATURE_MAPPINGS[subdomain].includes(flagName)
        )) {
          // Check if the flag is available for current subdomain
          const availableFlags = SUBDOMAIN_FEATURE_MAPPINGS[currentSubdomain] || []
          if (availableFlags.includes(flagName)) {
            enabled = isFeatureEnabled(flagName, userContext)
          }
        }
        // Check subdomain-specific flags
        else if (SUBDOMAIN_SPECIFIC_FLAGS[flagName]) {
          const flag = SUBDOMAIN_SPECIFIC_FLAGS[flagName]
          if (flag.subdomains.includes(currentSubdomain)) {
            // For now, use default value. In production, this could integrate with remote config
            enabled = flag.defaultEnabled
            
            // Check for local overrides in development
            if (process.env.NODE_ENV === 'development') {
              const override = localStorage.getItem(`subdomain_feature_${flagName}`)
              if (override !== null) {
                enabled = override === 'true'
              }
            }
          }
        }
        
        setIsEnabled(enabled)
      } catch (error) {
        console.error(`Error checking feature flag ${flagName}:`, error)
        setIsEnabled(false)
      } finally {
        setIsLoading(false)
      }
    }
    
    checkFeatureFlag()
  }, [flagName, currentSubdomain, userContext])
  
  return { isEnabled, isLoading }
}

/**
 * Hook to get all enabled features for the current subdomain
 */
export const useSubdomainEnabledFeatures = (userContext = {}) => {
  const [enabledFeatures, setEnabledFeatures] = useState({})
  const [isLoading, setIsLoading] = useState(true)
  const currentSubdomain = detectCurrentSubdomain()
  
  useEffect(() => {
    const loadEnabledFeatures = async () => {
      setIsLoading(true)
      
      try {
        const features = {}
        
        // Get global features available for this subdomain
        const availableGlobalFlags = SUBDOMAIN_FEATURE_MAPPINGS[currentSubdomain] || []
        const globalFeatures = getEnabledFeatures(userContext)
        
        availableGlobalFlags.forEach(flagName => {
          features[flagName] = globalFeatures[flagName] || false
        })
        
        // Get subdomain-specific features
        Object.entries(SUBDOMAIN_SPECIFIC_FLAGS).forEach(([flagName, flag]) => {
          if (flag.subdomains.includes(currentSubdomain)) {
            features[flagName] = flag.defaultEnabled
            
            // Check for local overrides in development
            if (process.env.NODE_ENV === 'development') {
              const override = localStorage.getItem(`subdomain_feature_${flagName}`)
              if (override !== null) {
                features[flagName] = override === 'true'
              }
            }
          }
        })
        
        setEnabledFeatures(features)
      } catch (error) {
        console.error('Error loading enabled features:', error)
        setEnabledFeatures({})
      } finally {
        setIsLoading(false)
      }
    }
    
    loadEnabledFeatures()
  }, [currentSubdomain, userContext])
  
  return { enabledFeatures, isLoading }
}

/**
 * Hook for feature flag conditional rendering
 */
export const useSubdomainFeatureGate = (flagName, userContext = {}) => {
  const { isEnabled, isLoading } = useSubdomainFeatureFlag(flagName, userContext)
  
  return useMemo(() => ({
    isEnabled,
    isLoading,
    FeatureGate: ({ children, fallback = null }) => {
      if (isLoading) return null
      return isEnabled ? children : fallback
    }
  }), [isEnabled, isLoading])
}

/**
 * Development utility to toggle subdomain-specific feature flags
 */
export const toggleSubdomainFeatureFlag = (flagName, enabled) => {
  if (process.env.NODE_ENV !== 'development') {
    console.warn('Feature flag toggling only available in development')
    return false
  }
  
  try {
    localStorage.setItem(`subdomain_feature_${flagName}`, enabled.toString())
    
    // Dispatch custom event to trigger re-evaluation
    window.dispatchEvent(new CustomEvent('subdomainFeatureFlagChanged', {
      detail: { flagName, enabled }
    }))
    
    return true
  } catch (error) {
    console.error('Failed to toggle feature flag:', error)
    return false
  }
}

/**
 * Get debug information about current subdomain feature flags
 */
export const getSubdomainFeatureFlagDebugInfo = () => {
  const currentSubdomain = detectCurrentSubdomain()
  const availableGlobalFlags = SUBDOMAIN_FEATURE_MAPPINGS[currentSubdomain] || []
  const availableSubdomainFlags = Object.entries(SUBDOMAIN_SPECIFIC_FLAGS)
    .filter(([_, flag]) => flag.subdomains.includes(currentSubdomain))
    .map(([flagName]) => flagName)
  
  return {
    subdomain: currentSubdomain,
    availableGlobalFlags,
    availableSubdomainFlags,
    totalAvailableFlags: availableGlobalFlags.length + availableSubdomainFlags.length,
    environment: process.env.NODE_ENV || 'development'
  }
}

export default {
  useSubdomainFeatureFlag,
  useSubdomainEnabledFeatures,
  useSubdomainFeatureGate,
  toggleSubdomainFeatureFlag,
  getSubdomainFeatureFlagDebugInfo,
  SUBDOMAIN_FEATURE_MAPPINGS,
  SUBDOMAIN_SPECIFIC_FLAGS
}