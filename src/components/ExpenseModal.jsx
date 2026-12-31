window.OrganizeMe = window.OrganizeMe || {};

window.OrganizeMe.ExpenseModal = function ({ isOpen, onClose, onSave, editingExpense, prefill, afnRate }) {
  const { SUPPORT_TYPES, GROUPS, PAYMENT_METHODS, getTodayISO, formatAFN, Icons, t: tr } = window.OrganizeMe;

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

  const inputCls = "w-full px-gutter-md py-gutter-sm rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/50 dark:bg-dark-surface-container-high font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary";
  const labelCls = "block font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant mb-gutter-xs";

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4">
      <div className="bg-light-surface dark:bg-dark-surface border border-light-outline-variant/50 dark:border-dark-outline-variant rounded-t-xl sm:rounded-lg shadow-2xl w-full sm:max-w-md max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-gutter-lg py-gutter-md border-b border-light-outline-variant/40 dark:border-dark-outline-variant">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            {tr(editingExpense ? 'Edit Entry' : 'Log Support Payment')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('Close')}
            className="p-gutter-xs rounded-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors"
          >
            <Icons.X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-gutter-lg space-y-gutter-md">
          {error && (
            <div className="p-gutter-sm rounded-md bg-light-error-container/60 dark:bg-dark-error-container/40 border border-light-error-container dark:border-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-body text-label-md">
              {tr(error)}
            </div>
          )}

          <div className="grid grid-cols-2 gap-gutter-md">
            <div>
              <label className={labelCls}>{tr("Amount (USD) *")}</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className={inputCls + ' font-mono tabular-nums'}
              />
              {afnPreview !== null && (
                <p className="mt-gutter-xs font-label text-label-sm text-light-primary dark:text-dark-primary tabular-nums">
                  ≈ {formatAFN(afnPreview)}
                </p>
              )}
            </div>

            <div>
              <label className={labelCls}>{tr("Date *")}</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className={labelCls}>{tr("Title *")}</label>
            <input
              type="text"
              placeholder={tr('e.g., October rent')}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-2 gap-gutter-md">
            <div>
              <label className={labelCls}>{tr("Type")}</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className={inputCls}
              >
                {GROUPS.map((g) => (
                  <optgroup key={g} label={tr(g)}>
                    {SUPPORT_TYPES.filter((t) => t.name.startsWith(g + ' - ')).map((t) => (
                      <option key={t.name} value={t.name}>
                        {tr(t.name)}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>{tr("Sent via")}</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className={inputCls}
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {tr(m)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between p-gutter-sm rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant/50 dark:border-dark-outline-variant">
            <div className="flex items-center gap-gutter-sm">
              <Icons.Repeat className="w-4 h-4 text-light-primary dark:text-dark-primary" />
              <div>
                <div className="font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">{tr("Monthly payment")}</div>
                <div className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{tr("e.g., rent you send every month")}</div>
              </div>
            </div>
            <label dir="ltr" className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-10 h-5 bg-light-outline-variant dark:bg-dark-outline-variant peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-light-primary dark:peer-checked:bg-dark-primary"></div>
            </label>
          </div>

          <div>
            <label className={labelCls}>{tr("Notes (optional)")}</label>
            <textarea
              rows="2"
              placeholder={tr('Add any extra details...')}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={inputCls + ' resize-none'}
            />
          </div>

          <div>
            <label className={labelCls}>{tr("Receipt (optional)")}</label>
            {receiptFile ? (
              <div className="flex items-center gap-gutter-sm p-gutter-sm rounded-md border border-light-outline-variant/60 dark:border-dark-outline-variant">
                {receiptPreview ? (
                  <img src={receiptPreview} alt="Receipt preview" className="w-14 h-14 object-cover rounded border border-light-outline-variant/40" />
                ) : (
                  <div className="w-14 h-14 rounded bg-light-surface-container-high dark:bg-dark-surface-container-highest flex items-center justify-center font-label text-label-sm text-light-on-surface-variant">PDF</div>
                )}
                <div className="flex-1 min-w-0 font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">{receiptFile.name}</div>
                <button type="button" onClick={() => { setReceiptFile(null); setReceiptPreview(null); }} className="font-label text-label-md text-light-error dark:text-dark-error hover:underline">{tr("Remove")}</button>
              </div>
            ) : hasExisting ? (
              <div className="flex items-center justify-between p-gutter-sm rounded-md border border-light-outline-variant/60 dark:border-dark-outline-variant font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span>{tr("Receipt attached")}</span>
                <span className="flex gap-3">
                  <label className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline cursor-pointer">{tr("Replace")}<input type="file" accept="image/*,application/pdf" onChange={handlePick} className="sr-only" data-testid="receipt-input" /></label>
                  <button type="button" onClick={() => setRemoveReceipt(true)} className="font-label text-label-md text-light-error dark:text-dark-error hover:underline">{tr("Remove")}</button>
                </span>
              </div>
            ) : (
              <label className="flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-md border-2 border-dashed border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer transition-colors">
                <Icons.Camera className="w-5 h-5" />
                <span>{tr("Add receipt photo")}</span>
                <input type="file" accept="image/*,application/pdf" onChange={handlePick} className="sr-only" data-testid="receipt-input" />
              </label>
            )}
          </div>

          <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm">
            <button
              type="button"
              onClick={onClose}
              className="px-gutter-md py-gutter-sm rounded-md font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors"
            >
              {tr("Cancel")}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-gutter-lg py-gutter-sm min-h-10 rounded-md font-label text-label-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-sm hover:opacity-90 transition-opacity disabled:opacity-60"
            >
              {tr(busy ? 'Saving...' : editingExpense ? 'Save Changes' : 'Add Entry')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
