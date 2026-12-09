'use strict';
// ============================================================
//  COMO JOGAR — carrossel ilustrado (cenas animadas com a arte do jogo)
// ============================================================
const HOW_ICON = {
  crown: '<path d="M3 18h18M4 8l4 4 4-7 4 7 4-4-2 10H6z"/>',
  fungus: '<path d="M4 13a8 6 0 0 1 16 0z"/><path d="M10 13v5q0 1 1 1h2q1 0 1-1v-5"/>',
  egg: '<path d="M12 3c4 0 7 6 7 10a7 7 0 0 1-14 0c0-4 3-10 7-10z"/>',
  alert: '<path d="M12 3 2 20h20z"/><path d="M12 9v5M12 17h.01"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/>',
  bird: '<path d="M3 12c4 0 6-4 10-4 3 0 5 2 8 1-2 3-4 4-7 4l-3 5-1-4c-3 0-5-1-7-2z"/>',
  mouse: '<rect x="7" y="3" width="10" height="18" rx="5"/><path d="M12 7v3"/>',
  touch: '<path d="M9 11V5a2 2 0 0 1 4 0v6m0-1a2 2 0 0 1 4 0v4a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-3l-2-3a1.5 1.5 0 0 1 2.4-1.8L9 15"/>',
  key: '<rect x="3" y="7" width="18" height="11" rx="2"/><path d="M7 11h.01M11 11h.01M15 11h.01M8 14h8"/>',
  cycle: '<path d="M20 12a8 8 0 1 1-3-6.3M20 4v5h-5"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  drop: '<path d="M12 3c-3 5-7 9-7 13a7 7 0 0 0 14 0c0-4-4-8-7-13z"/>',
  leaf: '<path d="M20 4C10 4 4 9 5 15c1 6 8 6 12 0 2-3 3-7 3-11Z"/><path d="M4 20 15 9"/>',
  dig: '<path d="m14 4 6 6M17 7 8 16m-2-3-3 5 3 3 5-3Z"/>',
  room: '<path d="M4 20V9a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v11H4Z"/><path d="M9 20v-7h6v7"/>',
  fill: '<path d="m4 14 8-9 8 9-8 7-8-7Z"/><path d="M5 14h14M20 5v4m-2-2h4"/>',
  water: '<path d="M12 3c-3 5-7 9-7 13a7 7 0 0 0 14 0c0-4-4-8-7-13Z"/><path d="M8 16a4 4 0 0 0 4 4"/>',
  plant: '<path d="M12 21v-9M12 14C5 14 4 9 4 5c5 0 8 2 8 7m0 3c0-6 3-9 8-9 0 5-3 9-8 9M7 21h10"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  star: '<path d="m12 3 2.8 5.7 6.3.9-4.5 4.4 1.1 6.2-5.7-2.9-5.7 2.9 1.1-6.2-4.5-4.4 6.3-.9Z"/>',
  howto: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 2.8c-.7.4-1 1-1 2M12 17h.01"/>',
};
const hsvg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${HOW_ICON[k] || ICON[k] || ''}</svg>`;

// ---------- peças de cenário ----------
function hwSky(g, W, gy) {
  const s = g.createLinearGradient(0, 0, 0, gy); s.addColorStop(0, '#b9d6e3'); s.addColorStop(1, '#f2e8c8');
  g.fillStyle = s; g.fillRect(0, 0, W, gy);
  g.fillStyle = '#a9c09a'; g.beginPath(); g.moveTo(0, gy); for (let x = 0; x <= W; x += 10) g.lineTo(x, gy - 18 - 10 * Math.sin(x * 0.02)); g.lineTo(W, gy); g.fill();
}
function hwSoil(g, W, H, gy) {
  for (let y = gy; y < H; y += 2) { g.fillStyle = rgb(soilColorAt((y - gy) * 6)); g.fillRect(0, y, W, 2); }
  for (let k = 0; k < 70; k++) { g.fillStyle = k % 2 ? 'rgba(255,220,170,.18)' : 'rgba(40,16,6,.22)'; ellipse(g, hash1(k * 7) * W, gy + 6 + hash1(k * 13) * (H - gy), 1 + hash1(k) * 2.5, 0.8 + hash1(k * 3) * 1.4); g.fill(); }
  g.fillStyle = '#7fa548'; g.fillRect(0, gy - 3, W, 4);
  g.strokeStyle = '#6f9a3c'; g.lineWidth = 1.2;
  for (let x = 2; x < W; x += 5) { const h = 4 + hash1(x) * 7; g.beginPath(); g.moveTo(x, gy); g.quadraticCurveTo(x + 1, gy - h * 0.6, x + (hash1(x * 3) - 0.5) * 4, gy - h); g.stroke(); }
}
function hwTunnel(g, pts, w) {
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = 'rgba(30,12,4,.35)'; g.lineWidth = w + 3; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y + 1.5) : g.moveTo(x, y + 1.5)); g.stroke();
  g.strokeStyle = '#5a3420'; g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
}
function hwRoom(g, x, y, rx, ry, tint) {
  g.fillStyle = 'rgba(30,12,4,.35)'; ellipse(g, x, y + 2, rx + 2, ry + 2); g.fill();
  g.fillStyle = '#5a3420'; ellipse(g, x, y, rx, ry); g.fill();
  if (tint) { g.fillStyle = tint; ellipse(g, x, y, rx, ry); g.fill(); }
}
function hwLabel(g, x, y, text) {
  g.font = '700 10px "Trebuchet MS", sans-serif'; const w = g.measureText(text).width + 12;
  g.fillStyle = 'rgba(251,245,228,.92)'; g.beginPath(); g.roundRect(x - w / 2, y - 9, w, 16, 8); g.fill();
  g.fillStyle = '#3a2616'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y);
}
function hwArrow(g, x0, x1, y, t) {
  g.strokeStyle = 'rgba(181,83,44,.75)'; g.lineWidth = 2; g.setLineDash([4, 4]); g.lineDashOffset = -t * 20;
  g.beginPath(); g.moveTo(x0, y); g.lineTo(x1 - 6, y); g.stroke(); g.setLineDash([]);
  g.fillStyle = 'rgba(181,83,44,.85)'; g.beginPath(); g.moveTo(x1, y); g.lineTo(x1 - 7, y - 4); g.lineTo(x1 - 7, y + 4); g.closePath(); g.fill();
}
function hwFungus(g, x, y, s) { if (ART.fungus) g.drawImage(ART.fungus[0], x - s / 2, y - s * 0.6, s, s); }
// drawAnt desenha de perfil olhando para a direita: para andar à esquerda, espelha.
function hwAnt(g, x, y, h, size, gait, moving, carry, type, t, opts) {
  // drawAnt já orienta a cabeça e corrige o lado vertical; não espelhar duas vezes.
  // No modelo a fase positiva leva as patas apoiadas para a frente; inverta a fase no guia.
  drawAnt(g, x, y, h, size, moving ? -gait : gait, moving, carry, type, t, opts);
}
// Gesto de pinça: mão estilizada com palma, articulações e dedos recolhidos.
function hwPinca(g, x, y, t) {
  g.save(); g.translate(x, y);
  const linha = '#49301f', pele = '#986343', sombra = '#825136', luz = '#ad7854', papel = '#fffaf0';
  const p = matchMedia('(prefers-reduced-motion: reduce)').matches ? .5 : .5 - .5 * Math.cos(t * Math.PI);
  g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 2;
  g.fillStyle = 'rgba(60,35,15,.12)'; g.beginPath(); g.roundRect(-37,-53,65,116,10); g.fill();
  g.fillStyle = papel; g.strokeStyle = linha; g.beginPath(); g.roundRect(-40,-57,65,116,10); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(-16,-50); g.lineTo(0,-50); g.moveTo(-40,47); g.lineTo(25,47); g.stroke();

  // A palma e os três dedos recolhidos formam uma silhueta contínua.
  // Indicador e polegar giram sobre suas articulações, sem esticar.
  const rot = (cx,cy,a) => (u,v) => [cx+(u-cx)*Math.cos(a)-(v-cy)*Math.sin(a),cy+(u-cx)*Math.sin(a)+(v-cy)*Math.cos(a)];
  const I = rot(25,0,-.20*p), T = rot(12,34,.22*p);
  const C = (f,a,b,c,d,e,h) => g.bezierCurveTo(...f(a,b),...f(c,d),...f(e,h));
  const contour = () => {
    g.beginPath(); g.moveTo(59,66);
    g.bezierCurveTo(54,55,60,48,61,37);
    // Três nós arredondados, em alturas diferentes, dos dedos flexionados.
    g.bezierCurveTo(63,28,60,22,55,22);
    g.bezierCurveTo(57,15,53,9,47,10);
    g.bezierCurveTo(47,2,41,-3,34,1);
    g.bezierCurveTo(31,-3,28,-4,25,0);
    // Indicador: junta proximal larga, dobra suave na junta média e ponta curta.
    C(I,20,-8,17,-15,10,-20);
    C(I,5,-23,1,-23,-4,-29);
    C(I,-8,-34,-15,-34,-16,-28);
    C(I,-17,-24,-13,-20,-9,-17);
    C(I,-5,-14,-1,-13,2,-9);
    C(I,7,-3,8,5,15,11);
    // Espaço entre polegar e indicador; arco da primeira comissura.
    g.bezierCurveTo(22,19,20,28,12,34);
    // Polegar com base carnuda e uma dobra próxima à ponta.
    C(T,5,32,2,27,-4,25);
    C(T,-9,23,-16,23,-21,24);
    C(T,-28,25,-29,31,-24,35);
    C(T,-19,39,-11,38,-6,40);
    C(T,2,45,9,48,16,49);
    g.bezierCurveTo(25,53,27,60,26,66);
    g.lineTo(59,66); g.closePath();
  };
  g.fillStyle=pele; g.strokeStyle=linha; g.lineWidth=2;
  contour(); g.fill(); g.stroke();

  // Volume discreto da palma, sem um contorno extra artificial.
  g.fillStyle=sombra; g.beginPath();
  g.moveTo(51,29); g.bezierCurveTo(59,37,49,49,48,63);
  g.lineTo(56,64); g.bezierCurveTo(52,53,58,46,59,37);
  g.bezierCurveTo(59,33,56,30,51,29); g.fill();
  g.fillStyle=luz; g.beginPath();
  g.moveTo(17,37); g.bezierCurveTo(25,29,32,31,34,40);
  g.bezierCurveTo(37,49,30,53,23,49); g.bezierCurveTo(19,47,17,42,17,37); g.fill();

  // Dobras dos três dedos recolhidos: arcos separados, não tubos paralelos.
  g.strokeStyle=linha; g.lineWidth=1.35; g.beginPath();
  g.moveTo(34,2); g.bezierCurveTo(39,7,42,13,39,17); g.bezierCurveTo(36,21,30,19,28,15);
  g.moveTo(47,10); g.bezierCurveTo(50,15,50,21,46,24); g.bezierCurveTo(43,27,39,24,38,22);
  g.moveTo(55,22); g.bezierCurveTo(57,27,55,32,51,34); g.bezierCurveTo(48,35,45,33,44,31);
  g.moveTo(25,39); g.quadraticCurveTo(34,45,30,53);
  g.moveTo(31,59); g.quadraticCurveTo(41,56,50,59);
  g.stroke();

  // Vincos das articulações e unhas acompanham cada dedo em rotação rígida.
  g.lineWidth=1.2; g.beginPath();
  g.moveTo(...I(5,-17)); g.quadraticCurveTo(...I(3,-13),...I(0,-13));
  g.moveTo(...I(17,-5)); g.quadraticCurveTo(...I(14,-1),...I(11,0));
  g.moveTo(...T(-7,27)); g.quadraticCurveTo(...T(-9,31),...T(-8,35));
  g.stroke();
  g.fillStyle=luz;
  g.beginPath(); g.moveTo(...I(-13,-28));
  C(I,-10,-30,-7,-27,-5,-24); C(I,-7,-21,-10,-22,-12,-24);
  g.closePath(); g.fill();
  g.beginPath(); g.moveTo(...T(-23,27));
  C(T,-20,25,-17,26,-15,29); C(T,-17,32,-21,32,-23,30);
  g.closePath(); g.fill();

  // Seta de pinça permanece no espaço livre do visor.
  const [ix,iy]=I(-16,-27), [tx,ty]=T(-26,29);
  const ax0=tx-7,ay0=ty-8,ax1=ix-8,ay1=iy+9,ang=Math.atan2(ay1-ay0,ax1-ax0);
  g.strokeStyle='#b5532c';g.lineWidth=1.9;g.beginPath();g.moveTo(ax0,ay0);g.lineTo(ax1,ay1);g.stroke();
  for(const [px,py,d] of [[ax1,ay1,ang],[ax0,ay0,ang+Math.PI]]) {
    g.beginPath();g.moveTo(px-Math.cos(d-.6)*5,py-Math.sin(d-.6)*5);g.lineTo(px,py);g.lineTo(px-Math.cos(d+.6)*5,py-Math.sin(d+.6)*5);g.stroke();
  }
  g.restore();
}

// Ampulheta com tampas de madeira, vidro e areia caindo (p = quanto já escorreu).
function hwAmpulheta(g, x, y, s, p) {
  g.save(); g.translate(x, y); g.scale(s, s);
  const vidro = () => { g.beginPath(); g.moveTo(-6, -8); g.lineTo(6, -8); g.bezierCurveTo(6, -3, 1.4, -2, 1.1, 0); g.bezierCurveTo(1.4, 2, 6, 3, 6, 8); g.lineTo(-6, 8); g.bezierCurveTo(-6, 3, -1.4, 2, -1.1, 0); g.bezierCurveTo(-1.4, -2, -6, -3, -6, -8); g.closePath(); };
  g.fillStyle = 'rgba(40,20,5,.18)'; g.beginPath(); g.ellipse(.6, 11.6, 9, 1.8, 0, 0, Math.PI * 2); g.fill();
  vidro(); g.fillStyle = 'rgba(225,240,250,.55)'; g.fill();
  g.save(); vidro(); g.clip();
  const areia = '#e2a33a', topo = -8 + 1.4 + p * 6.4;
  g.fillStyle = areia; g.beginPath(); g.moveTo(-6, topo); g.quadraticCurveTo(0, topo + 1.6, 6, topo); g.lineTo(6, 0); g.lineTo(-6, 0); g.closePath(); if (p < .98) g.fill();
  const alt = 1 + p * 6; g.beginPath(); g.moveTo(-6, 8); g.lineTo(-6, 8 - alt * .45); g.quadraticCurveTo(0, 8 - alt * 1.25, 6, 8 - alt * .45); g.lineTo(6, 8); g.closePath(); g.fill();
  if (p < .98) { g.strokeStyle = areia; g.lineWidth = .9; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 8 - alt * .9); g.stroke(); }
  g.restore();
  vidro(); g.strokeStyle = 'rgba(90,60,30,.75)'; g.lineWidth = .8; g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = .7; g.beginPath(); g.moveTo(-4.4, -6.6); g.quadraticCurveTo(-4.2, -3.6, -1.8, -1.6); g.stroke();
  for (const sx of [-1, 1]) { g.fillStyle = '#8a5a2e'; g.fillRect(sx * 7.4 - .8, -8.4, 1.6, 16.8); }
  for (const sy of [-1, 1]) { const gr = g.createLinearGradient(0, sy * 9.6 - 1.6, 0, sy * 9.6 + 1.6); gr.addColorStop(0, '#b07a42'); gr.addColorStop(1, '#6d4220'); g.fillStyle = gr; g.beginPath(); g.roundRect(-9.2, sy * 9.6 - 1.7, 18.4, 3.4, 1.6); g.fill(); }
  g.restore();
}
const walkX = (t, x0, x1, speed) => { const L = x1 - x0, p = (t * speed) % (2 * L); return p < L ? [x0 + p, 0] : [x1 - (p - L), Math.PI]; };

// ---------- páginas ----------
const HOW_PAGES = [
  {
    title: 'Bem-vindo ao seu formigueiro',
    lead: 'Você cuida de uma colônia de saúvas: as formigas que cortam folhas para cultivar o próprio alimento.',
    tips: [['crown', 'A <b>rainha</b> vive lá no fundo e põe todos os ovos.'], ['leaf', 'As <b>cortadeiras</b> sobem nas plantas e trazem pedaços de folha.'], ['fungus', 'As folhas são substrato para o <b>fungo</b>, a principal base alimentar da colônia.']],
    draw(g, W, H, t) {
      const gy = 58; hwSky(g, W, gy); hwSoil(g, W, H, gy);
      hwTunnel(g, [[210, gy], [205, 95], [160, 118], [120, 122]], 14); hwTunnel(g, [[205, 95], [280, 112]], 12);
      hwRoom(g, 110, 124, 34, 15); hwRoom(g, 300, 116, 34, 15, 'rgba(236,236,214,.15)');
      for (let k = 0; k < 6; k++) hwFungus(g, 280 + k * 8, 121, 16);
      hwAnt(g, 112, 124, 0, 2.4, 0, false, null, 'queen', t, {});
      for (let k = 0; k < 4; k++) drawBroodShape(g, 'egg', 132 + k * 6, 128, 1.1, t);
      const [x, a] = walkX(t, 30, 390, 28); hwAnt(g, x, gy - 4, a, 2.1, t * 14, true, a ? 'leaf' : null, 'worker', t, { leafCol: '#6f9a3c' });
      hwLabel(g, 110, 100, 'rainha'); hwLabel(g, 300, 92, 'jardim de fungo');
    },
  },
  {
    title: 'O ciclo da comida',
    lead: 'Tudo gira em torno do jardim de fungo. Mais folhas → mais fungo → mais formigas.',
    tips: [['leaf', '<b>Folha</b> cortada vai para o jardim.'], ['fungus', 'As <b>jardineiras</b> picam a folha e o fungo cresce.'], ['egg', 'As <b>babás</b> levam fungo às larvas, que viram formigas novas.']],
    draw(g, W, H, t) {
      g.fillStyle = '#f3e6c4'; g.fillRect(0, 0, W, H);
      const y = 78, xs = [40, 125, 210, 295, 380];
      g.save(); g.translate(xs[0], y); g.rotate(-0.4 + Math.sin(t * 2) * 0.1); g.fillStyle = '#6f9a3c'; leafShape(g, 30, 13, 0); g.fill(); g.restore();
      hwAnt(g, xs[1] - 6, y + 12, 0, 2.8, t * 12, true, 'leaf', 'worker', t, { leafCol: '#83a947' });
      for (let k = 0; k < 5; k++) hwFungus(g, xs[2] - 18 + k * 9, y + 14 - (k % 2) * 6, 32 + (k % 2) * 8);
      drawBroodShape(g, 'larva', xs[3], y + 4, 4.2, t, false);
      hwAnt(g, xs[4] - 4, y + 12, 0, 2.6, t * 10, true, null, 'worker', t, {});
      for (let k = 0; k < 4; k++) hwArrow(g, xs[k] + 24, xs[k + 1] - 22, y, t);
      ['folha', 'cortadeira', 'fungo', 'larva', 'formiga nova'].forEach((s, k) => hwLabel(g, xs[k], y + 46, s));
    },
  },
  {
    title: 'Cave e organize o ninho',
    lead: 'Você desenha, as formigas executam. Elas cavam e levam a terra para fora, formando o monte.',
    tips: [['dig', '<b>Cavar</b>: desenhe túneis na terra (pincel fino ou largo).'], ['room', '<b>Câmara</b>: pinte jardim, berçário, câmara real ou lixeira.'], ['fill', '<b>Aterrar</b>: fecha túneis e cancela planos.']],
    draw(g, W, H, t) {
      const gy = 46; hwSky(g, W, gy); hwSoil(g, W, H, gy);
      g.fillStyle = '#b8603a'; g.beginPath(); g.moveTo(150, gy); g.quadraticCurveTo(170, gy - 24, 192, gy); g.fill();
      hwTunnel(g, [[200, gy], [200, 80], [140, 100]], 13); hwTunnel(g, [[200, 80], [270, 96]], 12);
      hwRoom(g, 100, 108, 34, 14, 'rgba(238,170,160,.35)'); hwRoom(g, 300, 104, 32, 14, 'rgba(236,236,214,.35)');
      // plano pontilhado sendo cavado
      const prog = (t * 0.25) % 1;
      g.fillStyle = 'rgba(255,240,200,.75)'; for (let k = 0; k < 14; k++) { const x = 300 + k * 7, y = 118 + k * 1.8; if (k / 14 > prog) { ellipse(g, x, y, 1.6, 1.6); g.fill(); } }
      hwTunnel(g, [[300, 116], [300 + 98 * prog, 116 + 25 * prog]], 11);
      hwAnt(g, 300 + 98 * prog, 116 + 25 * prog, 0.25, 1.5, t * 16, true, 'soil', 'worker', t, { chew: true });
      for (let k = 0; k < 3; k++) drawBroodShape(g, 'larva', 88 + k * 12, 112, 1.3, t);
      hwLabel(g, 100, 84, 'berçário'); hwLabel(g, 300, 82, 'jardim'); hwLabel(g, 366, 150, 'túnel planejado');
    },
  },
  {
    title: 'Dê uma ajuda lá de cima',
    lead: 'Use as ferramentas da superfície. Elas recarregam com o tempo: o ícone vai enchendo até ficar pronto.',
    tips: [['leaf', '<b>Folhas</b>: deixa um monte de folhas perto do ninho.'], ['water', '<b>Regar</b>: chuvinha que deixa o solo úmido (o fungo agradece).'], ['plant', '<b>Plantar</b>: uma muda que vira arbusto cheio de folhas.']],
    draw(g, W, H, t) {
      const gy = 120; hwSky(g, W, gy); hwSoil(g, W, H, gy);
      // folhas caindo
      for (let k = 0; k < 6; k++) { const ph = (t * 0.35 + k / 6) % 1, x = 70 + (hash1(k) - 0.5) * 50 + Math.sin(t * 3 + k) * 8, y = 10 + ph * (gy - 14); g.save(); g.translate(x, y); g.rotate(t * 2 + k); g.fillStyle = LEAF_COLS[k % 5]; leafShape(g, 12, 5, 0); g.fill(); g.restore(); }
      for (let k = 0; k < 5; k++) { g.save(); g.translate(58 + k * 6, gy - 2 - (k % 2) * 2); g.rotate(k); g.fillStyle = LEAF_COLS[k % 5]; leafShape(g, 11, 4.5, 0); g.fill(); g.restore(); }
      // chuvinha localizada
      g.strokeStyle = 'rgba(90,150,210,.8)'; g.lineWidth = 1.4;
      for (let k = 0; k < 16; k++) { const ph = (t * 1.6 + hash1(k * 7)) % 1, x = 210 + (hash1(k * 3) - 0.5) * 60, y = 18 + ph * (gy - 24); g.beginPath(); g.moveTo(x, y); g.lineTo(x - 1, y + 6); g.stroke(); }
      // muda crescendo
      const gr = (t * 0.3) % 1, h = 8 + gr * 40;
      g.strokeStyle = '#4f7d2f'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(350, gy); g.quadraticCurveTo(354, gy - h / 2, 350, gy - h); g.stroke();
      for (let k = 0; k < Math.floor(gr * 6); k++) { g.save(); g.translate(350, gy - 8 - k * 6); g.rotate(k % 2 ? -0.6 : -2.5); g.fillStyle = LEAF_COLS[k % 5]; leafShape(g, 12, 5, 0); g.fill(); g.restore(); }
      hwLabel(g, 70, 140, 'Folhas'); hwLabel(g, 210, 140, 'Regar'); hwLabel(g, 350, 140, 'Plantar');
    },
  },
  {
    title: 'Fique de olho nos perigos',
    lead: 'A colônia se vira sozinha, mas às vezes precisa de você.',
    tips: [['drop', '<b>Chuva</b> entra pelos olheiros e escorre para o fundo: deixe a cria acima de um "poço".'], ['shield', '<b>Formigas-de-correição</b> querem roubar a cria: toque nelas para chamar os soldados.'], ['bird', '<b>Bem-te-vis</b> caçam cortadeiras: toque no pássaro para espantar.']],
    draw(g, W, H, t) {
      const gy = 80; hwSky(g, W, gy); hwSoil(g, W, H, gy);
      hwTunnel(g, [[70, gy], [70, 130]], 13); g.fillStyle = 'rgba(80,140,190,.75)'; g.fillRect(64, 130 - 12 - Math.sin(t) * 3, 12, 18);
      g.strokeStyle = 'rgba(90,150,210,.8)'; g.lineWidth = 1.3; for (let k = 0; k < 10; k++) { const ph = (t * 1.7 + hash1(k)) % 1, x = 40 + hash1(k * 5) * 60, y = 6 + ph * (gy - 10); g.beginPath(); g.moveTo(x, y); g.lineTo(x - 1, y + 5); g.stroke(); }
      const [ax, heading] = walkX(t, 150, 250, 22);
      hwAnt(g, ax, gy - 3, heading, 1.5, t * 15, true, null, 'army', t, {});
      g.strokeStyle = 'rgba(220,40,30,.9)'; g.lineWidth = 1.6; g.beginPath(); g.arc(ax, gy - 5, 12 + Math.sin(t * 8) * 2, 0, TAU); g.stroke();
      hwAnt(g, ax - 34, gy - 3, heading, 2.1, t * 18, true, null, 'soldier', t, {});
      g.fillStyle = '#d6332a'; g.font = 'bold 14px Georgia, serif'; g.textAlign = 'center'; g.fillText('!', ax - 34, gy - 22);
      drawBird(g, { x: 345, y: gy, dir: -1, state: 'peck', t: t }, t);
      hwLabel(g, 70, 150, 'chuva'); hwLabel(g, 200, 150, 'correição'); hwLabel(g, 345, 150, 'bem-te-vi');
    },
  },
  {
    title: 'O tempo da colônia',
    lead: 'O formigueiro tem o próprio calendário. No modo normal, ele avança com o jogo aberto e sem pausa. No Modo Observação, ele também vive o tempo em que você esteve fora.',
    tips: [['cycle', 'Um <b>dia da colônia</b> dura cerca de 3 minutos na velocidade normal; em 2× ou 4× passa mais rápido.'], ['leaf', 'Cada <b>estação</b> tem 6 dias e um <b>ano</b> tem 24 dias: primavera, verão, outono e inverno.'], ['egg', 'Prazos do jogo, como crias e estações, aparecem em <b>dias e horas da colônia</b>. Sem pressa: pausar não faz perder nada.']],
    draw(g, W, H, t) {
      const gy = Math.round(H * .56), k = (t * .12) % 1, day = Math.sin(k * Math.PI * 2) > 0;
      const sky = g.createLinearGradient(0, 0, 0, gy); sky.addColorStop(0, day ? '#b9d6e3' : '#33385a'); sky.addColorStop(1, day ? '#f2e8c8' : '#6d6a86');
      g.fillStyle = sky; g.fillRect(0, 0, W, gy);
      // Sol e lua em lados opostos da órbita; o solo esconde quem está abaixo do horizonte.
      const ang = Math.PI + k * Math.PI * 2, rx = W * .36, ry = gy - 22;
      g.fillStyle = '#f3c552'; g.beginPath(); g.arc(W / 2 + Math.cos(ang) * rx, gy - 6 + Math.sin(ang) * ry, 13, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#f4efd9'; g.beginPath(); g.arc(W / 2 - Math.cos(ang) * rx, gy - 6 - Math.sin(ang) * ry, 11, 0, Math.PI * 2); g.fill();
      hwSoil(g, W, H, gy);
      const names = ['primavera', 'verão', 'outono', 'inverno'], cols = ['#8fbf62', '#e0b04a', '#c9773d', '#9fb8c8'];
      names.forEach((n, i) => { const x = W * (.14 + i * .24), on = Math.floor(t * .4) % 4 === i; g.fillStyle = on ? cols[i] : 'rgba(255,250,240,.55)'; g.beginPath(); g.roundRect(x - 38, H - 34, 76, 22, 11); g.fill(); g.fillStyle = on ? '#2f2416' : '#6e5640'; g.font = '700 11px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(n, x, H - 19); });
      const [x, a] = walkX(t, 40, 380, 24); hwAnt(g, x, gy - 4, a, 2, t * 14, true, a ? 'leaf' : null, 'worker', t, { leafCol: '#6f9a3c' });
      hwLabel(g, W / 2, gy + 16, '1 dia ≈ 3 min (1×)');
    },
  },
  {
    title: 'Modo Observação',
    lead: 'Quer só deixar o formigueiro existir? Ligue o Modo Observação no menu e acompanhe a colônia vivendo por conta própria.',
    tips: [['eye', 'A colônia <b>se cuida sozinha</b>: cava túneis, abre jardins, coleta folhas, cuida da cria e enfrenta o clima.'], ['cycle', 'Ao <b>voltar</b>, ela vive o tempo em que você esteve fora (até 3 dias da colônia) num <b>timelapse</b> rápido, com um resumo do que aconteceu.'], ['crown', 'Ao chegar ao <b>tamanho maduro</b> para o seu aparelho, a rainha repõe as perdas e o excedente parte nas revoadas.'], ['star', 'Marque formigas com a <b>estrelinha</b> e reviva tudo no <b>Álbum e diário</b>.']],
    draw(g, W, H, t) {
      // Dia e noite passando depressa: é o timelapse de quando você volta.
      const gy = Math.round(H * .48), k = (t * .35) % 1, luz = .5 + .5 * Math.sin(k * Math.PI * 2 - Math.PI / 2);
      const mix = (a, b) => a.map((v, i) => Math.round(v + (b[i] - v) * luz));
      const c1 = mix([44, 50, 84], [185, 214, 227]), c2 = mix([98, 94, 124], [242, 232, 200]);
      const sky = g.createLinearGradient(0, 0, 0, gy); sky.addColorStop(0, `rgb(${c1})`); sky.addColorStop(1, `rgb(${c2})`); g.fillStyle = sky; g.fillRect(0, 0, W, gy);
      const ang = Math.PI + k * Math.PI * 2, rx = W * .38, ry = gy - 18;
      g.fillStyle = '#f3c552'; g.beginPath(); g.arc(W / 2 + Math.cos(ang) * rx, gy - 4 + Math.sin(ang) * ry, 12, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#f4efd9'; g.beginPath(); g.arc(W / 2 - Math.cos(ang) * rx, gy - 4 - Math.sin(ang) * ry, 10, 0, Math.PI * 2); g.fill();
      if (luz < .35) for (let n = 0; n < 18; n++) { g.fillStyle = `rgba(255,250,220,${(.35 - luz) * 2.4})`; g.fillRect(hash1(n * 9) * W, hash1(n * 5) * gy * .8, 1.6, 1.6); }
      hwSoil(g, W, H, gy);
      g.fillStyle = '#b8603a'; g.beginPath(); g.moveTo(178, gy); g.quadraticCurveTo(200, gy - 20, 222, gy); g.fill();
      hwTunnel(g, [[200, gy], [200, gy + 30], [150, gy + 44]], 11); hwTunnel(g, [[200, gy + 30], [262, gy + 40]], 10);
      hwRoom(g, 132, gy + 48, 30, 13); hwRoom(g, 282, gy + 44, 30, 13, 'rgba(236,236,214,.35)');
      for (let n = 0; n < 5; n++) hwFungus(g, 268 + n * 7, gy + 48, 13);
      drawAnt(g, 132, gy + 48, 0, 1.6, 0, false, null, 'queen', t, {});
      for (let n = 0; n < 4; n++) { const [x, a] = walkX(t + n * 2.1, 20, 400, 70); hwAnt(g, x, gy - 3, a, 1.7, t * 26, true, a ? 'leaf' : null, 'worker', t, { leafCol: '#6f9a3c' }); }
      // Selo do timelapse
      const p = (t * .18) % 1; g.fillStyle = 'rgba(251,245,228,.94)'; g.beginPath(); g.roundRect(W - 132, 10, 120, 34, 17); g.fill();
      hwAmpulheta(g, W - 114, 27, 1, p);
      g.fillStyle = '#3a2616'; g.font = '700 11px "Trebuchet MS", sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('+' + (p * 3).toFixed(1).replace('.', ',') + ' dias', W - 98, 22);
      g.fillStyle = '#ecdcb9'; g.beginPath(); g.roundRect(W - 98, 31, 76, 5, 3); g.fill(); g.fillStyle = '#c98d17'; g.beginPath(); g.roundRect(W - 98, 31, 76 * p, 5, 3); g.fill();
      hwLabel(g, 132, gy + 24, 'rainha'); hwLabel(g, 282, gy + 22, 'jardim'); hwLabel(g, W / 2, H - 10, 'tudo segue sozinho');
    },
  },
  {
    title: 'Controles',
    lead: 'Tudo funciona com mouse ou com os dedos. O jogo salva sozinho a cada ação.',
    tips: [['mouse', '<b>Mouse:</b> arraste para mover, rodinha para zoom, botão direito move com qualquer ferramenta.'], ['touch', '<b>Toque:</b> um dedo pinta ou move; dois dedos movem e dão zoom.'], ['key', '<b>Teclado:</b> 1 a 7 trocam a ferramenta, espaço pausa, + e − dão zoom.']],
    draw(g, W, H, t) {
      g.fillStyle = '#f3e6c4'; g.fillRect(0, 0, W, H);
      // mouse
      g.save(); g.translate(90, 78);
      g.fillStyle = '#fffaf0'; g.strokeStyle = '#6e5640'; g.lineWidth = 2; g.beginPath(); g.roundRect(-22, -36, 44, 72, 22); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(0, -36); g.lineTo(0, -8); g.stroke();
      g.fillStyle = '#b5532c'; g.beginPath(); g.roundRect(-3, -26 + Math.sin(t * 4) * 3, 6, 12, 3); g.fill();
      g.restore();
      // celular com a mão dando zoom de pinça
      hwPinca(g, 190, 70, t);
      // teclas
      const keys = ['1', '2', '3', 'esp', '+', '−'];
      keys.forEach((k, i) => { const x = 300 + (i % 3) * 34, y = 52 + Math.floor(i / 3) * 34, pressed = Math.floor(t * 2) % keys.length === i;
        g.fillStyle = pressed ? '#e8c9a0' : '#fffaf0'; g.strokeStyle = '#6e5640'; g.lineWidth = 1.6; g.beginPath(); g.roundRect(x - 14, y - 13 + (pressed ? 2 : 0), 28, 26, 6); g.fill(); g.stroke();
        g.fillStyle = '#3a2616'; g.font = '700 11px "Trebuchet MS", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(k, x, y + (pressed ? 2 : 0)); });
      hwLabel(g, 90, 140, 'mouse'); hwLabel(g, 186, 140, 'toque'); hwLabel(g, 334, 140, 'teclado');
    },
  },
];

let howPage = 0, howRAF = 0;
// Como jogar em formato de livrinho: capa de couro, uma lição por página e a virada com som de papel.
function openHow(start) {
  const n = HOW_PAGES.length;
  const capa = `<div class="hbook-cover album-capa howto-capa"><span class="album-medalha"><img src="assets/album-medalha.webp" alt="" width="132" height="132" decoding="async" draggable="false"></span><strong class="album-ouro">Como jogar</strong><span class="album-nome album-ouro">Guia do formigueiro</span><small class="album-capa-info">${hsvg('cycle')} ${n} lições ilustradas</small><em>Deslize ou toque para abrir</em></div>`;
  const paginas = [capa, ...HOW_PAGES.map((p, i) => `<article class="howto-folha"><div class="howto-folha-arte"><canvas data-how="${i}" aria-hidden="true"></canvas></div>
    <span class="howto-step">Lição ${i + 1} de ${n}</span><h3 class="howto-title">${p.title}</h3><p class="howto-lead">${p.lead}</p>
    <ul class="howto-tips">${p.tips.map(([ic, txt]) => `<li><i class="howto-ic">${hsvg(ic)}</i><span>${txt}</span></li>`).join('')}</ul>
    ${i === n - 1 ? '<button type="button" class="primary howto-fim" data-how-fim>Vamos jogar!</button>' : ''}</article>`)];
  const livro = `<section class="hbook howto-livro" aria-label="Como jogar"><div class="hbook-stage" tabindex="0"></div><div class="hbook-nav"><button type="button" class="hbook-btn" data-dir="-1" aria-label="Página anterior"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button><span class="hbook-count" aria-live="polite"></span><button type="button" class="hbook-btn" data-dir="1" aria-label="Próxima página"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></button></div></section>`;
  openModal(`<div class="achievement-heading"><span class="achievement-badge">${hsvg('howto') || svg('howto')}</span><div><h2>Como jogar</h2><p class="small-note">Um guia rápido, uma lição por página.</p></div></div>${livro}`, () => {
    const sh = $('sheet'), stage = sh.querySelector('.hbook-stage');
    try { COLONY_HISTORY.openBook(paginas); } catch (e) { console.warn('Como jogar', e); }
    if (start > 0) setTimeout(() => stage.irPara?.(Math.min(n, start + 1)), 60);
    stage.addEventListener('click', e => { if (e.target.closest('[data-how-fim]')) { e.stopPropagation(); closeHow(); } });
    stage.addEventListener('pointerdown', e => { if (e.target.closest('[data-how-fim]')) e.stopPropagation(); }, true);
    stage.addEventListener('pointerup', e => { if (e.target.closest('[data-how-fim]')) e.stopPropagation(); }, true);
    // Anima as cenas das páginas visíveis (inclusive a que está virando).
    cancelAnimationFrame(howRAF);
    let lastHowFrame = -Infinity;
    const loop = (now) => {
      if (!stage.isConnected || $('modal').hidden) return;
      if (document.hidden || now - lastHowFrame < 31) { howRAF = requestAnimationFrame(loop); return; }
      lastHowFrame = now;
      const t = now / 1000;
      for (const cv of stage.querySelectorAll('canvas[data-how]')) {
        const w = cv.clientWidth; if (!w) continue;
        const dpr = Math.min(2, devicePixelRatio || 1), px = Math.round(w * dpr), py = Math.round(w * 160 / 420 * dpr);
        if (cv.width !== px || cv.height !== py) { cv.width = px; cv.height = py; }
        const g = cv.getContext('2d'); const k = px / 420; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, 420, 160);
        g.save(); try { HOW_PAGES[+cv.dataset.how].draw(g, 420, 160, t); } catch (_) { } g.restore();
      }
      howRAF = requestAnimationFrame(loop);
    };
    howRAF = requestAnimationFrame(loop);
  });
}
function closeHow() { cancelAnimationFrame(howRAF); closeModal(); }
addEventListener('keydown', e => {
  if ($('modal').hidden || !$('sheet').querySelector('.howto-livro')) return;
  const b = $('sheet').querySelector('.hbook-btn[data-dir="' + (e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0) + '"]');
  if (b && !b.disabled) b.click();
});
