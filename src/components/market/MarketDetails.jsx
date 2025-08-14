import { useEffect, useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { secureReferenceManager } from '../../utils/secureRouting.js'
import AssetDetailPage from '../AssetDetailPage.jsx'
import LoadingScreen from '../shared/LoadingScreen.jsx'

/**
 * Market Details component that handles secure asset detail viewing
 * Uses encrypted references to prevent direct symbol exposure
 */
const MarketDetails = () => {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [assetSymbol, setAssetSymbol] = useState(null)
  const [loading, setLoading] = useState(true)
  const encryptedRef = searchParams.get('ref')

  useEffect(() => {
    if (!encryptedRef) {
      // If no encrypted reference, redirect to market overview
      navigate('/market')
      return
    }

    // Decrypt the reference
    const decryptedData = secureReferenceManager.decryptReference(encryptedRef)
    
    if (!decryptedData || decryptedData.type !== 'asset') {
      // Invalid or expired reference
      navigate('/market')
      return
    }

    // Extract symbol from decrypted data
    const symbol = decryptedData.value?.symbol || decryptedData.value
    setAssetSymbol(symbol)
    setLoading(false)
  }, [encryptedRef, navigate])

  if (loading) {
    return <LoadingScreen />
  }

  if (!assetSymbol) {
    return <LoadingScreen />
  }

  // Pass the decrypted symbol to AssetDetailPage
  return <AssetDetailPage symbol={assetSymbol} />
}

export default MarketDetails;