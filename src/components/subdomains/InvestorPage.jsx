/**
 * Investor Relations Subdomain Page
 * Information for current and potential investors
 */

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.jsx'
import { Button } from '@/components/ui/button.jsx'
import { Badge } from '@/components/ui/badge.jsx'
import { 
  TrendingUp,
  BarChart3,
  Calendar,
  Download,
  FileText,
  Users,
  Globe,
  Target,
  ArrowRight,
  Phone,
  Mail,
  Building2,
  DollarSign,
  PieChart,
  Activity
} from 'lucide-react'
import { PAGE_SEO_CONFIG, useSEO } from '../../utils/seoUtils.js'
import SEOHelmet from '../SEOHelmet.jsx'
import diBoaSLogo from '../../assets/diboas-logo.png'

const FINANCIAL_HIGHLIGHTS = [
  {
    metric: 'Total Revenue',
    value: '$125M',
    growth: '+45%',
    period: 'YoY',
    positive: true
  },
  {
    metric: 'Active Users',
    value: '2.5M',
    growth: '+78%',
    period: 'YoY',
    positive: true
  },
  {
    metric: 'Transaction Volume',
    value: '$15B',
    growth: '+120%',
    period: 'YoY',
    positive: true
  },
  {
    metric: 'Net Income',
    value: '$28M',
    growth: '+35%',
    period: 'YoY',
    positive: true
  }
]

const RECENT_REPORTS = [
  {
    title: 'Q4 2024 Earnings Report',
    date: 'Feb 15, 2025',
    type: 'Quarterly Report',
    description: 'Comprehensive financial results for Q4 2024'
  },
  {
    title: 'Annual Report 2024',
    date: 'Mar 1, 2025',
    type: 'Annual Report',
    description: 'Complete overview of 2024 performance and strategy'
  },
  {
    title: 'ESG Impact Report',
    date: 'Jan 30, 2025',
    type: 'Sustainability',
    description: 'Environmental, Social, and Governance initiatives'
  }
]

const UPCOMING_EVENTS = [
  {
    title: 'Q1 2025 Earnings Call',
    date: 'May 15, 2025',
    time: '4:00 PM EST',
    type: 'Earnings Call',
    description: 'Quarterly earnings discussion with management'
  },
  {
    title: 'FinTech Innovation Summit',
    date: 'June 20-22, 2025',
    time: 'All Day',
    type: 'Conference',
    description: 'CEO keynote on the future of unified finance'
  },
  {
    title: 'Annual Shareholder Meeting',
    date: 'July 10, 2025',
    time: '2:00 PM EST',
    type: 'AGM',
    description: 'Annual meeting for all shareholders'
  }
]

const LEADERSHIP_TEAM = [
  {
    name: 'Sarah Chen',
    role: 'Chief Executive Officer',
    background: 'Former Goldman Sachs VP, Harvard MBA',
    experience: '15+ years in financial services'
  },
  {
    name: 'Marcus Rodriguez',
    role: 'Chief Financial Officer',
    background: 'Ex-JPMorgan Chase, CPA',
    experience: '12+ years in corporate finance'
  },
  {
    name: 'Dr. Aisha Patel',
    role: 'Chief Technology Officer',
    background: 'MIT PhD, Former Google Engineering',
    experience: '20+ years in fintech innovation'
  }
]

export default function InvestorPage() {
  const [selectedTab, setSelectedTab] = useState('overview')

  // SEO configuration
  const investorSEOConfig = {
    title: 'Investor Relations - Financial Performance & Reports',
    description: 'Stay updated on diBoaS financial performance, earnings reports, and investor information. Access quarterly results, annual reports, and upcoming events.',
    keywords: ['investor relations', 'financial reports', 'earnings', 'quarterly results', 'annual report', 'shareholder information'],
    section: 'Investor Relations'
  }
  useSEO(investorSEOConfig)

  return (
    <>
      <SEOHelmet
        title={investorSEOConfig.title}
        description={investorSEOConfig.description}
        keywords={investorSEOConfig.keywords}
        url="https://investor.diboas.com/"
        type="website"
      />
      
      <div className="min-h-screen bg-gray-50">
        {/* Navigation */}
        <nav className="bg-white border-b border-gray-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <div className="flex items-center">
                <img src={diBoaSLogo} alt="diBoaS Logo" className="h-8 w-auto" />
                <Badge className="ml-3 bg-indigo-100 text-indigo-800">Investor Relations</Badge>
              </div>
              <div className="flex items-center space-x-4">
                <Button variant="ghost">Financials</Button>
                <Button variant="ghost">Reports</Button>
                <Button variant="ghost">Events</Button>
                <Button variant="ghost">Governance</Button>
                <Button>Contact IR</Button>
              </div>
            </div>
          </div>
        </nav>

        {/* Hero Section */}
        <section className="bg-gradient-to-br from-indigo-600 via-purple-600 to-blue-700 text-white py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <h1 className="text-4xl md:text-6xl font-bold mb-6">
                Investor
                <span className="block text-indigo-200">Relations</span>
              </h1>
              <p className="text-xl md:text-2xl text-indigo-100 mb-8 max-w-3xl mx-auto">
                Driving growth in the unified finance revolution. 
                Transparent reporting and strong performance for our investors.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button size="lg" className="bg-white text-indigo-600 hover:bg-gray-100">
                  <FileText className="mr-2 h-5 w-5" />
                  Latest Report
                </Button>
                <Button size="lg" variant="outline" className="border-white text-white hover:bg-white hover:text-indigo-600">
                  <Calendar className="mr-2 h-5 w-5" />
                  Upcoming Events
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* Financial Highlights */}
        <section className="py-20 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
                Financial Highlights
              </h2>
              <p className="text-xl text-gray-600">
                Key performance metrics for 2024
              </p>
            </div>

            <div className="grid md:grid-cols-4 gap-8">
              {FINANCIAL_HIGHLIGHTS.map((highlight, index) => (
                <Card key={index} className="text-center hover:shadow-lg transition-shadow">
                  <CardContent className="p-8">
                    <div className="text-3xl font-bold text-indigo-600 mb-2">
                      {highlight.value}
                    </div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      {highlight.metric}
                    </h3>
                    <div className={`flex items-center justify-center text-sm ${
                      highlight.positive ? 'text-green-600' : 'text-red-600'
                    }`}>
                      <TrendingUp className="w-4 h-4 mr-1" />
                      {highlight.growth} {highlight.period}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Reports & Documents */}
        <section className="py-20 bg-gray-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid lg:grid-cols-2 gap-12">
              {/* Recent Reports */}
              <div>
                <h2 className="text-2xl font-bold text-gray-900 mb-8">
                  Recent Reports
                </h2>
                <div className="space-y-6">
                  {RECENT_REPORTS.map((report, index) => (
                    <Card key={index} className="hover:shadow-lg transition-shadow">
                      <CardContent className="p-6">
                        <div className="flex justify-between items-start mb-4">
                          <div>
                            <h3 className="text-lg font-semibold text-gray-900 mb-1">
                              {report.title}
                            </h3>
                            <p className="text-gray-600 text-sm mb-2">{report.description}</p>
                            <div className="flex items-center text-sm text-gray-500">
                              <Calendar className="w-4 h-4 mr-1" />
                              {report.date}
                            </div>
                          </div>
                          <Badge variant="outline">{report.type}</Badge>
                        </div>
                        <Button size="sm" className="w-full">
                          <Download className="mr-2 h-4 w-4" />
                          Download PDF
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>

              {/* Upcoming Events */}
              <div>
                <h2 className="text-2xl font-bold text-gray-900 mb-8">
                  Upcoming Events
                </h2>
                <div className="space-y-6">
                  {UPCOMING_EVENTS.map((event, index) => (
                    <Card key={index} className="hover:shadow-lg transition-shadow">
                      <CardContent className="p-6">
                        <div className="flex justify-between items-start mb-4">
                          <div>
                            <h3 className="text-lg font-semibold text-gray-900 mb-1">
                              {event.title}
                            </h3>
                            <p className="text-gray-600 text-sm mb-2">{event.description}</p>
                            <div className="space-y-1">
                              <div className="flex items-center text-sm text-gray-500">
                                <Calendar className="w-4 h-4 mr-1" />
                                {event.date}
                              </div>
                              <div className="flex items-center text-sm text-gray-500">
                                <Activity className="w-4 h-4 mr-1" />
                                {event.time}
                              </div>
                            </div>
                          </div>
                          <Badge variant="outline">{event.type}</Badge>
                        </div>
                        <Button size="sm" variant="outline" className="w-full">
                          <Calendar className="mr-2 h-4 w-4" />
                          Add to Calendar
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Leadership Team */}
        <section className="py-20 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
                Leadership Team
              </h2>
              <p className="text-xl text-gray-600">
                Experienced leaders driving our mission forward
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              {LEADERSHIP_TEAM.map((leader, index) => (
                <Card key={index} className="text-center hover:shadow-lg transition-shadow">
                  <CardContent className="p-8">
                    <div className="w-20 h-20 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-6">
                      <Users className="w-10 h-10 text-indigo-600" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-900 mb-2">
                      {leader.name}
                    </h3>
                    <p className="text-indigo-600 font-medium mb-4">
                      {leader.role}
                    </p>
                    <div className="text-sm text-gray-600 space-y-1">
                      <p>{leader.background}</p>
                      <p className="font-medium">{leader.experience}</p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Stock Performance Chart Placeholder */}
        <section className="py-20 bg-gray-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
                Stock Performance
              </h2>
              <p className="text-xl text-gray-600">
                Track our stock performance over time
              </p>
            </div>

            <Card className="p-8">
              <div className="text-center">
                <div className="w-24 h-24 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <BarChart3 className="w-12 h-12 text-indigo-600" />
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-4">
                  Interactive Stock Chart
                </h3>
                <p className="text-gray-600 mb-6">
                  Real-time stock performance visualization will be displayed here
                </p>
                <div className="flex justify-center space-x-4">
                  <Button variant="outline">1D</Button>
                  <Button variant="outline">1W</Button>
                  <Button variant="outline">1M</Button>
                  <Button>1Y</Button>
                  <Button variant="outline">MAX</Button>
                </div>
              </div>
            </Card>
          </div>
        </section>

        {/* Contact IR Section */}
        <section className="py-20 bg-indigo-600 text-white">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Investor Relations Contact
            </h2>
            <p className="text-xl text-indigo-100 mb-8">
              Have questions about our financials or upcoming events? Get in touch with our IR team
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button size="lg" className="bg-white text-indigo-600 hover:bg-gray-100">
                <Mail className="mr-2 h-5 w-5" />
                ir@diboas.com
              </Button>
              <Button size="lg" variant="outline" className="border-white text-white hover:bg-white hover:text-indigo-600">
                <Phone className="mr-2 h-5 w-5" />
                +1 (555) 123-4567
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
                  Transparent investor relations and strong financial performance
                </p>
              </div>
              <div>
                <h4 className="font-semibold mb-4">Financial Information</h4>
                <ul className="space-y-2 text-gray-400">
                  <li><a href="#" className="hover:text-white">Quarterly Reports</a></li>
                  <li><a href="#" className="hover:text-white">Annual Reports</a></li>
                  <li><a href="#" className="hover:text-white">SEC Filings</a></li>
                </ul>
              </div>
              <div>
                <h4 className="font-semibold mb-4">Corporate</h4>
                <ul className="space-y-2 text-gray-400">
                  <li><a href="#" className="hover:text-white">Governance</a></li>
                  <li><a href="#" className="hover:text-white">Board of Directors</a></li>
                  <li><a href="#" className="hover:text-white">Ethics</a></li>
                </ul>
              </div>
              <div>
                <h4 className="font-semibold mb-4">Resources</h4>
                <ul className="space-y-2 text-gray-400">
                  <li><a href="#" className="hover:text-white">Press Releases</a></li>
                  <li><a href="#" className="hover:text-white">Events Calendar</a></li>
                  <li><a href="#" className="hover:text-white">Email Alerts</a></li>
                </ul>
              </div>
            </div>
            <div className="border-t border-gray-800 mt-8 pt-8 text-center text-gray-400">
              <p>&copy; 2025 diBoaS Investor Relations. All rights reserved.</p>
            </div>
          </div>
        </footer>
      </div>
    </>
  )
}