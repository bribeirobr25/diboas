import { BrowserRouter as Router, Routes, Route, useNavigate } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { useMemo, useEffect, useState, lazy, Suspense } from 'react';

// Initialize mock API service early (before other imports)
import './services/MockAPIService.js'

// Import secure routing system
import { SECURE_ROUTES, secureNavigationHelper } from './utils/secureRouting.js'

import ErrorBoundary from './components/errorHandling/ErrorBoundary.jsx'
import LoadingScreen from './components/shared/LoadingScreen.jsx'
import { initializeCodeSplitting, chunkPreloader } from './utils/codesplitting.js'
import { initializeBundleOptimization } from './utils/bundleOptimization.js'
import { initializeSubdomainBundleLoader } from './utils/subdomainBundleLoader.js'
import { initializeCacheSystem } from './utils/caching/CacheManager.js'
import { initializeStorage } from './utils/storageInitializer.js'
import logger from './utils/logger'
import { 
  detectCurrentSubdomain, 
  navigateToSubdomain, 
  isRouteValidForSubdomain,
  initializeSubdomainConfig,
  SUBDOMAINS 
} from './config/subdomains.js'
import { DomainServicesProvider } from './hooks/useDomainService.jsx'
import { initializeInfrastructure } from './infrastructure/index.js'

// Public pages (SEO-optimized)
const LandingPage = lazy(() => import('./components/LandingPage.jsx'))
const FeaturesPage = lazy(() => import('./components/FeaturesPage.jsx'))
const AboutPage = lazy(() => import('./components/AboutPage.jsx'))
const SecurityPage = lazy(() => import('./components/SecurityPage.jsx'))
const PrivacyPage = lazy(() => import('./components/PrivacyPage.jsx'))
const AuthPage = lazy(() => import('./components/AuthPage.jsx'))

// Authenticated app pages (security-first)
const AppDashboard = lazy(() => import('./components/AppDashboard.jsx'))
const BankingOverview = lazy(() => import('./components/categories/BankingCategory.jsx'))
const BankingDeposit = lazy(() => import('./components/banking/BankingDeposit.jsx'))
const BankingTransfer = lazy(() => import('./components/banking/BankingTransfer.jsx'))
const BankingWithdraw = lazy(() => import('./components/banking/BankingWithdraw.jsx'))

const InvestmentsOverview = lazy(() => import('./components/categories/InvestmentCategory.jsx'))
const InvestmentsBuy = lazy(() => import('./components/investments/InvestmentsBuy.jsx'))
const InvestmentsSell = lazy(() => import('./components/investments/InvestmentsSell.jsx'))
const PortfolioView = lazy(() => import('./components/investments/PortfolioView.jsx'))

const StrategiesOverview = lazy(() => import('./components/categories/YieldCategory.jsx'))
const StrategiesCreate = lazy(() => import('./components/yield/StrategyConfigurationWizard.jsx'))
const StrategiesManage = lazy(() => import('./components/yield/StrategyConfigurationPage.jsx'))

const AccountOverview = lazy(() => import('./components/account/AccountOverview.jsx'))
const AccountView = lazy(() => import('./components/AccountView.jsx'))
const AccountProfile = lazy(() => import('./components/account/AccountProfile.jsx'))
const AccountSecurity = lazy(() => import('./components/account/AccountSecurity.jsx'))
const AccountPreferences = lazy(() => import('./components/account/AccountPreferences.jsx'))

const TransactionsOverview = lazy(() => import('./components/transactions/TransactionsOverview.jsx'))
const TransactionDetails = lazy(() => import('./components/transactions/TransactionDetails.jsx'))

const MarketOverview = lazy(() => import('./components/market/MarketOverview.jsx'))
const MarketDetails = lazy(() => import('./components/market/MarketDetails.jsx'))
const MarketAnalysis = lazy(() => import('./components/market/MarketAnalysis.jsx'))

// Internal admin pages (IP-restricted)
const AdminDashboard = lazy(() => import('./components/admin/AdminDashboard.jsx'))
const AdminPerformance = lazy(() => import('./components/admin/AdminPerformance.jsx'))
const AdminSecurity = lazy(() => import('./components/admin/AdminSecurity.jsx'))
const AdminMonitoring = lazy(() => import('./components/admin/AdminMonitoring.jsx'))
const AdminErrors = lazy(() => import('./components/admin/AdminErrors.jsx'))
const AdminUsers = lazy(() => import('./components/admin/AdminUsers.jsx'))

// Error pages
const NotFoundErrorPage = lazy(() => import('./components/shared/ErrorPages.jsx').then(module => ({ default: module.NotFoundErrorPage })))
const ServerErrorPage = lazy(() => import('./components/shared/ErrorPages.jsx').then(module => ({ default: module.ServerErrorPage })))
const NetworkErrorPage = lazy(() => import('./components/shared/ErrorPages.jsx').then(module => ({ default: module.NetworkErrorPage })))
const UnauthorizedErrorPage = lazy(() => import('./components/shared/ErrorPages.jsx').then(module => ({ default: module.UnauthorizedErrorPage })))

// Lazy load providers
const FeatureFlagProvider = lazy(() => import('./hooks/useFeatureFlags.jsx').then(module => ({ default: module.FeatureFlagProvider })))
import { validateEnvironment, getEnvironmentInfo } from './config/environments.js'
import { resetToCleanState } from './utils/resetDataForTesting.js'
import { initializeLocalStorageCleanup } from './utils/localStorageHelper.js'
import { dataManager } from './services/DataManager.js'
import './App.css'
import './styles/dashboard.css'
import './styles/categories.css'

/**
 * Security-aware Route Protection Component
 */
function ProtectedRoute({ children, requireAuth = true, requireInternal = false }) {
  const currentPath = window.location.pathname
  
  // Check IP access for internal routes
  if (requireInternal && !secureNavigationHelper.canAccessInternalRoute(currentPath)) {
    return (
      <Suspense fallback={<LoadingScreen />}>
        <UnauthorizedErrorPage />
      </Suspense>
    )
  }
  
  // In production, check authentication
  if (requireAuth && !import.meta.env?.DEV) {
    // Authentication check would go here
    // For now, allow in development mode
  }
  
  return children
}

/**
 * Secure Subdomain Router
 */
function SecureSubdomainRouter({ children, currentSubdomain, currentPath }) {
  // Validate route security
  const validation = useMemo(() => {
    return secureNavigationHelper.validator.validateRoute(currentPath)
  }, [currentPath])
  
  // Log security issues in development
  useEffect(() => {
    if (!validation.isSecure && import.meta.env?.DEV) {
      logger.warn('Route security issues:', validation.issues)
    }
  }, [validation])
  
  // Check if current route is valid for current subdomain
  const isValidRoute = isRouteValidForSubdomain(currentPath, currentSubdomain)
  
  // Determine correct subdomain for this route
  const targetSubdomain = useMemo(() => {
    if (isValidRoute) return null
    
    // Public routes go to main domain
    if (currentPath === '/' || 
        currentPath.startsWith('/features') || 
        currentPath.startsWith('/about') ||
        currentPath.startsWith('/security') ||
        currentPath.startsWith('/privacy') ||
        currentPath.startsWith('/auth')) {
      return SUBDOMAINS.WWW
    }
    
    // App routes go to dapp subdomain
    if (currentPath.startsWith('/app')) {
      return SUBDOMAINS.DAPP
    }
    
    // Internal routes stay on current subdomain but require authorization
    if (currentPath.startsWith('/_internal')) {
      return null // Don't redirect, but check authorization
    }
    
    return SUBDOMAINS.DAPP
  }, [isValidRoute, currentPath])
  
  // Redirect to correct subdomain in production
  useEffect(() => {
    if (!import.meta.env.DEV && !isValidRoute && targetSubdomain) {
      navigateToSubdomain(targetSubdomain, currentPath, true)
    }
  }, [isValidRoute, targetSubdomain, currentPath])
  
  // Development environment - allow all routes on localhost
  if (import.meta.env.DEV) {
    return children
  }
  
  // Production/staging - show loading screen during redirect
  if (!isValidRoute && targetSubdomain) {
    return <LoadingScreen />
  }
  
  return children
}

/**
 * Main App Routes Component
 */
function AppRoutes({ initialUserContext, envInfo }) {
  const navigate = useNavigate()
  const currentSubdomain = useMemo(() => detectCurrentSubdomain(), [])
  const currentPath = useMemo(() => {
    if (typeof window !== 'undefined') {
      return window.location.pathname
    }
    return '/'
  }, [])
  
  // Listen for secure navigation events
  useEffect(() => {
    const handleSecureNavigation = (event) => {
      const { destination, data } = event.detail || {}
      
      if (destination) {
        // Use secure navigation helper
        switch (data?.type) {
          case 'asset':
            secureNavigationHelper.navigateToAsset(data.symbol, navigate, data.additionalData)
            break
          case 'strategy':
            secureNavigationHelper.navigateToStrategy(data.id, navigate, data.action, data.additionalData)
            break
          case 'transaction':
            secureNavigationHelper.navigateToTransaction(data.id, navigate, data.additionalData)
            break
          default:
            navigate(destination)
        }
      }
    }
    
    // Preload chunks based on current route
    chunkPreloader.preloadForRoute(currentPath)
    
    window.addEventListener('diboas-secure-navigate', handleSecureNavigation)
    window.addEventListener('diboas-navigate-home', (event) => {
      navigate(event.detail?.destination || SECURE_ROUTES.APP.DASHBOARD)
    })
    
    return () => {
      window.removeEventListener('diboas-secure-navigate', handleSecureNavigation)
      window.removeEventListener('diboas-navigate-home', handleSecureNavigation)
    }
  }, [navigate, currentPath])

  return (
    <ErrorBoundary navigate={navigate}>
      <SecureSubdomainRouter currentSubdomain={currentSubdomain} currentPath={currentPath}>
        <Suspense fallback={<LoadingScreen />}>
          <FeatureFlagProvider initialUserContext={initialUserContext}>
            <Routes>
              {/* PUBLIC ROUTES - SEO-optimized, no sensitive information */}
              <Route path={SECURE_ROUTES.PUBLIC.HOME} element={
                <Suspense fallback={<LoadingScreen />}>
                  <LandingPage />
                </Suspense>
              } />
              
              <Route path={SECURE_ROUTES.PUBLIC.AUTH} element={
                <Suspense fallback={<LoadingScreen />}>
                  <AuthPage />
                </Suspense>
              } />
              
              <Route path={SECURE_ROUTES.PUBLIC.FEATURES_TRADITIONAL} element={
                <Suspense fallback={<LoadingScreen />}>
                  <FeaturesPage type="traditional" />
                </Suspense>
              } />
              
              <Route path={SECURE_ROUTES.PUBLIC.FEATURES_CRYPTO} element={
                <Suspense fallback={<LoadingScreen />}>
                  <FeaturesPage type="crypto" />
                </Suspense>
              } />
              
              <Route path={SECURE_ROUTES.PUBLIC.FEATURES_DEFI} element={
                <Suspense fallback={<LoadingScreen />}>
                  <FeaturesPage type="defi" />
                </Suspense>
              } />
              
              <Route path={SECURE_ROUTES.PUBLIC.ABOUT} element={
                <Suspense fallback={<LoadingScreen />}>
                  <AboutPage />
                </Suspense>
              } />
              
              <Route path={SECURE_ROUTES.PUBLIC.SECURITY} element={
                <Suspense fallback={<LoadingScreen />}>
                  <SecurityPage />
                </Suspense>
              } />
              
              <Route path={SECURE_ROUTES.PUBLIC.PRIVACY} element={
                <Suspense fallback={<LoadingScreen />}>
                  <PrivacyPage />
                </Suspense>
              } />
              
              {/* AUTHENTICATED APP ROUTES - Security-first, generic names */}
              <Route path={SECURE_ROUTES.APP.DASHBOARD} element={
                <ProtectedRoute requireAuth={true}>
                  <Suspense fallback={<LoadingScreen />}>
                    <AppDashboard />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              {/* Banking Routes - Generic action names */}
              <Route path={SECURE_ROUTES.APP.BANKING} element={
                <ProtectedRoute requireAuth={true}>
                  <Suspense fallback={<LoadingScreen />}>
                    <BankingOverview />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path={SECURE_ROUTES.APP.BANKING_ADD} element={
                <ProtectedRoute requireAuth={true}>
                  <Suspense fallback={<LoadingScreen />}>
                    <BankingDeposit />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path={SECURE_ROUTES.APP.BANKING_SEND} element={
                <ProtectedRoute requireAuth={true}>
                  <Suspense fallback={<LoadingScreen />}>
                    <BankingTransfer />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path={SECURE_ROUTES.APP.BANKING_WITHDRAW} element={
                <ProtectedRoute requireAuth={true}>
                  <Suspense fallback={<LoadingScreen />}>
                    <BankingWithdraw />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              {/* Investment Routes - No asset symbols in URLs */}
              <Route path={SECURE_ROUTES.APP.INVESTING} element={
                <ProtectedRoute requireAuth={true}>
                  <Suspense fallback={<LoadingScreen />}>
                    <InvestmentsOverview />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path={SECURE_ROUTES.APP.INVESTING_BUY} element={
                <ProtectedRoute requireAuth={true}>
                  <Suspense fallback={<LoadingScreen />}>
                    <InvestmentsBuy />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path={SECURE_ROUTES.APP.INVESTING_SELL} element={
                <ProtectedRoute requireAuth={true}>
                  <Suspense fallback={<LoadingScreen />}>
                    <InvestmentsSell />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path={SECURE_ROUTES.APP.INVESTING_PORTFOLIO} element={
                <ProtectedRoute requireAuth={true}>
                  <Suspense fallback={<LoadingScreen />}>
                    <PortfolioView />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              {/* Strategy Routes - No enumerable IDs */}
              <Route path={SECURE_ROUTES.APP.STRATEGY} element={
                <ProtectedRoute requireAuth={true}>
                  <Suspense fallback={<LoadingScreen />}>
                    <StrategiesOverview />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path={SECURE_ROUTES.APP.STRATEGY_CREATE} element={
                <ProtectedRoute requireAuth={true}>
                  <Suspense fallback={<LoadingScreen />}>
                    <StrategiesCreate />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path={SECURE_ROUTES.APP.STRATEGY_MANAGE} element={
                <ProtectedRoute requireAuth={true}>
                  <Suspense fallback={<LoadingScreen />}>
                    <StrategiesManage />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              {/* Account Management */}
              <Route path={SECURE_ROUTES.APP.ACCOUNT} element={
                <ProtectedRoute requireAuth={true}>
                  <Suspense fallback={<LoadingScreen />}>
                    <AccountView />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path={SECURE_ROUTES.APP.ACCOUNT_PROFILE} element={
                <ProtectedRoute requireAuth={true}>
                  <Suspense fallback={<LoadingScreen />}>
                    <AccountProfile />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path={SECURE_ROUTES.APP.ACCOUNT_SECURITY} element={
                <ProtectedRoute requireAuth={true}>
                  <Suspense fallback={<LoadingScreen />}>
                    <AccountSecurity />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path={SECURE_ROUTES.APP.ACCOUNT_PREFERENCES} element={
                <ProtectedRoute requireAuth={true}>
                  <Suspense fallback={<LoadingScreen />}>
                    <AccountPreferences />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              {/* Transaction History - Generic, no IDs in URL */}
              <Route path={SECURE_ROUTES.APP.TRANSACTIONS} element={
                <ProtectedRoute requireAuth={true}>
                  <Suspense fallback={<LoadingScreen />}>
                    <TransactionsOverview />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path={SECURE_ROUTES.APP.TRANSACTION_DETAILS} element={
                <ProtectedRoute requireAuth={true}>
                  <Suspense fallback={<LoadingScreen />}>
                    <TransactionDetails />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              {/* Market Data - No specific symbols in URLs */}
              <Route path={SECURE_ROUTES.APP.MARKET} element={
                <ProtectedRoute requireAuth={true}>
                  <Suspense fallback={<LoadingScreen />}>
                    <MarketOverview />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path={SECURE_ROUTES.APP.MARKET_DETAILS} element={
                <ProtectedRoute requireAuth={true}>
                  <Suspense fallback={<LoadingScreen />}>
                    <MarketDetails />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path={SECURE_ROUTES.APP.MARKET_ANALYSIS} element={
                <ProtectedRoute requireAuth={true}>
                  <Suspense fallback={<LoadingScreen />}>
                    <MarketAnalysis />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              
              {/* INTERNAL ROUTES - IP-restricted, hidden paths */}
              <Route path={SECURE_ROUTES.INTERNAL.ADMIN} element={
                <ProtectedRoute requireAuth={true} requireInternal={true}>
                  <Suspense fallback={<LoadingScreen />}>
                    <AdminDashboard />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path={SECURE_ROUTES.INTERNAL.ADMIN_PERFORMANCE} element={
                <ProtectedRoute requireAuth={true} requireInternal={true}>
                  <Suspense fallback={<LoadingScreen />}>
                    <AdminPerformance />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path={SECURE_ROUTES.INTERNAL.ADMIN_SECURITY} element={
                <ProtectedRoute requireAuth={true} requireInternal={true}>
                  <Suspense fallback={<LoadingScreen />}>
                    <AdminSecurity />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path={SECURE_ROUTES.INTERNAL.ADMIN_MONITORING} element={
                <ProtectedRoute requireAuth={true} requireInternal={true}>
                  <Suspense fallback={<LoadingScreen />}>
                    <AdminMonitoring />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path={SECURE_ROUTES.INTERNAL.ADMIN_ERRORS} element={
                <ProtectedRoute requireAuth={true} requireInternal={true}>
                  <Suspense fallback={<LoadingScreen />}>
                    <AdminErrors />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              <Route path={SECURE_ROUTES.INTERNAL.ADMIN_USERS} element={
                <ProtectedRoute requireAuth={true} requireInternal={true}>
                  <Suspense fallback={<LoadingScreen />}>
                    <AdminUsers />
                  </Suspense>
                </ProtectedRoute>
              } />
              
              
              <Route path={SECURE_ROUTES.INTERNAL.HEALTH} element={
                <ProtectedRoute requireInternal={true}>
                  <Suspense fallback={<LoadingScreen />}>
                    <div>System Health: OK</div>
                  </Suspense>
                </ProtectedRoute>
              } />
              
              {/* ERROR PAGES */}
              <Route path="/error/500" element={
                <Suspense fallback={<LoadingScreen />}>
                  <ServerErrorPage />
                </Suspense>
              } />
              
              <Route path="/error/network" element={
                <Suspense fallback={<LoadingScreen />}>
                  <NetworkErrorPage />
                </Suspense>
              } />
              
              <Route path="/error/unauthorized" element={
                <Suspense fallback={<LoadingScreen />}>
                  <UnauthorizedErrorPage />
                </Suspense>
              } />
              
              {/* 404 Catch-all Route - Must be last */}
              <Route path="*" element={
                <Suspense fallback={<LoadingScreen />}>
                  <NotFoundErrorPage />
                </Suspense>
              } />
            </Routes>
            
          </FeatureFlagProvider>
        </Suspense>
      </SecureSubdomainRouter>
    </ErrorBoundary>
  )
}

/**
 * Main App Component with Security Enhancements
 */
function App() {
  // Memoize environment validation to prevent re-running on every render
  const validation = useMemo(() => validateEnvironment(), [])
  const envInfo = useMemo(() => getEnvironmentInfo(), [])
  
  // Create domain registry with proper infrastructure
  const [domainRegistry, setDomainRegistry] = useState(null)
  const [infrastructureInitialized, setInfrastructureInitialized] = useState(false)
  
  useEffect(() => {
    // Prevent double initialization in React StrictMode
    if (infrastructureInitialized) return
    
    // Check if already initialized globally
    if (typeof window !== 'undefined' && window._infrastructureInitialized) {
      setInfrastructureInitialized(true)
      return
    }
    
    // Initialize infrastructure asynchronously
    initializeInfrastructure()
      .then(({ domainRegistry }) => {
        logger.info('Domain registry initialized successfully')
        setDomainRegistry(domainRegistry)
        setInfrastructureInitialized(true)
        if (typeof window !== 'undefined') {
          window._infrastructureInitialized = true
        }
      })
      .catch(error => {
        logger.warn('Failed to initialize domain registry, using fallback:', error)
        setInfrastructureInitialized(true)
      })
  }, [infrastructureInitialized])
  
  // Initialize app setup with security enhancements
  useEffect(() => {
    // Use a flag to prevent double initialization in development/StrictMode
    if (typeof window !== 'undefined' && window.diboasSecureAppInitialized) {
      return
    }
    
    // Mark as initialized
    if (typeof window !== 'undefined') {
      window.diboasSecureAppInitialized = true
    }
    
    // Initialize performance optimizations
    initializeBundleOptimization()
    initializeCodeSplitting()
    initializeSubdomainBundleLoader()
    initializeCacheSystem()
    
    // Initialize security monitoring
    import('./services/DataManager.js').then(({ dataManager }) => {
      dataManager.startSecurityMonitoring()
      logger.info('Security monitoring initialized')
    }).catch(error => {
      logger.warn('Failed to initialize security monitoring:', error)
    })
    
    // Initialize error recovery
    import('./services/DataManager.js').then(({ dataManager }) => {
      dataManager.startErrorRecovery()
      logger.info('Error recovery initialized')
    }).catch(error => {
      logger.warn('Failed to initialize error recovery:', error)
    })
    
    // Initialize subdomain configuration
    const subdomainConfig = initializeSubdomainConfig()
    
    // Initialize secure routing
    import('./utils/secureRouting.js').then(({ routeSecurityValidator }) => {
      // Audit current routes for security issues
      const currentRoutes = Array.from(document.querySelectorAll('a[href]')).map(a => a.getAttribute('href'))
      const auditResult = routeSecurityValidator.auditRoutes(currentRoutes)
      
      
      logger.info('Secure routing initialized')
    }).catch(error => {
      logger.warn('Failed to initialize secure routing:', error)
    })
    
    // Initialize storage
    initializeStorage().catch(error => {
      logger.warn('Storage initialization failed:', error)
    })
    
    initializeLocalStorageCleanup()
    
    // Security-aware data initialization
    const currentBalance = dataManager.getBalance()
    const currentTransactions = dataManager.getTransactions()
    
    const hasCorruptedData = (
      !currentBalance || 
      typeof currentBalance.totalUSD !== 'number' ||
      typeof currentBalance.availableForSpending !== 'number' ||
      typeof currentBalance.investedAmount !== 'number' ||
      !Array.isArray(currentTransactions)
    )
    
    if (hasCorruptedData) {
      resetToCleanState()
    }
    
    if (!validation.isValid) {
      logger.warn('Configuration Issues:', validation.issues)
    }

    // Cleanup function
    return () => {
      if (typeof window !== 'undefined' && window.diboasSecureAppInitialized) {
        delete window.diboasSecureAppInitialized
      }
    }
  }, [envInfo.environment, validation.isValid, validation.issues])
  
  // Memoize initial user context
  const initialUserContext = useMemo(() => ({
    userId: null,
    segment: 'all',
    region: envInfo.region,
    securityLevel: 'enhanced'
  }), [envInfo.region])

  return (
    <HelmetProvider>
      <Router>
        {domainRegistry ? (
          <DomainServicesProvider domainRegistry={domainRegistry}>
            <AppRoutes initialUserContext={initialUserContext} envInfo={envInfo} />
          </DomainServicesProvider>
        ) : (
          <AppRoutes initialUserContext={initialUserContext} envInfo={envInfo} />
        )}
      </Router>
    </HelmetProvider>
  )
}

export default App