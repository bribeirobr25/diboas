#!/usr/bin/env node

/**
 * Feature Flag Listing Script
 * Lists all feature flags and their current status
 * Now includes subdomain-specific feature flags
 */

import { featureFlagManager } from '../src/config/featureFlags.js'
import { getEnvironmentInfo } from '../src/config/environments.js'
import { SUBDOMAIN_SPECIFIC_FLAGS, SUBDOMAIN_FEATURE_MAPPINGS } from '../src/hooks/useSubdomainFeatureFlags.js'

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
}

function colorize(text, color) {
  return `${colors[color]}${text}${colors.reset}`
}

function printHeader() {
  const envInfo = getEnvironmentInfo()
  console.log(colorize('\n🎛️  diBoaS Feature Flags', 'cyan'))
  console.log(colorize('=' * 50, 'cyan'))
  console.log(`Environment: ${colorize(envInfo.environment, 'bright')}`)
  console.log(`Region: ${colorize(envInfo.region, 'bright')}`)
}

function printFeatureFlags() {
  console.log(colorize('\n📋 Feature Flag Status:', 'blue'))
  
  // Mock user context for testing
  const userContext = {
    userId: 'demo_user_123',
    segment: 'beta_users',
    region: getEnvironmentInfo().region
  }
  
  const features = featureFlagManager.getEnabledFeatures(userContext)
  
  // Group features by category
  const categories = {
    'Authentication & Security': [
      'ENHANCED_AUTHENTICATION',
      'SOCIAL_LOGIN_PROVIDERS'
    ],
    'Financial Features': [
      'CRYPTO_WALLET_INTEGRATION',
      'DEFI_INVESTMENTS',
      'HIGH_FREQUENCY_TRADING'
    ],
    'UI/UX Features': [
      'NEW_DASHBOARD_DESIGN',
      'DARK_MODE'
    ],
    'Experimental': [
      'AI_FINANCIAL_ADVISOR'
    ],
    'Analytics & Monitoring': [
      'ADVANCED_ANALYTICS'
    ],
    'Emergency Controls': [
      'DISABLE_TRADING',
      'DISABLE_WITHDRAWALS'
    ]
  }
  
  Object.entries(categories).forEach(([category, flagNames]) => {
    console.log(colorize(`\n  ${category}:`, 'magenta'))
    
    flagNames.forEach(flagName => {
      const enabled = features[flagName]
      const flagInfo = featureFlagManager.getFeatureFlagInfo(flagName)
      
      if (flagInfo) {
        const status = enabled ? colorize('ON', 'green') : colorize('OFF', 'red')
        const name = flagInfo.name
        const type = colorize(`[${flagInfo.type}]`, 'yellow')
        
        console.log(`    ${status} ${name} ${type}`)
        
        if (flagInfo.description) {
          console.log(colorize(`         ${flagInfo.description}`, 'reset'))
        }
      }
    })
  })
}

function printStatistics() {
  const userContext = {
    userId: 'demo_user_123',
    segment: 'beta_users',
    region: getEnvironmentInfo().region
  }
  
  const features = featureFlagManager.getEnabledFeatures(userContext)
  const totalFeatures = Object.keys(features).length
  const enabledFeatures = Object.values(features).filter(Boolean).length
  const percentage = Math.round((enabledFeatures / totalFeatures) * 100)
  
  console.log(colorize('\n📊 Statistics:', 'blue'))
  console.log(`Total Features: ${colorize(totalFeatures, 'bright')}`)
  console.log(`Enabled Features: ${colorize(enabledFeatures, 'green')}`)
  console.log(`Disabled Features: ${colorize(totalFeatures - enabledFeatures, 'red')}`)
  console.log(`Enabled Percentage: ${colorize(`${percentage}%`, 'bright')}`)
}

function printUsageExamples() {
  console.log(colorize('\n💻 Usage Examples:', 'blue'))
  console.log('JavaScript:')
  console.log(colorize('  import { useFeatureFlag } from "./hooks/useFeatureFlags.js"', 'cyan'))
  console.log(colorize('  const isEnabled = useFeatureFlag("CRYPTO_WALLET_INTEGRATION")', 'cyan'))
  console.log('')
  console.log('Feature Flag Toggle:')
  console.log(colorize('  pnpm feature-flags:toggle CRYPTO_WALLET_INTEGRATION', 'cyan'))
  console.log('')
  console.log('Environment Validation:')
  console.log(colorize('  pnpm env:validate', 'cyan'))
}

function printSubdomainFeatures() {
  console.log(colorize('\n🏠 Subdomain-Specific Features:', 'blue'))
  
  const subdomains = ['www', 'dapp', 'b2b', 'learn', 'docs', 'investor', 'partners']
  const subdomainEmojis = {
    www: '🏠',
    dapp: '💼', 
    b2b: '🏢',
    learn: '🎓',
    docs: '📚',
    investor: '📈',
    partners: '🤝'
  }
  
  subdomains.forEach(subdomain => {
    const emoji = subdomainEmojis[subdomain] || '🌐'
    console.log(colorize(`\n  ${emoji} ${subdomain.toUpperCase()} Subdomain:`, 'magenta'))
    
    // Show global features available for this subdomain
    const globalFeatures = SUBDOMAIN_FEATURE_MAPPINGS[subdomain] || []
    if (globalFeatures.length > 0) {
      console.log(colorize('    Global Features:', 'cyan'))
      globalFeatures.forEach(feature => {
        console.log(`      • ${feature}`)
      })
    }
    
    // Show subdomain-specific features
    const specificFeatures = Object.entries(SUBDOMAIN_SPECIFIC_FLAGS)
      .filter(([_, flag]) => flag.subdomains.includes(subdomain))
      .map(([flagName, flag]) => ({ flagName, ...flag }))
    
    if (specificFeatures.length > 0) {
      console.log(colorize('    Specific Features:', 'cyan'))
      specificFeatures.forEach(feature => {
        const status = feature.defaultEnabled ? colorize('ON', 'green') : colorize('OFF', 'red')
        console.log(`      ${status} ${feature.flagName}`)
        console.log(colorize(`           ${feature.description}`, 'reset'))
      })
    }
    
    if (globalFeatures.length === 0 && specificFeatures.length === 0) {
      console.log(colorize('    No specific features configured', 'yellow'))
    }
  })
}

function printSubdomainStatistics() {
  console.log(colorize('\n📊 Subdomain Statistics:', 'blue'))
  
  const subdomains = ['www', 'dapp', 'b2b', 'learn', 'docs', 'investor', 'partners']
  
  subdomains.forEach(subdomain => {
    const globalCount = (SUBDOMAIN_FEATURE_MAPPINGS[subdomain] || []).length
    const specificCount = Object.entries(SUBDOMAIN_SPECIFIC_FLAGS)
      .filter(([_, flag]) => flag.subdomains.includes(subdomain)).length
    const total = globalCount + specificCount
    
    console.log(`  ${subdomain.toUpperCase()}: ${colorize(total, 'bright')} features (${globalCount} global + ${specificCount} specific)`)
  })
  
  const totalSubdomainFeatures = Object.keys(SUBDOMAIN_SPECIFIC_FLAGS).length
  console.log(`\nTotal Subdomain-Specific Features: ${colorize(totalSubdomainFeatures, 'bright')}`)
}

function main() {
  const args = process.argv.slice(2)
  const showSubdomains = args.includes('--subdomain') || args.includes('-s')
  const showGlobalOnly = args.includes('--global') || args.includes('-g')
  
  if (args.includes('--help') || args.includes('-h')) {
    console.log(colorize('\n🎛️  Feature Flag Listing Tool', 'cyan'))
    console.log('\nUsage: npm run feature-flags:list [options]')
    console.log('\nOptions:')
    console.log('  -s, --subdomain    Show subdomain-specific features only')
    console.log('  -g, --global       Show global features only')
    console.log('  -h, --help         Show this help message')
    console.log('\nExamples:')
    console.log('  npm run feature-flags:list                # Show all features')
    console.log('  npm run feature-flags:list --global       # Global features only')
    console.log('  npm run feature-flags:list --subdomain    # Subdomain features only')
    return
  }
  
  try {
    printHeader()
    
    if (showSubdomains) {
      printSubdomainFeatures()
      printSubdomainStatistics()
    } else if (showGlobalOnly) {
      printFeatureFlags()
      printStatistics()
    } else {
      printFeatureFlags()
      printStatistics()
      printSubdomainFeatures()
      printSubdomainStatistics()
    }
    
    printUsageExamples()
    
    console.log(colorize('\n✨ Feature flag listing complete!\n', 'green'))
    
  } catch (error) {
    console.error(colorize(`\n❌ Failed to list features: ${error.message}\n`, 'red'))
    process.exit(1)
  }
}

main()