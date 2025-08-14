/**
 * SSO Login Form Component
 * Unified login experience across all subdomains
 */

import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '../ui/card.jsx'
import { Button } from '../ui/button.jsx'
import { Input } from '../ui/input.jsx'
import { Label } from '../ui/label.jsx'
import { Checkbox } from '../ui/checkbox.jsx'
import { Alert, AlertDescription } from '../ui/alert.jsx'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs.jsx'
import { Badge } from '../ui/badge.jsx'
import { 
  Mail, 
  Lock, 
  Eye, 
  EyeOff, 
  AlertCircle, 
  Loader2, 
  Chrome,
  Github,
  Twitter,
  Wallet,
  Shield,
  ArrowRight
} from 'lucide-react'
import { useAuth } from '../../middleware/authMiddleware.js'
import { detectCurrentSubdomain, buildSubdomainUrl, navigateToSubdomain } from '../../config/subdomains.js'
import { isFeatureEnabled } from '../../config/featureFlags.js'
import { useSubdomainFeatureFlag } from '../../hooks/useSubdomainFeatureFlags.js'
import diBoaSLogo from '../../assets/diboas-logo.png'

// Social login providers
const SOCIAL_PROVIDERS = [
  { id: 'google', name: 'Google', icon: Chrome, color: 'bg-white hover:bg-gray-50 text-gray-900 border' },
  { id: 'github', name: 'GitHub', icon: Github, color: 'bg-gray-900 hover:bg-gray-800 text-white' },
  { id: 'twitter', name: 'X', icon: Twitter, color: 'bg-black hover:bg-gray-900 text-white' }
]

// Wallet providers
const WALLET_PROVIDERS = [
  { id: 'metamask', name: 'MetaMask', icon: Wallet, color: 'bg-orange-500 hover:bg-orange-600 text-white' },
  { id: 'phantom', name: 'Phantom', icon: Wallet, color: 'bg-purple-600 hover:bg-purple-700 text-white' }
]

export default function SSOLoginForm({ mode = 'login' }) {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { login, isLoading: authLoading, error: authError } = useAuth()
  
  // Form state
  const [formMode, setFormMode] = useState(mode)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)
  
  // Feature flags
  const { isEnabled: socialLoginEnabled } = useSubdomainFeatureFlag('SOCIAL_LOGIN_PROVIDERS')
  const { isEnabled: cryptoWalletEnabled } = useSubdomainFeatureFlag('CRYPTO_WALLET_INTEGRATION')
  const { isEnabled: enhancedAuthEnabled } = useSubdomainFeatureFlag('ENHANCED_AUTHENTICATION')
  
  // Get return URL and subdomain
  const returnUrl = searchParams.get('returnUrl') || '/'
  const targetSubdomain = searchParams.get('subdomain') || detectCurrentSubdomain()
  
  useEffect(() => {
    // Clear messages when switching modes
    setError(null)
    setSuccessMessage(null)
  }, [formMode])
  
  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setSuccessMessage(null)
    
    // Validation
    if (!email || !password) {
      setError('Please fill in all fields')
      return
    }
    
    if (formMode === 'signup' && password !== confirmPassword) {
      setError('Passwords do not match')
      return
    }
    
    if (formMode === 'signup' && password.length < 8) {
      setError('Password must be at least 8 characters')
      return
    }
    
    setIsLoading(true)
    
    try {
      if (formMode === 'login') {
        const result = await login({ 
          email, 
          password, 
          rememberMe,
          subdomain: targetSubdomain 
        })
        
        if (result.success) {
          // Redirect to target subdomain and path
          navigateToSubdomain(targetSubdomain, returnUrl, false, navigate)
        } else {
          setError(result.error || 'Login failed')
        }
      } else if (formMode === 'signup') {
        // Implement signup logic
        const response = await fetch('/api/auth/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password })
        })
        
        if (response.ok) {
          setSuccessMessage('Account created! Please check your email to verify.')
          setFormMode('login')
        } else {
          const data = await response.json()
          setError(data.message || 'Signup failed')
        }
      } else if (formMode === 'forgot') {
        // Implement forgot password logic
        const response = await fetch('/api/auth/forgot-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email })
        })
        
        if (response.ok) {
          setSuccessMessage('Password reset link sent to your email')
          setFormMode('login')
        } else {
          const data = await response.json()
          setError(data.message || 'Failed to send reset email')
        }
      }
    } catch (err) {
      setError(err.message || 'An error occurred')
    } finally {
      setIsLoading(false)
    }
  }
  
  const handleSocialLogin = async (provider) => {
    setError(null)
    
    try {
      // Redirect to OAuth provider (external URL, must use window.location)
      const authUrl = `/api/auth/social/${provider}?returnUrl=${encodeURIComponent(returnUrl)}&subdomain=${targetSubdomain}`
      window.location.href = authUrl
    } catch (err) {
      setError(`Failed to login with ${provider}`)
    }
  }
  
  const handleWalletConnect = async (wallet) => {
    setError(null)
    
    try {
      // Implement wallet connection logic
      if (wallet === 'metamask' && window.ethereum) {
        const accounts = await window.ethereum.request({ 
          method: 'eth_requestAccounts' 
        })
        
        if (accounts.length > 0) {
          // Authenticate with wallet address
          const result = await login({
            walletAddress: accounts[0],
            walletType: 'metamask',
            subdomain: targetSubdomain
          })
          
          if (result.success) {
            navigateToSubdomain(targetSubdomain, returnUrl, false, navigate)
          } else {
            setError(result.error || 'Wallet authentication failed')
          }
        }
      } else {
        setError(`${wallet} wallet not detected`)
      }
    } catch (err) {
      setError(`Failed to connect ${wallet} wallet`)
    }
  }
  
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1">
          <div className="flex items-center justify-center mb-6">
            <img src={diBoaSLogo} alt="diBoaS" className="h-10 w-auto" />
          </div>
          
          <CardTitle className="text-2xl text-center">
            {formMode === 'login' && 'Welcome back'}
            {formMode === 'signup' && 'Create an account'}
            {formMode === 'forgot' && 'Reset password'}
          </CardTitle>
          
          <CardDescription className="text-center">
            {formMode === 'login' && 'Sign in to access your unified finance platform'}
            {formMode === 'signup' && 'Start your journey to financial freedom'}
            {formMode === 'forgot' && 'Enter your email to receive a reset link'}
          </CardDescription>
          
          {targetSubdomain !== 'www' && (
            <div className="flex justify-center mt-2">
              <Badge variant="outline" className="font-mono">
                Accessing: {targetSubdomain}.diboas.com
              </Badge>
            </div>
          )}
        </CardHeader>
        
        <CardContent>
          {/* Enhanced security notice */}
          {enhancedAuthEnabled && formMode === 'login' && (
            <Alert className="mb-4">
              <Shield className="h-4 w-4" />
              <AlertDescription>
                Enhanced security with biometric authentication and MFA enabled
              </AlertDescription>
            </Alert>
          )}
          
          {/* Error/Success messages */}
          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          
          {successMessage && (
            <Alert className="mb-4 border-green-200 bg-green-50">
              <AlertDescription className="text-green-800">
                {successMessage}
              </AlertDescription>
            </Alert>
          )}
          
          {/* Login methods tabs */}
          {formMode === 'login' && (socialLoginEnabled || cryptoWalletEnabled) && (
            <Tabs defaultValue="email" className="mb-6">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="email">Email</TabsTrigger>
                {socialLoginEnabled && <TabsTrigger value="social">Social</TabsTrigger>}
                {cryptoWalletEnabled && <TabsTrigger value="wallet">Wallet</TabsTrigger>}
              </TabsList>
              
              <TabsContent value="email">
                <EmailLoginForm />
              </TabsContent>
              
              {socialLoginEnabled && (
                <TabsContent value="social">
                  <SocialLoginOptions />
                </TabsContent>
              )}
              
              {cryptoWalletEnabled && (
                <TabsContent value="wallet">
                  <WalletLoginOptions />
                </TabsContent>
              )}
            </Tabs>
          )}
          
          {/* Standard email form */}
          {(formMode !== 'login' || (!socialLoginEnabled && !cryptoWalletEnabled)) && (
            <EmailLoginForm />
          )}
        </CardContent>
        
        <CardFooter className="flex flex-col space-y-4">
          {formMode === 'login' && (
            <>
              <div className="text-sm text-center text-gray-600">
                Don't have an account?{' '}
                <button
                  type="button"
                  onClick={() => setFormMode('signup')}
                  className="font-medium text-blue-600 hover:text-blue-500"
                >
                  Sign up
                </button>
              </div>
              
              <button
                type="button"
                onClick={() => setFormMode('forgot')}
                className="text-sm text-gray-500 hover:text-gray-700"
              >
                Forgot your password?
              </button>
            </>
          )}
          
          {formMode === 'signup' && (
            <div className="text-sm text-center text-gray-600">
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => setFormMode('login')}
                className="font-medium text-blue-600 hover:text-blue-500"
              >
                Sign in
              </button>
            </div>
          )}
          
          {formMode === 'forgot' && (
            <div className="text-sm text-center text-gray-600">
              Remember your password?{' '}
              <button
                type="button"
                onClick={() => setFormMode('login')}
                className="font-medium text-blue-600 hover:text-blue-500"
              >
                Sign in
              </button>
            </div>
          )}
          
          <div className="text-xs text-center text-gray-500">
            By continuing, you agree to our{' '}
            <a href="/terms" className="underline hover:text-gray-700">
              Terms of Service
            </a>{' '}
            and{' '}
            <a href="/privacy" className="underline hover:text-gray-700">
              Privacy Policy
            </a>
          </div>
        </CardFooter>
      </Card>
    </div>
  )
  
  // Email login form component
  function EmailLoginForm() {
    return (
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <div className="relative">
            <Mail className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
            <Input
              id="email"
              type="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="pl-10"
              required
              disabled={isLoading || authLoading}
            />
          </div>
        </div>
        
        {formMode !== 'forgot' && (
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-10 pr-10"
                required
                disabled={isLoading || authLoading}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
        )}
        
        {formMode === 'signup' && (
          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Confirm Password</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <Input
                id="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                placeholder="Confirm your password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="pl-10"
                required
                disabled={isLoading || authLoading}
              />
            </div>
          </div>
        )}
        
        {formMode === 'login' && (
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <Checkbox
                id="remember"
                checked={rememberMe}
                onCheckedChange={setRememberMe}
                disabled={isLoading || authLoading}
              />
              <Label htmlFor="remember" className="ml-2 text-sm text-gray-600">
                Remember me
              </Label>
            </div>
          </div>
        )}
        
        <Button 
          type="submit" 
          className="w-full"
          disabled={isLoading || authLoading}
        >
          {(isLoading || authLoading) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {formMode === 'login' && 'Sign in'}
          {formMode === 'signup' && 'Create account'}
          {formMode === 'forgot' && 'Send reset link'}
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </form>
    )
  }
  
  // Social login options component
  function SocialLoginOptions() {
    return (
      <div className="space-y-3">
        <p className="text-sm text-center text-gray-600 mb-4">
          Sign in with your favorite platform
        </p>
        
        {SOCIAL_PROVIDERS.map((provider) => {
          const Icon = provider.icon
          return (
            <Button
              key={provider.id}
              type="button"
              variant="outline"
              className={`w-full ${provider.color}`}
              onClick={() => handleSocialLogin(provider.id)}
              disabled={isLoading}
            >
              <Icon className="mr-2 h-4 w-4" />
              Continue with {provider.name}
            </Button>
          )
        })}
      </div>
    )
  }
  
  // Wallet login options component
  function WalletLoginOptions() {
    return (
      <div className="space-y-3">
        <p className="text-sm text-center text-gray-600 mb-4">
          Connect your crypto wallet
        </p>
        
        {WALLET_PROVIDERS.map((provider) => {
          const Icon = provider.icon
          return (
            <Button
              key={provider.id}
              type="button"
              variant="outline"
              className={`w-full ${provider.color}`}
              onClick={() => handleWalletConnect(provider.id)}
              disabled={isLoading}
            >
              <Icon className="mr-2 h-4 w-4" />
              Connect {provider.name}
            </Button>
          )
        })}
        
        <p className="text-xs text-center text-gray-500 mt-4">
          Make sure you're connected to the correct network
        </p>
      </div>
    )
  }
}