window.OrganizeMe = window.OrganizeMe || {};

// Money sent to Afghanistan is tracked by type: family support, office costs and charity.
// Colors are grouped by hue: Sister (terracotta), Office (teal), Staff Bonuses (light teal), Condo (green-gray), Refah Twin Tower (violet), Charity (amber).
window.OrganizeMe.SUPPORT_TYPES = [
  { name: 'Sister - Rent', color: '#CB7D5D', bg: 'bg-[#FFDBCE] text-[#7F4025] dark:bg-[#72361B] dark:text-[#FFDBCE]' },
  { name: 'Sister - Food', color: '#E0A182', bg: 'bg-[#FFDBCE] text-[#7F4025] dark:bg-[#72361B] dark:text-[#FFDBCE]' },
  { name: 'Sister - Mehran', color: '#A85B38', bg: 'bg-[#FFDBCE] text-[#7F4025] dark:bg-[#72361B] dark:text-[#FFDBCE]' },
  { name: 'Office - Rent', color: '#0F766E', bg: 'bg-[#C5E6E1] text-[#173532] dark:bg-[#304E4B] dark:text-[#C8E9E4]' },
  { name: 'Office - Electricity', color: '#14B8A6', bg: 'bg-[#C5E6E1] text-[#173532] dark:bg-[#304E4B] dark:text-[#C8E9E4]' },
  { name: 'Office - Wifi', color: '#0E7490', bg: 'bg-[#C5E6E1] text-[#173532] dark:bg-[#304E4B] dark:text-[#C8E9E4]' },
  { name: 'Office - Staff Payroll', color: '#115E59', bg: 'bg-[#C5E6E1] text-[#173532] dark:bg-[#304E4B] dark:text-[#C8E9E4]' },
  { name: 'Staff Bonuses - Office Staff', color: '#2AA79B', bg: 'bg-[#C5E6E1] text-[#173532] dark:bg-[#304E4B] dark:text-[#C8E9E4]' },
  { name: 'Condo - Mortgage', color: '#466460', bg: 'bg-[#E0E3E1] text-[#2D3130] dark:bg-[#313635] dark:text-[#E0E3E1]' },
  { name: 'Condo - Renovations', color: '#6B8580', bg: 'bg-[#E0E3E1] text-[#2D3130] dark:bg-[#313635] dark:text-[#E0E3E1]' },
  { name: 'Refah Twin Tower - Payment', color: '#6D28D9', bg: 'bg-[#EDE4FB] text-[#3B1578] dark:bg-[#3D2466] dark:text-[#EDE4FB]' },
  { name: 'Refah Twin Tower - Renovations', color: '#8B5CF6', bg: 'bg-[#EDE4FB] text-[#3B1578] dark:bg-[#3D2466] dark:text-[#EDE4FB]' },
  { name: 'Refah Twin Tower - Other', color: '#A78BFA', bg: 'bg-[#EDE4FB] text-[#3B1578] dark:bg-[#3D2466] dark:text-[#EDE4FB]' },
  { name: 'Engagement - Mehran', color: '#BE185D', bg: 'bg-[#FCE1EC] text-[#6B0F3A] dark:bg-[#5A1A3A] dark:text-[#FCE1EC]' },
  { name: 'Charity - Poor Families', color: '#D97706', bg: 'bg-[#FDE8C8] text-[#6B4209] dark:bg-[#5A4210] dark:text-[#FDE8C8]' },
];

// Groups: the type value is always 'Group - Item'.
window.OrganizeMe.GROUPS = ['Sister', 'Office', 'Staff Bonuses', 'Condo', 'Refah Twin Tower', 'Engagement', 'Charity'];
window.OrganizeMe.groupOf = (type) => String(type || '').split(' - ')[0];

window.OrganizeMe.GROUP_COLORS = {
  Sister: '#CB7D5D',
  Office: '#0F766E',
  'Staff Bonuses': '#2AA79B',
  Condo: '#466460',
  'Refah Twin Tower': '#6D28D9',
  Engagement: '#BE185D',
  Charity: '#D97706',
};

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
    } catch (err) {
      return file;
    }
  };
  const uploadReceipt = async (file) => {
    const body = await compressImage(file);
    const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${file.type === 'application/pdf' ? 'pdf' : file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'}`;
    const res = await sb.storage.from('receipts').upload(path, body, { contentType: body.type || file.type });
    if (res.error) throw res.error;
    return path;
  };
  const removeReceipt = async (path) => {
    if (path) await sb.storage.from('receipts').remove([path]);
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
      const res = await sb.storage.from('receipts').createSignedUrls(uniq, 3600);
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


// ---- Language (English / Dari). Only the screen text changes; saved data stays as entered. ----
(function () {
  const O = window.OrganizeMe;
  const FA = {
 "OrganizeMe": "OrganizeMe",
 "Afghanistan Support Tracker": "دفتر مصارف افغانستان",
 "Sign in to see your Afghanistan expenses.": "برای دیدن مصارف افغانستان وارد شوید.",
 "Email": "ایمیل",
 "Password": "رمز عبور",
 "Wrong email or password.": "ایمیل یا رمز عبور اشتباه است.",
 "Signing in...": "در حال ورود...",
 "Sign in": "ورود",
 "Sign out": "خروج",
 "Loading...": "در حال بارگذاری...",
 "Add Payment": "ثبت پرداخت",
 "Export CSV": "دریافت CSV",
 "Import CSV": "وارد کردن CSV",
 "Showing period": "دوره نمایش",
 "All months": "همه ماه‌ها",
 "Left to pay": "باقی‌مانده برای پرداخت",
 "Total price": "قیمت مجموعی",
 "Paid so far": "تا حال پرداخت شده",
 "Monthly payment": "پرداخت ماهانه",
 "Apartment": "اپارتمان",
 "Size": "مساحت",
 "Contract date": "تاریخ قرارداد",
 "until handover": "تا زمان تسلیمی",
 "Al Sheikh Tower": "الشیخ تاور",
 "Refah Twin Tower": "برج رفاه",
 "Condo": "اپارتمان",
 "Sent all time": "مجموع ارسال‌شده",
 "My apartments": "اپارتمان‌های من",
 "Sister": "خواهر",
 "Office": "دفتر",
 "Staff Bonuses": "بخشش کارمندان",
 "Engagement": "نامزدی",
 "Charity": "خیرات",
 "Sister - Rent": "خواهر - کرایه",
 "Sister - Food": "خواهر - مواد خوراکی",
 "Sister - Mehran": "خواهر - مهران",
 "Office - Rent": "دفتر - کرایه",
 "Office - Electricity": "دفتر - برق",
 "Office - Wifi": "دفتر - وای‌فای",
 "Office - Staff Payroll": "دفتر - معاش کارمندان",
 "Staff Bonuses - Office Staff": "بخشش - کارمندان دفتر",
 "Condo - Mortgage": "الشیخ تاور - قسط",
 "Condo - Renovations": "الشیخ تاور - ترمیمات",
 "Refah Twin Tower - Payment": "برج رفاه - پرداخت",
 "Refah Twin Tower - Renovations": "برج رفاه - ترمیمات",
 "Refah Twin Tower - Other": "برج رفاه - سایر",
 "Engagement - Mehran": "نامزدی - مهران",
 "Charity - Poor Families": "خیرات - خانواده‌های نیازمند",
 "Money Transfer": "حواله",
 "Bank Transfer": "انتقال بانکی",
 "Cash": "نقد",
 "Debit": "کارت دیبت",
 "Credit Card": "کارت کریدیت",
 "Spending by category": "مصارف به اساس بخش",
 "Monthly Sending Trend": "روند ارسال ماهانه",
 "Daily Sending Trend": "روند ارسال روزانه",
 "Support Ledger": "دفتر پرداخت‌ها",
 "All": "همه",
 "All Types": "همه بخش‌ها",
 "Monthly + One-time": "ماهانه و یک‌باره",
 "Monthly Only": "فقط ماهانه",
 "One-time Only": "فقط یک‌باره",
 "Search title or notes...": "جستجو در عنوان یا یادداشت...",
 "Monthly": "ماهانه",
 "Date": "تاریخ",
 "Title": "عنوان",
 "Type": "بخش",
 "Sent via": "طریقه ارسال",
 "Amount": "مبلغ",
 "Actions": "عملیات",
 "Open receipt": "باز کردن رسید",
 "Could not sync. Check your connection.": "همگام‌سازی نشد. انترنت خود را بررسی کنید.",
 "Could not save that payment. Try again.": "پرداخت ذخیره نشد. دوباره کوشش کنید.",
 "Could not delete that payment. Try again.": "پرداخت حذف نشد. دوباره کوشش کنید.",
 "Could not import that file. Try again.": "فایل وارد نشد. دوباره کوشش کنید.",
 "USD to AFN Converter": "تبدیل دالر به افغانی",
 "Live rate": "نرخ زنده",
 "Offline estimate": "نرخ تخمینی",
 "US Dollars (USD)": "دالر امریکایی",
 "Afghan Afghani (AFN)": "افغانی",
 "Total": "مجموع",
 "No expenses recorded for this period.": "در این دوره مصرفی ثبت نشده است.",
 "Snap a receipt, say or type one line.": "از رسید عکس بگیرید، یا یک جمله بگویید یا بنویسید.",
 "OrganizeMe reads the amount, group, and payment method automatically, no form needed.": "OrganizeMe مبلغ، بخش و طریقه پرداخت را خودکار می‌خواند. (جمله انگلیسی بهتر خوانده می‌شود.)",
 "1. Receipt photo": "۱. عکس رسید",
 "Receipt photo": "عکس رسید",
 "Attached": "ضمیمه شد",
 "Attached to ledger": "به دفتر ضمیمه شد",
 "Remove": "حذف",
 "Add receipt photo": "افزودن عکس رسید",
 "Camera or library, PDF works too": "کمره یا گالری، PDF هم قبول است",
 "Works best on printed receipts": "رسید چاپی بهتر خوانده می‌شود",
 "Could not read an amount from this photo, say or type it below.": "مبلغ از عکس خوانده نشد، پایین بگویید یا بنویسید.",
 "Could not read this photo, say or type the amount below.": "عکس خوانده نشد، مبلغ را پایین بگویید یا بنویسید.",
 "2. One line of text or voice": "۲. یک جمله نوشتاری یا صوتی",
 "Listening... tap to stop": "در حال شنیدن... برای توقف بزنید",
 "Tap to dictate with voice": "برای گفتن با صدا بزنید",
 "Detected entry, from receipt photo": "پرداخت تشخیص‌شده، از عکس رسید",
 "Detected entry": "پرداخت تشخیص‌شده",
 "Adding...": "در حال ثبت...",
 "Save payment": "ذخیره پرداخت",
 "Close": "بستن",
 "Receipts must be a photo or a PDF.": "رسید باید عکس یا PDF باشد.",
 "That file is over 15 MB. Pick a smaller one.": "فایل بزرگتر از ۱۵ MB است. فایل کوچکتر انتخاب کنید.",
 "Still reading the photo, give it a moment.": "هنوز عکس خوانده می‌شود، کمی صبر کنید.",
 "I need an amount, like \"$500\" or \"2,826 AFN\".": "مبلغ ضرور است، مثلاً \"$500\" یا \"2,826 AFN\".",
 "Edit Entry": "ویرایش پرداخت",
 "Log Support Payment": "ثبت پرداخت",
 "Amount (USD) *": "مبلغ (دالر) *",
 "Date *": "تاریخ *",
 "Title *": "عنوان *",
 "e.g., rent you send every month": "مثلاً کرایه‌ای که هر ماه می‌فرستید",
 "Notes (optional)": "یادداشت (اختیاری)",
 "Add any extra details...": "تفصیلات بیشتر...",
 "Receipt (optional)": "رسید (اختیاری)",
 "Receipt attached": "رسید ضمیمه است",
 "Replace": "تعویض",
 "Cancel": "لغو",
 "Saving...": "در حال ذخیره...",
 "Save Changes": "ذخیره تغییرات",
 "Add Entry": "ثبت",
 "Please enter a valid positive amount in USD.": "لطفاً مبلغ درست به دالر وارد کنید.",
 "Please enter a title, e.g. \"Sister's rent\".": "لطفاً عنوان بنویسید.",
 "e.g., October rent": "مثلاً کرایه اکتوبر"
};
  const MONTHS_FA = ['جنوری', 'فبروری', 'مارچ', 'اپریل', 'می', 'جون', 'جولای', 'اگست', 'سپتمبر', 'اکتوبر', 'نومبر', 'دسمبر'];
  const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  try { O.lang = localStorage.getItem('organizeMe_lang') === 'fa' ? 'fa' : 'en'; } catch (e) { O.lang = 'en'; }
  O.t = (s) => (O.lang === 'fa' && Object.prototype.hasOwnProperty.call(FA, s) ? FA[s] : s);
  O.monthName = (i) => (O.lang === 'fa' ? MONTHS_FA[i] : MONTHS_EN[i]);
  // Contract details kept in the private account are written in English; translate their common words.
  O.tv = (value) => {
    if (O.lang !== 'fa' || value == null) return value;
    let s = String(value)
      .replace('Latest receipt', 'آخرین رسید').replace('Payment voucher', 'سند پرداخت').replace('Sale deed cover', 'پوش قباله').replace('Developer sheet', 'ورق شرکت سازنده').replace(/^Contract$/, 'قرارداد')
      .replace('Block', 'بلاک').replace('floor', 'منزل').replace('unit', 'اپارتمان').replace(/rooms?/, 'اتاق').replace('per m²', 'فی متر مربع').replace('m²', 'متر مربع').replace(/, /g, '، ');
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].forEach((m, i) => { s = s.replace(new RegExp('\\b' + m + '\\b'), MONTHS_FA[i]); });
    return s;
  };
})();
