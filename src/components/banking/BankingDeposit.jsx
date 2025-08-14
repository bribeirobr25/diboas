import TransactionPage from '../TransactionPage.jsx'

/**
 * Banking Deposit Page
 * Uses TransactionPage with 'add' transaction type
 * Maintains DDD architecture by delegating to domain-specific transaction component
 */
export default function BankingDeposit() {
  return <TransactionPage transactionType="add" category="banking" />
}