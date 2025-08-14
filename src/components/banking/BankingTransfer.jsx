import TransactionPage from '../TransactionPage.jsx'

/**
 * Banking Transfer Page
 * Uses TransactionPage with 'send' transaction type
 * Maintains DDD architecture by delegating to domain-specific transaction component
 */
export default function BankingTransfer() {
  return <TransactionPage transactionType="send" category="banking" />
}