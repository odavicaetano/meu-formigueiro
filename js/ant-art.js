'use strict';
// ============================================================
//  DESENHO DAS FORMIGAS, CRIA, PLANTAS E BICHOS (pintura vetorial)
// ============================================================
// Escala morfométrica de referência: corpo de uma operária média (~7 mm).
// 2,7 unidades de mundo/mm. Aves usam 50% da escala linear para preservar a leitura do cenário.
const FAUNA_UNIT=2.7;
const FAUNA_MM=Object.freeze({min:5,med:7,sol:15,queen:25,army:7,grilo:22,gafanhoto:55,borboleta:60,spider:7,ladybug:6,bird:230,sabia:250});
function antDrawScale(a,type){
  if(type==='army')return a.s*.98;
  if(type==='soldier')return a.s*1.28;
  if(type==='queen'||type==='alate')return a.s*1.38;
  return a.s;
}
function hopperDrawScale(kind){return FAUNA_MM[kind]*FAUNA_UNIT/14.3;}
function carcassDrawScale(c){
  const base=FAUNA_MM[c.kind]*FAUNA_UNIT/(c.kind==='borboleta'?20.4:17.7);
  return base*Math.max(.35,c.amount/c.max);
}
function birdDrawScale(b){return FAUNA_MM[b.kind==='sabia'?'sabia':'bird']*FAUNA_UNIT*.5/(b.kind==='sabia'?34.8:36.5);}
function birdBeakOffset(b){return 17.5*birdDrawScale(b);}
const ANT_PAL = {
  worker: { body: [134, 60, 28], dark: [74, 30, 12], light: [214, 128, 70], leg: [96, 44, 20] },
  soldier: { body: [120, 50, 22], dark: [62, 24, 10], light: [200, 112, 60], leg: [86, 38, 18] },
  queen: { body: [112, 50, 24], dark: [56, 22, 10], light: [206, 122, 66], leg: [84, 38, 18] },
  army: { body: [52, 38, 32], dark: [22, 14, 12], light: [130, 104, 88], leg: [40, 30, 26] },
};
const LEAF_COLS = ['#6f9a3c', '#5f8b34', '#83a947', '#4f7a2f', '#96b452'];

function bodyPart(g, x, y, rx, ry, rot, pal, shade = 1) {
  g.fillStyle = rgb(pal.dark); ellipse(g, x, y + ry * 0.12, rx, ry, rot); g.fill();
  g.fillStyle = rgb(pal.body); ellipse(g, x, y - ry * 0.06, rx * 0.93, ry * 0.86, rot); g.fill();
  if (shade) { g.fillStyle = rgb(pal.light, 0.55); ellipse(g, x - rx * 0.2, y - ry * 0.45, rx * 0.45, ry * 0.26, rot - 0.2); g.fill(); }
}

function drawLegs(g, gait, moving, pal, far, spread, lw, longLeg) {
  const hips = [1.7, 0.9, 0.1];
  const rest = [4.4 * spread, 0.9, -3.8 * spread];
  const stride = 3.5 * spread * (moving ? 1 : 0.72);
  g.strokeStyle = rgb(pal.leg, far ? 0.75 : 1, far ? -18 : 0);
  g.lineWidth = lw * (far ? 0.9 : 1.14);
  g.lineCap = 'round'; g.lineJoin = 'round';
  const footY = (far ? 2.3 : 2.9) * longLeg;
  for (let k = 0; k < 3; k++) {
    const group = (k + (far ? 1 : 0)) % 2;
    let u = (gait / TAU + group * 0.5) % 1; if (u < 0) u += 1;
    const cycle = u * TAU;
    const off = Math.cos(cycle) * stride * 0.5;
    const lift = Math.max(0, Math.sin(cycle)) * 1.65 * (moving ? 1 : 0.68);
    const hx = hips[k] + (far ? 0.35 : 0), hy = 0.1;
    const fx = rest[k] + off + (far ? 0.5 : 0), fy = footY - lift;
    const kx = (hx + fx) / 2 + (k === 0 ? 0.9 : k === 2 ? -1.0 : 0.1);
    const ky = -1.3 * longLeg - lift * 0.4;
    g.beginPath(); g.moveTo(hx, hy); g.lineTo(kx, ky); g.lineTo(fx, fy);
    g.lineTo(fx + (k === 2 ? -0.9 : 0.9), fy + 0.15); g.stroke();
  }
}

// x,y: posição; h: direção; s: escala; gait: fase da passada; type: worker|soldier|queen|army|alate
function drawAnt(g, x, y, h, s, gait, moving, carry, type, t, opts) {
  const pal = ANT_PAL[type === 'alate' ? 'queen' : type] || ANT_PAL.worker;
  const army = type === 'army', queen = type === 'queen' || type === 'alate', soldier = type === 'soldier';
  g.save();
  g.translate(x, y);
  g.rotate(h);
  if (Math.cos(h) < 0) g.scale(1, -1);
  g.scale(s, s);
  const bob = moving ? Math.sin(gait * 2) * 0.12 : 0;
  const lw = army ? 0.55 : 0.62, spread = army ? 1.25 : 1, longLeg = army ? 1.15 : 1;
  // Sem sombra projetada: as formigas percorrem túneis, paredes e superfície.
  drawLegs(g, gait, moving, pal, true, spread, lw, longLeg);
  // asas (rainha alada)
  if (type === 'alate' || (opts && opts.wings)) {
    const flap = opts && opts.flying ? Math.sin(t * 40) * 0.7 : 0.15;
    g.fillStyle = 'rgba(235,240,245,0.45)'; g.strokeStyle = 'rgba(120,110,100,0.5)'; g.lineWidth = 0.3;
    g.save(); g.translate(1, -2.2); g.rotate(-0.25 - flap);
    ellipse(g, -6, -1.5, 8.5, 2.4, -0.1); g.fill(); g.stroke();
    g.rotate(0.3); ellipse(g, -5, -0.5, 6.5, 1.8, 0); g.fill(); g.stroke();
    g.restore();
  }
  g.translate(0, bob);
  // gáster
  if (queen) bodyPart(g, -6.4, -1.3, 5.2, 3.5, -0.08, pal);
  else if (army) bodyPart(g, -4.2, -0.6, 2.3, 1.6, -0.15, pal);
  else bodyPart(g, -4.6, -0.9, 2.7, 2.15, -0.12, pal);
  // pecíolo e pós-pecíolo
  bodyPart(g, queen ? -1.8 : -2.35, -0.9, 0.85, 0.8, 0, pal, 0);
  bodyPart(g, queen ? -0.9 : -1.45, -0.8, 0.72, 0.7, 0, pal, 0);
  // mesossomo
  bodyPart(g, 1.0, -1.0, queen ? 2.8 : 2.2, queen ? 1.7 : 1.25, -0.12, pal);
  if (!army) { // espinhos característicos de Atta
    g.strokeStyle = rgb(pal.dark); g.lineWidth = 0.42; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0.1, -1.9); g.lineTo(-0.5, -3.1); g.moveTo(1.5, -2.1); g.lineTo(1.4, -3.1); g.moveTo(2.6, -1.8); g.lineTo(3.1, -2.6); g.stroke();
  }
  // cabeça
  const hs = soldier ? 1.55 : queen ? 1.2 : 1;
  const hx = 4.3 + (hs - 1) * 1.7, hy = -1.3 - (hs - 1) * 0.7;
  bodyPart(g, hx, hy, 2.1 * hs, 1.85 * hs, 0.15, pal);
  if (!army) { g.fillStyle = rgb(pal.dark, 0.5); ellipse(g, hx + 0.2 * hs, hy - 1.5 * hs, 0.9 * hs, 0.45 * hs, 0.2); g.fill(); }
  // olho
  g.fillStyle = 'rgba(15,6,2,0.85)'; ellipse(g, hx + 0.6 * hs, hy - 0.2 * hs, 0.45 * hs, 0.38 * hs); g.fill();
  // mandíbulas
  const chew = opts && opts.chew ? Math.sin(t * 22) * 0.35 : 0;
  g.fillStyle = rgb(pal.dark);
  g.save(); g.translate(hx + 1.8 * hs, hy + 0.6 * hs); g.rotate(0.35 + chew);
  g.beginPath(); g.moveTo(0, -0.4 * hs); g.lineTo(1.6 * hs, 0.3 * hs); g.lineTo(0.2 * hs, 0.6 * hs); g.closePath(); g.fill();
  g.restore();
  // antenas geniculadas
  const wig = Math.sin(t * 7 + gait * 0.7) * 0.35 + (opts && opts.tap ? Math.sin(t * 30) * 0.5 : 0);
  g.strokeStyle = rgb(pal.leg, 1, -8); g.lineWidth = 0.45;
  for (let side = 0; side < 2; side++) {
    const bx = hx + 1.0 * hs, by = hy - 1.2 * hs, w = wig + side * 0.5;
    const ex = bx + 1.2 * hs, ey = by - 2.1 * hs;
    g.beginPath(); g.moveTo(bx, by); g.lineTo(ex + side * 0.4, ey);
    g.lineTo(ex + 2.8 + Math.cos(w) * 0.6 - side * 0.6, ey + 0.4 + Math.sin(w) * 1.3); g.stroke();
  }
  // carga
  if (carry) drawCargo(g, carry, hx + 2.2 * hs, hy + 0.2, t, opts);
  g.restore();
  // pernas próximas por cima do corpo
  g.save(); g.translate(x, y); g.rotate(h); if (Math.cos(h) < 0) g.scale(1, -1); g.scale(s, s); g.translate(0, 0);
  drawLegs(g, gait, moving, pal, false, spread, lw, longLeg);
  g.restore();
}

function drawCargo(g, carry, x, y, t, opts) {
  g.save(); g.translate(x, y);
  if (carry === 'leaf' || carry === 'petal') {
    const sway = Math.sin(t * 3) * 0.06;
    g.rotate(-1.45 + sway);
    const col = carry === 'petal' ? '#e98aa0' : (opts && opts.leafCol) || '#6f9a3c';
    g.fillStyle = 'rgba(30,20,5,0.25)'; leafShape(g, 10.5, 4.4, 0); g.translate(0.6, 0.8); g.fill(); g.translate(-0.6, -0.8);
    g.fillStyle = col; leafShape(g, 10.5, 4.4, 0.7); g.fill();
    g.strokeStyle = 'rgba(240,250,200,0.5)'; g.lineWidth = 0.35; g.beginPath(); g.moveTo(0.5, 0); g.lineTo(9, 0); g.stroke();
    g.fillStyle = 'rgba(255,255,230,0.18)'; ellipse(g, 4.5, -1.3, 3, 0.9); g.fill();
  } else if (carry === 'twig') {
    g.rotate(-0.3); g.strokeStyle = '#5d4128'; g.lineWidth = 1.6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-1.5, 0.3); g.lineTo(5.5, -0.4); g.stroke();
    g.strokeStyle = '#7a5838'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-1, -0.2); g.lineTo(5, -0.8); g.stroke();
  } else if (carry === 'morsel') {
    g.fillStyle = (opts && opts.leafCol) || '#9a8a55';
    g.beginPath(); g.moveTo(0, -1.4); g.lineTo(2.6, -1); g.lineTo(3, 1.2); g.lineTo(0.4, 1.6); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,240,200,.35)'; ellipse(g, 1.2, -0.4, 0.9, 0.5); g.fill();
  } else if (carry === 'soil') {
    g.fillStyle = '#7a3e1c'; ellipse(g, 1.2, 0.4, 1.9, 1.7); g.fill();
    g.fillStyle = 'rgba(230,160,100,0.6)'; ellipse(g, 0.7, -0.3, 0.8, 0.5); g.fill();
  } else if (carry === 'fungus') {
    g.fillStyle = '#efeee2'; ellipse(g, 1.4, 0, 1.9, 1.6); g.fill(); ellipse(g, 0.6, -0.8, 1.2, 1.1); g.fill();
  } else if (carry === 'waste') {
    g.fillStyle = '#8a8066'; ellipse(g, 1.2, 0.2, 1.8, 1.5); g.fill();
  } else if (carry === 'egg' || carry === 'larva' || carry === 'pupa') {
    drawBroodShape(g, carry, 1.8, 0.4, 0.75, 0);
  }
  g.restore();
}

function drawBroodShape(g, type, x, y, s, t, hungry) {
  g.save(); g.translate(x, y); g.scale(s, s);
  if (type === 'egg') {
    g.fillStyle = 'rgba(80,50,20,0.25)'; ellipse(g, 0.3, 0.6, 2.2, 1.6); g.fill();
    g.fillStyle = '#fbf6e8'; ellipse(g, 0, 0, 2.1, 1.5, 0.3); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.8)'; ellipse(g, -0.6, -0.5, 0.7, 0.4); g.fill();
  } else if (type === 'larva') {
    const w = Math.sin(t * 3) * 0.1;
    g.rotate(w);
    g.fillStyle = 'rgba(80,50,20,0.25)'; ellipse(g, 0.4, 1.4, 3.6, 1.6); g.fill();
    g.strokeStyle = hungry ? '#f1d9a6' : '#fbf2dc'; g.lineWidth = 3.1; g.lineCap = 'round';
    g.beginPath(); g.arc(0, 0, 2.4, 0.25 * Math.PI, 1.6 * Math.PI); g.stroke();
    g.strokeStyle = 'rgba(190,160,120,0.6)'; g.lineWidth = 0.35;
    for (let k = 0; k < 5; k++) { const a = 0.4 * Math.PI + k * 0.26 * Math.PI; g.beginPath(); g.moveTo(Math.cos(a) * 1, Math.sin(a) * 1); g.lineTo(Math.cos(a) * 3.8, Math.sin(a) * 3.8); g.stroke(); }
    g.fillStyle = '#d9a86a'; ellipse(g, 2.0, -1.2, 0.9, 0.8); g.fill();
  } else {
    g.fillStyle = 'rgba(80,50,20,0.25)'; ellipse(g, 0.4, 1.5, 4.2, 1.4); g.fill();
    g.fillStyle = '#f7f0df';
    ellipse(g, -2.2, 0, 2.2, 1.8); g.fill(); ellipse(g, 0.6, -0.2, 1.6, 1.2); g.fill(); ellipse(g, 2.6, -0.4, 1.5, 1.4); g.fill();
    g.strokeStyle = 'rgba(200,180,150,0.7)'; g.lineWidth = 0.4;
    g.beginPath(); g.moveTo(-1, 1); g.lineTo(-1.6, 2); g.moveTo(0.4, 0.9); g.lineTo(0.4, 2); g.moveTo(1.6, 0.8); g.lineTo(2.2, 1.9); g.stroke();
  }
  g.restore();
}

// ---------- plantas ----------
function makePlant(x, kind, seed) {
  srand(seed);
  const p = { x, kind, grow: kind === 'muda' ? 0.05 : 1, branches: [], leaves: [], seed, sway: srr(0, 6) };
  const add = (lx, ly, a, len, wid, col, petal = false) => p.leaves.push({ x: lx, y: ly, a, len, wid, col, hp: 1, regrow: 0, petal, claim: 0 });
  if (kind === 'capim') {
    for (let k = 0; k < 13; k++) {
      const a = -Math.PI / 2 + srr(-0.75, 0.75), len = srr(26, 52);
      add(0, 0, a, len, srr(2, 3.2), pick(['#7f9f45', '#90ad50', '#6d8c3b', '#a2b65c']));
    }
  } else {
    const H = kind === 'flor' ? srr(42, 56) : srr(60, 92);
    const nb = kind === 'flor' ? 3 : 5;
    p.branches.push({ x0: 0, y0: 0, x1: srr(-3, 3), y1: -H, w: kind === 'flor' ? 2 : 3.4 });
    for (let b = 0; b < nb; b++) {
      const f = srr(0.3, 0.85), bx = p.branches[0].x1 * f, by = -H * f;
      const dir = b % 2 ? 1 : -1, len = srr(14, 30) * (1.1 - f * 0.4);
      const ex = bx + dir * len, ey = by - srr(4, 16);
      p.branches.push({ x0: bx, y0: by, x1: ex, y1: ey, w: 1.6 });
      const nl = kind === 'flor' ? 2 : 4;
      for (let l = 0; l < nl; l++) {
        const u = (l + 1) / nl, lx = lerp(bx, ex, u), ly = lerp(by, ey, u);
        add(lx, ly, (dir > 0 ? -0.3 : Math.PI + 0.3) + srr(-0.6, 0.6) - (l % 2 ? 0.7 : -0.5), srr(11, 17), srr(4.5, 6.5), pick(LEAF_COLS));
      }
    }
    // folhas do topo
    for (let l = 0; l < 4; l++) add(p.branches[0].x1, -H, -Math.PI / 2 + srr(-1.3, 1.3), srr(11, 16), srr(4.5, 6), pick(LEAF_COLS));
    if (kind === 'flor') {
      p.flowers = [];
      for (let f = 0; f < 3; f++) {
        const br = p.branches[1 + (f % (p.branches.length - 1))];
        p.flowers.push({ x: br.x1, y: br.y1 - 3 });
        for (let k = 0; k < 5; k++) add(br.x1, br.y1 - 3, k * TAU / 5 + srr(-0.2, 0.2), 7, 4, '#ef8fa6', true);
      }
    }
  }
  if (kind === 'muda') { p.kind = 'arbusto'; p.grow = 0.08; p.planted = true; }
  return p;
}
function plantBase(p) { return { x: p.x * CS + CS / 2, y: world.top[p.x] * CS + 1 }; }
function leafWorld(p, L) {
  const b = plantBase(p), s = p.grow;
  return { x: b.x + L.x * s + Math.cos(L.a) * L.len * 0.55 * s, y: b.y + L.y * s + Math.sin(L.a) * L.len * 0.55 * s };
}
function drawPlant(g, p, t, wind) {
  const b = plantBase(p), s = p.grow;
  g.save(); g.translate(b.x, b.y); g.scale(s, s);
  const sw = Math.sin(t * 1.3 + p.sway) * (1.5 + wind * 4);
  const tint = typeof ECO_VIS !== 'undefined' ? Math.min(1, ECO_VIS.autumn * 0.8 + ECO_VIS.winter * 0.35 + (ECO_VIS.dry > 0.6 ? 0.1 : 0)) : 0;
  g.lineCap = 'round';
  for (const br of p.branches) {
    const k0 = br.y0 / -80, k1 = br.y1 / -80;
    g.strokeStyle = '#5b4a2c'; g.lineWidth = br.w;
    g.beginPath(); g.moveTo(br.x0 + sw * k0, br.y0); g.quadraticCurveTo((br.x0 + br.x1) / 2 + sw * (k0 + k1) / 2 + 2, (br.y0 + br.y1) / 2, br.x1 + sw * k1, br.y1); g.stroke();
    g.strokeStyle = 'rgba(160,140,90,0.35)'; g.lineWidth = br.w * 0.35; g.stroke();
  }
  for (const L of p.leaves) {
    if (L.hp <= 0.02) continue;
    const k = L.y / -80;
    g.save(); g.translate(L.x + sw * k, L.y); g.rotate(L.a + Math.sin(t * 2 + L.x) * 0.05 * (1 + wind * 3));
    const sc = 0.45 + 0.55 * L.hp;
    if (p.kind === 'capim') {
      g.strokeStyle = tint > 0.15 ? mixHex(L.col, '#b8a45a', tint * 0.55) : L.col; g.lineWidth = L.wid;
      const len = L.len * sc;
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.5, -3, len, sw * 0.3 + 4); g.stroke();
      g.strokeStyle = 'rgba(230,240,180,0.25)'; g.lineWidth = L.wid * 0.3; g.stroke();
    } else {
      g.fillStyle = 'rgba(30,40,10,0.2)'; leafShape(g, L.len * sc, L.wid * 0.5 * sc, 0); g.translate(0.8, 1); g.fill(); g.translate(-0.8, -1);
      g.fillStyle = L.col; leafShape(g, L.len * sc, L.wid * 0.5 * sc, 1 - L.hp); g.fill();
      if (tint > 0.04) { const hv = hash1(L.x * 13 + L.y * 7); g.fillStyle = hv > 0.5 ? `rgba(204,146,52,${tint * (0.25 + hv * 0.45)})` : `rgba(168,150,74,${tint * 0.35})`; g.fill(); }
      if (!L.petal) { g.strokeStyle = 'rgba(235,245,190,0.45)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(1, 0); g.lineTo(L.len * sc * 0.85, 0); g.stroke(); }
      g.fillStyle = 'rgba(255,255,220,0.15)'; ellipse(g, L.len * 0.45 * sc, -L.wid * 0.18 * sc, L.len * 0.25 * sc, L.wid * 0.12 * sc); g.fill();
    }
    g.restore();
  }
  if ((p.wetT || 0) > 0) { g.fillStyle = 'rgba(160,205,235,0.55)'; for (let k = 0; k < 4; k++) { const L = p.leaves[(k * 5) % p.leaves.length]; if (L && L.hp > 0.1) { ellipse(g, L.x + Math.cos(L.a) * L.len * 0.5, L.y + Math.sin(L.a) * L.len * 0.5 + 1.5, 1.1, 1.5); g.fill(); } } }
  const blos = (p.bloomT || 0) > 0 ? 1 : (typeof ECO_VIS !== 'undefined' ? ECO_VIS.bloom : 0);
  if (blos > 0.3 && p.kind !== 'capim' && p.grow > 0.5) {
    const n = Math.round(blos * (p.bloomT > 0 ? 7 : 4));
    for (let k = 0; k < n && k < p.leaves.length; k++) {
      const L = p.leaves[(k * 7 + 3) % p.leaves.length]; if (!L || L.hp < 0.3) continue;
      const kk = L.y / -80, fx = L.x + sw * kk + Math.cos(L.a) * L.len * 0.8, fy = L.y + Math.sin(L.a) * L.len * 0.8;
      g.fillStyle = k % 3 === 0 ? '#f3efe2' : k % 3 === 1 ? '#e9a3b4' : '#f2cf62';
      for (let q = 0; q < 5; q++) { ellipse(g, fx + Math.cos(q * 1.26) * 1.7, fy + Math.sin(q * 1.26) * 1.7, 1.3, 1.3); g.fill(); }
      g.fillStyle = '#c98a2e'; ellipse(g, fx, fy, 0.8, 0.8); g.fill();
    }
  }
  if (p.flowers) for (const f of p.flowers) { const k = f.y / -80; g.fillStyle = '#f6d56a'; ellipse(g, f.x + sw * k, f.y, 2.2, 2.2); g.fill(); }
  g.restore();
}

// ---------- pássaro (bem-te-vi) ----------
function drawBird(g, b, t) {
  g.save(); g.translate(b.x, b.y); if (b.dir < 0) g.scale(-1, 1);
  const s = birdDrawScale(b); g.scale(s, s);
  const flying = b.state === 'fly' || b.state === 'leave' || b.state === 'pass';
  if (b.kind === 'sabia') return drawSabia(g, b, t, flying);
  const peck = b.state === 'peck' ? Math.max(0, Math.sin(b.t * 9)) : 0;
  if (!flying) { g.fillStyle = 'rgba(20,10,0,0.2)'; ellipse(g, 0, 2, 11, 2); g.fill(); }
  if (!flying) { g.strokeStyle = '#3c3026'; g.lineWidth = 1; g.beginPath(); g.moveTo(-1, -4); g.lineTo(-2, 1); g.moveTo(2, -4); g.lineTo(3, 1); g.stroke(); }
  g.rotate(peck * 0.6);
  // cauda
  g.fillStyle = '#5e4a32'; g.beginPath(); g.moveTo(-8, -9); g.lineTo(-19, -6 + (flying ? 0 : 3)); g.lineTo(-17, -3); g.closePath(); g.fill();
  // corpo
  g.fillStyle = '#6d5638'; ellipse(g, -1, -10, 10, 6, -0.15); g.fill();
  g.fillStyle = '#f2cc3c'; ellipse(g, 1, -7.5, 8, 4.6, -0.1); g.fill();
  // asa
  const flap = flying ? Math.sin(t * 22) * 0.9 : 0;
  g.save(); g.translate(-2, -12); g.rotate(-0.2 + flap);
  g.fillStyle = '#5a4630'; ellipse(g, -3, 0, 8, 3.6, -0.1); g.fill();
  g.fillStyle = 'rgba(200,170,110,0.5)'; ellipse(g, -4, 0.8, 5, 1.2, -0.1); g.fill();
  g.restore();
  // cabeça com listras
  g.fillStyle = '#2c2622'; ellipse(g, 8.5, -15, 4.8, 4.4); g.fill();
  g.fillStyle = '#f7f2e6'; ellipse(g, 9, -15.5, 4.4, 1.1, -0.1); g.fill();
  g.fillStyle = '#f7f2e6'; ellipse(g, 9.5, -12.5, 3, 1.6); g.fill();
  g.fillStyle = '#111'; ellipse(g, 10.3, -15.1, 0.8, 0.8); g.fill();
  g.fillStyle = '#2a2420'; g.beginPath(); g.moveTo(12.5, -15); g.lineTo(17.5, -13.6); g.lineTo(12.6, -12.8); g.closePath(); g.fill();
  g.restore();
}

// sabiá-laranjeira em voo (passa e espalha sementes)
function drawSabia(g, b, t, flying) {
  const flap = Math.sin(t * 18) * 0.9;
  g.fillStyle = '#7d6446'; g.beginPath(); g.moveTo(-8, -9); g.lineTo(-19, -7); g.lineTo(-17, -4); g.closePath(); g.fill();
  g.fillStyle = '#8a6c4a'; ellipse(g, -1, -10, 10, 5.5, -0.1); g.fill();
  g.fillStyle = '#d98a3d'; ellipse(g, 1, -7.5, 7.5, 4, -0.1); g.fill();
  g.save(); g.translate(-2, -12); g.rotate(-0.25 + flap);
  g.fillStyle = '#6e5639'; ellipse(g, -3, 0, 9, 3.4, -0.1); g.fill(); g.restore();
  g.fillStyle = '#8a6c4a'; ellipse(g, 8, -14, 4.4, 4); g.fill();
  g.fillStyle = '#f0e6d2'; ellipse(g, 8.6, -11.8, 2.4, 1.2); g.fill();
  g.fillStyle = '#111'; ellipse(g, 9.6, -14.6, 0.75, 0.75); g.fill();
  g.fillStyle = '#d8b04a'; g.beginPath(); g.moveTo(12, -14.3); g.lineTo(15.8, -13.4); g.lineTo(12, -12.6); g.closePath(); g.fill();
  g.restore();
}

// inseto caído (sem exagero): gafanhoto de lado ou borboleta com asas abertas
function drawCarcass(g, c, t) {
  const bx = c.x * CS + CS / 2, gy = world.top[c.x] * CS;
  const a = c.state === 'fading' ? Math.max(0, c.fade) : 1;
  g.save(); g.globalAlpha = a;
  if (c.kind === 'borboleta') {
    const sway = c.state === 'falling' ? Math.sin(c.t * 3 + c.seed) * 10 : 0;
    const flap = c.state === 'falling' ? 0.4 + Math.sin(c.t * 7) * 0.35 : 0.05;
    g.translate(bx + sway, gy - 1.5*carcassDrawScale(c) - c.drop);
    g.rotate(c.state === 'falling' ? Math.sin(c.t * 2) * 0.3 : -0.08);
    const s=carcassDrawScale(c);g.scale(s,s);
    g.fillStyle = 'rgba(40,20,5,.12)'; if (c.state !== 'falling') { ellipse(g, 0, 2, 9, 1.4); g.fill(); }
    for (const s of [-1, 1]) {
      g.save(); g.scale(s, 1); g.rotate(-0.25 - flap);
      g.fillStyle = c.col; ellipse(g, 5, -3.5, 5.2, 3.4, -0.35); g.fill();
      g.fillStyle = '#b98a50'; ellipse(g, 4, 0.5, 3.4, 2.2, 0.3); g.fill();
      g.fillStyle = 'rgba(70,45,25,.55)'; ellipse(g, 8.4, -5.2, 1.6, 1.1, -0.4); g.fill();
      g.fillStyle = 'rgba(255,245,220,.7)'; ellipse(g, 5.6, -4, 1, 0.7); g.fill();
      g.restore();
    }
    g.fillStyle = '#4a3a2c'; ellipse(g, 0, -1, 0.9, 3.6); g.fill();
    g.strokeStyle = '#4a3a2c'; g.lineWidth = 0.4; g.beginPath(); g.moveTo(0, -4.4); g.lineTo(-1.6, -7); g.moveTo(0, -4.4); g.lineTo(1.6, -7); g.stroke();
  } else {
    const s=carcassDrawScale(c);
    g.translate(bx, gy - 2.2*s - c.drop * (c.state === 'falling' ? 1 : 0));
    g.rotate(0.12); g.scale(s,s);
    g.fillStyle = 'rgba(40,20,5,.14)'; ellipse(g, 0, 2, 10, 1.4); g.fill();
    const cr = c.kind === 'grilo';
    g.fillStyle = cr ? '#4b3a2c' : '#7f8a48'; ellipse(g, -1, -1.2, 7.5, 2.3, -0.05); g.fill();
    g.fillStyle = cr ? '#6b5642' : '#96a058'; ellipse(g, -1.5, -2, 6, 1.1, -0.05); g.fill();
    g.fillStyle = cr ? '#3d2f24' : '#6f7a40'; ellipse(g, 6.8, -1.6, 2.4, 2.1); g.fill();
    g.fillStyle = '#2d2a20'; ellipse(g, 7.6, -2.2, 0.55, 0.55); g.fill();
    g.strokeStyle = '#6a7438'; g.lineWidth = 1.1; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-1, 0); g.lineTo(-5.5, -4.5); g.lineTo(-9, 1.2); g.stroke();
    g.lineWidth = 0.6; g.beginPath(); g.moveTo(3, 0.6); g.lineTo(4.5, 2.2); g.moveTo(5, 0.5); g.lineTo(6.5, 2); g.moveTo(8.4, -3.2); g.quadraticCurveTo(11, -7, 13.5, -6.2); g.stroke();
  }
  g.restore();
}

// miniatura para o cartão de inspeção
function antThumb(canvas, a) {
  const g = canvas.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#f0e2c2'; g.beginPath(); g.arc(canvas.width / 2, canvas.height / 2, canvas.width / 2, 0, TAU); g.fill();
  const type = a.caste === 'sol' ? 'soldier' : a.caste === 'queen' ? 'queen' : 'worker';
  const sc = (canvas.width / 20) / (a.caste === 'queen' ? 1.7 : a.caste === 'sol' ? 1.25 : 1);
  drawAnt(g, canvas.width / 2 + 2 * sc, canvas.height / 2 + 1 * sc, 0, sc, performance.now() / 120, true, a.carry, type, performance.now() / 1000, { leafCol: a.leafCol });
}

// mistura duas cores hex (usado nos tons sazonais)
const _mixCache = new Map();
function mixHex(a, b, t) {
  const key = a + b + Math.round(t * 20); let v = _mixCache.get(key); if (v) return v;
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16), q = Math.round(t * 20) / 20;
  const ch = s => Math.round(((pa >> s) & 255) * (1 - q) + ((pb >> s) & 255) * q);
  v = `rgb(${ch(16)},${ch(8)},${ch(0)})`; if (_mixCache.size < 400) _mixCache.set(key, v); return v;
}
