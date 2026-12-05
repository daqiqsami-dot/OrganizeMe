const { useState, useEffect, useMemo, useRef } = React;
const {
  CATEGORIES,
  PAYMENT_METHODS,
  getTodayISO,
  formatCurrency,
  storage,
  exportToCSV,
  parseCSV,
  Icons,
  CategoryDonutChart,
  DailyTrendBarChart,
  ExpenseModal,
} = window.OrganizeMe;

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function App() {
  const now = new Date();
  const [expenses, setExpenses] = useState(() => storage.loadExpenses());
  const [sampleActive, setSampleActive] = useState(() => storage.isSampleActive());
  const [budgetLimit, setBudgetLimit] = useState(() => storage.loadBudget());
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');
  const [theme, setTheme] = useState(() => storage.loadTheme());

  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());

  // Ledger filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('All');
  const [filterMethod, setFilterMethod] = useState('All');
  const [filterRecurring, setFilterRecurring] = useState('All');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    storage.saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    storage.saveExpenses(expenses);
  }, [expenses]);

  const availableYears = useMemo(() => {
    const years = new Set([now.getFullYear(), now.getFullYear() - 1]);
    expenses.forEach((e) => {
      const y = parseInt(e.date.slice(0, 4), 10);
      if (Number.isFinite(y)) years.add(y);
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [expenses]);

  // Expenses for selected month/year
  const monthPrefix = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}`;
  const monthlyExpenses = useMemo(
    () => expenses.filter((e) => e.date.startsWith(monthPrefix)),
    [expenses, monthPrefix]
  );

  // Summary metrics
  const totalMonth = useMemo(
    () => monthlyExpenses.reduce((acc, e) => acc + e.amount, 0),
    [monthlyExpenses]
  );

  const todayISO = getTodayISO();
  const totalToday = useMemo(
    () => expenses.filter((e) => e.date === todayISO).reduce((acc, e) => acc + e.amount, 0),
    [expenses, todayISO]
  );

  const largestCategory = useMemo(() => {
    if (monthlyExpenses.length === 0) return null;
    const map = {};
    monthlyExpenses.forEach((e) => {
      map[e.category] = (map[e.category] || 0) + e.amount;
    });
    let topName = null;
    let topVal = 0;
    Object.entries(map).forEach(([cat, val]) => {
      if (val > topVal) {
        topName = cat;
        topVal = val;
      }
    });
    return topName ? { name: topName, amount: topVal, pct: totalMonth > 0 ? (topVal / totalMonth) * 100 : 0 } : null;
  }, [monthlyExpenses, totalMonth]);

  const recurringSummary = useMemo(() => {
    const items = monthlyExpenses.filter((e) => e.isRecurring);
    return {
      count: items.length,
      total: items.reduce((acc, e) => acc + e.amount, 0),
    };
  }, [monthlyExpenses]);

  // Filtered & sorted ledger
  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return expenses
      .filter((e) => e.date.startsWith(monthPrefix))
      .filter((e) => (filterCategory === 'All' ? true : e.category === filterCategory))
      .filter((e) => (filterMethod === 'All' ? true : e.paymentMethod === filterMethod))
      .filter((e) => {
        if (filterRecurring === 'Recurring') return e.isRecurring;
        if (filterRecurring === 'One-time') return !e.isRecurring;
        return true;
      })
      .filter((e) => {
        if (!q) return true;
        return (
          e.title.toLowerCase().includes(q) ||
          (e.notes && e.notes.toLowerCase().includes(q)) ||
          e.category.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (b.date !== a.date) return b.date.localeCompare(a.date);
        return (b.createdAt || 0) - (a.createdAt || 0);
      });
  }, [expenses, monthPrefix, filterCategory, filterMethod, filterRecurring, searchQuery]);

  // Handlers
  const handleSaveExpense = (exp) => {
    setExpenses((prev) => {
      const exists = prev.some((item) => item.id === exp.id);
      if (exists) {
        return prev.map((item) => (item.id === exp.id ? exp : item));
      }
      return [exp, ...prev];
    });
  };

  const handleDeleteExpense = (id) => {
    setExpenses((prev) => prev.filter((e) => e.id !== id));
  };

  const handleClearSampleData = () => {
    setExpenses((prev) => prev.filter((e) => !e.id.startsWith('sample-')));
    setSampleActive(false);
    storage.setSampleActive(false);
  };

  const handleSaveBudget = (e) => {
    e.preventDefault();
    const val = parseFloat(budgetInput);
    if (budgetInput.trim() === '' || !Number.isFinite(val) || val <= 0) {
      setBudgetLimit(null);
      storage.saveBudget(null);
    } else {
      setBudgetLimit(val);
      storage.saveBudget(val);
    }
    setEditingBudget(false);
  };

  const handleImportCSV = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const imported = parseCSV(String(ev.target?.result || ''));
      if (imported.length > 0) {
        setExpenses((prev) => [...imported, ...prev]);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const budgetPct = budgetLimit ? Math.min((totalMonth / budgetLimit) * 100, 100) : 0;
  const rawBudgetPct = budgetLimit ? (totalMonth / budgetLimit) * 100 : 0;
  const budgetBarColor =
    rawBudgetPct > 95
      ? 'bg-rose-500'
      : rawBudgetPct >= 70
      ? 'bg-amber-500'
      : 'bg-emerald-500';

  const getCategoryStyle = (catName) =>
    CATEGORIES.find((c) => c.name === catName)?.bg || 'bg-slate-200 text-slate-700';

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
              <Icons.Wallet className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white leading-none">
                OrganizeMe
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block">
                Personal Expense Tracker
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-end">
            {/* Month / Year Selector */}
            <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
              <select
                aria-label="Select month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="bg-transparent text-xs font-medium text-slate-700 dark:text-slate-200 px-2 py-1 focus:outline-none cursor-pointer"
              >
                {MONTHS.map((m, idx) => (
                  <option key={m} value={idx} className="dark:bg-slate-900">
                    {m}
                  </option>
                ))}
              </select>
              <select
                aria-label="Select year"
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="bg-transparent text-xs font-medium text-slate-700 dark:text-slate-200 px-2 py-1 focus:outline-none cursor-pointer"
              >
                {availableYears.map((y) => (
                  <option key={y} value={y} className="dark:bg-slate-900">
                    {y}
                  </option>
                ))}
              </select>
            </div>

            {sampleActive && (
              <button
                type="button"
                onClick={handleClearSampleData}
                className="hidden md:inline-flex items-center px-2.5 py-1.5 rounded-lg text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/60 transition-colors"
              >
                Clear Sample Data
              </button>
            )}

            <button
              type="button"
              onClick={() => exportToCSV(expenses)}
              title="Export to CSV"
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              <Icons.Download className="w-3.5 h-3.5" />
              Export CSV
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Import CSV"
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              <Icons.Upload className="w-3.5 h-3.5" />
              Import CSV
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              onChange={handleImportCSV}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label="Toggle dark mode"
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              {theme === 'dark' ? <Icons.Sun className="w-4 h-4" /> : <Icons.Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingExpense(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition-colors"
            >
              <Icons.Plus className="w-4 h-4" />
              <span>Add Expense</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Budget Guardrail */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Monthly Budget Guardrail ({MONTHS[selectedMonth]} {selectedYear})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {budgetLimit
                  ? rawBudgetPct > 100
                    ? `Over budget by ${formatCurrency(totalMonth - budgetLimit)}`
                    : `${formatCurrency(budgetLimit - totalMonth)} remaining of ${formatCurrency(budgetLimit)} limit`
                  : 'No monthly spending limit set'}
              </p>
            </div>

            {editingBudget ? (
              <form onSubmit={handleSaveBudget} className="flex items-center gap-2">
                <input
                  type="number"
                  step="1"
                  min="0"
                  placeholder="e.g. 2500"
                  value={budgetInput}
                  onChange={(e) => setBudgetInput(e.target.value)}
                  className="w-28 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditingBudget(false)}
                  className="px-2 py-1 rounded-lg text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setBudgetInput(budgetLimit ? String(budgetLimit) : '');
                  setEditingBudget(true);
                }}
                className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline self-start sm:self-auto"
              >
                {budgetLimit ? 'Edit Limit' : 'Set Monthly Limit'}
              </button>
            )}
          </div>

          {budgetLimit && (
            <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                style={{ width: `${budgetPct}%` }}
                className={`h-full ${budgetBarColor} transition-all duration-300 rounded-full`}
              />
            </div>
          )}
        </section>

        {/* Summary Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Spent This Month</span>
            <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {formatCurrency(totalMonth)}
            </div>
            <span className="mt-1 inline-block text-xs text-slate-400 dark:text-slate-500">
              {monthlyExpenses.length} transaction{monthlyExpenses.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Spent Today</span>
            <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {formatCurrency(totalToday)}
            </div>
            <span className="mt-1 inline-block text-xs text-slate-400 dark:text-slate-500">{todayISO}</span>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Largest Expense Category</span>
            <div className="mt-2 text-xl font-bold text-slate-900 dark:text-white truncate">
              {largestCategory ? largestCategory.name : '—'}
            </div>
            <span className="mt-1 inline-block text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {largestCategory
                ? `${formatCurrency(largestCategory.amount)} (${largestCategory.pct.toFixed(0)}%)`
                : 'No expenses yet'}
            </span>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Recurring Expenses</span>
            <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {formatCurrency(recurringSummary.total)}
            </div>
            <span className="mt-1 inline-block text-xs text-slate-400 dark:text-slate-500">
              {recurringSummary.count} recurring item{recurringSummary.count === 1 ? '' : 's'}
            </span>
          </div>
        </section>

        {/* Charts */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
              Spending by Category
            </h3>
            <CategoryDonutChart
              expenses={monthlyExpenses}
              categories={CATEGORIES}
              formatCurrency={formatCurrency}
            />
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
              Daily Spending Trend
            </h3>
            <DailyTrendBarChart
              expenses={monthlyExpenses}
              year={selectedYear}
              month={selectedMonth}
              formatCurrency={formatCurrency}
            />
          </div>
        </section>

        {/* Expense Ledger */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Expense Ledger
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Showing {filteredExpenses.length} of {monthlyExpenses.length} expenses in {MONTHS[selectedMonth]}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="relative">
                <Icons.Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search merchant or notes..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <select
                aria-label="Filter by category"
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="All">All Categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by payment method"
                value={filterMethod}
                onChange={(e) => setFilterMethod(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="All">All Payment Methods</option>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by recurring status"
                value={filterRecurring}
                onChange={(e) => setFilterRecurring(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="All">All Frequencies</option>
                <option value="Recurring">Recurring Only</option>
                <option value="One-time">One-time Only</option>
              </select>
            </div>
          </div>

          {filteredExpenses.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">
              No matching expenses found. Try adjusting your filters or add a new expense.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-5">Date</th>
                    <th className="py-3 px-5">Merchant / Title</th>
                    <th className="py-3 px-5">Category</th>
                    <th className="py-3 px-5">Method</th>
                    <th className="py-3 px-5 text-right">Amount</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                  {filteredExpenses.map((exp) => (
                    <tr
                      key={exp.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-5 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {exp.date}
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-slate-900 dark:text-slate-100">{exp.title}</span>
                          {exp.isRecurring && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                              <Icons.Repeat className="w-2.5 h-2.5" />
                              Recurring
                            </span>
                          )}
                        </div>
                        {exp.notes && (
                          <div className="text-xs text-slate-400 dark:text-slate-500 truncate max-w-xs mt-0.5">
                            {exp.notes}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium ${getCategoryStyle(exp.category)}`}>
                          {exp.category}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap text-xs text-slate-600 dark:text-slate-300">
                        {exp.paymentMethod}
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap text-right font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                        {formatCurrency(exp.amount)}
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Edit ${exp.title}`}
                            onClick={() => {
                              setEditingExpense(exp);
                              setModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            <Icons.Edit className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${exp.title}`}
                            onClick={() => handleDeleteExpense(exp.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            <Icons.Trash className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      <ExpenseModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingExpense(null);
        }}
        onSave={handleSaveExpense}
        editingExpense={editingExpense}
      />
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);
