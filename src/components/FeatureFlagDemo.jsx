/**
 * Feature Flag Demo Component
 * Demonstrates how to use subdomain-aware feature flags in React components
 */

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card.jsx'
import { Button } from './ui/button.jsx'
import { Badge } from './ui/badge.jsx'
import { Switch } from './ui/switch.jsx'
import { 
  useSubdomainFeatureFlag, 
  useSubdomainEnabledFeatures, 
  useSubdomainFeatureGate,
  toggleSubdomainFeatureFlag,
  getSubdomainFeatureFlagDebugInfo 
} from '../hooks/useSubdomainFeatureFlags.js'
import { detectCurrentSubdomain } from '../config/subdomains.js'
import { Settings, Eye, EyeOff, Palette, Bell, Shield, TrendingUp } from 'lucide-react'

export default function FeatureFlagDemo() {
  const [showDebugInfo, setShowDebugInfo] = useState(false)
  const currentSubdomain = detectCurrentSubdomain()
  
  // Example feature flag hooks
  const { isEnabled: isDarkModeEnabled, isLoading: darkModeLoading } = useSubdomainFeatureFlag('DAPP_DARK_MODE')
  const { isEnabled: areNotificationsEnabled } = useSubdomainFeatureFlag('DAPP_NOTIFICATIONS')
  const { isEnabled: isPortfolioInsightsEnabled } = useSubdomainFeatureFlag('DAPP_PORTFOLIO_INSIGHTS')
  
  // Get all enabled features for current subdomain
  const { enabledFeatures, isLoading: featuresLoading } = useSubdomainEnabledFeatures()
  
  // Feature gate example
  const { isEnabled: isAdvancedChartsEnabled, FeatureGate: AdvancedChartsGate } = useSubdomainFeatureGate('DAPP_ADVANCED_CHARTS')
  
  const handleToggleFeature = async (flagName, enabled) => {
    const success = toggleSubdomainFeatureFlag(flagName, enabled)
    if (success) {
      // In a real app, you'd trigger a re-render or state update
      window.location.reload()
    }
  }
  
  const debugInfo = getSubdomainFeatureFlagDebugInfo()
  
  // Demo features for different subdomains
  const getSubdomainDemoFeatures = () => {
    switch (currentSubdomain) {
      case 'dapp':
        return [
          { flag: 'DAPP_DARK_MODE', name: 'Dark Mode', icon: Palette, description: 'Toggle dark/light theme' },
          { flag: 'DAPP_NOTIFICATIONS', name: 'Real-time Notifications', icon: Bell, description: 'Portfolio change alerts' },
          { flag: 'DAPP_PORTFOLIO_INSIGHTS', name: 'Portfolio Insights', icon: TrendingUp, description: 'Advanced analytics' },
          { flag: 'DAPP_NFT_SUPPORT', name: 'NFT Support', icon: Shield, description: 'NFT portfolio tracking' }
        ]
      case 'b2b':
        return [
          { flag: 'B2B_MULTI_ENTITY', name: 'Multi-Entity Management', icon: Settings, description: 'Manage multiple businesses' },
          { flag: 'B2B_TEAM_COLLABORATION', name: 'Team Collaboration', icon: Shield, description: 'Team permissions and workflows' }
        ]
      case 'learn':
        return [
          { flag: 'LEARN_INTERACTIVE_COURSES', name: 'Interactive Courses', icon: Settings, description: 'Interactive learning modules' },
          { flag: 'LEARN_GAMIFICATION', name: 'Gamification', icon: TrendingUp, description: 'Achievement system' }
        ]
      default:
        return [
          { flag: 'LANDING_HERO_VIDEO', name: 'Hero Video', icon: Eye, description: 'Video background on hero section' },
          { flag: 'LANDING_TESTIMONIALS', name: 'Testimonials', icon: Shield, description: 'Customer testimonials section' }
        ]
    }
  }
  
  const demoFeatures = getSubdomainDemoFeatures()
  
  if (featuresLoading || darkModeLoading) {
    return (
      <Card className="w-full max-w-4xl mx-auto">
        <CardContent className="p-8 text-center">
          Loading feature flags...
        </CardContent>
      </Card>
    )
  }
  
  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Settings className="w-5 h-5" />
                Feature Flag Demo
              </CardTitle>
              <CardDescription>
                Demonstrating subdomain-aware feature flags for {currentSubdomain} subdomain
              </CardDescription>
            </div>
            <Badge variant="outline" className="font-mono">
              {currentSubdomain}
            </Badge>
          </div>
        </CardHeader>
        
        <CardContent className="space-y-6">
          {/* Current Feature Status */}
          <div>
            <h3 className="text-lg font-semibold mb-3">Current Feature Status</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {demoFeatures.map(({ flag, name, icon: Icon, description }) => {
                const isEnabled = enabledFeatures[flag] || false
                return (
                  <Card key={flag} className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Icon className="w-5 h-5" />
                        <div>
                          <div className="font-medium">{name}</div>
                          <div className="text-sm text-gray-600">{description}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={isEnabled ? "default" : "secondary"}>
                          {isEnabled ? "ON" : "OFF"}
                        </Badge>
                        {process.env.NODE_ENV === 'development' && (
                          <Switch
                            checked={isEnabled}
                            onCheckedChange={(checked) => handleToggleFeature(flag, checked)}
                          />
                        )}
                      </div>
                    </div>
                  </Card>
                )
              })}
            </div>
          </div>
          
          {/* Feature Gate Example */}
          <div>
            <h3 className="text-lg font-semibold mb-3">Feature Gate Example</h3>
            <AdvancedChartsGate
              fallback={
                <Card className="p-4 border-dashed">
                  <div className="text-center text-gray-500">
                    Advanced Charts feature is disabled
                  </div>
                </Card>
              }
            >
              <Card className="p-4 bg-blue-50 border-blue-200">
                <div className="flex items-center gap-2 text-blue-800">
                  <TrendingUp className="w-5 h-5" />
                  <div className="font-medium">Advanced Charts Enabled!</div>
                </div>
                <div className="text-sm text-blue-600 mt-1">
                  This content only shows when DAPP_ADVANCED_CHARTS feature is enabled
                </div>
              </Card>
            </AdvancedChartsGate>
          </div>
          
          {/* Conditional Rendering Examples */}
          <div>
            <h3 className="text-lg font-semibold mb-3">Conditional Rendering</h3>
            <div className="space-y-2">
              {isDarkModeEnabled && (
                <div className="p-3 bg-gray-800 text-white rounded">
                  🌙 Dark mode is enabled! This UI element appears conditionally.
                </div>
              )}
              
              {areNotificationsEnabled && (
                <div className="p-3 bg-blue-100 text-blue-800 rounded">
                  🔔 Notifications are enabled! Users will receive real-time alerts.
                </div>
              )}
              
              {isPortfolioInsightsEnabled && (
                <div className="p-3 bg-green-100 text-green-800 rounded">
                  📊 Portfolio insights are available! Advanced analytics are shown.
                </div>
              )}
            </div>
          </div>
          
          {/* Debug Information */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-semibold">Debug Information</h3>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowDebugInfo(!showDebugInfo)}
              >
                {showDebugInfo ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                {showDebugInfo ? 'Hide' : 'Show'}
              </Button>
            </div>
            
            {showDebugInfo && (
              <Card className="p-4 bg-gray-50 font-mono text-sm">
                <pre>{JSON.stringify({
                  debugInfo,
                  enabledFeaturesSample: Object.entries(enabledFeatures).slice(0, 5),
                  totalEnabledFeatures: Object.values(enabledFeatures).filter(Boolean).length,
                  environment: process.env.NODE_ENV
                }, null, 2)}</pre>
              </Card>
            )}
          </div>
          
          {/* Development Tools */}
          {process.env.NODE_ENV === 'development' && (
            <div>
              <h3 className="text-lg font-semibold mb-3">Development Tools</h3>
              <div className="p-4 bg-yellow-50 border border-yellow-200 rounded">
                <div className="text-yellow-800 font-medium mb-2">
                  🛠️ Development Mode Detected
                </div>
                <div className="text-sm text-yellow-700 space-y-1">
                  <p>• Toggle switches are enabled for real-time testing</p>
                  <p>• Feature flag overrides are stored in localStorage</p>
                  <p>• Run <code>npm run feature-flags:list</code> to see all flags</p>
                  <p>• Use <code>npm run feature-flags:toggle</code> for CLI management</p>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}