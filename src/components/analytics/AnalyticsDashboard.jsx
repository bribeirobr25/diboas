/**
 * Analytics Dashboard Component
 * Real-time analytics visualization and insights
 */

import React, { useState, useEffect, useMemo } from 'react'
import { useAnalyticsMetrics, useAnalytics } from '../../hooks/useAnalytics.js'
import { isFeatureEnabled } from '../../config/featureFlags.js'
import { detectCurrentSubdomain } from '../../config/subdomains.js'

const AnalyticsDashboard = ({ 
  timeframe = '7d', 
  showRealtime = true,
  compact = false 
}) => {
  const { metrics, loading, error, fetchMetrics } = useAnalyticsMetrics()
  const { track, isInitialized } = useAnalytics()
  const [selectedTab, setSelectedTab] = useState('overview')
  const [realtimeData, setRealtimeData] = useState(null)
  const [autoRefresh, setAutoRefresh] = useState(true)

  const subdomain = detectCurrentSubdomain()
  const canViewAdvancedAnalytics = isFeatureEnabled('ADVANCED_ANALYTICS')

  // Initial data fetch
  useEffect(() => {
    if (isInitialized) {
      fetchMetrics(timeframe)
      track('analytics_dashboard_viewed', {
        timeframe,
        subdomain,
        compact
      })
    }
  }, [fetchMetrics, timeframe, track, isInitialized, subdomain, compact])

  // Auto-refresh setup
  useEffect(() => {
    if (!autoRefresh) return

    const interval = setInterval(() => {
      fetchMetrics(timeframe)
    }, 30000) // Refresh every 30 seconds

    return () => clearInterval(interval)
  }, [autoRefresh, fetchMetrics, timeframe])

  // Process metrics for display
  const processedMetrics = useMemo(() => {
    if (!metrics) return null

    return {
      overview: {
        totalUsers: metrics.uniqueUsers || 0,
        pageViews: metrics.pageViews || 0,
        sessions: metrics.sessions || 0,
        bounceRate: metrics.bounceRate || 0,
        avgSessionDuration: metrics.avgSessionDuration || 0,
        conversionRate: metrics.conversionRate || 0
      },
      traffic: {
        sources: metrics.trafficSources || [],
        devices: metrics.deviceTypes || [],
        browsers: metrics.browsers || [],
        locations: metrics.locations || []
      },
      behavior: {
        topPages: metrics.topPages || [],
        exitPages: metrics.exitPages || [],
        userFlow: metrics.userFlow || [],
        heatmap: metrics.heatmap || null
      },
      conversions: {
        funnels: metrics.funnels || [],
        goals: metrics.goals || [],
        transactions: metrics.transactions || []
      },
      realtime: realtimeData || {
        activeUsers: 0,
        pageViews: 0,
        topPages: []
      }
    }
  }, [metrics, realtimeData])

  const handleTabChange = (tab) => {
    setSelectedTab(tab)
    track('analytics_tab_viewed', {
      tab,
      timeframe
    })
  }

  const handleTimeframeChange = (newTimeframe) => {
    fetchMetrics(newTimeframe)
    track('analytics_timeframe_changed', {
      from: timeframe,
      to: newTimeframe
    })
  }

  if (!isFeatureEnabled('ANALYTICS_TRACKING')) {
    return (
      <div className="analytics-dashboard-disabled">
        <h3>Analytics Not Available</h3>
        <p>Analytics tracking is not enabled for this environment.</p>
      </div>
    )
  }

  if (loading && !metrics) {
    return (
      <div className="analytics-dashboard-loading">
        <div className="loading-spinner"></div>
        <p>Loading analytics data...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="analytics-dashboard-error">
        <h3>Error Loading Analytics</h3>
        <p>{error.message}</p>
        <button onClick={() => fetchMetrics(timeframe)}>
          Retry
        </button>
      </div>
    )
  }

  return (
    <div className={`analytics-dashboard ${compact ? 'compact' : ''}`}>
      {/* Header */}
      <div className="dashboard-header">
        <h2>Analytics Dashboard</h2>
        <div className="dashboard-controls">
          <select 
            value={timeframe} 
            onChange={(e) => handleTimeframeChange(e.target.value)}
            className="timeframe-selector"
          >
            <option value="1d">Last 24 Hours</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
          </select>
          
          <label className="auto-refresh-toggle">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
            />
            Auto Refresh
          </label>
        </div>
      </div>

      {/* Tabs */}
      <div className="dashboard-tabs">
        <button
          className={selectedTab === 'overview' ? 'active' : ''}
          onClick={() => handleTabChange('overview')}
        >
          Overview
        </button>
        <button
          className={selectedTab === 'traffic' ? 'active' : ''}
          onClick={() => handleTabChange('traffic')}
        >
          Traffic
        </button>
        <button
          className={selectedTab === 'behavior' ? 'active' : ''}
          onClick={() => handleTabChange('behavior')}
        >
          Behavior
        </button>
        {canViewAdvancedAnalytics && (
          <>
            <button
              className={selectedTab === 'conversions' ? 'active' : ''}
              onClick={() => handleTabChange('conversions')}
            >
              Conversions
            </button>
            {showRealtime && (
              <button
                className={selectedTab === 'realtime' ? 'active' : ''}
                onClick={() => handleTabChange('realtime')}
              >
                Real-time
              </button>
            )}
          </>
        )}
      </div>

      {/* Content */}
      <div className="dashboard-content">
        {selectedTab === 'overview' && processedMetrics && (
          <OverviewTab metrics={processedMetrics.overview} />
        )}
        
        {selectedTab === 'traffic' && processedMetrics && (
          <TrafficTab metrics={processedMetrics.traffic} />
        )}
        
        {selectedTab === 'behavior' && processedMetrics && (
          <BehaviorTab metrics={processedMetrics.behavior} />
        )}
        
        {selectedTab === 'conversions' && processedMetrics && canViewAdvancedAnalytics && (
          <ConversionsTab metrics={processedMetrics.conversions} />
        )}
        
        {selectedTab === 'realtime' && processedMetrics && showRealtime && (
          <RealtimeTab metrics={processedMetrics.realtime} />
        )}
      </div>
    </div>
  )
}

// Overview Tab Component
const OverviewTab = ({ metrics }) => (
  <div className="overview-tab">
    <div className="metrics-grid">
      <div className="metric-card">
        <h3>Total Users</h3>
        <div className="metric-value">{metrics.totalUsers.toLocaleString()}</div>
      </div>
      
      <div className="metric-card">
        <h3>Page Views</h3>
        <div className="metric-value">{metrics.pageViews.toLocaleString()}</div>
      </div>
      
      <div className="metric-card">
        <h3>Sessions</h3>
        <div className="metric-value">{metrics.sessions.toLocaleString()}</div>
      </div>
      
      <div className="metric-card">
        <h3>Bounce Rate</h3>
        <div className="metric-value">{(metrics.bounceRate * 100).toFixed(1)}%</div>
      </div>
      
      <div className="metric-card">
        <h3>Avg Session Duration</h3>
        <div className="metric-value">
          {Math.floor(metrics.avgSessionDuration / 60)}m {metrics.avgSessionDuration % 60}s
        </div>
      </div>
      
      <div className="metric-card">
        <h3>Conversion Rate</h3>
        <div className="metric-value">{(metrics.conversionRate * 100).toFixed(2)}%</div>
      </div>
    </div>
  </div>
)

// Traffic Tab Component
const TrafficTab = ({ metrics }) => (
  <div className="traffic-tab">
    <div className="traffic-grid">
      <div className="traffic-sources">
        <h3>Traffic Sources</h3>
        <div className="source-list">
          {metrics.sources.map((source, index) => (
            <div key={index} className="source-item">
              <span className="source-name">{source.name}</span>
              <span className="source-percentage">{source.percentage}%</span>
              <div className="source-bar">
                <div 
                  className="source-fill" 
                  style={{ width: `${source.percentage}%` }}
                ></div>
              </div>
            </div>
          ))}
        </div>
      </div>
      
      <div className="device-types">
        <h3>Device Types</h3>
        <div className="device-list">
          {metrics.devices.map((device, index) => (
            <div key={index} className="device-item">
              <span className="device-name">{device.name}</span>
              <span className="device-count">{device.count}</span>
            </div>
          ))}
        </div>
      </div>
      
      <div className="browsers">
        <h3>Browsers</h3>
        <div className="browser-list">
          {metrics.browsers.map((browser, index) => (
            <div key={index} className="browser-item">
              <span className="browser-name">{browser.name}</span>
              <span className="browser-percentage">{browser.percentage}%</span>
            </div>
          ))}
        </div>
      </div>
      
      <div className="locations">
        <h3>Top Locations</h3>
        <div className="location-list">
          {metrics.locations.map((location, index) => (
            <div key={index} className="location-item">
              <span className="location-name">{location.country}</span>
              <span className="location-users">{location.users}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
)

// Behavior Tab Component
const BehaviorTab = ({ metrics }) => (
  <div className="behavior-tab">
    <div className="behavior-grid">
      <div className="top-pages">
        <h3>Top Pages</h3>
        <div className="page-list">
          {metrics.topPages.map((page, index) => (
            <div key={index} className="page-item">
              <span className="page-path">{page.path}</span>
              <span className="page-views">{page.views}</span>
              <span className="page-time">{page.avgTime}s avg</span>
            </div>
          ))}
        </div>
      </div>
      
      <div className="exit-pages">
        <h3>Exit Pages</h3>
        <div className="exit-list">
          {metrics.exitPages.map((page, index) => (
            <div key={index} className="exit-item">
              <span className="exit-path">{page.path}</span>
              <span className="exit-rate">{page.exitRate}%</span>
            </div>
          ))}
        </div>
      </div>
      
      <div className="user-flow">
        <h3>User Flow</h3>
        <div className="flow-visualization">
          {metrics.userFlow.map((step, index) => (
            <div key={index} className="flow-step">
              <div className="step-name">{step.page}</div>
              <div className="step-users">{step.users} users</div>
              {step.dropoffRate && (
                <div className="step-dropoff">{step.dropoffRate}% dropoff</div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
)

// Conversions Tab Component
const ConversionsTab = ({ metrics }) => (
  <div className="conversions-tab">
    <div className="conversions-grid">
      <div className="funnels">
        <h3>Conversion Funnels</h3>
        <div className="funnel-list">
          {metrics.funnels.map((funnel, index) => (
            <div key={index} className="funnel-item">
              <h4>{funnel.name}</h4>
              <div className="funnel-steps">
                {funnel.steps.map((step, stepIndex) => (
                  <div key={stepIndex} className="funnel-step">
                    <span className="step-name">{step.name}</span>
                    <span className="step-users">{step.users}</span>
                    <span className="step-rate">{step.conversionRate}%</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      
      <div className="goals">
        <h3>Goal Completions</h3>
        <div className="goal-list">
          {metrics.goals.map((goal, index) => (
            <div key={index} className="goal-item">
              <span className="goal-name">{goal.name}</span>
              <span className="goal-completions">{goal.completions}</span>
              <span className="goal-value">${goal.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
)

// Real-time Tab Component
const RealtimeTab = ({ metrics }) => (
  <div className="realtime-tab">
    <div className="realtime-grid">
      <div className="active-users">
        <h3>Active Users</h3>
        <div className="realtime-value">{metrics.activeUsers}</div>
        <div className="realtime-subtitle">users online now</div>
      </div>
      
      <div className="realtime-pageviews">
        <h3>Page Views (last 30 min)</h3>
        <div className="realtime-value">{metrics.pageViews}</div>
      </div>
      
      <div className="realtime-pages">
        <h3>Active Pages</h3>
        <div className="realtime-page-list">
          {metrics.topPages.map((page, index) => (
            <div key={index} className="realtime-page-item">
              <span className="page-path">{page.path}</span>
              <span className="active-users">{page.activeUsers}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
)

export default AnalyticsDashboard