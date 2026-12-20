// Revenue & costs: a ring of one year's revenue or costs, split by group (numbers in mix-data.js).
// Pointing at a slice or a legend row (tapping it on a phone) shows the lines that make up the group.
// When the page opens, the chart plays once from Year 1 to Years 1–5.
(() => {
  const D = PS_MIX, { int, usd, el } = PS;
  // fixed order, never cycled; every pair that touches in the ring is at least 24 apart for normal vision
  // and 9.6 for colour-vision deficiencies (OKLab x100), and each has 3:1 contrast or more on white
  const COLORS = ['#0B8C7C', '#C2512F', '#5B4FA3', '#B07D1A', '#2F3B38', '#6494D0', '#8C3B5E'];
  const NS = 'http://www.w3.org/2000/svg', C = 200, R = 188, R0 = 116, POP = 8, TAU = Math.PI * 2;
  const ALL = D.years.length - 1, NOUN = { Revenue: 'revenue', Costs: 'costs' };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = id => document.getElementById(id);
  const pct = (x, d) => (x * 100).toFixed(d).replace('-', '−') + '%';
  const host = $('host'), stage = $('stage'), tip = $('tip'), slices = $('slices'), legend = $('legend'), years = $('years'), play = $('play');

  let view = 'Revenue', yi = still ? ALL : 0, hot = null, pinned = null, playing = false, holding = false, timer = 0, touched = false;
  let paths = new Map(), shown = new Map(), raf = 0, counted = 0;

  D.years.forEach((y, i) => { const b = el('button', 'pill yr', y); b.type = 'button'; b.dataset.i = i; years.append(b); });
  const groups = () => D.views[view].groups;

  function arc(a0, a1) {
    if (a1 - a0 < 1e-4) return '';
    a1 = Math.min(a1, a0 + TAU - 1e-4);
    const big = a1 - a0 > Math.PI ? 1 : 0, p = (r, a) => (C + r * Math.sin(a)).toFixed(2) + ' ' + (C - r * Math.cos(a)).toFixed(2);
    return 'M' + p(R, a0) + 'A' + R + ' ' + R + ' 0 ' + big + ' 1 ' + p(R, a1) + 'L' + p(R0, a1) + 'A' + R0 + ' ' + R0 + ' 0 ' + big + ' 0 ' + p(R0, a0) + 'Z';
  }
  const pop = a => { const m = (a.a0 + a.a1) / 2; return 'translate(' + (Math.sin(m) * POP).toFixed(2) + 'px,' + (-Math.cos(m) * POP).toFixed(2) + 'px)'; };
  function targets() {
    const gs = groups(), sum = gs.reduce((s, g) => s + Math.max(0, g.values[yi]), 0), out = new Map();
    let acc = 0;
    gs.forEach(g => { const a0 = acc / sum * TAU; acc += Math.max(0, g.values[yi]); out.set(g.name, { a0, a1: acc / sum * TAU }); });
    return out;
  }

  // a new view: new slices that sweep open from the top, a new legend and the centre counting up from zero
  function build() {
    slices.textContent = ''; legend.textContent = ''; paths = new Map(); shown = new Map(); counted = 0;
    groups().forEach((g, i) => {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('class', 'sl'); p.dataset.g = g.name; p.style.fill = COLORS[i];
      slices.append(p); paths.set(g.name, p); shown.set(g.name, { a0: 0, a1: 0 });
      const b = el('button', 'lrow'), sw = el('i'); b.type = 'button'; b.dataset.g = g.name; b.setAttribute('aria-pressed', 'false'); sw.style.background = COLORS[i];
      b.append(sw, el('span', 'rn', g.name), el('span', 'rv'), el('span', 'rs'));
      const li = el('li'); li.append(b); legend.append(li);
    });
  }

  function render() {
    const V = D.views[view], gs = V.groups, tot = V.total[yi], year = D.years[yi];
    document.querySelectorAll('.view').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
    years.querySelectorAll('.yr').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.i === yi)));
    $('c-label').textContent = view === 'Revenue' ? 'Revenue' : 'Total costs';
    $('c-period').replaceChildren(el('span', '', year + ' ·'), ' ', el('span', '', D.periods[yi]));
    $('l-title').textContent = view + ' by group';
    $('l-year').textContent = year;
    gs.forEach(g => {
      const b = legend.querySelector('.lrow[data-g="' + g.name + '"]');
      b.querySelector('.rv').textContent = usd(g.values[yi]);
      b.querySelector('.rs').textContent = pct(g.values[yi] / tot, 1);
    });
    $('pie').setAttribute('aria-label', view + ' by group, ' + year + ', ' + usd(tot) + ' in all: ' + gs.map(g => g.name + ' ' + pct(g.values[yi] / tot, 1)).join(', '));
    const K = D.kpi, end = 'End of ' + D.years[Math.min(yi, ALL - 1)];
    $('k-users').textContent = int(K.users[yi]); $('k-paying').textContent = int(K.paying[yi]); $('k-merchants').textContent = int(K.merchants[yi]);
    $('k-revenue').textContent = usd(D.views.Revenue.total[yi]); $('k-costs').textContent = usd(D.views.Costs.total[yi]);
    $('k-ebitda').textContent = usd(K.ebitda[yi]); $('k-margin').textContent = pct(K.margin[yi], 0) + ' margin';
    document.querySelectorAll('.ks.end').forEach(e => { e.textContent = end; });
    move(targets(), still ? 0 : 750, tot);
    const open = pinned || hot;
    if (open) show(open);
  }

  // slices turn from where they are to the new angles while the centre counts to the new total
  function move(to, ms, n1) {
    cancelAnimationFrame(raf);
    const from = new Map(shown), n0 = counted, t0 = performance.now(), cv = $('c-value');
    const step = now => {
      const t = ms ? Math.min(1, Math.max(0, (now - t0) / ms)) : 1, e = 1 - Math.pow(1 - t, 3);
      paths.forEach((p, k) => {
        const f = from.get(k), g = to.get(k), a = { a0: f.a0 + (g.a0 - f.a0) * e, a1: f.a1 + (g.a1 - f.a1) * e };
        shown.set(k, a); p.setAttribute('d', arc(a.a0, a.a1));
        p.style.transform = p.classList.contains('on') ? pop(a) : '';
      });
      counted = t < 1 ? n0 + (n1 - n0) * e : n1; cv.textContent = usd(counted);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    step(t0);
  }

  // the card with a group's figures and its lines, largest first
  function fill(name) {
    const V = D.views[view], g = V.groups.find(x => x.name === name);
    if (!g) return false;
    const v = g.values[yi], year = D.years[yi];
    tip.textContent = '';
    tip.append(el('p', 'tn', g.name + ' · ' + year), el('p', 'tv', usd(v)),
      el('p', 'tl', pct(v / V.total[yi], 1) + (yi === ALL ? ' of all ' + NOUN[view] + ' in Years 1–5' : ' of ' + year + ' ' + NOUN[view])));
    const items = g.lines.filter(l => Math.abs(l[1][yi]) >= 0.5).sort((a, b) => b[1][yi] - a[1][yi]);
    if (items.length) { const dl = el('dl'); items.forEach(l => dl.append(el('dt', '', l[0]), el('dd', '', usd(l[1][yi])))); tip.append(dl); }
    return true;
  }
  // without a pointer position the card sits beside the slice's outer edge (or its legend row if the slice is empty)
  function anchor(name) {
    const a = shown.get(name);
    if (!a || a.a1 - a.a0 < 1e-3) { const r = legend.querySelector('.lrow[data-g="' + name + '"]').getBoundingClientRect(); return [r.right, r.top + r.height / 2]; }
    const b = $('pie').getBoundingClientRect(), s = b.width / 400, m = (a.a0 + a.a1) / 2, rr = R + POP + 4;
    return [b.left + (C + Math.sin(m) * rr) * s, b.top + (C - Math.cos(m) * rr) * s];
  }
  function show(name, x, y) {
    if (!fill(name)) { tip.hidden = true; return; }
    tip.hidden = false;
    if (x == null) [x, y] = anchor(name);
    PS.place(tip, host, x, y);
  }
  function light() {
    const on = pinned || hot;
    stage.classList.toggle('focus', !!on);
    paths.forEach((p, k) => { p.classList.toggle('on', k === on); p.style.transform = k === on ? pop(shown.get(k)) : ''; });
    legend.querySelectorAll('.lrow').forEach(b => { b.classList.toggle('on', b.dataset.g === on); b.setAttribute('aria-pressed', String(b.dataset.g === pinned)); });
  }
  function hover(name, x, y) {
    if (pinned) return;
    if (name === hot && x == null) return;
    const changed = name !== hot; hot = name; holding = true; clearTimeout(timer);
    if (changed) light();
    show(name, x, y);
  }
  function unhover() {
    if (pinned || !hot) return;
    hot = null; light(); tip.hidden = true; holding = false; schedule();
  }
  function pin(name, x, y) {
    if (pinned === name) { unpin(); return; }
    pinned = name; hot = null; touched = true; setPlaying(false); light(); show(name, x, y);
  }
  function unpin() { pinned = null; hot = null; holding = false; light(); tip.hidden = true; }

  function setPlaying(on) {
    playing = on; play.textContent = on ? 'Pause' : 'Play';
    play.setAttribute('aria-label', on ? 'Pause' : 'Play from Year 1');
    clearTimeout(timer); if (on) schedule();
  }
  function schedule() {
    clearTimeout(timer);
    if (!playing || holding) return;
    if (yi >= ALL) { setPlaying(false); return; }
    timer = setTimeout(() => { yi += 1; render(); schedule(); }, yi === ALL - 1 ? 2200 : 1700);
  }

  stage.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const t = e.target.closest('.sl, .lrow');
    if (!t) { unhover(); return; }
    if (t.classList.contains('sl')) hover(t.dataset.g, e.clientX, e.clientY); else hover(t.dataset.g);
  });
  stage.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') unhover(); });
  document.addEventListener('click', e => {
    const t = e.target.closest('.sl, .lrow');
    if (t) { const at = t.classList.contains('sl') && e.detail > 0; pin(t.dataset.g, at ? e.clientX : null, at ? e.clientY : null); return; }
    if (pinned && !e.target.closest('.ctl')) unpin();
  });
  stage.addEventListener('focusin', e => { const b = e.target.closest('.lrow'); if (b && b.matches(':focus-visible')) hover(b.dataset.g); });
  stage.addEventListener('focusout', () => unhover());
  addEventListener('keydown', e => { if (e.key === 'Escape') { unpin(); hot = null; light(); tip.hidden = true; holding = false; schedule(); } });

  document.querySelectorAll('.view').forEach(b => b.addEventListener('click', () => {
    touched = true; setPlaying(false);
    if (b.dataset.view === view) return;
    view = b.dataset.view; pinned = hot = null; holding = false; tip.hidden = true; stage.classList.remove('focus');
    build(); render();
  }));
  years.addEventListener('click', e => { const b = e.target.closest('.yr'); if (!b) return; touched = true; setPlaying(false); yi = +b.dataset.i; render(); });
  play.addEventListener('click', () => {
    if (playing) { touched = true; setPlaying(false); return; }
    unpin(); yi = 0; render(); setPlaying(true);
  });
  const again = () => { const open = pinned || hot; if (open && !tip.hidden) show(open); };
  addEventListener('resize', again); PS.docked.addEventListener('change', again);
  addEventListener('beforeprint', () => { $('tables').open = true; });

  // the same numbers as tables
  function table(node, head, rows) {
    const tr = el('tr'); [head, ...D.years].forEach(t => tr.append(el('th', '', t))); node.append(tr);
    rows.forEach(([label, vals, f, strong]) => { const r = el('tr', strong ? 'strong' : ''); r.append(el('th', '', label)); vals.forEach(v => r.append(el('td', '', f(v)))); node.append(r); });
  }
  for (const v of ['Revenue', 'Costs']) {
    const V = D.views[v];
    table($('table-' + v), 'Group', [...V.groups.map(g => [g.name, g.values, usd]), [v === 'Revenue' ? 'Total revenue' : 'Total costs', V.total, usd, true]]);
  }
  const K = D.kpi;
  table($('table-kpi'), 'Realistic case', [
    ['Active users (end of period)', K.users, int], ['Paying users (end of period)', K.paying, int], ['Paid merchants (end of period)', K.merchants, int],
    ['Revenue', D.views.Revenue.total, usd, true], ['Total costs', D.views.Costs.total, usd], ['EBITDA (operating profit)', K.ebitda, usd, true],
    ['EBITDA margin', K.margin, x => pct(x, 0)]]);

  build(); render();
  if (!still) setTimeout(() => { if (!touched) setPlaying(true); }, 600);
})();
