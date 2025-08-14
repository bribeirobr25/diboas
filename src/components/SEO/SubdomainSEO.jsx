/**
 * Subdomain-aware SEO Component
 * Automatically optimizes SEO based on current subdomain and page context
 */

import { useMemo } from 'react'
import { Helmet } from 'react-helmet-async'
import { useLocation } from 'react-router-dom'
import { detectCurrentSubdomain } from '../../config/subdomains.js'
import { generateSubdomainMetaTags, generatePageStructuredData } from '../../utils/subdomainSEO.js'
import { buildSubdomainUrl } from '../../config/subdomains.js'

const SubdomainSEO = ({ 
  title,
  description,
  keywords = [],
  image,
  type = 'website',
  author,
  publishedTime,
  modifiedTime,
  noIndex = false,
  structuredData,
  canonical,
  alternates = []
}) => {
  const location = useLocation()
  const currentSubdomain = detectCurrentSubdomain()
  
  // Generate comprehensive SEO configuration
  const seoConfig = useMemo(() => {
    const currentUrl = buildSubdomainUrl(currentSubdomain, location.pathname)
    
    return generateSubdomainMetaTags({
      title,
      description, 
      keywords,
      image,
      url: currentUrl,
      type,
      author,
      publishedTime,
      modifiedTime,
      noIndex,
      structuredData
    })
  }, [title, description, keywords, image, type, author, publishedTime, modifiedTime, noIndex, structuredData, location.pathname, currentSubdomain])
  
  // Generate structured data
  const pageStructuredData = useMemo(() => {
    return structuredData || generatePageStructuredData({
      title,
      description,
      type,
      publishedTime,
      modifiedTime
    })
  }, [structuredData, title, description, type, publishedTime, modifiedTime])
  
  return (
    <Helmet>
      {/* Basic Meta Tags */}
      <title>{seoConfig.title}</title>
      <meta name="description" content={seoConfig.description} />
      <meta name="keywords" content={seoConfig.keywords} />
      
      {/* Robots and Indexing */}
      <meta name="robots" content={seoConfig.robots} />
      {seoConfig.additional['revisit-after'] && (
        <meta name="revisit-after" content={seoConfig.additional['revisit-after']} />
      )}
      
      {/* Canonical URL */}
      <link rel="canonical" href={canonical || seoConfig.canonical} />
      
      {/* Alternate Languages/Regions */}
      {alternates.map((alt, index) => (
        <link 
          key={index}
          rel="alternate" 
          hrefLang={alt.hreflang} 
          href={alt.href} 
        />
      ))}
      
      {/* Open Graph */}
      <meta property="og:title" content={seoConfig.openGraph.title} />
      <meta property="og:description" content={seoConfig.openGraph.description} />
      <meta property="og:image" content={seoConfig.openGraph.image} />
      <meta property="og:url" content={seoConfig.openGraph.url} />
      <meta property="og:type" content={seoConfig.openGraph.type} />
      <meta property="og:site_name" content={seoConfig.openGraph.site_name} />
      <meta property="og:locale" content={seoConfig.openGraph.locale} />
      
      {/* Article-specific Open Graph */}
      {seoConfig.openGraph.article && (
        <>
          <meta property="article:section" content={seoConfig.openGraph.article.section} />
          <meta property="article:author" content={seoConfig.openGraph.article.author} />
          {seoConfig.openGraph.article.published_time && (
            <meta property="article:published_time" content={seoConfig.openGraph.article.published_time} />
          )}
          {seoConfig.openGraph.article.modified_time && (
            <meta property="article:modified_time" content={seoConfig.openGraph.article.modified_time} />
          )}
        </>
      )}
      
      {/* Twitter Card */}
      <meta name="twitter:card" content={seoConfig.twitter.card} />
      <meta name="twitter:title" content={seoConfig.twitter.title} />
      <meta name="twitter:description" content={seoConfig.twitter.description} />
      <meta name="twitter:image" content={seoConfig.twitter.image} />
      <meta name="twitter:site" content={seoConfig.twitter.site} />
      <meta name="twitter:creator" content={seoConfig.twitter.creator} />
      
      {/* Additional Meta Tags */}
      {Object.entries(seoConfig.additional).map(([name, content]) => (
        <meta key={name} name={name} content={content} />
      ))}
      
      {/* Structured Data */}
      {pageStructuredData && (
        <script type="application/ld+json">
          {JSON.stringify(pageStructuredData, null, 2)}
        </script>
      )}
      
      {/* Subdomain-specific Meta Tags */}
      <meta name="subdomain" content={currentSubdomain} />
      
      {/* Preload Critical Resources */}
      <link rel="dns-prefetch" href="//fonts.googleapis.com" />
      <link rel="dns-prefetch" href="//cdn.diboas.com" />
      
      {/* Performance Hints */}
      <meta name="theme-color" content="#3b82f6" />
      <meta name="color-scheme" content="light dark" />
      
      {/* Mobile Optimization */}
      <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
      <meta name="mobile-web-app-capable" content={seoConfig.additional['mobile-web-app-capable']} />
      
      {/* Security Headers (Meta Equivalent) */}
      <meta name="referrer" content={seoConfig.additional.referrer} />
      <meta httpEquiv="X-Content-Type-Options" content="nosniff" />
      
      {/* Language and Region */}
      <meta httpEquiv="content-language" content={seoConfig.additional['content-language']} />
      <meta name="geo.region" content={seoConfig.additional['geo.region']} />
      
      {/* Format Detection */}
      <meta name="format-detection" content={seoConfig.additional['format-detection']} />
    </Helmet>
  )
}

export default SubdomainSEO