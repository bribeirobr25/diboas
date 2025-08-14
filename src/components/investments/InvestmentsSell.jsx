import { useEffect, useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { secureReferenceManager, SECURE_ROUTES } from '../../utils/secureRouting.js'
import LoadingScreen from '../shared/LoadingScreen.jsx'
import TransactionPage from '../TransactionPage.jsx'

/**
 * Investments Sell Page
 * Handles encrypted asset references and delegates to TransactionPage with 'sell' transaction type
 * Maintains DDD architecture with secure routing and domain-specific transaction handling
 */
const InvestmentsSell = () => {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [assetSymbol, setAssetSymbol] = useState(null)
  const [loading, setLoading] = useState(true)
  const encryptedRef = searchParams.get('ref')

  useEffect(() => {
    if (!encryptedRef) {
      // If no encrypted reference, redirect to investing overview
      navigate(SECURE_ROUTES.APP.INVESTING)
      return
    }

    // Decrypt the reference
    const decryptedData = secureReferenceManager.decryptReference(encryptedRef)
    
    if (!decryptedData || decryptedData.type !== 'transaction' || decryptedData.value?.action !== 'sell') {
      // Invalid or expired reference
      navigate(SECURE_ROUTES.APP.INVESTING)
      return
    }

    // Extract asset from decrypted data
    const asset = decryptedData.value?.asset
    setAssetSymbol(asset)
    setLoading(false)
  }, [encryptedRef, navigate])

  if (loading) {
    return <LoadingScreen />
  }

  if (!assetSymbol) {
    return <LoadingScreen />
  }

  // Pass the asset through URL params to TransactionPage
  const urlSearchParamsWithAsset = new URLSearchParams(searchParams)
  urlSearchParamsWithAsset.set('asset', assetSymbol)
  
  return <TransactionPage transactionType="sell" category="investing" />
};

export default InvestmentsSell;