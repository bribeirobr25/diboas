/**
 * Partners Subdomain Page - Partner Portal
 * Information and resources for business partners
 */

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.jsx'
import { Button } from '@/components/ui/button.jsx'
import { Badge } from '@/components/ui/badge.jsx'
import { Input } from '@/components/ui/input.jsx'
import { 
  Handshake,
  Users,
  Globe,
  Zap,
  Shield,
  DollarSign,
  ArrowRight,
  CheckCircle,
  Star,
  Building2,
  Code,
  PieChart,
  Phone,
  Mail,
  FileText,
  Award,
  Target,
  Briefcase,
  Network
} from 'lucide-react'
import { PAGE_SEO_CONFIG, useSEO } from '../../utils/seoUtils.js'
import SEOHelmet from '../SEOHelmet.jsx'
import diBoaSLogo from '../../assets/diboas-logo.png'

const PARTNER_TYPES = [
  {
    title: 'Technology Partners',
    icon: Code,
    description: 'Integrate your fintech solutions with our platform',
    benefits: ['API Access', 'Technical Support', 'Co-marketing', 'Revenue Share'],
    color: 'bg-blue-500'
  },
  {
    title: 'Financial Institutions',
    icon: Building2,
    description: 'Banks and credit unions seeking digital transformation',
    benefits: ['White-label Solutions', 'Regulatory Support', 'Implementation', 'Training'],
    color: 'bg-green-500'
  },
  {
    title: 'Investment Partners',
    icon: PieChart,
    description: 'Asset managers and investment platforms',
    benefits: ['Portfolio Integration', 'Data Analytics', 'Compliance Tools', 'Client Portal'],
    color: 'bg-purple-500'
  },
  {
    title: 'Channel Partners',
    icon: Network,
    description: 'Resellers and distribution partners',
    benefits: ['Sales Training', 'Marketing Materials', 'Lead Generation', 'Commission Structure'],
    color: 'bg-orange-500'
  }
]

const SUCCESS_STORIES = [
  {
    company: 'TechBank Solutions',
    type: 'Technology Partner',
    result: '300% increase in customer engagement',
    description: 'Integrated our API to enhance their mobile banking experience',
    logo: '🏦'
  },
  {
    company: 'InvestWise Capital',
    type: 'Investment Partner',
    result: '$2B+ in managed assets',
    description: 'Used our platform to streamline portfolio management',
    logo: '📈'
  },
  {
    company: 'Community Credit Union',
    type: 'Financial Institution',
    result: '85% member satisfaction',
    description: 'Implemented our white-label solution for digital banking',
    logo: '🏛️'
  }
]

const PARTNERSHIP_BENEFITS = [
  {
    icon: DollarSign,
    title: 'Revenue Growth',
    description: 'Increase revenue through new customer segments and expanded offerings'
  },
  {
    icon: Zap,
    title: 'Faster Time to Market',
    description: 'Launch new financial products quickly with our proven platform'
  },
  {
    icon: Shield,
    title: 'Compliance & Security',
    description: 'Built-in regulatory compliance and bank-level security'
  },
  {
    icon: Users,
    title: 'Customer Experience',
    description: 'Enhance customer experience with unified finance solutions'
  },
  {
    icon: Globe,
    title: 'Global Reach',
    description: 'Expand internationally with our multi-currency support'
  },
  {
    icon: Target,
    title: 'Competitive Advantage',
    description: 'Stay ahead with cutting-edge fintech innovations'
  }
]

const PARTNER_TIERS = [
  {
    name: 'Certified',
    features: ['Basic integration support', 'Marketing materials', 'Partner portal access'],
    commitment: 'Low',
    benefits: 'Standard commission rates'
  },
  {
    name: 'Premier',
    features: ['Dedicated support', 'Co-marketing opportunities', 'Priority features'],
    commitment: 'Medium',
    benefits: 'Enhanced commission + bonuses'
  },
  {
    name: 'Strategic',
    features: ['Joint roadmap planning', 'Executive sponsorship', 'Custom development'],
    commitment: 'High',
    benefits: 'Maximum revenue share + equity'
  }
]

export default function PartnersPage() {
  const [selectedPartnerType, setSelectedPartnerType] = useState(0)
  const [formData, setFormData] = useState({
    company: '',
    email: '',
    partnerType: 'technology'
  })

  // SEO configuration
  const partnersSEOConfig = {
    title: 'Partner Program - Strategic Business Partnerships',
    description: 'Join the diBoaS partner ecosystem. Technology integrations, financial institution partnerships, and channel partner opportunities available.',
    keywords: ['partner program', 'business partnerships', 'fintech partnerships', 'api integration', 'channel partners'],
    section: 'Partners'
  }
  useSEO(partnersSEOConfig)

  const handleFormSubmit = (e) => {
    e.preventDefault()
    // Handle form submission
    console.log('Partner application:', formData)
  }

  return (
    <>
      <SEOHelmet
        title={partnersSEOConfig.title}
        description={partnersSEOConfig.description}
        keywords={partnersSEOConfig.keywords}
        url="https://partners.diboas.com/"
        type="website"
      />
      
      <div className="min-h-screen bg-gray-50">
        {/* Navigation */}
        <nav className="bg-white border-b border-gray-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <div className="flex items-center">
                <img src={diBoaSLogo} alt="diBoaS Logo" className="h-8 w-auto" />
                <Badge className="ml-3 bg-teal-100 text-teal-800">Partner Portal</Badge>
              </div>
              <div className="flex items-center space-x-4">
                <Button variant="ghost">Program Overview</Button>
                <Button variant="ghost">Resources</Button>
                <Button variant="ghost">Success Stories</Button>
                <Button>Apply Now</Button>
              </div>
            </div>
          </div>
        </nav>

        {/* Hero Section */}
        <section className="bg-gradient-to-br from-teal-600 via-cyan-600 to-blue-600 text-white py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <h1 className="text-4xl md:text-6xl font-bold mb-6">
                Partner with
                <span className="block text-teal-200">diBoaS</span>
              </h1>
              <p className="text-xl md:text-2xl text-teal-100 mb-8 max-w-3xl mx-auto">
                Join our ecosystem of innovative partners. Together, we're building 
                the future of unified finance and creating mutual growth opportunities.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button size="lg" className="bg-white text-teal-600 hover:bg-gray-100">
                  <Handshake className="mr-2 h-5 w-5" />
                  Become a Partner
                </Button>
                <Button size="lg" variant="outline" className="border-white text-white hover:bg-white hover:text-teal-600">
                  <FileText className="mr-2 h-5 w-5" />
                  Partner Resources
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* Partner Types */}
        <section className="py-20 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
                Partnership Opportunities
              </h2>
              <p className="text-xl text-gray-600">
                Choose the partnership type that aligns with your business goals
              </p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
              {PARTNER_TYPES.map((type, index) => {
                const IconComponent = type.icon
                return (
                  <Card key={index} className="hover:shadow-lg transition-shadow cursor-pointer">
                    <CardHeader className="text-center">
                      <div className={`w-16 h-16 ${type.color} rounded-full flex items-center justify-center mx-auto mb-4`}>
                        <IconComponent className="w-8 h-8 text-white" />
                      </div>
                      <CardTitle className="text-lg">{type.title}</CardTitle>
                      <CardDescription>{type.description}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <ul className="space-y-2 mb-6">
                        {type.benefits.map((benefit) => (
                          <li key={benefit} className="flex items-center text-sm">
                            <CheckCircle className="w-4 h-4 text-green-500 mr-2 flex-shrink-0" />
                            {benefit}
                          </li>
                        ))}
                      </ul>
                      <Button className="w-full">
                        Learn More
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          </div>
        </section>

        {/* Benefits Section */}
        <section className="py-20 bg-gray-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
                Why Partner with diBoaS?
              </h2>
              <p className="text-xl text-gray-600">
                Benefits that drive real business value for our partners
              </p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {PARTNERSHIP_BENEFITS.map((benefit, index) => {
                const IconComponent = benefit.icon
                return (
                  <Card key={index} className="text-center hover:shadow-lg transition-shadow">
                    <CardContent className="p-8">
                      <div className="w-16 h-16 bg-teal-100 rounded-full flex items-center justify-center mx-auto mb-6">
                        <IconComponent className="w-8 h-8 text-teal-600" />
                      </div>
                      <h3 className="text-xl font-bold text-gray-900 mb-3">
                        {benefit.title}
                      </h3>
                      <p className="text-gray-600">
                        {benefit.description}
                      </p>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          </div>
        </section>

        {/* Success Stories */}
        <section className="py-20 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
                Success Stories
              </h2>
              <p className="text-xl text-gray-600">
                See how our partners are achieving remarkable results
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              {SUCCESS_STORIES.map((story, index) => (
                <Card key={index} className="hover:shadow-lg transition-shadow">
                  <CardContent className="p-8 text-center">
                    <div className="text-4xl mb-4">{story.logo}</div>
                    <h3 className="text-xl font-bold text-gray-900 mb-2">
                      {story.company}
                    </h3>
                    <Badge className="mb-4" variant="outline">
                      {story.type}
                    </Badge>
                    <div className="text-2xl font-bold text-teal-600 mb-3">
                      {story.result}
                    </div>
                    <p className="text-gray-600">
                      {story.description}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Partnership Tiers */}
        <section className="py-20 bg-gray-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
                Partnership Tiers
              </h2>
              <p className="text-xl text-gray-600">
                Different levels of partnership to match your commitment and goals
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              {PARTNER_TIERS.map((tier, index) => (
                <Card key={index} className={`hover:shadow-lg transition-shadow ${
                  index === 1 ? 'ring-2 ring-teal-500 relative' : ''
                }`}>
                  {index === 1 && (
                    <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                      <Badge className="bg-teal-500 text-white">Most Popular</Badge>
                    </div>
                  )}
                  <CardHeader className="text-center">
                    <div className="w-16 h-16 bg-teal-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Award className="w-8 h-8 text-teal-600" />
                    </div>
                    <CardTitle className="text-2xl">{tier.name}</CardTitle>
                    <CardDescription className="text-lg font-medium text-teal-600">
                      {tier.benefits}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="p-6">
                    <ul className="space-y-3 mb-6">
                      {tier.features.map((feature) => (
                        <li key={feature} className="flex items-center text-sm">
                          <CheckCircle className="w-4 h-4 text-green-500 mr-2 flex-shrink-0" />
                          {feature}
                        </li>
                      ))}
                    </ul>
                    <div className="text-sm text-gray-600 mb-4">
                      <strong>Commitment Level:</strong> {tier.commitment}
                    </div>
                    <Button className={`w-full ${index === 1 ? 'bg-teal-600 hover:bg-teal-700' : ''}`}>
                      Apply for {tier.name}
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Application Form */}
        <section className="py-20 bg-white">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
                Ready to Get Started?
              </h2>
              <p className="text-xl text-gray-600">
                Submit your partnership application today
              </p>
            </div>

            <Card className="p-8">
              <form onSubmit={handleFormSubmit} className="space-y-6">
                <div className="grid md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Company Name
                    </label>
                    <Input
                      type="text"
                      value={formData.company}
                      onChange={(e) => setFormData({...formData, company: e.target.value})}
                      placeholder="Your company name"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Business Email
                    </label>
                    <Input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({...formData, email: e.target.value})}
                      placeholder="your@company.com"
                      required
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Partnership Type
                  </label>
                  <select 
                    className="w-full p-3 border border-gray-300 rounded-md"
                    value={formData.partnerType}
                    onChange={(e) => setFormData({...formData, partnerType: e.target.value})}
                  >
                    <option value="technology">Technology Partner</option>
                    <option value="financial">Financial Institution</option>
                    <option value="investment">Investment Partner</option>
                    <option value="channel">Channel Partner</option>
                  </select>
                </div>

                <div className="text-center">
                  <Button type="submit" size="lg" className="bg-teal-600 hover:bg-teal-700">
                    <Handshake className="mr-2 h-5 w-5" />
                    Submit Application
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        </section>

        {/* Contact Section */}
        <section className="py-20 bg-teal-600 text-white">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Have Questions?
            </h2>
            <p className="text-xl text-teal-100 mb-8">
              Our partnership team is here to help you find the right opportunity
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button size="lg" className="bg-white text-teal-600 hover:bg-gray-100">
                <Mail className="mr-2 h-5 w-5" />
                partners@diboas.com
              </Button>
              <Button size="lg" variant="outline" className="border-white text-white hover:bg-white hover:text-teal-600">
                <Phone className="mr-2 h-5 w-5" />
                Schedule Call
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
                  Building strategic partnerships for mutual growth
                </p>
              </div>
              <div>
                <h4 className="font-semibold mb-4">Partnership Types</h4>
                <ul className="space-y-2 text-gray-400">
                  <li><a href="#" className="hover:text-white">Technology</a></li>
                  <li><a href="#" className="hover:text-white">Financial Institutions</a></li>
                  <li><a href="#" className="hover:text-white">Investment</a></li>
                  <li><a href="#" className="hover:text-white">Channel</a></li>
                </ul>
              </div>
              <div>
                <h4 className="font-semibold mb-4">Resources</h4>
                <ul className="space-y-2 text-gray-400">
                  <li><a href="#" className="hover:text-white">Partner Portal</a></li>
                  <li><a href="#" className="hover:text-white">Documentation</a></li>
                  <li><a href="#" className="hover:text-white">Training</a></li>
                  <li><a href="#" className="hover:text-white">Marketing Materials</a></li>
                </ul>
              </div>
              <div>
                <h4 className="font-semibold mb-4">Support</h4>
                <ul className="space-y-2 text-gray-400">
                  <li><a href="#" className="hover:text-white">Help Center</a></li>
                  <li><a href="#" className="hover:text-white">Technical Support</a></li>
                  <li><a href="#" className="hover:text-white">Success Stories</a></li>
                </ul>
              </div>
            </div>
            <div className="border-t border-gray-800 mt-8 pt-8 text-center text-gray-400">
              <p>&copy; 2025 diBoaS Partner Program. All rights reserved.</p>
            </div>
          </div>
        </footer>
      </div>
    </>
  )
}