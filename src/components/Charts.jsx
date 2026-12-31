window.OrganizeMe = window.OrganizeMe || {};

window.OrganizeMe.CategoryDonutChart = function ({ expenses, categories, formatCurrency }) {
  const [hovered, setHovered] = React.useState(null);
  const t = window.OrganizeMe.t;

  const totals = categories
    .map((cat) => {
      const sum = expenses
        .filter((e) => e.category === cat.name)
        .reduce((acc, e) => acc + e.amount, 0);
      return { ...cat, value: sum };
    })
    .filter((d) => d.value > 0)
    .sort((a, b) => b.value - a.value);

  const grandTotal = totals.reduce((acc, d) => acc + d.value, 0);

  if (grandTotal === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
        {t('No expenses recorded for this period.')}
      </div>
    );
  }

  const size = 180;
  const strokeWidth = 26;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativePercent = 0;
  const segments = totals.map((item) => {
    const percent = item.value / grandTotal;
    const strokeDasharray = `${percent * circumference} ${circumference}`;
    const strokeDashoffset = -cumulativePercent * circumference;
    cumulativePercent += percent;
    return { ...item, percent, strokeDasharray, strokeDashoffset };
  });

  const activeItem = hovered ? segments.find((s) => s.name === hovered) : null;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-gutter-lg">
      <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            strokeWidth={strokeWidth}
            className="stroke-light-surface-container dark:stroke-dark-surface-container-high"
          />
          {segments.map((seg) => (
            <circle
              key={seg.name}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth={hovered === seg.name ? strokeWidth + 5 : strokeWidth}
              strokeDasharray={seg.strokeDasharray}
              strokeDashoffset={seg.strokeDashoffset}
              className="transition-all duration-200 cursor-pointer"
              onMouseEnter={() => setHovered(seg.name)}
              onMouseLeave={() => setHovered(null)}
            />
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate max-w-[100px]">
            {t(activeItem ? activeItem.name : 'Total')}
          </span>
          <span className="font-headline text-title-md tabular-nums text-light-on-surface dark:text-dark-on-surface">
            <bdi dir="ltr">{formatCurrency(activeItem ? activeItem.value : grandTotal)}</bdi>
          </span>
        </div>
      </div>

      <ul className="flex-1 w-full flex flex-col gap-gutter-sm max-h-56 overflow-y-auto pe-1">
        {segments.map((seg) => (
          <li
            key={seg.name}
            onMouseEnter={() => setHovered(seg.name)}
            onMouseLeave={() => setHovered(null)}
            className={`flex items-center justify-between gap-gutter-sm px-gutter-sm py-gutter-xs rounded-md transition-colors cursor-pointer ${
              hovered === seg.name ? 'bg-light-surface-container-low dark:bg-dark-surface-container-high' : ''
            }`}
          >
            <div className="flex items-center gap-gutter-sm min-w-0">
              <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: seg.color }} />
              <span className="truncate font-body text-body-md text-light-on-surface dark:text-dark-on-surface">{t(seg.name)}</span>
            </div>
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface tabular-nums shrink-0">
              <bdi dir="ltr">{Math.round(seg.percent * 100)}% · {formatCurrency(seg.value)}</bdi>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};

window.OrganizeMe.DailyTrendBarChart = function ({ expenses, year, month, formatCurrency }) {
  const [hoveredDay, setHoveredDay] = React.useState(null);
  const fa = window.OrganizeMe.lang === 'fa';

  const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const allMonths = !Number.isInteger(month) || month < 0 || month > 11;
  const daysInMonth = allMonths ? 12 : new Date(year, month + 1, 0).getDate();
  const dailyTotals = Array.from({ length: daysInMonth }, (_, idx) => {
    const dayNum = idx + 1;
    const dayStr = allMonths
      ? `${fa ? window.OrganizeMe.monthName(idx) : MONTH_SHORT[idx]} ${year}`
      : `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    const total = expenses
      .filter((e) => (allMonths ? e.date.startsWith(`${year}-${String(idx + 1).padStart(2, '0')}`) : e.date === dayStr))
      .reduce((acc, e) => acc + e.amount, 0);
    return { day: dayNum, date: dayStr, total };
  });

  const maxVal = Math.max(...dailyTotals.map((d) => d.total), 1);
  const hasAny = dailyTotals.some((d) => d.total > 0);

  if (!hasAny) {
    return (
      <div className="flex flex-col items-center justify-center h-64 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
        {fa ? `برای این ${allMonths ? 'سال' : 'ماه'} معلوماتی نیست.` : `No spending data for this ${allMonths ? 'year' : 'month'}.`}
      </div>
    );
  }

  const active = hoveredDay ? dailyTotals.find((d) => d.day === hoveredDay) : null;

  return (
    <div className="flex flex-col h-64 justify-between">
      <div className="h-6 flex items-center justify-end">
        {active ? (
          <span className="px-gutter-sm py-gutter-xs rounded-md bg-[#2D3130] text-[#EEF1F0] dark:bg-[#E0E3E1] dark:text-[#2D3130] font-label text-label-md tabular-nums">
            {active.date}: <bdi dir="ltr">{formatCurrency(active.total)}</bdi>
          </span>
        ) : (
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{fa ? `برای دیدن مجموع ${allMonths ? 'ماهانه' : 'روزانه'} روی ستون بزنید` : `Hover a bar to inspect ${allMonths ? 'monthly' : 'daily'} total`}</span>
        )}
      </div>

      <div className="flex items-end gap-1 h-48 pt-gutter-md border-b border-light-outline-variant/50 dark:border-dark-outline-variant px-gutter-xs">
        {dailyTotals.map((d) => {
          const heightPct = d.total > 0 ? Math.max((d.total / maxVal) * 100, 4) : 0;
          const isHovered = hoveredDay === d.day;
          return (
            <div
              key={d.day}
              className="flex-1 h-full flex flex-col justify-end items-center group cursor-pointer"
              onMouseEnter={() => setHoveredDay(d.day)}
              onMouseLeave={() => setHoveredDay(null)}
            >
              <div
                style={{ height: `${heightPct}%` }}
                className={`w-full max-w-[28px] rounded-t-sm transition-all duration-150 ${
                  d.total === 0
                    ? 'bg-transparent'
                    : isHovered
                    ? 'bg-brand-teal'
                    : 'bg-brand-teal/75'
                }`}
              />
            </div>
          );
        })}
      </div>

      <div className="flex justify-between font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant pt-gutter-xs px-gutter-xs tabular-nums">
        {allMonths ? (
          <>
            <span>{fa ? window.OrganizeMe.monthName(0) : 'Jan'}</span>
            <span>{fa ? window.OrganizeMe.monthName(5) : 'Jun'}</span>
            <span>{fa ? window.OrganizeMe.monthName(11) : 'Dec'}</span>
          </>
        ) : (
          <>
            <span>1</span>
            <span>{Math.floor(daysInMonth / 2)}</span>
            <span>{daysInMonth}</span>
          </>
        )}
      </div>
    </div>
  );
};
