import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from 'react'
import {
  Activity,
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  ChevronDown,
  CircleHelp,
  Coffee,
  CreditCard,
  Download,
  GraduationCap,
  HeartPulse,
  Home,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings2,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  TrendingDown,
  Utensils,
  Wallet,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { Bar, Doughnut } from 'react-chartjs-2'
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
  type ChartOptions,
} from 'chart.js'
import { createDemoData, DEMO_STORAGE_KEY } from './lib/demo-data'
import { formatCurrency, formatDate, getCurrentMonth, getTodayISO, monthLabel, shiftMonth } from './lib/format'
import { supabase, supabaseConfigured } from './lib/supabase'
import { CATEGORIES, type Budget, type Category, type Expense, type ExpenseDraft, type NavItem } from './types'
import './App.css'

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend)

const categoryColors: Record<Category, string> = {
  Housing: '#4762a8',
  Food: '#d8875b',
  Transport: '#5d9b8a',
  Utilities: '#d0a444',
  Health: '#b76a7c',
  Shopping: '#8b74b4',
  Entertainment: '#5591ae',
  Education: '#7a9462',
  Other: '#87909d',
}

const categoryIcons: Record<Category, LucideIcon> = {
  Housing: Home,
  Food: Utensils,
  Transport: ArrowUpRight,
  Utilities: Zap,
  Health: HeartPulse,
  Shopping: ShoppingBag,
  Entertainment: Sparkles,
  Education: GraduationCap,
  Other: CircleHelp,
}

const navItems: { id: NavItem; label: string; icon: LucideIcon }[] = [
  { id: 'overview', label: 'Overview', icon: Activity },
  { id: 'transactions', label: 'Transactions', icon: CreditCard },
  { id: 'budgets', label: 'Budgets', icon: SlidersHorizontal },
]

type DataSnapshot = { expenses: Expense[]; budgets: Budget[] }

function isSnapshot(value: unknown): value is DataSnapshot {
  if (!value || typeof value !== 'object') return false
  const data = value as Record<string, unknown>
  return Array.isArray(data.expenses) && Array.isArray(data.budgets)
}

function CategoryMark({ category, small = false }: { category: Category; small?: boolean }) {
  const Icon = categoryIcons[category]
  return (
    <span
      className={`category-mark${small ? ' category-mark-small' : ''}`}
      style={{ '--category-color': categoryColors[category] } as CSSProperties}
      aria-hidden="true"
    >
      <Icon size={small ? 15 : 17} strokeWidth={1.8} />
    </span>
  )
}

function App() {
  const [userId, setUserId] = useState<string | null>(null)
  const [userEmail, setUserEmail] = useState('')
  const [authLoading, setAuthLoading] = useState(supabaseConfigured)
  const [authError, setAuthError] = useState('')
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [demoLoaded, setDemoLoaded] = useState(supabaseConfigured)
  const [loadingData, setLoadingData] = useState(true)
  const [error, setError] = useState('')
  const [activeNav, setActiveNav] = useState<NavItem>('overview')
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth())
  const [showExpenseModal, setShowExpenseModal] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [searchText, setSearchText] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<Category | 'All'>('All')
  const [busyId, setBusyId] = useState('')

  useEffect(() => {
    const client = supabase
    if (!client) {
      try {
        const saved = window.localStorage.getItem(DEMO_STORAGE_KEY)
        if (saved) {
          const parsed: unknown = JSON.parse(saved)
          if (!isSnapshot(parsed)) throw new Error('Saved demo data has an invalid format.')
          setExpenses(parsed.expenses)
          setBudgets(parsed.budgets)
        } else {
          const seeded = createDemoData()
          setExpenses(seeded.expenses)
          setBudgets(seeded.budgets)
        }
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Could not load local demo data.')
      } finally {
        setLoadingData(false)
        setDemoLoaded(true)
      }
      return
    }

    let active = true
    let loadRevision = 0
    const loadUserData = async (id: string) => {
      const revision = ++loadRevision
      setLoadingData(true)
      setError('')
      try {
        const [expenseResult, budgetResult] = await Promise.all([
          client.from('expenses').select('*').eq('user_id', id).order('spent_on', { ascending: false }),
          client.from('monthly_budgets').select('*').eq('user_id', id),
        ])
        if (expenseResult.error) throw expenseResult.error
        if (budgetResult.error) throw budgetResult.error
        if (active && revision === loadRevision) {
          setExpenses(expenseResult.data)
          setBudgets(budgetResult.data)
          setLoadingData(false)
        }
      } catch (loadError) {
        if (active && revision === loadRevision) {
          setError(loadError instanceof Error ? loadError.message : 'Could not load your finance data.')
          setLoadingData(false)
        }
      }
    }

    client.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return
      if (sessionError) {
        setAuthError(sessionError.message)
      } else if (data.session) {
        setUserId(data.session.user.id)
        setUserEmail(data.session.user.email ?? '')
        void loadUserData(data.session.user.id)
      } else {
        setLoadingData(false)
      }
      setAuthLoading(false)
    })

    const { data: authListener } = client.auth.onAuthStateChange((_event, session) => {
      if (!active) return
      setUserId(session?.user.id ?? null)
      setUserEmail(session?.user.email ?? '')
      setExpenses([])
      setBudgets([])
      if (!session) loadRevision += 1
      setLoadingData(Boolean(session))
      if (session) void loadUserData(session.user.id)
    })

    return () => {
      active = false
      authListener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!supabase && demoLoaded) {
      try {
        window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify({ expenses, budgets }))
      } catch {
        setError('Your browser could not save demo data. Check available local storage and try again.')
      }
    }
  }, [expenses, budgets, demoLoaded])

  const monthExpenses = useMemo(
    () => expenses.filter((expense) => expense.spent_on.slice(0, 7) === selectedMonth),
    [expenses, selectedMonth],
  )
  const monthBudgets = useMemo(
    () => budgets.filter((budget) => budget.month === selectedMonth),
    [budgets, selectedMonth],
  )
  const categoryTotals = useMemo(() => {
    return CATEGORIES.map((category) => ({
      category,
      spent: monthExpenses
        .filter((expense) => expense.category === category)
        .reduce((sum, expense) => sum + Number(expense.amount), 0),
      budget: Number(monthBudgets.find((budget) => budget.category === category)?.limit_amount ?? 0),
    })).filter((item) => item.spent > 0 || item.budget > 0)
  }, [monthExpenses, monthBudgets])
  const totalSpent = monthExpenses.reduce((sum, expense) => sum + Number(expense.amount), 0)
  const totalBudget = monthBudgets.reduce((sum, budget) => sum + Number(budget.limit_amount), 0)
  const remaining = totalBudget - totalSpent
  const averageExpense = monthExpenses.length ? totalSpent / monthExpenses.length : 0
  const recentExpenses = [...monthExpenses].sort((a, b) => b.spent_on.localeCompare(a.spent_on)).slice(0, 5)
  const filteredExpenses = monthExpenses
    .filter((expense) => categoryFilter === 'All' || expense.category === categoryFilter)
    .filter((expense) => {
      const search = searchText.trim().toLowerCase()
      return !search || `${expense.merchant} ${expense.category} ${expense.note ?? ''}`.toLowerCase().includes(search)
    })
    .sort((a, b) => b.spent_on.localeCompare(a.spent_on))

  const saveExpense = async (draft: ExpenseDraft) => {
    setError('')
    if (supabase && userId) {
      const { data, error: saveError } = await supabase
        .from('expenses')
        .insert({ ...draft, user_id: userId })
        .select('*')
        .single()
      if (saveError) throw saveError
      setExpenses((current) => [data, ...current])
      return
    }
    const expense: Expense = { ...draft, id: crypto.randomUUID(), user_id: 'demo-user' }
    setExpenses((current) => [expense, ...current])
  }

  const deleteExpense = async (expense: Expense) => {
    setBusyId(expense.id)
    setError('')
    try {
      if (supabase && userId) {
        const { error: deleteError } = await supabase
          .from('expenses')
          .delete()
          .eq('id', expense.id)
          .eq('user_id', userId)
        if (deleteError) throw deleteError
      }
      setExpenses((current) => current.filter((item) => item.id !== expense.id))
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Could not delete the expense.')
    } finally {
      setBusyId('')
    }
  }

  const saveBudget = async (category: Category, amount: number): Promise<boolean> => {
    setBusyId(category)
    setError('')
    try {
      if (supabase && userId) {
        const { data, error: saveError } = await supabase
          .from('monthly_budgets')
          .upsert(
            { user_id: userId, month: selectedMonth, category, limit_amount: amount },
            { onConflict: 'user_id,month,category' },
          )
          .select('*')
          .single()
        if (saveError) throw saveError
        setBudgets((current) => [
          ...current.filter((budget) => !(budget.month === selectedMonth && budget.category === category)),
          data,
        ])
      } else {
        const updated: Budget = {
          id: `${selectedMonth}-${category}`,
          user_id: 'demo-user',
          month: selectedMonth,
          category,
          limit_amount: amount,
        }
        setBudgets((current) => [
          ...current.filter((budget) => !(budget.month === selectedMonth && budget.category === category)),
          updated,
        ])
      }
      return true
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save this budget.')
      return false
    } finally {
      setBusyId('')
    }
  }

  const handleSignOut = async () => {
    if (!supabase) return
    const { error: signOutError } = await supabase.auth.signOut()
    if (signOutError) setAuthError(signOutError.message)
  }

  const exportCsv = () => {
    const header = ['Date', 'Merchant', 'Category', 'Amount (PHP)', 'Note']
    const rows = filteredExpenses.map((expense) => [
      expense.spent_on,
      expense.merchant,
      expense.category,
      Number(expense.amount).toFixed(2),
      expense.note ?? '',
    ])
    const csv = [header, ...rows]
      .map((row) => row.map((field) => `"${String(field).replaceAll('"', '""')}"`).join(','))
      .join('\r\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    link.download = `spendwise-${selectedMonth}-transactions.csv`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }

  if (authLoading || loadingData) {
    return (
      <main className="loading-screen">
        <div className="loading-mark"><Wallet size={22} /></div>
        <p>Getting your money picture ready…</p>
      </main>
    )
  }

  if (supabase && !userId) {
    return <AuthScreen error={authError} setError={setAuthError} />
  }

  const chartColors = categoryTotals.map((item) => categoryColors[item.category])
  const doughnutData = {
    labels: categoryTotals.map((item) => item.category),
    datasets: [{
      data: categoryTotals.map((item) => item.spent),
      backgroundColor: chartColors,
      borderWidth: 0,
      hoverOffset: 5,
    }],
  }
  const doughnutOptions: ChartOptions<'doughnut'> = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '76%',
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (context) => ` ${context.label}: ${formatCurrency(Number(context.raw))}`,
        },
      },
    },
  }
  const barData = {
    labels: categoryTotals.map((item) => item.category),
    datasets: [
      {
        label: 'Spent',
        data: categoryTotals.map((item) => item.spent),
        backgroundColor: categoryTotals.map((item) => categoryColors[item.category]),
        borderRadius: 4,
        barThickness: 9,
      },
      {
        label: 'Budget',
        data: categoryTotals.map((item) => item.budget),
        backgroundColor: '#e8e9e3',
        borderRadius: 4,
        barThickness: 9,
      },
    ],
  }
  const barOptions: ChartOptions<'bar'> = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (context) => ` ${context.dataset.label}: ${formatCurrency(Number(context.raw))}`,
        },
      },
    },
    scales: {
      x: {
        beginAtZero: true,
        grid: { color: '#eef0eb' },
        border: { display: false },
        ticks: {
          color: '#8b9189',
          font: { family: 'DM Sans', size: 10 },
          callback: (value) => Number(value) >= 1000 ? `₱${Number(value) / 1000}k` : `₱${value}`,
        },
      },
      y: {
        grid: { display: false },
        border: { display: false },
        ticks: { color: '#687168', font: { family: 'DM Sans', size: 10 } },
      },
    },
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar${mobileNavOpen ? ' sidebar-open' : ''}`}>
        <a className="brand" href="#overview" onClick={() => setActiveNav('overview')}>
          <span className="brand-mark"><Banknote size={19} strokeWidth={1.8} /></span>
          <span className="brand-name">spend<span>wise</span></span>
        </a>
        <div className="workspace-label">YOUR MONEY</div>
        <nav className="primary-nav" aria-label="Main navigation">
          {navItems.map(({ id, label, icon: Icon }) => (
            <button
              className={`nav-item${activeNav === id ? ' nav-item-active' : ''}`}
              key={id}
              onClick={() => { setActiveNav(id); setMobileNavOpen(false) }}
              type="button"
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
              {id === 'transactions' && <span className="nav-count">{monthExpenses.length}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-tip">
            <span className="tip-icon"><Sparkles size={16} /></span>
            <p>A little clarity today makes room for better choices tomorrow.</p>
          </div>
          <div className="account-row">
            <span className="avatar">{supabase ? (userEmail.slice(0, 1).toUpperCase() || 'U') : 'M'}</span>
            <span className="account-copy">
              <strong>{supabase ? (userEmail.split('@')[0] || 'Your account') : 'My workspace'}</strong>
              <small>{supabase ? 'Private account' : 'Local demo'}</small>
            </span>
            {supabase && <button className="icon-button account-action" title="Sign out" onClick={handleSignOut} type="button"><LogOut size={16} /></button>}
          </div>
        </div>
      </aside>

      {mobileNavOpen && <button className="mobile-backdrop" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} type="button" />}

      <main className="main-content">
        <header className="topbar">
          <button className="icon-button mobile-menu-button" aria-label="Open navigation" onClick={() => setMobileNavOpen(true)} type="button"><Menu size={19} /></button>
          <div className="breadcrumbs"><span>Personal finance</span><span className="breadcrumb-divider">/</span><strong>{activeNav}</strong></div>
          <div className="topbar-right">
            <div className="secure-label"><span className="secure-dot" />Private by design</div>
            <button className="avatar avatar-small" title={userEmail || 'My workspace'} type="button">
              {supabase ? (userEmail.slice(0, 1).toUpperCase() || 'U') : 'M'}
            </button>
          </div>
        </header>

        <div className="page-wrap">
          {!supabase && (
            <div className="demo-banner">
              <span><Sparkles size={15} /> Demo workspace</span>
              <p>Your sample data stays in this browser. Follow the README to connect Supabase for private accounts and cloud sync.</p>
            </div>
          )}
          {error && <div className="error-banner" role="alert"><CircleHelp size={17} />{error}<button onClick={() => setError('')} aria-label="Dismiss error" type="button"><X size={15} /></button></div>}

          <div className="page-heading">
            <div>
              <p className="eyebrow">{activeNav === 'overview' ? 'YOUR MONTH, AT A GLANCE' : activeNav === 'transactions' ? 'EVERY LITTLE THING, ACCOUNTED FOR' : 'MAKE A PLAN THAT FEELS REAL'}</p>
              <h1>{activeNav === 'overview' ? 'Your money, in focus.' : activeNav === 'transactions' ? 'Transactions' : 'Monthly budgets'}</h1>
              <p className="heading-subtitle">
                {activeNav === 'overview' ? 'A calmer view of where your money is going.' : activeNav === 'transactions' ? 'Keep track of spending without losing the little details.' : 'Give every peso a purpose that works for you.'}
              </p>
            </div>
            <div className="heading-actions">
              <MonthPicker month={selectedMonth} onChange={setSelectedMonth} />
              {activeNav !== 'budgets' && (
                <button className="button button-primary" onClick={() => setShowExpenseModal(true)} type="button"><Plus size={17} /> Add expense</button>
              )}
            </div>
          </div>

          {activeNav === 'overview' && (
            <Overview
              totalSpent={totalSpent}
              totalBudget={totalBudget}
              remaining={remaining}
              averageExpense={averageExpense}
              transactionCount={monthExpenses.length}
              categoryTotals={categoryTotals}
              doughnutData={doughnutData}
              doughnutOptions={doughnutOptions}
              barData={barData}
              barOptions={barOptions}
              recentExpenses={recentExpenses}
              onViewTransactions={() => setActiveNav('transactions')}
              onAddExpense={() => setShowExpenseModal(true)}
              onDeleteExpense={deleteExpense}
              busyId={busyId}
            />
          )}
          {activeNav === 'transactions' && (
            <Transactions
              expenses={filteredExpenses}
              searchText={searchText}
              categoryFilter={categoryFilter}
              onSearch={setSearchText}
              onFilter={setCategoryFilter}
              onExport={exportCsv}
              onDelete={deleteExpense}
              onAdd={() => setShowExpenseModal(true)}
              busyId={busyId}
            />
          )}
          {activeNav === 'budgets' && (
            <Budgets
              key={selectedMonth}
              month={selectedMonth}
              categoryTotals={categoryTotals}
              totalSpent={totalSpent}
              totalBudget={totalBudget}
              budgets={monthBudgets}
              onSave={saveBudget}
              busyId={busyId}
            />
          )}

          <footer className="app-footer">
            <span>Spendwise <span className="footer-dot">·</span> A personal finance dashboard</span>
            <span>Built for better money habits, one month at a time.</span>
          </footer>
        </div>
      </main>

      {showExpenseModal && (
        <ExpenseModal
          onClose={() => setShowExpenseModal(false)}
          onSave={async (draft) => {
            await saveExpense(draft)
            setShowExpenseModal(false)
          }}
        />
      )}
    </div>
  )
}

function MonthPicker({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  return (
    <div className="month-picker">
      <button className="icon-button month-arrow" aria-label="Previous month" onClick={() => onChange(shiftMonth(month, -1))} type="button"><ArrowLeft size={16} /></button>
      <span className="month-label"><CalendarDays size={16} />{monthLabel(month)}</span>
      <button className="icon-button month-arrow" aria-label="Next month" onClick={() => onChange(shiftMonth(month, 1))} type="button"><ArrowRight size={16} /></button>
    </div>
  )
}

type CategoryTotal = { category: Category; spent: number; budget: number }
type OverviewProps = {
  totalSpent: number
  totalBudget: number
  remaining: number
  averageExpense: number
  transactionCount: number
  categoryTotals: CategoryTotal[]
  doughnutData: { labels: Category[]; datasets: { data: number[]; backgroundColor: string[]; borderWidth: number; hoverOffset: number }[] }
  doughnutOptions: ChartOptions<'doughnut'>
  barData: { labels: Category[]; datasets: { label: string; data: number[]; backgroundColor: string[] | string; borderRadius: number; barThickness: number }[] }
  barOptions: ChartOptions<'bar'>
  recentExpenses: Expense[]
  onViewTransactions: () => void
  onAddExpense: () => void
  onDeleteExpense: (expense: Expense) => Promise<void>
  busyId: string
}

function Overview(props: OverviewProps) {
  const budgetPercent = props.totalBudget ? Math.round((props.totalSpent / props.totalBudget) * 100) : 0
  return (
    <>
      <section className="metric-grid" aria-label="Monthly summary">
        <MetricCard label="Total spent" value={formatCurrency(props.totalSpent)} note={`${props.transactionCount} transactions this month`} icon={TrendingDown} tone="navy" />
        <MetricCard
          label={props.remaining >= 0 ? 'Budget remaining' : 'Over budget'}
          value={props.totalBudget ? formatCurrency(Math.abs(props.remaining)) : 'Not set'}
          note={props.totalBudget ? `${budgetPercent}% of your plan used` : 'Set category limits to start'}
          icon={Wallet}
          tone={props.remaining < 0 ? 'rose' : 'sage'}
          inverse={props.remaining < 0}
        />
        <MetricCard label="Average expense" value={formatCurrency(props.averageExpense)} note="Per recorded transaction" icon={ArrowDownRight} tone="sand" />
        <MetricCard label="Budget plan" value={props.totalBudget ? formatCurrency(props.totalBudget) : 'Not set'} note={props.totalBudget ? 'Across your categories' : 'Build a monthly plan'} icon={BriefcaseBusiness} tone="lilac" />
      </section>

      <section className="chart-grid">
        <article className="panel spending-panel">
          <div className="panel-heading">
            <div><p className="eyebrow">SPENDING MIX</p><h2>Where it went</h2></div>
          </div>
          {props.categoryTotals.some((item) => item.spent > 0) ? (
            <div className="spending-content">
              <div className="doughnut-wrap">
                <Doughnut data={props.doughnutData} options={props.doughnutOptions} />
                <div className="chart-center"><strong>{formatCurrency(props.totalSpent)}</strong><span>total spent</span></div>
              </div>
              <div className="legend-list">
                {props.categoryTotals.filter((item) => item.spent > 0).sort((a, b) => b.spent - a.spent).slice(0, 5).map((item) => (
                  <div className="legend-row" key={item.category}>
                    <span className="legend-name"><i style={{ backgroundColor: categoryColors[item.category] }} />{item.category}</span>
                    <strong>{formatCurrency(item.spent)}</strong>
                    <small>{props.totalSpent ? Math.round(item.spent / props.totalSpent * 100) : 0}%</small>
                  </div>
                ))}
                {props.categoryTotals.filter((item) => item.spent > 0).length > 5 && (
                  <span className="legend-more">+ more categories</span>
                )}
              </div>
            </div>
          ) : (
            <EmptyChart onAdd={props.onAddExpense} />
          )}
        </article>

        <article className="panel budget-panel">
          <div className="panel-heading">
            <div><p className="eyebrow">PLAN VS. ACTUAL</p><h2>Budget check-in</h2></div>
            {props.categoryTotals.some((item) => item.budget > 0) && <span className="chart-legend"><i className="legend-spent" />Spent <i className="legend-budget" />Plan</span>}
          </div>
          {props.categoryTotals.some((item) => item.budget > 0 || item.spent > 0) ? (
            <>
              <div className="bar-chart-wrap"><Bar data={props.barData} options={props.barOptions} /></div>
              <p className="chart-caption">{props.totalBudget ? `${formatCurrency(Math.max(props.totalBudget - props.totalSpent, 0))} left in your monthly plan` : 'Set category budgets to compare your plan with actual spending.'}</p>
            </>
          ) : (
            <EmptyChart onAdd={props.onAddExpense} prompt="Add an expense or create a budget to see your progress." />
          )}
        </article>
      </section>

      <section className="panel recent-panel">
        <div className="panel-heading">
          <div><p className="eyebrow">THE LATEST</p><h2>Recent transactions</h2></div>
          <button className="text-button" onClick={props.onViewTransactions} type="button">View all <ArrowUpRight size={15} /></button>
        </div>
        {props.recentExpenses.length ? (
          <ExpenseList expenses={props.recentExpenses} onDelete={props.onDeleteExpense} busyId={props.busyId} compact />
        ) : (
          <EmptyChart onAdd={props.onAddExpense} prompt="Your transactions will show up here once you add an expense." />
        )}
      </section>
    </>
  )
}

function MetricCard({ label, value, note, icon: Icon, tone, inverse = false }: { label: string; value: string; note: string; icon: LucideIcon; tone: string; inverse?: boolean }) {
  return (
    <article className="metric-card">
      <div className="metric-top"><span>{label}</span><span className={`metric-icon metric-icon-${tone}`}><Icon size={17} strokeWidth={1.8} /></span></div>
      <strong className={`metric-value${inverse ? ' metric-value-danger' : ''}`}>{value}</strong>
      <span className="metric-note">{note}</span>
    </article>
  )
}

function EmptyChart({ onAdd, prompt = 'Add your first expense to see the picture take shape.' }: { onAdd: () => void; prompt?: string }) {
  return (
    <div className="empty-chart">
      <span className="empty-chart-icon"><Coffee size={20} /></span>
      <p>{prompt}</p>
      <button className="text-button" onClick={onAdd} type="button">Add an expense <ArrowUpRight size={14} /></button>
    </div>
  )
}

function ExpenseList({ expenses, onDelete, busyId, compact = false }: { expenses: Expense[]; onDelete: (expense: Expense) => Promise<void>; busyId: string; compact?: boolean }) {
  return (
    <div className={`expense-list${compact ? ' expense-list-compact' : ''}`}>
      {expenses.map((expense) => (
        <div className="expense-row" key={expense.id}>
          <CategoryMark category={expense.category} />
          <div className="expense-main">
            <strong>{expense.merchant}</strong>
            <span>{expense.note || expense.category}</span>
          </div>
          <span className="expense-category">{expense.category}</span>
          <time className="expense-date" dateTime={expense.spent_on}>{formatDate(expense.spent_on)}</time>
          <strong className="expense-amount">−{formatCurrency(Number(expense.amount))}</strong>
          <button
            className="icon-button delete-button"
            aria-label={`Delete ${expense.merchant} expense`}
            disabled={busyId === expense.id}
            onClick={() => void onDelete(expense)}
            type="button"
          >
            {busyId === expense.id ? <span className="spinner-small" /> : <Trash2 size={15} />}
          </button>
        </div>
      ))}
    </div>
  )
}

function Transactions({ expenses, searchText, categoryFilter, onSearch, onFilter, onExport, onDelete, onAdd, busyId }: {
  expenses: Expense[]
  searchText: string
  categoryFilter: Category | 'All'
  onSearch: (value: string) => void
  onFilter: (value: Category | 'All') => void
  onExport: () => void
  onDelete: (expense: Expense) => Promise<void>
  onAdd: () => void
  busyId: string
}) {
  return (
    <section className="panel transactions-panel">
      <div className="transaction-toolbar">
        <label className="search-field">
          <Search size={17} />
          <input value={searchText} onChange={(event) => onSearch(event.target.value)} placeholder="Search merchant or note" aria-label="Search transactions" />
        </label>
        <label className="filter-field">
          <SlidersHorizontal size={16} />
          <select value={categoryFilter} onChange={(event) => onFilter(event.target.value as Category | 'All')} aria-label="Filter by category">
            <option value="All">All categories</option>
            {CATEGORIES.map((category) => <option value={category} key={category}>{category}</option>)}
          </select>
          <ChevronDown size={14} />
        </label>
        <button className="button button-secondary export-button" onClick={onExport} disabled={!expenses.length} type="button"><Download size={16} /> Export CSV</button>
      </div>
      {expenses.length ? (
        <ExpenseList expenses={expenses} onDelete={onDelete} busyId={busyId} />
      ) : (
        <div className="empty-state">
          <span className="empty-chart-icon"><CreditCard size={21} /></span>
          <h3>No matching transactions</h3>
          <p>Try another search or add an expense for this month.</p>
          <button className="button button-primary" onClick={onAdd} type="button"><Plus size={16} /> Add expense</button>
        </div>
      )}
      <div className="table-footnote">{expenses.length} transaction{expenses.length === 1 ? '' : 's'} shown <span>Amounts shown in PHP</span></div>
    </section>
  )
}

function Budgets({ month, categoryTotals, totalSpent, totalBudget, budgets, onSave, busyId }: {
  month: string
  categoryTotals: CategoryTotal[]
  totalSpent: number
  totalBudget: number
  budgets: Budget[]
  onSave: (category: Category, amount: number) => Promise<boolean>
  busyId: string
}) {
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const totalsByCategory = new Map(categoryTotals.map((item) => [item.category, item]))

  const updateDraft = (category: Category, value: string) => {
    setDrafts((current) => ({ ...current, [category]: value }))
  }

  return (
    <>
      <section className="budget-summary">
        <div className="budget-summary-copy">
          <span className="eyebrow">MONTHLY OVERVIEW</span>
          <h2>{monthLabel(month)} budget</h2>
          <p>Set a comfortable limit for each category. Your plan can change as life does.</p>
        </div>
        <div className="budget-summary-stats">
          <div><span>Total planned</span><strong>{formatCurrency(totalBudget)}</strong></div>
          <div><span>Already spent</span><strong>{formatCurrency(totalSpent)}</strong></div>
        </div>
      </section>
      <section className="budget-editor panel">
        <div className="budget-editor-heading">
          <div><p className="eyebrow">CATEGORY LIMITS</p><h2>Your monthly plan</h2></div>
          <span className="budget-hint">Set to 0 or leave blank for no limit</span>
        </div>
        <div className="budget-category-list">
          {CATEGORIES.map((category) => {
            const item = totalsByCategory.get(category)
            const savedBudget = Number(budgets.find((budget) => budget.category === category)?.limit_amount ?? 0)
            const spending = item?.spent ?? 0
            const draft = drafts[category] ?? (savedBudget ? String(savedBudget) : '')
            const percentage = savedBudget ? Math.min((spending / savedBudget) * 100, 100) : 0
            const exceeded = savedBudget > 0 && spending > savedBudget
            return (
              <form className="budget-category-row" key={category} onSubmit={(event) => {
                event.preventDefault()
                const amount = Number(draft)
                if (Number.isFinite(amount) && amount >= 0) {
                  void onSave(category, amount).then((saved) => {
                    if (!saved) return
                    setDrafts((current) => {
                      const next = { ...current }
                      delete next[category]
                      return next
                    })
                  })
                }
              }}>
                <CategoryMark category={category} small />
                <div className="budget-category-name"><strong>{category}</strong><span>{savedBudget ? `${formatCurrency(spending)} of ${formatCurrency(savedBudget)}` : spending ? `${formatCurrency(spending)} spent · no limit` : 'No activity yet'}</span></div>
                <div className="budget-progress"><span className={exceeded ? 'progress-over' : ''} style={{ width: `${percentage}%`, backgroundColor: categoryColors[category] }} /></div>
                <label className="budget-input-wrap">
                  <span className="currency-prefix">₱</span>
                  <input aria-label={`${category} monthly budget`} inputMode="decimal" min="0" step="0.01" type="number" placeholder="Set limit" value={draft} onChange={(event) => updateDraft(category, event.target.value)} />
                </label>
                <button className="button button-save" disabled={busyId === category || draft === '' || Number(draft) === savedBudget} type="submit">
                  {busyId === category ? <span className="spinner-small" /> : <><Check size={14} /> Save</>}
                </button>
              </form>
            )
          })}
        </div>
        <p className="budget-footnote"><Settings2 size={14} /> Budgets are personal guideposts, not rules. Adjust them whenever you need.</p>
      </section>
    </>
  )
}

function ExpenseModal({ onClose, onSave }: { onClose: () => void; onSave: (draft: ExpenseDraft) => Promise<void> }) {
  const [merchant, setMerchant] = useState('')
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState<Category>('Food')
  const [spentOn, setSpentOn] = useState(getTodayISO)
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const parsedAmount = Number(amount)
    if (!merchant.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError('Add a merchant and an amount greater than zero.')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      await onSave({
        merchant: merchant.trim(),
        amount: Number(parsedAmount.toFixed(2)),
        category,
        spent_on: spentOn,
        note: note.trim() || null,
      })
    } catch (saveError) {
      setFormError(saveError instanceof Error ? saveError.message : 'Could not save this expense.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <form className="expense-modal" onSubmit={(event) => void submit(event)}>
        <div className="modal-heading">
          <div><span className="eyebrow">NEW TRANSACTION</span><h2>Add an expense</h2></div>
          <button className="icon-button" aria-label="Close dialog" onClick={onClose} type="button"><X size={19} /></button>
        </div>
        <p className="modal-copy">Small details make your monthly picture more useful.</p>
        <label className="form-field">
          <span>Merchant or description</span>
          <input autoFocus maxLength={100} onChange={(event) => setMerchant(event.target.value)} placeholder="e.g. Grocery run" required value={merchant} />
        </label>
        <div className="form-row">
          <label className="form-field">
            <span>Amount</span>
            <span className="amount-input"><b>₱</b><input inputMode="decimal" min="0.01" onChange={(event) => setAmount(event.target.value)} placeholder="0.00" required step="0.01" type="number" value={amount} /></span>
          </label>
          <label className="form-field">
            <span>Date</span>
            <input onChange={(event) => setSpentOn(event.target.value)} required type="date" value={spentOn} />
          </label>
        </div>
        <label className="form-field">
          <span>Category</span>
          <select onChange={(event) => setCategory(event.target.value as Category)} value={category}>
            {CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label className="form-field">
          <span>Note <small>Optional</small></span>
          <input maxLength={200} onChange={(event) => setNote(event.target.value)} placeholder="Anything you want to remember" value={note} />
        </label>
        {formError && <p className="form-error" role="alert">{formError}</p>}
        <div className="modal-actions">
          <button className="button button-secondary" onClick={onClose} type="button">Cancel</button>
          <button className="button button-primary" disabled={saving} type="submit">{saving ? <span className="spinner-small" /> : <><Plus size={16} /> Save expense</>}</button>
        </div>
      </form>
    </div>
  )
}

function AuthScreen({ error, setError }: { error: string; setError: (value: string) => void }) {
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [googleBusy, setGoogleBusy] = useState(false)
  const [notice, setNotice] = useState('')

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!supabase) return
    setBusy(true)
    setError('')
    setNotice('')
    const result = mode === 'sign-in'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password })
    if (result.error) {
      setError(result.error.message)
    } else if (mode === 'sign-up' && !result.data.session) {
      setNotice('Check your email to confirm your account, then sign in.')
    }
    setBusy(false)
  }

  const signInWithGoogle = async () => {
    if (!supabase) return
    setGoogleBusy(true)
    setError('')
    setNotice('')
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      })
      if (oauthError) setError(oauthError.message)
    } catch (oauthError) {
      setError(oauthError instanceof Error ? oauthError.message : 'Could not start Google sign-in.')
    } finally {
      setGoogleBusy(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-story">
        <a className="brand brand-light" href="/">
          <span className="brand-mark"><Banknote size={19} /></span>
          <span className="brand-name">spend<span>wise</span></span>
        </a>
        <div className="auth-story-copy">
          <span className="eyebrow">A CLEARER WAY TO SPEND</span>
          <h1>Your money.<br /><em>Your terms.</em></h1>
          <p>Make sense of the everyday choices, plan for what matters, and feel a little more in control.</p>
          <div className="auth-story-note"><span className="secure-dot" />Your data is private to your account.</div>
        </div>
        <span className="auth-story-footer">Spendwise · Personal finance, made thoughtful.</span>
      </section>
      <section className="auth-form-side">
        <form className="auth-card" onSubmit={(event) => void submit(event)}>
          <span className="eyebrow">{mode === 'sign-in' ? 'WELCOME BACK' : 'START WITH A CLEAN SLATE'}</span>
          <h2>{mode === 'sign-in' ? 'Sign in to Spendwise' : 'Create your account'}</h2>
          <p>{mode === 'sign-in' ? 'Pick up where you left off.' : 'Your budget and expenses stay yours.'}</p>
          <button
            aria-busy={googleBusy}
            className="auth-google"
            disabled={busy || googleBusy}
            onClick={() => void signInWithGoogle()}
            type="button"
          >
            <span className="auth-google-mark" aria-hidden="true">
              <svg viewBox="0 0 48 48" width="25" height="25">
                <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.7-.4-4H24v7.6h11a9.5 9.5 0 0 1-4.1 6.2v5h6.6c3.9-3.6 6.1-8.8 6.1-14.8z" />
                <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.5H5.8v5.2A20 20 0 0 0 24 44z" />
                <path fill="#FBBC05" d="M12.6 27.7a12 12 0 0 1 0-7.5V15H5.8a20 20 0 0 0 0 18l6.8-5.3z" />
                <path fill="#EA4335" d="M24 11.7c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 5.7 29.5 4 24 4A20 20 0 0 0 5.8 15l6.8 5.2C14.2 15.3 18.7 11.7 24 11.7z" />
              </svg>
            </span>
            <span>{googleBusy ? 'Connecting to Google...' : mode === 'sign-in' ? 'Sign in with Google' : 'Sign up with Google'}</span>
          </button>
          <div className="auth-divider"><span>or use email</span></div>
          <label className="form-field"><span>Email address</span><input autoComplete="email" onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required type="email" value={email} /></label>
          <label className="form-field"><span>Password</span><input autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'} minLength={8} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" required type="password" value={password} /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          {notice && <p className="form-success" role="status">{notice}</p>}
          <button className="button button-primary auth-submit" disabled={busy || googleBusy} type="submit">{busy ? <span className="spinner-small" /> : mode === 'sign-in' ? 'Sign in' : 'Create account'}<ArrowRight size={16} /></button>
          <p className="auth-switch">
            {mode === 'sign-in' ? 'New to Spendwise?' : 'Already have an account?'}
            <button onClick={() => { setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in'); setError(''); setNotice('') }} type="button">{mode === 'sign-in' ? 'Create account' : 'Sign in'}</button>
          </p>
          <p className="auth-privacy"><Settings2 size={14} /> Your financial data is protected by account-level database policies.</p>
        </form>
      </section>
    </main>
  )
}

export default App
