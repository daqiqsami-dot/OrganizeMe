window.OrganizeMe = window.OrganizeMe || {};

// Money sent to Afghanistan is tracked by type: family support and office costs.
window.OrganizeMe.SUPPORT_TYPES = [
  { name: 'Sister - Rent', color: '#0d9488', bg: 'bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300' },
  { name: 'Sister - Food', color: '#14b8a6', bg: 'bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300' },
  { name: 'Sister - Mehran', color: '#5eead4', bg: 'bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300' },
  { name: 'Office - Rent', color: '#7c3aed', bg: 'bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300' },
  { name: 'Office - Electricity', color: '#e11d48', bg: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300' },
  { name: 'Office - Wifi', color: '#d97706', bg: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300' },
  { name: 'Office - Staff Payroll', color: '#4f46e5', bg: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300' },
  { name: 'Condo - Mortgage', color: '#0284c7', bg: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300' },
  { name: 'Condo - Renovations', color: '#0369a1', bg: 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300' },
];

// Groups: the type value is always 'Group - Item'.
window.OrganizeMe.GROUPS = ['Sister', 'Office', 'Condo'];
window.OrganizeMe.groupOf = (type) => String(type || '').split(' - ')[0];

window.OrganizeMe.PAYMENT_METHODS = ['Money Transfer', 'Bank Transfer', 'Cash', 'Debit', 'Credit Card'];

// Used only when the live rate cannot be fetched (offline fallback).
window.OrganizeMe.FALLBACK_AFN_RATE = 66.9;
window.OrganizeMe.RATE_API_URL = 'https://open.er-api.com/v6/latest/USD';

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

window.OrganizeMe.formatAFN = function (amount) {
  const rounded = Math.round(amount || 0);
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(rounded)} AFN`;
};

const STORAGE_KEYS = {
  ENTRIES: 'organizeMe_afghan_entries',
  RATE: 'organizeMe_afn_rate',
  THEME: 'organizeMe_theme',
};

window.OrganizeMe.storage = {
  loadEntries() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.ENTRIES);
      if (raw === null) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },
  saveEntries(entries) {
    localStorage.setItem(STORAGE_KEYS.ENTRIES, JSON.stringify(entries));
  },
  loadRateCache() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.RATE);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && Number.isFinite(parsed.rate) && parsed.rate > 0) return parsed;
      return null;
    } catch {
      return null;
    }
  },
  saveRateCache(rateInfo) {
    localStorage.setItem(STORAGE_KEYS.RATE, JSON.stringify(rateInfo));
  },
  loadTheme() {
    return localStorage.getItem(STORAGE_KEYS.THEME) || 'light';
  },
  saveTheme(theme) {
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
  },
};

// Fetches the current USD -> AFN rate. Throws when unavailable.
window.OrganizeMe.fetchAfnRate = async function () {
  const res = await fetch(window.OrganizeMe.RATE_API_URL);
  const data = await res.json();
  if (data && data.rates && Number.isFinite(data.rates.AFN) && data.rates.AFN > 0) {
    return { rate: data.rates.AFN, fetchedAt: Date.now() };
  }
  throw new Error('Unexpected rate payload');
};

window.OrganizeMe.exportToCSV = function (entries) {
  const headers = ['id', 'date', 'title', 'type', 'amount', 'afnRate', 'paymentMethod', 'isRecurring', 'notes'];
  const escapeCell = (val) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const rows = [
    headers.join(','),
    ...entries.map((e) => headers.map((h) => escapeCell(e[h])).join(',')),
  ];
  const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `organizeme-afghanistan-support-${window.OrganizeMe.getTodayISO()}.csv`;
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
  const validTypes = new Set(window.OrganizeMe.SUPPORT_TYPES.map((t) => t.name));
  const validMethods = new Set(window.OrganizeMe.PAYMENT_METHODS);

  const imported = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseRow(lines[i]);
    const get = (name) => {
      const idx = headers.indexOf(name.toLowerCase());
      return idx >= 0 ? cols[idx] : '';
    };
    const amount = parseFloat(get('amount'));
    const title = get('title') || 'Support payment';
    const date = /^\d{4}-\d{2}-\d{2}$/.test(get('date')) ? get('date') : window.OrganizeMe.getTodayISO();
    const type = validTypes.has(get('type')) ? get('type') : window.OrganizeMe.SUPPORT_TYPES[0].name;
    const paymentMethod = validMethods.has(get('paymentmethod')) ? get('paymentmethod') : 'Money Transfer';
    const isRecurring = get('isrecurring') === 'true' || get('isrecurring') === '1';
    const notes = get('notes') || '';
    const afnRate = parseFloat(get('afnrate'));

    if (Number.isFinite(amount) && amount > 0) {
      imported.push({
        id: `imp-${Date.now()}-${i}`,
        amount,
        title,
        type,
        date,
        paymentMethod,
        isRecurring,
        notes,
        afnRate: Number.isFinite(afnRate) && afnRate > 0 ? afnRate : null,
        createdAt: Date.now() - i,
      });
    }
  }
  return imported;
};


// ---- Cloud database (Supabase) ----
// The publishable key below is meant to be public. Access is protected by row level
// security: only the signed-in owner can read or write the payments table.
window.OrganizeMe.SUPABASE_URL = 'https://egfxrovwntrowzflwjeb.supabase.co';
window.OrganizeMe.SUPABASE_KEY = 'sb_publishable_HIFeEbRcIwvltIKFulLWow_RZX2othY';
window.OrganizeMe.sb = window.supabase.createClient(
  window.OrganizeMe.SUPABASE_URL,
  window.OrganizeMe.SUPABASE_KEY
);

(function () {
  const sb = window.OrganizeMe.sb;
  const isUuid = (v) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v || ''));
  const rowToEntry = (r) => ({
    id: r.id,
    date: r.date,
    title: r.title || '',
    type: r.type,
    amount: Number(r.amount),
    afnRate: r.afn_rate == null ? null : Number(r.afn_rate),
    paymentMethod: r.payment_method,
    isRecurring: Boolean(r.is_recurring),
    notes: r.notes || '',
    createdAt: new Date(r.created_at).getTime(),
    receiptPath: r.receipt_path || null,
  });
  const entryToRow = (e) => ({
    date: e.date,
    title: e.title || '',
    type: e.type,
    amount: e.amount,
    afn_rate: e.afnRate || null,
    payment_method: e.paymentMethod || 'Money Transfer',
    is_recurring: Boolean(e.isRecurring),
    notes: e.notes || '',
    receipt_path: e.receiptPath || null,
  });
  const check = (res) => {
    if (res.error) throw res.error;
    return res.data;
  };
  // Shrinks phone photos before upload: longest side 1600px, JPEG 0.8. PDFs and small files pass through.
  const compressImage = async (file) => {
    if (!file.type.startsWith('image/') || file.size < 300 * 1024) return file;
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bmp.width * scale);
      canvas.height = Math.round(bmp.height * scale);
      canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.8));
      return blob && blob.size < file.size ? blob : file;
    } catch (e) {
      return file;
    }
  };
  const RECEIPT_BUCKET = 'receipts';
  const uploadReceipt = async (file) => {
    const body = await compressImage(file);
    const type = body.type || file.type || 'image/jpeg';
    const ext = type === 'application/pdf' ? 'pdf' : type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
    const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const res = await sb.storage.from(RECEIPT_BUCKET).upload(path, body, { contentType: type });
    if (res.error) throw res.error;
    return path;
  };
  const removeReceipt = async (path) => {
    if (path) await sb.storage.from(RECEIPT_BUCKET).remove([path]);
  };
  window.OrganizeMe.db = {
    async list() {
      const data = check(
        await sb.from('payments').select('*').order('date', { ascending: false }).order('created_at', { ascending: false })
      );
      return data.map(rowToEntry);
    },
    // Signed links (valid 1 hour) for private receipt files. Returns { path: url }.
    async receiptUrls(paths) {
      const uniq = [...new Set(paths.filter(Boolean))];
      if (uniq.length === 0) return {};
      const res = await sb.storage.from(RECEIPT_BUCKET).createSignedUrls(uniq, 3600);
      if (res.error) throw res.error;
      const out = {};
      res.data.forEach((r) => { if (r.signedUrl) out[r.path] = r.signedUrl; });
      return out;
    },
    async save(entry) {
      let receiptPath = entry.receiptPath || null;
      const oldPath = receiptPath;
      if (entry.receiptFile) receiptPath = await uploadReceipt(entry.receiptFile);
      else if (entry.removeReceipt) receiptPath = null;
      const row = entryToRow({ ...entry, receiptPath });
      if (isUuid(entry.id)) {
        check(await sb.from('payments').update(row).eq('id', entry.id).select());
      } else {
        check(await sb.from('payments').insert(row).select());
      }
      if (oldPath && oldPath !== receiptPath) await removeReceipt(oldPath).catch(() => {});
    },
    async insertMany(entries) {
      if (entries.length === 0) return;
      check(await sb.from('payments').insert(entries.map((e) => entryToRow({ ...e, receiptPath: null }))).select());
    },
    async remove(id) {
      const rows = check(await sb.from('payments').delete().eq('id', id).select());
      for (const r of rows || []) await removeReceipt(r.receipt_path).catch(() => {});
    },
  };
})();


