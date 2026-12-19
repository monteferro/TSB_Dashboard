// Mali kâr-zarar sayfası
TSB.mk = () => dash.params().mali_kim || 'sektor';
TSB.mkod = () => TSB.mk() === 'sektor' ? 9003 : TSB.sel();
TSB.qm = '';
const kisa = (s) => s.replace(/ (Anonim Türk Sigorta Şirketi|Sigorta AŞ|AŞ)$/, '');

document.querySelectorAll('.tsb [data-mk]').forEach((b) => b.addEventListener('click', () => dash.setParams({ mali_kim: b.dataset.mk })));
document.querySelectorAll('.tsb .msearch').forEach((i) => i.addEventListener('input', () => { TSB.qm = i.value.toLocaleLowerCase('tr'); dash.draw('mali_tbody'); }));
document.querySelectorAll('.tsb .mali-tbl').forEach((t) => t.addEventListener('click', (ev) => {
  const tr = ev.target.closest('tr[data-kod]');
  if (tr && tr.dataset.kod !== '9003') dash.setParams({ sirket: Number(tr.dataset.kod), mali_kim: 'secili' });
}));
dash.onData(() => {
  const mk = TSB.mk();
  document.querySelectorAll('.tsb [data-mk]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mk === mk)));
});

dash.draw('mali_ad', (el) => {
  const g = dash.data('mali');
  el.replaceChildren();
  const r = g.status === 'ok' ? g.data.find((x) => x.kod === TSB.mkod()) : null;
  if (!r) { el.textContent = '—'; return; }
  const s = document.createElement('span');
  s.dataset.source = 'mali'; s.dataset.field = 'sirket'; s.dataset.where = 'kod=' + r.kod;
  s.textContent = r.sirket; el.appendChild(s);
});

dash.draw('mali_kpi', (el) => {
  const g = dash.data('mali');
  el.replaceChildren(); el.classList.remove('neg');
  const r = g.status === 'ok' ? g.data.find((x) => x.kod === TSB.mkod()) : null;
  if (!r) { el.textContent = '—'; return; }
  const k = el.dataset.k, v = r[k];
  const s = document.createElement('span');
  s.dataset.source = 'mali'; s.dataset.field = k; s.dataset.where = 'kod=' + r.kod;
  s.textContent = /karlilik|orani|efektif/.test(k) ? TSB.pct(v) : TSB.mlr(v);
  if (TSB.isNum(v) && v < 0 && !/aktarilan|diger_yat_gider|vergi$/.test(k)) s.className = 'neg';
  el.appendChild(s);
});

// yatay, sıfırdan iki yöne bar
const dbar = (el, rows, o) => {
  el.replaceChildren();
  const W = Math.max(280, el.clientWidth), rowH = o.rowH || 22, top = 4, bottom = 24, H = top + bottom + rows.length * rowH;
  const svg = d3.select(el).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`).style('display', 'block').style('font-family', 'var(--font-anthropic-sans)');
  const left = Math.min(W * 0.42, TSB.measure(svg, rows.map(o.label)) + 10);
  const vw = TSB.measure(svg, rows.map((r) => TSB.mlr(o.value(r)))) + 8;
  const lo = Math.min(0, d3.min(rows, o.value)), hi = Math.max(0, d3.max(rows, o.value));
  const x = d3.scaleLinear([lo, hi || 1], [left + (lo < 0 ? vw : 0), W - (hi > 0 ? vw : 4)]).nice();
  const y = d3.scaleBand(rows.map(o.key), [top, H - bottom]).padding(0.25);
  const ax = svg.append('g').attr('transform', `translate(0,${H - bottom})`).call(d3.axisBottom(x).ticks(Math.max(2, Math.floor((W - left) / 80))).tickFormat((v) => TSB.f0(v)).tickSize(-(H - top - bottom)));
  TSB.axisStyle(ax); ax.select('.domain').remove();
  svg.append('line').attr('x1', x(0)).attr('x2', x(0)).attr('y1', top).attr('y2', H - bottom).style('stroke', 'var(--cds-chart-axis)');
  const tip = TSB.tip(el);
  const g = svg.append('g').selectAll('g').data(rows).join('g');
  g.append('text').attr('x', left - 8).attr('y', (r) => y(o.key(r)) + y.bandwidth() / 2).attr('dy', '0.35em').attr('text-anchor', 'end')
    .style('font-size', 'var(--cds-font-size-caption)').style('fill', 'var(--color-fg-muted)').text(o.label);
  g.append('rect').attr('x', (r) => x(Math.min(0, o.value(r)))).attr('y', (r) => y(o.key(r))).attr('height', y.bandwidth())
    .attr('width', (r) => Math.abs(x(o.value(r)) - x(0))).attr('rx', 3)
    .style('fill', (r) => o.value(r) < 0 ? 'var(--cds-chart-status-critical)' : dash.colors[0]).style('fill-opacity', 0.85);
  g.append('text').attr('x', (r) => o.value(r) < 0 ? x(o.value(r)) - 4 : x(o.value(r)) + 4).attr('text-anchor', (r) => o.value(r) < 0 ? 'end' : 'start')
    .attr('y', (r) => y(o.key(r)) + y.bandwidth() / 2).attr('dy', '0.35em')
    .style('font-size', 'var(--cds-font-size-caption)').style('fill', 'var(--color-fg)').style('font-variant-numeric', 'tabular-nums').text((r) => TSB.mlr(o.value(r)));
  g.append('rect').attr('x', 0).attr('width', W).attr('y', (r) => y(o.key(r))).attr('height', y.bandwidth()).style('fill', 'transparent')
    .on('mousemove', (ev, r) => tip.show(ev, o.label(r), o.lines(r))).on('mouseleave', tip.hide);
};

dash.draw('mali_waterfall', (el) => {
  const g = dash.data('mali');
  el.replaceChildren();
  const r = g.status === 'ok' ? g.data.find((x) => x.kod === TSB.mkod()) : null;
  if (!r) return;
  const steps = [
    { ad: 'Teknik kâr', v: r.teknik_kar, tot: true },
    { ad: 'Yatırım gelirleri', v: r.yatirim_gelir },
    { ad: 'Teknik bölüme aktarılan', v: r.aktarilan },
    { ad: 'Diğer yatırım giderleri', v: r.diger_yat_gider },
    { ad: 'Diğer faaliyet gelir/gider', v: r.diger_faaliyet },
    { ad: 'Vergi öncesi kâr', v: r.vergi_oncesi, tot: true },
    { ad: 'Vergi', v: r.vergi },
    { ad: 'Net kâr', v: r.net_kar, tot: true },
  ];
  let run = 0;
  steps.forEach((s) => { if (s.tot) { s.a = 0; s.b = s.v; run = s.v; } else { s.a = run; s.b = run + s.v; run = s.b; } });
  const W = Math.max(280, el.clientWidth), rowH = 30, top = 4, bottom = 24, H = top + bottom + steps.length * rowH;
  const svg = d3.select(el).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`).style('display', 'block').style('font-family', 'var(--font-anthropic-sans)');
  const left = Math.min(W * 0.42, TSB.measure(svg, steps.map((s) => s.ad)) + 10);
  const vw = TSB.measure(svg, steps.map((s) => TSB.mlr(s.v))) + 10;
  const lo = Math.min(0, d3.min(steps, (s) => Math.min(s.a, s.b))), hi = Math.max(0, d3.max(steps, (s) => Math.max(s.a, s.b)));
  const x = d3.scaleLinear([lo, hi || 1], [left + (lo < 0 ? vw : 0), W - vw]).nice();
  const y = d3.scaleBand(steps.map((s) => s.ad), [top, H - bottom]).padding(0.3);
  const ax = svg.append('g').attr('transform', `translate(0,${H - bottom})`).call(d3.axisBottom(x).ticks(Math.max(2, Math.floor((W - left) / 80))).tickFormat((v) => TSB.f0(v)).tickSize(-(H - top - bottom)));
  TSB.axisStyle(ax); ax.select('.domain').remove();
  svg.append('line').attr('x1', x(0)).attr('x2', x(0)).attr('y1', top).attr('y2', H - bottom).style('stroke', 'var(--cds-chart-axis)');
  steps.forEach((s, i) => {
    if (i === steps.length - 1) return;
    const n = steps[i + 1];
    svg.append('line').attr('x1', x(s.b)).attr('x2', x(s.b)).attr('y1', y(s.ad) + y.bandwidth()).attr('y2', y(n.ad))
      .style('stroke', 'var(--cds-chart-reference)').style('stroke-dasharray', '2 2');
  });
  const tip = TSB.tip(el);
  const gg = svg.append('g').selectAll('g').data(steps).join('g');
  gg.append('text').attr('x', left - 8).attr('y', (s) => y(s.ad) + y.bandwidth() / 2).attr('dy', '0.35em').attr('text-anchor', 'end')
    .style('font-size', 'var(--cds-font-size-caption)').style('fill', (s) => s.tot ? 'var(--color-fg)' : 'var(--color-fg-muted)').style('font-weight', (s) => s.tot ? 600 : 400).text((s) => s.ad);
  gg.append('rect').attr('x', (s) => x(Math.min(s.a, s.b))).attr('width', (s) => Math.max(1, Math.abs(x(s.b) - x(s.a)))).attr('y', (s) => y(s.ad)).attr('height', y.bandwidth()).attr('rx', 3)
    .style('fill', (s) => s.tot ? 'var(--color-fg-muted)' : (s.v < 0 ? 'var(--cds-chart-status-critical)' : dash.colors[0])).style('fill-opacity', (s) => s.tot ? 0.55 : 0.85);
  gg.append('text').attr('x', (s) => x(Math.max(s.a, s.b)) + 4).attr('y', (s) => y(s.ad) + y.bandwidth() / 2).attr('dy', '0.35em')
    .style('font-size', 'var(--cds-font-size-caption)').style('fill', 'var(--color-fg)').style('font-variant-numeric', 'tabular-nums').text((s) => TSB.mlr(s.v));
  gg.append('rect').attr('x', 0).attr('width', W).attr('y', (s) => y(s.ad)).attr('height', y.bandwidth()).style('fill', 'transparent')
    .on('mousemove', (ev, s) => tip.show(ev, s.ad, [`${TSB.mlr(s.v)} mlr TL`, s.tot ? 'Ara toplam' : `Kümülatif: ${TSB.mlr(s.b)} mlr TL`])).on('mouseleave', tip.hide);
});

const kalemDraw = (grp, sortAbs) => (el) => {
  const g = dash.data('mali_kalem');
  if (g.status !== 'ok') { el.replaceChildren(); return; }
  const kod = TSB.mkod();
  let rows = g.data.filter((r) => r.kod === kod && grp.includes(r.grup) && r.tutar !== 0);
  rows = rows.sort((a, b) => sortAbs ? Math.abs(b.tutar) - Math.abs(a.tutar) : b.tutar - a.tutar);
  if (!rows.length) { el.replaceChildren(); return; }
  const tot = d3.sum(rows, (r) => r.tutar);
  dbar(el, rows, { key: (r) => String(r.hesap), label: (r) => r.kalem, value: (r) => r.tutar,
    lines: (r) => [`${TSB.mlr(r.tutar)} mlr TL`, `Hesap ${r.hesap}`, `Grup içi pay: ${TSB.pct(r.tutar / tot)}`] });
};
dash.draw('mali_kalem_chart', kalemDraw(['Yatırım geliri', 'Yatırım gideri'], false));
dash.draw('mali_fin_chart', kalemDraw(['Finansal yatırım geliri kaynağı'], false));
dash.draw('mali_df_chart', kalemDraw(['Diğer faaliyet'], false));

dash.draw('mali_sirket_chart', (el) => {
  const g = dash.data('mali');
  el.replaceChildren();
  if (g.status !== 'ok') return;
  const sel = TSB.sel();
  const all = g.data.filter((r) => r.kod !== 9003).sort((a, b) => b.vergi_oncesi - a.vergi_oncesi);
  const rows = all.slice(0, 15);
  const s = all.find((r) => r.kod === sel);
  if (s && !rows.includes(s)) rows.push(s);
  const W = Math.max(280, el.clientWidth), rowH = 28, top = 22, bottom = 24, H = top + bottom + rows.length * rowH;
  const svg = d3.select(el).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`).style('display', 'block').style('font-family', 'var(--font-anthropic-sans)');
  const left = Math.min(W * 0.4, TSB.measure(svg, rows.map((r) => kisa(r.sirket))) + 10);
  const vals = rows.flatMap((r) => [r.teknik_kar, r.mali_kar]);
  const vw = TSB.measure(svg, vals.map(TSB.mlr)) + 8;
  const lo = Math.min(0, d3.min(vals)), hi = Math.max(0, d3.max(vals));
  const x = d3.scaleLinear([lo, hi || 1], [left + (lo < 0 ? vw : 0), W - vw]).nice();
  const y = d3.scaleBand(rows.map((r) => String(r.kod)), [top, H - bottom]).padding(0.2);
  const sub = d3.scaleBand(['teknik_kar', 'mali_kar'], [0, y.bandwidth()]).padding(0.1);
  const ax = svg.append('g').attr('transform', `translate(0,${H - bottom})`).call(d3.axisBottom(x).ticks(Math.max(2, Math.floor((W - left) / 80))).tickFormat((v) => TSB.f0(v)).tickSize(-(H - top - bottom)));
  TSB.axisStyle(ax); ax.select('.domain').remove();
  svg.append('line').attr('x1', x(0)).attr('x2', x(0)).attr('y1', top).attr('y2', H - bottom).style('stroke', 'var(--cds-chart-axis)');
  const leg = [['teknik_kar', 'Teknik kâr', dash.colors[0]], ['mali_kar', 'Mali kâr', dash.colors[1]]];
  let lx = left;
  leg.forEach(([, ad, c]) => {
    svg.append('rect').attr('x', lx).attr('y', 4).attr('width', 10).attr('height', 10).attr('rx', 2).style('fill', c);
    const t = svg.append('text').attr('x', lx + 14).attr('y', 9).attr('dy', '0.35em').style('font-size', 'var(--cds-font-size-caption)').style('fill', 'var(--color-fg-muted)').text(ad);
    lx += 14 + t.node().getComputedTextLength() + 16;
  });
  const tip = TSB.tip(el);
  const gg = svg.append('g').selectAll('g').data(rows).join('g').attr('transform', (r) => `translate(0,${y(String(r.kod))})`);
  gg.append('text').attr('x', left - 8).attr('y', y.bandwidth() / 2).attr('dy', '0.35em').attr('text-anchor', 'end')
    .style('font-size', 'var(--cds-font-size-caption)').style('fill', (r) => r.kod === sel ? 'var(--color-fg)' : 'var(--color-fg-muted)').style('font-weight', (r) => r.kod === sel ? 600 : 400).text((r) => kisa(r.sirket));
  leg.forEach(([k, , c]) => {
    gg.append('rect').attr('x', (r) => x(Math.min(0, r[k]))).attr('width', (r) => Math.abs(x(r[k]) - x(0))).attr('y', sub(k)).attr('height', sub.bandwidth()).attr('rx', 2).style('fill', c);
    gg.append('text').attr('x', (r) => r[k] < 0 ? x(r[k]) - 3 : x(r[k]) + 3).attr('text-anchor', (r) => r[k] < 0 ? 'end' : 'start').attr('y', sub(k) + sub.bandwidth() / 2).attr('dy', '0.35em')
      .style('font-size', '10px').style('fill', 'var(--color-fg-muted)').style('font-variant-numeric', 'tabular-nums').text((r) => TSB.mlr(r[k]));
  });
  gg.append('rect').attr('x', 0).attr('width', W).attr('y', 0).attr('height', y.bandwidth()).style('fill', 'transparent')
    .on('mousemove', (ev, r) => tip.show(ev, r.sirket, [`Teknik kâr: ${TSB.mlr(r.teknik_kar)} mlr TL`, `Mali kâr: ${TSB.mlr(r.mali_kar)} mlr TL`, `Vergi öncesi: ${TSB.mlr(r.vergi_oncesi)} mlr TL`, `Net kâr: ${TSB.mlr(r.net_kar)} mlr TL`])).on('mouseleave', tip.hide);
});

dash.draw('mali_tbody', (tb) => {
  const g = dash.data('mali');
  tb.replaceChildren();
  if (g.status !== 'ok') return;
  const sel = TSB.sel(), q = TSB.qm;
  const c = (tr, text, cls) => { const td = document.createElement('td'); td.textContent = text; if (cls) td.className = cls; tr.appendChild(td); };
  const main = g.data.filter((r) => r.kod !== 9003 && (!q || r.sirket.toLocaleLowerCase('tr').includes(q))).sort(TSB.sorter('mali'));
  const tot = g.data.filter((r) => r.kod === 9003);
  [...main, ...tot].forEach((r) => {
    const tr = document.createElement('tr');
    tr.dataset.key = String(r.kod); tr.dataset.kod = String(r.kod);
    if (r.kod === 9003) tr.className = 'tot'; else { tr.style.cursor = 'pointer'; if (r.kod === sel) tr.className = 'sel'; }
    const n = (v, cls) => c(tr, TSB.mlr(v), (cls || '') + (v < 0 ? ' neg' : ''));
    c(tr, r.sirket, 'l');
    n(r.prim, 'opt'); n(r.teknik_kar); n(r.yatirim_gelir, 'opt');
    c(tr, TSB.mlr(r.aktarilan), 'opt'); c(tr, TSB.mlr(r.diger_yat_gider), 'opt'); n(r.diger_faaliyet, 'opt');
    n(r.mali_kar); c(tr, TSB.pct(r.mali_karlilik), r.mali_karlilik < 0 ? 'neg' : '');
    n(r.vergi_oncesi); c(tr, TSB.mlr(r.vergi), 'opt'); n(r.net_kar);
    c(tr, TSB.pct(r.efektif_vergi), 'opt'); c(tr, TSB.pct(r.aktarim_orani), 'opt');
    tb.appendChild(tr);
  });
});
