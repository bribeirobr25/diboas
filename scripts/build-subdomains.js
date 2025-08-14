#!/usr/bin/env node

/**
 * Subdomain Build Optimization Script
 * Builds optimized bundles for each subdomain with performance monitoring
 */

import fs from 'fs'
import path from 'path'
import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)

const SUBDOMAINS = {
  main: { name: 'Landing Page', entry: 'index.html', budget: 400 },
  dapp: { name: 'DApp Platform', entry: 'dapp.html', budget: 300 },
  b2b: { name: 'B2B Platform', entry: 'b2b.html', budget: 350 },
  learn: { name: 'Learning Center', entry: 'learn.html', budget: 250 },
  docs: { name: 'Documentation', entry: 'docs.html', budget: 200 },
  investor: { name: 'Investor Relations', entry: 'investor.html', budget: 200 },
  partners: { name: 'Partners Portal', entry: 'partners.html', budget: 300 }
}

/**
 * Build all subdomains with optimization
 */
async function buildSubdomains() {
  console.log('🚀 Starting subdomain-optimized build process...\n')
  
  const buildResults = {}
  const startTime = Date.now()
  
  try {
    // Build all subdomains
    console.log('📦 Building all subdomains...')
    const { stdout } = await execAsync('npm run build')
    console.log(stdout)
    
    // Analyze bundle sizes
    console.log('\n📊 Analyzing bundle sizes...')
    const distPath = path.join(process.cwd(), 'dist')
    
    if (fs.existsSync(distPath)) {
      await analyzeBundles(distPath, buildResults)
    }
    
    // Generate performance report
    generatePerformanceReport(buildResults, Date.now() - startTime)
    
    console.log('✅ Subdomain build completed successfully!')
    
  } catch (error) {
    console.error('❌ Build failed:', error.message)
    process.exit(1)
  }
}

/**
 * Analyze bundle sizes for each subdomain
 */
async function analyzeBundles(distPath, results) {
  for (const [key, config] of Object.entries(SUBDOMAINS)) {
    try {
      const htmlFile = path.join(distPath, `${key === 'main' ? 'index' : key}.html`)
      
      if (fs.existsSync(htmlFile)) {
        const bundleSize = await calculateBundleSize(distPath, htmlFile)
        const budgetCompliance = bundleSize <= config.budget * 1024
        
        results[key] = {
          name: config.name,
          size: bundleSize,
          budget: config.budget * 1024,
          compliant: budgetCompliance,
          efficiency: Math.round((1 - bundleSize / (config.budget * 1024)) * 100)
        }
        
        const status = budgetCompliance ? '✅' : '⚠️'
        const sizeKB = Math.round(bundleSize / 1024)
        
        console.log(`${status} ${config.name}: ${sizeKB}KB (budget: ${config.budget}KB)`)
      }
    } catch (error) {
      console.warn(`⚠️  Could not analyze ${config.name}: ${error.message}`)
    }
  }
}

/**
 * Calculate total bundle size for a subdomain
 */
async function calculateBundleSize(distPath, htmlFile) {
  let totalSize = 0
  
  try {
    const htmlContent = fs.readFileSync(htmlFile, 'utf8')
    
    // Find all script and CSS references
    const scriptMatches = htmlContent.match(/src="([^"]+\.js)"/g) || []
    const cssMatches = htmlContent.match(/href="([^"]+\.css)"/g) || []
    
    // Calculate script sizes
    for (const match of scriptMatches) {
      const src = match.match(/src="([^"]+)"/)[1]
      const filePath = path.join(distPath, src.startsWith('/') ? src.substring(1) : src)
      
      if (fs.existsSync(filePath)) {
        totalSize += fs.statSync(filePath).size
      }
    }
    
    // Calculate CSS sizes
    for (const match of cssMatches) {
      const href = match.match(/href="([^"]+)"/)[1]
      const filePath = path.join(distPath, href.startsWith('/') ? href.substring(1) : href)
      
      if (fs.existsSync(filePath)) {
        totalSize += fs.statSync(filePath).size
      }
    }
    
  } catch (error) {
    console.warn(`Could not calculate size for ${htmlFile}: ${error.message}`)
  }
  
  return totalSize
}

/**
 * Generate performance report
 */
function generatePerformanceReport(results, buildTime) {
  console.log('\n📊 Performance Report')
  console.log('=' .repeat(50))
  console.log(`Build time: ${Math.round(buildTime / 1000)}s`)
  console.log('')
  
  const compliantSubdomains = Object.values(results).filter(r => r.compliant).length
  const totalSubdomains = Object.keys(results).length
  
  console.log(`Budget compliance: ${compliantSubdomains}/${totalSubdomains} subdomains`)
  console.log('')
  
  // Create detailed table
  console.table(
    Object.entries(results).reduce((acc, [key, data]) => {
      acc[key] = {
        'Subdomain': data.name,
        'Size (KB)': Math.round(data.size / 1024),
        'Budget (KB)': Math.round(data.budget / 1024),
        'Compliant': data.compliant ? '✅' : '❌',
        'Efficiency': `${data.efficiency}%`
      }
      return acc
    }, {})
  )
  
  // Save detailed report
  const reportPath = path.join(process.cwd(), 'build-report.json')
  fs.writeFileSync(reportPath, JSON.stringify({
    timestamp: new Date().toISOString(),
    buildTime,
    results
  }, null, 2))
  
  console.log(`\n📄 Detailed report saved to: ${reportPath}`)
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  buildSubdomains()
}