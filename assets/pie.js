// Pie: four equal slices, one for each measure. A slice's area is its value as a share of its own Year 5 value,
// so each one swells towards the dashed ring as the years advance. The chart plays by itself from Year 1 to Year 5.
(() => {
  const { rows, int, usd, el } = PS;
  // one quarter of the circle each, clockwise from the top left; angles in degrees from the positive x axis, y down
  const SLICES = { users: { name: 'Active users', a0: 180, money: false }, revenue: { name: 'Revenue', a0: 270, money: true },
                   costs: { name: 'Total costs', a0: 0, money: true }, merchants: { name: 'Paid merchants', a0: 90, money: false } };
  const KEYS = Object.keys(SLICES), LAST = rows.length - 1, R = 178, C = 200;
  const fmt = (k, v) => SLICES[k].money ? usd(v) : int(v);
  const $ = id => document.getElementById(id);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const years = $('years'), stage = $('stage'), tip = $('tip'), play = $('play'), host = $('host');
  rows.forEach((r, i) => { const b = el('button', 'pill yr', r.year); b.type = 'button'; b.dataset.i = i; years.append(b); });
  PS.table($('table'));

  let cur = 0, shown = Object.fromEntries(KEYS.map(k => [k, rows[0][k]])), tween = null, playing = !still, hold = false, timer = 0, hot = null;

  function draw() {
    for (const k of KEYS) {
      const r = R * Math.sqrt(Math.max(0, shown[k]) / rows[LAST][k]), a0 = SLICES[k].a0 * Math.PI / 180, a1 = a0 + Math.PI / 2;
      const p = a => (C + r * Math.cos(a)).toFixed(2) + ' ' + (C + r * Math.sin(a)).toFixed(2);
      document.querySelector('.w[data-k="' + k + '"]').setAttribute('d', 'M' + C + ' ' + C + 'L' + p(a0) + 'A' + r.toFixed(2) + ' ' + r.toFixed(2) + ' 0 0 1 ' + p(a1) + 'Z');
      $('v-' + k).textContent = fmt(k, shown[k]);
    }
    $('ebitda').textContent = 'EBITDA ' + usd(Math.round(shown.revenue) - Math.round(shown.costs));
  }
  function frame(now) {
    if (!tween) return;
    const t = Math.min(1, (now - tween.t0) / tween.ms), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    for (const k of KEYS) shown[k] = tween.from[k] + (rows[cur][k] - tween.from[k]) * e;
    draw();
    if (t < 1) requestAnimationFrame(frame); else tween = null;
  }
  function go(i, instant) {
    cur = i; document.documentElement.dataset.year = i + 1;
    years.querySelectorAll('.yr').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.i === i)));
    $('period').textContent = rows[i].period;
    for (const k of KEYS) {
      $('g-' + k).textContent = i === 0 ? '\u00a0' : (rows[i][k] / rows[0][k]).toFixed(1) + '× Year 1';
      document.querySelector('.w[data-k="' + k + '"]').setAttribute('aria-label', SLICES[k].name + ', ' + rows[i].year + ': ' + fmt(k, rows[i][k]));
    }
    if (instant || still) { tween = null; for (const k of KEYS) shown[k] = rows[i][k]; draw(); }
    else { const running = !!tween; tween = { from: { ...shown }, t0: performance.now(), ms: 800 }; if (!running) requestAnimationFrame(frame); }
    if (hot) card(hot);
    schedule();
  }
  function schedule() {
    clearTimeout(timer);
    if (playing && !hold) timer = setTimeout(() => go(cur === LAST ? 0 : cur + 1), cur === LAST ? 3800 : 2000);
  }
  function setPlaying(on) {
    playing = on; play.textContent = on ? 'Pause' : 'Play'; play.setAttribute('aria-label', on ? 'Pause the animation' : 'Play the animation'); schedule();
  }

  // the card for one slice
  function card(k, x, y) {
    const r = rows[cur], s = SLICES[k]; tip.textContent = '';
    tip.append(el('p', 'tn', s.name + ' · ' + r.year), el('p', 'tv', fmt(k, r[k])), el('p', 'tl', Math.round(r[k] / rows[LAST][k] * 100) + '% of its Year 5 level'));
    if (cur > 0) tip.append(el('p', 'tl', (r[k] / rows[0][k]).toFixed(1) + '× its Year 1 value'));
    tip.hidden = false;
    if (x == null) { const b = document.querySelector('.w[data-k="' + k + '"]').getBoundingClientRect(); x = b.left + b.width / 2; y = b.top + b.height / 2; }
    PS.place(tip, host, x, y);
  }
  function focusOn(k, x, y, withCard) {
    hot = withCard ? k : null; hold = true; clearTimeout(timer);
    stage.classList.add('focus');
    stage.querySelectorAll('.w, .m').forEach(e => e.classList.toggle('on', e.dataset.k === k));
    if (withCard) card(k, x, y); else tip.hidden = true;
  }
  function release() {
    if (!hold) return; hot = null; hold = false; tip.hidden = true;
    stage.classList.remove('focus'); stage.querySelectorAll('.on').forEach(e => e.classList.remove('on')); schedule();
  }
  stage.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const w = e.target.closest('.w'), m = e.target.closest('.m');
    if (w) focusOn(w.dataset.k, e.clientX, e.clientY, true); else if (m) focusOn(m.dataset.k, null, null, false); else release();
  });
  stage.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') release(); });
  document.addEventListener('pointerdown', e => { const w = e.target.closest('.w'); if (w) focusOn(w.dataset.k, e.clientX, e.clientY, true); else release(); });
  stage.addEventListener('focusin', e => { const w = e.target.closest('.w'); if (w) focusOn(w.dataset.k, null, null, true); });
  stage.addEventListener('focusout', release);
  years.addEventListener('click', e => { const b = e.target.closest('.yr'); if (b) { setPlaying(false); go(+b.dataset.i); } });
  play.addEventListener('click', () => { const on = !playing; setPlaying(on); if (on && cur === LAST) go(0); });
  addEventListener('keydown', e => {
    if (e.key === 'Escape') { release(); return; }
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    setPlaying(false); go(Math.max(0, Math.min(LAST, cur + (e.key === 'ArrowRight' ? 1 : -1)))); e.preventDefault();
  });
  // pie.html#year-3 opens paused on that year
  const fromHash = () => { const m = /^#year-([1-5])$/.exec(location.hash); if (m) { setPlaying(false); go(+m[1] - 1, true); return true; } return false; };
  addEventListener('hashchange', fromHash);
  const again = () => { if (hot) card(hot); };
  addEventListener('resize', again); PS.docked.addEventListener('change', again);
  // a hidden tab gets no animation frames, so settle on the right year when it comes back
  document.addEventListener('visibilitychange', () => { if (!document.hidden && tween) { tween = null; for (const k of KEYS) shown[k] = rows[cur][k]; draw(); } });
  if (!playing) setPlaying(false);
  if (!fromHash()) go(0, true);
})();
