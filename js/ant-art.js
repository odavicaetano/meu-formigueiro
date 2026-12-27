'use strict';
// ============================================================
//  DESENHO DAS FORMIGAS, CRIA, PLANTAS E BICHOS (pintura vetorial)
// ============================================================
// Escala artística: mantém as saúvas como protagonistas. Medidas biológicas
// são referência de anatomia, não uma conversão literal para o cenário.
const FAUNA_UNIT=2.7;
const FAUNA_MM=Object.freeze({min:5,med:7,sol:15,queen:25,army:7,grilo:22,gafanhoto:55,borboleta:60,spider:7,ladybug:6,bird:230,sabia:250});
const FAUNA_VISUAL=Object.freeze({grilo:1.62,gafanhoto:1.82,borboleta:1.48,spider:1.56,ladybug:1.30,bird:1.55,sabia:1.92});
function antDrawScale(a,type){
  if(type==='army')return a.s*.98;
  if(type==='soldier')return a.s*1.28;
  if(type==='queen'||type==='alate')return a.s*1.38;
  return a.s;
}
function hopperDrawScale(kind){return FAUNA_VISUAL[kind]||1;}
function carcassDrawScale(c){
  const base=c.kind==='borboleta'?FAUNA_VISUAL.borboleta:c.kind==='gafanhoto'?1.62:c.kind==='spider'?FAUNA_VISUAL.spider*(c.max>=10?3.35:1.6):1.50;
  return base; // A coleta remove partes; não reduz a escala do animal.
}
function birdDrawScale(b){return b.kind==='sabia'?FAUNA_VISUAL.sabia:FAUNA_VISUAL.bird;}
function birdBeakOffset(b){return 17.5*birdDrawScale(b);}
const ANT_PAL = {
  bitu: { body:[91,47,32],dark:[45,23,16],light:[159,100,67],leg:[71,39,26] },
  worker: { body: [134, 60, 28], dark: [74, 30, 12], light: [214, 128, 70], leg: [96, 44, 20] },
  soldier: { body: [120, 50, 22], dark: [62, 24, 10], light: [200, 112, 60], leg: [86, 38, 18] },
  queen: { body: [112, 50, 24], dark: [56, 22, 10], light: [206, 122, 66], leg: [84, 38, 18] },
  army: { body: [74, 38, 26], dark: [30, 14, 9], light: [160, 96, 64], leg: [112, 62, 34] },
};
const LEAF_COLS = ['#6f9a3c', '#5f8b34', '#83a947', '#4f7a2f', '#96b452'];

function bodyPart(g, x, y, rx, ry, rot, pal, shade = 1) {
  // Volume pintado: borda escura, corpo, meio-tom e brilho especular.
  g.fillStyle = rgb(pal.dark); ellipse(g, x, y + ry * 0.1, rx, ry, rot); g.fill();
  g.fillStyle = rgb(pal.body); ellipse(g, x - rx * 0.03, y - ry * 0.08, rx * 0.93, ry * 0.84, rot); g.fill();
  if (shade) {
    g.fillStyle = rgb(pal.light, 0.32); ellipse(g, x - rx * 0.14, y - ry * 0.3, rx * 0.64, ry * 0.46, rot - 0.1); g.fill();
    g.fillStyle = rgb(pal.light, 0.78); ellipse(g, x - rx * 0.3, y - ry * 0.5, rx * 0.26, ry * 0.14, rot - 0.25); g.fill();
  }
}
const ANT_GASTER_PAL = { army: { body: [146, 82, 36], dark: [80, 38, 14], light: [222, 158, 92], leg: [118, 66, 34] } };

// Modelo anatômico único em 2,5D. q = 0: perfil voltado à direita; q = PI/2: de frente;
// q = PI: perfil à esquerda. Vista lateral, poses de giro e retratos usam o mesmo corpo,
// então a formiga não "troca de desenho" ao virar.
function antModel(g, type, q, gait, moving, carry, t, opts) {
  const sleeping = !!opts?.sleep; if (sleeping) { moving = false; gait = 0; }
  const army = type === 'army', queen = type === 'queen' || type === 'alate', soldier = type === 'soldier', male = type === 'bitu';
  const pal = ANT_PAL[type === 'alate' ? 'queen' : type] || ANT_PAL.worker, gpal = ANT_GASTER_PAL[type] || pal;
  const c = Math.cos(q), z = Math.sin(q), E = 0.17;
  // Inclinação da câmera sobre o dorso (0 = perfil; ~1,45 = vista de cima). Com 0, o desenho é idêntico ao perfil.
  const pit = opts?.pitch || 0, cp = Math.cos(pit), sp = Math.sin(pit), EY = E * cp + sp;
  const P = (x, y, d) => [x * c - d * z, y * cp + (d * c + x * z) * EY];
  const near = (x, d) => d * c + x * z;
  const sx = (rx, w) => Math.sqrt(rx * rx * c * c + w * w * z * z);
  // Altura aparente: na vista de cima, a largura lateral do segmento substitui a altura.
  const syP = (ry, rx, w) => pit ? Math.hypot(ry * cp, Math.sqrt(w * w * c * c + rx * rx * z * z) * sp) : ry;
  const items = [];
  // camada: patas por baixo e asas por cima do corpo quando vistas do alto
  const add = (n, f, layer = 0) => items.push([n * cp + layer * sp, f]);
  const part = (x, y, rx, ry, w, rot, p = pal, shade = 1) => {
    const [X, Y] = P(x, y, 0); bodyPart(g, X, Y, sx(rx, w), syP(ry, rx, w), rot * c * cp, p, shade);
  };
  const stroke = (pts, w, col) => {
    g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath();
    pts.forEach((p, i) => { const v = P(...p); i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1]); }); g.stroke();
  };
  // ---- patas: coxa, fêmur, tíbia e tarso, em trípode alternado ----
  const spread = army ? 1.22 : 1, longLeg = army ? 1.14 : male ? 1.06 : 1, lw = (army ? 0.5 : 0.56) * (queen ? 1.18 : soldier ? 1.08 : 1);
  const stride = 3.4 * spread * (moving ? 1 : 0);
  const hips = [1.75, 0.95, 0.15], rest = [4.2 * spread, 1.0, -3.7 * spread], kneeOff = [0.9, 0.1, -1.0];
  for (const side of [-1, 1]) for (let k = 0; k < 3; k++) {
    const group = (k + (side < 0 ? 1 : 0)) % 2;
    let u = (gait / TAU + group * 0.5) % 1; if (u < 0) u += 1;
    const cyc = u * TAU, off = Math.cos(cyc) * stride * 0.5, lift = Math.max(0, Math.sin(cyc)) * 1.6 * (moving ? 1 : 0);
    const fold = sleeping ? 0.55 : 1;
    const hip = [hips[k], 0.1, side * 0.5];
    const foot = [hips[k] + (rest[k] - hips[k]) * fold + off, 2.65 * longLeg - lift - (sleeping ? 0.5 : 0), side * 2.7 * fold];
    const knee = [(hip[0] + foot[0]) / 2 + kneeOff[k], -1.35 * longLeg - lift * 0.4, side * 2.0];
    const toe = [foot[0] + (k === 2 ? -0.95 : 0.95), foot[1] + 0.15, foot[2] + side * 0.15];
    add(near(hips[k], side * 2.2) + side * 0.01, () => {
      const far = near(hips[k], side) < 0, col = rgb(pal.leg, far ? 0.82 : 1, far ? -16 : 0);
      stroke([hip, knee], lw * 1.32, col);
      stroke([knee, foot], lw * 0.95, col);
      stroke([foot, toe], lw * 0.58, col);
      const kv = P(...knee); g.fillStyle = rgb(pal.light, far ? 0.18 : 0.38); ellipse(g, kv[0], kv[1] - 0.1, lw * 0.5, lw * 0.4); g.fill();
    }, -3);
  }
  // ---- asas (içás e bitus): dois pares presos ao mesossomo ----
  if (type === 'alate' || male || opts?.wings) {
    const unfolding = clamp(opts?.wingGrowth ?? 1, 0, 1), flap = opts?.flying ? Math.sin(t * 40) * 0.55 : 0;
    if (unfolding > 0.02) for (const far of [true, false]) add(far ? -1.2 : 1.6, () => {
      const r = P(0.7, -1.9, far ? -0.4 : 0.4);
      g.save(); g.translate(r[0], r[1]); g.scale(Math.max(0.3, Math.abs(c)) * Math.sign(c || 1), 1);
      g.rotate((far ? 0.16 : -0.12) + (far ? -1 : 1) * flap - (1 - unfolding) * 0.35 + (far ? -1 : 1) * 0.22 * sp); g.scale(unfolding, unfolding);
      g.fillStyle = far ? 'rgba(222,228,224,.40)' : 'rgba(240,244,238,.58)'; g.strokeStyle = 'rgba(110,100,86,.5)'; g.lineWidth = 0.22;
      const len = male ? 10.1 : 12.2, wide = male ? 1.7 : 2.2;
      for (const back of [true, false]) {
        const l = len * (back ? 0.76 : 1), w = wide * (back ? 0.76 : 1), dy = back ? 0.45 : -0.35;
        g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-l * 0.3, -w + dy, -l * 0.8, -w + dy, -l, dy); g.bezierCurveTo(-l * 0.9, w + dy, -l * 0.3, w * 0.8 + dy, 0, 0); g.closePath(); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-l * 0.45, dy * 0.7, -l * 0.88, dy); g.moveTo(-l * 0.38, dy * 0.4); g.lineTo(-l * 0.62, -w * 0.65 + dy); g.moveTo(-l * 0.55, dy * 0.6); g.lineTo(-l * 0.75, w * 0.5 + dy); g.stroke();
        if (!back) { g.fillStyle = 'rgba(96,74,52,.55)'; ellipse(g, -l * 0.52, -w * 0.55 + dy, 0.55, 0.22, -0.2); g.fill(); g.fillStyle = far ? 'rgba(222,228,224,.40)' : 'rgba(240,244,238,.58)'; }
      }
      g.restore();
    }, 3);
  }
  // ---- gáster com segmentos e tubérculos ----
  const gx = queen ? -6.4 : male ? -5 : army ? -4.3 : -4.6, gy = queen ? -1.3 : male ? -0.9 : army ? -0.7 : -0.9;
  // respiração: o gáster se expande e recolhe devagar (visível sobretudo na rainha parada)
  const br = opts?.breath || 0;
  const grx = (queen ? 5.2 : male ? 3.1 : army ? 2.45 : 2.7) * (1 + br * 0.018), gry = (queen ? 3.5 : male ? 1.65 : army ? 1.7 : 2.15) * (1 + br * 0.045);
  add(near(gx, 0), () => {
    part(gx, gy, grx, gry, gry * 0.95, -0.12, gpal);
    g.strokeStyle = rgb(gpal.dark, 0.55); g.lineWidth = queen ? 0.32 : 0.22;
    for (const f of [0.18, -0.22, -0.58]) {
      const a = P(gx + grx * f + 0.3, gy - gry * 0.82 * cp, -gry * 0.9 * sp), b = P(gx + grx * f - 0.25, gy + gry * 0.78 * cp, gry * 0.9 * sp);
      g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo((a[0] + b[0]) / 2 + 0.55 * c, (a[1] + b[1]) / 2, b[0], b[1]); g.stroke();
    }
    if (!army && !male) { g.fillStyle = rgb(gpal.dark, 0.35); for (let k = 0; k < 5; k++) { const p = P(gx + grx * (0.35 - k * 0.22), gy - gry * (0.45 - (k % 2) * 0.3), 0); ellipse(g, p[0], p[1], 0.17, 0.14); g.fill(); } }
  });
  // ---- pecíolo e pós-pecíolo (dois nós) ----
  add(near(-2, 0), () => {
    part(queen ? -1.8 : -2.35, -1.05, 0.8, 0.82, 0.62, 0, pal, 0);
    part(queen ? -0.9 : -1.45, -0.88, 0.72, 0.7, 0.72, 0, pal, 0);
    if (army) stroke([[-2.4, -0.3, 0], [-2.6, 0.35, 0]], 0.28, rgb(pal.dark));
  });
  // ---- mesossomo: pronoto, mesonoto e propódeo; espinhos de Atta ----
  add(near(1, 0) + 0.01, () => {
    if (queen || male) {
      part(1.0, -1.05, queen ? 2.8 : 2.6, queen ? 1.75 : 1.9, queen ? 1.6 : 1.5, -0.12);
      part(0.0, queen ? -2.3 : -2.5, queen ? 1.2 : 1.1, 0.55, 0.9, -0.1, pal);
    } else {
      part(0.3, -0.95, 1.55, 0.92, 0.85, -0.08);
      part(1.85, -1.22, 1.3, 1.1, 1.0, -0.15);
    }
    if (!army && !male) for (const side of [-1, 1]) {
      const d = side * 0.5, col = rgb(pal.dark, side * c >= 0 ? 1 : 0.7);
      stroke([[2.3, -2.0, d], [2.9, -3.05, d * 1.5]], 0.36, col);
      stroke([[1.0, -1.75, d], [0.95, -2.75, d * 1.3]], 0.32, col);
      stroke([[-0.45, -1.55, d], [-1.05, -2.5, d * 1.4]], 0.34, col);
    }
  });
  // ---- cabeça, olhos, mandíbulas, antenas e carga ----
  const hs = soldier ? 1.55 : queen ? 1.2 : male ? 0.78 : army ? 1.08 : 1;
  const hx = 4.3 + (hs - 1) * 1.7, hy = -1.3 - (hs - 1) * 0.7, hw = 1.75 * hs;
  add(near(hx, 0), () => {
    g.save();
    const hc = P(hx, hy, 0); g.translate(hc[0], hc[1]); g.rotate(sleeping ? 0.06 : (opts?.headOffset || 0)); g.translate(-hc[0], -hc[1]);
    const lobe = army || male ? 0 : soldier ? 0.55 : 0.4;
    const wig = sleeping ? -0.6 : Math.sin(t * 7 + gait * 0.7) * 0.35 + (opts?.tap ? Math.sin(t * 30) * 0.5 : 0);
    const antenna = side => {
      const w = wig + (side > 0 ? 0.5 : 0);
      const b = [hx + 1.0 * hs, hy - 1.15 * hs, side * 0.6 * hs];
      const col = rgb(pal.leg, side * c >= 0 ? 1 : 0.8, -8);
      if (male) { stroke([b, [b[0] + 1.6, b[1] - 2.4, side * 1.4], [b[0] + 4.6 + Math.cos(w) * 0.5, b[1] - 3.2 + Math.sin(w) * 0.8, side * 2.2]], 0.34, col); return; }
      const e = [b[0] + 1.0, b[1] - (sleeping ? 0.7 : 2.05) * hs, side * 1.35 * hs];
      const tip = [e[0] + 2.7 + Math.cos(w) * 0.6, e[1] + (sleeping ? 1.3 : 0.45) + Math.sin(w) * (sleeping ? 0 : 1.3), side * 2.1 * hs];
      stroke([b, e], 0.46, col); stroke([e, tip], 0.38, col);
      const tv = P(...tip); g.fillStyle = col; ellipse(g, tv[0], tv[1], 0.42, 0.3, 0.3); g.fill();
    };
    const mandible = side => {
      const chew = !sleeping && opts?.chew ? Math.sin(t * 22) * 0.35 : 0, open = side * (0.15 + chew);
      const b = [hx + 1.7 * hs, hy + 0.55 * hs, side * 0.55 * hs], L = army ? 2.3 : soldier ? 1.9 : 1.6;
      const pts = army
        ? [b, [b[0] + L * 0.6, b[1] - 0.15 * hs, b[2] + open * 0.6], [b[0] + L, b[1] + 0.55 * hs, b[2] - side * 0.5 + open], [b[0] + L * 0.55, b[1] + 0.45 * hs, b[2]], [b[0] + 0.15, b[1] + 0.55 * hs, b[2]]]
        : [b, [b[0] + L * hs * 0.62, b[1] - 0.1 * hs, b[2] + open * 0.5], [b[0] + L * hs, b[1] + 0.35 * hs, b[2] - side * 0.35 + open], [b[0] + 0.25 * hs, b[1] + 0.6 * hs, b[2]]];
      g.fillStyle = rgb(pal.dark, side * c >= 0 ? 1 : 0.75); g.beginPath(); pts.forEach((p, i) => { const v = P(...p); i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1]); }); g.closePath(); g.fill();
    };
    const eye = side => {
      const v = clamp((side * c * 0.95 + z * 0.55) * (1 - sp) + sp * 0.8, 0, 1); if (v < 0.12) return;
      const p = P(hx + 0.55 * hs, hy - 0.25 * hs, side * hw * 0.82), s = (male ? hs * 1.65 : army ? 0.45 : hs) * (0.55 + 0.45 * v);
      if(opts?.dead)drawDeadEye(g,p[0],p[1],.48*s);else drawAntEye(g, p[0], p[1], s, sleeping);
    };
    const backSide = c >= 0 ? -1 : 1;
    antenna(backSide); mandible(backSide);
    // cabeça em coração: dois lobos occipitais que se separam quando vista de frente
    const hcx = P(hx, hy, 0);
    if (lobe) { for (const side of [backSide, -backSide]) { const p = P(hx - 0.2 * hs, hy - 0.15 * hs, side * hw * lobe * 0.55); bodyPart(g, p[0], p[1], sx(2.0 * hs, hw * (1 - lobe * 0.55)), syP(1.8 * hs, 2.0 * hs, hw * (1 - lobe * 0.55)), 0.15 * c * cp, pal, side === -backSide ? 1 : 0); } }
    else bodyPart(g, hcx[0], hcx[1], sx(2.1 * hs, hw), syP(1.85 * hs, 2.1 * hs, hw), 0.15 * c * cp, pal);
    if (!army && !male) {
      for (const side of [-1, 1]) stroke([[hx - 1.5 * hs, hy - 1.25 * hs, side * 0.8 * hs], [hx - 2.05 * hs, hy - 1.85 * hs, side * 1.1 * hs]], 0.3 * hs, rgb(pal.dark, 0.85));
      g.fillStyle = rgb(pal.dark, 0.32); const f = P(hx + 0.3 * hs, hy - 1.45 * hs, 0); ellipse(g, f[0], f[1], 0.9 * hs * Math.max(0.5, Math.abs(c)), 0.42 * hs, 0.2 * c); g.fill();
    }
    if (male) { g.fillStyle = 'rgba(240,226,180,.7)'; for (const d of [-0.35, 0, 0.35]) { const p = P(hx + 0.1, hy - 1.55 * hs, d); ellipse(g, p[0], p[1], 0.18, 0.16); g.fill(); } }
    eye(-1); eye(1);
    mandible(-backSide); antenna(-backSide);
    if (carry) {
      const p = P(hx + 2.2 * hs, hy + 0.2, 0);
      g.save(); g.translate(p[0], p[1]); if (c < 0) g.scale(-1, 1); drawCargo(g, carry, 0, 0, t, opts); g.restore();
    }
    g.restore();
  });
  items.sort((a, b) => a[0] - b[0]);
  for (const [, f] of items) f();
}

// x,y: posição; h: direção; s: escala; gait: fase da passada; type: worker|soldier|queen|army|alate|bitu
function drawAnt(g, x, y, h, s, gait, moving, carry, type, t, opts) {
  g.save();
  g.translate(x, y); g.rotate(h);
  if (opts?.surfaceSide != null ? opts.surfaceSide < 0 : Math.cos(h) < 0) g.scale(1, -1);
  g.scale(s * (opts?.turnScale ?? 1), s);
  if (moving && !opts?.sleep) g.translate(0, Math.sin(gait * 2) * 0.12);
  antModel(g, type, 0, gait, moving, carry, t, opts);
  g.restore();
}

// Convenção visual de sono para o jogo: olhos compostos sem pálpebras na natureza.
function drawAntEye(g,x,y,s,sleeping){
  if(sleeping){g.strokeStyle='#27170f';g.lineWidth=.32*s;g.lineCap='round';g.beginPath();g.moveTo(x-.53*s,y);g.quadraticCurveTo(x,y+.55*s,x+.53*s,y);g.stroke();}
  else{g.fillStyle='rgba(15,6,2,.85)';ellipse(g,x,y,.45*s,.38*s);g.fill();}
}
// A mesma geometria acompanha a folha desde a mandíbula até o jardim.
function petalOutline(g,len,wid){
  const x=v=>v*len/208;
  g.beginPath();g.moveTo(x(2),0);
  g.bezierCurveTo(x(33),-wid*.19,x(54),-wid*.83,x(116),-wid*.91);
  g.bezierCurveTo(x(174),-wid*.99,x(207),-wid*.69,x(207),-wid*.27);
  g.bezierCurveTo(x(208),-wid*.10,x(199),-wid*.04,x(204),wid*.06);
  g.bezierCurveTo(x(222),wid*.46,x(182),wid*.93,x(125),wid*.87);
  g.bezierCurveTo(x(65),wid*.83,x(34),wid*.22,x(2),0);g.closePath();
}
function drawPetalFragment(g,col='#e98aa0'){
  g.save();petalOutline(g,10.5,4.4);g.fillStyle=col;g.fill();g.clip();
  const light=g.createLinearGradient(0,-4,8,4);light.addColorStop(0,'rgba(255,238,220,.36)');light.addColorStop(1,'rgba(72,35,54,.20)');g.fillStyle=light;g.fillRect(0,-5,12,10);
  g.strokeStyle='rgba(255,235,225,.43)';g.lineWidth=.25;g.lineCap='round';
  for(const dir of [-1,1])for(let k=0;k<4;k++){g.beginPath();g.moveTo(.5,0);g.quadraticCurveTo(3,dir*.7,5+k*1.2,dir*(1.5+Math.sin(k)*1.3));g.stroke();}
  g.restore();
}
function drawLeafFragment(g,col){
    g.fillStyle = 'rgba(30,20,5,0.25)'; leafShape(g, 10.5, 4.4, 0); g.translate(0.6, 0.8); g.fill(); g.translate(-0.6, -0.8);
    g.fillStyle = col; leafShape(g, 10.5, 4.4, 0.7); g.fill();
    g.strokeStyle = 'rgba(240,250,200,0.5)'; g.lineWidth = 0.35; g.beginPath(); g.moveTo(0.5, 0); g.lineTo(9, 0); g.stroke();
    g.fillStyle = 'rgba(255,255,230,0.18)'; ellipse(g, 4.5, -1.3, 3, 0.9); g.fill();
}
// Fragmentos de uma lâmina cortada: bordas irregulares, nervuras interrompidas.
function drawCutLeafPiece(g,col,variant=0,petal=false){
  const k=((variant%3)+3)%3,shapes=[[[0,-1],[2,-3],[5,-2.5],[6,0],[3.5,1.7],[1,2]],[[0,0],[1,-2.8],[4,-3],[6,-.8],[4.2,2.2],[2,1.6]],[[0,-2],[3,-2.8],[5,-1],[5.8,1.6],[2,2.3],[1,1]]];
  const pts=shapes[k];g.save();g.fillStyle=col;g.beginPath();
  if(petal){g.moveTo(0,0);g.quadraticCurveTo(1,-3.4,4,-2.8);g.quadraticCurveTo(6.8,-2.4,6,0);g.quadraticCurveTo(5.3,3,2,1.8);g.lineTo(0,0);}else pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();
  g.clip();g.strokeStyle='rgba(240,250,200,.5)';g.lineWidth=.38;g.beginPath();g.moveTo(-.5,.5);g.lineTo(6.5,-.5);g.moveTo(2.5,0);g.lineTo(4,-3);g.stroke();g.restore();
}
function drawWaterDroplet(g,x,y,r,stretch=1){
  g.save();g.translate(x,y);g.scale(r/stretch,r*stretch);
  g.beginPath();g.moveTo(0,-1.48);
  g.bezierCurveTo(.17,-.95,1,-.23,1,.36);
  g.bezierCurveTo(1,1.57,-1,1.57,-1,.36);
  g.bezierCurveTo(-1,-.23,-.17,-.95,0,-1.48);g.closePath();
  const fill=g.createLinearGradient(-.65,-1.35,.72,1.15);
  fill.addColorStop(0,'rgba(223,250,252,.97)');fill.addColorStop(.36,'rgba(156,221,234,.90)');fill.addColorStop(.76,'rgba(99,174,199,.93)');fill.addColorStop(1,'rgba(54,119,151,.98)');
  g.fillStyle=fill;g.fill();g.strokeStyle='rgba(74,143,166,.8)';g.lineWidth=.048;g.stroke();
  g.save();g.clip();
  const glow=g.createRadialGradient(-.34,-.28,.02,-.34,-.28,.90);glow.addColorStop(0,'rgba(247,255,255,.57)');glow.addColorStop(1,'rgba(213,248,255,0)');g.fillStyle=glow;g.fillRect(-1.1,-1.5,2.2,2.8);
  g.lineCap='round';g.strokeStyle='rgba(246,255,255,.91)';g.lineWidth=.115;g.beginPath();g.moveTo(-.34,-.62);g.quadraticCurveTo(-.78,-.05,-.63,.48);g.stroke();
  g.fillStyle='rgba(243,255,255,.58)';ellipse(g,.37,.75,.30,.115,-.28);g.fill();g.restore();g.restore();
}
function drawCargo(g, carry, x, y, t, opts) {
  g.save(); g.translate(x, y);
  if (carry === 'leaf' || carry === 'petal') {
    const sway = Math.sin(t * 3) * 0.06;
    g.rotate(-1.45 + sway);
    const col = opts?.leafCol || (carry === 'petal' ? '#e98aa0' : '#6f9a3c');
    if(opts?.fragmented)drawCutLeafPiece(g,col,1,carry==='petal');else if(carry==='petal')drawPetalFragment(g,col);else drawLeafFragment(g,col);
  } else if (carry === 'fruit') {
    const col=opts?.leafCol||'#d9823b';
    faunaOval(g,'#8a492b',2.8,-.1,3.4,3,-.12);
    faunaOval(g,col,2.7,-.35,3.1,2.8,-.12);
    faunaOval(g,'rgba(255,240,200,.55)',1.7,-1.45,1,.7,-.4);
  } else if (carry === 'seed') {
    g.rotate(-.35+Math.sin(t*3)*.045);
    faunaOval(g,'#54351f',2.25,-.15,2.8,1.7,-.18);
    faunaOval(g,'#936239',2.1,-.38,2.5,1.38,-.18);
    faunaOval(g,'#c69a64',1.65,-.87,1.25,.42,-.18);
    g.strokeStyle='#6a4328';g.lineWidth=.3;g.beginPath();g.moveTo(.1,-.2);g.quadraticCurveTo(2.2,.6,4.5,-.25);g.stroke();
  } else if (carry === 'twig') {
    g.rotate(-0.3); g.strokeStyle = '#5d4128'; g.lineWidth = 1.6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-1.5, 0.3); g.lineTo(5.5, -0.4); g.stroke();
    g.strokeStyle = '#7a5838'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-1, -0.2); g.lineTo(5, -0.8); g.stroke();
  } else if (carry === 'morsel') {
    const color=opts?.leafCol||'#9a8a55',part=opts?.morselPart||'body';
    g.rotate(-.24);
    if(part==='leg'){
      g.strokeStyle='#453528';g.lineWidth=1.35;g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(.1,.4);g.lineTo(2.2,-2.5);g.lineTo(5.5,-.3);g.lineTo(6.2,1);g.stroke();
      g.strokeStyle=color;g.lineWidth=.8;g.beginPath();g.moveTo(.1,.3);g.lineTo(2.2,-2.5);g.lineTo(5.5,-.3);g.stroke();
    }else if(part==='wing'){
      g.fillStyle='#534332';g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(2,-4,5.5,-3);g.quadraticCurveTo(6,0,3.4,2.2);g.closePath();g.fill();
      g.fillStyle=color;g.beginPath();g.moveTo(.5,0);g.quadraticCurveTo(2.2,-3.4,5,-2.7);g.quadraticCurveTo(5.4,0,3.3,1.7);g.closePath();g.fill();
      g.strokeStyle='rgba(65,44,28,.7)';g.lineWidth=.3;g.beginPath();g.moveTo(.8,0);g.lineTo(4,-2.7);g.moveTo(.8,0);g.lineTo(4.8,-.4);g.stroke();
      faunaOval(g,'rgba(250,235,196,.55)',4,-1.7,.55,.45);
    }else{
      faunaOval(g,'#493629',2.2,0,2.6,1.8,-.12);
      faunaOval(g,color,2.15,-.2,2.4,1.55,-.12);
      g.strokeStyle='#564536';g.lineWidth=.32;g.beginPath();
      if(part==='head'){faunaOval(g,'#27221c',3.4,-.65,.55,.55);g.beginPath();g.moveTo(4,-.8);g.lineTo(5.4,-2.1);}
      else for(let k=0;k<3;k++){const x=.9+k*1.1;g.moveTo(x,-1.35);g.quadraticCurveTo(x+.5,0,x,1.35);}
      g.stroke();faunaOval(g,'rgba(255,240,200,.24)',1.6,-.8,1.0,.45);
    }
  } else if (carry === 'soil') {
    g.fillStyle = '#7a3e1c'; ellipse(g, 1.2, 0.4, 1.9, 1.7); g.fill();
    g.fillStyle = 'rgba(230,160,100,0.6)'; ellipse(g, 0.7, -0.3, 0.8, 0.5); g.fill();
  } else if (carry === 'water') {
    // The same translucent drop used in the tap-to-hydrate interaction.
    drawWaterDroplet(g,1.5,-.1,1.85);
  } else if (carry === 'fungus') {
    g.fillStyle = '#efeee2'; ellipse(g, 1.4, 0, 1.9, 1.6); g.fill(); ellipse(g, 0.6, -0.8, 1.2, 1.1); g.fill();
  } else if (carry === 'waste') {
    g.fillStyle = '#8a8066'; ellipse(g, 1.2, 0.2, 1.8, 1.5); g.fill();
  } else if (carry === 'egg' || carry === 'larva' || carry === 'pupa') {
    drawBroodShape(g, carry, 1.8, 0.4, 0.75, 0);
  }
  g.restore();
}

function drawBroodShape(g, type, x, y, s, t, hungry, feeding=null) {
  g.save(); g.translate(x, y); g.scale(s, s);
  if (type === 'egg') {
    // ovo translúcido, levemente reniforme, com brilho úmido
    faunaOval(g, 'rgba(80,50,20,.22)', 0.35, 0.75, 2.2, 1.35);
    faunaOval(g, '#e6dcc3', 0, 0.08, 2.15, 1.55, 0.3);
    faunaOval(g, '#fbf7ea', -0.12, -0.08, 1.92, 1.32, 0.3);
    faunaOval(g, 'rgba(214,196,160,.45)', 0.55, 0.35, 1.0, 0.55, 0.3);
    faunaOval(g, 'rgba(255,255,255,.9)', -0.75, -0.55, 0.62, 0.3, 0.2);
  } else if (type === 'larva') {
    // larva em "C": segmentos que afinam até a cápsula da cabeça; sem patas
    const w = Math.sin(t * 3) * 0.12, tone = hungry ? ['#e8cf98', '#f3e2b6', '#c9a66a'] : ['#e9dcbf', '#fbf3df', '#cdb68c'];
    faunaOval(g, 'rgba(80,50,20,.22)', 0.3, 2.3, 3.6, 0.9);
    g.rotate(w);
    const n = 9, seg = [];
    for (let k = 0; k < n; k++) { const a = 0.35 * Math.PI + k / (n - 1) * 1.3 * Math.PI, r = 2.25 + Math.sin(k * 0.9 + t * 2) * 0.05; seg.push([Math.cos(a) * r, Math.sin(a) * r, 1.55 - Math.abs(k - 3.5) * 0.12 - (k > 6 ? 0.25 : 0)]); }
    for (const [sx, sy, r] of seg) faunaOval(g, tone[2], sx, sy + 0.12, r, r * 0.95);
    for (const [sx, sy, r] of seg) faunaOval(g, tone[0], sx, sy, r * 0.94, r * 0.88);
    for (const [sx, sy, r] of seg) faunaOval(g, tone[1], sx - r * 0.2, sy - r * 0.25, r * 0.55, r * 0.42);
    g.strokeStyle = 'rgba(160,130,90,.38)'; g.lineWidth = 0.22;
    for (let k = 1; k < n - 1; k++) { const [sx, sy, r] = seg[k], a = Math.atan2(sy, sx); g.beginPath(); g.moveTo(sx - Math.cos(a) * r * 0.85, sy - Math.sin(a) * r * 0.85); g.lineTo(sx + Math.cos(a) * r * 0.85, sy + Math.sin(a) * r * 0.85); g.stroke(); }
    const [hx, hy] = seg[0];
    const reach=feeding?.approach||0,bite=feeding?.reduced?0:(feeding?.chew||0)*(.5+.5*Math.sin(t*37));
    g.save();g.translate(hx,hy);g.translate(reach*.20,reach*.10);g.rotate(reach*.10-bite*.08);
    faunaOval(g, '#c79a5c', .35, -.2, .95, .85, .4);
    faunaOval(g, '#e2bd83', .15, -.45, .45, .3, .4);
    faunaOval(g, '#7a5530', 1.05, .2, .32+reach*.09, .24+reach*.11+bite*.07, .4);
    if(reach>.12||bite>.1){faunaOval(g,'#5d4128',1.08,.21,.19,.09+reach*.14+bite*.08,.4);faunaOval(g,'#d9b77d',1.07,.39+reach*.04,.20,.085,.4);}
    g.restore();
    if (hungry) { g.strokeStyle = 'rgba(150,110,60,.45)'; g.lineWidth = 0.25; g.beginPath(); g.arc(0, 0, 1.4, 0.6 * Math.PI, 1.4 * Math.PI); g.stroke(); }
  } else {
    // pupa exarata: o corpo adulto já aparece, com antenas e patas dobradas
    faunaOval(g, 'rgba(80,50,20,.22)', 0.4, 1.9, 4.3, 0.95);
    faunaOval(g, '#d8c7a3', -2.25, 0.1, 2.25, 1.85, -0.08);
    faunaOval(g, '#f4ead3', -2.4, -0.15, 2.0, 1.55, -0.08);
    faunaOval(g, '#d8c7a3', 0.55, -0.15, 1.55, 1.2);
    faunaOval(g, '#f4ead3', 0.45, -0.35, 1.35, 1.0);
    faunaOval(g, '#d8c7a3', 2.75, -0.35, 1.45, 1.35);
    faunaOval(g, '#f6eedb', 2.6, -0.55, 1.25, 1.12);
    g.strokeStyle = 'rgba(176,150,108,.6)'; g.lineWidth = 0.24;
    g.beginPath(); for (const f of [-1.2, -2.2, -3.2]) { g.moveTo(f + 0.3, -1.6); g.quadraticCurveTo(f - 0.15, 0, f + 0.2, 1.6); } g.stroke();
    g.strokeStyle = 'rgba(190,164,120,.85)'; g.lineWidth = 0.42; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-0.6, 0.9); g.lineTo(-1.6, 1.75); g.moveTo(0.4, 0.95); g.lineTo(0.2, 1.9); g.moveTo(1.4, 0.85); g.lineTo(2.1, 1.75); g.stroke();
    g.beginPath(); g.moveTo(3.4, -1.4); g.quadraticCurveTo(4.2, -0.6, 3.6, 0.6); g.quadraticCurveTo(2.6, 1.3, 1.6, 0.9); g.stroke();
    faunaOval(g, 'rgba(255,255,255,.7)', -2.9, -0.95, 0.8, 0.32, -0.1);
    faunaOval(g, 'rgba(200,170,130,.55)', 3.15, -0.6, 0.32, 0.28);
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
// Geometria compartilhada com a escalada: segmentos quadráticos da madeira.
const climbRoutes=new WeakMap();
function plantClimbRoute(p,L){
  let map=climbRoutes.get(p);if(!map){map=new WeakMap();climbRoutes.set(p,map);}
  let route=map.get(L);if(route&&Math.abs(route.grow-p.grow)<.03)return route;
  const points=[{x:0,y:0}],trunk=p.branches[0];
  const sample=(br,end=1)=>{for(let j=1;j<=8;j++){const u=j/8*end,v=1-u;points.push({x:v*v*br.x0+2*v*u*((br.x0+br.x1)/2+2)+u*u*br.x1,y:lerp(br.y0,br.y1,u)});}};
  if(trunk){
    let best=null,cost=Infinity,at=0;
    for(const br of p.branches.slice(1)){const dx=br.x1-br.x0,dy=br.y1-br.y0,u=clamp(((L.x-br.x0)*dx+(L.y-br.y0)*dy)/(dx*dx+dy*dy||1),0,1),d=Math.hypot(L.x-lerp(br.x0,br.x1,u),L.y-lerp(br.y0,br.y1,u));if(d<cost){cost=d;best=br;at=u;}}
    if(best&&cost<5){sample(trunk,clamp(best.y0/trunk.y1,0,1));sample(best,at);}else sample(trunk,clamp(L.y/trunk.y1,0,1));
  }
  points.push({x:L.x+Math.cos(L.a)*L.len*.55,y:L.y+Math.sin(L.a)*L.len*.55});
  let length=0;for(let j=1;j<points.length;j++){length+=Math.hypot(points[j].x-points[j-1].x,points[j].y-points[j-1].y);points[j].d=length;}points[0].d=0;
  route={points,total:Math.max(1,length),length:Math.max(1,length*p.grow),grow:p.grow,L};map.set(L,route);return route;
}
function plantClimbPoint(p,r,u){
  const d=u*r.total,pts=r.points;let i=1;while(i<pts.length-1&&pts[i].d<d)i++;
  const a=pts[i-1],b=pts[i],v=clamp((d-a.d)/Math.max(.001,b.d-a.d),0,1),base=plantBase(p),sw=Math.sin(S.t*1.3+p.sway)*(1.5+(.3+(colony.rain||0)*.8+(colony.windPow||0)*2.2)*4);
  const x=lerp(a.x,b.x,v),y=lerp(a.y,b.y,v);
  // No trecho da folha, a formiga gira junto com a folha ao vento (mesmo cálculo do desenho).
  if(i===pts.length-1&&r.L&&typeof plantLeafMotion==='function'){
    const wx=base.x+x*p.grow,wy=base.y+y*p.grow,m=plantLeafMotion(p,r.L,wx,wy),dx=m.dx,dy=m.dy;
    const ex=base.x+b.x*p.grow,ey=base.y+b.y*p.grow;let me=plantLeafMotion(p,r.L,ex,ey);const edx=me.dx,edy=me.dy;
    const sx=base.x+a.x*p.grow,sy=base.y+a.y*p.grow;me=plantLeafMotion(p,r.L,sx,sy);
    return{x:wx+dx,y:wy+dy,h:Math.atan2(ey+edy-sy-me.dy,ex+edx-sx-me.dx)};
  }
  return{x:base.x+(x+sw*y/-80)*p.grow,y:base.y+y*p.grow,h:Math.atan2(b.y-a.y,b.x-a.x+sw*(b.y-a.y)/-80)};
}
const AUTUMN_LEAVES=['#c88036','#c46a32','#dca047','#b66b36','#bd8c40'];
function seasonalLeafColor(col,seed=0){
  const autumn=typeof ECO_VIS!=='undefined'?ECO_VIS.autumn:0,winter=typeof ECO_VIS!=='undefined'?ECO_VIS.winter:0;
  const target=AUTUMN_LEAVES[Math.floor(hash1(seed+73)*AUTUMN_LEAVES.length)%AUTUMN_LEAVES.length];
  const q=Math.round(clamp(autumn*.95+winter*.40,0,1)*20)/20;
  if(!q||!/^#[0-9a-f]{6}$/i.test(col))return col;
  const from=parseInt(col.slice(1),16),to=parseInt(target.slice(1),16);
  return '#'+[16,8,0].map(s=>Math.round(lerp((from>>s)&255,(to>>s)&255,q)).toString(16).padStart(2,'0')).join('');
}
function plantLeafDisplayColor(L){
  const col=L.petal?L.col:seasonalLeafColor(L.col,L.x*13+L.y*7);
  const tint=Math.min(1,ECO_VIS.autumn*.8+ECO_VIS.winter*.35+(ECO_VIS.dry>.6?.1:0));
  const hv=hash1(L.x*13+L.y*7);
  if(tint<=.04||!/^#[0-9a-f]{6}$/i.test(col))return col;
  const from=parseInt(col.slice(1),16),to=hv>.5?0xcc9234:0xa8964a,q=hv>.5?tint*(.25+hv*.45):tint*.35;
  return '#'+[16,8,0].map(s=>Math.round(lerp((from>>s)&255,(to>>s)&255,q)).toString(16).padStart(2,'0')).join('');
}
function drawPlant(g, p, t, wind) {
  const b = plantBase(p), s = p.grow;
  g.save(); g.translate(b.x, b.y); g.scale(s, s);
  const sw = Math.sin(t * 1.3 + p.sway) * (1.5 + wind * 4);
  const tint = typeof ECO_VIS !== 'undefined' ? Math.min(1, ECO_VIS.autumn * 0.8 + ECO_VIS.winter * 0.35 + (ECO_VIS.dry > 0.6 ? 0.1 : 0)) : 0;
  const foliage=1-smooth(clamp(ECO_VIS.winter/.6,0,1));
  g.lineCap = 'round';
  for (const br of p.branches) {
    const k0 = br.y0 / -80, k1 = br.y1 / -80;
    g.strokeStyle = '#5b4a2c'; g.lineWidth = br.w;
    g.beginPath(); g.moveTo(br.x0 + sw * k0, br.y0); g.quadraticCurveTo((br.x0 + br.x1) / 2 + sw * (k0 + k1) / 2 + 2, (br.y0 + br.y1) / 2, br.x1 + sw * k1, br.y1); g.stroke();
    g.strokeStyle = 'rgba(160,140,90,0.35)'; g.lineWidth = br.w * 0.35; g.stroke();
  }
  for (const L of p.leaves) {
    const habitat=!!ECO.leafOccupancy(p,L),leafFoliage=habitat?Math.max(.85,foliage):foliage;
    if (L.hp <= 0.02||leafFoliage<.005) continue;
    const k = L.y / -80;
    g.save();g.globalAlpha*=leafFoliage*(L.petal&&!habitat?Math.max(.10,ECO_VIS.bloom):1); g.translate(L.x + sw * k, L.y); g.rotate(L.a + Math.sin(t * 2 + L.x) * 0.05 * (1 + wind * 3));
    const sc = 0.45 + 0.55 * L.hp;
    if (p.kind === 'capim') {
      g.strokeStyle = tint > 0.15 ? mixHex(L.col, '#b8a45a', tint * 0.55) : L.col; g.lineWidth = L.wid;
      const len = L.len * sc;
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.5, -3, len, sw * 0.3 + 4); g.stroke();
      g.strokeStyle = 'rgba(230,240,180,0.25)'; g.lineWidth = L.wid * 0.3; g.stroke();
    } else {
      g.fillStyle = 'rgba(30,40,10,0.2)'; leafShape(g, L.len * sc, L.wid * 0.5 * sc, 0); g.translate(0.8, 1); g.fill(); g.translate(-0.8, -1);
      g.fillStyle = L.petal?L.col:seasonalLeafColor(L.col,L.x*13+L.y*7); leafShape(g, L.len * sc, L.wid * 0.5 * sc, 1 - L.hp); g.fill();
      if (tint > 0.04) { const hv = hash1(L.x * 13 + L.y * 7); g.fillStyle = hv > 0.5 ? `rgba(204,146,52,${tint * (0.25 + hv * 0.45)})` : `rgba(168,150,74,${tint * 0.35})`; g.fill(); }
      if (!L.petal) { g.strokeStyle = 'rgba(235,245,190,0.45)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(1, 0); g.lineTo(L.len * sc * 0.85, 0); g.stroke(); }
      g.fillStyle = 'rgba(255,255,220,0.15)'; ellipse(g, L.len * 0.45 * sc, -L.wid * 0.18 * sc, L.len * 0.25 * sc, L.wid * 0.12 * sc); g.fill();
      if((p.wetT||0)>0&&!L.petal&&L.hp>.2){const n=Math.floor(hash1(L.x*71+L.y*13)*3);for(let d=0;d<n;d++){const v=.31+d*.22,xx=L.len*sc*v,yy=L.wid*sc*(hash1(L.x*19+L.y*31+d*11)-.5)*.23,r=Math.min(.8,L.wid*sc*.12);if(r<.18)continue;g.fillStyle='rgba(55,95,110,.27)';ellipse(g,xx,yy+.18,r,r*.8);g.fill();g.fillStyle='rgba(190,226,231,.55)';ellipse(g,xx,yy,r*.86,r*.68);g.fill();g.fillStyle='rgba(255,255,245,.72)';ellipse(g,xx-r*.25,yy-r*.22,r*.27,r*.20);g.fill();}}
    }
    g.restore();
  }
  const blos = (p.bloomT || 0) > 0 ? 1 : (typeof ECO_VIS !== 'undefined' ? ECO_VIS.bloom : 0);
  if (foliage>.005&&blos>.01&&p.kind!=='capim'&&p.grow>.5) {
    g.save();g.globalAlpha*=foliage*smooth(clamp(blos,0,1));
    const n=7;
    for (let k = 0; k < n && k < p.leaves.length; k++) {
      const L = p.leaves[(k * 7 + 3) % p.leaves.length]; if (!L || L.hp < 0.3) continue;
      const kk = L.y / -80, fx = L.x + sw * kk + Math.cos(L.a) * L.len * 0.8, fy = L.y + Math.sin(L.a) * L.len * 0.8;
      g.fillStyle = k % 3 === 0 ? '#f3efe2' : k % 3 === 1 ? '#e9a3b4' : '#f2cf62';
      for (let q = 0; q < 5; q++) { ellipse(g, fx + Math.cos(q * 1.26) * 1.7, fy + Math.sin(q * 1.26) * 1.7, 1.3, 1.3); g.fill(); }
      g.fillStyle = '#c98a2e'; ellipse(g, fx, fy, 0.8, 0.8); g.fill();
    }g.restore();
  }
  if(p.flowers&&foliage>.005){g.save();g.globalAlpha*=foliage*Math.max(.1,blos);for(const f of p.flowers){const k=f.y/-80;g.fillStyle='#f6d56a';ellipse(g,f.x+sw*k,f.y,2.2,2.2);g.fill();}g.restore();}
  g.restore();
}

// ---------- pássaro (bem-te-vi) ----------
// Pintura vetorial da fauna: poucos traços, sem texturas externas ou filtros.
function faunaOval(g,col,x,y,rx,ry,rot=0){g.fillStyle=col;ellipse(g,x,y,rx,ry,rot);g.fill();}
function faunaPoly(g,col,...p){g.fillStyle=col;g.beginPath();g.moveTo(p[0],p[1]);for(let k=2;k<p.length;k+=2)g.lineTo(p[k],p[k+1]);g.closePath();g.fill();}
function birdWing(g,thrush,angle,spread,far){
  g.save();g.translate(-2,-12);g.rotate(angle);
  const base=thrush?'#796047':'#655037',dark=thrush?'#544735':'#43392b',light=thrush?'#a28a6c':'#a0885e';
  const tip=-11-2*spread;
  g.fillStyle=far?dark:base;g.beginPath();g.moveTo(2,-2);
  g.bezierCurveTo(-1,-5,-7,-4,tip,-1);
  g.quadraticCurveTo(tip-1,1,-10,3);
  g.quadraticCurveTo(-5,5,1,2);g.quadraticCurveTo(3,0,2,-2);g.fill();
  // Penas primárias sobrepostas, abertas durante a batida da asa.
  for(let k=0;k<5;k++){
    const x=-4-k*1.55,y=1.3+k*.18;
    faunaOval(g,k%2?base:dark,x,y,4.2-.24*k,.72,-.13+spread*k*.055);
  }
  if(!far){
    faunaOval(g,base,-3,-1.3,5.2,2.0,-.16);
    g.strokeStyle=light;g.lineWidth=.28;g.lineCap='round';g.beginPath();
    for(let k=0;k<4;k++){g.moveTo(-1.5-k*1.55,-1.7);g.quadraticCurveTo(-3.7-k*1.25,-.5,-4.4-k*1.45,.8);}
    g.stroke();
  }
  g.restore();
}
function drawBird(g,b,t){
  const thrush=b.kind==='sabia',flying=['fly','leave','pass','seedRise'].includes(b.state),size=birdDrawScale(b);
  const phase=t*(thrush?16:20)+Math.sin(t*2.2)*.35;
  const flap=flying?Math.sin(phase):0;
  const glide=flying?(.78+.22*Math.sin(t*2.1)):0;
  // Cabeça desce no fim do ciclo de bicada, pernas permanecem apoiadas.
  const peck=b.state==='peck'?Math.pow(Math.sin(Math.PI*clamp((b.t-.36)/.58,0,1)),2):0;
  const breath=flying?Math.sin(phase)*.22:Math.sin(t*2.3)*.16;
  const back=thrush?'#8b7154':'#796245',backDark=thrush?'#62513d':'#59462f';
  const belly=thrush?'#cd8248':'#efc33a',bellyLight=thrush?'#e4a66d':'#f8dc69';
  g.save();g.globalAlpha*=b.alpha??1;g.translate(b.x,b.y);if(b.dir<0)g.scale(-1,1);g.scale(size,size);
  if(!flying)faunaOval(g,'rgba(30,20,10,.14)',0,1.4,10.6,1.25);
  // Pernas, dedos e garras, dobradas no voo.
  g.strokeStyle=thrush?'#786858':'#45382d';g.lineWidth=.72;g.lineCap='round';g.lineJoin='round';g.beginPath();
  for(const side of [-1,1]){
    const x=side*1.8,footX=x+(flying?-3:1.0),footY=flying?-4:0;
    g.moveTo(x,-5);g.lineTo(x-1,-2.6);g.lineTo(footX,footY);
    g.lineTo(footX+(flying?1.3:2.5),footY);
    g.moveTo(footX,footY);g.lineTo(footX-1.6,footY+.15);
  }g.stroke();
  g.save();g.translate(0,breath);
  // Cauda levemente aberta, compensando o voo e a inclinação da cabeça.
  g.save();g.translate(-7,-9);g.rotate((flying?flap*.12:peck*-.12));
  for(let k=0;k<4;k++)faunaPoly(g,k%2?back:backDark,-1,-1,-12+k*.6,1.0+k*.8,-10+k*.3,3.1+k*.65,1,1.4);
  g.restore();
  if(flying)birdWing(g,thrush,-.25-flap*.85*glide,glide,true);
  g.fillStyle=back;g.beginPath();g.moveTo(-10,-9);g.bezierCurveTo(-10,-15,0,-17,7,-13);
  g.bezierCurveTo(11,-11,9,-4,2,-3.6);g.bezierCurveTo(-4,-3.2,-9,-5,-10,-9);g.fill();
  faunaOval(g,belly,1.1,-7.4,7.8,4.25,-.08);
  faunaOval(g,bellyLight,3,-8.4,4.8,2.5,-.25);
  g.strokeStyle=thrush?'rgba(112,71,38,.25)':'rgba(166,115,29,.22)';g.lineWidth=.24;g.beginPath();
  for(let k=0;k<4;k++){g.moveTo(1+k*1.3,-5.8);g.quadraticCurveTo(1.5+k*1.3,-5.0,2.3+k*1.3,-5.1);}g.stroke();
  birdWing(g,thrush,flying?-.12+flap*1.1*glide:-.16,glide,false);
  // Pescoço e cabeça articulados independentemente das asas.
  g.save();g.translate(6.5+peck*2.1,-12+peck*5.5);g.rotate(peck*.78+(flying?-.06:Math.sin(t*1.2)*.045));
  faunaOval(g,thrush?'#8d765c':'#e9e1cc',.4,.6,3.5,2.7,.15);
  if(thrush){
    faunaOval(g,'#80694e',1.8,-2.0,4.35,4.0,.06);
    faunaOval(g,'#a18b6c',1.1,-3.55,2.8,1.4,-.13);
    faunaOval(g,'#f1e5cf',2.1,.9,2.65,1.25,.1);
    g.strokeStyle='#aa977f';g.lineWidth=.22;g.beginPath();
    for(let k=0;k<4;k++){g.moveTo(.6+k*.9,.45);g.lineTo(.3+k*.9,1.25);}g.stroke();
  }else{
    // Coroa preta, supercílio branco e máscara escura do bem-te-vi.
    faunaOval(g,'#292623',2.0,-2.6,4.7,4.3,.08);
    faunaOval(g,'#f7f1e4',2.1,-3.9,4.1,1.0,.02);
    faunaOval(g,'#f5efdf',2.8,.3,3.1,1.65,.08);
    faunaOval(g,'#252322',2.6,-2.2,4.05,1.35,.02);
  }
  const blink=((t+(b.dir>0?.7:1.2))%5.7)<.085;
  if(thrush)faunaOval(g,'#c7a66a',3.2,-2.6,.95,.95);
  faunaOval(g,'#1b1714',3.2,-2.6,.71,blink?.11:.72);
  if(!blink)faunaOval(g,'rgba(255,255,255,.66)',3.03,-2.84,.2,.2);
  const beak=thrush?'#c69a50':'#34302b';
  faunaPoly(g,beak,5.4,-3.1,11,-1.65,5.5,-.9);
  faunaPoly(g,thrush?'#a27a3d':'#514b41',5.6,-1.8,11,-1.65,5.5,-.9);
  g.restore();g.restore();g.restore();
}

// Paletas inspiradas em borboletas tropicais, sem exigir espécies exatas.
const BUTTERFLY_COLORS=Object.freeze([
  ['#d98a35','#f0bf63','#493a2c','#fff0b9'],
  ['#4b8ab0','#83c5db','#273c50','#d1e9e9'],
  ['#e2c75b','#f5e8ac','#74653b','#fff2c8'],
  ['#b776a0','#d8aed2','#543e62','#f2d9eb'],
  ['#e6dfc9','#fff9e8','#6c5744','#dbc09a'],
  ['#b45438','#e19962','#56342b','#f9d9a0']
]);
function butterflyPalette(i){return BUTTERFLY_COLORS[Math.max(0,Math.min(BUTTERFLY_COLORS.length-1,Math.floor(Number(i)||0)))];}
// Mesmo desenho vivo e morto: as duas asas se abrem e fecham no eixo do corpo.
function drawButterflyWing(g,palette){
  const [base,light,edge,spot]=butterflyPalette(palette);
    g.fillStyle=edge;g.beginPath();g.moveTo(.55,-1.4);g.bezierCurveTo(1.4,-5.5,6.3,-8.9,9.4,-7.2);g.bezierCurveTo(12.2,-5.1,9.5,-.3,5.3,.6);g.bezierCurveTo(8.4,2.8,5.7,6.1,2.9,4.2);g.quadraticCurveTo(.7,2.8,.55,-1.4);g.fill();
    g.fillStyle=base;g.beginPath();g.moveTo(.9,-1.4);g.bezierCurveTo(2.5,-5.6,6.1,-8,9,-6.6);g.bezierCurveTo(11.1,-4.8,8.7,-1,4.5,.05);g.quadraticCurveTo(2.5,-.15,.9,-1.4);g.fill();
    g.fillStyle=base;g.beginPath();g.moveTo(1.0,.1);g.quadraticCurveTo(6.4,.1,6.1,3.1);g.quadraticCurveTo(4.3,5.5,2.2,2.7);g.closePath();g.fill();
    g.fillStyle=light;g.beginPath();g.moveTo(1.2,-1.6);g.quadraticCurveTo(4.8,-6.8,8.0,-6.2);g.quadraticCurveTo(6.6,-3.1,1.2,-1.6);g.fill();
    faunaOval(g,light,3.9,2.0,1.7,.85,.35);
    g.strokeStyle=edge;g.globalAlpha*=.62;g.lineWidth=.25;g.beginPath();
    for(let k=0;k<4;k++){g.moveTo(1,-1.2);g.quadraticCurveTo(4.1,-2.5,4.5+k*1.35,-7.0+k*1.4);}
    g.moveTo(1.1,.2);g.quadraticCurveTo(3.1,1.1,5.8,3);g.stroke();g.globalAlpha/=.62;
    faunaOval(g,edge,7.8,-4.8,1.1,.95,-.4);faunaOval(g,spot,7.8,-4.8,.44,.39);
    for(let k=0;k<3;k++)faunaOval(g,spot,9.05-k*.8,-6.25+k*1.0,.29,.34);
    faunaOval(g,edge,4.7,3.15,.62,.52);faunaOval(g,spot,4.7,3.15,.22,.2);
}
function drawButterflyBody(g,palette,openness,t,alive){
  const [base,light,edge,spot]=butterflyPalette(palette);
  const w=clamp(openness,.10,1);
  for(const side of [-1,1]){
    g.save();g.scale(side*w,1);
    g.rotate(-.11*(1-w));
    drawButterflyWing(g,palette);
    g.restore();
  }
  faunaOval(g,edge,0,-.3,.78,3.5);faunaOval(g,'#544337',0,-2.6,.86,1.5);faunaOval(g,'#352a23',0,-4.0,.73,.75);
  g.strokeStyle=edge;g.lineWidth=.3;g.lineCap='round';g.beginPath();
  for(const side of [-1,1]){const wig=alive?Math.sin(t*5+side)*.26:0;g.moveTo(side*.3,-4.4);g.quadraticCurveTo(side*1.0,-5.9,side*(1.9+wig),-6.8);for(let k=0;k<3;k++){g.moveTo(side*.4,-2+k*.8);g.lineTo(side*1.1,-1.5+k*.8);}}g.stroke();
}

// ---------- borboleta em 2,5D ----------
// As asas são planos presos ao tórax que giram em torno do eixo do corpo (ângulo diedro phi:
// 0 = abertas na horizontal, ~1,45 = fechadas para cima). A pintura de cada asa é a mesma de
// drawButterflyWing, aplicada ao plano por uma transformação afim; o verso aparece mais claro.
// Coordenadas: x para a frente (cabeça), y para baixo, d para o lado.
function butterflyModel(g,o){
  const [base,light,edge]=butterflyPalette(o.palette);
  const c=Math.cos(o.q),z=Math.sin(o.q),E=.17,cp=Math.cos(o.pitch),sp=Math.sin(o.pitch),EY=E*cp+sp;
  const P=(x,y,d)=>[x*c-d*z,y*cp+(d*c+x*z)*EY];
  const depth=(x,y,d)=>(d*c+x*z)*cp-y*sp;
  const sx=(rx,w)=>Math.sqrt(rx*rx*c*c+w*w*z*z),sy=(ry,rx,w)=>Math.hypot(ry*cp,Math.sqrt(w*w*c*c+rx*rx*z*z)*sp);
  const ell=(x,y,rx,ry,w,col)=>{const q=P(x,y,0);faunaOval(g,col,q[0],q[1],sx(rx,w),sy(ry,rx,w));};
  const items=[],add=(k,f)=>items.push([k,f]);
  const ws=o.wingScale??1,hx=1.4,phi=o.phi;
  for(const s of [-1,1]){
    // ponto do plano da asa: X = envergadura (para fora), Y = ao longo do corpo (negativo = frente)
    const sn=Math.sin(phi),cs=Math.cos(phi);
    const W=(X,Y)=>[hx-Y*ws,-X*sn*ws,s*X*cs*ws];
    add(depth(...W(5,0)),()=>{
      const O=P(...W(0,0)),A=P(...W(1,0)),B=P(...W(0,1));
      const ax=A[0]-O[0],ay=A[1]-O[1],bx=B[0]-O[0],by=B[1]-O[1];
      if(Math.abs(ax*by-ay*bx)<.02)return; // de perfil exato: a asa vira uma linha
      g.save();g.transform(ax,ay,bx,by,O[0],O[1]);
      drawButterflyWing(g,o.palette);
      // verso da asa (face ventral voltada para a câmera): tons mais claros e foscos
      const dot=cs*sp-s*sn*c*cp;
      if(dot<0){g.fillStyle='rgba(238,228,206,.42)';g.beginPath();g.moveTo(.55,-1.4);g.bezierCurveTo(1.4,-5.5,6.3,-8.9,9.4,-7.2);g.bezierCurveTo(12.2,-5.1,9.5,-.3,5.3,.6);g.bezierCurveTo(8.4,2.8,5.7,6.1,2.9,4.2);g.quadraticCurveTo(.7,2.8,.55,-1.4);g.fill();}
      g.restore();
    });
  }
  // Corpo: abdômen, tórax peludo, cabeça, antenas com clava e patas finas.
  add(depth(1,0,0),()=>{
    if(o.legs){g.strokeStyle=edge;g.lineWidth=.22;g.lineCap='round';g.beginPath();
      for(const s of [-1,1])for(let k=0;k<3;k++){const x=2.1+k*.55,a=P(x,.5,s*.3),b=P(x+.35-k*.5,1.6,s*.7),e=P(x+.1-k*.6,2.4,s*.75);g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.lineTo(e[0],e[1]);}
      g.stroke();}
    ell(.3,0,3.5,.72,.72,edge);ell(.2,-.15,3.2,.55,.55,'#5a473a');
    ell(2.6,-.05,1.5,.86,.86,'#544337');ell(2.5,-.3,1.1,.45,.5,'rgba(150,128,104,.55)');
    ell(4,-.1,.73,.73,.73,'#352a23');
    g.strokeStyle=edge;g.lineWidth=.3;g.lineCap='round';
    for(const s of [-1,1]){const wig=o.alive?Math.sin(o.t*5+s)*.26:0;
      const a=P(4.4,-.5,s*.3),m=P(5.9,-1.5,s*1.0),e=P(6.8+wig*.3,-1.9-wig,s*1.9);
      g.beginPath();g.moveTo(a[0],a[1]);g.quadraticCurveTo(m[0],m[1],e[0],e[1]);g.stroke();
      faunaOval(g,edge,e[0],e[1],.3,.3);}
  });
  items.sort((a,b)=>a[0]-b[0]);for(const it of items)it[1]();
}

// Cada porção corresponde a uma região fixa do corpo, removida na ordem
// de coleta. A máscara usa a silhueta original: nenhum fragmento encolhe.
function carcassPieces(c){
  const n=Math.max(1,Math.round(c.max||1));
  if(c.kind==='borboleta'&&n===7)return [
    {type:'wing',box:[-16,-20,10,18]},{type:'wing',box:[-6,-20,3,18]},
    {type:'wing',box:[-3,-20,3,18]},{type:'wing',box:[0,-20,3,18]},
    {type:'wing',box:[3,-20,3,18]},{type:'wing',box:[6,-20,10,18]},
    {type:'body',box:[-16,-2,32,12]}
  ];
  // Divisões verticais no abdômen, tórax e cabeça. As extremidades
  // inferiores são retiradas como patas antes dos segmentos centrais.
  const out=[{type:'leg',box:[-16,0.65,32,10]},{type:'leg',box:[-16,-12,10,12.65]}];
  const segments=Math.max(1,n-2),w=22/segments;
  for(let k=0;k<segments;k++)out.push({type:k===segments-1?'head':'body',box:[-6+k*w,-12,w,12.65]});
  return out.slice(0,n);
}
function carcassNextPiece(c){
  const pieces=carcassPieces(c),index=clamp(Math.round(c.max-c.amount),0,pieces.length-1);
  return pieces[index]?.type||'body';
}
function clipCarcassPieces(g,c){
  if(c.amount>=c.max)return;
  const pieces=carcassPieces(c),start=clamp(Math.round(c.max-c.amount),0,pieces.length);
  if(c.kind==='borboleta'){
    const bites=[[-7.5,-9,3.2,3.6],[-5,-12,3.8,3.4],[-2,-9.5,3.4,3.8],[-6,-5,4.1,3.3],[1,-6.3,3.7,3.6],[-1.5,-2.6,5.0,3.1],[2,0,8,3.5]];
    for(let k=0;k<Math.min(start,bites.length);k++){
      const [x,y,rx,ry]=bites[k];g.beginPath();g.rect(-30,-30,60,60);
      // Scalloped, irregular curved boundary, fixed per piece and seed.
      const pts=[];for(let j=0;j<12;j++){const t=j*TAU/12,r=.82+.29*hash1((c.seed||0)*117+k*29+j*17);pts.push([x+Math.cos(t)*rx*r,y+Math.sin(t)*ry*r]);}
      g.moveTo((pts[11][0]+pts[0][0])/2,(pts[11][1]+pts[0][1])/2);
      for(let j=0;j<12;j++){const p=pts[j],q=pts[(j+1)%12];g.quadraticCurveTo(p[0],p[1],(p[0]+q[0])/2,(p[1]+q[1])/2);}g.closePath();g.clip('evenodd');
    }return;
  }
  g.beginPath();
  for(const p of pieces.slice(start))g.rect(...p.box);
  g.clip();
}
function carcassCargoColor(c){
  return c.kind==='borboleta'?butterflyPalette(c.palette??0)[0]:c.col||(c.kind==='grilo'?'#6a5640':'#8c9550');
}

// Sinal estilizado de morte, sem ferimentos.
function drawDeadEye(g,x,y,r=.55){
  g.save();g.lineCap='round';g.lineWidth=r*.48;g.strokeStyle='#21160f';g.beginPath();
  g.moveTo(x-r,y-r);g.lineTo(x+r,y+r);g.moveTo(x+r,y-r);g.lineTo(x-r,y+r);g.stroke();g.restore();
}
let carcassTintCanvas=null;
function paintDeadTint(g,tint,paint){
  if(!(tint>0)){paint(g);return;}
  carcassTintCanvas??=makeCanvas(144,144);
  const b=carcassTintCanvas.getContext('2d');b.setTransform(1,0,0,1,0,0);b.clearRect(0,0,144,144);
  b.save();b.translate(72,72);b.scale(3,3);paint(b);b.restore();
  b.save();b.globalCompositeOperation='source-atop';b.globalAlpha=clamp(tint*.8,0,1);b.fillStyle='#ffdb36';b.fillRect(0,0,144,144);b.restore();
  g.drawImage(carcassTintCanvas,-24,-24,48,48);
}
function drawButterflyDeadProfile(g,c){
  const palette=c.palette??0,[base,light,edge,spot]=butterflyPalette(palette);
  // Two folded wing layers from the exact live model, resting sideways on the ground.
  for(const far of [true,false]){
    g.save();g.translate(far?.45:1.0,far?-1.6:-.9);
    g.rotate(far?-1.58:-1.22);g.scale(far?1.02:1.22,far?.90:1.06);
    if(far)g.globalAlpha*=.88;
    drawButterflyWing(g,palette);g.restore();
  }
  // Abdomen, thorax, head and resting antennae retain the adult's palette.
  faunaOval(g,edge,-1.8,-.12,4.1,.78,-.04);
  faunaOval(g,'#544337',1.9,-.17,1.5,.87,.08);
  faunaOval(g,'#352a23',3.9,.03,.85,.78);
  g.strokeStyle='rgba(222,190,148,.25)';g.lineWidth=.22;g.beginPath();
  for(let k=0;k<5;k++){const x=-5+k*.83;g.moveTo(x,-.65);g.quadraticCurveTo(x+.3,-.1,x,.53);}g.stroke();
  g.strokeStyle=edge;g.lineWidth=.3;g.lineCap='round';g.beginPath();
  for(const d of [-1,1]){g.moveTo(4.3,d*.25);g.quadraticCurveTo(6.1,-.2+d*.44,8.2,-.7+d*.43);}
  for(let k=0;k<3;k++){g.moveTo(1.2-k*.75,.25);g.lineTo(.75-k*.8,1.0+k*.09);}g.stroke();
  faunaOval(g,edge,8.2,-1.13,.32,.23);faunaOval(g,edge,8.2,-.27,.32,.23);
  // A tiny crossed eye, not an oversized symbol.
  faunaOval(g,'#211810',4.12,-.12,.42,.38);
  g.save();g.strokeStyle='rgba(229,205,175,.86)';g.lineWidth=.14;g.lineCap='round';g.beginPath();
  g.moveTo(3.91,-.33);g.lineTo(4.33,.09);g.moveTo(4.33,-.33);g.lineTo(3.91,.09);g.stroke();g.restore();
}
function drawSpiderDead(g,c){
  const large=c.max>=10,base=large?'#8b7043':'#614638';
  g.save();g.rotate(-.12);g.lineCap='round';g.lineJoin='round';
  for(const side of [-1,1])for(let k=0;k<4;k++){
    const x=-1.5+k*.8,y=side*.65;g.strokeStyle='#382820';g.lineWidth=.55;g.beginPath();g.moveTo(x,y);g.lineTo(x-1.8,side*(2.5+k*.18)-1);g.lineTo(x+.6,side*(1.2+k*.12)-2);g.stroke();
  }
  faunaOval(g,'#37271f',-2.4,-.7,2.7,2.25);faunaOval(g,base,-2.5,-.8,2.35,1.95);
  if(large)for(let k=0;k<3;k++)faunaOval(g,'#d7ae57',-3.5+k*.8,-1.15,.32,.27);
  faunaOval(g,'#69503f',.6,-.4,1.65,1.35);faunaOval(g,'#36271f',1.65,.15,.95,.78);drawDeadEye(g,1.9,-.05,.48);g.restore();
}
function carcassVisualPosition(c){
  const s=carcassDrawScale(c),falling=c.state==='falling',phase=c.t*2.4+c.seed;
  return {x:c.x*CS+CS/2+(falling&&c.kind==='borboleta'?Math.sin(phase)*7*Math.min(1,c.drop/14):0),y:world.top[c.x]*CS-(c.kind==='borboleta'?1.25:1.5)*s-(falling?c.drop:0),s,falling,phase};
}
function carcassVisualAngle(c,p){
  return p.falling?(c.kind==='borboleta'?.34*Math.sin(p.phase*.7)+.24:.22):c.kind==='borboleta'?.04:.08;
}
function drawCarcass(g,c,t,tint=0){
  const {x,y,s,falling,phase}=carcassVisualPosition(c);
  g.save();g.globalAlpha*=c.state==='fading'?Math.max(0,c.fade):1;g.translate(x,y);
  g.rotate(carcassVisualAngle(c,{falling,phase}));g.scale(s,s);
  paintDeadTint(g,tint,b=>{b.save();clipCarcassPieces(b,c);if(c.kind==='borboleta')drawButterflyDeadProfile(b,c);else if(c.kind==='spider')drawSpiderDead(b,c);else if(typeof ECO!=='undefined'&&ECO.drawHopperDead)ECO.drawHopperDead(b,c.kind==='grilo'?'grilo':'gafanhoto',c.seed||0);b.restore();});g.restore();
}

// miniatura para o cartão de inspeção
const antPortraitLayouts=new Map();
function antPortraitLayout(type){
  if(antPortraitLayouts.has(type))return antPortraitLayouts.get(type);
  // Mede uma vez a silhueta completa de cada casta, incluindo antenas e extremos das passadas.
  const c=makeCanvas(192,192),g=c.getContext('2d',{willReadFrequently:true}),origin=96,scale=5;
  for(let i=0;i<8;i++)drawAnt(g,origin,origin,0,scale,i*TAU/8,true,null,type,i*.17,{});
  drawAnt(g,origin,origin,0,scale,0,false,null,type,0,{sleep:true});
  const d=g.getImageData(0,0,c.width,c.height).data;
  let x0=c.width,y0=c.height,x1=-1,y1=-1;
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(d[(y*c.width+x)*4+3]>28){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
  let layout={x:0,y:-1,r:12};
  if(x1>=x0){const mx=(x0+x1)/2,my=(y0+y1)/2;layout={x:(mx-origin)/scale,y:(my-origin)/scale,r:Math.hypot(x1-x0+1,y1-y0+1)/(2*scale)};}
  antPortraitLayouts.set(type,layout);return layout;
}
function antThumb(canvas,a,descansou=false){
  const g=canvas.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,canvas.width,canvas.height);
  const cx=canvas.width/2,cy=canvas.height/2;
  g.fillStyle='#f0e2c2';g.beginPath();g.arc(cx,cy,Math.min(cx,cy),0,TAU);g.fill();
  const type=a.caste==='sol'?'soldier':a.caste==='queen'?'queen':a.caste==='bitu'?'bitu':a.caste==='ica'?'alate':'worker',layout=antPortraitLayout(type);
  const sc=Math.min(cx,cy)*.88/layout.r;
  const sleep=descansou||antSleeping(a);
  const moving=!sleep&&!!(a.moving||a.turning)&&!S.paused;
  drawAnt(g,cx-layout.x*sc,cy-layout.y*sc,0,sc,a.gait||0,moving,null,type,sleep?0:S.t,{sleep});
}

// mistura duas cores hex (usado nos tons sazonais)
const _mixCache = new Map();
function mixHex(a, b, t) {
  const key = a + b + Math.round(t * 20); let v = _mixCache.get(key); if (v) return v;
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16), q = Math.round(t * 20) / 20;
  const ch = s => Math.round(((pa >> s) & 255) * (1 - q) + ((pb >> s) & 255) * q);
  v = `rgb(${ch(16)},${ch(8)},${ch(0)})`; if (_mixCache.size < 400) _mixCache.set(key, v); return v;
}

// Estado exclusivamente visual, não serializado. Nove poses entre os dois perfis.
const visualYawStates=new WeakMap();
function visualYaw(entity,dir,time){
  const target=dir<0?Math.PI:0;let s=visualYawStates.get(entity);
  if(!s){s={q:target,t:time};visualYawStates.set(entity,s);return s.q;}
  const dt=clamp(time-s.t,0,.10);s.t=time;
  if(typeof S==='undefined'||!S.paused)s.q+=clamp(target-s.q,-dt*Math.PI/.26,dt*Math.PI/.26);
  return s.q;
}
/* Nove poses de giro do mesmo modelo anatômico (cache por casta). */
function drawAntTurnFrame(g,type,frame,carry,leafCol,gait=0,moving=false,morselPart=null,sleeping=false,fragmented=false,pitch=0){
  antModel(g,type,clamp(frame,0,8)*Math.PI/8,gait,moving,carry,0,{leafCol,morselPart,sleep:sleeping,fragmented,pitch});
}

// ---------- fauna miúda e retratos das fichas (mesma pintura vetorial) ----------
// Mosca forídea: tórax corcunda, olhos grandes, arista e asas com nervura costal marcada.
// Modelo 2,5D: x para a frente, y para baixo, d para o lado. q = giro (0 = de lado, voltada à direita),
// pitch = câmera um pouco acima. As asas são planos 3D que sobem e descem com o bater (flap 0..1).
function drawPhoridFly(g, flap, t, q = .45, pitch = .4) {
  const c=Math.cos(q),z=Math.sin(q),E=.17,cp=Math.cos(pitch),sp=Math.sin(pitch),EY=E*cp+sp;
  const P=(x,y,d)=>[x*c-d*z,y*cp+(d*c+x*z)*EY];
  const depth=(x,y,d)=>(d*c+x*z)*cp-y*sp;
  const sx=(rx,w)=>Math.sqrt(rx*rx*c*c+w*w*z*z),sy=(ry,rx,w)=>Math.hypot(ry*cp,Math.sqrt(w*w*c*c+rx*rx*z*z)*sp);
  const ell=(x,y,rx,ry,w,col)=>{const p=P(x,y,0);faunaOval(g,col,p[0],p[1],sx(rx,w),sy(ry,rx,w));};
  const mark=(cx0,cy0,rx,ry,w,x,d,r,col)=>{
    const u=1-((x-cx0)/rx)**2-(d/w)**2;if(u<=0)return;
    const y=cy0-ry*Math.sqrt(u)*.6,nx=(x-cx0)/(rx*rx),ny=(y-cy0)/(ry*ry),nd=d/(w*w),nl=Math.hypot(nx,ny,nd);
    const dot=(nx*z*cp-ny*sp+nd*c*cp)/nl;if(dot<.05)return;
    const p=P(x,y,d);faunaOval(g,col,p[0],p[1],r*(.5+.5*dot),r*(.5+.5*dot));
  };
  const items=[],add=(k,f)=>items.push([k,f]);
  g.lineCap='round';g.lineJoin='round';
  // Pernas penduradas no voo; as posteriores, longas e de fêmur largo (marca dos forídeos).
  for(const s of [-1,1])for(let k=0;k<3;k++){
    const x=.55-k*.42,sw=Math.sin(t*9+k+s)*.08,len=k===2?1.25:.95;
    const pts=[[x,.35,s*.28],[x-.25+sw,.35+len*.6,s*.5],[x-.6+sw,.35+len,s*.58]];
    add(depth(x,.9,s*.5),()=>{g.strokeStyle='#2f2721';g.lineWidth=k===2?.2:.15;g.beginPath();for(let i=0;i<3;i++){const p=P(...pts[i]);i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]);}g.stroke();});
  }
  // Asas: o desenho da asa num plano que gira em torno do eixo do corpo (elevação phi).
  const phi=-.35+flap*1.45,sn=Math.sin(phi),cs=Math.cos(phi);
  for(const s of [-1,1]){
    const W=(U,V)=>[.3-U,-.62-V*sn,s*(.28+V*cs)];
    add(depth(...W(1.3,1.1))+.05,()=>{
      const O=P(...W(0,0)),A=P(...W(1,0)),B=P(...W(0,1));
      const ax=A[0]-O[0],ay=A[1]-O[1],bx=B[0]-O[0],by=B[1]-O[1];
      if(Math.abs(ax*by-ay*bx)<.004)return;
      g.save();g.transform(ax,ay,bx,by,O[0],O[1]);
      const under=cs*sp-s*sn*c*cp<0;
      g.fillStyle=under?'rgba(214,224,222,.5)':'rgba(236,242,240,.62)';
      g.beginPath();g.moveTo(0,0);g.bezierCurveTo(1,1.2,2.8,1.5,3.4,.8);g.quadraticCurveTo(2.6,.1,0,0);g.fill();
      g.strokeStyle='rgba(70,58,46,.55)';g.lineWidth=.16/Math.max(.35,Math.sqrt(Math.abs(ax*by-ay*bx)));
      g.beginPath();g.moveTo(0,.05);g.quadraticCurveTo(1.2,1.05,2.1,1.25);g.stroke();
      g.restore();
    });
  }
  // Abdômen com faixas claras, tórax corcunda, cabeça pequena com olhos avermelhados e arista.
  add(depth(-1,0,0),()=>{ell(-1.0,.18,1.08,.62,.6,'#2c241e');
    for(const x of [-.6,-1.05,-1.5])mark(-1.0,.18,1.08,.62,.6,x,0,.2,'rgba(176,140,96,.5)');});
  add(depth(.15,-.4,0),()=>{ell(.15,-.2,.82,.74,.66,'#4a3c30');mark(.15,-.2,.82,.74,.66,0,0,.3,'rgba(196,160,112,.5)');});
  add(depth(.95,-.2,0)+.02,()=>{ell(.95,.12,.48,.45,.46,'#28201b');
    for(const s of [-1,1]){const d=s*.26,p=P(1.05,.02,d),v=s*c*cp+z*cp*.6+sp*.4;if(v<-.15)continue;
      faunaOval(g,'#8f3f2a',p[0],p[1],.26*(.55+.45*Math.abs(c)),.33);faunaOval(g,'rgba(255,230,200,.7)',p[0]-.05,p[1]-.13,.08,.07);}
    g.strokeStyle='#3a2f27';g.lineWidth=.1;for(const s of [-1,1]){const p=P(1.3,-.2,s*.12),e=P(1.85,-.65,s*.25);g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(e[0],e[1]);g.stroke();}});
  items.sort((a,b)=>a[0]-b[0]);for(const it of items)it[1]();
}
// Funil de areia da formiga-leão, com as mandíbulas da larva no fundo.
function drawAntlionArt(g, t) {
  faunaOval(g, '#c9a874', 0, 6, 54, 24);
  faunaOval(g, '#b58f5e', 0, 7, 44, 18);
  faunaOval(g, '#9b7449', 0, 9, 31, 12);
  faunaOval(g, '#6f4f31', 0, 11, 16, 6.5);
  g.fillStyle = 'rgba(240,220,170,.75)'; for (let k = 0; k < 18; k++) { const a = k / 18 * TAU; ellipse(g, Math.cos(a) * (40 + hash1(k) * 10), 6 + Math.sin(a) * (17 + hash1(k * 3) * 5), 1.4, 1); g.fill(); }
  const o = Math.sin(t * 3) * 0.12;
  g.strokeStyle = '#3a2416'; g.lineWidth = 2.6; g.lineCap = 'round';
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 3, 11); g.quadraticCurveTo(s * (10 + o * 10), 3, s * (5 + o * 6), -3); g.stroke(); }
  faunaOval(g, '#5a3c26', 0, 12, 5, 3);
}
// Galho com casca, nós e brotos laterais.
function drawTwigArt(g) {
  g.lineCap = 'round';
  g.strokeStyle = '#4b3420'; g.lineWidth = 13; g.beginPath(); g.moveTo(-50, 22); g.quadraticCurveTo(0, 4, 52, -20); g.stroke();
  g.strokeStyle = '#7a5838'; g.lineWidth = 9; g.beginPath(); g.moveTo(-50, 20); g.quadraticCurveTo(0, 2, 52, -22); g.stroke();
  g.strokeStyle = 'rgba(196,160,112,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-44, 15); g.quadraticCurveTo(0, -1, 46, -24); g.stroke();
  g.strokeStyle = '#5d4128'; g.lineWidth = 5;
  g.beginPath(); g.moveTo(-10, 8); g.quadraticCurveTo(-14, -12, -4, -28); g.moveTo(22, -6); g.quadraticCurveTo(34, 4, 44, 2); g.stroke();
  faunaOval(g, '#3c2a1a', -24, 13, 3, 2); faunaOval(g, '#3c2a1a', 12, -2, 2.6, 1.8);
  g.save(); g.translate(-4, -28); g.rotate(-1.1); g.fillStyle = '#86774a'; leafShape(g, 14, 5, 0.4); g.fill(); g.restore();
  g.save(); g.translate(44, 2); g.rotate(0.2); g.fillStyle = '#9a8350'; leafShape(g, 11, 4, 0.6); g.fill(); g.restore();
}
// Resíduos do jardim: fungo velho, fragmentos de folha e grãos de terra.
function drawJunkArt(g) {
  faunaOval(g, 'rgba(60,40,20,.2)', 0, 24, 46, 9);
  const cols = ['#7c7258', '#968b6c', '#6b6149', '#a69a78'];
  for (let k = 0; k < 16; k++) { const x = (hash1(k * 7) - 0.5) * 70, y = 14 - hash1(k * 13) * 30 * (1 - Math.abs(x) / 50); faunaOval(g, cols[k % 4], x, y, 9 - hash1(k) * 3, 6 - hash1(k * 5) * 2, hash1(k * 3)); }
  for (let k = 0; k < 4; k++) { g.save(); g.translate((hash1(k * 17) - 0.5) * 50, -4 + hash1(k * 19) * 14); g.rotate(hash1(k * 23) * 3); g.fillStyle = '#8a7a45'; leafShape(g, 12, 4.5, 0.6); g.fill(); g.restore(); }
  for (let k = 0; k < 6; k++) faunaOval(g, 'rgba(240,232,210,.5)', (hash1(k * 29) - 0.5) * 50, -6 + hash1(k * 31) * 20, 2.2, 1.6);
}
// Água acumulada num túnel: corte do solo com lâmina d'água e ondulações.
function drawWaterArt(g, t) {
  g.fillStyle = '#7b4a2c'; g.beginPath(); g.roundRect(-58, -30, 116, 62, 18); g.fill();
  g.fillStyle = '#3d2416'; g.beginPath(); g.ellipse(0, 2, 46, 22, 0, 0, TAU); g.fill();
  g.save(); g.beginPath(); g.ellipse(0, 2, 46, 22, 0, 0, TAU); g.clip();
  g.fillStyle = '#5f97ad'; g.fillRect(-50, 4, 100, 30);
  g.strokeStyle = 'rgba(214,236,240,.8)'; g.lineWidth = 2;
  for (let k = 0; k < 2; k++) { g.beginPath(); for (let x = -46; x <= 46; x += 4) { const y = 6 + k * 8 + Math.sin(x * 0.15 + t * 2 + k) * 1.4; x === -46 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); }
  g.restore();
  faunaOval(g, 'rgba(255,255,255,.55)', -18, 8, 7, 1.4);
}
// Câmara em corte: cada tipo mostra o que guarda.
function drawChamberArt(g, kind, t) {
  g.fillStyle = '#8a5434'; g.beginPath(); g.roundRect(-62, -40, 124, 80, 22); g.fill();
  g.fillStyle = 'rgba(160,100,60,.5)'; for (let k = 0; k < 14; k++) { ellipse(g, (hash1(k * 3) - 0.5) * 112, (hash1(k * 5) - 0.5) * 70, 2.2, 1.6); g.fill(); }
  g.fillStyle = '#3f2617'; g.beginPath(); g.ellipse(0, 4, 48, 25, 0, 0, TAU); g.fill();
  g.fillStyle = '#56341f'; g.beginPath(); g.ellipse(0, 10, 44, 18, 0, 0, Math.PI); g.fill();
  if (kind === 'fungus') { for (let k = 0; k < 9; k++) faunaOval(g, k % 2 ? '#e9e4cf' : '#d7d1b5', -30 + k * 7.5, 14 - Math.sin(k) * 5, 9, 8); for (let k = 0; k < 6; k++) faunaOval(g, '#f6f2e4', -22 + k * 9, 9 - (k % 2) * 4, 2.4, 2.2); }
  else if (kind === 'egg') { for (let k = 0; k < 4; k++) drawBroodShape(g, k % 2 ? 'larva' : 'egg', -24 + k * 16, 14 - (k % 2) * 3, 2.1, t, false); }
  else if (kind === 'crown') { g.save(); g.translate(4, 18); g.scale(3.2, 3.2); antModel(g, 'queen', 0, 0, false, null, t, {}); g.restore(); }
  else if (kind === 'dig' || kind === 'junk') { for (let k = 0; k < 10; k++) faunaOval(g, k % 2 ? '#8b8063' : '#a1946f', -28 + k * 6, 16 - (k % 3) * 4, 5, 3.5); }
}
