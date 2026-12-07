export const CATEGORIES = [
  'Housing',
  'Food',
  'Transport',
  'Utilities',
  'Health',
  'Shopping',
  'Entertainment',
  'Education',
  'Other',
] as const

export type Category = (typeof CATEGORIES)[number]

export type Expense = {
  id: string
  user_id: string
  merchant: string
  amount: number
  category: Category
  spent_on: string
  note: string | null
  created_at?: string
}

export type ExpenseDraft = Omit<Expense, 'id' | 'user_id' | 'created_at'>

export type Budget = {
  id: string
  user_id: string
  month: string
  category: Category
  limit_amount: number
  created_at?: string
}

export type NavItem = 'overview' | 'transactions' | 'budgets'
