import React from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../ui/card'
import { Button } from '../../ui/button'
import { Badge } from '../../ui/badge'
import { 
  Target, 
  Brain, 
  Layers, 
  DollarSign,
  TrendingUp,
  Shield,
  Sparkles,
  BarChart
} from 'lucide-react'

const StrategyFeatures = () => {
  const navigate = useNavigate()

  const features = [
    {
      icon: Brain,
      title: 'AI-Powered Strategies',
      description: 'Leverage machine learning algorithms to optimize your yield farming and liquidity provision.',
      highlights: ['Smart routing', 'Risk optimization', 'Auto-compounding']
    },
    {
      icon: Layers,
      title: 'Multi-Protocol Integration',
      description: 'Access the best yields across Ethereum, BSC, Polygon, and other major DeFi ecosystems.',
      highlights: ['Cross-chain yields', '50+ protocols', 'One-click deployment']
    },
    {
      icon: Target,
      title: 'Goal-Based Strategies',
      description: 'Set your financial goals and let our strategies work to achieve them automatically.',
      highlights: ['Custom objectives', 'Risk profiles', 'Progress tracking']
    },
    {
      icon: DollarSign,
      title: 'Yield Optimization',
      description: 'Maximize returns with automated yield farming strategies across multiple protocols.',
      highlights: ['Auto-harvest', 'Gas optimization', 'Compound interest']
    },
    {
      icon: Shield,
      title: 'Risk Management',
      description: 'Built-in safeguards to protect your capital with stop-loss and risk monitoring.',
      highlights: ['Impermanent loss protection', 'Smart stops', 'Risk scoring']
    },
    {
      icon: Sparkles,
      title: 'No-Code Strategy Builder',
      description: 'Create custom DeFi strategies without writing a single line of code.',
      highlights: ['Visual builder', 'Backtesting', 'Community templates']
    }
  ]

  const popularStrategies = [
    {
      name: 'Stable Yield Hunter',
      apy: '8-12%',
      risk: 'Low',
      description: 'Earn consistent yields on stablecoins'
    },
    {
      name: 'ETH Maximizer',
      apy: '15-25%',
      risk: 'Medium',
      description: 'Optimize ETH holdings across DeFi'
    },
    {
      name: 'Liquidity Provider Pro',
      apy: '20-40%',
      risk: 'Medium',
      description: 'Automated liquidity provision'
    },
    {
      name: 'DeFi Index',
      apy: '25-50%',
      risk: 'High',
      description: 'Diversified DeFi portfolio strategy'
    }
  ]

  const getRiskColor = (risk) => {
    switch(risk) {
      case 'Low': return 'text-green-600'
      case 'Medium': return 'text-yellow-600'
      case 'High': return 'text-red-600'
      default: return 'text-gray-600'
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      {/* Hero Section */}
      <section className="relative py-20 px-4">
        <div className="max-w-6xl mx-auto text-center">
          <Badge className="mb-4" variant="secondary">DeFi Automation</Badge>
          <h1 className="text-4xl md:text-6xl font-bold mb-6 bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
            DeFi Strategy Features
          </h1>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto mb-8">
            Put your crypto to work with automated DeFi strategies. Access institutional-grade 
            yield optimization without the complexity.
          </p>
          <div className="flex gap-4 justify-center">
            <Button size="lg" onClick={() => navigate('/auth')}>
              Start Earning
            </Button>
            <Button size="lg" variant="outline" onClick={() => navigate('/learn')}>
              Learn DeFi
            </Button>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-12">
            Automated DeFi Made Simple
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

      {/* Popular Strategies */}
      <section className="py-20 px-4 bg-muted/30">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold mb-4">Popular Strategies</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Choose from pre-built strategies or create your own. All strategies are backtested 
              and monitored 24/7.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            {popularStrategies.map((strategy, index) => (
              <Card key={index} className="p-6 hover:shadow-lg transition-shadow">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-xl font-semibold mb-1">{strategy.name}</h3>
                    <p className="text-muted-foreground text-sm">{strategy.description}</p>
                  </div>
                  <Badge variant="outline" className={getRiskColor(strategy.risk)}>
                    {strategy.risk} Risk
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-green-600" />
                    <span className="text-2xl font-bold text-green-600">{strategy.apy}</span>
                    <span className="text-sm text-muted-foreground">APY</span>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => navigate('/strategies')}>
                    Deploy
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 px-4">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-12">
            Start Earning in 3 Simple Steps
          </h2>
          <div className="space-y-8">
            <div className="flex gap-6 items-start">
              <div className="flex-shrink-0 w-12 h-12 bg-primary rounded-full flex items-center justify-center text-primary-foreground font-bold">
                1
              </div>
              <div>
                <h3 className="text-xl font-semibold mb-2">Choose Your Strategy</h3>
                <p className="text-muted-foreground">
                  Select from pre-built strategies or create your own based on your goals and risk tolerance.
                </p>
              </div>
            </div>
            <div className="flex gap-6 items-start">
              <div className="flex-shrink-0 w-12 h-12 bg-primary rounded-full flex items-center justify-center text-primary-foreground font-bold">
                2
              </div>
              <div>
                <h3 className="text-xl font-semibold mb-2">Deploy Your Capital</h3>
                <p className="text-muted-foreground">
                  Allocate your crypto to the strategy. Our smart contracts handle the rest automatically.
                </p>
              </div>
            </div>
            <div className="flex gap-6 items-start">
              <div className="flex-shrink-0 w-12 h-12 bg-primary rounded-full flex items-center justify-center text-primary-foreground font-bold">
                3
              </div>
              <div>
                <h3 className="text-xl font-semibold mb-2">Track & Optimize</h3>
                <p className="text-muted-foreground">
                  Monitor performance in real-time. Withdraw anytime or let strategies compound your gains.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-20 px-4 bg-muted/30">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 text-center">
            <div>
              <div className="text-4xl font-bold text-primary mb-2">$2.5B+</div>
              <div className="text-muted-foreground">Total Value Locked</div>
            </div>
            <div>
              <div className="text-4xl font-bold text-primary mb-2">50K+</div>
              <div className="text-muted-foreground">Active Strategies</div>
            </div>
            <div>
              <div className="text-4xl font-bold text-primary mb-2">23%</div>
              <div className="text-muted-foreground">Average APY</div>
            </div>
            <div>
              <div className="text-4xl font-bold text-primary mb-2">0</div>
              <div className="text-muted-foreground">Security Incidents</div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl font-bold mb-4">
            Ready to Maximize Your Crypto Yields?
          </h2>
          <p className="text-xl text-muted-foreground mb-8">
            Join thousands earning passive income with automated DeFi strategies.
          </p>
          <div className="flex gap-4 justify-center">
            <Button size="lg" onClick={() => navigate('/auth')}>
              Get Started Now
            </Button>
            <Button size="lg" variant="outline" onClick={() => navigate('/strategies')}>
              Explore Strategies
            </Button>
          </div>
        </div>
      </section>
    </div>
  )
}

export default StrategyFeatures