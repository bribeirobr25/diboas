/**
 * Learning Center Subdomain Page - Educational Resources
 * Comprehensive financial education platform
 */

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.jsx'
import { Button } from '@/components/ui/button.jsx'
import { Badge } from '@/components/ui/badge.jsx'
import { 
  BookOpen,
  GraduationCap,
  TrendingUp,
  Shield,
  Play,
  Clock,
  Users,
  Star,
  ArrowRight,
  CheckCircle,
  Award,
  Target,
  Lightbulb,
  PieChart,
  Coins,
  Smartphone
} from 'lucide-react'
import { PAGE_SEO_CONFIG, useSEO } from '../../utils/seoUtils.js'
import SEOHelmet from '../SEOHelmet.jsx'
import diBoaSLogo from '../../assets/diboas-logo.png'

// Import mascot images
const mascotFinancialBasics = new URL('../../assets/mascot-financial-basics.png', import.meta.url).href
const mascotInvestmentGuide = new URL('../../assets/mascot-investment-guide.png', import.meta.url).href  
const mascotCryptoDefi = new URL('../../assets/mascot-crypto-defi.png', import.meta.url).href

const LEARNING_PATHS = [
  {
    id: 'basics',
    title: 'Financial Basics',
    description: 'Master the fundamentals of personal finance',
    mascot: mascotFinancialBasics,
    level: 'Beginner',
    duration: '2-3 weeks',
    lessons: 12,
    color: 'bg-green-500',
    topics: ['Budgeting', 'Saving', 'Emergency Funds', 'Credit Basics']
  },
  {
    id: 'investing',
    title: 'Investment Fundamentals',
    description: 'Learn to grow your wealth through smart investing',
    mascot: mascotInvestmentGuide,
    level: 'Intermediate',
    duration: '4-5 weeks',
    lessons: 18,
    color: 'bg-blue-500',
    topics: ['Portfolio Building', 'Risk Management', 'Asset Classes', 'Market Analysis']
  },
  {
    id: 'crypto-defi',
    title: 'Crypto & DeFi',
    description: 'Understand cryptocurrency and decentralized finance',
    mascot: mascotCryptoDefi,
    level: 'Advanced',
    duration: '6-8 weeks',
    lessons: 24,
    color: 'bg-purple-500',
    topics: ['Blockchain Basics', 'DeFi Protocols', 'Yield Farming', 'Security']
  }
]

const FEATURED_COURSES = [
  {
    title: 'Building Your Emergency Fund',
    description: 'Learn how to build financial security with a proper emergency fund',
    duration: '30 min',
    level: 'Beginner',
    rating: 4.8,
    students: 1243,
    category: 'Financial Planning'
  },
  {
    title: 'Cryptocurrency for Beginners',
    description: 'Complete introduction to Bitcoin, Ethereum, and digital assets',
    duration: '45 min',
    level: 'Beginner',
    rating: 4.9,
    students: 2156,
    category: 'Cryptocurrency'
  },
  {
    title: 'DeFi Yield Strategies',
    description: 'Advanced strategies for earning yield in decentralized finance',
    duration: '60 min',
    level: 'Advanced',
    rating: 4.7,
    students: 543,
    category: 'DeFi'
  }
]

const ACHIEVEMENTS = [
  { icon: Target, title: 'Goal Setter', description: 'Set your first financial goal' },
  { icon: Award, title: 'Course Completor', description: 'Complete your first course' },
  { icon: PieChart, title: 'Portfolio Builder', description: 'Create your first investment portfolio' },
  { icon: Shield, title: 'Security Expert', description: 'Master financial security practices' }
]

export default function LearnPage() {
  const [selectedPath, setSelectedPath] = useState('basics')

  // SEO configuration
  const learnSEOConfig = PAGE_SEO_CONFIG.education
  useSEO(learnSEOConfig)

  return (
    <>
      <SEOHelmet
        title={learnSEOConfig.title}
        description={learnSEOConfig.description}
        keywords={learnSEOConfig.keywords}
        url="https://learn.diboas.com/"
        type="website"
        structuredData={learnSEOConfig.structuredData}
      />
      
      <div className="min-h-screen bg-gray-50">
        {/* Navigation */}
        <nav className="bg-white border-b border-gray-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <div className="flex items-center">
                <img src={diBoaSLogo} alt="diBoaS Logo" className="h-8 w-auto" />
                <Badge className="ml-3 bg-orange-100 text-orange-800">Learning Center</Badge>
              </div>
              <div className="flex items-center space-x-4">
                <Button variant="ghost">Courses</Button>
                <Button variant="ghost">Learning Paths</Button>
                <Button variant="ghost">Achievements</Button>
                <Button>Get Started</Button>
              </div>
            </div>
          </div>
        </nav>

        {/* Hero Section */}
        <section className="bg-gradient-to-br from-orange-500 via-red-500 to-pink-500 text-white py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <h1 className="text-4xl md:text-6xl font-bold mb-6">
                Learn Finance
                <span className="block text-orange-200">The Fun Way</span>
              </h1>
              <p className="text-xl md:text-2xl text-orange-100 mb-8 max-w-3xl mx-auto">
                Master traditional finance, cryptocurrency, and DeFi with our interactive courses, 
                friendly mascots, and gamified learning experience.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button size="lg" className="bg-white text-orange-600 hover:bg-gray-100">
                  <Play className="mr-2 h-5 w-5" />
                  Start Learning
                </Button>
                <Button size="lg" variant="outline" className="border-white text-white hover:bg-white hover:text-orange-600">
                  <BookOpen className="mr-2 h-5 w-5" />
                  Browse Courses
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* Learning Paths */}
        <section className="py-20 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
                Choose Your Learning Path
              </h2>
              <p className="text-xl text-gray-600">
                Structured courses designed to take you from beginner to expert
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              {LEARNING_PATHS.map((path) => (
                <Card key={path.id} className="hover:shadow-lg transition-shadow cursor-pointer">
                  <CardHeader className="text-center">
                    <div className="w-24 h-24 mx-auto mb-4 flex items-center justify-center">
                      <img 
                        src={path.mascot} 
                        alt={`${path.title} Mascot`} 
                        className="w-full h-full object-contain" 
                      />
                    </div>
                    <div className="flex justify-between items-center mb-2">
                      <Badge className={`text-white ${path.color}`}>
                        {path.level}
                      </Badge>
                      <div className="flex items-center text-sm text-gray-500">
                        <Clock className="w-4 h-4 mr-1" />
                        {path.duration}
                      </div>
                    </div>
                    <CardTitle className="text-xl">{path.title}</CardTitle>
                    <CardDescription className="text-gray-600">
                      {path.description}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="flex justify-between text-sm text-gray-600">
                        <span>{path.lessons} lessons</span>
                        <span>Interactive quizzes</span>
                      </div>
                      
                      <div className="space-y-2">
                        <p className="text-sm font-medium text-gray-700">Topics covered:</p>
                        <div className="flex flex-wrap gap-2">
                          {path.topics.map((topic) => (
                            <Badge key={topic} variant="outline" className="text-xs">
                              {topic}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      
                      <Button className="w-full mt-4">
                        Start Path
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Featured Courses */}
        <section className="py-20 bg-gray-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
                Featured Courses
              </h2>
              <p className="text-xl text-gray-600">
                Popular courses chosen by our community
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              {FEATURED_COURSES.map((course, index) => (
                <Card key={index} className="hover:shadow-lg transition-shadow">
                  <CardHeader>
                    <div className="flex justify-between items-center mb-2">
                      <Badge variant="outline">{course.category}</Badge>
                      <Badge className="bg-orange-100 text-orange-800">
                        {course.level}
                      </Badge>
                    </div>
                    <CardTitle className="text-lg">{course.title}</CardTitle>
                    <CardDescription>{course.description}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between text-sm text-gray-600">
                        <div className="flex items-center">
                          <Clock className="w-4 h-4 mr-1" />
                          {course.duration}
                        </div>
                        <div className="flex items-center">
                          <Users className="w-4 h-4 mr-1" />
                          {course.students.toLocaleString()} students
                        </div>
                      </div>
                      
                      <div className="flex items-center text-sm text-gray-600">
                        <div className="flex items-center mr-4">
                          <Star className="w-4 h-4 text-yellow-400 mr-1" />
                          {course.rating}
                        </div>
                      </div>
                      
                      <Button className="w-full">
                        <Play className="mr-2 h-4 w-4" />
                        Start Course
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Gamification Section */}
        <section className="py-20 bg-gradient-to-r from-purple-600 to-blue-600 text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold mb-4">
                Earn While You Learn
              </h2>
              <p className="text-xl text-purple-100">
                Unlock achievements, earn badges, and track your progress
              </p>
            </div>

            <div className="grid md:grid-cols-4 gap-6">
              {ACHIEVEMENTS.map((achievement, index) => {
                const IconComponent = achievement.icon
                return (
                  <Card key={index} className="bg-white/10 backdrop-blur border-white/20 text-center">
                    <CardContent className="p-6">
                      <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4">
                        <IconComponent className="w-8 h-8 text-white" />
                      </div>
                      <h3 className="font-semibold text-white mb-2">{achievement.title}</h3>
                      <p className="text-white/80 text-sm">{achievement.description}</p>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          </div>
        </section>

        {/* Stats Section */}
        <section className="py-20 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
                Join Thousands of Learners
              </h2>
            </div>

            <div className="grid md:grid-cols-4 gap-8 text-center">
              <div>
                <div className="text-4xl font-bold text-blue-600 mb-2">10K+</div>
                <p className="text-gray-600">Active Students</p>
              </div>
              <div>
                <div className="text-4xl font-bold text-green-600 mb-2">150+</div>
                <p className="text-gray-600">Courses Available</p>
              </div>
              <div>
                <div className="text-4xl font-bold text-purple-600 mb-2">95%</div>
                <p className="text-gray-600">Completion Rate</p>
              </div>
              <div>
                <div className="text-4xl font-bold text-orange-600 mb-2">4.8</div>
                <p className="text-gray-600">Average Rating</p>
              </div>
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-20 bg-gray-900 text-white">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Ready to Master Finance?
            </h2>
            <p className="text-xl text-gray-300 mb-8">
              Start your financial education journey today with personalized learning paths
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button size="lg" className="bg-orange-600 hover:bg-orange-700">
                <GraduationCap className="mr-2 h-5 w-5" />
                Start Learning Free
              </Button>
              <Button size="lg" variant="outline" className="border-white text-white hover:bg-white hover:text-gray-900">
                <Lightbulb className="mr-2 h-5 w-5" />
                Take Assessment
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
                  Making financial education accessible to everyone
                </p>
              </div>
              <div>
                <h4 className="font-semibold mb-4">Learning</h4>
                <ul className="space-y-2 text-gray-400">
                  <li><a href="#" className="hover:text-white">All Courses</a></li>
                  <li><a href="#" className="hover:text-white">Learning Paths</a></li>
                  <li><a href="#" className="hover:text-white">Certifications</a></li>
                </ul>
              </div>
              <div>
                <h4 className="font-semibold mb-4">Topics</h4>
                <ul className="space-y-2 text-gray-400">
                  <li><a href="#" className="hover:text-white">Personal Finance</a></li>
                  <li><a href="#" className="hover:text-white">Investing</a></li>
                  <li><a href="#" className="hover:text-white">Cryptocurrency</a></li>
                  <li><a href="#" className="hover:text-white">DeFi</a></li>
                </ul>
              </div>
              <div>
                <h4 className="font-semibold mb-4">Community</h4>
                <ul className="space-y-2 text-gray-400">
                  <li><a href="#" className="hover:text-white">Discord</a></li>
                  <li><a href="#" className="hover:text-white">Forum</a></li>
                  <li><a href="#" className="hover:text-white">Study Groups</a></li>
                </ul>
              </div>
            </div>
            <div className="border-t border-gray-800 mt-8 pt-8 text-center text-gray-400">
              <p>&copy; 2025 diBoaS Learning Center. All rights reserved.</p>
            </div>
          </div>
        </footer>
      </div>
    </>
  )
}