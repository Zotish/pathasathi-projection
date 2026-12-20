// PathaSathi five-year projection, realistic case of the investor model.
// Users and merchants are year-end counts; revenue, costs and EBITDA are totals for the year, in US$,
// taken from the 5-Year Projection sheet of PathaSathi_Investor_Model_Realistic.xlsx (maps priced on Mapbox).
// Every page reads its numbers from here, so the three pages cannot disagree.
window.PS = {
  rows: [
    { year: 'Year 1', period: 'Q3 2027 – Q2 2028', users: 3498,  merchants: 150, revenue: 48800,  costs: 103104, ebitda: -54304 },
    { year: 'Year 2', period: 'Q3 2028 – Q2 2029', users: 8745,  merchants: 312, revenue: 209106, costs: 152103, ebitda: 57003 },
    { year: 'Year 3', period: 'Q3 2029 – Q2 2030', users: 13992, merchants: 465, revenue: 382585, costs: 186231, ebitda: 196353 },
    { year: 'Year 4', period: 'Q3 2030 – Q2 2031', users: 18656, merchants: 570, revenue: 529565, costs: 204108, ebitda: 325457 },
    { year: 'Year 5', period: 'Q3 2031 – Q2 2032', users: 23320, merchants: 644, revenue: 653152, costs: 217691, ebitda: 435461 },
  ],
  int: n => Math.round(n).toLocaleString('en-US'),
  usd: n => (n < 0 ? '−$' : '$') + Math.round(Math.abs(n)).toLocaleString('en-US'),
  el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; },
  // on phones and touch screens the card sits at the bottom of the screen instead of beside the pointer
  docked: matchMedia('(max-width: 639px), (pointer: coarse)'),
  place(tip, host, x, y) {
    tip.classList.toggle('docked', this.docked.matches);
    if (this.docked.matches) { tip.style.left = tip.style.top = ''; return; }
    const a = host.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, pad = 8, gap = 16;
    let left = x - a.left + gap; if (left + w > a.width - pad) left = x - a.left - gap - w;
    tip.style.left = Math.max(pad, Math.min(left, a.width - w - pad)) + 'px';
    tip.style.top = Math.max(pad, Math.min(y - a.top - h / 2, a.height - h - pad)) + 'px';
  },
  // the same numbers as a table: shown on the first page, hidden but readable by screen readers on the chart pages
  table(node) {
    const { rows, int, usd, el } = this, head = el('tr');
    head.append(el('th', '', 'Realistic case')); rows.forEach(r => head.append(el('th', '', r.year))); node.append(head);
    const line = (label, f, strong) => { const tr = el('tr', strong ? 'strong' : ''); tr.append(el('th', '', label)); rows.forEach(r => tr.append(el('td', '', f(r)))); node.append(tr); };
    line('Active users (year end)', r => int(r.users)); line('Paid merchants (year end)', r => int(r.merchants));
    line('Revenue', r => usd(r.revenue), true); line('Total costs', r => usd(r.costs)); line('EBITDA (operating profit)', r => usd(r.ebitda), true);
  },
};
