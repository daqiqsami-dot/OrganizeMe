window.OrganizeMe = window.OrganizeMe || {};

window.OrganizeMe.CATEGORIES = [
  { name: 'Housing', color: '#6366f1', bg: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300' },
  { name: 'Food & Dining', color: '#10b981', bg: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' },
  { name: 'Transportation', color: '#f59e0b', bg: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300' },
  { name: 'Utilities', color: '#06b6d4', bg: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300' },
  { name: 'Subscriptions', color: '#8b5cf6', bg: 'bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300' },
  { name: 'Shopping', color: '#ec4899', bg: 'bg-pink-100 text-pink-700 dark:bg-pink-950/60 dark:text-pink-300' },
  { name: 'Health', color: '#ef4444', bg: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300' },
  { name: 'Entertainment', color: '#3b82f6', bg: 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300' },
  { name: 'Other', color: '#64748b', bg: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
];

window.OrganizeMe.PAYMENT_METHODS = ['Debit', 'Credit Card', 'Cash', 'Bank Transfer'];

window.OrganizeMe.getTodayISO = function () {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

window.OrganizeMe.formatCurrency = function (amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount || 0);
};

window.OrganizeMe.getSampleExpenses = function () {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const today = String(now.getDate()).padStart(2, '0');
  const day = (d) => `${y}-${m}-${String(Math.min(d, now.getDate())).padStart(2, '0')}`;

  return [
    {
      id: 'sample-1',
      amount: 1650.0,
      title: 'Oakwood Apartments Rent',
      category: 'Housing',
      date: `${y}-${m}-01`,
      paymentMethod: 'Bank Transfer',
      notes: 'Monthly rent payment',
      isRecurring: true,
      createdAt: Date.now() - 900000,
    },
    {
      id: 'sample-2',
      amount: 84.5,
      title: 'Trader Joe’s Groceries',
      category: 'Food & Dining',
      date: `${y}-${m}-${today}`,
      paymentMethod: 'Debit',
      notes: 'Weekly produce and pantry restock',
      isRecurring: false,
      createdAt: Date.now() - 800000,
    },
    {
      id: 'sample-3',
      amount: 15.99,
      title: 'Spotify Duo',
      category: 'Subscriptions',
      date: day(3),
      paymentMethod: 'Credit Card',
      notes: 'Monthly music plan',
      isRecurring: true,
      createdAt: Date.now() - 700000,
    },
    {
      id: 'sample-4',
      amount: 112.4,
      title: 'City Electric & Water',
      category: 'Utilities',
      date: day(5),
      paymentMethod: 'Bank Transfer',
      notes: 'Auto-pay utility bill',
      isRecurring: true,
      createdAt: Date.now() - 600000,
    },
    {
      id: 'sample-5',
      amount: 46.8,
      title: 'Shell Gas Station',
      category: 'Transportation',
      date: day(Math.max(1, now.getDate() - 2)),
      paymentMethod: 'Credit Card',
      notes: 'Full tank',
      isRecurring: false,
      createdAt: Date.now() - 500000,
    },
    {
      id: 'sample-6',
      amount: 29.0,
      title: 'Equinox / Local Gym',
      category: 'Health',
      date: day(2),
      paymentMethod: 'Debit',
      notes: 'Monthly fitness membership',
      isRecurring: true,
      createdAt: Date.now() - 400000,
    },
    {
      id: 'sample-7',
      amount: 64.0,
      title: 'Uniqlo Essentials',
      category: 'Shopping',
      date: day(Math.max(1, now.getDate() - 1)),
      paymentMethod: 'Credit Card',
      notes: 'Work shirts',
      isRecurring: false,
      createdAt: Date.now() - 300000,
    },
    {
      id: 'sample-8',
      amount: 18.5,
      title: 'AMC Theatres',
      category: 'Entertainment',
      date: day(Math.max(1, now.getDate() - 3)),
      paymentMethod: 'Cash',
      notes: 'Evening movie ticket',
      isRecurring: false,
      createdAt: Date.now() - 200000,
    },
    {
      id: 'sample-9',
      amount: 14.25,
      title: 'Blue Bottle Coffee',
      category: 'Food & Dining',
      date: `${y}-${m}-${today}`,
      paymentMethod: 'Debit',
      notes: 'Latte and pastry',
      isRecurring: false,
      createdAt: Date.now() - 100000,
    },
  ];
};

const STORAGE_KEYS = {
  EXPENSES: 'organizeMe_expenses',
  BUDGET: 'organizeMe_budget',
  THEME: 'organizeMe_theme',
  SAMPLE_ACTIVE: 'organizeMe_sampleActive',
};

window.OrganizeMe.storage = {
  loadExpenses() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.EXPENSES);
      if (raw === null) {
        const samples = window.OrganizeMe.getSampleExpenses();
        localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(samples));
        localStorage.setItem(STORAGE_KEYS.SAMPLE_ACTIVE, 'true');
        return samples;
      }
      return JSON.parse(raw);
    } catch {
      return [];
    }
  },
  saveExpenses(expenses) {
    localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(expenses));
  },
  isSampleActive() {
    return localStorage.getItem(STORAGE_KEYS.SAMPLE_ACTIVE) === 'true';
  },
  setSampleActive(val) {
    localStorage.setItem(STORAGE_KEYS.SAMPLE_ACTIVE, val ? 'true' : 'false');
  },
  loadBudget() {
    const raw = localStorage.getItem(STORAGE_KEYS.BUDGET);
    if (!raw) return 2500;
    const num = parseFloat(raw);
    return Number.isFinite(num) && num > 0 ? num : null;
  },
  saveBudget(limit) {
    if (limit === null || limit === '' || !Number.isFinite(Number(limit)) || Number(limit) <= 0) {
      localStorage.removeItem(STORAGE_KEYS.BUDGET);
    } else {
      localStorage.setItem(STORAGE_KEYS.BUDGET, String(Number(limit)));
    }
  },
  loadTheme() {
    return localStorage.getItem(STORAGE_KEYS.THEME) || 'light';
  },
  saveTheme(theme) {
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
  },
};

window.OrganizeMe.exportToCSV = function (expenses) {
  const headers = ['id', 'date', 'title', 'category', 'amount', 'paymentMethod', 'isRecurring', 'notes'];
  const escapeCell = (val) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const rows = [
    headers.join(','),
    ...expenses.map((e) => headers.map((h) => escapeCell(e[h])).join(',')),
  ];
  const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `organizeme-expenses-${window.OrganizeMe.getTodayISO()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

window.OrganizeMe.parseCSV = function (csvText) {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const parseRow = (row) => {
    const cells = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (inQuotes) {
        if (ch === '"' && row[i + 1] === '"') {
          current += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          current += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ',') {
          cells.push(current.trim());
          current = '';
        } else {
          current += ch;
        }
      }
    }
    cells.push(current.trim());
    return cells;
  };

  const headers = parseRow(lines[0]).map((h) => h.toLowerCase());
  const validCategories = new Set(window.OrganizeMe.CATEGORIES.map((c) => c.name));
  const validMethods = new Set(window.OrganizeMe.PAYMENT_METHODS);

  const imported = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseRow(lines[i]);
    const get = (name) => {
      const idx = headers.indexOf(name.toLowerCase());
      return idx >= 0 ? cols[idx] : '';
    };
    const amount = parseFloat(get('amount'));
    const title = get('title') || 'Imported Expense';
    const date = /^\d{4}-\d{2}-\d{2}$/.test(get('date')) ? get('date') : window.OrganizeMe.getTodayISO();
    const category = validCategories.has(get('category')) ? get('category') : 'Other';
    const paymentMethod = validMethods.has(get('paymentmethod')) ? get('paymentmethod') : 'Debit';
    const isRecurring = get('isrecurring') === 'true' || get('isrecurring') === '1';
    const notes = get('notes') || '';

    if (Number.isFinite(amount) && amount > 0) {
      imported.push({
        id: `imp-${Date.now()}-${i}`,
        amount,
        title,
        category,
        date,
        paymentMethod,
        isRecurring,
        notes,
        createdAt: Date.now() - i,
      });
    }
  }
  return imported;
};
