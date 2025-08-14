/**
 * B2B Subdomain Page - Business-to-Business Platform
 * Professional financial solutions for businesses
 */

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.jsx'
import { Button } from '@/components/ui/button.jsx'
import { Badge } from '@/components/ui/badge.jsx'
import { 
  Building2,
  Users,
  BarChart3,
  Shield,
  Zap,
  Globe,
  ArrowRight,
  CheckCircle,
  Phone,
  Mail,
  Calendar
} from 'lucide-react'
import { PAGE_SEO_CONFIG, useSEO } from '../../utils/seoUtils.js'
import SEOHelmet from '../SEOHelmet.jsx'
import SubdomainSEO from '../SEO/SubdomainSEO.jsx'
import diBoaSLogo from '../../assets/diboas-logo.png'

const B2B_FEATURES = [
  {
    icon: Building2,
    title: 'Multi-Entity Management',
    description: 'Manage multiple business entities and subsidiaries from a single dashboard with role-based access control.'
  },
  {
    icon: Users,
    title: 'Team Collaboration',
    description: 'Enable your finance team to collaborate efficiently with customizable permissions and approval workflows.'
  },
  {
    icon: BarChart3,
    title: 'Advanced Analytics',
    description: 'Get deep insights into cash flows, investments, and financial performance with enterprise-grade reporting.'
  },
  {
    icon: Shield,
    title: 'Enterprise Security',
    description: 'Bank-level security with multi-factor authentication, audit trails, and compliance reporting.'
  }
]

const PRICING_TIERS = [
  {
    name: 'Starter',
    price: '$99',
    period: 'per month',
    description: 'Perfect for small businesses',
    features: ['Up to 5 users', 'Basic analytics', 'Standard support', 'API access'],
    highlighted: false
  },
  {
    name: 'Professional',
    price: '$299',
    period: 'per month',
    description: 'Ideal for growing companies',
    features: ['Up to 25 users', 'Advanced analytics', 'Priority support', 'Custom integrations', 'Dedicated account manager'],
    highlighted: true
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    period: 'contact us',
    description: 'For large organizations',
    features: ['Unlimited users', 'Custom analytics', '24/7 support', 'On-premise deployment', 'Custom development'],
    highlighted: false
  }
]

export default function B2BPage() {
  const [selectedTier, setSelectedTier] = useState('Professional')

  // SEO configuration
  const b2bSEOConfig = {
    title: 'Business Solutions - Enterprise Finance Platform',
    description: 'Transform your business finances with diBoaS B2B platform. Multi-entity management, team collaboration, and enterprise-grade security for modern businesses.',
    keywords: ['b2b finance', 'business banking', 'enterprise finance', 'corporate treasury', 'multi-entity management'],
    section: 'B2B'
  }
  useSEO(b2bSEOConfig)

  return (
    <>
      <SubdomainSEO
        title={b2bSEOConfig.title}
        description={b2bSEOConfig.description}
        keywords={b2bSEOConfig.keywords}
        type="business.business"
      />
      
      <div className="min-h-screen bg-gray-50">
        {/* Navigation */}
        <nav className="bg-white border-b border-gray-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <div className="flex items-center">
                <img src={diBoaSLogo} alt="diBoaS Logo" className="h-8 w-auto" />
                <Badge className="ml-3 bg-blue-100 text-blue-800">B2B Platform</Badge>
              </div>
              <div className="flex items-center space-x-4">
                <Button variant="ghost">Features</Button>
                <Button variant="ghost">Pricing</Button>
                <Button variant="ghost">Resources</Button>
                <Button>Get Started</Button>
              </div>
            </div>
          </div>
        </nav>

        {/* Hero Section */}
        <section className="bg-gradient-to-br from-blue-600 via-blue-700 to-blue-800 text-white py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <h1 className="text-4xl md:text-6xl font-bold mb-6">
                Enterprise Finance,
                <span className="block text-blue-200">Simplified</span>
              </h1>
              <p className="text-xl md:text-2xl text-blue-100 mb-8 max-w-3xl mx-auto">
                Streamline your business finances with our comprehensive B2B platform. 
                From treasury management to team collaboration, we've got your enterprise covered.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button size="lg" className="bg-white text-blue-600 hover:bg-gray-100">
                  Start Free Trial
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Button>
                <Button size="lg" variant="outline" className="border-white text-white hover:bg-white hover:text-blue-600">
                  Schedule Demo
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section className="py-20 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
                Built for Business
              </h2>
              <p className="text-xl text-gray-600 max-w-2xl mx-auto">
                Everything your business needs to manage finances efficiently and securely
              </p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
              {B2B_FEATURES.map((feature) => {
                const IconComponent = feature.icon
                return (
                  <Card key={feature.title} className="text-center hover:shadow-lg transition-shadow">
                    <CardHeader>
                      <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <IconComponent className="w-8 h-8 text-blue-600" />
                      </div>
                      <CardTitle className="text-lg">{feature.title}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <CardDescription className="text-gray-600">
                        {feature.description}
                      </CardDescription>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          </div>
        </section>

        {/* Pricing Section */}
        <section className="py-20 bg-gray-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
                Transparent Pricing
              </h2>
              <p className="text-xl text-gray-600">
                Choose the plan that fits your business needs
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              {PRICING_TIERS.map((tier) => (
                <Card key={tier.name} className={`relative ${tier.highlighted ? 'ring-2 ring-blue-500 shadow-lg' : ''}`}>
                  {tier.highlighted && (
                    <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                      <Badge className="bg-blue-500 text-white">Most Popular</Badge>
                    </div>
                  )}
                  <CardHeader className="text-center pb-8">
                    <CardTitle className="text-2xl">{tier.name}</CardTitle>
                    <div className="mt-4">
                      <span className="text-4xl font-bold">{tier.price}</span>
                      <span className="text-gray-600 ml-2">/ {tier.period}</span>
                    </div>
                    <CardDescription className="mt-2">{tier.description}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-3 mb-8">
                      {tier.features.map((feature) => (
                        <li key={feature} className="flex items-center">
                          <CheckCircle className="w-5 h-5 text-green-500 mr-3" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                    <Button className={`w-full ${tier.highlighted ? 'bg-blue-600 hover:bg-blue-700' : ''}`}>
                      {tier.price === 'Custom' ? 'Contact Sales' : 'Start Free Trial'}
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-20 bg-blue-600 text-white">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Ready to Transform Your Business Finance?
            </h2>
            <p className="text-xl text-blue-100 mb-8">
              Join hundreds of businesses already using diBoaS B2B platform
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button size="lg" className="bg-white text-blue-600 hover:bg-gray-100">
                <Phone className="mr-2 h-5 w-5" />
                Schedule Call
              </Button>
              <Button size="lg" variant="outline" className="border-white text-white hover:bg-white hover:text-blue-600">
                <Mail className="mr-2 h-5 w-5" />
                Contact Sales
              </Button>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="bg-gray-900 text-white py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid md:grid-cols-4 gap-8">
              <div>
                <img src={diBoaSLogo} alt="diBoaS Logo" className="h-8 w-auto mb-4" />
                <p className="text-gray-400">
                  Enterprise finance solutions for modern businesses
                </p>
              </div>
              <div>
                <h4 className="font-semibold mb-4">Product</h4>
                <ul className="space-y-2 text-gray-400">
                  <li><a href="#" className="hover:text-white">Features</a></li>
                  <li><a href="#" className="hover:text-white">Security</a></li>
                  <li><a href="#" className="hover:text-white">Integrations</a></li>
                </ul>
              </div>
              <div>
                <h4 className="font-semibold mb-4">Resources</h4>
                <ul className="space-y-2 text-gray-400">
                  <li><a href="https://docs.diboas.com" className="hover:text-white">Documentation</a></li>
                  <li><a href="https://learn.diboas.com" className="hover:text-white">Learning Center</a></li>
                  <li><a href="#" className="hover:text-white">Case Studies</a></li>
                </ul>
              </div>
              <div>
                <h4 className="font-semibold mb-4">Support</h4>
                <ul className="space-y-2 text-gray-400">
                  <li><a href="#" className="hover:text-white">Help Center</a></li>
                  <li><a href="#" className="hover:text-white">Contact</a></li>
                  <li><a href="#" className="hover:text-white">Status</a></li>
                </ul>
              </div>
            </div>
            <div className="border-t border-gray-800 mt-8 pt-8 text-center text-gray-400">
              <p>&copy; 2025 diBoaS B2B Platform. All rights reserved.</p>
            </div>
          </div>
        </footer>
      </div>
    </>
  )
}