/**
 * Sitemap Generator for Subdomain Architecture
 * Generates SEO-optimized sitemaps for each subdomain
 */

import { buildSubdomainUrl, SUBDOMAINS } from '../config/subdomains.js'
import { PAGE_SEO_CONFIG } from './seoUtils.js'

/**
 * Subdomain-specific route configurations
 */
const SUBDOMAIN_ROUTES = {
  [SUBDOMAINS.WWW]: [
    { path: '/', priority: 1.0, changefreq: 'weekly' },
    { path: '/auth', priority: 0.8, changefreq: 'monthly' },
    { path: '/about', priority: 0.6, changefreq: 'monthly' },
    { path: '/contact', priority: 0.7, changefreq: 'monthly' },
    { path: '/pricing', priority: 0.9, changefreq: 'weekly' }
  ],
  
  [SUBDOMAINS.DAPP]: [
    { path: '/', priority: 1.0, changefreq: 'daily' },
    { path: '/account', priority: 0.8, changefreq: 'weekly' },
    { path: '/category/banking', priority: 0.9, changefreq: 'weekly' },
    { path: '/category/investment', priority: 0.9, changefreq: 'weekly' },
    { path: '/category/yield', priority: 0.8, changefreq: 'weekly' }
  ],
  
  [SUBDOMAINS.B2B]: [
    { path: '/', priority: 1.0, changefreq: 'weekly' },
    { path: '/features', priority: 0.8, changefreq: 'monthly' },
    { path: '/pricing', priority: 0.9, changefreq: 'weekly' },
    { path: '/demo', priority: 0.7, changefreq: 'monthly' },
    { path: '/contact', priority: 0.8, changefreq: 'monthly' }
  ],
  
  [SUBDOMAINS.DOCS]: [
    { path: '/', priority: 1.0, changefreq: 'weekly' },
    { path: '/api', priority: 0.9, changefreq: 'weekly' },
    { path: '/guides', priority: 0.8, changefreq: 'weekly' },
    { path: '/tutorials', priority: 0.8, changefreq: 'weekly' },
    { path: '/reference', priority: 0.7, changefreq: 'monthly' },
    { path: '/changelog', priority: 0.6, changefreq: 'weekly' }
  ],
  
  [SUBDOMAINS.LEARN]: [
    { path: '/', priority: 1.0, changefreq: 'weekly' },
    { path: '/basics', priority: 0.9, changefreq: 'weekly' },
    { path: '/investing', priority: 0.9, changefreq: 'weekly' },
    { path: '/crypto', priority: 0.9, changefreq: 'weekly' },
    { path: '/defi', priority: 0.8, changefreq: 'weekly' },
    { path: '/courses', priority: 0.8, changefreq: 'weekly' },
    { path: '/quizzes', priority: 0.7, changefreq: 'weekly' }
  ],
  
  [SUBDOMAINS.INVESTOR]: [
    { path: '/', priority: 1.0, changefreq: 'monthly' },
    { path: '/financials', priority: 0.9, changefreq: 'quarterly' },
    { path: '/reports', priority: 0.8, changefreq: 'quarterly' },
    { path: '/presentations', priority: 0.7, changefreq: 'quarterly' },
    { path: '/events', priority: 0.8, changefreq: 'monthly' },
    { path: '/contact', priority: 0.6, changefreq: 'yearly' }
  ],
  
  [SUBDOMAINS.PARTNERS]: [
    { path: '/', priority: 1.0, changefreq: 'monthly' },
    { path: '/program', priority: 0.9, changefreq: 'monthly' },
    { path: '/resources', priority: 0.8, changefreq: 'weekly' },
    { path: '/portal', priority: 0.7, changefreq: 'weekly' },
    { path: '/support', priority: 0.8, changefreq: 'monthly' },
    { path: '/apply', priority: 0.9, changefreq: 'monthly' }
  ]
}

/**
 * Generate sitemap for a specific subdomain
 */
export const generateSubdomainSitemap = (subdomain, environment = 'production') => {
  const routes = SUBDOMAIN_ROUTES[subdomain] || []
  const now = new Date().toISOString().split('T')[0] // YYYY-MM-DD format
  
  let sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
`
  
  routes.forEach(route => {
    const url = buildSubdomainUrl(subdomain, route.path, environment)
    sitemap += `  <url>
    <loc>${url}</loc>
    <lastmod>${now}</lastmod>
    <changefreq>${route.changefreq}</changefreq>
    <priority>${route.priority}</priority>
  </url>
`
  })
  
  sitemap += '</urlset>'
  return sitemap
}

/**
 * Generate master sitemap index
 */
export const generateSitemapIndex = (environment = 'production') => {
  const now = new Date().toISOString().split('T')[0]
  
  let sitemapIndex = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
`
  
  Object.keys(SUBDOMAIN_ROUTES).forEach(subdomain => {
    const sitemapUrl = buildSubdomainUrl(subdomain, '/sitemap.xml', environment)
    sitemapIndex += `  <sitemap>
    <loc>${sitemapUrl}</loc>
    <lastmod>${now}</lastmod>
  </sitemap>
`
  })
  
  sitemapIndex += '</sitemapindex>'
  return sitemapIndex
}

/**
 * Generate robots.txt for subdomain
 */
export const generateSubdomainRobots = (subdomain, environment = 'production') => {
  const sitemapUrl = buildSubdomainUrl(subdomain, '/sitemap.xml', environment)
  
  // Different robots.txt rules per subdomain
  const robotsRules = {
    [SUBDOMAINS.WWW]: `User-agent: *
Allow: /
Allow: /auth
Allow: /about
Allow: /contact
Allow: /pricing

# SEO optimizations
Crawl-delay: 1

# Sitemap
Sitemap: ${sitemapUrl}`,

    [SUBDOMAINS.DAPP]: `User-agent: *
Disallow: /
Disallow: /account
Disallow: /category/*
Disallow: /transaction

# Private application - no indexing
# Only authenticated users should access

Sitemap: ${sitemapUrl}`,

    [SUBDOMAINS.B2B]: `User-agent: *
Allow: /
Allow: /features
Allow: /pricing  
Allow: /demo
Allow: /contact

# B2B focused content
Crawl-delay: 2

Sitemap: ${sitemapUrl}`,

    [SUBDOMAINS.DOCS]: `User-agent: *
Allow: /
Allow: /api/*
Allow: /guides/*
Allow: /tutorials/*
Allow: /reference/*
Allow: /changelog

# Developer documentation - encourage indexing
Crawl-delay: 1

Sitemap: ${sitemapUrl}`,

    [SUBDOMAINS.LEARN]: `User-agent: *
Allow: /
Allow: /basics/*
Allow: /investing/*
Allow: /crypto/*
Allow: /defi/*
Allow: /courses/*
Allow: /quizzes/*

# Educational content - encourage indexing
Crawl-delay: 1

Sitemap: ${sitemapUrl}`,

    [SUBDOMAINS.INVESTOR]: `User-agent: *
Allow: /
Allow: /financials
Allow: /reports
Allow: /presentations
Allow: /events
Allow: /contact

# Investor relations - public information
Crawl-delay: 2

Sitemap: ${sitemapUrl}`,

    [SUBDOMAINS.PARTNERS]: `User-agent: *
Allow: /
Allow: /program
Allow: /resources
Allow: /support
Allow: /apply
Disallow: /portal

# Partner portal is private
Crawl-delay: 2

Sitemap: ${sitemapUrl}`
  }
  
  return robotsRules[subdomain] || robotsRules[SUBDOMAINS.WWW]
}

/**
 * Generate structured data for subdomain
 */
export const generateSubdomainStructuredData = (subdomain) => {
  const baseOrganization = {
    "@context": "https://schema.org",
    "@type": "FinancialService", 
    "name": "diBoaS",
    "url": "https://diboas.com",
    "logo": "https://diboas.com/logo.png",
    "description": "Unified finance platform combining traditional banking, cryptocurrency, and DeFi"
  }
  
  const structuredData = {
    [SUBDOMAINS.WWW]: {
      ...baseOrganization,
      "@type": "FinancialService",
      "areaServed": {
        "@type": "Country",
        "name": "United States"
      },
      "serviceType": [
        "Digital Banking",
        "Cryptocurrency Exchange", 
        "Investment Platform",
        "Financial Education"
      ]
    },
    
    [SUBDOMAINS.B2B]: {
      ...baseOrganization,
      "@type": "ProfessionalService",
      "name": "diBoaS B2B",
      "url": "https://b2b.diboas.com",
      "description": "Enterprise finance solutions for businesses",
      "serviceType": "Business Financial Services"
    },
    
    [SUBDOMAINS.DOCS]: {
      "@context": "https://schema.org",
      "@type": "TechArticle",
      "name": "diBoaS API Documentation",
      "url": "https://docs.diboas.com", 
      "description": "Complete developer documentation for diBoaS API",
      "publisher": baseOrganization,
      "audience": {
        "@type": "Audience",
        "audienceType": "Developers"
      }
    },
    
    [SUBDOMAINS.LEARN]: PAGE_SEO_CONFIG.education.structuredData,
    
    [SUBDOMAINS.INVESTOR]: {
      "@context": "https://schema.org",
      "@type": "Corporation",
      "name": "diBoaS",
      "url": "https://investor.diboas.com",
      "description": "Investor relations and financial information for diBoaS",
      "parentOrganization": baseOrganization
    },
    
    [SUBDOMAINS.PARTNERS]: {
      "@context": "https://schema.org", 
      "@type": "ProfessionalService",
      "name": "diBoaS Partner Program",
      "url": "https://partners.diboas.com",
      "description": "Strategic partnership opportunities with diBoaS",
      "provider": baseOrganization,
      "serviceType": "Business Partnership"
    }
  }
  
  return structuredData[subdomain] || baseOrganization
}

/**
 * Generate all SEO files for deployment
 */
export const generateAllSEOFiles = (environment = 'production') => {
  const files = {}
  
  // Generate sitemap for each subdomain
  Object.keys(SUBDOMAIN_ROUTES).forEach(subdomain => {
    files[`${subdomain}-sitemap.xml`] = generateSubdomainSitemap(subdomain, environment)
    files[`${subdomain}-robots.txt`] = generateSubdomainRobots(subdomain, environment)
  })
  
  // Generate master sitemap index
  files['sitemap-index.xml'] = generateSitemapIndex(environment)
  
  return files
}

export default {
  generateSubdomainSitemap,
  generateSitemapIndex,
  generateSubdomainRobots,
  generateSubdomainStructuredData,
  generateAllSEOFiles
}