window.OrganizeMe = window.OrganizeMe || {};

window.OrganizeMe.CurrencyConverter = function ({ rate, rateUpdatedAt, rateLive }) {
  const { formatCurrency, formatAFN, Icons } = window.OrganizeMe;
  const t = window.OrganizeMe.t;
  const fa = window.OrganizeMe.lang === 'fa';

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
    <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant p-gutter-md lg:p-gutter-lg shadow-sm h-full">
      <div className="flex items-center gap-gutter-sm mb-gutter-md">
        <div className="w-9 h-9 rounded-md bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container flex items-center justify-center shrink-0">
          <Icons.Swap className="w-5 h-5" />
        </div>
        <div>
          <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">{t('USD to AFN Converter')}</h2>
          <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            <bdi dir="ltr">1 USD = {rate.toFixed(2)} AFN</bdi> · {t(rateLive ? 'Live rate' : 'Offline estimate')}
            {updatedLabel ? <span> · <bdi dir="ltr">{updatedLabel}</bdi></span> : ''}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-gutter-sm items-end">
        <label className="flex flex-col gap-gutter-xs w-full">
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{t('US Dollars (USD)')}</span>
          <input
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={usd}
            onChange={(e) => onUsdChange(e.target.value)}
            className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/50 dark:bg-dark-surface-container-high px-gutter-md py-gutter-sm font-mono text-body-lg text-light-on-surface dark:text-dark-on-surface tabular-nums focus:outline-none focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary"
          />
        </label>

        <div className="flex items-center justify-center py-gutter-xs md:pb-gutter-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <Icons.Swap className="w-5 h-5 rotate-90 md:rotate-0" />
        </div>

        <label className="flex flex-col gap-gutter-xs w-full">
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{t('Afghan Afghani (AFN)')}</span>
          <input
            type="number"
            min="0"
            step="1"
            inputMode="decimal"
            value={afn}
            onChange={(e) => onAfnChange(e.target.value)}
            className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/50 dark:bg-dark-surface-container-high px-gutter-md py-gutter-sm font-mono text-body-lg text-light-on-surface dark:text-dark-on-surface tabular-nums focus:outline-none focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary"
          />
        </label>
      </div>
    </div>
  );
};
