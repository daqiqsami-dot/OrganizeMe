const { useState, useEffect, useMemo, useRef } = React;
const {
  SUPPORT_TYPES,
  GROUPS,
  groupOf,
  GROUP_COLORS,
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
  t,
  tv,
  monthName,
} = window.OrganizeMe;

// Keeps dollar and AFN figures reading left to right inside Dari text.
const money = (v) => <bdi dir="ltr">{formatCurrency(v)}</bdi>;
const afs = (v) => <bdi dir="ltr">{formatAFN(v)}</bdi>;

function LangSwitch({ lang, onChange }) {
  return (
    <div dir="ltr" role="group" aria-label="Language" className="inline-flex shrink-0 rounded-md border border-light-primary dark:border-dark-primary overflow-hidden">
      {[['en', 'English'], ['fa', 'دری']].map(([code, label]) => (
        <button key={code} type="button" lang={code} aria-pressed={lang === code} onClick={() => onChange(code)}
          className={`min-h-10 px-gutter-md font-label text-label-lg ${lang === code ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary' : 'text-light-primary dark:text-dark-primary'}`}>
          {label}
        </button>
      ))}
    </div>
  );
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function LoginScreen({ message, lang, onLang }) {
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
        className="w-full max-w-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant rounded-lg p-6 shadow-sm space-y-4"
      >
        <LangSwitch lang={lang} onChange={onLang} />
        <div>
          <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">OrganizeMe</h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{t('Sign in to see your Afghanistan expenses.')}</p>
        </div>
        {message && <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{message}</p>}
        <input
          type="email"
          name="email"
          autoComplete="username"
          required
          placeholder={t('Email')}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full px-gutter-md py-gutter-sm rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/50 dark:bg-dark-surface-container-high font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary"
        />
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          required
          placeholder={t('Password')}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full px-gutter-md py-gutter-sm rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/50 dark:bg-dark-surface-container-high font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary"
        />
        {error && <p className="font-body text-body-md text-light-error dark:text-dark-error">{t(error)}</p>}
        <button
          type="submit"
          disabled={busy}
          className="w-full inline-flex items-center justify-center px-gutter-lg py-gutter-sm min-h-12 rounded-md font-label text-label-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-sm hover:opacity-90 transition-opacity disabled:opacity-60"
        >
          {t(busy ? 'Signing in...' : 'Sign in')}
        </button>
      </form>
    </div>
  );
}

function App() {
  const now = new Date();
  const [lang, setLang] = useState(window.OrganizeMe.lang);
  window.OrganizeMe.lang = lang;
  const fa = lang === 'fa';
  useEffect(() => {
    document.documentElement.lang = fa ? 'fa-AF' : 'en';
    document.documentElement.dir = fa ? 'rtl' : 'ltr';
    try { localStorage.setItem('organizeMe_lang', lang); } catch (e) {}
  }, [lang]);
  const changeLang = (code) => { window.OrganizeMe.lang = code; setLang(code); };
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

  // Apartment contract details live in the private account, not in this public code.
  const [properties, setProperties] = useState({});
  const [propertyUrls, setPropertyUrls] = useState({});
  useEffect(() => {
    if (!session?.user?.id) { setProperties({}); return; }
    const load = () => sb.auth.getUser().then(({ data }) => {
      const meta = data?.user?.user_metadata || {};
      const next = { Condo: meta.condo || null, 'Refah Twin Tower': meta.refah || null };
      setProperties(next);
      const paths = Object.values(next).flatMap((p) => (p?.docs || []).map((d) => d.path));
      if (paths.length) db.receiptUrls(paths).then(setPropertyUrls).catch(() => {});
    });
    load();
    // Document links expire after an hour, so renew them while the app stays open.
    const t = setInterval(load, 30 * 60 * 1000);
    return () => clearInterval(t);
  }, [session?.user?.id]);
  const paidFor = (type) => entries.filter((e) => e.type === type).reduce((acc, e) => acc + e.amount, 0);
  const APARTMENTS = [
    { group: 'Condo', name: 'Al Sheikh Tower', sub: 'Condo', fa: 'الشیخ تاور', type: 'Condo - Mortgage' },
    { group: 'Refah Twin Tower', name: 'Refah Twin Tower', sub: '', fa: 'برج رفاه', type: 'Refah Twin Tower - Payment', monthlyNote: 'until handover' },
  ];

  // Load from the cloud when signed in, and keep fresh (payments logged by Instinct show up on their own).
  useEffect(() => {
    refreshEntries();
    const t = setInterval(refreshEntries, 30000);
    return () => clearInterval(t);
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

  const isAllMonths = selectedMonth === -1; // "All months" shows the whole selected year
  const monthPrefix = isAllMonths ? `${selectedYear}-` : `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}`;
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

  const entryAfn = (e) => e.amount * (e.afnRate || afnRate);

  const getTypeStyle = (typeName) =>
    SUPPORT_TYPES.find((t) => t.name === typeName)?.bg || 'bg-light-surface-container-high text-light-on-surface-variant dark:bg-dark-surface-container-high dark:text-dark-on-surface-variant';

  const monthYearSelects = (idSuffix) => (
    <div className="flex items-center gap-gutter-xs bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/70 dark:border-dark-outline-variant rounded-md px-gutter-sm py-gutter-xs">
      <select
        aria-label="Select month"
        id={'month-select-' + idSuffix}
        value={selectedMonth}
        onChange={(e) => setSelectedMonth(Number(e.target.value))}
        className="border-0 bg-transparent py-0 font-label text-label-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-0 cursor-pointer"
      >
        <option value={-1} className="dark:bg-dark-surface-container-high">
          {t('All months')}
        </option>
        {MONTHS.map((m, idx) => (
          <option key={m} value={idx} className="dark:bg-dark-surface-container-high">
            {monthName(idx)}
          </option>
        ))}
      </select>
      <span className="text-light-outline-variant dark:text-dark-outline-variant">|</span>
      <select
        aria-label="Select year"
        id={'year-select-' + idSuffix}
        value={selectedYear}
        onChange={(e) => setSelectedYear(Number(e.target.value))}
        className="border-0 bg-transparent py-0 font-label text-label-md text-light-on-surface dark:text-dark-on-surface tabular-nums focus:outline-none focus:ring-0 cursor-pointer"
      >
        {availableYears.map((y) => (
          <option key={y} value={y} className="dark:bg-dark-surface-container-high">
            {y}
          </option>
        ))}
      </select>
    </div>
  );

  if (session === undefined) {
    return <div className="min-h-screen flex items-center justify-center font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{t('Loading...')}</div>;
  }
  if (!session) {
    return <LoginScreen lang={lang} onLang={changeLang} />;
  }

  const groupChip = (g) => {
    const active = filterType === 'group:' + g;
    return (
      <button
        key={g}
        type="button"
        aria-pressed={active}
        onClick={() => setFilterType(active ? 'All' : 'group:' + g)}
        className={`inline-flex items-center px-gutter-md py-gutter-xs rounded-full font-label text-label-md transition-colors ${
          active
            ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
            : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant/70 dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low'
        }`}
      >
        {t(g)}
      </button>
    );
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-md border-b border-light-outline-variant/50 dark:border-dark-outline-variant">
        <div className="max-w-[1200px] mx-auto px-page-margin lg:px-gutter-lg py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <div className="w-10 h-10 rounded-md bg-brand-teal text-light-on-primary flex items-center justify-center shadow-sm shrink-0">
              <Icons.Globe className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface leading-tight">
                OrganizeMe
              </h1>
              <p className="hidden sm:block font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t('Afghanistan Support Tracker')}
              </p>
            </div>
          </div>

          <LangSwitch lang={lang} onChange={changeLang} />

          <div className="flex items-center gap-gutter-sm flex-wrap justify-end">
            {/* Month / Year Selector (desktop inline) */}
            <div className="hidden md:block">{monthYearSelects('desktop')}</div>

            <button
              type="button"
              onClick={() => exportToCSV(entries)}
              title="Export to CSV"
              className="hidden md:inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant/70 dark:border-dark-outline-variant font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low transition-colors"
            >
              <Icons.Download className="w-4 h-4" />
              {t('Export CSV')}
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Import CSV"
              className="hidden md:inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant/70 dark:border-dark-outline-variant font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low transition-colors"
            >
              <Icons.Upload className="w-4 h-4" />
              {t('Import CSV')}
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
              className="inline-flex items-center px-gutter-sm py-gutter-xs rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant/70 dark:border-dark-outline-variant font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low transition-colors"
            >
              {t('Sign out')}
            </button>

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label="Toggle dark mode"
              className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant/70 dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low transition-colors"
            >
              {theme === 'dark' ? <Icons.Sun className="w-5 h-5" /> : <Icons.Moon className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={() => setQuickOpen(true)}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm min-h-10 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg shadow-sm hover:opacity-90 transition-opacity"
            >
              <Icons.Plus className="w-4 h-4" />
              <span>{t('Add Payment')}</span>
            </button>
          </div>
        </div>

        {/* Month / Year Selector (mobile strip) */}
        <div className="md:hidden border-t border-light-outline-variant/40 dark:border-dark-outline-variant">
          <div className="max-w-[1200px] mx-auto px-page-margin py-gutter-sm flex items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{t('Showing period')}</span>
            {monthYearSelects('mobile')}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1200px] mx-auto px-page-margin lg:px-gutter-lg py-gutter-md lg:py-gutter-lg flex flex-col gap-section">
        {syncError && (
          <div className="rounded-lg border border-light-error-container dark:border-dark-error-container bg-light-error-container/60 dark:bg-dark-error-container/40 text-light-on-error-container dark:text-dark-on-error-container font-body text-body-md px-gutter-md py-gutter-sm">
            {t(syncError)}
          </div>
        )}

        {/* Summary Cards */}
        <section aria-label="Monthly and all-time totals" className="grid grid-cols-2 lg:grid-cols-3 gap-gutter-sm lg:gap-gutter-md items-stretch">
          <article className="col-span-2 lg:col-span-3 h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low rounded-lg border-2 border-light-primary dark:border-dark-primary p-gutter-md shadow-sm flex flex-col justify-between">
            <header className="flex items-center justify-between gap-gutter-xs mb-gutter-xs">
              <h2 className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{isAllMonths ? (fa ? `ارسال‌شده در ${selectedYear}، همه ماه‌ها` : `Sent in ${selectedYear}, all months`) : (fa ? `ارسال‌شده در ${monthName(selectedMonth)}` : `Sent in ${MONTHS[selectedMonth].slice(0, 3)}`)}</h2>
              <span className="font-label text-label-sm text-light-primary dark:text-dark-primary bg-light-secondary-container dark:bg-dark-secondary-container px-gutter-sm py-0 rounded-full">
                {fa ? `${stats.monthCount} پرداخت` : `${stats.monthCount} sent`}
              </span>
            </header>
            <div>
              <p className="font-display text-display-lg-mobile text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {money(stats.monthTotal)}
              </p>
              <p className="font-body text-label-md text-light-primary dark:text-dark-primary tabular-nums mt-gutter-xs">
                ≈ {afs(stats.monthTotal * afnRate)}
              </p>
            </div>
          </article>

          {APARTMENTS.map(({ group, name, fa: faName }) => {
            const p = properties[group];
            return (
              <button key={group} type="button" data-left={group}
                onClick={() => document.querySelector(`[data-apartment="${group}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                className="h-full text-start bg-light-surface-container-lowest dark:bg-dark-surface-container-low rounded-lg border-2 p-gutter-md shadow-sm flex flex-col justify-between"
                style={{ borderColor: GROUP_COLORS[group] }}>
                <span className="font-label text-label-lg">{fa ? faName : name}</span>
                <span className="block mt-gutter-xs">
                  <span className="block font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{t('Left to pay')}</span>
                  <span className="block font-headline text-headline-md tabular-nums">{p ? money(p.total - paidFor(APARTMENTS.find((a) => a.group === group).type)) : '...'}</span>
                </span>
              </button>
            );
          })}

          {GROUPS.filter((g) => !APARTMENTS.some((a) => a.group === g)).map((g) => (
            <article key={g} className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant p-gutter-md shadow-sm flex flex-col justify-between">
              <header className="flex items-center justify-between gap-gutter-xs mb-gutter-xs">
                <h2 className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{t(g)}</h2>
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: GROUP_COLORS[g] }} aria-hidden="true"></span>
              </header>
              <div>
                <p className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {money(stats.groupTotals[g])}
                </p>
                <p className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums mt-gutter-xs">
                  ≈ {afs(stats.groupTotals[g] * afnRate)} {isAllMonths ? (fa ? 'همه ماه‌ها' : 'all months') : (fa ? 'این ماه' : 'this month')}
                </p>
              </div>
            </article>
          ))}

          <article className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant p-gutter-md shadow-sm flex flex-col justify-between">
            <header className="flex items-center justify-between gap-gutter-xs mb-gutter-xs">
              <h2 className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{t('Sent all time')}</h2>
              <Icons.Repeat className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant" />
            </header>
            <div>
              <p className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {money(stats.allTimeTotal)}
              </p>
              <p className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums mt-gutter-xs">
                {fa ? `${stats.allTimeCount} پرداخت ثبت شده` : `${stats.allTimeCount} payment${stats.allTimeCount === 1 ? '' : 's'} recorded`}
              </p>
            </div>
          </article>
        </section>

        {/* Apartments */}
        <section aria-label={t('My apartments')} className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md items-start">
          {APARTMENTS.map(({ group, name, sub, fa: faName, type, monthlyNote }) => {
            const p = properties[group];
            const paid = paidFor(type);
            const percent = p ? Math.min(100, Math.round((paid / p.total) * 100)) : 0;
            const muted = 'text-light-on-surface-variant dark:text-dark-on-surface-variant';
            const line = 'border-light-outline-variant/60 dark:border-dark-outline-variant';
            const rows = p ? [
              ['Monthly payment', <span>{money(p.monthly)}{monthlyNote ? ` ${t(monthlyNote)}` : ''}</span>],
              ['Apartment', tv(p.unit)],
              ['Size', tv(p.size)],
              ['Contract date', tv(p.contract_date)],
            ].filter((r) => r[1]) : [];
            return (
              <article key={group} data-apartment={group} className={`bg-light-surface-container-lowest dark:bg-dark-surface-container-low rounded-lg border ${line} shadow-sm overflow-hidden`}>
                <div className="h-1.5" style={{ backgroundColor: GROUP_COLORS[group] }} aria-hidden="true"></div>
                <div className="p-gutter-md lg:p-gutter-lg">
                  <header className="flex items-start justify-between gap-gutter-sm">
                    <div>
                      <h2 className="font-headline text-headline-md">{fa ? faName : name}</h2>
                      {sub && <p className={`font-body text-body-md ${muted}`}>{t(sub)}</p>}
                    </div>
                    <span className={`font-body text-body-lg ${muted}`} dir="auto">{fa ? name : faName}</span>
                  </header>
                  {p && (
                    <>
                      <p className={`font-label text-label-lg ${muted} mt-gutter-md`}>{t('Left to pay')}</p>
                      <p className="font-display text-display-lg tabular-nums">{money(p.total - paid)}</p>
                      <div className="h-3 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-highest mt-gutter-sm overflow-hidden" role="img" aria-label={fa ? `${percent}٪ پرداخت شده` : `${percent}% paid`}>
                        <div className="h-full rounded-full" style={{ width: `${percent}%`, backgroundColor: GROUP_COLORS[group] }}></div>
                      </div>
                      <p className={`font-body text-body-md ${muted} mt-gutter-xs`}>{fa ? `${percent}٪ پرداخت شده` : `${percent}% paid`}</p>
                      <dl className="grid grid-cols-2 gap-gutter-sm mt-gutter-md tabular-nums">
                        {[['Total price', p.total], ['Paid so far', paid]].map(([label, value]) => (
                          <div key={label} className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-sm">
                            <dt className={`font-label text-label-lg ${muted}`}>{t(label)}</dt>
                            <dd className="font-headline text-headline-md">{money(value)}</dd>
                          </div>
                        ))}
                      </dl>
                    </>
                  )}
                  <dl className="mt-gutter-md font-body text-body-lg tabular-nums">
                    {rows.map(([label, value]) => (
                      <div key={label} className={`flex justify-between gap-gutter-md py-gutter-sm border-t ${line}`}>
                        <dt className={`shrink-0 ${muted}`}>{t(label)}</dt>
                        <dd className="text-end font-semibold">{value}</dd>
                      </div>
                    ))}
                    <div className={`flex justify-between gap-gutter-md py-gutter-sm border-t ${line}`}>
                      <dt className={muted}>{isAllMonths ? (fa ? `ارسال‌شده در ${selectedYear}` : `Sent in ${selectedYear}`) : (fa ? `ارسال‌شده در ${monthName(selectedMonth)}` : `Sent in ${MONTHS[selectedMonth].slice(0, 3)}`)}</dt>
                      <dd className="text-end font-semibold">{money(stats.groupTotals[group])}<span className={`block font-normal text-body-md ${muted}`}>≈ {afs(stats.groupTotals[group] * afnRate)}</span></dd>
                    </div>
                  </dl>
                  {p && (p.docs || []).length > 0 && (
                    <div className="flex flex-col gap-gutter-sm mt-gutter-sm">
                      {p.docs.map((d) => propertyUrls[d.path] && (
                        <a key={d.path} className={`flex items-center justify-between min-h-12 px-gutter-md rounded-md border ${line} font-label text-title-md text-light-primary dark:text-dark-primary`} href={propertyUrls[d.path]} target="_blank" rel="noopener noreferrer">
                          <span>{tv(d.label)}</span><span aria-hidden="true">{fa ? '‹' : '›'}</span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </section>

        {/* Converter */}
        <section className="grid grid-cols-1 gap-gutter-md">
          <CurrencyConverter rate={afnRate} rateUpdatedAt={rateUpdatedAt} rateLive={rateLive} />
        </section>

        {/* Charts */}
        <section aria-label="Spending analytics" className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md items-stretch">
          <article className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant p-gutter-md lg:p-gutter-lg shadow-sm">
            <header className="flex items-center justify-between mb-gutter-md">
              <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">{t('Spending by category')}</h2>
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{isAllMonths ? `${t('All months')} ${selectedYear}` : `${monthName(selectedMonth)} ${selectedYear}`}</span>
            </header>
            <CategoryDonutChart
              expenses={chartEntries}
              categories={SUPPORT_TYPES}
              formatCurrency={formatCurrency}
            />
          </article>

          <article className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant p-gutter-md lg:p-gutter-lg shadow-sm">
            <header className="flex items-center justify-between mb-gutter-md">
              <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">{t(isAllMonths ? 'Monthly Sending Trend' : 'Daily Sending Trend')}</h2>
            </header>
            <DailyTrendBarChart
              expenses={monthlyEntries}
              year={selectedYear}
              month={selectedMonth}
              formatCurrency={formatCurrency}
            />
          </article>
        </section>

        {/* Support Ledger */}
        <section aria-label={t('Support Ledger')} className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant shadow-sm overflow-hidden">
          <div className="p-gutter-md lg:p-gutter-lg border-b border-light-outline-variant/40 dark:border-dark-outline-variant space-y-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div>
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">{t('Support Ledger')}</h2>
                <p className="font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {fa ? `نمایش ${filteredEntries.length} از ${monthlyEntries.length} پرداخت در ${isAllMonths ? selectedYear : monthName(selectedMonth)}` : `Showing ${filteredEntries.length} of ${monthlyEntries.length} payments ${isAllMonths ? `across all of ${selectedYear}` : `in ${MONTHS[selectedMonth]}`}`}
                </p>
              </div>
            </div>

            {/* Group filter chips */}
            <div className="flex flex-wrap items-center gap-gutter-xs" role="group" aria-label="Filter payments by group">
              <button
                type="button"
                aria-pressed={filterType === 'All'}
                onClick={() => setFilterType('All')}
                className={`inline-flex items-center px-gutter-md py-gutter-xs rounded-full font-label text-label-md transition-colors ${
                  filterType === 'All'
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant/70 dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low'
                }`}
              >
                {t('All')}
              </button>
              {GROUPS.map(groupChip)}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
              <div className="relative">
                <Icons.Search className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant absolute start-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder={t('Search title or notes...')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full ps-9 pe-3 py-gutter-sm rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/50 dark:bg-dark-surface-container-high font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary"
                />
              </div>

              <select
                aria-label="Filter by type"
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="px-3 py-gutter-sm rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/50 dark:bg-dark-surface-container-high font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary"
              >
                <option value="All">{t('All Types')}</option>
                {GROUPS.map((g) => (
                  <optgroup key={g} label={t(g)}>
                    <option value={'group:' + g}>{fa ? `همه ${t(g)}` : `All ${g}`}</option>
                    {SUPPORT_TYPES.filter((t) => t.name.startsWith(g + ' - ')).map((t) => (
                      <option key={t.name} value={t.name}>
                        {window.OrganizeMe.t(t.name).split(' - ').slice(1).join(' - ')}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>

              <select
                aria-label="Filter by frequency"
                value={filterRecurring}
                onChange={(e) => setFilterRecurring(e.target.value)}
                className="px-3 py-gutter-sm rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/50 dark:bg-dark-surface-container-high font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary"
              >
                <option value="All">{t('Monthly + One-time')}</option>
                <option value="Monthly">{t('Monthly Only')}</option>
                <option value="One-time">{t('One-time Only')}</option>
              </select>
            </div>
          </div>

          {filteredEntries.length === 0 ? (
            <div className="p-12 text-center font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {fa ? `هنوز پرداختی برای ${isAllMonths ? selectedYear : monthName(selectedMonth)} ثبت نشده است. برای ثبت، «ثبت پرداخت» را بزنید.` : `${isAllMonths ? `No payments logged for ${selectedYear} yet.` : `No payments logged for ${MONTHS[selectedMonth]} yet.`} Use "Add Payment" to record the money you send.`}
            </div>
          ) : (
            <>
              {/* Mobile ledger cards */}
              <div className="lg:hidden flex flex-col gap-gutter-sm p-gutter-md">
                {filteredEntries.map((entry) => (
                  <article key={entry.id} className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant p-gutter-md shadow-sm">
                    <div className="flex items-start gap-gutter-sm mb-gutter-sm">
                      {entry.receiptPath && receiptUrls[entry.receiptPath] && (
                        <a href={receiptUrls[entry.receiptPath]} target="_blank" rel="noopener noreferrer" title={t('Open receipt')} aria-label={`Open receipt for ${entry.title}`} className="shrink-0">
                          <img src={receiptUrls[entry.receiptPath]} alt="" onError={(ev) => { ev.currentTarget.style.display = 'none'; ev.currentTarget.parentNode.insertAdjacentText('beforeend', '📎'); }} className="w-12 h-12 object-cover rounded border border-light-outline-variant/40" />
                        </a>
                      )}
                      <div className="flex-1 min-w-0">
                        <h3 dir="auto" className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface truncate">{entry.title}</h3>
                        <p className="font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          <bdi dir="ltr">{entry.date}</bdi> · {t(entry.paymentMethod)}
                          {entry.isRecurring && ` · ${t('Monthly')}`}
                        </p>
                        {entry.notes && (
                          <p dir="auto" className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate mt-0.5">{entry.notes}</p>
                        )}
                      </div>
                      <div className="text-end shrink-0">
                        <p className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">{money(entry.amount)}</p>
                        <p className="font-body text-label-sm text-light-primary dark:text-dark-primary tabular-nums">≈ {afs(entryAfn(entry))}</p>
                      </div>
                    </div>
                    <footer className="flex items-center justify-between pt-gutter-sm border-t border-light-outline-variant/40 dark:border-dark-outline-variant">
                      <span className={`inline-flex items-center px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${getTypeStyle(entry.type)}`}>
                        {t(entry.type)}
                      </span>
                      <div className="flex items-center gap-gutter-xs">
                        <button
                          type="button"
                          aria-label={`Edit ${entry.title}`}
                          onClick={() => {
                            setEditingEntry(entry);
                            setModalOpen(true);
                          }}
                          className="p-gutter-xs rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors"
                        >
                          <Icons.Edit className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${entry.title}`}
                          onClick={() => handleDeleteEntry(entry.id)}
                          className="p-gutter-xs rounded text-light-error dark:text-dark-error hover:bg-light-error-container/40 dark:hover:bg-dark-error-container/40 transition-colors"
                        >
                          <Icons.Trash className="w-4 h-4" />
                        </button>
                      </div>
                    </footer>
                  </article>
                ))}
              </div>

              {/* Desktop ledger table */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-start border-collapse">
                  <thead>
                    <tr className="border-b border-light-outline-variant/40 dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container">
                      <th className="py-gutter-sm px-gutter-lg font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase tracking-wide text-start">{t('Date')}</th>
                      <th className="py-gutter-sm px-gutter-lg font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase tracking-wide text-start">{t('Title')}</th>
                      <th className="py-gutter-sm px-gutter-lg font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase tracking-wide text-start">{t('Type')}</th>
                      <th className="py-gutter-sm px-gutter-lg font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase tracking-wide text-start">{t('Sent via')}</th>
                      <th className="py-gutter-sm px-gutter-lg font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase tracking-wide text-end">{t('Amount')}</th>
                      <th className="py-gutter-sm px-gutter-lg font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase tracking-wide text-end">{t('Actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant font-body text-body-md">
                    {filteredEntries.map((entry) => (
                      <tr key={entry.id} className="hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors">
                        <td className="py-3.5 px-gutter-lg whitespace-nowrap font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          {entry.date}
                        </td>
                        <td className="py-3.5 px-gutter-lg">
                          <div className="flex items-center gap-2 flex-wrap">
                            {entry.receiptPath && receiptUrls[entry.receiptPath] && (
                              <a href={receiptUrls[entry.receiptPath]} target="_blank" rel="noopener noreferrer" title={t('Open receipt')} aria-label={`Open receipt for ${entry.title}`} className="shrink-0">
                                <img src={receiptUrls[entry.receiptPath]} alt="" onError={(ev) => { ev.currentTarget.style.display = 'none'; ev.currentTarget.parentNode.insertAdjacentText('beforeend', '📎'); }} className="w-9 h-9 object-cover rounded border border-light-outline-variant/40" />
                              </a>
                            )}
                            <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">{entry.title}</span>
                            {entry.isRecurring && (
                              <span className="inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full font-label text-label-sm bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container">
                                <Icons.Repeat className="w-2.5 h-2.5" />
                                {t('Monthly')}
                              </span>
                            )}
                          </div>
                          {entry.notes && (
                            <div className="font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant truncate max-w-xs mt-0.5">
                              {entry.notes}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-gutter-lg whitespace-nowrap">
                          <span className={`inline-flex items-center px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${getTypeStyle(entry.type)}`}>
                            {t(entry.type)}
                          </span>
                        </td>
                        <td className="py-3.5 px-gutter-lg whitespace-nowrap font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {t(entry.paymentMethod)}
                        </td>
                        <td className="py-3.5 px-gutter-lg whitespace-nowrap text-end">
                          <div className="font-headline text-title-md tabular-nums text-light-on-surface dark:text-dark-on-surface">
                            {money(entry.amount)}
                          </div>
                          <div className="font-body text-label-sm text-light-primary dark:text-dark-primary tabular-nums">
                            ≈ {afs(entryAfn(entry))}
                          </div>
                        </td>
                        <td className="py-3.5 px-gutter-lg whitespace-nowrap text-end">
                          <div className="inline-flex items-center gap-gutter-xs">
                            <button
                              type="button"
                              aria-label={`Edit ${entry.title}`}
                              onClick={() => {
                                setEditingEntry(entry);
                                setModalOpen(true);
                              }}
                              className="p-gutter-xs rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors"
                            >
                              <Icons.Edit className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${entry.title}`}
                              onClick={() => handleDeleteEntry(entry.id)}
                              className="p-gutter-xs rounded text-light-error dark:text-dark-error hover:bg-light-error-container/40 dark:hover:bg-dark-error-container/40 transition-colors"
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
            </>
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
