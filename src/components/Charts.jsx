window.OrganizeMe = window.OrganizeMe || {};

window.OrganizeMe.CategoryDonutChart = function ({ expenses, categories, formatCurrency }) {
  const [hovered, setHovered] = React.useState(null);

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
      <div className="flex flex-col items-center justify-center h-64 text-slate-400 dark:text-slate-500 text-sm">
        No expenses recorded for this period.
      </div>
    );
  }

  const size = 180;
  const strokeWidth = 28;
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
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          {segments.map((seg) => (
            <circle
              key={seg.name}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="transparent"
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
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate max-w-[100px]">
            {activeItem ? activeItem.name : 'Total'}
          </span>
          <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(activeItem ? activeItem.value : grandTotal)}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2 max-h-56 overflow-y-auto pr-1">
        {segments.map((seg) => (
          <div
            key={seg.name}
            onMouseEnter={() => setHovered(seg.name)}
            onMouseLeave={() => setHovered(null)}
            className={`flex items-center justify-between text-xs px-2 py-1.5 rounded-lg transition-colors cursor-pointer ${
              hovered === seg.name ? 'bg-slate-100 dark:bg-slate-800' : ''
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: seg.color }} />
              <span className="truncate font-medium text-slate-700 dark:text-slate-200">{seg.name}</span>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0 tabular-nums">
              <span className="text-slate-500 dark:text-slate-400">{(seg.percent * 100).toFixed(0)}%</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">{formatCurrency(seg.value)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

window.OrganizeMe.DailyTrendBarChart = function ({ expenses, year, month, formatCurrency }) {
  const [hoveredDay, setHoveredDay] = React.useState(null);

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const dailyTotals = Array.from({ length: daysInMonth }, (_, idx) => {
    const dayNum = idx + 1;
    const dayStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    const total = expenses
      .filter((e) => e.date === dayStr)
      .reduce((acc, e) => acc + e.amount, 0);
    return { day: dayNum, date: dayStr, total };
  });

  const maxVal = Math.max(...dailyTotals.map((d) => d.total), 1);
  const hasAny = dailyTotals.some((d) => d.total > 0);

  if (!hasAny) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-slate-400 dark:text-slate-500 text-sm">
        No daily spending data for this month.
      </div>
    );
  }

  const active = hoveredDay ? dailyTotals.find((d) => d.day === hoveredDay) : null;

  return (
    <div className="flex flex-col h-64 justify-between">
      <div className="h-6 flex items-center justify-end text-xs">
        {active ? (
          <span className="px-2.5 py-1 rounded-md bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 font-medium tabular-nums">
            {active.date}: {formatCurrency(active.total)}
          </span>
        ) : (
          <span className="text-slate-400 dark:text-slate-500">Hover a bar to inspect daily total</span>
        )}
      </div>

      <div className="flex items-end gap-1 h-48 pt-4 border-b border-slate-200 dark:border-slate-800">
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
                className={`w-full rounded-t-sm transition-all duration-150 ${
                  d.total === 0
                    ? 'bg-transparent'
                    : isHovered
                    ? 'bg-indigo-500 dark:bg-indigo-400'
                    : 'bg-indigo-500/75 dark:bg-indigo-500/70'
                }`}
              />
            </div>
          );
        })}
      </div>

      <div className="flex justify-between text-[10px] text-slate-400 dark:text-slate-500 pt-1.5 tabular-nums">
        <span>1</span>
        <span>{Math.floor(daysInMonth / 2)}</span>
        <span>{daysInMonth}</span>
      </div>
    </div>
  );
};
