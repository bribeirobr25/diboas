import TransactionPage from '../TransactionPage.jsx'

/**
 * Banking Withdraw Page
 * Uses TransactionPage with 'withdraw' transaction type
 * Maintains DDD architecture by delegating to domain-specific transaction component
 */
export default function BankingWithdraw() {
  return <TransactionPage transactionType="withdraw" category="banking" />
}