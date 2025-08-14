/**
 * Subdomain-specific SEO Optimization
 * Provides SEO utilities tailored for each subdomain's content strategy
 */

import { detectCurrentSubdomain, SUBDOMAINS } from '../config/subdomains.js'
import { generateSEOConfig, PAGE_SEO_CONFIG } from './seoUtils.js'
import { generateSubdomainStructuredData } from './sitemapGenerator.js'

/**
 * Subdomain-specific SEO strategies
 */
const SUBDOMAIN_SEO_STRATEGIES = {
  [SUBDOMAINS.WWW]: {
    contentType: 'marketing',
    focusKeywords: ['fintech platform', 'unified finance', 'onefi', 'digital banking', 'crypto banking'],
    contentStrategy: 'conversion-focused',
    updateFrequency: 'weekly',
    socialPlatforms: ['twitter', 'linkedin', 'facebook'],
    analyticsGoals: ['conversion', 'engagement', 'brand_awareness']
  },
  
  [SUBDOMAINS.DAPP]: {
    contentType: 'application',
    focusKeywords: ['finance dashboard', 'crypto portfolio', 'trading platform', 'investment app'],
    contentStrategy: 'user-retention',
    updateFrequency: 'daily',
    socialPlatforms: ['twitter'],
    analyticsGoals: ['user_retention', 'feature_adoption', 'transaction_completion'],
    noIndex: true // Private application
  },
  
  [SUBDOMAINS.B2B]: {
    contentType: 'enterprise',
    focusKeywords: ['b2b finance', 'enterprise banking', 'business finance', 'corporate treasury'],
    contentStrategy: 'lead-generation',
    updateFrequency: 'monthly',
    socialPlatforms: ['linkedin', 'twitter'],
    analyticsGoals: ['lead_generation', 'demo_requests', 'enterprise_signup']
  },
  
  [SUBDOMAINS.DOCS]: {
    contentType: 'technical',
    focusKeywords: ['api documentation', 'fintech api', 'developer docs', 'sdk integration'],
    contentStrategy: 'developer-acquisition',
    updateFrequency: 'weekly',
    socialPlatforms: ['twitter', 'github'],
    analyticsGoals: ['developer_engagement', 'api_adoption', 'documentation_usage']
  },
  
  [SUBDOMAINS.LEARN]: {
    contentType: 'educational',
    focusKeywords: ['financial education', 'crypto education', 'investment learning', 'defi courses'],
    contentStrategy: 'educational-authority',
    updateFrequency: 'weekly',
    socialPlatforms: ['youtube', 'twitter', 'linkedin', 'tiktok'],
    analyticsGoals: ['course_completion', 'user_engagement', 'knowledge_retention']
  },
  
  [SUBDOMAINS.INVESTOR]: {
    contentType: 'corporate',
    focusKeywords: ['investor relations', 'financial reports', 'company performance', 'earnings'],
    contentStrategy: 'transparency-trust',
    updateFrequency: 'quarterly',
    socialPlatforms: ['linkedin', 'twitter'],
    analyticsGoals: ['investor_engagement', 'report_downloads', 'financial_transparency']
  },
  
  [SUBDOMAINS.PARTNERS]: {
    contentType: 'partnership',
    focusKeywords: ['fintech partnerships', 'api partners', 'integration partners', 'business partnerships'],
    contentStrategy: 'partnership-acquisition',
    updateFrequency: 'monthly', 
    socialPlatforms: ['linkedin', 'twitter'],
    analyticsGoals: ['partnership_applications', 'partner_engagement', 'integration_success']
  }
}

/**
 * Get SEO configuration for current subdomain
 */
export const getCurrentSubdomainSEOConfig = () => {
  const currentSubdomain = detectCurrentSubdomain()
  return SUBDOMAIN_SEO_STRATEGIES[currentSubdomain] || SUBDOMAIN_SEO_STRATEGIES[SUBDOMAINS.WWW]
}

/**
 * Generate optimized meta tags for current subdomain
 */
export const generateSubdomainMetaTags = (pageConfig = {}) => {
  const currentSubdomain = detectCurrentSubdomain()
  const strategy = getCurrentSubdomainSEOConfig()
  
  // Base SEO configuration
  const baseSEO = generateSEOConfig({
    title: pageConfig.title,
    description: pageConfig.description,
    keywords: [...(pageConfig.keywords || []), ...strategy.focusKeywords],
    image: pageConfig.image,
    url: pageConfig.url,
    type: pageConfig.type || 'website',
    noIndex: strategy.noIndex || pageConfig.noIndex
  })
  
  // Add subdomain-specific enhancements
  return {
    ...baseSEO,
    
    // Subdomain-specific robots
    robots: strategy.noIndex ? 'noindex,nofollow' : 'index,follow,max-snippet:-1,max-image-preview:large,max-video-preview:-1',
    
    // Enhanced Open Graph
    openGraph: {
      ...baseSEO.openGraph,
      site_name: `diBoaS ${getSubdomainDisplayName(currentSubdomain)}`,
      type: getOpenGraphType(currentSubdomain, pageConfig.type),
      
      // Subdomain-specific OG enhancements
      ...(currentSubdomain === SUBDOMAINS.LEARN && {
        article: {
          section: 'Financial Education',
          author: 'diBoaS Education Team',
          published_time: pageConfig.publishedTime,
          modified_time: pageConfig.modifiedTime
        }
      })
    },
    
    // Twitter Card optimizations
    twitter: {
      ...baseSEO.twitter,
      site: '@diBoaS',
      creator: getTwitterHandle(currentSubdomain),
      card: getTwitterCardType(currentSubdomain)
    },
    
    // Structured data
    structuredData: pageConfig.structuredData || generateSubdomainStructuredData(currentSubdomain),
    
    // Additional meta tags
    additional: {
      // Subdomain content type
      'content-type-subdomain': strategy.contentType,
      
      // Update frequency for search engines
      'revisit-after': getRevisitFrequency(strategy.updateFrequency),
      
      // Language and region
      'content-language': 'en-US',
      'geo.region': 'US',
      
      // Mobile optimization
      'format-detection': 'telephone=no',
      'mobile-web-app-capable': currentSubdomain === SUBDOMAINS.DAPP ? 'yes' : 'no',
      
      // Security and privacy
      'referrer': getReferrerPolicy(currentSubdomain),
      
      // Subdomain-specific enhancements
      ...(currentSubdomain === SUBDOMAINS.DOCS && {
        'api-version': '1.0',
        'documentation-type': 'technical'
      }),
      
      ...(currentSubdomain === SUBDOMAINS.LEARN && {
        'educational-level': 'beginner-to-advanced',
        'content-category': 'financial-education'
      })
    }
  }
}

/**
 * Get display name for subdomain
 */
const getSubdomainDisplayName = (subdomain) => {
  const names = {
    [SUBDOMAINS.WWW]: '',
    [SUBDOMAINS.DAPP]: 'Platform',
    [SUBDOMAINS.B2B]: 'Business',
    [SUBDOMAINS.DOCS]: 'Documentation',
    [SUBDOMAINS.LEARN]: 'Learning Center',
    [SUBDOMAINS.INVESTOR]: 'Investor Relations',
    [SUBDOMAINS.PARTNERS]: 'Partner Program'
  }
  return names[subdomain] || ''
}

/**
 * Get appropriate Open Graph type
 */
const getOpenGraphType = (subdomain, pageType) => {
  if (pageType) return pageType
  
  const types = {
    [SUBDOMAINS.WWW]: 'website',
    [SUBDOMAINS.DAPP]: 'website',
    [SUBDOMAINS.B2B]: 'business.business',
    [SUBDOMAINS.DOCS]: 'article',
    [SUBDOMAINS.LEARN]: 'article',
    [SUBDOMAINS.INVESTOR]: 'business.business',
    [SUBDOMAINS.PARTNERS]: 'business.business'
  }
  
  return types[subdomain] || 'website'
}

/**
 * Get Twitter handle for subdomain
 */
const getTwitterHandle = (subdomain) => {
  // Could be different handles for different subdomains
  return '@diBoaS'
}

/**
 * Get Twitter card type
 */
const getTwitterCardType = (subdomain) => {
  const cardTypes = {
    [SUBDOMAINS.LEARN]: 'summary_large_image', // Educational content benefits from images
    [SUBDOMAINS.DOCS]: 'summary', // Documentation is text-heavy
    [SUBDOMAINS.B2B]: 'summary_large_image' // Business content benefits from visuals
  }
  
  return cardTypes[subdomain] || 'summary_large_image'
}

/**
 * Get revisit frequency
 */
const getRevisitFrequency = (updateFreq) => {
  const frequencies = {
    'daily': '1 day',
    'weekly': '7 days', 
    'monthly': '30 days',
    'quarterly': '90 days'
  }
  
  return frequencies[updateFreq] || '7 days'
}

/**
 * Get referrer policy for subdomain
 */
const getReferrerPolicy = (subdomain) => {
  // Stricter referrer policy for sensitive subdomains
  if (subdomain === SUBDOMAINS.DAPP) {
    return 'same-origin'
  }
  
  return 'strict-origin-when-cross-origin'
}

/**
 * Generate JSON-LD structured data for current page
 */
export const generatePageStructuredData = (pageData) => {
  const currentSubdomain = detectCurrentSubdomain()
  const baseStructuredData = generateSubdomainStructuredData(currentSubdomain)
  
  // Page-specific enhancements
  if (pageData.type === 'article' && currentSubdomain === SUBDOMAINS.LEARN) {
    return {
      "@context": "https://schema.org",
      "@type": "EducationalContent",
      "name": pageData.title,
      "description": pageData.description,
      "author": {
        "@type": "Organization",
        "name": "diBoaS Education Team"
      },
      "publisher": baseStructuredData,
      "datePublished": pageData.publishedTime,
      "dateModified": pageData.modifiedTime,
      "educationalLevel": "Beginner to Advanced",
      "learningResourceType": "Course",
      "audience": {
        "@type": "EducationalAudience",
        "educationalRole": "student"
      }
    }
  }
  
  return baseStructuredData
}

/**
 * Optimize content for current subdomain's SEO strategy
 */
export const optimizeContentForSEO = (content, contentType = 'general') => {
  const strategy = getCurrentSubdomainSEOConfig()
  
  return {
    ...content,
    
    // Add focus keywords naturally
    optimizedTitle: insertKeywordsNaturally(content.title, strategy.focusKeywords.slice(0, 2)),
    
    // Optimize description
    optimizedDescription: insertKeywordsNaturally(content.description, strategy.focusKeywords.slice(0, 3)),
    
    // Suggest related keywords for content
    suggestedKeywords: strategy.focusKeywords,
    
    // Content recommendations
    recommendations: getContentRecommendations(strategy, contentType)
  }
}

/**
 * Insert keywords naturally into text
 */
const insertKeywordsNaturally = (text, keywords) => {
  if (!text || !keywords.length) return text
  
  // Simple keyword insertion - in production, use more sophisticated NLP
  let optimized = text
  keywords.forEach((keyword, index) => {
    if (index === 0 && !text.toLowerCase().includes(keyword.toLowerCase())) {
      // Try to insert primary keyword naturally
      optimized = `${keyword} - ${optimized}`
    }
  })
  
  return optimized.length > 160 ? text : optimized // Don't exceed meta description limit
}

/**
 * Get content recommendations for subdomain
 */
const getContentRecommendations = (strategy, contentType) => {
  const recommendations = []
  
  // Content-specific recommendations
  if (strategy.contentStrategy === 'conversion-focused') {
    recommendations.push(
      'Include clear call-to-action statements',
      'Use benefit-driven headlines',
      'Add social proof elements'
    )
  }
  
  if (strategy.contentStrategy === 'educational-authority') {
    recommendations.push(
      'Include expert insights and citations',
      'Use clear, beginner-friendly explanations',
      'Add interactive elements like quizzes'
    )
  }
  
  if (strategy.contentStrategy === 'developer-acquisition') {
    recommendations.push(
      'Include code examples and use cases',
      'Provide clear step-by-step instructions',
      'Add troubleshooting sections'
    )
  }
  
  return recommendations
}

export default {
  getCurrentSubdomainSEOConfig,
  generateSubdomainMetaTags,
  generatePageStructuredData,
  optimizeContentForSEO
}