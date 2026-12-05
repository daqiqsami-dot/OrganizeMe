const { useState, useEffect, useMemo, useRef } = React;
const {
  SUPPORT_TYPES,
  GROUPS,
  groupOf,
  PAYMENT_METHODS,
  FALLBACK_AFN_RATE,
  getTodayISO,
  formatCurrency,
  formatAFN,
  storage,
  fetchAfnRate,
  exportToCSV,
  parseCSV,
  Icons,
  CategoryDonutChart,
  DailyTrendBarChart,
  CurrencyConverter,
  ExpenseModal,
  QuickAddModal,
  sb,
  db,
} = window.OrganizeMe;

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function LoginScreen({ message }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error: err } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    if (err) setError('Wrong email or password.');
    setBusy(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <form
        onSubmit={submit}
        className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4"
      >
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">OrganizeMe</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Sign in to see your Afghanistan expenses.</p>
        </div>
        {message && <p className="text-sm text-slate-500 dark:text-slate-400">{message}</p>}
        <input
          type="email"
          name="email"
          autoComplete="username"
          required
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
        />
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          required
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
        />
        {error && <p className="text-sm text-rose-600">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="w-full px-3.5 py-2 rounded-lg text-sm font-semibold bg-teal-600 hover:bg-teal-700 text-white shadow-sm disabled:opacity-60"
        >
          {busy ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}

function App() {
  const now = new Date();
  const [session, setSession] = useState(undefined); // undefined = checking, null = signed out
  const [entries, setEntries] = useState([]);
  const [syncError, setSyncError] = useState('');
  const [theme, setTheme] = useState(() => storage.loadTheme());

  const [afnRate, setAfnRate] = useState(() => storage.loadRateCache()?.rate || FALLBACK_AFN_RATE);
  const [rateUpdatedAt, setRateUpdatedAt] = useState(() => storage.loadRateCache()?.fetchedAt || null);
  const [rateLive, setRateLive] = useState(() => Boolean(storage.loadRateCache()));

  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());

  // Ledger filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('All');
  const [filterRecurring, setFilterRecurring] = useState('All');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [prefill, setPrefill] = useState(null);
  const [repeatNotice, setRepeatNotice] = useState('');
  const [receiptUrls, setReceiptUrls] = useState({});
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

  // Auth session
  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setSession(data.session || null));
    const { data: sub } = sb.auth.onAuthStateChange((_event, s) => setSession(s || null));
    return () => sub.subscription.unsubscribe();
  }, []);

  const refreshEntries = async () => {
    try {
      const list = await db.list();
      setEntries(list);
      setSyncError('');
      db.receiptUrls(list.map((e) => e.receiptPath)).then(setReceiptUrls).catch(() => {});
    } catch (err) {
      setSyncError('Could not sync. Check your connection.');
    }
  };

  // Load from the cloud when signed in, and keep fresh (payments logged by Instinct show up on their own).
  useEffect(() => {
    if (!session) {
      setEntries([]);
      return undefined;
    }
    refreshEntries();
    const timer = setInterval(refreshEntries, 30000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') refreshEntries();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [session?.user?.id]);

  // Refresh the USD -> AFN rate when the cached one is older than 12 hours.
  useEffect(() => {
    const cached = storage.loadRateCache();
    const twelveHours = 12 * 60 * 60 * 1000;
    if (cached && Date.now() - cached.fetchedAt < twelveHours) return;
    let cancelled = false;
    fetchAfnRate()
      .then((info) => {
        if (cancelled) return;
        storage.saveRateCache(info);
        setAfnRate(info.rate);
        setRateUpdatedAt(info.fetchedAt);
        setRateLive(true);
      })
      .catch(() => {
        if (!cancelled) setRateLive(Boolean(cached));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const availableYears = useMemo(() => {
    const years = new Set([now.getFullYear(), now.getFullYear() - 1]);
    entries.forEach((e) => {
      const y = parseInt(e.date.slice(0, 4), 10);
      if (Number.isFinite(y)) years.add(y);
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [entries]);

  const monthPrefix = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}`;
  const monthlyEntries = useMemo(
    () => entries.filter((e) => e.date.startsWith(monthPrefix)),
    [entries, monthPrefix]
  );

  // Chart components expect a `category` field.
  const chartEntries = useMemo(
    () => monthlyEntries.map((e) => ({ ...e, category: e.type })),
    [monthlyEntries]
  );

  const stats = useMemo(() => {
    const sum = (list) => list.reduce((acc, e) => acc + e.amount, 0);
    const monthTotal = sum(monthlyEntries);
    const groupTotals = {};
    GROUPS.forEach((g) => {
      groupTotals[g] = sum(monthlyEntries.filter((e) => groupOf(e.type) === g));
    });
    return {
      monthTotal,
      groupTotals,
      monthCount: monthlyEntries.length,
      allTimeTotal: sum(entries),
      allTimeCount: entries.length,
    };
  }, [monthlyEntries, entries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries
      .filter((e) => e.date.startsWith(monthPrefix))
      .filter((e) => (filterType === 'All' ? true : filterType.startsWith('group:') ? groupOf(e.type) === filterType.slice(6) : e.type === filterType))
      .filter((e) => {
        if (filterRecurring === 'Monthly') return e.isRecurring;
        if (filterRecurring === 'One-time') return !e.isRecurring;
        return true;
      })
      .filter((e) => {
        if (!q) return true;
        return (
          e.title.toLowerCase().includes(q) ||
          (e.notes && e.notes.toLowerCase().includes(q)) ||
          e.type.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (b.date !== a.date) return b.date.localeCompare(a.date);
        return (b.createdAt || 0) - (a.createdAt || 0);
      });
  }, [entries, monthPrefix, filterType, filterRecurring, searchQuery]);

  // Handlers
  const handleSaveEntry = async (entry) => {
    try {
      await db.save(entry);
      await refreshEntries();
    } catch (err) {
      setSyncError('Could not save that payment. Try again.');
    }
  };

  const handleDeleteEntry = async (id) => {
    setEntries((prev) => prev.filter((e) => e.id !== id));
    try {
      await db.remove(id);
    } catch (err) {
      setSyncError('Could not delete that payment. Try again.');
    }
    await refreshEntries();
  };

  const openQuickLog = (p) => {
    setEditingEntry(null);
    setPrefill(p);
    setModalOpen(true);
  };

  const handleRepeatLastMonth = async () => {
    const prev = new Date(selectedYear, selectedMonth - 1, 1);
    const prevPrefix = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
    const prevRecurring = entries.filter((e) => e.date.startsWith(prevPrefix) && e.isRecurring);
    if (prevRecurring.length === 0) {
      setRepeatNotice('No monthly payments found in the previous month.');
      return;
    }
    const daysInSelected = new Date(selectedYear, selectedMonth + 1, 0).getDate();
    const existingKeys = new Set(
      entries.filter((e) => e.date.startsWith(monthPrefix)).map((e) => `${e.title}|${e.type}`)
    );
    const copies = [];
    prevRecurring.forEach((e) => {
      const key = `${e.title}|${e.type}`;
      if (existingKeys.has(key)) return;
      existingKeys.add(key);
      const day = Math.min(parseInt(e.date.slice(8, 10), 10) || 1, daysInSelected);
      copies.push({ ...e, date: `${monthPrefix}-${String(day).padStart(2, '0')}`, afnRate });
    });
    try {
      await db.insertMany(copies);
      await refreshEntries();
    } catch (err) {
      setSyncError('Could not copy last month. Try again.');
      return;
    }
    setRepeatNotice(
      copies.length > 0
        ? `Copied ${copies.length} monthly payment${copies.length === 1 ? '' : 's'} into ${MONTHS[selectedMonth]}.`
        : 'All monthly payments from last month are already here.'
    );
  };

  const handleImportCSV = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const imported = parseCSV(String(ev.target?.result || ''));
      try {
        await db.insertMany(imported);
        await refreshEntries();
      } catch (err) {
        setSyncError('Could not import that file. Try again.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const getTypeStyle = (typeName) =>
    SUPPORT_TYPES.find((t) => t.name === typeName)?.bg || 'bg-slate-200 text-slate-700';

  const entryAfn = (e) => e.amount * (e.afnRate || afnRate);

  if (session === undefined) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">Loading...</div>;
  }
  if (!session) {
    return <LoginScreen />;
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-sm">
              <Icons.Globe className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white leading-none">
                OrganizeMe
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block">
                Afghanistan Support Tracker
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

            <button
              type="button"
              onClick={() => exportToCSV(entries)}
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
              onClick={() => sb.auth.signOut()}
              title="Sign out"
              className="inline-flex items-center px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              Sign out
            </button>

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
              onClick={() => setQuickOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-teal-600 hover:bg-teal-700 text-white shadow-sm transition-colors"
            >
              <Icons.Plus className="w-4 h-4" />
              <span>Add Payment</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {syncError && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-sm px-4 py-2">
            {syncError}
          </div>
        )}

        {/* Summary Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-900 rounded-2xl p-5 shadow-sm">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Sent in {MONTHS[selectedMonth]}
            </span>
            <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {formatCurrency(stats.monthTotal)}
            </div>
            <span className="mt-1 inline-block text-xs text-teal-700 dark:text-teal-300 font-medium tabular-nums">
              ≈ {formatAFN(stats.monthTotal * afnRate)} · {stats.monthCount} payment{stats.monthCount === 1 ? '' : 's'}
            </span>
          </div>

          {GROUPS.map((g) => (
            <div key={g} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{g}</span>
              <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {formatCurrency(stats.groupTotals[g])}
              </div>
              <span className="mt-1 inline-block text-xs text-slate-400 dark:text-slate-500 tabular-nums">
                ≈ {formatAFN(stats.groupTotals[g] * afnRate)} this month
              </span>
            </div>
          ))}

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Sent all time</span>
            <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {formatCurrency(stats.allTimeTotal)}
            </div>
            <span className="mt-1 inline-block text-xs text-slate-400 dark:text-slate-500">
              {stats.allTimeCount} payment{stats.allTimeCount === 1 ? '' : 's'} recorded
            </span>
          </div>
        </section>

        {/* Converter */}
        <section className="grid grid-cols-1 gap-4">
          <CurrencyConverter rate={afnRate} rateUpdatedAt={rateUpdatedAt} rateLive={rateLive} />

        </section>

        {/* Charts */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
              Spending by category
            </h3>
            <CategoryDonutChart
              expenses={chartEntries}
              categories={SUPPORT_TYPES}
              formatCurrency={formatCurrency}
            />
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
              Daily Sending Trend
            </h3>
            <DailyTrendBarChart
              expenses={monthlyEntries}
              year={selectedYear}
              month={selectedMonth}
              formatCurrency={formatCurrency}
            />
          </div>
        </section>

        {/* Support Ledger */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Support Ledger
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Showing {filteredEntries.length} of {monthlyEntries.length} payments in {MONTHS[selectedMonth]}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="relative">
                <Icons.Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search title or notes..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <select
                aria-label="Filter by type"
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="All">All Groups</option>
                {GROUPS.map((g) => (
                  <optgroup key={g} label={g}>
                    <option value={'group:' + g}>All {g}</option>
                    {SUPPORT_TYPES.filter((t) => t.name.startsWith(g + ' - ')).map((t) => (
                      <option key={t.name} value={t.name}>
                        {t.name.slice(g.length + 3)}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>

              <select
                aria-label="Filter by frequency"
                value={filterRecurring}
                onChange={(e) => setFilterRecurring(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="All">Monthly + One-time</option>
                <option value="Monthly">Monthly Only</option>
                <option value="One-time">One-time Only</option>
              </select>
            </div>
          </div>

          {filteredEntries.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">
              No payments logged for {MONTHS[selectedMonth]} yet. Use "Add Payment" to record the money you send.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-5">Date</th>
                    <th className="py-3 px-5">Title</th>
                    <th className="py-3 px-5">Type</th>
                    <th className="py-3 px-5">Sent via</th>
                    <th className="py-3 px-5 text-right">Amount</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                  {filteredEntries.map((entry) => (
                    <tr
                      key={entry.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-5 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {entry.date}
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-2 flex-wrap">
                          {entry.receiptPath && receiptUrls[entry.receiptPath] && (
                            <a href={receiptUrls[entry.receiptPath]} target="_blank" rel="noopener noreferrer" title="Open receipt" aria-label={`Open receipt for ${entry.title}`} className="shrink-0">
                              <img src={receiptUrls[entry.receiptPath]} alt="" onError={(ev) => { ev.currentTarget.style.display = 'none'; ev.currentTarget.parentNode.insertAdjacentText('beforeend', '📎'); }} className="w-9 h-9 object-cover rounded-md border border-slate-200 dark:border-slate-700" />
                            </a>
                          )}
                          <span className="font-medium text-slate-900 dark:text-slate-100">{entry.title}</span>
                          {entry.isRecurring && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                              <Icons.Repeat className="w-2.5 h-2.5" />
                              Monthly
                            </span>
                          )}
                        </div>
                        {entry.notes && (
                          <div className="text-xs text-slate-400 dark:text-slate-500 truncate max-w-xs mt-0.5">
                            {entry.notes}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium ${getTypeStyle(entry.type)}`}>
                          {entry.type}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap text-xs text-slate-600 dark:text-slate-300">
                        {entry.paymentMethod}
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap text-right">
                        <div className="font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                          {formatCurrency(entry.amount)}
                        </div>
                        <div className="text-[11px] text-teal-700 dark:text-teal-300 tabular-nums">
                          ≈ {formatAFN(entryAfn(entry))}
                        </div>
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Edit ${entry.title}`}
                            onClick={() => {
                              setEditingEntry(entry);
                              setModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            <Icons.Edit className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${entry.title}`}
                            onClick={() => handleDeleteEntry(entry.id)}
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

      <QuickAddModal
        isOpen={quickOpen}
        onClose={() => setQuickOpen(false)}
        onSave={handleSaveEntry}
        afnRate={afnRate}
      />
      <ExpenseModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingEntry(null);
          setPrefill(null);
        }}
        onSave={handleSaveEntry}
        editingExpense={editingEntry}
        prefill={prefill}
        afnRate={afnRate}
      />
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);


