/**
 * Navigation Hook - Centralized navigation logic
 * Prefers React Router but falls back to window.location for external URLs
 */

import { useNavigate } from 'react-router-dom'
import { navigateToSubdomain } from '../config/subdomains.js'

/**
 * Custom hook that provides smart navigation methods
 * @returns {Object} Navigation utilities
 */
export const useNavigation = () => {
  const navigate = useNavigate()

  /**
   * Navigate to a path, preferring React Router for internal routes
   * @param {string} path - Target path or URL
   * @param {Object} options - Navigation options
   * @param {boolean} options.replace - Replace current history entry
   * @param {boolean} options.external - Force external navigation
   */
  const navigateTo = (path, options = {}) => {
    const { replace = false, external = false } = options

    // If explicitly external or if path looks like external URL
    if (external || isExternalUrl(path)) {
      if (replace) {
        window.location.replace(path)
      } else {
        window.location.href = path
      }
      return
    }

    // Use React Router for internal navigation
    navigate(path, { replace })
  }

  /**
   * Navigate to a subdomain using smart navigation
   * @param {string} subdomain - Target subdomain
   * @param {string} path - Optional path
   * @param {boolean} replace - Whether to replace current history entry
   */
  const navigateToSubdomainSmart = (subdomain, path = '', replace = false) => {
    navigateToSubdomain(subdomain, path, replace, navigate)
  }

  /**
   * Navigate back using React Router or browser history
   * @param {number} steps - Number of steps to go back (default: 1)
   */
  const goBack = (steps = 1) => {
    if (steps === 1) {
      navigate(-1)
    } else {
      window.history.go(-steps)
    }
  }

  /**
   * Navigate forward using browser history
   * @param {number} steps - Number of steps to go forward (default: 1)
   */
  const goForward = (steps = 1) => {
    window.history.go(steps)
  }

  /**
   * Refresh the current page
   */
  const refresh = () => {
    window.location.reload()
  }

  /**
   * Navigate to home page
   */
  const goHome = () => {
    navigateTo('/')
  }

  /**
   * Emergency navigation for error recovery
   * Forces window.location usage for critical situations
   * @param {string} path - Target path
   */
  const emergencyNavigate = (path) => {
    window.location.href = path
  }

  return {
    navigateTo,
    navigateToSubdomain: navigateToSubdomainSmart,
    goBack,
    goForward,
    refresh,
    goHome,
    emergencyNavigate
  }
}

/**
 * Check if a URL is external
 * @param {string} url - URL to check
 * @returns {boolean} True if external URL
 */
function isExternalUrl(url) {
  try {
    // If it starts with http:// or https://, it's definitely external
    if (url.startsWith('http://') || url.startsWith('https://')) {
      const urlObj = new URL(url)
      const currentOrigin = window.location.origin
      return urlObj.origin !== currentOrigin
    }

    // If it starts with //, it's a protocol-relative external URL
    if (url.startsWith('//')) {
      return true
    }

    // If it contains a domain pattern, might be external
    if (url.includes('.') && !url.startsWith('/') && !url.startsWith('#') && !url.startsWith('?')) {
      return true
    }

    return false
  } catch (error) {
    // If URL parsing fails, assume it's internal
    return false
  }
}

export default useNavigation