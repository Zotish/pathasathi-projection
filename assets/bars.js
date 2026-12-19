// Bar charts: three panels that share the years. Pointing at (or tapping) a year lights it up in every panel
// and shows one card with all of that year's figures.
(() => {
  const { rows, int, usd, el } = PS;
  const short = n => n >= 1e6 ? '$' + (n / 1e6).toFixed(2) + 'M' : '$' + Math.round(n / 1e3) + 'K';
  const tick = (n, money) => money ? (n === 0 ? '$0' : '$' + n / 1e3 + 'K') : (n >= 1000 ? n / 1e3 + 'K' : String(n));
  const PLOTS = {
    money:     { series: [['revenue', 'rev'], ['costs', '']], step: 200000, money: true, label: short },
    users:     { series: [['users', '']], step: 5000, label: int },
    merchants: { series: [['merchants', '']], step: 200, label: int },
  };
  const NAMES = { revenue: 'revenue', costs: 'total costs', users: 'active users', merchants: 'paid merchants' };

  for (const plot of document.querySelectorAll('.plot')) {
    const cfg = PLOTS[plot.dataset.kind];
    const top = Math.max(...rows.flatMap(r => cfg.series.map(([k]) => r[k]))) * 1.12;
    const axis = el('div', 'axis'), area = el('div', 'area'), bars = el('div', 'bars'), xl = el('div', 'xl');
    for (let v = 0; v <= top; v += cfg.step) {
      const s = el('span', '', tick(v, cfg.money)); s.style.bottom = (v / top * 100) + '%'; axis.append(s);
      const g = el('div', v === 0 ? 'gl base' : 'gl'); g.style.bottom = (v / top * 100) + '%'; bars.append(g);
    }
    rows.forEach((r, i) => {
      const col = el('div', 'col' + (i === rows.length - 1 ? ' last' : '')); col.dataset.i = i; col.tabIndex = 0;
      col.setAttribute('role', 'img');
      col.setAttribute('aria-label', r.year + ': ' + cfg.series.map(([k]) => NAMES[k] + ' ' + (cfg.money ? usd(r[k]) : int(r[k]))).join(', '));
      for (const [k, cls] of cfg.series) {
        const b = el('div', 'bar ' + cls); b.style.height = (r[k] / top * 100) + '%';
        b.append(el('span', 'val', cfg.label(r[k]))); col.append(b);
      }
      bars.append(col);
      const x = el('span', '', r.year); x.dataset.i = i; xl.append(x);
    });
    area.append(bars, xl); plot.append(axis, area);
  }
  PS.table(document.getElementById('table'));

  const host = document.getElementById('host'), panels = document.getElementById('panels'), tip = document.getElementById('tip');
  let active = -1;
  function fill(i) {
    const r = rows[i]; tip.textContent = '';
    const ty = el('p', 'ty', r.year); ty.append(el('span', '', r.period));
    const dl = el('dl');
    const row = (name, value, color) => { const dt = el('dt'); if (color) { const sw = el('i'); sw.style.background = color; dt.append(sw); } dt.append(name); dl.append(dt, el('dd', '', value)); };
    row('Active users', int(r.users)); row('Paid merchants', int(r.merchants));
    dl.append(el('div', 'sep'));
    row('Revenue', usd(r.revenue), 'var(--revenue)'); row('Total costs', usd(r.costs), 'var(--neutral)'); row('EBITDA', usd(r.revenue - r.costs));
    tip.append(ty, dl);
  }
  function show(i, x, y) {
    if (i !== active) {
      active = i;
      document.querySelectorAll('.col, .xl span').forEach(c => c.classList.toggle('on', +c.dataset.i === i));
      panels.classList.add('dim'); fill(i); tip.hidden = false;
    }
    if (x == null) { const c = document.querySelector('.money .col[data-i="' + i + '"]').getBoundingClientRect(); x = c.right; y = c.top + c.height * 0.35; }
    PS.place(tip, host, x, y);
  }
  function clear() {
    if (active < 0) return; active = -1;
    document.querySelectorAll('.col.on, .xl span.on').forEach(c => c.classList.remove('on'));
    panels.classList.remove('dim'); tip.hidden = true;
  }
  panels.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const c = e.target.closest('.col'); if (c) show(+c.dataset.i, e.clientX, e.clientY); else clear(); });
  panels.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') clear(); });
  document.addEventListener('pointerdown', e => { const c = e.target.closest('.col'); if (c) show(+c.dataset.i, e.clientX, e.clientY); else clear(); });
  panels.addEventListener('focusin', e => { const c = e.target.closest('.col'); if (c) show(+c.dataset.i); });
  panels.addEventListener('focusout', clear);
  addEventListener('keydown', e => {
    if (e.key === 'Escape') { clear(); return; }
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const last = rows.length - 1, next = active < 0 ? (e.key === 'ArrowRight' ? 0 : last) : Math.max(0, Math.min(last, active + (e.key === 'ArrowRight' ? 1 : -1)));
    show(next); e.preventDefault();
  });
  // bars.html#year-3 opens with that year's card showing
  const fromHash = () => { const m = /^#year-([1-5])$/.exec(location.hash); if (m) show(+m[1] - 1); };
  addEventListener('hashchange', fromHash);
  const again = () => { if (active >= 0) show(active); };
  addEventListener('resize', again); PS.docked.addEventListener('change', again);
  requestAnimationFrame(fromHash);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(again);
})();
