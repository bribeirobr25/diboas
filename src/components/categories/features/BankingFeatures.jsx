import React from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../ui/card'
import { Button } from '../../ui/button'
import { Badge } from '../../ui/badge'
import { 
  Building2, 
  CreditCard, 
  Shield, 
  Globe, 
  Banknote,
  PiggyBank,
  Receipt,
  Lock
} from 'lucide-react'

const BankingFeatures = () => {
  const navigate = useNavigate()

  const features = [
    {
      icon: Building2,
      title: 'Traditional Banking Integration',
      description: 'Seamlessly connect your existing bank accounts and manage all your finances in one place.',
      highlights: ['Multi-bank support', 'Real-time sync', 'Secure connections']
    },
    {
      icon: CreditCard,
      title: 'Smart Debit Cards',
      description: 'Physical and virtual cards with advanced spending controls and instant notifications.',
      highlights: ['Instant issuance', 'Spending limits', 'Category controls']
    },
    {
      icon: Globe,
      title: 'International Transfers',
      description: 'Send money globally with competitive exchange rates and minimal fees.',
      highlights: ['160+ countries', 'Real exchange rates', 'Fast processing']
    },
    {
      icon: Banknote,
      title: 'Direct Deposits',
      description: 'Receive your paycheck up to 2 days early with our direct deposit feature.',
      highlights: ['Early access', 'Automatic routing', 'Split deposits']
    },
    {
      icon: PiggyBank,
      title: 'Savings Goals',
      description: 'Create and track savings goals with automated rules and visual progress tracking.',
      highlights: ['Auto-save rules', 'Goal tracking', 'Interest earning']
    },
    {
      icon: Receipt,
      title: 'Bill Management',
      description: 'Never miss a payment with intelligent bill tracking and automated payments.',
      highlights: ['Bill reminders', 'Auto-pay setup', 'Payment history']
    }
  ]

  const securityFeatures = [
    'FDIC insured up to $250,000',
    'Bank-level 256-bit encryption',
    'Biometric authentication',
    'Real-time fraud monitoring',
    'Zero liability protection',
    'PCI DSS compliant'
  ]

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      {/* Hero Section */}
      <section className="relative py-20 px-4">
        <div className="max-w-6xl mx-auto text-center">
          <Badge className="mb-4" variant="secondary">Traditional Banking Reimagined</Badge>
          <h1 className="text-4xl md:text-6xl font-bold mb-6 bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
            Banking Features
          </h1>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto mb-8">
            Experience the security and familiarity of traditional banking with the innovation and convenience 
            of modern technology. All your banking needs in one unified platform.
          </p>
          <div className="flex gap-4 justify-center">
            <Button size="lg" onClick={() => navigate('/auth')}>
              Get Started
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
            Everything You Need for Modern Banking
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

      {/* Security Section */}
      <section className="py-20 px-4 bg-muted/30">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <Shield className="w-16 h-16 text-primary mx-auto mb-4" />
            <h2 className="text-3xl font-bold mb-4">Bank-Level Security</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Your security is our top priority. We use the same security standards as major banks 
              to protect your money and personal information.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-w-4xl mx-auto">
            {securityFeatures.map((feature, index) => (
              <div key={index} className="flex items-center gap-3 p-4 bg-background rounded-lg">
                <Lock className="w-5 h-5 text-primary flex-shrink-0" />
                <span className="text-sm">{feature}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl font-bold mb-4">
            Ready to Experience Better Banking?
          </h2>
          <p className="text-xl text-muted-foreground mb-8">
            Join thousands of users who have already made the switch to smarter banking.
          </p>
          <Button size="lg" onClick={() => navigate('/auth')}>
            Open Your Account Today
          </Button>
        </div>
      </section>
    </div>
  )
}

export default BankingFeatures