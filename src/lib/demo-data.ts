import type { Budget, Expense } from '../types'
import { getCurrentMonth } from './format'

export const DEMO_STORAGE_KEY = 'spendwise-demo-v1'

export function createDemoData(): { expenses: Expense[]; budgets: Budget[] } {
  const month = getCurrentMonth()
  const today = new Date()
  const dateFor = (daysAgo: number) => {
    const date = new Date(today.getFullYear(), today.getMonth(), Math.max(1, today.getDate() - daysAgo))
    return `${month}-${String(date.getDate()).padStart(2, '0')}`
  }
  const expenses: Expense[] = [
    { id: 'sample-1', user_id: 'demo-user', merchant: 'Sunday market', amount: 1840, category: 'Food', spent_on: dateFor(1), note: 'Groceries and fresh produce' },
    { id: 'sample-2', user_id: 'demo-user', merchant: 'Meralco', amount: 2350, category: 'Utilities', spent_on: dateFor(3), note: 'Electricity bill' },
    { id: 'sample-3', user_id: 'demo-user', merchant: 'Grab', amount: 425, category: 'Transport', spent_on: dateFor(4), note: 'Ride to campus' },
    { id: 'sample-4', user_id: 'demo-user', merchant: 'Coffee Project', amount: 285, category: 'Food', spent_on: dateFor(5), note: 'Study break' },
    { id: 'sample-5', user_id: 'demo-user', merchant: 'National Book Store', amount: 690, category: 'Education', spent_on: dateFor(7), note: 'Notebooks and pens' },
    { id: 'sample-6', user_id: 'demo-user', merchant: 'Watsons', amount: 540, category: 'Health', spent_on: dateFor(9), note: 'Personal care essentials' },
    { id: 'sample-7', user_id: 'demo-user', merchant: 'SM Supermarket', amount: 1260, category: 'Food', spent_on: dateFor(11), note: 'Weekly groceries' },
    { id: 'sample-8', user_id: 'demo-user', merchant: 'Spotify', amount: 149, category: 'Entertainment', spent_on: dateFor(13), note: 'Monthly subscription' },
    { id: 'sample-9', user_id: 'demo-user', merchant: 'Jeepney fare', amount: 96, category: 'Transport', spent_on: dateFor(15), note: 'Campus commute' },
    { id: 'sample-10', user_id: 'demo-user', merchant: 'Rent contribution', amount: 4500, category: 'Housing', spent_on: dateFor(17), note: 'Monthly share' },
  ]
  const budgetLimits: [Budget['category'], number][] = [
    ['Housing', 6000],
    ['Food', 6500],
    ['Transport', 2500],
    ['Utilities', 2500],
    ['Health', 1200],
    ['Shopping', 1800],
    ['Entertainment', 1000],
    ['Education', 1500],
  ]
  const budgets = budgetLimits.map(([category, limit_amount]) => ({
    id: `${month}-${category}`,
    user_id: 'demo-user',
    month,
    category,
    limit_amount,
  }))
  return { expenses, budgets }
}
