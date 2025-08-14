#!/usr/bin/env node

/**
 * SEO File Generator for Subdomain Architecture
 * Generates sitemaps, robots.txt, and meta files for all subdomains
 */

import fs from 'fs/promises'
import path from 'path'
import { generateAllSEOFiles } from '../src/utils/sitemapGenerator.js'

const OUTPUT_DIR = path.join(process.cwd(), 'dist', 'seo')
const PUBLIC_DIR = path.join(process.cwd(), 'public')

/**
 * Generate all SEO files for production deployment
 */
async function generateSEOFiles() {
  console.log('🔍 Generating SEO files for subdomain architecture...\n')
  
  try {
    // Ensure output directories exist
    await ensureDirectoryExists(OUTPUT_DIR)
    await ensureDirectoryExists(path.join(PUBLIC_DIR, 'seo'))
    
    const environment = process.env.NODE_ENV === 'production' ? 'production' : 'staging'
    console.log(`Environment: ${environment}`)
    
    // Generate all SEO files
    const seoFiles = generateAllSEOFiles(environment)
    
    // Write files to output directory
    const writePromises = Object.entries(seoFiles).map(async ([filename, content]) => {
      const filePath = path.join(OUTPUT_DIR, filename)
      await fs.writeFile(filePath, content, 'utf8')
      console.log(`✅ Generated: ${filename}`)
      
      // Also copy to public directory for development
      const publicPath = path.join(PUBLIC_DIR, 'seo', filename)
      await fs.writeFile(publicPath, content, 'utf8')
    })
    
    await Promise.all(writePromises)
    
    // Generate meta tag templates
    await generateMetaTagTemplates(environment)
    
    console.log(`\n📁 SEO files generated in: ${OUTPUT_DIR}`)
    console.log(`📁 Development files in: ${path.join(PUBLIC_DIR, 'seo')}`)
    
    // Generate deployment instructions
    await generateDeploymentInstructions(environment)
    
    console.log('\n✅ SEO file generation completed!')
    
  } catch (error) {
    console.error('❌ SEO file generation failed:', error.message)
    process.exit(1)
  }
}

/**
 * Ensure directory exists
 */
async function ensureDirectoryExists(dirPath) {
  try {
    await fs.access(dirPath)
  } catch {
    await fs.mkdir(dirPath, { recursive: true })
  }
}

/**
 * Generate meta tag templates for each subdomain
 */
async function generateMetaTagTemplates(environment) {
  console.log('\n🏷️  Generating meta tag templates...')
  
  const subdomains = ['www', 'dapp', 'b2b', 'docs', 'learn', 'investor', 'partners']
  
  for (const subdomain of subdomains) {
    const template = generateHTMLMetaTemplate(subdomain, environment)
    const templatePath = path.join(OUTPUT_DIR, `${subdomain}-meta-template.html`)
    
    await fs.writeFile(templatePath, template, 'utf8')
    console.log(`✅ Meta template: ${subdomain}-meta-template.html`)
  }
}

/**
 * Generate HTML meta template for subdomain
 */
function generateHTMLMetaTemplate(subdomain, environment) {
  const baseUrl = environment === 'production' 
    ? `https://${subdomain === 'www' ? '' : `${subdomain}.`}diboas.com`
    : `https://${subdomain === 'www' ? '' : `${subdomain}.`}staging.diboas.com`
  
  const subdomainNames = {
    www: 'diBoaS - OneFi Platform',
    dapp: 'diBoaS Platform',
    b2b: 'diBoaS B2B - Enterprise Solutions',
    docs: 'diBoaS Documentation',
    learn: 'diBoaS Learning Center',
    investor: 'diBoaS Investor Relations',
    partners: 'diBoaS Partner Program'
  }
  
  const descriptions = {
    www: 'Unified finance platform combining traditional banking, cryptocurrency, and DeFi in one secure application.',
    dapp: 'Secure finance dashboard for managing your traditional and crypto assets with unified portfolio tracking.',
    b2b: 'Enterprise finance solutions for businesses. Multi-entity management, team collaboration, and advanced analytics.',
    docs: 'Complete developer documentation for diBoaS API. Integration guides, code examples, and technical reference.',
    learn: 'Master traditional finance, cryptocurrency, and DeFi with interactive courses and expert-designed curriculum.',
    investor: 'Investor relations for diBoaS. Financial reports, earnings information, and company performance data.',
    partners: 'Strategic partnership opportunities with diBoaS. API integrations, business partnerships, and collaboration.'
  }
  
  return `<!-- Meta Template for ${subdomain.toUpperCase()} Subdomain -->
<!-- Generated automatically - do not edit manually -->

<!-- Basic SEO Meta Tags -->
<title>${subdomainNames[subdomain]}</title>
<meta name="description" content="${descriptions[subdomain]}">
<link rel="canonical" href="${baseUrl}/">

<!-- Open Graph Meta Tags -->
<meta property="og:title" content="${subdomainNames[subdomain]}">
<meta property="og:description" content="${descriptions[subdomain]}">
<meta property="og:url" content="${baseUrl}/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="diBoaS">
<meta property="og:image" content="${baseUrl}/og-image.jpg">

<!-- Twitter Card Meta Tags -->
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${subdomainNames[subdomain]}">
<meta name="twitter:description" content="${descriptions[subdomain]}">
<meta name="twitter:image" content="${baseUrl}/og-image.jpg">
<meta name="twitter:site" content="@diBoaS">

<!-- Subdomain-specific Meta Tags -->
<meta name="subdomain" content="${subdomain}">
<meta name="environment" content="${environment}">

<!-- Sitemap and Robots -->
<link rel="sitemap" href="${baseUrl}/sitemap.xml">

<!-- Preconnect to improve performance -->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://cdn.diboas.com">

<!-- Theme and Mobile -->
<meta name="theme-color" content="#3b82f6">
<meta name="mobile-web-app-capable" content="${subdomain === 'dapp' ? 'yes' : 'no'}">
`
}

/**
 * Generate deployment instructions
 */
async function generateDeploymentInstructions(environment) {
  const instructions = `# SEO Deployment Instructions

## Generated Files

This directory contains SEO-optimized files for the diBoaS subdomain architecture:

### Sitemaps
- \`*-sitemap.xml\` - Individual subdomain sitemaps
- \`sitemap-index.xml\` - Master sitemap index

### Robots Files  
- \`*-robots.txt\` - Subdomain-specific robots.txt files

### Meta Templates
- \`*-meta-template.html\` - HTML meta tag templates for each subdomain

## Deployment Steps

### 1. Copy Sitemaps
Copy sitemap files to the root of each subdomain:
\`\`\`bash
cp www-sitemap.xml /var/www/diboas.com/sitemap.xml
cp dapp-sitemap.xml /var/www/dapp.diboas.com/sitemap.xml  
cp b2b-sitemap.xml /var/www/b2b.diboas.com/sitemap.xml
# ... repeat for all subdomains
\`\`\`

### 2. Copy Robots Files
Copy robots.txt files to each subdomain root:
\`\`\`bash
cp www-robots.txt /var/www/diboas.com/robots.txt
cp dapp-robots.txt /var/www/dapp.diboas.com/robots.txt
cp b2b-robots.txt /var/www/b2b.diboas.com/robots.txt
# ... repeat for all subdomains
\`\`\`

### 3. Configure Web Server
Ensure your web server (nginx/Apache) serves these files with correct MIME types:
- \`.xml\` files as \`application/xml\`  
- \`.txt\` files as \`text/plain\`

### 4. Submit to Search Engines
Submit the master sitemap index to search engines:
- Google Search Console: https://diboas.com/sitemap-index.xml
- Bing Webmaster Tools: https://diboas.com/sitemap-index.xml

### 5. Verify Deployment
Test that sitemaps are accessible:
- https://diboas.com/sitemap.xml
- https://dapp.diboas.com/sitemap.xml  
- https://b2b.diboas.com/sitemap.xml
- etc.

## Environment: ${environment}
Generated: ${new Date().toISOString()}
`

  const instructionsPath = path.join(OUTPUT_DIR, 'DEPLOYMENT.md')
  await fs.writeFile(instructionsPath, instructions, 'utf8')
  console.log(`📋 Deployment instructions: DEPLOYMENT.md`)
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  generateSEOFiles()
}

export { generateSEOFiles }