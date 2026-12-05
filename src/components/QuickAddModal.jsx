window.OrganizeMe = window.OrganizeMe || {};

// Rule-based parser for one spoken or typed sentence, e.g. "paid $500 for office
// rent today" or "electricity bill 2,826 AFN". Amounts are stored in USD.
window.OrganizeMe.parsePaymentSentence = function (text, afnRate) {
  const lower = String(text || '').toLowerCase();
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
    };
    rec.onend = () => setListening(false);
    recogRef.current = rec;
    rec.start();
    setListening(true);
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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4">
      <div className="bg-light-surface dark:bg-dark-surface border border-light-outline-variant/50 dark:border-dark-outline-variant rounded-t-xl sm:rounded-lg shadow-2xl w-full sm:max-w-[640px] max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-md flex items-center justify-between px-page-margin py-gutter-sm border-b border-light-outline-variant/50 dark:border-dark-outline-variant">
          <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">Add Payment</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-gutter-xs rounded-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors"
          >
            <Icons.X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleAdd} className="p-page-margin flex flex-col gap-gutter-lg">
          {error && (
            <div className="p-gutter-sm rounded-md bg-light-error-container/60 dark:bg-dark-error-container/40 border border-light-error-container dark:border-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-body text-label-md">
              {error}
            </div>
          )}

          {/* Intro copy */}
          <div>
            <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">Snap a receipt, say or type one line.</h3>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-gutter-xs">
              OrganizeMe reads the amount, group, and payment method automatically, no form needed.
            </p>
          </div>

          {/* 1. Receipt photo */}
          <section aria-label="Receipt photo" className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant p-gutter-md shadow-sm">
            <div className="flex items-center justify-between mb-gutter-sm">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">1. Receipt photo</span>
              {receiptFile && (
                <span className="font-label text-label-sm text-light-primary dark:text-dark-primary">Attached</span>
              )}
            </div>
            {receiptFile ? (
              <div className="flex items-center gap-gutter-md p-gutter-sm rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant/50 dark:border-dark-outline-variant">
                {receiptPreview ? (
                  <img src={receiptPreview} alt="Receipt preview" className="w-16 h-16 rounded object-cover border border-light-outline-variant/40 shrink-0" />
                ) : (
                  <div className="w-16 h-16 rounded bg-light-surface-container-high dark:bg-dark-surface-container-highest flex items-center justify-center font-label text-label-md text-light-on-surface-variant shrink-0">PDF</div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface truncate">{receiptFile.name}</p>
                  <p className="font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Attached to ledger</p>
                </div>
                <button type="button" onClick={() => { setReceiptFile(null); setReceiptPreview(null); }} className="font-label text-label-md text-light-error dark:text-dark-error hover:underline shrink-0">Remove</button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center gap-gutter-xs px-gutter-md py-gutter-lg rounded-md border-2 border-dashed border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer transition-colors">
                <Icons.Camera className="w-7 h-7" />
                <span className="font-label text-label-lg">Add receipt photo</span>
                <span className="font-body text-label-sm">Camera or library, PDF works too</span>
                <input type="file" accept="image/*,application/pdf" onChange={handlePick} className="sr-only" data-testid="quickadd-receipt-input" />
              </label>
            )}
          </section>

          {/* 2. One line of text or voice */}
          <section aria-label="One line of text or voice" className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant p-gutter-md shadow-sm flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">2. One line of text or voice</span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">1 USD = {afnRate.toFixed(2)} AFN</span>
            </div>

            <div className="relative flex items-center">
              <Icons.Edit className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-gutter-md pointer-events-none" />
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={SR ? 'e.g. paid $500 for office rent today' : 'Type it, e.g. "paid $500 for office rent"'}
                className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/50 dark:bg-dark-surface-container-high pl-10 pr-gutter-md py-gutter-sm min-h-12 font-body text-body-lg text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary"
              />
            </div>

            {SR && (
              <button
                type="button"
                onClick={toggleMic}
                aria-label={listening ? 'Stop listening' : 'Tap to dictate with voice'}
                className={`w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm min-h-12 rounded-md font-label text-label-lg transition-opacity hover:opacity-90 ${
                  listening
                    ? 'bg-light-error dark:bg-dark-error text-light-on-primary dark:text-dark-on-primary animate-pulse'
                    : 'bg-light-secondary-container/70 dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container'
                }`}
              >
                <Icons.Mic className="w-5 h-5" />
                <span>{listening ? 'Listening... tap to stop' : 'Tap to dictate with voice'}</span>
              </button>
            )}
          </section>

          {/* Detected entry */}
          {previewOk && (
            <section aria-label="Detected payment summary" className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md border border-light-outline-variant/40 dark:border-dark-outline-variant flex items-center justify-between gap-gutter-sm">
              <div className="min-w-0">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant block">Detected entry</span>
                <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface block truncate">
                  {parsed.type} · {parsed.paymentMethod} · {parsed.title}
                </span>
              </div>
              <div className="text-right tabular-nums shrink-0">
                <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface block">{formatCurrency(parsed.amount)}</span>
                {parsed.amountAfn != null && (
                  <span className="font-label text-label-sm text-light-primary dark:text-dark-primary">{formatAFN(parsed.amountAfn)}</span>
                )}
              </div>
            </section>
          )}

          {/* Save */}
          <div className="pt-gutter-sm pb-gutter-md">
            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm min-h-12 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg shadow-sm hover:opacity-90 transition-opacity disabled:opacity-60"
            >
              <Icons.Plus className="w-5 h-5" />
              <span>{busy ? 'Adding...' : 'Save payment'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
