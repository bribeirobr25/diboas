#!/usr/bin/env node

/**
 * Feature Flag Management Script
 * Allows toggling feature flags from command line for development and testing
 */

import fs from 'fs/promises'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Import feature flag configurations
const featureFlagsPath = path.join(__dirname, '../src/config/featureFlags.js')
const subdomainFlagsPath = path.join(__dirname, '../src/hooks/useSubdomainFeatureFlags.js')

async function main() {
  const args = process.argv.slice(2)
  
  if (args.length === 0) {
    showHelp()
    return
  }
  
  const command = args[0]
  
  switch (command) {
    case 'list':
      await listFeatureFlags()
      break
      
    case 'subdomain':
      await listSubdomainFlags()
      break
      
    case 'toggle':
      if (args.length < 3) {
        console.error('Usage: npm run feature-flags:toggle toggle <flag-name> <true|false> [subdomain]')
        process.exit(1)
      }
      await toggleFlag(args[1], args[2], args[3])
      break
      
    case 'status':
      if (args.length < 2) {
        console.error('Usage: npm run feature-flags:toggle status <flag-name> [subdomain]')
        process.exit(1)
      }
      await getFlagStatus(args[1], args[2])
      break
      
    case 'reset':
      await resetAllFlags()
      break
      
    default:
      console.error(`Unknown command: ${command}`)
      showHelp()
      process.exit(1)
  }
}

function showHelp() {
  console.log(`
🚩 Feature Flag Management

Usage: npm run feature-flags:toggle <command> [options]

Commands:
  list                           List all global feature flags
  subdomain                      List all subdomain-specific feature flags
  toggle <flag> <true|false> [subdomain]  Toggle a feature flag
  status <flag> [subdomain]      Get status of a feature flag
  reset                          Reset all development overrides

Examples:
  npm run feature-flags:toggle list
  npm run feature-flags:toggle subdomain
  npm run feature-flags:toggle toggle DARK_MODE true
  npm run feature-flags:toggle toggle DAPP_NOTIFICATIONS false dapp
  npm run feature-flags:toggle status CRYPTO_WALLET_INTEGRATION
  npm run feature-flags:toggle reset

Note: Flag toggling only works in development environment.
`)
}

async function listFeatureFlags() {
  console.log('🌐 Global Feature Flags:\n')
  
  try {
    // Read and parse the feature flags file
    const content = await fs.readFile(featureFlagsPath, 'utf8')
    
    // Extract flag definitions using regex (simplified approach)
    const flagMatches = content.matchAll(/(\w+):\s*{[^}]*name:\s*'([^']+)'[^}]*description:\s*'([^']+)'/g)
    
    for (const match of flagMatches) {
      const [, flagName, name, description] = match
      console.log(`  ${flagName}`)
      console.log(`    Name: ${name}`)
      console.log(`    Description: ${description}`)
      console.log('')
    }
  } catch (error) {
    console.error('Error reading global feature flags:', error.message)
  }
}

async function listSubdomainFlags() {
  console.log('🏠 Subdomain-Specific Feature Flags:\n')
  
  try {
    const content = await fs.readFile(subdomainFlagsPath, 'utf8')
    
    // Extract subdomain flags (simplified regex approach)
    const flagMatches = content.matchAll(/'(\w+)':\s*{[^}]*subdomains:\s*\[([^\]]+)\][^}]*description:\s*'([^']+)'/g)
    
    const flagsBySubdomain = {}
    
    for (const match of flagMatches) {
      const [, flagName, subdomainsStr, description] = match
      const subdomains = subdomainsStr.split(',').map(s => s.trim().replace(/'/g, ''))
      
      subdomains.forEach(subdomain => {
        if (!flagsBySubdomain[subdomain]) {
          flagsBySubdomain[subdomain] = []
        }
        flagsBySubdomain[subdomain].push({ flagName, description })
      })
    }
    
    Object.entries(flagsBySubdomain).forEach(([subdomain, flags]) => {
      console.log(`📍 ${subdomain.toUpperCase()} subdomain:`)
      flags.forEach(({ flagName, description }) => {
        console.log(`  ${flagName}`)
        console.log(`    ${description}`)
      })
      console.log('')
    })
    
  } catch (error) {
    console.error('Error reading subdomain feature flags:', error.message)
  }
}

async function toggleFlag(flagName, enabledStr, subdomain = null) {
  const enabled = enabledStr.toLowerCase() === 'true'
  
  if (process.env.NODE_ENV === 'production') {
    console.error('❌ Feature flag toggling is not allowed in production environment')
    process.exit(1)
  }
  
  console.log(`🔄 Toggling ${flagName} to ${enabled ? 'ENABLED' : 'DISABLED'}${subdomain ? ` for ${subdomain} subdomain` : ''}`)
  
  try {
    // For development, we'll create/update a local override file
    const overridePath = path.join(__dirname, '../.feature-flags-override.json')
    
    let overrides = {}
    try {
      const existingContent = await fs.readFile(overridePath, 'utf8')
      overrides = JSON.parse(existingContent)
    } catch {
      // File doesn't exist yet, that's fine
    }
    
    const key = subdomain ? `${subdomain}_${flagName}` : flagName
    overrides[key] = enabled
    overrides._lastModified = new Date().toISOString()
    
    await fs.writeFile(overridePath, JSON.stringify(overrides, null, 2))
    
    console.log(`✅ Feature flag ${flagName} ${enabled ? 'enabled' : 'disabled'}`)
    
    if (subdomain) {
      console.log(`   Applies to: ${subdomain} subdomain only`)
    }
    
    console.log(`   Override saved to: .feature-flags-override.json`)
    console.log(`   Restart the development server to apply changes`)
    
  } catch (error) {
    console.error('❌ Error toggling feature flag:', error.message)
    process.exit(1)
  }
}

async function getFlagStatus(flagName, subdomain = null) {
  console.log(`📊 Status for ${flagName}${subdomain ? ` (${subdomain} subdomain)` : ''}:\n`)
  
  try {
    // Check for development overrides
    const overridePath = path.join(__dirname, '../.feature-flags-override.json')
    let hasOverride = false
    let overrideValue = null
    
    try {
      const overrideContent = await fs.readFile(overridePath, 'utf8')
      const overrides = JSON.parse(overrideContent)
      const key = subdomain ? `${subdomain}_${flagName}` : flagName
      
      if (key in overrides) {
        hasOverride = true
        overrideValue = overrides[key]
      }
    } catch {
      // No override file
    }
    
    if (hasOverride) {
      console.log(`  🔧 Development Override: ${overrideValue ? 'ENABLED' : 'DISABLED'}`)
    } else {
      console.log(`  📋 Using default configuration`)
    }
    
    console.log(`  🌍 Environment: ${process.env.NODE_ENV || 'development'}`)
    
    if (subdomain) {
      console.log(`  🏠 Subdomain: ${subdomain}`)
    }
    
  } catch (error) {
    console.error('Error getting flag status:', error.message)
  }
}

async function resetAllFlags() {
  console.log('🔄 Resetting all development feature flag overrides...')
  
  try {
    const overridePath = path.join(__dirname, '../.feature-flags-override.json')
    
    try {
      await fs.unlink(overridePath)
      console.log('✅ All feature flag overrides cleared')
    } catch (error) {
      if (error.code === 'ENOENT') {
        console.log('ℹ️  No override file found, nothing to reset')
      } else {
        throw error
      }
    }
    
    console.log('   Restart the development server to apply changes')
    
  } catch (error) {
    console.error('❌ Error resetting feature flags:', error.message)
    process.exit(1)
  }
}

// Run the script
main().catch(error => {
  console.error('❌ Script failed:', error.message)
  process.exit(1)
})