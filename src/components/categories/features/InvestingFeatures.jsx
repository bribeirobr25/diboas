import React from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../ui/card'
import { Button } from '../../ui/button'
import { Badge } from '../../ui/badge'
import { 
  TrendingUp, 
  Coins, 
  BarChart3, 
  Wallet,
  ArrowUpDown,
  PieChart,
  Zap,
  Shield
} from 'lucide-react'

const InvestingFeatures = () => {
  const navigate = useNavigate()

  const features = [
    {
      icon: Coins,
      title: 'Diverse Crypto Portfolio',
      description: 'Access to 100+ cryptocurrencies including Bitcoin, Ethereum, and emerging altcoins.',
      highlights: ['Major cryptocurrencies', 'Emerging tokens', 'Real-time pricing']
    },
    {
      icon: ArrowUpDown,
      title: 'Instant Buy & Sell',
      description: 'Execute trades instantly with competitive spreads and transparent pricing.',
      highlights: ['One-click trading', 'Market & limit orders', 'No hidden fees']
    },
    {
      icon: BarChart3,
      title: 'Advanced Analytics',
      description: 'Professional-grade charts and technical indicators for informed decision making.',
      highlights: ['Live charts', 'Technical indicators', 'Market insights']
    },
    {
      icon: Wallet,
      title: 'Secure Wallet',
      description: 'Multi-signature cold storage with insurance protection for your digital assets.',
      highlights: ['Cold storage', 'Multi-sig security', 'Insurance coverage']
    },
    {
      icon: PieChart,
      title: 'Portfolio Management',
      description: 'Track performance, rebalance holdings, and optimize your investment strategy.',
      highlights: ['Auto-rebalancing', 'Performance tracking', 'Tax reporting']
    },
    {
      icon: Zap,
      title: 'Staking Rewards',
      description: 'Earn passive income by staking supported cryptocurrencies directly from your wallet.',
      highlights: ['Multiple assets', 'Competitive APY', 'Flexible terms']
    }
  ]

  const supportedAssets = [
    { name: 'Bitcoin', symbol: 'BTC', type: 'Major' },
    { name: 'Ethereum', symbol: 'ETH', type: 'Major' },
    { name: 'Solana', symbol: 'SOL', type: 'Layer 1' },
    { name: 'Polygon', symbol: 'MATIC', type: 'Layer 2' },
    { name: 'Chainlink', symbol: 'LINK', type: 'Oracle' },
    { name: 'Uniswap', symbol: 'UNI', type: 'DeFi' }
  ]

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      {/* Hero Section */}
      <section className="relative py-20 px-4">
        <div className="max-w-6xl mx-auto text-center">
          <Badge className="mb-4" variant="secondary">Crypto Made Simple</Badge>
          <h1 className="text-4xl md:text-6xl font-bold mb-6 bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
            Crypto Investing Features
          </h1>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto mb-8">
            Build your crypto portfolio with confidence. From Bitcoin to emerging altcoins, 
            access the digital economy with institutional-grade security and simplicity.
          </p>
          <div className="flex gap-4 justify-center">
            <Button size="lg" onClick={() => navigate('/auth')}>
              Start Investing
            </Button>
            <Button size="lg" variant="outline" onClick={() => navigate('/about')}>
              Learn More
            </Button>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-12">
            Professional Crypto Trading Made Easy
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, index) => (
              <Card key={index} className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <feature.icon className="w-12 h-12 text-primary mb-4" />
                  <CardTitle>{feature.title}</CardTitle>
                  <CardDescription>{feature.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {feature.highlights.map((highlight, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-sm">
                        <div className="w-1.5 h-1.5 bg-primary rounded-full" />
                        <span>{highlight}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Supported Assets */}
      <section className="py-20 px-4 bg-muted/30">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold mb-4">100+ Supported Cryptocurrencies</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Trade major cryptocurrencies and discover emerging projects across multiple blockchains.
            </p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
            {supportedAssets.map((asset, index) => (
              <Card key={index} className="text-center p-4">
                <div className="text-2xl font-bold mb-1">{asset.symbol}</div>
                <div className="text-sm text-muted-foreground">{asset.name}</div>
                <Badge variant="outline" className="mt-2 text-xs">{asset.type}</Badge>
              </Card>
            ))}
          </div>
          <div className="text-center">
            <Button variant="outline" onClick={() => navigate('/market')}>
              View All Assets
            </Button>
          </div>
        </div>
      </section>

      {/* Security Emphasis */}
      <section className="py-20 px-4">
        <div className="max-w-4xl mx-auto">
          <Card className="p-8">
            <div className="flex items-center gap-4 mb-6">
              <Shield className="w-12 h-12 text-primary" />
              <div>
                <h3 className="text-2xl font-bold">Institutional-Grade Security</h3>
                <p className="text-muted-foreground">Your crypto assets are protected by industry-leading security measures</p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full" />
                  <span>95% of assets in cold storage</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full" />
                  <span>Multi-signature wallets</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full" />
                  <span>Insurance coverage up to $250M</span>
                </div>
              </div>
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full" />
                  <span>24/7 security monitoring</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full" />
                  <span>SOC 2 Type II certified</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full" />
                  <span>Regular security audits</span>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl font-bold mb-4">
            Start Your Crypto Journey Today
          </h2>
          <p className="text-xl text-muted-foreground mb-8">
            Join millions of users building their financial future with cryptocurrency.
          </p>
          <div className="flex gap-4 justify-center">
            <Button size="lg" onClick={() => navigate('/auth')}>
              Create Account
            </Button>
            <Button size="lg" variant="outline" onClick={() => navigate('/learn')}>
              Learn Crypto Basics
            </Button>
          </div>
        </div>
      </section>
    </div>
  )
}

export default InvestingFeatures