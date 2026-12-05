window.OrganizeMe = window.OrganizeMe || {};

window.OrganizeMe.CurrencyConverter = function ({ rate, rateUpdatedAt, rateLive }) {
  const { formatCurrency, formatAFN, Icons } = window.OrganizeMe;

  const [usd, setUsd] = React.useState('100');
  const [afn, setAfn] = React.useState(() => String(Math.round(100 * rate)));
  const [lastEdited, setLastEdited] = React.useState('usd');

  React.useEffect(() => {
    // Recompute the derived side when a fresh rate arrives.
    if (lastEdited === 'usd') {
      const v = parseFloat(usd);
      setAfn(Number.isFinite(v) ? String(Math.round(v * rate)) : '');
    } else {
      const v = parseFloat(afn);
      setUsd(Number.isFinite(v) ? (v / rate).toFixed(2) : '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rate]);

  const onUsdChange = (v) => {
    setUsd(v);
    setLastEdited('usd');
    const parsed = parseFloat(v);
    setAfn(v.trim() === '' || !Number.isFinite(parsed) ? '' : String(Math.round(parsed * rate)));
  };

  const onAfnChange = (v) => {
    setAfn(v);
    setLastEdited('afn');
    const parsed = parseFloat(v);
    setUsd(v.trim() === '' || !Number.isFinite(parsed) ? '' : (parsed / rate).toFixed(2));
  };

  const updatedLabel = rateUpdatedAt
    ? new Date(rateUpdatedAt).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : null;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm h-full">
      <div className="flex items-center gap-2.5 mb-4">
        <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
          <Icons.Swap className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">USD to AFN Converter</h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            1 USD = {rate.toFixed(2)} AFN{rateLive ? ' (live rate)' : ' (offline estimate)'}
            {updatedLabel ? ` · updated ${updatedLabel}` : ''}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            US Dollars (USD)
          </label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={usd}
            onChange={(e) => onUsdChange(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex justify-center text-slate-400 dark:text-slate-500">
          <Icons.Swap className="w-4 h-4 rotate-90" />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            Afghan Afghani (AFN)
          </label>
          <input
            type="number"
            min="0"
            step="1"
            value={afn}
            onChange={(e) => onAfnChange(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>
    </div>
  );
};
