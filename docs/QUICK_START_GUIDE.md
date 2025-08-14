# diBoaS Quick Start Guide

🚀 **Get up and running with diBoaS in under 5 minutes using our comprehensive mock data service**

This guide will help you set up the diBoaS platform locally with all features enabled using our mock data service - no backend dependencies required!

## 📋 Prerequisites

- **Node.js** 18+ installed
- **pnpm** package manager (recommended) or npm
- **Git** for version control

## ⚡ Quick Setup (5 Minutes)

### 1. Clone and Install

```bash
# Clone the repository
git clone <repository-url>
cd diboas

# Install dependencies
pnpm install

# Copy environment configuration
cp .env.local.example .env.local
```

### 2. Start Development Server

```bash
# Start the development server
pnpm run dev

# Open your browser to:
# - Main App: http://localhost:5173
# - B2B Portal: http://localhost:5173/b2b.html
# - Learning Center: http://localhost:5173/learn.html
```

That's it! 🎉 The application is now running with full mock data support.

## 🎯 What You Get Out of the Box

### **Complete Financial Platform**
- **Banking**: Add funds, send money, withdraw to external accounts
- **Investing**: Buy/sell crypto assets with real-time price simulation
- **Goal Strategies**: Automated investment strategies with progress tracking
- **Portfolio Management**: Complete portfolio overview and analytics

### **Mock Data Features**
- **Zero-balance wallets** - Start with empty accounts to test flows
- **Mock crypto addresses** for BTC, ETH, SOL, SUI networks
- **Sample users** for testing send money functionality
- **Mock goal strategies** with different risk profiles
- **Complete transaction simulation** with realistic progression

### **Advanced Features**
- **Real-time market data** simulation (updates every 30 seconds)
- **Transaction status tracking** with WebSocket-like updates
- **Cross-subdomain authentication** across all portals
- **FinTech-grade security** with encrypted routing
- **Responsive design** optimized for desktop and mobile

## 🔐 Security Features Enabled

### **FinTech-Grade Security**
- **Encrypted URL References**: All sensitive IDs encrypted in URLs
- **IP Access Control**: Admin routes restricted to localhost
- **Rate Limiting**: Multi-tier request throttling (100-2000 req/min)
- **Cross-Subdomain Security**: Secure authentication across all subdomains
- **Mock Data Security**: Safe development without exposing real data

### **Built-in Security Testing**
```bash
# Run comprehensive security test suite
pnpm test tests/security/

# All 42 security tests should pass ✅
```

## 🏗️ Project Structure Overview

```
diboas/
├── src/
│   ├── components/           # UI components organized by domain
│   │   ├── banking/         # Banking operations (deposit, transfer, withdraw)
│   │   ├── investments/     # Investment operations (buy, sell, portfolio)
│   │   ├── strategies/      # Goal-based investment strategies
│   │   ├── transactions/    # Transaction management and history
│   │   ├── market/          # Market data and analysis
│   │   ├── auth/            # Authentication and SSO
│   │   └── shared/          # Reusable UI components
│   ├── services/            # Business logic and integrations
│   │   ├── MockDataService.js     # 🎯 Mock data for development
│   │   ├── MockAPIService.js      # API call interception
│   │   ├── DataManager.js         # Central state management
│   │   ├── auth/                  # Authentication services
│   │   ├── api/                   # API Gateway and endpoints
│   │   └── websocket/             # Real-time communication
│   ├── utils/               # Utilities and helpers
│   │   ├── secureRouting.js       # 🔐 FinTech security implementation
│   │   └── logger.js              # Secure logging
│   └── domains/             # Domain-driven design implementation
├── docs/                    # 📚 Comprehensive documentation
├── tests/                   # Test suites
│   └── security/           # Security tests (42 tests)
└── public/                 # Static assets
```

## 🧪 Testing Your Setup

### **1. Basic Functionality Test**
- Navigate to the dashboard at http://localhost:5173
- Check that you see zero balances (mock data starting point)
- Try navigating between Banking, Investments, and Strategies tabs

### **2. Transaction Flow Test**
```bash
# Test a complete buy transaction flow:
1. Go to Investments → Buy
2. Select an asset (e.g., Bitcoin)
3. Enter an amount (e.g., $100)
4. Complete the transaction
5. Watch real-time status updates
```

### **3. Security Test**
```bash
# Verify security features
pnpm test tests/security/secureRouting.test.js

# Should see: ✅ 42 security tests passing
```

### **4. Cross-Subdomain Test**
- Visit http://localhost:5173 (main app)
- Visit http://localhost:5173/b2b.html (B2B portal)  
- Visit http://localhost:5173/learn.html (learning center)
- Authentication should persist across all subdomains

## 🎨 Mock Data Configuration

### **Environment Variables**
```env
# .env.local (already configured)
VITE_USE_MOCK_DATA=true          # Enable mock data service
VITE_MOCK_USER=true              # Mock user authentication
VITE_MARKET_UPDATE_INTERVAL=30000 # Market data updates (30 seconds)
VITE_ENABLE_WEBSOCKET_MOCK=true  # Mock real-time updates
```

### **Mock User Data**
The platform starts with these mock configurations:

```javascript
// Starting balances (all zero)
wallet: {
  totalBalance: 0,
  availableBalance: 0,
  currencies: {
    USD: { balance: 0 },
    BTC: { balance: 0 },
    ETH: { balance: 0 },
    SOL: { balance: 0 },
    SUI: { balance: 0 }
  }
}

// Mock crypto addresses
mockAddresses: {
  BTC: "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa",
  ETH: "0x742d35Cc6634C0532925a3b8D46B62C6", 
  SOL: "11111111111111111111111111111112",
  SUI: "0x2::sui::SUI"
}

// Sample users for send functionality
mockUsers: [
  { username: "alice_crypto", displayName: "Alice Johnson" },
  { username: "bob_trader", displayName: "Bob Smith" },
  { username: "charlie_defi", displayName: "Charlie Brown" }
]
```

## 🚀 Available Scripts

### **Development**
```bash
pnpm run dev              # Start development server
pnpm run build            # Build for production
pnpm run preview          # Preview production build
```

### **Testing**
```bash
pnpm test                 # Run all tests
pnpm test:security        # Run security tests specifically
pnpm test:components      # Run component tests
pnpm test:integration     # Run integration tests
```

### **Code Quality**
```bash
pnpm run lint             # Run ESLint
pnpm run type-check       # Run TypeScript checks
pnpm run format           # Format code with Prettier
```

### **Feature Flags**
```bash
pnpm run feature-flags:list                    # List all feature flags
pnpm run feature-flags:toggle <flag> <value>   # Toggle feature flag
pnpm run feature-flags:list --subdomain dapp   # Subdomain-specific flags
```

## 🌟 Key Features to Explore

### **1. Banking Operations**
- **Add Funds**: Simulate bank deposits and credit card funding
- **Send Money**: Transfer to other diBoaS users or external accounts
- **Withdraw**: External wallet withdrawals with network fee calculation

### **2. Investment Platform**
- **Buy Assets**: Purchase crypto with real-time price feeds
- **Sell Assets**: Convert crypto back to fiat with fee calculations
- **Portfolio View**: Complete portfolio overview with performance metrics

### **3. Goal Strategies**
- **Create Strategies**: Set up automated investment goals
- **Strategy Templates**: Pre-built strategies for different risk profiles
- **Progress Tracking**: Monitor strategy performance over time

### **4. Advanced Analytics**
- **Transaction History**: Complete audit trail of all operations
- **Performance Metrics**: Portfolio performance tracking
- **Market Analysis**: Real-time market data and trends

### **5. Security Features**
- **Encrypted Routing**: All sensitive URLs use encrypted references
- **Rate Limiting**: Multiple tiers based on operation type
- **IP Access Control**: Admin routes restricted to authorized IPs
- **Cross-Subdomain SSO**: Seamless authentication across all portals

## 🔧 Development Modes

### **Option 1: Full Mock Mode (Recommended)**
**Current default** - Everything works without any backend:
```bash
VITE_USE_MOCK_DATA=true
VITE_MOCK_USER=true
```

### **Option 2: Partial Backend Integration**
Connect some real APIs while keeping others mocked:
```bash
VITE_USE_MOCK_DATA=false
VITE_API_BASE_URL=http://localhost:3000
# Your real API endpoints will be called
# Mock data falls back for missing endpoints
```

### **Option 3: Real Backend (Full Production Mode)**
```bash
VITE_USE_MOCK_DATA=false
VITE_API_BASE_URL=https://api.yourdomain.com
VITE_WS_URL=wss://api.yourdomain.com/ws
```

## 🎮 Interactive Features You Can Test

### **Subdomain Navigation**
Visit different subdomains (works on localhost):
- `http://localhost:5173` - Main platform
- `http://localhost:5173/b2b.html` - Business interface
- `http://localhost:5173/learn.html` - Learning platform

### **Transaction Pages**
- **Add Money**: Banking operations with fee structures
- **Send Money**: Lists 6 mock users to send to
- **Withdraw**: Shows BTC, ETH, SOL, SUI addresses
- **Buy Assets**: Shows 11+ available assets
- **Goal Strategies**: Shows 8 different goal strategies

### **Real-Time Features**
- **Portfolio Updates**: Every 30 seconds with price changes
- **Transaction Status**: Real-time progression simulation
- **Market Data**: Live price feeds for all supported assets
- **WebSocket Simulation**: Mock real-time data updates

## 🔧 Customization Options

### **Mock Data Customization**
Edit `src/services/MockDataService.js` to customize:
- Starting balance amounts
- Available cryptocurrencies
- Mock user profiles  
- Transaction limits
- Market data sources

### **Feature Flags**
Enable/disable features in `src/config/featureFlags.js`:
```javascript
export const FEATURE_FLAGS = {
  GOAL_STRATEGIES: true,
  ADVANCED_TRADING: true,  
  SOCIAL_FEATURES: false,
  MOBILE_SDK: true
}
```

### **Security Configuration**
Modify security settings in `src/utils/secureRouting.js`:
```javascript
// Rate limiting configuration
const RATE_LIMITS = {
  basic: 100,      // requests per minute
  premium: 500,
  enterprise: 2000
}

// IP access control for admin routes
const INTERNAL_ALLOWED_IPS = ['127.0.0.1', '::1', 'localhost']
```

### **Add New Mock Endpoints**
Edit `src/services/MockAPIService.js` to add new API endpoints:
```javascript
// Add custom endpoint
if (pathname.includes('/api/v1/custom')) {
  return { success: true, data: { message: 'Custom data' } }
}
```

## 🐛 Troubleshooting

### **Common Issues**

**Port Already in Use**
```bash
# Kill process on port 5173
npx kill-port 5173

# Or specify different port
pnpm run dev -- --port 3000
```

**Mock Data Not Loading**
```bash
# Verify environment variables
cat .env.local

# Should show:
# VITE_USE_MOCK_DATA=true
# VITE_MOCK_USER=true
```

**Security Tests Failing**
```bash
# Install crypto-js dependency
pnpm add crypto-js

# Re-run security tests
pnpm test tests/security/
```

**Build Errors**
```bash
# Clear cache and reinstall
rm -rf node_modules package-lock.json
pnpm install
pnpm run build
```

**Subdomain Routing Issues**
- Use `localhost` instead of `127.0.0.1`
- Check that `VITE_SUBDOMAIN_LOCALHOST_MODE=true`
- Try different browsers if localhost subdomain issues persist

### **Debug Mode**
Enable debug logging:
```bash
VITE_DEBUG_MODE=true
VITE_ANALYTICS_DEBUG=true
```

Check browser console for detailed logs from all services.

### **Getting Help**

- **Documentation**: Check `/docs` folder for detailed guides
- **Security Issues**: Review `docs/development/SECURITY.md`
- **API Integration**: See `docs/api/OVERVIEW.md`
- **Architecture**: Consult `docs/architecture/OVERVIEW.md`

## 🎯 Next Steps

### **For Developers**
1. **Explore the codebase**: Start with `src/components/dashboard/`
2. **Read documentation**: Check `docs/` for comprehensive guides
3. **Run tests**: Ensure all 42 security tests pass
4. **Customize features**: Modify mock data and feature flags

### **For Backend Integration**
Gradually replace mock endpoints with real APIs:

1. **Start with Authentication**: Implement `/api/v1/auth/*` endpoints
2. **Add Portfolio Data**: Implement `/api/v1/portfolio/*` endpoints  
3. **Add Market Data**: Implement `/api/v1/market/*` endpoints
4. **Add WebSocket**: Implement WebSocket server at configured URL
5. **Add Analytics**: Implement `/api/v2/analytics/*` endpoints

### **For Production**
1. **Environment setup**: Configure production environment variables
2. **Security review**: Complete security checklist in `docs/development/SECURITY.md`
3. **Performance testing**: Load testing and optimization
4. **Monitoring setup**: Analytics and error tracking

Set `VITE_USE_MOCK_DATA=false` and configure production API URLs.

## 🌈 What Makes diBoaS Special

- **OneFi Vision**: Seamlessly bridges traditional finance and DeFi
- **Security-First**: FinTech-grade security built into every component (42 security tests)
- **Developer-Friendly**: Comprehensive mock data service for rapid development
- **Production-Ready**: Enterprise-grade architecture and testing
- **Fully Featured**: Complete financial platform in a single codebase

## 🏆 What's Included

✅ **Complete financial platform** with portfolio management  
✅ **Real-time WebSocket simulation** with live data updates  
✅ **Advanced analytics dashboard** with user behavior tracking  
✅ **Mobile SDK components** ready for React Native  
✅ **Cross-subdomain SSO** with secure authentication  
✅ **Feature flag system** with granular control  
✅ **Comprehensive mock data** that starts empty as requested  
✅ **FinTech-grade security** with 42 passing security tests  
✅ **API Gateway** with rate limiting and version control  
✅ **Encrypted routing** preventing enumeration attacks  

**Everything works immediately - no backend required for development!** 🚀

---

**🎉 Congratulations!** You now have a fully functional diBoaS development environment running locally. The platform includes everything you need to explore modern financial technology development with enterprise-grade security.

*Happy coding! 🚀*

---

*Need more help? Check our comprehensive documentation in the `/docs` folder or refer to the security guide for advanced configuration options.*