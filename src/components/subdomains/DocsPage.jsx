/**
 * Documentation Subdomain Page - Developer Documentation
 * Comprehensive API docs and developer resources
 */

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.jsx'
import { Button } from '@/components/ui/button.jsx'
import { Badge } from '@/components/ui/badge.jsx'
import { Input } from '@/components/ui/input.jsx'
import { 
  Book,
  Code,
  Zap,
  Shield,
  Globe,
  Search,
  ArrowRight,
  ExternalLink,
  Github,
  Play,
  Download,
  Bookmark,
  ChevronRight,
  FileText,
  Terminal,
  Layers
} from 'lucide-react'
import { PAGE_SEO_CONFIG, useSEO } from '../../utils/seoUtils.js'
import SEOHelmet from '../SEOHelmet.jsx'
import diBoaSLogo from '../../assets/diboas-logo.png'

const DOC_SECTIONS = [
  {
    title: 'Getting Started',
    icon: Play,
    description: 'Quick start guides and tutorials',
    items: [
      'Authentication',
      'Making Your First API Call',
      'SDK Setup',
      'Webhooks Overview'
    ]
  },
  {
    title: 'API Reference',
    icon: Code,
    description: 'Complete API documentation',
    items: [
      'Accounts API',
      'Transactions API',
      'Payments API',
      'User Management API'
    ]
  },
  {
    title: 'SDKs & Tools',
    icon: Terminal,
    description: 'Client libraries and development tools',
    items: [
      'JavaScript SDK',
      'Python SDK',
      'CLI Tools',
      'Postman Collection'
    ]
  },
  {
    title: 'Guides',
    icon: Book,
    description: 'In-depth implementation guides',
    items: [
      'Security Best Practices',
      'Error Handling',
      'Rate Limiting',
      'Testing Strategies'
    ]
  }
]

const API_EXAMPLES = [
  {
    title: 'Create Transaction',
    language: 'JavaScript',
    code: `const transaction = await diboas.transactions.create({
  type: 'buy',
  amount: 100.00,
  asset: 'BTC',
  paymentMethod: 'bank_account'
});

console.log('Transaction ID:', transaction.id);`
  },
  {
    title: 'Get Balance',
    language: 'Python',
    code: `import diboas

client = diboas.Client(api_key='your_api_key')
balance = client.accounts.get_balance()

print(f"Available: ${balance.available}")
print(f"Total: ${balance.total}")`
  },
  {
    title: 'Send Payment',
    language: 'curl',
    code: `curl -X POST https://api.diboas.com/v1/payments \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "recipient": "user@example.com",
    "amount": 50.00,
    "currency": "USD"
  }'`
  }
]

export default function DocsPage() {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedExample, setSelectedExample] = useState(0)

  // SEO configuration
  const docsSEOConfig = {
    title: 'Developer Documentation - API Reference & Guides',
    description: 'Complete developer documentation for diBoaS API. Get started with our SDKs, explore API endpoints, and build powerful financial applications.',
    keywords: ['api documentation', 'developer docs', 'fintech api', 'sdk', 'webhook', 'integration'],
    section: 'Documentation'
  }
  useSEO(docsSEOConfig)

  return (
    <>
      <SEOHelmet
        title={docsSEOConfig.title}
        description={docsSEOConfig.description}
        keywords={docsSEOConfig.keywords}
        url="https://docs.diboas.com/"
        type="website"
      />
      
      <div className="min-h-screen bg-gray-50">
        {/* Navigation */}
        <nav className="bg-white border-b border-gray-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <div className="flex items-center">
                <img src={diBoaSLogo} alt="diBoaS Logo" className="h-8 w-auto" />
                <Badge className="ml-3 bg-green-100 text-green-800">Documentation</Badge>
              </div>
              <div className="flex items-center space-x-4">
                <Button variant="ghost">API Reference</Button>
                <Button variant="ghost">Guides</Button>
                <Button variant="ghost">SDKs</Button>
                <Button variant="ghost">
                  <Github className="w-4 h-4 mr-2" />
                  GitHub
                </Button>
              </div>
            </div>
          </div>
        </nav>

        {/* Hero Section */}
        <section className="bg-gradient-to-br from-green-600 via-blue-600 to-purple-600 text-white py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <h1 className="text-4xl md:text-6xl font-bold mb-6">
                Developer
                <span className="block text-green-200">Documentation</span>
              </h1>
              <p className="text-xl md:text-2xl text-blue-100 mb-8 max-w-3xl mx-auto">
                Build powerful financial applications with diBoaS API. 
                Comprehensive documentation, SDKs, and examples to get you started.
              </p>
              
              {/* Search Bar */}
              <div className="max-w-2xl mx-auto mb-8">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                  <Input
                    type="text"
                    placeholder="Search documentation..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 py-3 text-lg bg-white/10 backdrop-blur border-white/20 text-white placeholder-white/70"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button size="lg" className="bg-white text-green-600 hover:bg-gray-100">
                  <Play className="mr-2 h-5 w-5" />
                  Quick Start
                </Button>
                <Button size="lg" variant="outline" className="border-white text-white hover:bg-white hover:text-green-600">
                  <Code className="mr-2 h-5 w-5" />
                  API Reference
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* Documentation Sections */}
        <section className="py-20 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
                Everything You Need
              </h2>
              <p className="text-xl text-gray-600">
                Comprehensive resources to integrate diBoaS into your application
              </p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
              {DOC_SECTIONS.map((section) => {
                const IconComponent = section.icon
                return (
                  <Card key={section.title} className="hover:shadow-lg transition-shadow cursor-pointer">
                    <CardHeader>
                      <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
                        <IconComponent className="w-6 h-6 text-blue-600" />
                      </div>
                      <CardTitle className="text-lg">{section.title}</CardTitle>
                      <CardDescription>{section.description}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <ul className="space-y-2">
                        {section.items.map((item) => (
                          <li key={item} className="flex items-center text-sm text-gray-600 hover:text-blue-600 cursor-pointer">
                            <ChevronRight className="w-4 h-4 mr-2" />
                            {item}
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          </div>
        </section>

        {/* Code Examples */}
        <section className="py-20 bg-gray-900 text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold mb-4">
                Code Examples
              </h2>
              <p className="text-xl text-gray-400">
                See diBoaS API in action with real code examples
              </p>
            </div>

            <div className="grid lg:grid-cols-2 gap-8">
              {/* Example Selector */}
              <div>
                <div className="space-y-3">
                  {API_EXAMPLES.map((example, index) => (
                    <div
                      key={index}
                      className={`p-4 rounded-lg cursor-pointer transition-colors ${
                        selectedExample === index
                          ? 'bg-blue-600 text-white'
                          : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                      }`}
                      onClick={() => setSelectedExample(index)}
                    >
                      <div className="flex justify-between items-center">
                        <h3 className="font-medium">{example.title}</h3>
                        <Badge variant="outline" className="text-xs">
                          {example.language}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Code Display */}
              <div>
                <div className="bg-gray-800 rounded-lg p-6 font-mono text-sm">
                  <div className="flex justify-between items-center mb-4">
                    <span className="text-gray-400">{API_EXAMPLES[selectedExample].language}</span>
                    <Button size="sm" variant="outline">
                      <Download className="w-4 h-4 mr-2" />
                      Copy
                    </Button>
                  </div>
                  <pre className="text-green-400 overflow-x-auto">
                    <code>{API_EXAMPLES[selectedExample].code}</code>
                  </pre>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Resources Section */}
        <section className="py-20 bg-gray-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
                Additional Resources
              </h2>
              <p className="text-xl text-gray-600">
                Tools and resources to accelerate your development
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              <Card className="text-center hover:shadow-lg transition-shadow">
                <CardContent className="p-8">
                  <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-6">
                    <FileText className="w-8 h-8 text-purple-600" />
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 mb-3">
                    OpenAPI Spec
                  </h3>
                  <p className="text-gray-600 mb-6">
                    Download our complete OpenAPI specification for easy integration
                  </p>
                  <Button variant="outline" className="w-full">
                    <Download className="mr-2 h-4 w-4" />
                    Download Spec
                  </Button>
                </CardContent>
              </Card>

              <Card className="text-center hover:shadow-lg transition-shadow">
                <CardContent className="p-8">
                  <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-6">
                    <Layers className="w-8 h-8 text-orange-600" />
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 mb-3">
                    Postman Collection
                  </h3>
                  <p className="text-gray-600 mb-6">
                    Ready-to-use Postman collection with all API endpoints
                  </p>
                  <Button variant="outline" className="w-full">
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Import Collection
                  </Button>
                </CardContent>
              </Card>

              <Card className="text-center hover:shadow-lg transition-shadow">
                <CardContent className="p-8">
                  <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                    <Github className="w-8 h-8 text-green-600" />
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 mb-3">
                    Sample Apps
                  </h3>
                  <p className="text-gray-600 mb-6">
                    Complete example applications in multiple languages
                  </p>
                  <Button variant="outline" className="w-full">
                    <Github className="mr-2 h-4 w-4" />
                    View on GitHub
                  </Button>
                </CardContent>
              </Card>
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
                  Developer-first financial API platform
                </p>
              </div>
              <div>
                <h4 className="font-semibold mb-4">Documentation</h4>
                <ul className="space-y-2 text-gray-400">
                  <li><a href="#" className="hover:text-white">API Reference</a></li>
                  <li><a href="#" className="hover:text-white">Webhooks</a></li>
                  <li><a href="#" className="hover:text-white">SDKs</a></li>
                </ul>
              </div>
              <div>
                <h4 className="font-semibold mb-4">Resources</h4>
                <ul className="space-y-2 text-gray-400">
                  <li><a href="#" className="hover:text-white">Guides</a></li>
                  <li><a href="#" className="hover:text-white">Tutorials</a></li>
                  <li><a href="#" className="hover:text-white">Examples</a></li>
                </ul>
              </div>
              <div>
                <h4 className="font-semibold mb-4">Support</h4>
                <ul className="space-y-2 text-gray-400">
                  <li><a href="#" className="hover:text-white">Help Center</a></li>
                  <li><a href="#" className="hover:text-white">Community</a></li>
                  <li><a href="#" className="hover:text-white">Status</a></li>
                </ul>
              </div>
            </div>
            <div className="border-t border-gray-800 mt-8 pt-8 text-center text-gray-400">
              <p>&copy; 2025 diBoaS Documentation. All rights reserved.</p>
            </div>
          </div>
        </footer>
      </div>
    </>
  )
}