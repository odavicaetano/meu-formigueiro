'use strict';
// ============================================================
//  PDF DO FORMIGUEIRO: álbum, relatório ou livro completo
//  Cada página é desenhada num canvas A4 (150 dpi) com a arte do jogo
//  e juntada num PDF pelo jsPDF (carregado só na hora de exportar).
// ============================================================
(() => {
  const W = 1240, H = 1754, M = 96; // A4 em 150 dpi; margem
  const SERIF = 'Georgia, "Noto Serif", "Palatino Linotype", serif';
  const SANS = '"Trebuchet MS", "Segoe UI", Roboto, system-ui, sans-serif';
  const DISPLAY = '"Archivo Black", ' + SANS;
  const TEMAS = {
    terra: { nome: 'Terra', papel: '#f6ead2', papel2: '#e8d4ae', tinta: '#3a2616', tinta2: '#7a5a3a', destaque: '#b5532c', escuro: '#5b3a1e', capaA: '#f6dca4', capaB: '#c3925a', capaTxt: '#3f2614', ouro: '#e2a93b' },
    floresta: { nome: 'Floresta', papel: '#f2f3e3', papel2: '#dbe4c3', tinta: '#22341f', tinta2: '#4f6744', destaque: '#3f7f3a', escuro: '#2c4626', capaA: '#e3edbf', capaB: '#7da35b', capaTxt: '#1f331b', ouro: '#d9b443' },
    noite: { nome: 'Noite', papel: '#f4f0e5', papel2: '#e1dac6', tinta: '#1f2638', tinta2: '#4d5670', destaque: '#b88a24', escuro: '#18213a', capaA: '#34477a', capaB: '#0e1428', capaTxt: '#fbf2d8', ouro: '#f0c75a', noite: true },
    kraft: { nome: 'Kraft', papel: '#e6d1aa', papel2: '#d2b688', tinta: '#3b2a18', tinta2: '#6d5233', destaque: '#9b3d2a', escuro: '#5e4128', capaA: '#efd9ae', capaB: '#a8814f', capaTxt: '#3b2716', ouro: '#c98f2c' }
  };
  const TIPOS = {
    album: { nome: 'Álbum', kicker: 'ÁLBUM DO FORMIGUEIRO', secoes: ['capa', 'dedicatoria', 'sumario', 'ficha', 'fotos', 'diario', 'colecao', 'visitantes', 'acompanhadas', 'contracapa'] },
    relatorio: { nome: 'Relatório', kicker: 'RELATÓRIO DA COLÔNIA', secoes: ['capa', 'sumario', 'ficha', 'populacao', 'historico', 'acompanhadas', 'linha', 'colecao', 'contracapa'] },
    livro: { nome: 'Livro completo', kicker: 'O LIVRO DA COLÔNIA', secoes: ['capa', 'dedicatoria', 'sumario', 'ficha', 'populacao', 'historico', 'fotos', 'diario', 'linha', 'colecao', 'visitantes', 'acompanhadas', 'contracapa'] }
  };
  const NOMES_SEC = { capa: 'Capa', dedicatoria: 'Dedicatória', sumario: 'Sumário', ficha: 'A colônia em números', populacao: 'População', historico: 'Conquistas e perigos', fotos: 'Fotografias', diario: 'Diário', linha: 'Linha do tempo', colecao: 'Coleção do subsolo', visitantes: 'Visitantes', acompanhadas: 'Formigas de destaque', contracapa: 'Contracapa' };
  const nf = n => Math.round(n || 0).toLocaleString('pt-BR');
  const dia = () => Math.floor((colony.time || 0) / DAY) + 1;

  // ---------------- recursos ----------------
  const imgs = {};
  function carregarImg(src) { return new Promise(ok => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; }); }
  async function recursos() {
    if (!imgs.formiga) imgs.formiga = await carregarImg('assets/pdf/formiga-folha.webp');
    if (!imgs.paisagem) imgs.paisagem = await carregarImg('assets/pdf/paisagem.webp');
    try { await Promise.all([document.fonts.load('80px "Archivo Black"'), document.fonts.load('italic 40px Georgia'), document.fonts.load('bold 40px Georgia')]); } catch (_) { }
  }
  let jsPDFPromessa = null;
  function carregarJsPDF() {
    if (window.jspdf?.jsPDF) return Promise.resolve(window.jspdf.jsPDF);
    if (!jsPDFPromessa) jsPDFPromessa = new Promise((ok, err) => { const s = document.createElement('script'); s.src = 'assets/vendor/jspdf.umd.min.js'; s.onload = () => ok(window.jspdf.jsPDF); s.onerror = () => { jsPDFPromessa = null; err(new Error('jsPDF')); }; document.head.append(s); });
    return jsPDFPromessa;
  }
  const svgCache = new Map();
  function svgImg(markup, cor) {
    const k = markup + cor; if (svgCache.has(k)) return svgCache.get(k);
    const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96" fill="none" stroke="${cor}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${markup}</svg>`);
    const p = carregarImg(src); svgCache.set(k, p); return p;
  }

  // ---------------- utilidades de desenho ----------------
  function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
  function linhas(g, txt, maxW) {
    const out = []; for (const par of String(txt || '').split('\n')) {
      let l = ''; for (const w of par.split(/\s+/)) { if (!w) continue; const t = l ? l + ' ' + w : w; if (g.measureText(t).width > maxW && l) { out.push(l); l = w; } else l = t; }
      out.push(l);
    } return out;
  }
  function texto(g, txt, x, y, maxW, lh, max = 99) {
    const ls = linhas(g, txt, maxW); const cut = ls.length > max; const vis = ls.slice(0, max);
    if (cut) { let u = vis[max - 1]; while (u && g.measureText(u + '…').width > maxW) u = u.slice(0, -1); vis[max - 1] = u + '…'; }
    vis.forEach((l, k) => g.fillText(l, x, y + k * lh)); return vis.length * lh;
  }
  function ajustar(g, txt, font, maxW, tam, min) { let t = tam; for (; t > min; t -= 2) { g.font = font.replace('#', t); if (g.measureText(txt).width <= maxW) break; } return t; }
  function espaco(g, txt, x, y, esp, alinhar = 'left') {
    const chars = [...txt]; let w = chars.reduce((s, c) => s + g.measureText(c).width, 0) + esp * (chars.length - 1);
    let cx0 = alinhar === 'center' ? x - w / 2 : alinhar === 'right' ? x - w : x; const al = g.textAlign; g.textAlign = 'left';
    for (const c of chars) { g.fillText(c, cx0, y); cx0 += g.measureText(c).width + esp; } g.textAlign = al;
  }
  let texturaCache = null;
  function textura(T) {
    const k = T.papel; if (texturaCache?.k === k) return texturaCache.p;
    const c = makeCanvas(320, 320), q = c.getContext('2d');
    let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let n = 0; n < 1400; n++) { q.fillStyle = rnd() < .5 ? 'rgba(90,60,30,' + (rnd() * .07) + ')' : 'rgba(255,255,255,' + (rnd() * .12) + ')'; q.fillRect(rnd() * 320, rnd() * 320, 1 + rnd() * 2.2, 1 + rnd() * 2.2); }
    for (let n = 0; n < 26; n++) { q.strokeStyle = 'rgba(120,90,50,' + (rnd() * .06) + ')'; q.lineWidth = .8; q.beginPath(); const x = rnd() * 320, y = rnd() * 320; q.moveTo(x, y); q.quadraticCurveTo(x + rnd() * 30, y + rnd() * 8, x + rnd() * 50, y + rnd() * 12 - 6); q.stroke(); }
    const p = { img: c }; texturaCache = { k, p }; return p;
  }
  function papel(g, T, cor) {
    g.fillStyle = cor || T.papel; g.fillRect(0, 0, W, H);
    const pat = g.createPattern(textura(T).img, 'repeat'); g.fillStyle = pat; g.fillRect(0, 0, W, H);
    const v = g.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, H * .78); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(80,50,20,.16)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
  }
  function folha(g, x, y, s, rot, cor, nervura) {
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
    g.beginPath(); g.moveTo(-10, 0); g.quadraticCurveTo(-2, -6.5, 10, 0); g.quadraticCurveTo(-2, 6.5, -10, 0); g.fillStyle = cor; g.fill();
    g.strokeStyle = nervura || 'rgba(255,255,255,.45)'; g.lineWidth = .7; g.beginPath(); g.moveTo(-9, 0); g.lineTo(9, 0); g.stroke(); g.restore();
  }
  function formiga(g, x, y, ang, s, carga, tipo = 'min', t = 0) {
    // De perfil a formiga olha para a direita; indo para a esquerda, espelha (não anda de ré).
    try {
      if (Math.cos(ang) >= 0) drawAnt(g, x, y, ang, s, t * 9 + x * .05, true, carga ? 'leaf' : null, tipo, t, { pitch: 1.25 });
      else { g.save(); g.translate(x, y); g.scale(-1, 1); drawAnt(g, 0, 0, Math.PI - ang, s, t * 9 + x * .05, true, carga ? 'leaf' : null, tipo, t, { pitch: 1.25 }); g.restore(); }
    } catch (e) { }
  }
  // Trilha de formigas carregando folhas ao longo de uma linha.
  function trilha(g, x0, y0, x1, y1, n, s, ondula = 8) {
    for (let k = 0; k < n; k++) {
      const u = (k + .5) / n, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u + Math.sin(u * 9) * ondula;
      const ang = Math.atan2(y1 - y0 + Math.cos(u * 9) * ondula * 9 / n, x1 - x0);
      formiga(g, x, y, ang, s, k % 3 !== 1, k % 5 === 4 ? 'sol' : 'min', k * .37);
    }
  }
  function icone(g, markup, x, y, tam, cor) { return svgImg(markup, cor).then(im => { if (im) g.drawImage(im, x, y, tam, tam); }); }
  function moldura(g, T) {
    g.save(); g.strokeStyle = T.tinta2; g.globalAlpha = .35; g.lineWidth = 2; rr(g, 44, 44, W - 88, H - 88, 26); g.stroke();
    g.globalAlpha = .18; g.lineWidth = 1; rr(g, 56, 56, W - 112, H - 112, 20); g.stroke(); g.restore();
    for (const [x, y, r] of [[70, 70, .8], [W - 70, 70, 2.35], [70, H - 70, -.8], [W - 70, H - 70, -2.35]]) { folha(g, x, y, 1.6, r, T.destaque); }
  }
  // Cabeçalho e rodapé das páginas internas.
  function cromo(g, T, ctx, titulo, sub) {
    papel(g, T); moldura(g, T);
    g.fillStyle = T.tinta2; g.font = '600 22px ' + SANS; espaco(g, ctx.nome.toUpperCase(), M + 46, 118, 3);
    formiga(g, M + 16, 110, 0, 1.7, true);
    g.textAlign = 'right'; g.font = 'italic 24px ' + SERIF; g.fillText(ctx.tipo.nome + ' · dia ' + ctx.dia, W - M, 118); g.textAlign = 'left';
    g.strokeStyle = T.tinta2; g.globalAlpha = .3; g.lineWidth = 1.5; g.beginPath(); g.moveTo(M, 140); g.lineTo(W - M, 140); g.stroke(); g.globalAlpha = 1;
    if (titulo) {
      g.fillStyle = T.destaque; g.font = '700 22px ' + SANS; espaco(g, (sub || 'CAPÍTULO').toUpperCase(), M, 222, 5);
      g.fillStyle = T.tinta; g.font = '68px ' + DISPLAY; g.fillText(titulo, M, 300);
      g.fillStyle = T.destaque; rr(g, M, 326, 120, 8, 4); g.fill();
    }
    // rodapé
    const n = ctx.pagina; g.fillStyle = T.destaque; folha(g, W / 2, H - 104, 3.4, 0, T.destaque);
    g.fillStyle = '#fff'; g.font = '700 26px ' + SANS; g.textAlign = 'center'; g.fillText(String(n), W / 2, H - 95); g.textAlign = 'left';
    g.fillStyle = T.tinta2; g.globalAlpha = .7; g.font = 'italic 20px ' + SERIF; g.fillText('Meu Formigueiro', M, H - 96); g.textAlign = 'right'; g.fillText(ctx.titulo, W - M, H - 96); g.textAlign = 'left'; g.globalAlpha = 1;
  }
  function solo(g, T, y0, cor = ['#8a5a32', '#6a4325', '#4b2e18', '#33200f']) {
    cor.forEach((c, k) => {
      const y = y0 + k * 70; g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= W; x += 40) g.lineTo(x, y + Math.sin(x * .012 + k * 1.7) * 14 + Math.sin(x * .031 + k) * 6);
      g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fillStyle = c; g.fill();
    });
    let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let n = 0; n < 90; n++) { const x = rnd() * W, y = y0 + 40 + rnd() * (H - y0 - 40); g.fillStyle = 'rgba(255,230,190,' + (rnd() * .12) + ')'; g.beginPath(); g.ellipse(x, y, 4 + rnd() * 9, 3 + rnd() * 5, rnd(), 0, 6.3); g.fill(); }
  }

  // ---------------- páginas ----------------
  const P = {};
  P.capa = async (g, T, ctx) => {
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, T.capaA); gr.addColorStop(.75, T.capaB); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.globalAlpha = .5; g.drawImage(textura(T).img, 0, 0, W, H); g.globalAlpha = 1;
    const cx0 = W / 2, cy0 = 860;
    if (T.noite) {
      let s = 3; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let n = 0; n < 160; n++) { g.fillStyle = 'rgba(255,250,220,' + (.3 + rnd() * .7) + ')'; g.beginPath(); g.arc(rnd() * W, rnd() * 1300, rnd() * 2.6 + .4, 0, 6.3); g.fill(); }
      for (let n = 0; n < 22; n++) { const x = rnd() * W, y = 900 + rnd() * 500, r = 16 + rnd() * 20, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(230,255,130,.85)'); q.addColorStop(1, 'rgba(230,255,130,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); }
    }
    for (let k = 7; k >= 1; k--) { g.beginPath(); g.arc(cx0, cy0, 260 + k * 52, 0, 6.3); g.strokeStyle = T.noite ? 'rgba(255,240,200,' + (.05 + k * .01) + ')' : 'rgba(255,250,230,' + (.1 + k * .03) + ')'; g.lineWidth = 18; g.stroke(); }
    const sol = g.createRadialGradient(cx0, cy0, 40, cx0, cy0, 520); sol.addColorStop(0, T.noite ? 'rgba(255,240,190,.35)' : 'rgba(255,248,220,.9)'); sol.addColorStop(1, 'rgba(255,248,220,0)'); g.fillStyle = sol; g.beginPath(); g.arc(cx0, cy0, 520, 0, 6.3); g.fill();
    // medalhão com a arte
    g.save(); g.shadowColor = 'rgba(40,20,5,.45)'; g.shadowBlur = 40; g.shadowOffsetY = 14; g.beginPath(); g.arc(cx0, cy0, 380, 0, 6.3); g.fillStyle = T.papel; g.fill(); g.restore();
    g.save(); g.beginPath(); g.arc(cx0, cy0, 366, 0, 6.3); g.clip(); if (imgs.formiga) g.drawImage(imgs.formiga, cx0 - 400, cy0 - 400, 800, 800); g.restore();
    g.beginPath(); g.arc(cx0, cy0, 372, 0, 6.3); g.strokeStyle = T.ouro; g.lineWidth = 10; g.stroke();
    g.beginPath(); g.arc(cx0, cy0, 392, 0, 6.3); g.strokeStyle = T.capaTxt; g.globalAlpha = .45; g.lineWidth = 2; g.stroke(); g.globalAlpha = 1;
    for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283; folha(g, cx0 + Math.cos(a) * 404, cy0 + Math.sin(a) * 404, 1.2, a + 1.57, k % 2 ? T.ouro : T.destaque); }
    // título
    g.fillStyle = T.capaTxt; g.font = '700 30px ' + SANS; espaco(g, ctx.tipo.kicker, W / 2, 190, 9, 'center');
    g.globalAlpha = .7; g.fillRect(W / 2 - 200, 222, 400, 3); g.globalAlpha = 1;
    const tam = ajustar(g, ctx.titulo, '#px ' + DISPLAY, W - 2 * M - 40, 132, 56);
    g.font = tam + 'px ' + DISPLAY; g.textAlign = 'center';
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillText(ctx.titulo, W / 2 + 4, 360 + 6);
    g.fillStyle = T.capaTxt; g.fillText(ctx.titulo, W / 2, 360);
    g.font = 'italic 38px ' + SERIF; g.fillText(ctx.subtitulo, W / 2, 428);
    g.textAlign = 'left';
    // terra com túnel e câmara
    solo(g, T, 1320);
    // túneis e câmaras em corte, como no jogo
    const cav = (f) => { g.save(); f(); g.restore(); };
    const camara = (x, y, rx, ry) => { const q = g.createRadialGradient(x, y - ry * .3, 4, x, y, rx); q.addColorStop(0, '#5a3a20'); q.addColorStop(1, '#2a180b'); g.fillStyle = q; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 6.3); g.fill(); g.strokeStyle = 'rgba(255,220,170,.18)'; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y + 2, rx - 2, ry - 2, 0, .2, Math.PI - .2); g.stroke(); };
    cav(() => { g.lineCap = 'round'; g.strokeStyle = '#2f1d0e'; g.lineWidth = 38; g.beginPath(); g.moveTo(W * .56, 1300); g.quadraticCurveTo(W * .6, 1430, W * .7, 1505); g.moveTo(W * .33, 1302); g.quadraticCurveTo(W * .29, 1400, W * .3, 1470); g.moveTo(W * .7, 1505); g.quadraticCurveTo(W * .5, 1560, W * .33, 1540); g.stroke(); });
    camara(W * .72, 1552, 150, 66); camara(W * .3, 1510, 120, 56);
    g.save(); g.beginPath(); g.ellipse(W * .3, 1518, 104, 42, 0, 0, 6.3); g.clip();
    for (let k = 0; k < 140; k++) { const a = k * 2.4, r = Math.sqrt(k) * 8.5; g.fillStyle = k % 3 ? '#efe6d2' : '#d9ccae'; g.beginPath(); g.arc(W * .3 + Math.cos(a) * r * 1.1, 1530 + Math.sin(a) * r * .45, 6, 0, 6.3); g.fill(); }
    g.restore();
    formiga(g, W * .68, 1580, 0, 2.8, false, 'min', .4); formiga(g, W * .77, 1574, Math.PI, 2.8, true, 'min', .9); formiga(g, W * .72, 1546, .2, 2.4, false, 'med', 1.3);
    formiga(g, W * .3, 1484, 0, 2.4, false, 'min', 1.7); formiga(g, W * .61, 1440, 1.0, 2.6, true, 'min', 2);
    trilha(g, 90, 1300, W - 90, 1296, 13, 2.5, 6);
    // faixa com números
    const chips = ctx.chips; g.font = '700 30px ' + SANS; let tw = chips.reduce((s, c) => s + g.measureText(c).width + 70, -20), x = W / 2 - tw / 2;
    for (const c of chips) { const w = g.measureText(c).width + 50; rr(g, x, 1655, w, 58, 29); g.fillStyle = 'rgba(255,245,225,.92)'; g.fill(); g.fillStyle = '#3f2614'; g.fillText(c, x + 25, 1694); x += w + 20; }
    if (ctx.autor) { g.fillStyle = 'rgba(255,240,215,.85)'; g.font = 'italic 28px ' + SERIF; g.textAlign = 'center'; g.fillText(ctx.autor, W / 2, 1636); g.textAlign = 'left'; }
  };
  P.dedicatoria = async (g, T, ctx) => {
    papel(g, T); moldura(g, T);
    if (imgs.paisagem) { g.save(); rr(g, M + 20, 200, W - 2 * M - 40, 420, 30); g.clip(); g.drawImage(imgs.paisagem, M + 20, 200 - 20, W - 2 * M - 40, (W - 2 * M - 40) * imgs.paisagem.height / imgs.paisagem.width); g.restore(); g.strokeStyle = T.ouro; g.lineWidth = 6; rr(g, M + 20, 200, W - 2 * M - 40, 420, 30); g.stroke(); }
    g.fillStyle = T.destaque; g.font = '240px ' + SERIF; g.globalAlpha = .25; g.fillText('“', M + 30, 900); g.globalAlpha = 1;
    g.fillStyle = T.tinta; g.font = 'italic 50px ' + SERIF; g.textAlign = 'center';
    const h = texto(g, ctx.dedicatoria, W / 2, 860, W - 2 * M - 160, 72, 9);
    g.font = '700 24px ' + SANS; g.fillStyle = T.destaque; espaco(g, '— ' + (ctx.assinatura || 'Com carinho').toUpperCase(), W / 2, 860 + h + 60, 4, 'center');
    g.textAlign = 'left';
    trilha(g, 180, H - 260, W - 180, H - 270, 9, 2.6, 10);
  };
  P.sumario = async (g, T, ctx) => {
    cromo(g, T, ctx, 'Nesta edição', 'Sumário');
    let y = 440;
    for (const e of ctx.indice) {
      if (e.sec === 'capa' || e.sec === 'sumario' || e.sec === 'contracapa') continue;
      g.fillStyle = T.destaque; folha(g, M + 22, y - 12, 1.8, -.5, T.destaque);
      g.fillStyle = T.tinta; g.font = '40px ' + SERIF; g.fillText(e.nome, M + 64, y);
      const wN = g.measureText(e.nome).width; g.font = '700 36px ' + SANS; const num = String(e.pagina), wP = g.measureText(num).width;
      g.fillStyle = T.tinta2; g.globalAlpha = .5; for (let x = M + 80 + wN; x < W - M - wP - 24; x += 16) { g.beginPath(); g.arc(x, y - 10, 2.6, 0, 6.3); g.fill(); } g.globalAlpha = 1;
      g.fillStyle = T.destaque; g.fillText(num, W - M - wP, y); y += 92;
      if (y > H - 300) break;
    }
    formiga(g, W - M - 140, H - 230, Math.PI * .95, 4, true, 'min', 1);
  };
  function tile(g, T, x, y, w, h, icon, valor, rotulo, sub) {
    g.save(); g.shadowColor = 'rgba(60,35,15,.16)'; g.shadowBlur = 16; g.shadowOffsetY = 6; rr(g, x, y, w, h, 26); g.fillStyle = '#fffaf0'; g.fill(); g.restore();
    rr(g, x, y, w, h, 26); g.strokeStyle = T.papel2; g.lineWidth = 2; g.stroke();
    const ps = icon ? icone(g, icon, x + 26, y + 24, 54, T.destaque) : Promise.resolve();
    g.fillStyle = T.tinta; const t = ajustar(g, valor, '#px ' + DISPLAY, w - 52, 64, 30); g.font = t + 'px ' + DISPLAY; g.fillText(valor, x + 26, y + h - 70);
    g.fillStyle = T.tinta2; g.font = '600 24px ' + SANS; texto(g, rotulo, x + 26, y + h - 34, w - 52, 26, 1);
    if (sub) { g.fillStyle = T.destaque; g.font = 'italic 21px ' + SERIF; g.textAlign = 'right'; g.fillText(sub, x + w - 24, y + 52); g.textAlign = 'left'; }
    return ps;
  }
  P.ficha = async (g, T, ctx) => {
    cromo(g, T, ctx, 'A colônia em números', 'Ficha');
    const snap = ECO.snapshot(), s = snap.season, st = colony.stats || {};
    // estação
    const sy = 400; rr(g, M, sy, W - 2 * M, 190, 30); const sg = g.createLinearGradient(M, 0, W - M, 0); sg.addColorStop(0, T.destaque); sg.addColorStop(1, T.escuro); g.fillStyle = sg; g.fill();
    g.fillStyle = '#fff6e4'; g.font = '700 22px ' + SANS; espaco(g, 'ESTAÇÃO ATUAL', M + 40, sy + 56, 4);
    g.font = '60px ' + DISPLAY; g.fillText(s.name, M + 40, sy + 128);
    g.font = 'italic 28px ' + SERIF; g.fillText(`${snap.year}º ano · ${Math.round(snap.temp)}°C · ${snap.weather}`, M + 40, sy + 168);
    g.globalAlpha = .3; rr(g, W - M - 380, sy + 120, 340, 16, 8); g.fillStyle = '#fff'; g.fill(); g.globalAlpha = 1; rr(g, W - M - 380, sy + 120, 340 * snap.frac, 16, 8); g.fillStyle = T.ouro; g.fill();
    g.font = '600 22px ' + SANS; g.fillStyle = '#fff6e4'; g.textAlign = 'right'; g.fillText(Math.round(snap.frac * 100) + '% da estação', W - M - 40, sy + 100); g.textAlign = 'left';
    for (let k = 0; k < 6; k++) folha(g, W - M - 70 - k * 46, sy + 48, 1.6, -.4 + k * .3, k % 2 ? T.ouro : 'rgba(255,255,255,.6)');
    const cnt = { min: 0, med: 0, sol: 0 }; for (const a of ants) if (cnt[a.caste] !== undefined) cnt[a.caste]++;
    const res = window.MF_TESOUROS?.resumo?.() || { tesouros: 0, total: 0, vistos: 0, fauna: 0 }, desc = typeof diaryProgress === 'function' ? diaryProgress() : { n: 0, total: 0 };
    const RI = typeof REPORT_IC !== 'undefined' ? REPORT_IC : {};
    const formigaIc = '<circle cx="12" cy="6" r="2.2"/><ellipse cx="12" cy="11" rx="2" ry="2.4"/><ellipse cx="12" cy="17.5" rx="3" ry="3.6"/><path d="M10 10 6 8m4 4-4 1m4 1-3 3m7-7 4-2m-4 4 4 1m-4 1 3 3"/>';
    const gem = '<path d="M6 3h12l3 6-9 12L3 9Z"/><path d="M3 9h18"/>';
    const dados = [
      [formigaIc, nf(ants.length), 'formigas vivas', ''], [RI.heart, nf(colony.born), 'nascimentos', ''], [RI.layers, nf(st.peakPop || ants.length), 'maior população', ''],
      [RI.shield, nf(cnt.sol), 'soldados', nf(cnt.min + cnt.med) + ' operárias'], [RI.season, nf(st.generations || 1), 'gerações', ''], [RI.wing, nf(colony.revoadas), 'revoadas', ''],
      [RI.swords, nf(Math.max(st.raids || 0, colony.raidsWon || 0)), 'invasões', colony.raidsWon ? colony.raidsWon + ' vencidas' : ''], [RI.sprout, nf((st.plantsPlanted || 0) + (st.sprouts || 0)), 'plantas cultivadas', ''], [RI.book, desc.n + '/' + (desc.total || desc.ids?.length || 0), 'descobertas', ''],
      [gem, res.tesouros + '/' + res.total, 'tesouros', ''], [RI.storm, nf(st.events), 'eventos naturais', ''], [RI.drop, nf(colony.deaths), 'despedidas', '']
    ];
    const cols = 3, gap = 26, tw = (W - 2 * M - gap * (cols - 1)) / cols, th = 210; const ps = [];
    dados.forEach((d, k) => { const x = M + (k % cols) * (tw + gap), y = 640 + Math.floor(k / cols) * (th + gap); ps.push(tile(g, T, x, y, tw, th, d[0], d[1], d[2], d[3])); });
    await Promise.all(ps);
    g.fillStyle = T.tinta2; g.font = 'italic 26px ' + SERIF; texto(g, `Fundada há ${ctx.dia} dias. ${ants.length > 500 ? 'Um formigueiro gigante, cheio de vida.' : ants.length > 100 ? 'Uma colônia que cresce forte.' : 'Uma família pequena começando sua história.'}`, M, 1600, W - 2 * M, 34, 2);
  };
  P.populacao = async (g, T, ctx) => {
    cromo(g, T, ctx, 'População', 'Crescimento');
    const pts = (colony.popHist || []).slice(); if (!pts.length || pts[pts.length - 1][0] !== ctx.dia) pts.push([ctx.dia, ants.length, brood.length]);
    const x0 = M + 70, x1 = W - M - 20, y0 = 420, y1 = 980;
    rr(g, M, y0 - 40, W - 2 * M, y1 - y0 + 140, 30); g.fillStyle = '#fffaf0'; g.fill();
    if (pts.length >= 2) {
      const d0 = pts[0][0], d1 = pts[pts.length - 1][0], max = Math.max(4, ...pts.map(p => p[1]));
      const X = d => x0 + (d - d0) / Math.max(1, d1 - d0) * (x1 - x0 - 40), Y = v => y1 - v / max * (y1 - y0 - 40);
      g.strokeStyle = T.papel2; g.lineWidth = 2; g.fillStyle = T.tinta2; g.font = '20px ' + SANS;
      for (let k = 0; k <= 4; k++) { const v = max * k / 4, y = Y(v); g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); g.textAlign = 'right'; g.fillText(nf(v), x0 - 12, y + 7); }
      g.textAlign = 'left';
      const ar = g.createLinearGradient(0, y0, 0, y1); ar.addColorStop(0, T.destaque + 'aa'); ar.addColorStop(1, T.destaque + '10');
      g.beginPath(); pts.forEach((p, k) => k ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.lineTo(X(d1), y1); g.lineTo(X(d0), y1); g.closePath(); g.fillStyle = ar; g.fill();
      g.beginPath(); pts.forEach((p, k) => k ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.strokeStyle = T.destaque; g.lineWidth = 6; g.lineJoin = 'round'; g.stroke();
      g.setLineDash([10, 10]); g.beginPath(); pts.forEach((p, k) => k ? g.lineTo(X(p[0]), Y(p[2] || 0)) : g.moveTo(X(p[0]), Y(p[2] || 0))); g.strokeStyle = T.tinta2; g.lineWidth = 3; g.stroke(); g.setLineDash([]);
      const pico = pts.reduce((a, b) => b[1] > a[1] ? b : a);
      g.beginPath(); g.arc(X(pico[0]), Y(pico[1]), 12, 0, 6.3); g.fillStyle = T.ouro; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke();
      g.fillStyle = T.tinta; g.font = '700 24px ' + SANS; const lab = 'pico: ' + nf(pico[1]) + ' no dia ' + pico[0]; const lw = g.measureText(lab).width; const lx = Math.min(x1 - lw - 10, Math.max(x0, X(pico[0]) - lw / 2));
      g.fillText(lab, lx, Y(pico[1]) - 26);
      g.fillStyle = T.tinta2; g.font = '22px ' + SANS; g.fillText('dia ' + d0, x0, y1 + 40); g.textAlign = 'right'; g.fillText('dia ' + d1, x1, y1 + 40); g.textAlign = 'left';
      g.fillStyle = T.destaque; g.fillRect(x0 + 260, y1 + 28, 30, 8); g.fillStyle = T.tinta2; g.fillText('formigas', x0 + 300, y1 + 40); g.fillRect(x0 + 440, y1 + 31, 30, 3); g.fillText('cria', x0 + 480, y1 + 40);
    } else { g.fillStyle = T.tinta2; g.font = 'italic 32px ' + SERIF; g.fillText('O gráfico aparece a partir do segundo dia.', x0, (y0 + y1) / 2); }
    // castas e cria
    const cnt = { min: 0, med: 0, sol: 0 }; for (const a of ants) if (cnt[a.caste] !== undefined) cnt[a.caste]++;
    const bc = { egg: 0, larva: 0, pupa: 0 }; for (const b of brood) bc[b.type] = (bc[b.type] || 0) + 1;
    const cx0 = M + 230, cy0 = 1340, R = 170, tot = Math.max(1, cnt.min + cnt.med + cnt.sol);
    let a0 = -Math.PI / 2; for (const [v, c] of [[cnt.min, T.destaque], [cnt.med, T.ouro], [cnt.sol, T.escuro]]) { const a1 = a0 + v / tot * 6.283; g.beginPath(); g.moveTo(cx0, cy0); g.arc(cx0, cy0, R, a0, a1); g.closePath(); g.fillStyle = c; g.fill(); a0 = a1; }
    g.beginPath(); g.arc(cx0, cy0, R * .58, 0, 6.3); g.fillStyle = T.papel; g.fill();
    g.fillStyle = T.tinta; g.font = '48px ' + DISPLAY; g.textAlign = 'center'; g.fillText(nf(ants.length), cx0, cy0 + 12); g.font = '20px ' + SANS; g.fillText('formigas', cx0, cy0 + 44); g.textAlign = 'left';
    let ly = 1220; for (const [n, v, c] of [['Operárias pequenas', cnt.min, T.destaque], ['Operárias médias', cnt.med, T.ouro], ['Soldados', cnt.sol, T.escuro]]) { g.fillStyle = c; rr(g, M + 460, ly - 26, 34, 34, 8); g.fill(); g.fillStyle = T.tinta; g.font = '30px ' + SERIF; g.fillText(n, M + 512, ly); g.font = '700 30px ' + SANS; g.textAlign = 'right'; g.fillText(nf(v), W - M, ly); g.textAlign = 'left'; ly += 60; }
    ly += 20; g.fillStyle = T.tinta2; g.font = '700 22px ' + SANS; espaco(g, 'CRIA', M + 460, ly, 4); ly += 40;
    const bt = Math.max(1, bc.egg + bc.larva + bc.pupa); let bx = M + 460; const bw = W - M - bx;
    for (const [n, v, c] of [['ovos', bc.egg, '#f3e6c8'], ['larvas', bc.larva, '#e6c28a'], ['pupas', bc.pupa, '#c9945a']]) { const w = Math.max(v ? 40 : 0, v / bt * bw); if (w) { rr(g, bx, ly, w, 50, 12); g.fillStyle = c; g.fill(); g.fillStyle = T.tinta; g.font = '600 20px ' + SANS; if (w > 90) g.fillText(nf(v) + ' ' + n, bx + 12, ly + 32); bx += w + 4; } }
    formiga(g, M + 60, H - 250, 0, 3.4, true, 'min', .2); formiga(g, M + 150, H - 252, 0, 3.4, true, 'min', .8); formiga(g, M + 250, H - 250, 0, 4, false, 'sol', 1.4);
  };
  P.historico = async (g, T, ctx) => {
    cromo(g, T, ctx, 'Conquistas e perigos', 'Histórico');
    const st = colony.stats || {}, RI = typeof REPORT_IC !== 'undefined' ? REPORT_IC : {};
    const deaths = Object.entries(st.deathsBy || {}).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 7);
    let y = 420; g.fillStyle = T.tinta; g.font = '700 30px ' + SANS; g.fillText('Por que partiram', M, y); y += 40;
    const dmax = Math.max(1, ...deaths.map(d => d[1]));
    if (!deaths.length) { g.font = 'italic 28px ' + SERIF; g.fillStyle = T.tinta2; g.fillText('Nenhuma perda registrada. Que sorte!', M, y + 30); y += 70; }
    for (const [k, n] of deaths) {
      const nome = (typeof DEATH_LABEL !== 'undefined' && DEATH_LABEL[k]) || k; g.fillStyle = T.tinta; g.font = '28px ' + SERIF; g.fillText(nome, M, y + 34);
      const bx = M + 330, bw = W - 2 * M - 330 - 110; rr(g, bx, y + 12, bw, 30, 15); g.fillStyle = T.papel2; g.fill(); rr(g, bx, y + 12, Math.max(30, n / dmax * bw), 30, 15); g.fillStyle = T.destaque; g.fill();
      g.font = '700 28px ' + SANS; g.textAlign = 'right'; g.fillStyle = T.tinta; g.fillText(nf(n), W - M, y + 36); g.textAlign = 'left'; y += 58;
    }
    y += 40; const cards = [
      [RI.shield, nf((colony.birdsScared || 0) + (st.repelled || 0)), 'predadores afastados'], [RI.swords, nf(colony.raidsWon || 0), 'invasões vencidas'],
      [RI.rescue, nf(st.rescued || 0), 'formigas resgatadas'], [RI.branch, nf(st.obstacles || 0), 'obstáculos removidos'],
      [RI.sprout, nf(st.journeySeeds || 0), 'sementes de expedição'], [RI.layers, nf((st.journeyBoard3 || 0) + (st.journeyBoard4 || 0) + (st.journeyBoard5 || 0) + (st.journeyBoard7 || 0) + (st.journeyBoard9 || 0)), 'tabuleiros concluídos']
    ];
    const cols = 3, gap = 26, tw = (W - 2 * M - gap * 2) / 3, th = 200, ps = [];
    cards.forEach((d, k) => ps.push(tile(g, T, M + (k % cols) * (tw + gap), y + Math.floor(k / cols) * (th + gap), tw, th, d[0], d[1], d[2])));
    await Promise.all(ps);
  };
  P.linha = async (g, T, ctx, parte) => {
    cromo(g, T, ctx, parte.k ? '' : 'Linha do tempo', 'Acontecimentos');
    let y = parte.k ? 230 : 420; const x = M + 150;
    g.strokeStyle = T.destaque; g.globalAlpha = .4; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y - 30); g.lineTo(x, H - 220); g.stroke(); g.globalAlpha = 1;
    for (const [d, txt] of parte.itens) {
      g.beginPath(); g.arc(x, y - 10, 12, 0, 6.3); g.fillStyle = T.papel; g.fill(); g.strokeStyle = T.destaque; g.lineWidth = 5; g.stroke();
      g.fillStyle = T.destaque; g.font = '700 24px ' + SANS; g.textAlign = 'right'; g.fillText('DIA ' + d, x - 30, y); g.textAlign = 'left';
      g.fillStyle = T.tinta; g.font = '29px ' + SERIF; const t = String(txt); const h = texto(g, t.charAt(0).toUpperCase() + t.slice(1) + '.', x + 36, y, W - M - x - 36, 38, 3); y += Math.max(64, h + 26);
    }
  };
  async function bitmapDe(f) { try { if (f.blob) return await createImageBitmap(f.blob); } catch (e) { } return null; }
  function fita(g, x, y, w, rot, T) { g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = T.noite ? 'rgba(240,210,120,.7)' : 'rgba(240,205,120,.72)'; g.fillRect(-w / 2, -18, w, 36); g.fillStyle = 'rgba(255,255,255,.25)'; for (let k = -w / 2; k < w / 2; k += 16) g.fillRect(k, -18, 7, 36); g.restore(); }
  P.fotos = async (g, T, ctx, parte) => {
    cromo(g, T, ctx, parte.k ? '' : 'Fotografias', 'Memórias');
    const n = parte.itens.length, topo = parte.k ? 210 : 390, bms = await Promise.all(parte.itens.map(bitmapDe));
    // Fotos em pé (retrato) ficam lado a lado; deitadas, uma embaixo da outra.
    const lado = n === 2 && bms.every(b => b && b.height > b.width * 1.3), alt = lado ? H - 230 - topo : (H - 230 - topo) / n;
    for (let k = 0; k < n; k++) {
      const f = parte.itens[k], bm = bms[k]; const caixaW = lado ? (W - 2 * M - 70) / 2 : W - 2 * M - 80, caixaH = alt - 110;
      const cxb = lado ? M + caixaW / 2 + k * (caixaW + 70) : W / 2 + (k % 2 ? 30 : -30) * (ctx.fotosRetas ? 0 : 1);
      const cyb = (lado ? topo : topo + alt * k) + caixaH / 2 + 10, rot = ctx.fotosRetas ? 0 : (k % 2 ? 1 : -1) * (.018 + ((f.id || 0) % 7) * .004);
      if (bm) {
        const s = Math.min(caixaW / bm.width, caixaH / bm.height), w = bm.width * s, h = bm.height * s;
        g.save(); g.translate(cxb, cyb); g.rotate(rot);
        g.shadowColor = 'rgba(40,20,5,.35)'; g.shadowBlur = 30; g.shadowOffsetY = 12; g.fillStyle = '#fff'; g.fillRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12); g.shadowColor = 'transparent';
        g.drawImage(bm, -w / 2, -h / 2, w, h);
        if (ctx.fotosRetas) { g.strokeStyle = T.ouro; g.lineWidth = 8; g.strokeRect(-w / 2 - 14, -h / 2 - 14, w + 28, h + 28); }
        else { fita(g, -w / 2 + 40, -h / 2 + 4, 150, -.6, T); fita(g, w / 2 - 40, -h / 2 + 4, 150, .6, T); }
        g.restore(); bm.close?.();
      }
      const ly = (lado ? topo + alt : topo + alt * (k + 1)) - 70; const moms = (f.momentos || []).map(id => (window.MF_FOTO?.MOMENTOS || []).find(m => m[0] === id)?.[1]).filter(Boolean);
      g.fillStyle = T.tinta; g.font = 'italic ' + (lado ? 26 : 32) + 'px ' + SERIF; g.textAlign = 'center';
      texto(g, 'Dia ' + (f.dia || '?') + ' · ' + nf(f.pop) + ' formigas' + (moms.length ? ' · ' + moms.join(', ') : ''), lado ? cxb : W / 2, ly, lado ? caixaW : W - 2 * M, 34, 2); g.textAlign = 'left';
    }
  };
  P.diario = async (g, T, ctx, parte) => {
    cromo(g, T, ctx, parte.k ? '' : 'Diário', 'Notas pregadas');
    const TZ = window.MF_TESOUROS, topo = parte.k ? 210 : 400, alt = (H - 230 - topo) / 4;
    for (let k = 0; k < parte.itens.length; k++) {
      const [d, tipo, ic, tit, txt] = parte.itens[k], y = topo + k * alt, rot = ((k * 37 % 7) - 3) * .006;
      const rar = tipo === 'tesouro' ? TZ?.ITENS.find(r => r[0] === ic)?.[3] : null, cor = rar ? TZ.RAR[rar].c : tipo === 'marco' ? T.destaque : tipo === 'visita' ? '#6f9a3e' : T.tinta2;
      const ehItem = TZ && (tipo === 'tesouro' || tipo === 'curiosidade' || ['vagalume', 'louva', 'besouro', 'morfo'].includes(ic));
      const mk = ehItem ? null : (TZ?.IC_NOTA?.[ic] || (typeof EVENT_GLYPHS !== 'undefined' && EVENT_GLYPHS[ic]) || TZ?.IC_NOTA?.estrela), im = mk ? await svgImg(mk, cor) : null;
      g.save(); g.translate(W / 2, y + alt / 2 - 10); g.rotate(rot);
      const w = W - 2 * M - 40, h = alt - 50;
      g.shadowColor = 'rgba(60,35,15,.2)'; g.shadowBlur = 18; g.shadowOffsetY = 8; g.fillStyle = '#fffdf6'; g.fillRect(-w / 2, -h / 2, w, h); g.shadowColor = 'transparent';
      g.fillStyle = cor; g.fillRect(-w / 2, -h / 2, 12, h);
      g.strokeStyle = 'rgba(120,150,190,.18)'; g.lineWidth = 2; for (let ly = -h / 2 + 60; ly < h / 2; ly += 42) { g.beginPath(); g.moveTo(-w / 2 + 12, ly); g.lineTo(w / 2, ly); g.stroke(); }
      fita(g, 0, -h / 2 + 2, 170, rot * -4, T);
      // ícone
      const ix = -w / 2 + 40, iy = -h / 2 + 40; rr(g, ix, iy, 130, 130, 26); g.fillStyle = rar ? TZ.RAR[rar].c + '22' : T.papel; g.fill();
      if (ehItem) { g.save(); g.translate(ix + 65, iy + 65); g.scale(5, 5); TZ.desenharItem(g, ic); g.restore(); }
      else if (im) g.drawImage(im, ix + 25, iy + 25, 80, 80);
      const tx = ix + 165, tw = w / 2 - tx - 30;
      g.fillStyle = cor; g.font = '700 21px ' + SANS; espaco(g, ('DIA ' + d + (rar ? ' · ' + TZ.RAR[rar].n : tipo === 'visita' ? ' · VISITANTE' : tipo === 'marco' ? ' · MARCO' : '')).toUpperCase(), tx, iy + 26, 3);
      g.fillStyle = T.tinta; g.font = 'bold 36px ' + SERIF; texto(g, tit, tx, iy + 74, tw, 40, 1);
      g.fillStyle = T.tinta2; g.font = '26px ' + SERIF; texto(g, txt, tx, iy + 118, tw, 34, Math.max(1, Math.floor((h - 160) / 34)));
      g.restore();
    }
  };
  P.colecao = async (g, T, ctx) => {
    cromo(g, T, ctx, 'Coleção do subsolo', 'Tesouros');
    const TZ = window.MF_TESOUROS; if (!TZ) return;
    const achados = new Map((colony.colecao || []).map(r => [r[0], r])), total = TZ.ITENS.length, n = achados.size;
    // anel de progresso
    const cx0 = W - M - 110, cy0 = 270, R = 80; g.lineWidth = 18; g.strokeStyle = T.papel2; g.beginPath(); g.arc(cx0, cy0, R, 0, 6.3); g.stroke();
    g.strokeStyle = T.ouro; g.lineCap = 'round'; g.beginPath(); g.arc(cx0, cy0, R, -Math.PI / 2, -Math.PI / 2 + n / total * 6.283); g.stroke(); g.lineCap = 'butt';
    g.fillStyle = T.tinta; g.font = '40px ' + DISPLAY; g.textAlign = 'center'; g.fillText(Math.round(n / total * 100) + '%', cx0, cy0 + 8); g.font = '20px ' + SANS; g.fillText(n + ' de ' + total, cx0, cy0 + 38); g.textAlign = 'left';
    let y = 400; const cols = 8, gap = 14, sz = (W - 2 * M - gap * (cols - 1)) / cols;
    for (const [cat, nome] of Object.entries(TZ.CAT)) {
      const lista = TZ.ITENS.filter(r => r[2] === cat);
      g.fillStyle = T.tinta; g.font = '700 26px ' + SANS; g.fillText(nome.toUpperCase(), M, y); g.fillStyle = T.tinta2; g.font = '22px ' + SANS; g.fillText(lista.filter(r => achados.has(r[0])).length + '/' + lista.length, M + g.measureText(nome.toUpperCase()).width * 1.15 + 20, y);
      y += 20;
      lista.forEach((r, k) => {
        const x = M + (k % cols) * (sz + gap), yy = y + Math.floor(k / cols) * (sz + gap), ach = achados.get(r[0]), R2 = TZ.RAR[r[3]];
        rr(g, x, yy, sz, sz, 22); g.fillStyle = ach ? '#fffaf0' : 'rgba(120,90,50,.06)'; g.fill();
        g.setLineDash(ach ? [] : [8, 8]); g.strokeStyle = R2.c; g.globalAlpha = ach ? .9 : .5; g.lineWidth = 3; g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
        g.save(); g.translate(x + sz / 2, yy + sz / 2 - (ach ? 10 : 0)); g.scale(sz / 30, sz / 30);
        if (!ach) { g.globalAlpha = .09; g.filter = 'brightness(0)'; }
        TZ.desenharItem(g, r[0]); g.restore(); g.filter = 'none'; g.globalAlpha = 1;
        g.font = ach ? '600 13px ' + SANS : '700 28px ' + SANS; g.fillStyle = ach ? T.tinta : T.tinta2; g.textAlign = 'center';
        if (ach) texto(g, r[1], x + sz / 2, yy + sz - 14, sz - 12, 16, 1); else g.fillText('?', x + sz / 2, yy + sz / 2 + 10);
        g.textAlign = 'left';
      });
      y += Math.ceil(lista.length / cols) * (sz + gap) + 40;
    }
    g.fillStyle = T.tinta2; g.font = 'italic 22px ' + SERIF; let lx = M; for (const r of Object.values(TZ.RAR)) { g.fillStyle = r.c; rr(g, lx, H - 196, 22, 22, 6); g.fill(); g.fillStyle = T.tinta2; g.fillText(r.n, lx + 32, H - 177); lx += 60 + g.measureText(r.n).width; }
  };
  P.visitantes = async (g, T, ctx) => {
    cromo(g, T, ctx, 'Visitantes', 'Bestiário');
    const TZ = window.MF_TESOUROS; if (!TZ) return;
    const vistos = new Set(colony.vistos || []), cols = 4, gap = 24, cw = (W - 2 * M - gap * 3) / 4, sz = Math.min(cw, 196), h = sz + 66;
    let k = 0;
    for (const f of TZ.FAUNA) {
      const x0c = M + (k % cols) * (cw + gap), x = x0c + (cw - sz) / 2, y = 390 + Math.floor(k / cols) * (h + gap), v = vistos.has(f[0]); k++;
      rr(g, x0c, y, cw, h, 26); g.fillStyle = v ? (f[3] ? '#fff6dc' : '#fffaf0') : 'rgba(120,90,50,.06)'; g.fill(); g.strokeStyle = f[3] ? T.ouro : T.papel2; g.lineWidth = f[3] ? 4 : 2; g.setLineDash(v ? [] : [8, 8]); g.stroke(); g.setLineDash([]);
      if (f[3]) { g.save(); g.translate(x + sz / 2, y + sz / 2); g.scale(sz / 30, sz / 30); if (!v) { g.globalAlpha = .09; g.filter = 'brightness(0)'; } TZ.desenharItem(g, f[0]); g.restore(); g.filter = 'none'; g.globalAlpha = 1; }
      else { const mk = typeof EVENT_GLYPHS !== 'undefined' && EVENT_GLYPHS[f[2]]; if (mk) { const im = await svgImg(mk, v ? T.tinta : T.tinta2); if (im) { g.globalAlpha = v ? 1 : .2; g.drawImage(im, x + sz * .22, y + sz * .2, sz * .56, sz * .56); g.globalAlpha = 1; } } }
      g.fillStyle = v ? T.tinta : T.tinta2; g.font = v ? '600 22px ' + SANS : '700 30px ' + SANS; g.textAlign = 'center'; texto(g, v ? f[1] : '?', x + sz / 2, y + sz + 36, sz - 16, 24, 2); g.textAlign = 'left';
      if (f[3]) { g.fillStyle = T.ouro; g.font = '700 16px ' + SANS; espaco(g, 'RARO', x + 20, y + 34, 3); }
    }
  };
  const TITULOS = { pioneer: 'Pioneira', forage: 'Grande coletora', dig: 'Escavadeira experiente', garden: 'Jardineira veterana', nurse: 'Guardiã do berçário', guard: 'Sentinela veterana', winter: 'Veterana do inverno', acompanhada: 'Acompanhada' };
  function estrela(g, x, y, r, cor, borda) {
    g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr2 = k % 2 ? r * .45 : r; g.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); } g.closePath();
    g.fillStyle = cor; g.fill(); if (borda) { g.strokeStyle = borda; g.lineWidth = 2; g.stroke(); }
  }
  function destaques() {
    const grupo = new Map();
    for (const r of (colony.historyAnts || [])) { if (!grupo.has(r[0])) grupo.set(r[0], { tipos: [], dia: r[2] }); grupo.get(r[0]).tipos.push(r[1]); }
    for (const n of new Set([...(colony.marcadas || []), ...(colony.rotinas || []).map(r => r[0])])) { if (!grupo.has(n)) grupo.set(n, { tipos: [] }); grupo.get(n).tipos.push('acompanhada'); }
    for (const r of (colony.historyMemorial || [])) if (grupo.has(r[0])) { grupo.get(r[0]).morta = r[1]; grupo.get(r[0]).casta = r[3]; }
    return [...grupo];
  }
  P.acompanhadas = async (g, T, ctx, parte) => {
    cromo(g, T, ctx, parte.k ? '' : 'Formigas de destaque', 'Retratos');
    let y = parte.k ? 220 : 400;
    for (const [nome, d] of parte.itens) {
      const a = ants.find(q => q.name === nome && !q.dead), rot = (colony.rotinas || []).find(r => r[0] === nome), hh = 210;
      g.save(); g.shadowColor = 'rgba(60,35,15,.14)'; g.shadowBlur = 14; g.shadowOffsetY = 5; rr(g, M, y, W - 2 * M, hh, 28); g.fillStyle = d.morta ? '#fff6e0' : '#fffaf0'; g.fill(); g.restore();
      rr(g, M, y, W - 2 * M, hh, 28); g.strokeStyle = d.morta ? T.ouro : T.papel2; g.lineWidth = d.morta ? 4 : 2; g.stroke();
      const px = M + 105, py = y + hh / 2; const q = g.createRadialGradient(px, py - 20, 6, px, py, 80); q.addColorStop(0, '#fff6dd'); q.addColorStop(1, '#e8cf9e'); g.beginPath(); g.arc(px, py, 76, 0, 6.3); g.fillStyle = q; g.fill(); g.strokeStyle = T.ouro; g.lineWidth = 4; g.stroke();
      formiga(g, px, py + 8, 0, 5.6, !!a?.carry, a?.caste || d.casta || 'min', 1);
      if (d.morta) estrela(g, px + 58, py - 58, 28, T.ouro, '#fff');
      const tx = M + 215;
      g.fillStyle = d.morta ? T.ouro : T.destaque; g.font = '700 19px ' + SANS; espaco(g, d.morta ? 'EM MEMÓRIA · PARTIU NO DIA ' + d.morta : a ? 'NA COLÔNIA' : 'MEMÓRIA PRESERVADA', tx, y + 50, 3);
      g.fillStyle = T.tinta; g.font = 'bold 42px ' + SERIF; g.fillText(nome, tx, y + 98);
      let lx = tx; g.font = '700 20px ' + SANS;
      for (const t of d.tipos) { const txt = TITULOS[t] || 'Destaque', w = g.measureText(txt).width + 58; if (lx + w > W - M - 20) break; rr(g, lx, y + 116, w, 38, 19); g.fillStyle = t === 'acompanhada' ? '#ffcf4a' : '#fff1cf'; g.fill(); g.strokeStyle = 'rgba(160,112,40,.5)'; g.lineWidth = 1.5; g.stroke(); estrela(g, lx + 21, y + 135, 10, t === 'acompanhada' ? '#fff' : T.ouro, t === 'acompanhada' ? '#c79424' : null); g.fillStyle = '#5a3a10'; g.fillText(txt, lx + 38, y + 142); lx += w + 10; }
      const ult = rot ? (rot[1] || []).slice(-2).map(r => r[1]).join(' · ') : '';
      if (ult) { g.fillStyle = T.tinta2; g.font = 'italic 22px ' + SERIF; texto(g, ult, tx, y + 186, W - M - tx - 30, 26, 1); }
      y += hh + 24;
    }
  };
  P.contracapa = async (g, T, ctx) => {
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, T.capaB); gr.addColorStop(1, T.escuro); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.globalAlpha = .45; g.drawImage(textura(T).img, 0, 0, W, H); g.globalAlpha = 1;
    if (imgs.paisagem) { const w = W - 2 * M, h = w * imgs.paisagem.height / imgs.paisagem.width; g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 40; rr(g, M, 260, w, h, 34); g.fillStyle = '#fff'; g.fill(); g.restore(); g.save(); rr(g, M, 260, w, h, 34); g.clip(); g.drawImage(imgs.paisagem, M, 260, w, h); g.restore(); g.strokeStyle = T.ouro; g.lineWidth = 8; rr(g, M, 260, w, h, 34); g.stroke(); }
    g.fillStyle = '#fbf2d8'; g.textAlign = 'center'; g.font = 'italic 44px ' + SERIF;
    texto(g, 'Cada túnel, cada folha e cada formiga desta história existiram de verdade, aqui dentro.', W / 2, 860, W - 2 * M - 80, 60, 4);
    g.font = '64px ' + DISPLAY; g.fillText(ctx.titulo, W / 2, 1150);
    g.font = '28px ' + SANS; g.globalAlpha = .85; g.fillText('Gerado no dia ' + ctx.dia + ' da colônia · ' + new Date().toLocaleDateString('pt-BR'), W / 2, 1210); g.globalAlpha = 1;
    solo(g, T, 1380, ['rgba(40,25,12,.55)', 'rgba(30,18,8,.65)', 'rgba(20,12,5,.75)', 'rgba(12,8,3,.85)']);
    trilha(g, 100, 1376, W - 100, 1372, 11, 2.6, 6);
    g.fillStyle = '#fbf2d8'; g.font = '700 26px ' + SANS; espaco(g, 'MEU FORMIGUEIRO', W / 2, 1478, 8, 'center');
    g.font = '24px ' + SANS; g.globalAlpha = .8; g.fillText('odavicaetano.github.io/meu-formigueiro', W / 2, 1522); g.globalAlpha = 1; g.textAlign = 'left';
    g.save(); g.strokeStyle = 'rgba(251,242,216,.28)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(W / 2 - 60, 1590); g.lineTo(W / 2 + 60, 1590); g.stroke(); g.restore();
    ctx.credito = creditos(g, T, 1652, true, true);
  };

  // Créditos do criador, iguais aos do menu: nome, agradecimento e o LinkedIn para sugestões.
  const CREDITO = { nome: 'Davi Caetano', url: 'https://www.linkedin.com/in/davicaetanosilva/', curto: 'linkedin.com/in/davicaetanosilva' };
  // Crédito discreto, no tom do próprio PDF. 'duas' = duas linhas com folga (contracapa); senão uma linha miúda.
  function creditos(g, T, y, escuro, duas) {
    g.save();
    const cor = escuro ? '#fbf2d8' : T.tinta2, fs = duas ? 22 : 17, ic = duas ? 26 : 20, gap = duas ? 12 : 9;
    const a1 = 'Criado por ', a2 = CREDITO.nome, a3 = duas ? '' : '  ·  sugestões e comentários: ' + CREDITO.curto;
    g.font = fs + 'px ' + SANS; const w1 = g.measureText(a1).width, w3 = g.measureText(a3).width; g.font = '700 ' + fs + 'px ' + SANS; const w2 = g.measureText(a2).width;
    const total = ic + gap + w1 + w2 + w3; let x = (W - total) / 2;
    g.globalAlpha = escuro ? .7 : .6; g.strokeStyle = cor; g.fillStyle = cor; g.lineWidth = 1.5;
    rr(g, x, y - ic * .78, ic, ic, ic * .22); g.stroke();
    g.font = '700 ' + Math.round(ic * .6) + 'px ' + SANS; g.textAlign = 'center'; g.fillText('in', x + ic / 2, y - ic * .08); g.textAlign = 'left';
    x += ic + gap; g.font = fs + 'px ' + SANS; g.fillText(a1, x, y); g.font = '700 ' + fs + 'px ' + SANS; g.fillText(a2, x + w1, y); g.font = fs + 'px ' + SANS; g.fillText(a3, x + w1 + w2, y);
    let caixa = { x: (W - total) / 2 - 10, y: y - ic - 6, w: total + 20, h: ic + 16 };
    if (duas) {
      g.globalAlpha = escuro ? .5 : .5; g.font = '19px ' + SANS; g.textAlign = 'center';
      const l2 = 'Sugestões e comentários  ·  ' + CREDITO.curto; g.fillText(l2, W / 2, y + 42); g.textAlign = 'left';
      const w = Math.max(total, g.measureText(l2).width); caixa = { x: (W - w) / 2 - 12, y: y - ic - 8, w: w + 24, h: ic + 66 };
    }
    g.restore();
    return caixa;
  }

  // ---------------- montagem ----------------
  async function planejar(op) {
    const tipo = TIPOS[op.tipo], secoes = tipo.secoes.filter(s => op.secoes[s] !== false && (s !== 'dedicatoria' || op.dedicatoria.trim()));
    let fotos = [];
    if (secoes.includes('fotos')) { try { fotos = (await window.MF_FOTO?.fotosDaColonia?.()) || []; } catch (e) { } fotos = fotos.slice().sort((a, b) => a.id - b.id).slice(0, 60); }
    const paginas = [];
    for (const s of secoes) {
      if (s === 'fotos') { if (!fotos.length) continue; const por = fotos.length <= 10 ? 1 : 2; for (let k = 0; k < fotos.length; k += por) paginas.push({ sec: s, k: k / por, itens: fotos.slice(k, k + por) }); }
      else if (s === 'diario') { const d = (colony.diario || []).slice(); if (!d.length) continue; for (let k = 0; k < Math.min(d.length, 120); k += 4) paginas.push({ sec: s, k: k / 4, itens: d.slice(k, k + 4) }); }
      else if (s === 'linha') { const l = (colony.log || []).slice(-60); if (!l.length) continue; for (let k = 0; k < l.length; k += 16) paginas.push({ sec: s, k: k / 16, itens: l.slice(k, k + 16) }); }
      else if (s === 'acompanhadas') { const d = destaques(); if (!d.length) continue; for (let k = 0; k < d.length; k += 5) paginas.push({ sec: s, k: k / 5, itens: d.slice(k, k + 5) }); }
      else paginas.push({ sec: s, k: 0 });
    }
    const indice = []; paginas.forEach((p, i) => { if (!p.k) indice.push({ sec: p.sec, nome: NOMES_SEC[p.sec], pagina: i + 1 }); });
    const snap = ECO.snapshot(), res = window.MF_TESOUROS?.resumo?.();
    const ctx = {
      tipo, titulo: op.titulo || nomeColonia(), nome: nomeColonia(), dia: dia(), dedicatoria: op.dedicatoria, assinatura: op.assinatura, fotosRetas: op.fotos === 'reta',
      subtitulo: `${snap.season.name} do ${snap.year}º ano · dia ${dia()}`, autor: op.assinatura ? 'por ' + op.assinatura : '',
      chips: [nf(ants.length) + ' formigas', ...(fotos.length ? [fotos.length + (fotos.length > 1 ? ' fotos' : ' foto')] : []), ...(res ? [res.tesouros + '/' + res.total + ' tesouros'] : [])], indice
    };
    return { paginas, ctx };
  }
  function nomeColonia() { try { return SLOTS.nameOf() || 'Meu formigueiro'; } catch (e) { return 'Meu formigueiro'; } }
  async function desenharPagina(c, p, T, ctx, i) {
    const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.filter = 'none'; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.clearRect(0, 0, W, H);
    ctx.pagina = i + 1; await P[p.sec](g, T, ctx, p);
  }
  async function gerar(op, progresso, cancelado) {
    await recursos(); const JS = await carregarJsPDF();
    const T = TEMAS[op.tema] || TEMAS.terra, { paginas, ctx } = await planejar(op);
    const doc = new JS({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    doc.setProperties({ title: ctx.titulo + ' · ' + ctx.tipo.nome, author: op.assinatura || 'Meu Formigueiro', creator: 'Meu Formigueiro' });
    const c = makeCanvas(W, H);
    for (let i = 0; i < paginas.length; i++) {
      progresso?.(i, paginas.length, NOMES_SEC[paginas[i].sec]);
      await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
      if (cancelado?.()) throw new Error('cancelado');
      ctx.credito = null;
      await desenharPagina(c, paginas[i], T, ctx, i);
      // Na última página vai o crédito no rodapé (a contracapa já desenha o dela).
      if (i === paginas.length - 1 && !ctx.credito) { const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; ctx.credito = creditos(g, T, H - 18, false); }
      if (i) doc.addPage('a4', 'portrait');
      doc.addImage(c.toDataURL('image/jpeg', .9), 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
      if (i === paginas.length - 1 && ctx.credito) { const k = 210 / W, r = ctx.credito; doc.link(r.x * k, r.y * k, r.w * k, r.h * k, { url: CREDITO.url }); }
    }
    progresso?.(paginas.length, paginas.length, 'Pronto');
    const base = ctx.titulo.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9 ._-]+/g, '').trim() || 'formigueiro';
    return { blob: doc.output('blob'), nome: `${base} - ${ctx.tipo.nome}.pdf`, paginas: paginas.length };
  }
  async function previaCapa(canvas, op) {
    await recursos(); const T = TEMAS[op.tema] || TEMAS.terra; const { ctx } = await planejar({ ...op, secoes: { ...op.secoes, fotos: true } });
    const c = makeCanvas(W, H); await desenharPagina(c, { sec: 'capa', k: 0 }, T, ctx, 0);
    const g = canvas.getContext('2d'); g.clearRect(0, 0, canvas.width, canvas.height); g.drawImage(c, 0, 0, canvas.width, canvas.height);
  }

  // ---------------- janela de exportação ----------------
  const PREF = 'mf-pdf-prefs';
  function lerPrefs() { try { return JSON.parse(localStorage.getItem(PREF) || '{}'); } catch (e) { return {}; } }
  function abrir(tipoInicial = 'album', voltar = null) {
    const pr = lerPrefs(), op = { tipo: tipoInicial, tema: pr.tema || 'terra', fotos: pr.fotos || 'polaroid', titulo: nomeColonia(), dedicatoria: colony.pdfDedicatoria || '', assinatura: pr.assinatura || (CLOUD?.loggedIn && CLOUD.user ? '@' + CLOUD.user : ''), secoes: {} };
    const ic = (p) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
    const IPDF = '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M9.5 13h5M9.5 16.5h5"/>';
    const temas = Object.entries(TEMAS).map(([k, t]) => `<button type="button" class="pdf-tema${k === op.tema ? ' on' : ''}" data-tema="${k}" style="--a:${t.capaA};--b:${t.capaB};--c:${t.ouro}"><i></i><span>${t.nome}</span></button>`).join('');
    const tipos = Object.entries(TIPOS).map(([k, t]) => `<button type="button" class="pdf-tipo${k === op.tipo ? ' on' : ''}" data-tipo="${k}">${t.nome}</button>`).join('');
    if (voltar && typeof pendingModalParent !== 'undefined') pendingModalParent = voltar;
    let podeCompartilhar = false; try { podeCompartilhar = !!(navigator.canShare && navigator.canShare({ files: [new File(['x'], 'a.pdf', { type: 'application/pdf' })] })); } catch (e) { }
    openModal(`<div class="achievement-heading"><span class="achievement-badge">${ic(IPDF)}</span><div><h2>Exportar em PDF</h2><p class="small-note">Um livrinho com capa, ilustrações e a história da sua colônia.</p></div></div>
      <div class="pdf-box">
        <canvas class="pdf-previa" width="248" height="351" aria-label="Prévia da capa"></canvas>
        <div class="pdf-opts">
          <label class="pdf-lbl">Conteúdo</label><div class="pdf-tipos">${tipos}</div>
          <label class="pdf-lbl">Tema da capa</label><div class="pdf-temas">${temas}</div>
        </div>
      </div>
      <label class="pdf-lbl" for="pdfTitulo">Título</label><input id="pdfTitulo" maxlength="40" value="${esc(op.titulo)}">
      <label class="pdf-lbl" for="pdfAss">Assinatura <small>(opcional)</small></label><input id="pdfAss" maxlength="40" placeholder="ex.: Família Caetano" value="${esc(op.assinatura)}">
      <label class="pdf-lbl" for="pdfDed">Dedicatória <small>(opcional, ganha uma página)</small></label><textarea id="pdfDed" maxlength="260" rows="2" placeholder="Para quem você quer dedicar esta história?">${esc(op.dedicatoria)}</textarea>
      <label class="pdf-lbl">Páginas</label><div class="pdf-secoes" id="pdfSecoes"></div>
      <label class="pdf-lbl">Fotos</label><div class="pdf-tipos" id="pdfFotos"><button type="button" data-f="polaroid" class="pdf-tipo${op.fotos !== 'reta' ? ' on' : ''}">Polaroid com fita</button><button type="button" data-f="reta" class="pdf-tipo${op.fotos === 'reta' ? ' on' : ''}">Moldura dourada</button></div>
      <div class="pdf-saida" id="pdfSaida">
        <div class="pdf-progresso" id="pdfProg"><div><i></i></div><span>Preparando o PDF…</span></div>
        <div class="pdf-acoes"><button type="button" class="pdf-especial" id="pdfBaixar" disabled><span class="pdf-esp-brilho" aria-hidden="true"></span><i class="pdf-esp-st s1" aria-hidden="true"></i><i class="pdf-esp-st s2" aria-hidden="true"></i>${ic('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>')}<span class="pdf-esp-txt">Baixar PDF</span></button>${podeCompartilhar ? `<button type="button" class="pdf-share" id="pdfShare" disabled aria-label="Compartilhar">${ic('<circle cx="6" cy="12" r="2.4"/><circle cx="18" cy="6" r="2.4"/><circle cx="18" cy="18" r="2.4"/><path d="m8.2 10.9 7.6-3.8M8.2 13.1l7.6 3.8"/>')}</button>` : ''}</div>
      </div>`, () => {
      const sh = $('sheet'), prev = sh.querySelector('.pdf-previa'), saida = $('pdfSaida'), prog = $('pdfProg'), bBaixar = $('pdfBaixar'), bShare = $('pdfShare');
      // O PDF se refaz sozinho a cada mudança: os botões sempre entregam o que está na tela.
      let token = 0, atual = null, tGerar = 0, tPrev = 0;
      const status = (t, frac) => { prog.querySelector('span').textContent = t; if (frac != null) prog.querySelector('i').style.width = Math.round(frac * 100) + '%'; };
      const pronto = ok => { bBaixar.disabled = !ok; if (bShare) bShare.disabled = !ok; saida.classList.toggle('ok', !!ok); };
      const salvarPrefs = () => { try { localStorage.setItem(PREF, JSON.stringify({ tema: op.tema, fotos: op.fotos, assinatura: op.assinatura })); } catch (e) { } colony.pdfDedicatoria = op.dedicatoria.slice(0, 260); try { saveSoon(); } catch (e) { } };
      const gerarAgora = async () => {
        const meu = ++token; pronto(false); salvarPrefs();
        if (atual) { URL.revokeObjectURL(atual.url); atual = null; }
        try {
          const r = await gerar(op, (i, n, nome) => { if (meu === token) status(i < n ? `Montando página ${i + 1} de ${n} · ${nome}` : 'Finalizando…', i / Math.max(1, n)); }, () => meu !== token || !document.body.contains(saida));
          if (meu !== token) return;
          atual = { ...r, url: URL.createObjectURL(r.blob), arq: new File([r.blob], r.nome, { type: 'application/pdf' }) };
          status(`Pronto · ${r.paginas} páginas · ${(r.blob.size / 1048576).toFixed(1).replace('.', ',')} MB`, 1); pronto(true); sfx('goal');
        } catch (e) { if (meu === token && e.message !== 'cancelado') { console.warn('PDF', e); status('Não deu para montar o PDF. Verifique a conexão e mude qualquer opção para tentar de novo.', 0); } }
      };
      const agendar = (ms = 700) => { token++; pronto(false); status('Atualizando o PDF…', 0); clearTimeout(tGerar); tGerar = setTimeout(gerarAgora, ms); };
      const atualizarPrevia = () => { clearTimeout(tPrev); tPrev = setTimeout(() => previaCapa(prev, op).catch(e => console.warn('PDF prévia', e)), 180); };
      const mudou = (ms) => { atualizarPrevia(); agendar(ms); };
      const secoesUI = () => {
        const box = $('pdfSecoes'); box.innerHTML = TIPOS[op.tipo].secoes.filter(s => s !== 'capa').map(s => `<label class="pdf-chk"><input type="checkbox" data-s="${s}" ${op.secoes[s] === false ? '' : 'checked'}><span>${NOMES_SEC[s]}</span></label>`).join('');
        box.querySelectorAll('input').forEach(i => i.onchange = () => { op.secoes[i.dataset.s] = i.checked; sfx('click'); agendar(); });
      };
      secoesUI(); atualizarPrevia(); agendar(350);
      sh.querySelectorAll('[data-tema]').forEach(b => b.onclick = () => { op.tema = b.dataset.tema; sh.querySelectorAll('[data-tema]').forEach(x => x.classList.toggle('on', x === b)); sfx('uiPaper'); mudou(); });
      sh.querySelectorAll('[data-tipo]').forEach(b => b.onclick = () => { op.tipo = b.dataset.tipo; sh.querySelectorAll('[data-tipo]').forEach(x => x.classList.toggle('on', x === b)); sfx('uiPaper'); secoesUI(); mudou(); });
      sh.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { op.fotos = b.dataset.f; sh.querySelectorAll('[data-f]').forEach(x => x.classList.toggle('on', x === b)); sfx('click'); agendar(); });
      $('pdfTitulo').oninput = e => { op.titulo = e.target.value.trim() || nomeColonia(); mudou(1200); };
      $('pdfAss').oninput = e => { op.assinatura = e.target.value.trim(); mudou(1200); };
      $('pdfDed').oninput = e => { op.dedicatoria = e.target.value; agendar(1400); };
      bBaixar.onclick = () => { if (!atual) return; sfx('achievement'); const a = document.createElement('a'); a.href = atual.url; a.download = atual.nome; document.body.append(a); a.click(); a.remove(); };
      if (bShare) bShare.onclick = () => { if (atual) navigator.share({ files: [atual.arq], title: atual.nome }).catch(() => { }); };
    });
  }
  // Botão especial (dourado, com brilho passando e estrelinhas).
  const LIVRO_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19"/><path d="m12 6.6 1 2 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3z" fill="currentColor" stroke-width="1"/></svg>';
  function botao(id) {
    return `<button type="button" id="${id}" class="pdf-especial" aria-label="Criar livro em PDF" title="Criar livro em PDF"><span class="pdf-esp-brilho" aria-hidden="true"></span><i class="pdf-esp-st s1" aria-hidden="true"></i><i class="pdf-esp-st s2" aria-hidden="true"></i><i class="pdf-esp-st s3" aria-hidden="true"></i>${LIVRO_IC}<span class="pdf-esp-txt">PDF</span></button>`;
  }
  window.MF_PDF = { botao, abrir, gerar, previaCapa, TEMAS, TIPOS, _planejar: planejar, _pagina: desenharPagina };
})();
