'use strict';
// ============================================================
//  RELATÓRIO DA COLÔNIA: dados acumulados desde a fundação
//  (ou desde quando o registro começou, em saves antigos)
// ============================================================
const REPORT_IC = {
  temp: '<path d="M10 14.5V5a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0z"/><path d="M12 17.5V11"/>',
  drop: '<path d="M12 3.5c-3 4.8-6.5 8.4-6.5 12a6.5 6.5 0 0 0 13 0c0-3.6-3.5-7.2-6.5-12z"/>',
  sky: '<path d="M7 17h10a3.8 3.8 0 0 0 .5-7.6A5.4 5.4 0 0 0 7 10.7a3.2 3.2 0 0 0 0 6.3z"/>',
  shield: '<path d="M12 3.5 19 6v5.5c0 4.3-3 7.6-7 9-4-1.4-7-4.7-7-9V6z"/>',
  swords: '<path d="M4 4l9 9M4 4h3.5M4 4v3.5M20 4l-9 9M20 4h-3.5M20 4v3.5M8 16l-3 3M16 16l3 3M10.5 14.5l-2 2M13.5 14.5l2 2"/>',
  wing: '<path d="M4 18c4-1 8-5 10-11 1 4 0 8-3 11M14 7c2 2 5 2 6.5 1-1 3-3.5 5-6.5 5"/>',
  sprout: '<path d="M12 21v-8M12 13c0-4-3-6-7-6 0 4 3 6 7 6zM12 11c0-3.5 2.5-5.5 6.5-5.5 0 3.5-2.5 5.5-6.5 5.5z"/>',
  storm: '<path d="M7 15h10a3.8 3.8 0 0 0 .5-7.6A5.4 5.4 0 0 0 7 8.7a3.2 3.2 0 0 0 0 6.3zM12.5 15l-2 3.5h3l-2 3"/>',
  branch: '<path d="M3 17l18-6M9 15l-2-5M14 13.3l2.5-5M17.5 12.2l2 3"/>',
  heart: '<path d="M12 20s-7-4.3-7-9.5A4 4 0 0 1 12 8a4 4 0 0 1 7 2.5C19 15.7 12 20 12 20z"/>',
  book: '<path d="M4 5.5A2 2 0 0 1 6 4h13v14H6a2 2 0 0 0-2 2zM4 20V5.5M8 8h7"/>',
  layers: '<path d="M12 4 3 9l9 5 9-5zM3 14l9 5 9-5"/>',
  rescue: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="3"/><path d="M6.7 6.7l3.2 3.2M14.1 14.1l3.2 3.2M17.3 6.7l-3.2 3.2M9.9 14.1l-3.2 3.2"/>',
  season: '<circle cx="12" cy="12" r="8"/><path d="M12 4v16M4 12h16"/>',
};
const ric = k => `<svg class="ric" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${REPORT_IC[k]}</svg>`;
const SEASON_IC = {
  primavera: '<circle cx="12" cy="11" r="2"/><path d="M12 9c-1.6-2.4-1-4.6 0-5.6 1 1 1.6 3.2 0 5.6ZM13.9 10.4c1.2-2.6 3.3-3.4 4.7-3-.1 1.4-1.8 3-4.7 3ZM13.2 12.8c2.7.6 3.8 2.6 3.6 4-1.4.3-3.3-.9-3.6-4ZM10.8 12.8c-.3 3.1-2.2 4.3-3.6 4-.2-1.4.9-3.4 3.6-4ZM10.1 10.4c-2.9 0-4.6-1.6-4.7-3 1.4-.4 3.5.4 4.7 3ZM12 13.2V21M12 18c1.6-1.6 3.4-1.8 4.6-1.2"/>',
  verao: '<circle cx="12" cy="9.5" r="3.6"/><path d="M12 2.2v1.8M5.2 9.5H3.4M20.6 9.5h-1.8M6.9 4.4l1.3 1.3M17.1 4.4l-1.3 1.3M4 16.2c1.6-1.2 3.2-1.2 4.8 0s3.2 1.2 4.8 0 3.2-1.2 4.8 0M6 20c1.4-1 2.8-1 4.2 0s2.8 1 4.2 0"/>',
  outono: '<path d="M12 21v-5M12 16c-5 0-8-3.5-8-8 3 0 5 1 6 3 0-3 1-5.5 2-7 1 1.5 2 4 2 7 1-2 3-3 6-3 0 4.5-3 8-8 8z"/>',
  inverno: '<path d="M4 9h10.5a2.5 2.5 0 1 0-2.5-2.5M3 13h15a3 3 0 1 1-3 3M5 17h6"/>',
};
const seasonSvg = id => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SEASON_IC[id]}</svg>`;

const DEATH_LABEL = { velhice: 'Velhice', fome: 'Fome', 'pássaro': 'Pássaros', luta: 'Combate', correicao:'Formigas-correição', ataque:'Ataques inimigos', aranha: 'Aranhas', 'formiga-leão': 'Formiga-leão', alagamento: 'Alagamento (cria)', outras: 'Outras causas' };

function popChartSvg(hist) {
  const pts = hist.slice();
  const today = Math.floor(colony.time / DAY) + 1;
  if (!pts.length || pts[pts.length - 1][0] !== today) pts.push([today, ants.length, brood.length]);
  else pts[pts.length - 1] = [today, ants.length, brood.length];
  if (pts.length < 2) return `<p class="rp-empty">O gráfico aparece a partir do segundo dia registrado.</p>`;
  const W = 320, H = 96, pad = 4;
  const d0 = pts[0][0], d1 = pts[pts.length - 1][0], max = Math.max(4, ...pts.map(p => p[1]));
  const X = d => pad + (d - d0) / Math.max(1, d1 - d0) * (W - pad * 2), Y = v => H - pad - v / max * (H - pad * 2 - 8);
  const line = pts.map((p, k) => `${k ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join('');
  const broodL = pts.map((p, k) => `${k ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[2] || 0).toFixed(1)}`).join('');
  const last = pts[pts.length - 1];
  return `<svg class="rp-chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="População de formigas por dia">
    <line x1="${pad}" x2="${W - pad}" y1="${Y(max)}" y2="${Y(max)}" class="grid"/><line x1="${pad}" x2="${W - pad}" y1="${Y(max / 2)}" y2="${Y(max / 2)}" class="grid"/>
    <path d="${line}L${X(d1)} ${H - pad}L${X(d0)} ${H - pad}Z" class="area"/>
    <path d="${broodL}" class="brood"/><path d="${line}" class="pop"/>
    <circle cx="${X(last[0])}" cy="${Y(last[1])}" r="3" class="dot"/></svg>
    <div class="rp-axis"><span>dia ${d0}</span><span><i class="k pop"></i>formigas <i class="k brood"></i>cria · máx. ${max}</span><span>dia ${d1}</span></div>`;
}

function openReport() {
  ECO.ensureStats();
  const st = colony.stats, snap = ECO.snapshot(), s = snap.season;
  const day = Math.floor(colony.time / DAY) + 1;
  const cnt = { min: 0, med: 0, sol: 0 }; for (const a of ants) if (cnt[a.caste] !== undefined) cnt[a.caste]++;
  const bc = { egg: 0, larva: 0, pupa: 0 }; for (const b of brood) bc[b.type] = (bc[b.type] || 0) + 1;
  const deaths = Object.entries(st.deathsBy).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  const tracked = deaths.reduce((t, [k, n]) => t + (k === 'alagamento' ? 0 : n), 0);
  const untracked = Math.max(0, (colony.deaths || 0) - tracked);
  if (untracked) deaths.push(['_antes', untracked]);
  const dmax = Math.max(1, ...deaths.map(d => d[1]));
  const nextName = snap.next.name.toLowerCase(), dl = Math.max(0, snap.daysLeft);
  const left = dl < 1 ? `${snap.next.art === 'da' ? 'a' : 'o'} ${nextName} chega hoje` : `${Math.ceil(dl)} dia${Math.ceil(dl) > 1 ? 's' : ''} para ${snap.next.art === 'da' ? 'a' : 'o'} ${nextName}`;
  const card = (ic, label, val, sub = '') => `<div class="rp-stat">${ric(ic)}<b>${val}</b><span>${label}</span>${sub ? `<small>${sub}</small>` : ''}</div>`;
  const pill = (label, val) => `<div class="rp-pill"><b>${val}</b><span>${label}</span></div>`;
  const nf = n => Math.round(n).toLocaleString('pt-BR');
  const logRows = colony.log.slice(-14).reverse().map(([d, txt]) => `<li><span>Dia ${d}</span>${esc(txt.charAt(0).toUpperCase() + txt.slice(1))}.</li>`).join('');
  const {n:found,total:totalF}=diaryProgress();
  openModal(`<div class="report">
    <header class="rp-head">
      <div><h2>Relatório da colônia</h2><p>${esc(SLOTS.nameOf())} · dia ${day} · ${snap.year}º ano</p></div>
      <button class="mini" id="mClose" aria-label="Fechar">${mi('close')}</button>
    </header>
    <section class="rp-season s-${s.id}">
      <span class="rp-sic">${seasonSvg(s.id)}</span>
      <div class="rp-sinfo"><b>${s.name}</b><small>${left}</small><div class="rp-bar"><i style="width:${Math.round(snap.frac * 100)}%"></i></div></div>
      <div class="rp-climate">
        <span>${ric('temp')}${Math.round(snap.temp)}°C</span><span>${ric('drop')}${Math.round(colony.moist)}%</span><span>${ric('sky')}${snap.weather}</span>
      </div>
    </section>
    <h3>População</h3>
    <section class="rp-pop">
      <div class="rp-big"><b>${ants.length}</b><span>formigas vivas</span></div>
      <div class="rp-pills">${pill('operárias', cnt.min + cnt.med)}${pill('soldados', cnt.sol)}${pill('ovos', bc.egg)}${pill('larvas', bc.larva)}${pill('pupas', bc.pupa)}</div>
      <div class="rp-pills rp-pills-2">${pill('nascimentos', nf(colony.born || 0))}${pill('mortes', nf(colony.deaths || 0))}${pill('maior população', nf(st.peakPop))}${pill('gerações', st.generations)}</div>
    </section>
    <section class="rp-card">${popChartSvg(colony.popHist)}</section>
    ${(st.offlineAttacks||0)>0?`<h3>Durante sua ausência</h3><section class="rp-card"><div class="rp-pills rp-pills-2">${pill('ataques',nf(st.offlineAttacks))}${pill('baixas em ataques',nf(st.offlineAttackLosses||0))}</div></section>`:''}
    ${deaths.length ? `<h3>Causas de morte</h3><section class="rp-card rp-deaths">${deaths.map(([k, n]) => `<div class="rp-drow"><span>${k === '_antes' ? 'Antes do registro' : DEATH_LABEL[k] || k}</span><div class="rp-dbar"><i style="width:${Math.max(4, n / dmax * 100)}%"></i></div><b>${n}</b></div>`).join('')}</section>` : ''}
    <h3>Histórico</h3>
    <section class="rp-grid">
      ${card('shield', 'predadores afastados', nf((colony.birdsScared || 0) + st.repelled))}
      ${card('swords', 'invasões enfrentadas', nf(Math.max(st.raids, colony.raidsWon || 0)), colony.raidsWon ? `${colony.raidsWon} vencidas` : '')}
      ${card('wing', 'revoadas', nf(colony.revoadas || 0))}
      ${card('sprout', 'plantas cultivadas', nf(st.plantsPlanted + st.sprouts), st.sprouts ? `${st.sprouts} espontâneas` : '')}
      ${card('storm', 'eventos naturais', nf(st.events))}
      ${card('branch', 'obstáculos removidos', nf(st.obstacles))}
      ${card('heart', 'recuperações', nf(st.recoveries), st.rescued ? `${st.rescued} resgatadas` : '')}
      ${card('book', 'descobertas', `${found}/${totalF}`)}
    </section>
    <h3>Acontecimentos recentes</h3>
    <section class="rp-card">${logRows ? `<ul class="rp-log">${logRows}</ul>` : '<p class="rp-empty">Os próximos acontecimentos aparecem aqui.</p>'}</section>
    ${st.since > 1 ? `<p class="small-note">Os números de história detalhada são registrados desde o dia ${st.since}; nascimentos, mortes e revoadas vêm desde a fundação.</p>` : ''}
  </div>`, () => { $('sheet').classList.add('rp-sheet'); $('mClose').onclick = closeModal; });
}
