window.OrganizeMe = window.OrganizeMe || {};

window.OrganizeMe.ExpenseModal = function ({ isOpen, onClose, onSave, editingExpense, prefill, afnRate }) {
  const { SUPPORT_TYPES, GROUPS, PAYMENT_METHODS, getTodayISO, formatAFN, Icons } = window.OrganizeMe;

  const [amount, setAmount] = React.useState('');
  const [title, setTitle] = React.useState('');
  const [type, setType] = React.useState('Sister - Rent');
  const [date, setDate] = React.useState(getTodayISO());
  const [paymentMethod, setPaymentMethod] = React.useState('Money Transfer');
  const [isRecurring, setIsRecurring] = React.useState(false);
  const [notes, setNotes] = React.useState('');
  const [error, setError] = React.useState('');
  const [receiptFile, setReceiptFile] = React.useState(null);
  const [receiptPreview, setReceiptPreview] = React.useState(null);
  const [removeReceipt, setRemoveReceipt] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const MAX_RECEIPT = 15 * 1024 * 1024;

  React.useEffect(() => {
    if (isOpen) {
      if (editingExpense) {
        setAmount(String(editingExpense.amount));
        setTitle(editingExpense.title);
        setType(editingExpense.type || 'Sister - Rent');
        setDate(editingExpense.date);
        setPaymentMethod(editingExpense.paymentMethod);
        setIsRecurring(Boolean(editingExpense.isRecurring));
        setNotes(editingExpense.notes || '');
      } else {
        const p = prefill || {};
        setAmount(p.amount != null ? String(p.amount) : '');
        setTitle(p.title || '');
        setType(p.type || 'Sister - Rent');
        setDate(p.date || getTodayISO());
        setPaymentMethod(p.paymentMethod || 'Money Transfer');
        setIsRecurring(Boolean(p.isRecurring));
        setNotes(p.notes || '');
      }
      setError('');
      setReceiptFile(null);
      setReceiptPreview(null);
      setRemoveReceipt(false);
      setBusy(false);
    }
  }, [isOpen, editingExpense, prefill]);

  if (!isOpen) return null;

  const parsedAmount = parseFloat(amount);
  const afnPreview = Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount * afnRate : null;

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
    setRemoveReceipt(false);
    setReceiptPreview(f.type.startsWith('image/') ? URL.createObjectURL(f) : null);
  };

  const hasExisting = Boolean(editingExpense && editingExpense.receiptPath) && !removeReceipt;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Please enter a valid positive amount in USD.');
      return;
    }
    if (!title.trim()) {
      setError('Please enter a title, e.g. "Sister\'s rent".');
      return;
    }
    setBusy(true);
    await onSave({
      id: editingExpense ? editingExpense.id : `exp-${Date.now()}`,
      amount: Math.round(parsedAmount * 100) / 100,
      title: title.trim(),
      type,
      date: date || getTodayISO(),
      paymentMethod,
      isRecurring,
      notes: notes.trim(),
      afnRate,
      createdAt: editingExpense ? editingExpense.createdAt : Date.now(),
      receiptPath: editingExpense ? editingExpense.receiptPath || null : null,
      receiptFile,
      removeReceipt,
    });
    setBusy(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            {editingExpense ? 'Edit Entry' : 'Log Support Payment'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Icons.X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Amount (USD) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {afnPreview !== null && (
                <p className="mt-1 text-[11px] text-teal-700 dark:text-teal-300 font-medium tabular-nums">
                  ≈ {formatAFN(afnPreview)}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Date *
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Title *
            </label>
            <input
              type="text"
              placeholder="e.g., October rent"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Type
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {GROUPS.map((g) => (
                  <optgroup key={g} label={g}>
                    {SUPPORT_TYPES.filter((t) => t.name.startsWith(g + ' - ')).map((t) => (
                      <option key={t.name} value={t.name}>
                        {t.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Sent via
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <Icons.Repeat className="w-4 h-4 text-indigo-500" />
              <div>
                <div className="text-sm font-medium text-slate-800 dark:text-slate-200">Monthly payment</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">e.g., rent you send every month</div>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-10 h-5 bg-slate-300 dark:bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
            </label>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Notes (optional)
            </label>
            <textarea
              rows="2"
              placeholder="Add any extra details..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Receipt (optional)
            </label>
            {receiptFile ? (
              <div className="flex items-center gap-3 p-2 rounded-lg border border-slate-300 dark:border-slate-700">
                {receiptPreview ? (
                  <img src={receiptPreview} alt="Receipt preview" className="w-14 h-14 object-cover rounded-md" />
                ) : (
                  <div className="w-14 h-14 rounded-md bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs font-semibold text-slate-500">PDF</div>
                )}
                <div className="flex-1 min-w-0 text-xs text-slate-600 dark:text-slate-300 truncate">{receiptFile.name}</div>
                <button type="button" onClick={() => { setReceiptFile(null); setReceiptPreview(null); }} className="text-xs text-rose-600 hover:underline">Remove</button>
              </div>
            ) : hasExisting ? (
              <div className="flex items-center justify-between p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
                <span>Receipt attached</span>
                <span className="flex gap-3">
                  <label className="text-indigo-600 hover:underline cursor-pointer">Replace<input type="file" accept="image/*,application/pdf" onChange={handlePick} className="sr-only" data-testid="receipt-input" /></label>
                  <button type="button" onClick={() => setRemoveReceipt(true)} className="text-rose-600 hover:underline">Remove</button>
                </span>
              </div>
            ) : (
              <label className="flex items-center justify-center gap-2 px-3 py-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-sm text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer">
                <span>📎 Add receipt photo</span>
                <input type="file" accept="image/*,application/pdf" onChange={handlePick} className="sr-only" data-testid="receipt-input" />
              </label>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 rounded-lg text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition-colors"
            >
              {busy ? 'Saving...' : editingExpense ? 'Save Changes' : 'Add Entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};


