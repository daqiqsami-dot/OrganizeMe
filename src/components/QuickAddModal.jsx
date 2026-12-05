window.OrganizeMe = window.OrganizeMe || {};

// Rule-based parser for one spoken or typed sentence, e.g. "paid $500 for office
// rent today" or "electricity bill 2,826 AFN". Amounts are stored in USD;
// AFN amounts are converted at the live rate the app already uses.
window.OrganizeMe.parsePaymentSentence = function (raw, afnRate) {
  const text = String(raw || '').trim();
  if (!text) return null;
  const lower = text.toLowerCase();
  const num = (s) => parseFloat(String(s).replace(/,/g, ''));

  // Amount: "$500" / "500 dollars" / "2,826 AFN" / a bare number as a last resort.
  let amountUsd = null;
  let amountAfn = null;
  let m = lower.match(/\$\s*([\d,]+(?:\.\d{1,2})?)/);
  if (m) {
    amountUsd = num(m[1]);
  } else if ((m = lower.match(/([\d,]+(?:\.\d+)?)\s*(?:afn|afs|afghanis?)\b/))) {
    amountAfn = num(m[1]);
  } else if ((m = lower.match(/([\d,]+(?:\.\d+)?)\s*(?:usd|dollars?|bucks)\b/))) {
    amountUsd = num(m[1]);
  } else if ((m = lower.match(/\b([\d][\d,]*(?:\.\d{1,2})?)\b/))) {
    amountUsd = num(m[1]);
  }
  if (amountAfn != null) {
    const rate = Number.isFinite(afnRate) && afnRate > 0 ? afnRate : window.OrganizeMe.FALLBACK_AFN_RATE;
    amountUsd = Math.round((amountAfn / rate) * 100) / 100;
  }
  if (amountUsd != null) amountUsd = Math.round(amountUsd * 100) / 100;

  // Category from keywords. Most specific first; a plain "rent" is the office shop.
  let type;
  if (/\bmehran\b/.test(lower)) type = 'Sister - Mehran';
  else if (/mortgage/.test(lower)) type = 'Condo - Mortgage';
  else if (/renovat|remodel|repair|painting|flooring/.test(lower)) type = 'Condo - Renovations';
  else if (/electric|power|utility/.test(lower)) type = 'Office - Electricity';
  else if (/wi-?fi|internet/.test(lower)) type = 'Office - Wifi';
  else if (/payroll|salar|staff|employee/.test(lower)) type = 'Office - Staff Payroll';
  else if (/rent/.test(lower)) type = /sister|family/.test(lower) ? 'Sister - Rent' : 'Office - Rent';
  else if (/food|grocer|meal|dinner|lunch|bread/.test(lower)) type = 'Sister - Food';
  else type = 'Sister - Rent'; // sensible default; one tap on Edit fixes it

  // Title: the user's own words minus amounts, dates and filler verbs.
  let title = lower
    .replace(/\$\s*[\d,]+(?:\.\d{1,2})?/g, ' ')
    .replace(/[\d,]+(?:\.\d+)?\s*(?:afn|afs|afghanis?|usd|dollars?|bucks)/g, ' ')
    .replace(/\b(paid|pay|paying|sent|send|gave|give|log|add|added|spent|spend|for|to|the|a|an|my|today|yesterday|please|cash|bank|transfer|debit|credit|card)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!title) title = 'Support payment';
  title = title.charAt(0).toUpperCase() + title.slice(1);

  // Date: today, unless they said "yesterday".
  const d = new Date();
  if (/yesterday/.test(lower)) d.setDate(d.getDate() - 1);
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  let paymentMethod = 'Money Transfer';
  if (/\bcash\b/.test(lower)) paymentMethod = 'Cash';
  else if (/\bbank\b/.test(lower)) paymentMethod = 'Bank Transfer';
  else if (/credit/.test(lower)) paymentMethod = 'Credit Card';
  else if (/debit/.test(lower)) paymentMethod = 'Debit';

  const isRecurring = /every month|monthly|recurring/.test(lower);

  return { amount: amountUsd, amountAfn, title, type, date, paymentMethod, isRecurring, notes: text };
};

// Minimal Add Payment: snap a photo, talk or type one line. No other fields.
window.OrganizeMe.QuickAddModal = function ({ isOpen, onClose, onSave, afnRate }) {
  const { Icons, formatCurrency, formatAFN } = window.OrganizeMe;
  const [text, setText] = React.useState('');
  const [listening, setListening] = React.useState(false);
  const [error, setError] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [receiptFile, setReceiptFile] = React.useState(null);
  const [receiptPreview, setReceiptPreview] = React.useState(null);
  const recogRef = React.useRef(null);
  const MAX_RECEIPT = 15 * 1024 * 1024;
  const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);

  React.useEffect(() => {
    if (isOpen) {
      setText('');
      setError('');
      setBusy(false);
      setReceiptFile(null);
      setReceiptPreview(null);
    }
  }, [isOpen]);

  React.useEffect(() => {
    if (!isOpen && recogRef.current) {
      try { recogRef.current.stop(); } catch (e) {}
      recogRef.current = null;
      setListening(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const toggleMic = () => {
    if (!SR) return;
    if (listening) {
      try { recogRef.current && recogRef.current.stop(); } catch (e) {}
      recogRef.current = null;
      setListening(false);
      return;
    }
    setError('');
    const rec = new SR();
    rec.lang = 'en-US';
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (ev) => {
      let s = '';
      for (let i = 0; i < ev.results.length; i++) s += ev.results[i][0].transcript;
      setText(s.replace(/\s+/g, ' ').trim());
    };
    rec.onerror = (ev) => {
      setListening(false);
      if (ev && ev.error === 'not-allowed') setError('The microphone is blocked. Allow it in your browser, or just type.');
    };
    rec.onend = () => setListening(false);
    recogRef.current = rec;
    setListening(true);
    try {
      rec.start();
    } catch (e) {
      setListening(false);
    }
  };

  const handlePick = (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    if (!(f.type.startsWith('image/') || f.type === 'application/pdf')) {
      setError('Receipts must be a photo or a PDF.');
      return;
    }
    if (f.size > MAX_RECEIPT) {
      setError('That file is over 15 MB. Pick a smaller one.');
      return;
    }
    setError('');
    setReceiptFile(f);
    setReceiptPreview(f.type.startsWith('image/') ? URL.createObjectURL(f) : null);
  };

  const parsed = window.OrganizeMe.parsePaymentSentence(text, afnRate);
  const previewOk = parsed && Number.isFinite(parsed.amount) && parsed.amount > 0;

  const handleAdd = async (e) => {
    if (e) e.preventDefault();
    if (!previewOk) {
      setError('I need an amount, like "$500" or "2,826 AFN".');
      return;
    }
    setBusy(true);
    await onSave({
      id: `exp-${Date.now()}`,
      amount: parsed.amount,
      title: parsed.title,
      type: parsed.type,
      date: parsed.date,
      paymentMethod: parsed.paymentMethod,
      isRecurring: parsed.isRecurring,
      notes: parsed.amountAfn != null ? `${parsed.notes} (${formatAFN(parsed.amountAfn)})` : parsed.notes,
      afnRate,
      createdAt: Date.now(),
      receiptPath: null,
      receiptFile,
      removeReceipt: false,
    });
    setBusy(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Add Payment</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Icons.X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleAdd} className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium">
              {error}
            </div>
          )}

          {/* Photo */}
          {receiptFile ? (
            <div className="flex items-center gap-3 p-2 rounded-xl border border-slate-300 dark:border-slate-700">
              {receiptPreview ? (
                <img src={receiptPreview} alt="Receipt preview" className="w-16 h-16 object-cover rounded-lg" />
              ) : (
                <div className="w-16 h-16 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs font-semibold text-slate-500">PDF</div>
              )}
              <div className="flex-1 min-w-0 text-xs text-slate-600 dark:text-slate-300 truncate">{receiptFile.name}</div>
              <button type="button" onClick={() => { setReceiptFile(null); setReceiptPreview(null); }} className="text-xs text-rose-600 hover:underline">Remove</button>
            </div>
          ) : (
            <label className="flex flex-col items-center justify-center gap-1.5 px-3 py-5 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors">
              <Icons.Camera className="w-7 h-7" />
              <span className="text-sm font-medium">Add receipt photo</span>
              <input type="file" accept="image/*,application/pdf" onChange={handlePick} className="sr-only" data-testid="quickadd-receipt-input" />
            </label>
          )}

          {/* Mic */}
          {SR && (
            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={toggleMic}
                aria-label={listening ? 'Stop listening' : 'Talk'}
                className={`w-16 h-16 rounded-full flex items-center justify-center text-white shadow-md transition-all ${
                  listening ? 'bg-rose-600 animate-pulse' : 'bg-teal-600 hover:bg-teal-700'
                }`}
              >
                <Icons.Mic className="w-7 h-7" />
              </button>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {listening ? 'Listening... tap to stop' : 'Tap and say it, e.g. "paid $500 for office rent"'}
              </span>
            </div>
          )}

          {/* One line */}
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={SR ? 'or type one line...' : 'Type it, e.g. "paid $500 for office rent"'}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
          />

          {/* What will be logged */}
          {previewOk && (
            <div className="rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-900 px-3.5 py-2.5 text-xs text-teal-800 dark:text-teal-200">
              <span className="font-semibold">{formatCurrency(parsed.amount)}</span>
              {parsed.amountAfn != null && <span> ({formatAFN(parsed.amountAfn)})</span>}
              {' · '}{parsed.type}{' · '}{parsed.title}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full px-5 py-2.5 rounded-xl text-sm font-semibold bg-teal-600 hover:bg-teal-700 text-white shadow-sm transition-colors disabled:opacity-60"
          >
            {busy ? 'Adding...' : 'Add it'}
          </button>
        </form>
      </div>
    </div>
  );
};
