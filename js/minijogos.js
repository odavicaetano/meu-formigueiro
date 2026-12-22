// Minijogos do formigueiro: partidas curtas, calmas e sem derrota dura.
// Abrem por cima do jogo (que pausa), com X para fechar, e dão pequenas recompensas
// à colônia no modo normal. No Modo Observação são só pela diversão.
(function () {
  'use strict';

  const W = 360, H = 460;
  const TAU = Math.PI * 2;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const som = k => { try { audioInit(); sfx(k); } catch (_) {} };
  const vibra = ms => { try { navigator.vibrate && navigator.vibrate(ms || 8); } catch (_) {} };

  // ---------- ícones ----------
  const IC = {
    trilha: '<path d="M4 19c3-1 3-5 7-6s4-5 9-7"/><circle cx="4" cy="19" r="1.6"/><circle cx="20" cy="6" r="1.6"/>',
    corte: '<path d="M12 21C6 18 4 12 6 6c5 0 10 3 11 9-1 3-3 5-5 6z"/><path d="M12 21c0-5-1-9-4-13"/>',
    jardim: '<circle cx="8" cy="10" r="3.4"/><circle cx="15" cy="8" r="3"/><circle cx="14.5" cy="15" r="3.6"/><path d="M4 20h16"/>',
    resgate: '<path d="M4 20V9l8-5 8 5v11"/><path d="M9 20v-6h6v6"/><path d="M7 11h2M15 11h2"/>',
    revoada: '<path d="M12 9c-2-4-7-5.5-9-4 0 4 3.5 7 9 7M12 9c2-4 7-5.5 9-4 0 4-3.5 7-9 7"/><path d="M12 8v11"/>',
    defesa: '<path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6z"/>',
    ordem: '<ellipse cx="7" cy="9" rx="2.2" ry="3"/><path d="M13 7c3 0 5 2 5 4.5S16 16 13 16"/><rect x="5" y="15" width="5" height="5" rx="2.4"/>',
    tesouro: '<path d="M4 10h16v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M4 10a8 5 0 0 1 16 0"/><path d="M12 13v3"/>',
    ritmo: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
    contar: '<circle cx="12" cy="12" r="8"/><path d="M9 9.5h1.5M13.5 9.5H15M8.5 14.5c2 2 5 2 7 0"/>',
    estrela: '<path d="m12 3.6 2.5 5.2 5.7.8-4.1 4 1 5.6-5.1-2.7-5.1 2.7 1-5.6-4.1-4 5.7-.8z"/>',
    x: '<path d="m7.5 7.5 9 9M16.5 7.5l-9 9"/>',
    de_novo: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v5h5"/>',
    voltar: '<path d="M10 6 4 12l6 6M4 12h16"/>',
    folha: '<path d="M5 19c0-8 5-13 14-14 0 9-5 14-14 14z"/><path d="M5 19 13 11"/>',
    jogos: '<rect x="3" y="7" width="18" height="11" rx="5"/><path d="M8 10.5v4M6 12.5h4"/><circle cx="15.5" cy="11.5" r="1"/><circle cx="17.5" cy="13.8" r="1"/>',
  };
  const ic = (k, sw, cheio) => `<svg viewBox="0 0 24 24" fill="${cheio ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="${sw || 1.9}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;

  // ---------- desenho compartilhado ----------
  // Mesmos desenhos do formigueiro: drawAnt, textura de solo, fungo e crias do jogo.
  const CARGA = { '#f2b84b': 'morsel', '#5fae4e': 'leaf' };
  const TIPO = { '#1f1a15': 'army', '#7a2e14': 'soldier' };
  function formiga(g, x, y, ang, s, t, carga, cor, perfil) {
    if (typeof drawAnt !== 'function') return;
    const tipo = TIPO[cor] || 'worker', c = carga ? (CARGA[carga] || 'leaf') : null;
    try { drawAnt(g, x, y, ang, s * 2.7, t * 9, true, c, tipo, t, perfil ? undefined : { pitch: 1.25 }); } catch (e) {}
  }
  let padraoTerra = null, padraoTunel = null;
  function fundoTerra(g, seed) {
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#b8723f'); gr.addColorStop(1, '#9d5c33'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    try { if (!padraoTerra && typeof soilGrainPattern === 'function') padraoTerra = soilGrainPattern(g); } catch (e) {}
    if (padraoTerra) { g.save(); g.scale(1.6, 1.6); g.fillStyle = padraoTerra; g.fillRect(0, 0, W, H); g.restore(); }
    let s = seed || 7; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${r() < .6 ? '70,36,18' : '235,180,130'},${.08 + r() * .08})`; g.beginPath(); g.ellipse(r() * W, r() * H, 1.5 + r() * 3, 1 + r() * 2, r() * 3, 0, TAU); g.fill(); }
  }
  function tunel(g) {
    try { if (!padraoTunel && typeof ART !== 'undefined' && ART.inter) padraoTunel = g.createPattern(ART.inter, 'repeat'); } catch (e) {}
    return padraoTunel || '#5a3520';
  }
  function pedra(g, x, y, r) {
    g.fillStyle = '#8f8a80'; g.beginPath(); g.ellipse(x, y, r, r * .82, .3, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.ellipse(x - r * .25, y - r * .25, r * .45, r * .3, .3, 0, TAU); g.fill();
  }
  function texto(g, t, x, y, tam, cor, al) { g.font = `700 ${tam || 15}px "Trebuchet MS",system-ui,sans-serif`; g.textAlign = al || 'center'; g.fillStyle = cor || '#fff8ec'; g.fillText(t, x, y); }
  function bolha(g, t, y) {
    g.font = '700 14px "Trebuchet MS",system-ui,sans-serif'; const w = g.measureText(t).width + 26;
    g.fillStyle = 'rgba(40,24,10,.62)'; rr(g, W / 2 - w / 2, y - 18, w, 28, 14); g.fill(); texto(g, t, W / 2, y + 1, 14);
  }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function ninho(g, x, y) { g.fillStyle = '#3b2213'; g.beginPath(); g.ellipse(x, y, 22, 14, 0, 0, TAU); g.fill(); g.strokeStyle = '#c98b55'; g.lineWidth = 3; g.stroke(); }
  function comida(g, x, y, t) { g.save(); g.translate(x, y); g.rotate(Math.sin(t * 2) * .05); g.fillStyle = '#e8a33a'; g.beginPath(); g.arc(0, 0, 13, 0, TAU); g.fill(); g.fillStyle = '#f6cf6b'; g.beginPath(); g.arc(-4, -4, 5, 0, TAU); g.fill(); g.restore(); }

  // ================= 1. Trilha de feromônio =================
  function trilha(api) {
    const food = { x: rnd(250, 315), y: rnd(60, 110) }, nest = { x: rnd(45, 100), y: rnd(370, 410) };
    const obst = []; let tries = 0;
    while (obst.length < 6 && tries++ < 200) {
      const o = { x: rnd(40, 320), y: rnd(130, 340), r: rnd(16, 30), agua: Math.random() < .35 };
      if (dist(o, food) > 60 && dist(o, nest) > 60 && obst.every(p => dist(p, o) > p.r + o.r + 18)) obst.push(o);
    }
    let pts = [], desenhando = false, andando = null, erro = '', erroT = 0;
    const reta = dist(food, nest);
    function valida() {
      if (pts.length < 6) return 'Desenhe um caminho inteiro';
      if (dist(pts[0], food) > 34 && dist(pts[pts.length - 1], food) > 34) return 'Comece na comida';
      if (dist(pts[0], nest) > 34 && dist(pts[pts.length - 1], nest) > 34) return 'Termine no ninho';
      for (const p of pts) for (const o of obst) if (dist(p, o) < o.r + 3) return o.agua ? 'A trilha passou pela poça' : 'A trilha passou pela pedra';
      return '';
    }
    return {
      instr: 'Desenhe a trilha da comida até o ninho, desviando das pedras e poças',
      down(p) { if (andando) return; pts = [p]; desenhando = true; som('editorDraw'); },
      move(p) { if (!desenhando) return; const u = pts[pts.length - 1]; if (dist(u, p) > 5) pts.push(p); },
      up() {
        if (!desenhando) return; desenhando = false; const e = valida();
        if (e) { erro = e; erroT = 2; som('uiPaper'); vibra(14); pts = []; return; }
        if (dist(pts[0], nest) < dist(pts[0], food)) pts.reverse();
        let L = 0; for (let i = 1; i < pts.length; i++) L += dist(pts[i - 1], pts[i]);
        andando = { L, t: 0 }; som('antWhistle');
      },
      tick(dt) {
        erroT -= dt;
        if (andando) { andando.t += dt; if (andando.t > 3.4 && !andando.fim) { andando.fim = 1; const r = andando.L / reta, est = r < 1.35 ? 3 : r < 1.7 ? 2 : 1;
          api.fim(est, est === 3 ? 'Trilha perfeita!' : 'Comida no ninho!', `Trilha ${Math.round(andando.L / reta * 100)}% do caminho mais curto`, () => api.folhas(est * 2)); } }
      },
      draw(g, t) {
        fundoTerra(g, 11);
        for (const o of obst) { if (o.agua) { g.fillStyle = 'rgba(90,150,190,.75)'; g.beginPath(); g.ellipse(o.x, o.y, o.r, o.r * .75, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(220,240,255,.5)'; g.lineWidth = 2; g.stroke(); } else pedra(g, o.x, o.y, o.r); }
        ninho(g, nest.x, nest.y); comida(g, food.x, food.y, t);
        if (pts.length > 1) {
          g.strokeStyle = andando ? 'rgba(255,214,110,.55)' : 'rgba(255,226,150,.9)'; g.lineWidth = 5; g.setLineDash([2, 9]); g.lineCap = 'round';
          g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (const p of pts) g.lineTo(p.x, p.y); g.stroke(); g.setLineDash([]);
        }
        if (andando) {
          const seg = []; let acc = 0; for (let i = 1; i < pts.length; i++) { const d = dist(pts[i - 1], pts[i]); seg.push([acc, d, pts[i - 1], pts[i]]); acc += d; }
          for (let k = 0; k < 6; k++) {
            const u = ((andando.t * 120 - k * 26) % (andando.L + 60)); if (u < 0 || u > andando.L) continue;
            const s = seg.find(s => u >= s[0] && u <= s[0] + s[1]) || seg[seg.length - 1], f = (u - s[0]) / (s[1] || 1);
            formiga(g, s[2].x + (s[3].x - s[2].x) * f, s[2].y + (s[3].y - s[2].y) * f, Math.atan2(s[3].y - s[2].y, s[3].x - s[2].x) + Math.PI, 1.1, t + k, '#f2b84b');
          }
        } else formiga(g, food.x - 18, food.y + 8, Math.sin(t) * .3, 1.1, t * .4);
        if (erroT > 0) bolha(g, erro, 30);
      },
    };
  }

  // ================= 2. Corte de folha =================
  function corte(api) {
    const alvos = [{ x: 115, y: 170, r: 38 }, { x: 240, y: 205, r: 30 }, { x: 165, y: 300, r: 34 }];
    let i = 0, pts = [], notas = [], desenhando = false, flash = 0;
    function nota(alvo) {
      if (pts.length < 8) return 0;
      const dentro = (x, y) => { let c = false; for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) { const p = pts[a], q = pts[b]; if ((p.y > y) !== (q.y > y) && x < (q.x - p.x) * (y - p.y) / (q.y - p.y) + p.x) c = !c; } return c; };
      let inter = 0, uni = 0;
      for (let x = alvo.x - alvo.r * 1.8; x < alvo.x + alvo.r * 1.8; x += 4) for (let y = alvo.y - alvo.r * 1.8; y < alvo.y + alvo.r * 1.8; y += 4) {
        const A = Math.hypot(x - alvo.x, y - alvo.y) < alvo.r, B = dentro(x, y); if (A && B) inter++; if (A || B) uni++;
      }
      return uni ? inter / uni : 0;
    }
    return {
      instr: 'Recorte cada pedaço seguindo o pontilhado, com um traço só',
      down(p) { if (i >= alvos.length) return; pts = [p]; desenhando = true; },
      move(p) { if (desenhando && dist(pts[pts.length - 1], p) > 4) { pts.push(p); if (pts.length % 6 === 0) som('cut'); } },
      up() {
        if (!desenhando) return; desenhando = false; const n = nota(alvos[i]);
        if (n < .3) { pts = []; som('uiPaper'); vibra(14); return; }
        notas.push(n); alvos[i].feito = pts.slice(); alvos[i].n = n; i++; pts = []; flash = 1; som(n > .75 ? 'careReward' : 'leaf'); vibra(8);
        if (i >= alvos.length) { const m = notas.reduce((a, b) => a + b) / notas.length, est = m > .78 ? 3 : m > .6 ? 2 : 1;
          setTimeout(() => api.fim(est, est === 3 ? 'Cortes certinhos!' : 'Folha recortada!', `Precisão média de ${Math.round(m * 100)}%`, () => api.folhas(est + 2)), 600); }
      },
      tick(dt) { flash = Math.max(0, flash - dt * 2); },
      draw(g, t) {
        g.fillStyle = '#e9dcb9'; g.fillRect(0, 0, W, H);
        g.save(); g.translate(180, 235); g.rotate(-.18);
        g.fillStyle = '#5fae4e'; g.beginPath(); g.moveTo(0, -200); g.bezierCurveTo(150, -150, 160, 110, 0, 200); g.bezierCurveTo(-160, 110, -150, -150, 0, -200); g.fill();
        g.strokeStyle = '#3f8a35'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -195); g.lineTo(0, 200); g.stroke();
        g.lineWidth = 1.5; for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(0, k * 45); g.lineTo(-90, k * 45 - 50); g.moveTo(0, k * 45); g.lineTo(90, k * 45 - 50); g.stroke(); }
        g.restore();
        alvos.forEach((a, k) => {
          if (a.feito) { g.fillStyle = '#e9dcb9'; g.beginPath(); a.feito.forEach((p, j) => j ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.closePath(); g.fill(); g.strokeStyle = '#3f8a35'; g.lineWidth = 1.5; g.stroke(); return; }
          g.strokeStyle = k === i ? '#fff8ec' : 'rgba(255,248,236,.45)'; g.lineWidth = 2.5; g.setLineDash([5, 6]); g.lineDashOffset = -t * 12;
          g.beginPath(); g.arc(a.x, a.y, a.r, 0, TAU); g.stroke(); g.setLineDash([]);
        });
        if (pts.length > 1) { g.strokeStyle = '#3d2a17'; g.lineWidth = 2.5; g.beginPath(); pts.forEach((p, j) => j ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.stroke(); }
        if (flash) { g.fillStyle = `rgba(255,255,255,${flash * .25})`; g.fillRect(0, 0, W, H); }
        texto(g, `${Math.min(i + 1, 3)} / 3`, W - 18, 26, 14, '#5b3c1c', 'right');
        formiga(g, 40, 420, -.4, 1.4, t * .5);
      },
    };
  }

  // ================= 3. Jardineira de fungo =================
  function jardim(api) {
    const cel = []; for (let a = 0; a < 70; a++) { const ang = rnd(0, TAU), r = Math.sqrt(Math.random()) * 140; cel.push({ x: 180 + Math.cos(ang) * r * 1.05, y: 240 + Math.sin(ang) * r * .95, r: rnd(13, 20), mofo: 0 }); }
    let tempo = 35, prox = 1.2, limpos = 0, fim = false;
    return {
      instr: 'Toque nas manchas de mofo para as jardineiras limparem o fungo',
      down(p) { for (const c of cel) if (c.mofo > 0 && Math.hypot(c.x - p.x, c.y - p.y) < c.r + 12) { c.mofo = 0; c.brilho = 1; limpos++; som('careBrush'); vibra(6); } },
      tick(dt) {
        if (fim) return; tempo -= dt; prox -= dt;
        if (prox <= 0) { prox = cl(1.6 - (35 - tempo) * .02, .7, 1.6); const l = cel.filter(c => !c.mofo); if (l.length) l[(Math.random() * l.length) | 0].mofo = .05; }
        for (const c of cel) { if (c.mofo > 0) { c.mofo = Math.min(1, c.mofo + dt * .12); if (c.mofo >= 1 && Math.random() < dt * .25) { const v = cel.find(o => !o.mofo && Math.hypot(o.x - c.x, o.y - c.y) < 40); if (v) v.mofo = .05; } } c.brilho = Math.max(0, (c.brilho || 0) - dt * 2); }
        if (tempo <= 0) { fim = true; const saude = cel.filter(c => !c.mofo).length / cel.length, est = saude > .9 ? 3 : saude > .75 ? 2 : 1;
          api.fim(est, est === 3 ? 'Jardim impecável!' : 'Jardim cuidado!', `${Math.round(saude * 100)}% do fungo saudável · ${limpos} manchas limpas`, () => api.fungo(est)); }
      },
      draw(g, t) {
        fundoTerra(g, 3); g.fillStyle = tunel(g); g.beginPath(); g.ellipse(180, 240, 165, 150, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(40,20,8,.3)'; g.fill();
        for (const c of cel) {
          const spr = typeof ART !== 'undefined' && ART.fungus && ART.fungus.length ? ART.fungus[(c.k || (c.k = 1 + (Math.random() * 97 | 0))) % ART.fungus.length] : null;
          if (spr) g.drawImage(spr, c.x - c.r * 1.25, c.y - c.r * 1.4, c.r * 2.5, c.r * 2.5);
          else { g.fillStyle = '#eee6d3'; g.beginPath(); g.arc(c.x, c.y, c.r, 0, TAU); g.fill(); }
          if (c.mofo > 0) { g.fillStyle = `rgba(70,110,60,${.35 + c.mofo * .55})`; g.beginPath(); g.arc(c.x, c.y, c.r * (.4 + c.mofo * .7), 0, TAU); g.fill(); g.fillStyle = `rgba(30,60,30,${c.mofo * .6})`; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(c.x + Math.cos(k * 1.7) * c.r * .4, c.y + Math.sin(k * 2.3) * c.r * .4, 2, 0, TAU); g.fill(); } }
          if (c.brilho) { g.strokeStyle = `rgba(255,230,140,${c.brilho})`; g.lineWidth = 3; g.beginPath(); g.arc(c.x, c.y, c.r + 6 * (1 - c.brilho), 0, TAU); g.stroke(); }
        }
        for (let k = 0; k < 3; k++) formiga(g, 180 + Math.cos(t * .5 + k * 2.1) * 120, 240 + Math.sin(t * .5 + k * 2.1) * 110, t * .5 + k * 2.1 + Math.PI / 2, 1.1, t + k);
        texto(g, `${Math.max(0, Math.ceil(tempo))}s`, W - 16, 26, 15, '#fff8ec', 'right');
      },
    };
  }

  // ================= 4. Resgate no soterramento =================
  function resgate(api) {
    const C = 7, L = 8, T = 44, ox = (W - C * T) / 2, oy = 70;
    let grade, otimo;
    function bfs(gr) {
      // custo: cavar (1) custa 1, aberto (0) custa 0; pedra (2) bloqueia. Parte das formigas presas.
      const custo = Array.from({ length: L }, () => Array(C).fill(1e9));
      const pq = [[0, 0, 3], [0, 0, 4]]; custo[3][0] = custo[4][0] = 0;
      while (pq.length) { pq.sort((a, b) => a[0] - b[0]); const [c, x, y] = pq.shift(); if (c > custo[y][x]) continue; if (x === C - 1) return c;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= C || ny >= L || gr[ny][nx] === 2) continue; const nc = c + (gr[ny][nx] === 1 ? 1 : 0); if (nc < custo[ny][nx]) { custo[ny][nx] = nc; pq.push([nc, nx, ny]); } } }
      return 1e9;
    }
    do { grade = Array.from({ length: L }, () => Array.from({ length: C }, () => Math.random() < .26 ? 2 : 1)); grade[3][0] = grade[4][0] = 0; otimo = bfs(grade); } while (otimo > 9 || otimo < 4);
    let cavadas = 0, saiu = null, poeira = [];
    function conectado() {
      const vis = new Set(), fila = [[0, 3], [0, 4]]; fila.forEach(p => vis.add(p + ''));
      while (fila.length) { const [x, y] = fila.shift(); if (x === C - 1) return true; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, k = [nx, ny] + ''; if (nx < 0 || ny < 0 || nx >= C || ny >= L || vis.has(k) || grade[ny][nx] !== 0) continue; vis.add(k); fila.push([nx, ny]); } }
      return false;
    }
    function vizinhoAberto(x, y) { return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => grade[y + dy] && grade[y + dy][x + dx] === 0); }
    return {
      instr: 'Formigas ficaram presas. Toque na terra ao lado do túnel para cavar até a saída',
      down(p) {
        if (saiu) return; const x = Math.floor((p.x - ox) / T), y = Math.floor((p.y - oy) / T);
        if (x < 0 || y < 0 || x >= C || y >= L) return;
        if (grade[y][x] === 2) { som('uiPaper'); vibra(12); return; }
        if (grade[y][x] !== 1 || !vizinhoAberto(x, y)) return;
        grade[y][x] = 0; cavadas++; som('dig'); vibra(6);
        for (let k = 0; k < 8; k++) poeira.push({ x: ox + x * T + T / 2, y: oy + y * T + T / 2, vx: rnd(-60, 60), vy: rnd(-80, 10), v: 1 });
        if (conectado()) { saiu = { t: 0 }; som('antWhistle'); const est = cavadas <= otimo ? 3 : cavadas <= otimo + 3 ? 2 : 1;
          setTimeout(() => api.fim(est, 'Formigas resgatadas!', `${cavadas} grãos cavados · o caminho mais curto pedia ${otimo}`, () => api.folhas(est)), 2200); }
      },
      tick(dt) { if (saiu) saiu.t += dt; poeira.forEach(q => { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 200 * dt; q.v -= dt * 1.6; }); poeira = poeira.filter(q => q.v > 0); },
      draw(g, t) {
        fundoTerra(g, 5);
        for (let y = 0; y < L; y++) for (let x = 0; x < C; x++) {
          const v = grade[y][x], px = ox + x * T, py = oy + y * T;
          if (v === 0) { g.fillStyle = tunel(g); g.fillRect(px, py, T, T); g.fillStyle = 'rgba(40,20,8,.25)'; g.fillRect(px, py, T, T); }
          else if (v === 1) { g.fillStyle = (x + y) % 2 ? 'rgba(255,220,180,.07)' : 'rgba(60,30,10,.05)'; g.fillRect(px + 1, py + 1, T - 2, T - 2); g.strokeStyle = 'rgba(70,36,16,.18)'; g.lineWidth = 1; g.strokeRect(px + .5, py + .5, T - 1, T - 1); g.fillStyle = 'rgba(60,30,10,.18)'; g.beginPath(); g.arc(px + 12, py + 14, 3, 0, TAU); g.arc(px + 30, py + 28, 2.4, 0, TAU); g.fill(); if (vizinhoAberto(x, y) && !saiu) { g.strokeStyle = 'rgba(255,230,170,.55)'; g.lineWidth = 2; g.strokeRect(px + 3, py + 3, T - 6, T - 6); } }
          else pedra(g, px + T / 2, py + T / 2, T * .44);
        }
        g.fillStyle = '#86c56a'; g.fillRect(ox + C * T, oy, 6, L * T); texto(g, 'saída', ox + C * T - 2, oy - 10, 12, '#fff8ec', 'right');
        const n = 4; for (let k = 0; k < n; k++) {
          let x = ox + T * .5 + (k % 2) * 14, y = oy + T * 3.4 + (k >> 1) * 22, a = Math.sin(t * 3 + k) * .4;
          if (saiu) { x += saiu.t * 140 - k * 18; a = 0; }
          formiga(g, Math.min(x, W + 30), y, a, 1.1, t * (saiu ? 1 : .3) + k, null, null, true);
        }
        poeira.forEach(q => { g.fillStyle = `rgba(200,150,100,${q.v})`; g.beginPath(); g.arc(q.x, q.y, 2.5, 0, TAU); g.fill(); });
        texto(g, `Cavadas: ${cavadas}`, 16, 40, 14, '#fff8ec', 'left');
      },
    };
  }

  // ================= 5. Revoada =================
  function revoada(api) {
    const voo = { x: 80, y: 230, vy: 0 }; let alvoY = 230, tempo = 26, vidas = 3, inim = [], prox = 1.4, inv = 0, fim = false, pouso = null, luzes = [];
    for (let k = 0; k < 40; k++) luzes.push({ x: rnd(0, W), y: rnd(0, 300), r: rnd(.6, 1.8) });
    return {
      instr: 'Arraste para guiar a içá no voo, desviando de pássaros e morcegos',
      down(p) { alvoY = p.y; }, move(p) { alvoY = p.y; }, up() {},
      tick(dt) {
        if (fim) { if (pouso) { pouso.t += dt; voo.x += (240 - voo.x) * dt * 1.5; voo.y += (380 - voo.y) * dt * 1.5; } return; }
        tempo -= dt; inv = Math.max(0, inv - dt);
        voo.y += (cl(alvoY, 40, 330) - voo.y) * Math.min(1, dt * 5);
        prox -= dt; if (prox <= 0 && tempo > 2) { prox = rnd(.8, 1.5); inim.push({ x: W + 30, y: rnd(50, 330), v: rnd(110, 170), tipo: Math.random() < .5 ? 'passaro' : 'morcego', f: rnd(0, 6) }); }
        for (const e of inim) { e.x -= e.v * dt; e.y += Math.sin(e.f + e.x * .03) * 30 * dt; if (!inv && Math.hypot(e.x - voo.x, e.y - voo.y) < 22) { vidas--; inv = 1.4; som('scare'); vibra(30); } }
        inim = inim.filter(e => e.x > -40);
        if (vidas <= 0 || tempo <= 0) { fim = true;
          if (vidas > 0) { pouso = { t: 0 }; som('sprout'); setTimeout(() => api.fim(vidas, 'Nova rainha pousou!', `Voo completo com ${vidas} ${vidas > 1 ? 'vidas' : 'vida'} · uma nova colônia pode nascer`, () => api.memoria('revoada')), 1800); }
          else api.fim(1, 'O voo foi curto', 'Nem toda içá chega longe, mas outras virão na próxima revoada', null); }
      },
      draw(g, t) {
        const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#26305a'); gr.addColorStop(.7, '#7b5a7a'); gr.addColorStop(1, '#c98b6a'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
        luzes.forEach(l => { g.fillStyle = `rgba(255,250,220,${.4 + .4 * Math.sin(t * 2 + l.x)})`; g.beginPath(); g.arc((l.x - t * 8) % W + (l.x - t * 8 < 0 ? W : 0), l.y, l.r, 0, TAU); g.fill(); });
        g.fillStyle = '#3e6b3a'; g.beginPath(); g.moveTo(0, 400); for (let x = 0; x <= W; x += 20) g.lineTo(x, 392 + Math.sin(x * .03 + t * .3) * 8); g.lineTo(W, H); g.lineTo(0, H); g.fill();
        for (const e of inim) {
          if (typeof drawBird === 'function' && e.tipo !== 'morcego') { try { drawBird(g, { kind: e.f > 3 ? 'sabia' : 'bird', state: 'fly', x: e.x, y: e.y, dir: -1, t: 0 }, t + e.f); continue; } catch (er) {} }
          g.save(); g.translate(e.x, e.y); g.fillStyle = e.tipo === 'morcego' ? '#2b2235' : '#6a4b3a'; const b = Math.sin(t * 14 + e.f) * 6;
          g.beginPath(); g.ellipse(0, 0, 9, 6, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(-2, 0); g.lineTo(-10, -8 - b); g.lineTo(6, -2); g.lineTo(-10, 8 + b * (e.tipo === 'morcego' ? -1 : .3)); g.fill();
          if (e.tipo === 'passaro') { g.fillStyle = '#e8a33a'; g.beginPath(); g.moveTo(-9, 0); g.lineTo(-15, 2); g.lineTo(-9, 3); g.fill(); }
          g.restore();
        }
        if (!(inv && Math.floor(t * 10) % 2)) {
          g.save(); g.translate(voo.x, voo.y); g.fillStyle = 'rgba(230,240,255,.6)'; const b = Math.sin(t * 30) * .5;
          g.beginPath(); g.ellipse(-2, -8, 14, 5, -.4 + b * .3, 0, TAU); g.fill(); g.beginPath(); g.ellipse(-2, 7, 13, 4.5, .4 - b * .3, 0, TAU); g.fill(); g.restore();
          formiga(g, voo.x, voo.y, 0, 1.4, t * .2, null, '#7a2e14', true);
        }
        for (let k = 0; k < 3; k++) { g.fillStyle = k < vidas ? '#ffcf4a' : 'rgba(255,255,255,.25)'; g.beginPath(); g.arc(20 + k * 18, 28, 6, 0, TAU); g.fill(); }
        texto(g, `${Math.max(0, Math.ceil(tempo))}s`, W - 16, 32, 15, '#fff8ec', 'right');
      },
    };
  }

  // ================= 6. Defesa do olheiro =================
  function defesa(api) {
    let tempo = 30, prox = .8, inv = [], ok = 0, entraram = 0, fim = false, golpes = [];
    const raias = [90, 180, 270];
    return {
      instr: 'Formigas invasoras descem pela entrada. Toque nelas para os soldados defenderem',
      down(p) {
        let alvo = null, md = 34; for (const e of inv) { const d = Math.hypot(e.x - p.x, e.y - p.y); if (!e.morto && d < md) { md = d; alvo = e; } }
        if (alvo) { alvo.morto = .6; ok++; golpes.push({ x: alvo.x, y: alvo.y, v: 1 }); som('squish'); vibra(10); } else som('click');
      },
      tick(dt) {
        if (fim) return; tempo -= dt; prox -= dt;
        if (prox <= 0 && tempo > 1) { prox = cl(1.15 - (30 - tempo) * .018, .55, 1.15); inv.push({ x: raias[(Math.random() * 3) | 0] + rnd(-14, 14), y: -10, v: rnd(48, 70) }); }
        for (const e of inv) { if (e.morto) { e.morto -= dt; continue; } e.y += e.v * dt; if (e.y > 400 && !e.dentro) { e.dentro = 1; entraram++; som('alarm'); } }
        inv = inv.filter(e => (!e.morto || e.morto > 0) && !e.dentro); golpes.forEach(q => q.v -= dt * 2.5); golpes = golpes.filter(q => q.v > 0);
        if (tempo <= 0) { fim = true; const tot = ok + entraram, taxa = tot ? ok / tot : 1, est = taxa > .9 ? 3 : taxa > .7 ? 2 : 1;
          api.fim(est, est === 3 ? 'Ninho protegido!' : 'Invasão contida!', `${ok} invasoras afastadas · ${entraram} chegaram ao ninho`, () => api.folhas(est)); }
      },
      draw(g, t) {
        fundoTerra(g, 9); g.fillStyle = '#86c56a'; g.fillRect(0, 0, W, 24);
        for (const x of raias) { g.fillStyle = tunel(g); g.fillRect(x - 22, 24, 44, 380); g.fillStyle = 'rgba(40,20,8,.22)'; g.fillRect(x - 22, 24, 44, 380); }
        g.fillStyle = '#2a170c'; g.beginPath(); g.ellipse(180, 430, 170, 40, 0, 0, TAU); g.fill(); texto(g, 'ninho', 180, 438, 13, '#e9c99a');
        for (const x of raias) formiga(g, x, 395, -Math.PI / 2, 1.3, t * .4, null, '#7a2e14');
        for (const e of inv) { g.globalAlpha = e.morto ? Math.max(0, e.morto / .6) : 1; formiga(g, e.x, e.y, Math.PI / 2, 1.2, t, null, '#1f1a15'); g.globalAlpha = 1; }
        golpes.forEach(q => { g.strokeStyle = `rgba(255,220,120,${q.v})`; g.lineWidth = 3; g.beginPath(); g.arc(q.x, q.y, 18 + (1 - q.v) * 14, 0, TAU); g.stroke(); });
        texto(g, `${Math.max(0, Math.ceil(tempo))}s`, W - 14, 18, 14, '#2f4a22', 'right');
      },
    };
  }

  // ================= 7. Ordem na câmara =================
  function ordem(api) {
    const zonas = [{ id: 'egg', nome: 'Ovos', x: 20, y: 300, w: 100, h: 130, cor: '#f6efe0' }, { id: 'larva', nome: 'Larvas', x: 130, y: 300, w: 100, h: 130, cor: '#f3e3c4' }, { id: 'pupa', nome: 'Pupas', x: 240, y: 300, w: 100, h: 130, cor: '#e9d3a9' }];
    const itens = []; const tipos = ['egg', 'egg', 'egg', 'larva', 'larva', 'larva', 'pupa', 'pupa', 'pupa', 'egg', 'larva', 'pupa'];
    tipos.sort(() => Math.random() - .5).forEach((tp, k) => itens.push({ tp, x: 40 + (k % 6) * 56 + rnd(-6, 6), y: 110 + Math.floor(k / 6) * 80 + rnd(-10, 10), a: rnd(-.5, .5) }));
    let pego = null, erros = 0, feitos = 0, aviso = 0;
    function desenhaItem(g, it) {
      if (typeof drawBroodShape === 'function') { g.save(); g.translate(it.x, it.y); g.rotate(it.a); try { drawBroodShape(g, it.tp, 0, 0, it.tp === 'egg' ? 4.2 : it.tp === 'larva' ? 3.6 : 3.4, 0, false); } catch (e) {} g.restore(); return; }
      g.fillStyle = '#fffdf5'; g.beginPath(); g.ellipse(it.x, it.y, 7, 10, it.a, 0, TAU); g.fill();
    }
    return {
      instr: 'Arraste cada ovo, larva e pupa para o seu cantinho da câmara',
      down(p) { for (let k = itens.length - 1; k >= 0; k--) { const it = itens[k]; if (!it.ok && Math.hypot(it.x - p.x, it.y - p.y) < 22) { pego = it; it.ox = it.x; it.oy = it.y; som('careDrop'); break; } } },
      move(p) { if (pego) { pego.x = p.x; pego.y = p.y; } },
      up() {
        if (!pego) return; const it = pego; pego = null;
        const z = zonas.find(z => it.x > z.x && it.x < z.x + z.w && it.y > z.y && it.y < z.y + z.h);
        if (!z) return;
        if (z.id === it.tp) { it.ok = 1; feitos++; const n = itens.filter(o => o.ok && o.tp === z.id).length; it.x = z.x + 22 + ((n - 1) % 3) * 28; it.y = z.y + 40 + Math.floor((n - 1) / 3) * 34; it.a = 0; som('careMatch'); vibra(6);
          if (feitos === itens.length) { const est = erros === 0 ? 3 : erros <= 2 ? 2 : 1; setTimeout(() => api.fim(est, 'Câmara arrumada!', erros ? `${erros} ${erros > 1 ? 'trocas' : 'troca'} no caminho` : 'Sem nenhuma troca', () => api.folhas(est)), 500); } }
        else { erros++; aviso = 1.5; it.x = it.ox; it.y = it.oy; som('uiPaper'); vibra(14); }
      },
      tick(dt) { aviso -= dt; },
      draw(g, t) {
        fundoTerra(g, 17); g.fillStyle = tunel(g); g.beginPath(); g.ellipse(180, 230, 178, 205, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(40,20,8,.25)'; g.fill();
        for (const z of zonas) { g.fillStyle = z.cor; g.globalAlpha = .22; rr(g, z.x, z.y, z.w, z.h, 16); g.fill(); g.globalAlpha = 1; g.strokeStyle = 'rgba(255,240,210,.5)'; g.setLineDash([5, 5]); g.lineWidth = 1.6; rr(g, z.x, z.y, z.w, z.h, 16); g.stroke(); g.setLineDash([]); texto(g, z.nome, z.x + z.w / 2, z.y + 20, 13, '#fff1d6'); }
        for (const it of itens) if (it !== pego) desenhaItem(g, it);
        if (pego) { g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 10; desenhaItem(g, pego); g.restore(); }
        formiga(g, 320, 60, Math.PI + Math.sin(t) * .3, 1.3, t * .5);
        if (aviso > 0) bolha(g, 'Esse não é o lugar dele', 30);
      },
    };
  }

  // ================= 8. Caça ao tesouro =================
  const TESOUROS = [['moeda', 'Moeda antiga', '#d8b04a'], ['semente', 'Semente rara', '#7a5a2a'], ['botao', 'Botão perdido', '#b0503a'], ['fossil', 'Fóssil de concha', '#cbbfa5'], ['gude', 'Bolinha de gude', '#5a9ad0'], ['anel', 'Anel de lata', '#a8a8b0'], ['chave', 'Chavinha', '#b89a52'], ['cristal', 'Cristal de quartzo', '#d8e6f0']];
  function tesouro(api) {
    const C = 7, L = 8, T = 44, ox = (W - C * T) / 2, oy = 70;
    const ach = [], esc0 = TESOUROS.slice().sort(() => Math.random() - .5).slice(0, 3);
    while (ach.length < 3) { const x = (Math.random() * C) | 0, y = 1 + ((Math.random() * (L - 1)) | 0); if (!ach.some(a => a.x === x && a.y === y)) ach.push({ x, y, t: esc0[ach.length] }); }
    const cav = Array.from({ length: L }, () => Array(C).fill(0)); let pas = 16, achados = 0, ultimo = null, fim = false;
    function calor(x, y) { return Math.min(...ach.filter(a => !a.achado).map(a => Math.abs(a.x - x) + Math.abs(a.y - y)), 9); }
    return {
      instr: 'Cave quadradinhos atrás dos brilhos: quanto mais quente a cor, mais perto do tesouro',
      down(p) {
        if (fim) return; const x = Math.floor((p.x - ox) / T), y = Math.floor((p.y - oy) / T);
        if (x < 0 || y < 0 || x >= C || y >= L || cav[y][x]) return;
        pas--; const a = ach.find(a => a.x === x && a.y === y);
        if (a) { a.achado = 1; cav[y][x] = 2; achados++; ultimo = { a, v: 2 }; som('find'); vibra(20); if (!Array.isArray(colony.tesouros)) colony.tesouros = []; if (!colony.tesouros.includes(a.t[0])) colony.tesouros.push(a.t[0]); }
        else { cav[y][x] = 1 + calor(x, y) / 10 + .001; som('dig'); vibra(5); }
        if (achados === 3 || pas <= 0) { fim = true; const est = achados === 3 ? (pas >= 4 ? 3 : 2) : Math.max(1, achados);
          setTimeout(() => api.fim(est, achados === 3 ? 'Todos os tesouros!' : 'Boa escavação!', `Achados: ${ach.filter(a => a.achado).map(a => a.t[1]).join(', ') || 'nenhum desta vez'} · coleção: ${(colony.tesouros || []).length}/${TESOUROS.length}`, () => api.folhas(est)), 900); }
      },
      tick(dt) { if (ultimo) ultimo.v -= dt; },
      draw(g, t) {
        fundoTerra(g, 21); g.fillStyle = '#86c56a'; g.fillRect(0, 0, W, 50);
        for (let y = 0; y < L; y++) for (let x = 0; x < C; x++) {
          const v = cav[y][x], px = ox + x * T, py = oy + y * T;
          if (!v) { g.strokeStyle = 'rgba(70,36,16,.18)'; g.lineWidth = 1; g.strokeRect(px + .5, py + .5, T - 1, T - 1); if (Math.sin(t * 2 + x * 3 + y * 5) > .97) { g.fillStyle = 'rgba(255,240,200,.8)'; g.beginPath(); g.arc(px + 22, py + 22, 2, 0, TAU); g.fill(); } }
          else if (v === 2) { g.fillStyle = tunel(g); g.fillRect(px, py, T, T); const a = ach.find(a => a.x === x && a.y === y); g.fillStyle = a.t[2]; g.beginPath(); g.arc(px + T / 2, py + T / 2, 11, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2; g.beginPath(); g.arc(px + T / 2 - 3, py + T / 2 - 3, 5, 3.6, 5); g.stroke(); }
          else { const d = (v - 1) * 10, q = cl(1 - d / 6, 0, 1); g.fillStyle = tunel(g); g.fillRect(px, py, T, T); g.fillStyle = `rgba(${200 + 55 * q | 0},${120 + 60 * (1 - q) | 0},${60},${.25 + q * .5})`; g.beginPath(); g.arc(px + T / 2, py + T / 2, 8 + q * 8, 0, TAU); g.fill(); }
        }
        texto(g, `Pás: ${pas}`, 16, 32, 15, '#2f4a22', 'left'); texto(g, `${achados}/3`, W - 16, 32, 15, '#2f4a22', 'right');
        if (ultimo && ultimo.v > 0) bolha(g, 'Achou: ' + ultimo.a.t[1] + '!', 440);
      },
    };
  }

  // ================= 9. Ritmo da colônia =================
  function ritmo(api) {
    const bpm = 84, beat = 60 / bpm, total = 20; let t0 = .9, notas = [], acertos = 0, perf = 0, idx = 0, fim = false, msg = null, rel = 0;
    for (let k = 0; k < total; k++) notas.push({ t: 2 + k * beat - (k >= 12 && k % 4 === 0 ? beat / 2 : 0) });
    const alvoX = 90;
    function bip(forte) { try { const c = SND.ctx, out = SND.master; if (!c || !out) return; const tt = c.currentTime + .005, o = c.createOscillator(), gg = c.createGain(); o.type = 'triangle'; o.frequency.value = forte ? 660 : 440; gg.gain.setValueAtTime(0, tt); gg.gain.linearRampToValueAtTime(forte ? .07 : .035, tt + .004); gg.gain.exponentialRampToValueAtTime(.0003, tt + .12); o.connect(gg); gg.connect(out); o.start(tt); o.stop(tt + .14); } catch (_) {} }
    let ultBeat = -1;
    return {
      instr: 'Toque quando cada folha chegar ao círculo, no ritmo dos passinhos',
      down() {
        if (fim) return; const n = notas.find(n => !n.feito && Math.abs(n.t - rel) < .32);
        if (n) { n.feito = Math.abs(n.t - rel) < .12 ? 2 : 1; acertos++; if (n.feito === 2) perf++; msg = { s: n.feito === 2 ? 'Perfeito!' : 'Boa!', v: .7 }; bip(true); vibra(6); } else { msg = { s: 'Cedo demais', v: .5 }; }
      },
      tick(dt) {
        rel += dt; const b = Math.floor(rel / beat); if (b !== ultBeat && rel > 1) { ultBeat = b; bip(false); }
        for (const n of notas) if (!n.feito && rel - n.t > .35) n.feito = -1;
        if (msg) msg.v -= dt;
        if (!fim && notas.every(n => n.feito)) { fim = true; const taxa = acertos / total, est = taxa > .9 ? 3 : taxa > .7 ? 2 : 1;
          setTimeout(() => api.fim(est, est === 3 ? 'Colônia no compasso!' : 'Bom ritmo!', `${acertos}/${total} folhas no tempo · ${perf} perfeitas`, () => api.folhas(est)), 600); }
      },
      draw(g, t) {
        const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#cfe6c2'); gr.addColorStop(.45, '#a8d08f'); gr.addColorStop(.46, '#a46a3e'); gr.addColorStop(1, '#7b4a2a'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
        g.fillStyle = tunel(g); g.fillRect(0, 250, W, 60); g.fillStyle = 'rgba(40,20,8,.25)'; g.fillRect(0, 250, W, 60);
        g.strokeStyle = '#fff8ec'; g.lineWidth = 3; g.beginPath(); g.arc(alvoX, 280, 22, 0, TAU); g.stroke();
        const pulso = 1 - ((rel % beat) / beat); g.strokeStyle = `rgba(255,248,236,${pulso * .5})`; g.beginPath(); g.arc(alvoX, 280, 22 + pulso * 8, 0, TAU); g.stroke();
        for (const n of notas) { const x = alvoX + (n.t - rel) * 150; if (x < -20 || x > W + 30) continue;
          g.globalAlpha = n.feito === -1 ? .3 : n.feito > 0 ? .0 : 1; g.save(); g.translate(x, 280); g.rotate(-.5); g.fillStyle = '#5fae4e'; g.beginPath(); g.ellipse(0, 0, 12, 7, 0, 0, TAU); g.fill(); g.restore(); g.globalAlpha = 1; }
        for (let k = 0; k < 5; k++) formiga(g, alvoX - 30 - k * 28, 284, 0, 1.2, rel * 2.2 + k, '#5fae4e', null, true);
        if (msg && msg.v > 0) texto(g, msg.s, alvoX, 232, 16, '#fff8ec');
        texto(g, `${acertos}/${total}`, W - 16, 30, 15, '#2f4a22', 'right');
      },
    };
  }

  // ================= 10. Quantas formigas? =================
  function contar(api) {
    let rodada = 0, fase = 'ver', tv = 3.2, n = 0, posic = [], opcoes = [], pontos = 0, resp = null, rt = 0;
    function nova() { n = Math.round(rnd(8, 18 + rodada * 9)); posic = []; for (let k = 0; k < n; k++) posic.push({ x: rnd(30, 330), y: rnd(70, 400), a: rnd(0, TAU) }); const errs = [Math.round(n * .7), Math.round(n * 1.35), n + (Math.random() < .5 ? -3 : 4)].filter(v => v !== n && v > 2); opcoes = [n, ...new Set(errs)].slice(0, 4).sort((a, b) => a - b); fase = 'ver'; tv = 3.2; resp = null; }
    nova();
    const box = k => ({ x: 30 + (k % 2) * 155, y: 240 + Math.floor(k / 2) * 80, w: 145, h: 64 });
    return {
      instr: 'Observe a cena por alguns segundos e estime quantas formigas havia',
      down(p) {
        if (fase !== 'escolher') return;
        opcoes.forEach((v, k) => { const b = box(k); if (p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h) { resp = v; fase = 'resposta'; rt = 1.6; if (v === n) { pontos++; som('careReward'); } else som('uiPaper'); vibra(8); } });
      },
      tick(dt) {
        if (fase === 'ver') { tv -= dt; if (tv <= 0) { fase = 'escolher'; som('uiDrop'); } }
        if (fase === 'resposta') { rt -= dt; if (rt <= 0) { rodada++; if (rodada >= 5) { fase = 'fim'; const est = pontos >= 5 ? 3 : pontos >= 3 ? 2 : 1; api.fim(est, pontos >= 4 ? 'Olho de naturalista!' : 'Boa observação!', `${pontos}/5 estimativas certas`, null); } else nova(); } }
      },
      draw(g, t) {
        fundoTerra(g, 31 + rodada);
        if (fase === 'ver') { posic.forEach((q, k) => formiga(g, q.x, q.y, q.a + Math.sin(t + k) * .2, 1.15, t * .6 + k)); g.fillStyle = 'rgba(255,248,236,.85)'; g.fillRect(0, H - 6, W * cl(tv / 3.2, 0, 1), 6); }
        else {
          g.fillStyle = 'rgba(30,18,8,.55)'; g.fillRect(0, 0, W, H); texto(g, 'Quantas formigas havia?', W / 2, 190, 18);
          opcoes.forEach((v, k) => { const b = box(k), cert = fase === 'resposta' && v === n, errada = fase === 'resposta' && v === resp && v !== n;
            g.fillStyle = cert ? '#ffcf4a' : errada ? '#a4553a' : '#fbf5e4'; rr(g, b.x, b.y, b.w, b.h, 16); g.fill(); texto(g, String(v), b.x + b.w / 2, b.y + 41, 24, cert ? '#4f3410' : errada ? '#fff8ec' : '#3d2a17'); });
        }
        texto(g, `Rodada ${Math.min(rodada + 1, 5)}/5`, W - 16, 30, 14, '#fff8ec', 'right');
      },
    };
  }

  // ---------- catálogo ----------
  const JOGOS = [
    ['trilha', 'Trilha de feromônio', 'Leve a comida ao ninho', trilha],
    ['corte', 'Corte de folha', 'Recorte no tamanho certo', corte],
    ['jardim', 'Jardim de fungo', 'Limpe o mofo com calma', jardim],
    ['resgate', 'Resgate', 'Cave até as formigas presas', resgate],
    ['revoada', 'Revoada', 'Guie o voo da içá', revoada],
    ['defesa', 'Defesa do olheiro', 'Proteja a entrada', defesa],
    ['ordem', 'Ordem na câmara', 'Arrume ovos, larvas e pupas', ordem],
    ['tesouro', 'Caça ao tesouro', 'Siga os brilhos no solo', tesouro],
    ['ritmo', 'Ritmo da colônia', 'Toque no compasso', ritmo],
    ['contar', 'Quantas formigas?', 'Treine o olhar', contar],
  ];
  function recordes() { if (!Array.isArray(colony.minijogos)) colony.minijogos = []; return colony.minijogos; }
  function recorde(id) { return recordes().find(r => r[0] === id) || null; }

  // ---------- moldura e laço ----------
  let atual = null, pausaAnt = null;
  function ativo() { return !!atual; }
  function abrir(id) {
    const def = JOGOS.find(j => j[0] === id); if (!def || atual) return;
    try { closeModal(); hideInspect(); } catch (_) {}
    if (pausaAnt === null) pausaAnt = !!S.paused; S.paused = true; S.fotoSilencio = true;
    const el = document.createElement('div'); el.className = 'mj-camada'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', def[1]);
    el.innerHTML = `<div class="mj-cartao"><header class="mj-cab"><span class="mj-ic">${ic(def[0])}</span><b>${def[1]}</b><button type="button" class="mj-x" aria-label="Fechar">${ic('x', 2.3)}</button></header>
      <div class="mj-palco"><canvas width="${W * 2}" height="${H * 2}"></canvas><p class="mj-instr"></p><div class="mj-fim" hidden></div></div></div>`;
    document.body.appendChild(el); document.body.classList.add('mj-modo');
    const cv = el.querySelector('canvas'), g = cv.getContext('2d'); g.scale(2, 2);
    const instr = el.querySelector('.mj-instr'), fimEl = el.querySelector('.mj-fim');
    const api = {
      fim(est, titulo, detalhe, premio) {
        if (!atual || atual.acabou) return; atual.acabou = true;
        const obs = typeof isObservationMode === 'function' && isObservationMode();
        let ganho = '';
        if (premio && !obs) { try { ganho = premio() || ''; } catch (e) { console.warn(e); } }
        const r = recordes(); let rec = recorde(def[0]); if (!rec) { rec = [def[0], 0, 0]; r.push(rec); }
        const novo = est > rec[1]; rec[1] = Math.max(rec[1], est); rec[2]++; try { saveSoon(); } catch (_) {}
        som(est === 3 ? 'achievement' : 'careReward');
        fimEl.innerHTML = `<div class="mj-estrelas">${[0, 1, 2].map(k => `<span class="${k < est ? 'on' : ''}" style="--d:${k * .14}s">${ic('estrela', 1.6, true)}</span>`).join('')}</div>
          <h3>${esc(titulo)}</h3><p>${esc(detalhe)}</p>${ganho ? `<p class="mj-ganho">${ganho}</p>` : obs ? '<p class="mj-ganho">Modo Observação · só pela diversão</p>' : ''}${novo && rec[2] > 1 ? '<p class="mj-recorde">Novo recorde!</p>' : ''}
          <div class="mj-acoes"><button type="button" data-f="denovo">${ic('de_novo')}Jogar de novo</button><button type="button" class="primary" data-f="sair">${ic('voltar')}Voltar</button></div>`;
        fimEl.hidden = false; requestAnimationFrame(() => fimEl.classList.add('on'));
        fimEl.querySelector('[data-f="denovo"]').onclick = () => { som('click'); fechar(true); setTimeout(() => abrir(id), 240); };
        fimEl.querySelector('[data-f="sair"]').onclick = () => { som('menuWood'); fechar(); };
      },
      folhas(n) { colony.leaves = (colony.leaves || 0) + n; return `${ic('folha')} +${n} ${n > 1 ? 'folhas' : 'folha'} para a colônia`; },
      fungo(est) { colony.fungusCareUntil = colony.time + DAY * .35; colony.fungusCareBoost = .08 * est; return `${ic('jardim')} Jardim de fungo mais forte por um tempo`; },
      memoria() { return `${ic('revoada')} A revoada ficou na memória da colônia`; },
    };
    const jogo = def[3](api);
    instr.textContent = jogo.instr;
    atual = { el, jogo, raf: 0, t: 0, ult: performance.now(), acabou: false, id };
    const pos = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
    let pid = null;
    cv.addEventListener('pointerdown', e => { if (atual.acabou) return; e.preventDefault(); pid = e.pointerId; cv.setPointerCapture(pid); instr.classList.add('some'); try { audioInit(); } catch (_) {} jogo.down && jogo.down(pos(e)); });
    cv.addEventListener('pointermove', e => { if (e.pointerId === pid && !atual.acabou) jogo.move && jogo.move(pos(e)); });
    const solta = e => { if (e.pointerId !== pid) return; pid = null; if (!atual.acabou) jogo.up && jogo.up(pos(e)); };
    cv.addEventListener('pointerup', solta); cv.addEventListener('pointercancel', solta);
    el.querySelector('.mj-x').onclick = () => { som('menuWood'); fechar(); };
    el.addEventListener('click', e => { if (e.target === el) { som('menuWood'); fechar(); } });
    document.addEventListener('keydown', teclas, true);
    som('cardOpen');
    const laco = agora => {
      if (!atual) return; const dt = Math.min(.05, (agora - atual.ult) / 1000); atual.ult = agora; atual.t += dt;
      if (!atual.acabou || jogo.continua) jogo.tick && jogo.tick(dt, atual.t);
      else if (jogo.tick && (def[0] === 'revoada' || def[0] === 'resgate' || def[0] === 'trilha')) jogo.tick(dt, atual.t);
      g.clearRect(0, 0, W, H); jogo.draw(g, atual.t);
      atual.raf = requestAnimationFrame(laco);
    };
    atual.raf = requestAnimationFrame(laco);
  }
  function teclas(e) { if (e.key === 'Escape' && atual) { e.preventDefault(); e.stopPropagation(); fechar(); } }
  function fechar(denovo) {
    if (!atual) return; const a = atual; atual = null; cancelAnimationFrame(a.raf);
    document.removeEventListener('keydown', teclas, true);
    a.el.classList.add('saindo'); setTimeout(() => a.el.remove(), 220);
    document.body.classList.remove('mj-modo');
    if (!denovo) { if (pausaAnt !== null && S.mode === 'play') S.paused = pausaAnt; pausaAnt = null; S.fotoSilencio = false; }
  }

  // ---------- lista no menu ----------
  function abrirLista() {
    const cards = JOGOS.map(j => { const r = recorde(j[0]), est = r ? r[1] : 0;
      return `<button type="button" class="mj-item" data-j="${j[0]}"><span class="mj-item-ic">${ic(j[0])}</span><b>${j[1]}</b><small>${j[2]}</small><span class="mj-item-est" aria-label="${est} de 3 estrelas">${[0, 1, 2].map(k => `<i class="${k < est ? 'on' : ''}">${ic('estrela', 1.6, true)}</i>`).join('')}</span></button>`; }).join('');
    openModal(`<div class="achievement-heading"><span class="achievement-badge">${ic('jogos')}</span><div><h2>Minijogos</h2><p class="small-note">${curto('Partidas curtinhas · a colônia ganha um pouco com cada uma','Jogue e ajude a colônia')}</p></div></div>
      <div class="mj-grade">${cards}</div><div class="actions"><button class="primary" id="mClose">Fechar</button></div>`, () => {
      $('sheet').querySelectorAll('.mj-item').forEach(b => b.onclick = () => { som('click'); closeModal(); setTimeout(() => abrir(b.dataset.j), 300); });
    });
  }

  window.MF_MJ = { abrir, fechar, ativo, abrirLista, JOGOS };
})();
