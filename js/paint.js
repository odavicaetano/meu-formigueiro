'use strict';
// ============================================================
//  PINTURA: texturas procedurais com pinceladas (estilo guache)
// ============================================================
const ART = {};

// paleta de estratos do solo, por profundidade em px abaixo do chão
const STRATA = [
  [0, [74, 48, 30]],     // húmus
  [34, [112, 58, 34]],
  [120, [150, 70, 38]],  // latossolo vermelho
  [300, [176, 92, 48]],
  [520, [196, 128, 70]], // argila ocre
  [720, [180, 140, 100]],
  [900, [150, 130, 112]], // saprólito acinzentado
];
const STRATA_LUT = (() => {
  const lut = [];
  for (let d = 0; d <= 1100; d++) {
    let k = 0; while (k < STRATA.length - 2 && STRATA[k + 1][0] <= d) k++;
    const [d0, c0] = STRATA[k], [d1, c1] = STRATA[k + 1];
    lut.push(mixRGB(c0, c1, smooth(clamp((d - d0) / (d1 - d0), 0, 1))));
  }
  return lut;
})();
const soilColorAt = (d) => STRATA_LUT[clamp(d | 0, 0, 1100)];
const groundPx = x => world.top[clamp((x / CS) | 0, 0, GW - 1)] * CS;
// linha do chão suavizada entre os centros das colunas
function groundSmooth(x) {
  const u = x / CS - 0.5, c0 = clamp(Math.floor(u), 0, GW - 1), c1 = clamp(c0 + 1, 0, GW - 1), f = clamp(u - Math.floor(u), 0, 1);
  const t0 = world.top[c0], t1 = world.top[c1];
  if (Math.abs(t0 - t1) > 2) return (f < 0.5 ? t0 : t1) * CS;
  return lerp(t0, t1, smooth(f)) * CS;
}
const MOUND_RGB = [184, 96, 52];

// A pintura da terra original independe dos túneis e dos montes construídos.
function naturalGroundSmooth(x) {
  const u = clamp(x / CS - 0.5, 0, GW - 1);
  const a = Math.floor(u), b = Math.min(a + 1, GW - 1);
  return lerp(world.naturalTop[a] || SURF, world.naturalTop[b] || SURF, smooth(u - a)) * CS;
}
// Envoltória visual apoiada em terra sólida, jamais em células DUG expostas.
// Calculada só na faixa do repaint; não altera a grade nem os saves.
const MOUND_VIS_RADIUS = SURF - MOUND_LIMIT;
const MOUND_VIS_PAD = (MOUND_VIS_RADIUS + 3) * CS;
function moundBackgroundProfile(x0, x1) {
  const first = Math.max(0, Math.floor(x0 / CS) - 2);
  const last = Math.min(GW - 1, Math.ceil(x1 / CS) + 2);
  const lo = Math.max(0, first - MOUND_VIS_RADIUS);
  const hi = Math.min(GW - 1, last + MOUND_VIS_RADIUS);
  const solid = new Int16Array(hi - lo + 1);
  for (let x = lo; x <= hi; x++) {
    const natural = world.naturalTop[x] || SURF;
    let y = Math.max(0, world.top[x]);
    while (y < natural && !isSolidT(world.cell[idx(x, y)])) y++;
    solid[x - lo] = y < natural ? y : natural;
  }
  const profile = new Float32Array(last - first + 1);
  for (let x = first; x <= last; x++) {
    let top = world.naturalTop[x] || SURF;
    for (let j = Math.max(lo, x - MOUND_VIS_RADIUS); j <= Math.min(hi, x + MOUND_VIS_RADIUS); j++) {
      top = Math.min(top, solid[j - lo] + Math.abs(j - x));
    }
    profile[x - first] = top * CS;
  }
  return px => {
    const u = clamp(px / CS - 0.5 - first, 0, profile.length - 1);
    const a = Math.floor(u), b = Math.min(a + 1, profile.length - 1);
    return lerp(profile[a], profile[b], u - a);
  };
}

function initArt() {
  if(!ART.paper)ART.paper=buildPaper();
}
// Recursos estáticos, preparados em etapas sem tocar no estado da colônia.
function prepareArtBuffers(){
  if(ART.waterImg)return;
  ART.soil = makeCanvas(WW, WH); ART.inter = makeCanvas(512, 512);
  ART.mask = makeCanvas(WW, WH); // composição final por blocos, sem canvas do mundo inteiro
  // Buffers lidos por pixel (faixa da superfície) ficam na memória comum: ler deles não força
  // o celular a esperar a placa de vídeo, o que causava engasgos no Modo Observação.
  const cpu = { willReadFrequently: true };
  ART.sg = ART.soil.getContext('2d', cpu); ART.ig = ART.inter.getContext('2d', cpu);
  ART.mg = ART.mask.getContext('2d', cpu);
  // Se o navegador descartar um buffer durante uma sessão longa, a grade continua
  // intacta. Reconstruímos a arte assim que o contexto voltar.
  for(const c of [ART.soil,ART.mask,ART.inter]){
    c.addEventListener('contextrestored',()=>{ART.terrainRecovery=true;});
  }
  ART.grassTop = (MOUND_LIMIT - 10) * CS;
  ART.grass = makeCanvas(1, (SURF + 6) * CS - ART.grassTop); // só guarda a altura; a pintura fica nos blocos 2x
  ART.roomC = makeCanvas(GW, GH); ART.rg = ART.roomC.getContext('2d');
  ART.planC = makeCanvas(GW, GH); ART.pg = ART.planC.getContext('2d');
  ART.waterC = makeCanvas(GW, GH); ART.wg = ART.waterC.getContext('2d');
  ART.waterImg = ART.wg.createImageData(GW, GH); resetWaterIndex();
  ART.dirty = null;ART.dirtyBlocks=new Map();ART.surfPend=new Map();clearTerrainTiles();
}
function ensureGameArt(){
  prepareArtBuffers();
  if(!ART.hills)buildSkyArt();
  if(!ART.fungus)buildSprites();
}
let artWarmRunning=false;
function warmGameArt(){
  if(artWarmRunning||ART.waterImg&&ART.hills&&ART.fungus)return;
  artWarmRunning=true;
  const steps=[prepareArtBuffers,()=>{if(!ART.hills)buildSkyArt();},()=>{if(!ART.fungus)buildSprites();}];
  const schedule=fn=>{if(typeof requestIdleCallback==='function')requestIdleCallback(fn,{timeout:800});else requestAnimationFrame(()=>setTimeout(fn,0));};
  const next=()=>{if(!steps.length){artWarmRunning=false;return;}try{steps.shift()();}catch(e){artWarmRunning=false;return;}schedule(next);};
  schedule(next);
}

// ---------- solo ----------
function paintSoil() {
  const g = ART.sg;
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, WW, WH);
  // camada base por pixel com ondulação dos estratos
  const img = g.createImageData(WW, WH), d = img.data;
  const gTop = new Float32Array(WW);
  for (let x = 0; x < WW; x++) gTop[x] = naturalGroundSmooth(x);
  srand(world.seed * 7 + 3);
  const ph = [srr(0, 9), srr(0, 9), srr(0, 9)];
  const waveX = new Float32Array(WW);
  for (let x = 0; x < WW; x++) waveX[x] = 14 * Math.sin(x * 0.006 + ph[0]) + 7 * Math.sin(x * 0.019 + ph[1]) + 3 * Math.sin(x * 0.05 + ph[2]);
  for (let y = 0; y < WH; y++) {
    for (let x = 0; x < WW; x++) {
      const p = (y * WW + x) * 4;
      if (y < gTop[x]) { d[p + 3] = 0; continue; }
      const wave = waveX[x];
      const col = soilColorAt(y - SURF * CS + wave);
      const n = (hash1(x * 7349 + y * 1931) - 0.5) * 16 + (hash1(((x >> 2) * 131) ^ ((y >> 2) * 977)) - 0.5) * 12;
      d[p] = col[0] + n; d[p + 1] = col[1] + n * 0.8; d[p + 2] = col[2] + n * 0.6; d[p + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  // pinceladas horizontais de sedimento
  for (let k = 0; k < 22000; k++) {
    const x = srr(0, WW), y = srr(SURF * CS - 10, WH);
    const base = soilColorAt(y - SURF * CS + srr(-30, 30));
    const kk = srr(-30, 26);
    g.fillStyle = rgb(base, srr(0.08, 0.28), kk);
    ellipse(g, x, y, srr(3, 14), srr(1, 3.6), srr(-0.25, 0.25)); g.fill();
  }
  // grãos claros e escuros
  for (let k = 0; k < 9000; k++) {
    const x = srr(0, WW), y = srr(SURF * CS, WH);
    g.fillStyle = srnd() < 0.5 ? 'rgba(255,236,200,0.22)' : 'rgba(40,18,8,0.25)';
    ellipse(g, x, y, srr(0.6, 1.6), srr(0.5, 1.2)); g.fill();
  }
  // seixos
  for (let k = 0; k < 520; k++) {
    const x = srr(0, WW), y = srr(SURF * CS + 30, WH), r = srr(1.6, 5.5);
    const base = soilColorAt(y - SURF * CS);
    g.fillStyle = rgb(base, 0.9, -38); ellipse(g, x + 0.6, y + 0.9, r, r * 0.7, 0); g.fill();
    g.fillStyle = rgb(mixRGB(base, [205, 190, 170], 0.45), 0.95); ellipse(g, x, y, r, r * 0.7, 0); g.fill();
    g.fillStyle = 'rgba(255,250,235,0.45)'; ellipse(g, x - r * 0.3, y - r * 0.25, r * 0.4, r * 0.22, -0.4); g.fill();
  }
  // raízes perto da superfície
  g.lineCap = 'round';
  for (let k = 0; k < 70; k++) {
    let x = srr(0, WW), y = groundPx(x) + 2, a = Math.PI / 2 + srr(-0.5, 0.5), w = srr(0.8, 2.6);
    const len = srr(40, 200);
    g.strokeStyle = `rgba(${srr(40, 70) | 0},${srr(24, 40) | 0},${srr(12, 24) | 0},${srr(0.35, 0.65)})`;
    g.beginPath(); g.moveTo(x, y);
    for (let s = 0; s < len; s += 6) {
      a += srr(-0.35, 0.35); a = clamp(a, 0.4, Math.PI - 0.4);
      x += Math.cos(a) * 6; y += Math.sin(a) * 6; g.lineTo(x, y);
    }
    g.lineWidth = w; g.stroke();
  }
  // Guarda apenas tiras da terra intacta, antes de pintar rochas, tesouros e túneis.
  rememberPhotoSoil();
  // Faixa do chão ainda intacta: remendos na superfície usam a mesma terra, sem mancha.
  if (!ART.chao) ART.chao = makeCanvas(WW, (SURF + 8) * CS);
  {const q = ART.chao.getContext('2d'); q.clearRect(0, 0, WW, ART.chao.height); q.drawImage(ART.soil, 0, 0);}
  // pedras (células ROCK) pintadas
  paintRocks(g);
  // tesouros visíveis no solo
  for (const [i, id] of world.treasure) paintTreasure(g, i, id);
  // células já escavadas/monte (ao carregar jogo salvo)
  g.globalCompositeOperation = 'source-over';
  for (let i = 0; i < NCELL; i++) {
    const t = world.cell[i];
    if (t === MOUND || (t === SOIL && cy(i) < (world.naturalTop[cx(i)] || SURF))) moundVisual(i, true);
  }
  if(colony.roundedNest || colony.naturalGrowth || S.naturalizing?.done) paintNaturalGalleries();
  else for (let i = 0; i < NCELL; i++) if (world.cell[i] === DUG) carveVisual(i, true);
}
// Segue a fronteira real da área escavada com o solo à esquerda. Os dois
// lados da mesma galeria recebem a mesma curva no recorte e na sombra.
// Só roda ao recompor o terreno, nunca por formiga ou quadro da animação.
function finishGalleryArt(job){
  // Só o trecho construído precisa de novo recorte e novos blocos de sombra.
  const patch=new Path2D();
  for(let k=2;k<job.length;k++){
    const i=job[k];
    patch.rect(cx(i)*CS-CS,cy(i)*CS-CS,3*CS,3*CS);
    markDirty(i,20);
  }
  colony.naturalGrowth=true;
  paintNaturalGalleries(patch);
}
function paintNaturalGalleries(patch=null) {
  const stride=GW+1,edges=new Uint8Array(stride*(GH+1)),delta=[1,stride,-1,-stride];
  const cell=world.cell;
  for(let i=0;i<NCELL;i++) if(cell[i]===DUG) {
    const x=cx(i),v=cy(i)*stride+x;
    if(cell[i-GW]!==DUG) edges[v]|=1;
    if(x===GW-1 || cell[i+1]!==DUG) edges[v+1]|=2;
    if(cell[i+GW]!==DUG) edges[v+1+stride]|=4;
    if(!x || cell[i-1]!==DUG) edges[v+stride]|=8;
  }
  const outline=new Path2D();
  for(let start=0;start<edges.length;start++) while(edges[start]) {
    const loop=[];
    let v=start,d=0;
    while(!(edges[v]&(1<<d))) d++;
    do {
      loop.push(v);
      edges[v]&=~(1<<d);
      v+=delta[d];
      // Num contato só pela diagonal, não unir as duas cavidades.
      if(edges[v]&(1<<((d+1)%4))) d=(d+1)%4;
      else if(!(edges[v]&(1<<d))) d=(d+3)%4;
    } while(v!==start);
    const n=loop.length;
    const points=loop.map((v,k)=>{
      const x=v%stride,y=Math.floor(v/stride);
      let dx=0,dy=0;
      for(let j=-3;j<=3;j++) {
        const q=loop[(k+j+n)%n],w=4-Math.abs(j);
        dx+=(q%stride-x)*w;dy+=(Math.floor(q/stride)-y)*w;
      }
      // Limitar a suavização em quinas estreitas mantém livre cada
      // centro percorrível, inclusive em passagens de uma célula.
      const scale=CS/Math.max(16,Math.hypot(dx,dy)/.55);
      return [x*CS+dx*scale,y*CS+dy*scale];
    });
    let [x,y]=points[n-1];
    outline.moveTo((x+points[0][0])/2,(y+points[0][1])/2);
    for(let k=0;k<n;k++) {
      [x,y]=points[k];
      const b=points[(k+1)%n];
      outline.quadraticCurveTo(x,y,(x+b[0])/2,(y+b[1])/2);
    }
    outline.closePath();
  }
  for(const g of [ART.sg,ART.mg]) {
    g.save();
    if(patch)g.clip(patch);
    g.globalCompositeOperation=g===ART.sg?'destination-out':'source-over';
    g.fillStyle=g.strokeStyle='#fff';g.lineJoin='round';g.lineWidth=CS*.46;
    g.fill(outline);g.stroke(outline);
    g.restore();
  }
}

function paintRocks(g) {
  const rc = makeCanvas(WW, WH), r = rc.getContext('2d');
  for (let i = 0; i < NCELL; i++) if (world.cell[i] === ROCK) {
    const deep = cy(i) >= GH - 2, h = hash1(i);
    r.fillStyle = deep ? '#625a54' : rgb([128 + h * 10, 122 + h * 8, 114 + h * 6]);
    ellipse(r, cx(i) * CS + CS / 2, cy(i) * CS + CS / 2, CS * 1.05, CS * 0.95, h * 3); r.fill();
  }
  r.globalCompositeOperation = 'source-atop';
  srand(world.seed * 5 + 9);
  for (let k = 0; k < 9000; k++) {
    const x = srr(0, WW), y = srr(SURF * CS, WH);
    if (world.cell[cellAt(x, y)] !== ROCK) continue;
    const v = srnd();
    r.fillStyle = v < 0.5 ? 'rgba(70,64,60,0.16)' : v < 0.9 ? 'rgba(200,196,186,0.16)' : 'rgba(255,255,250,0.22)';
    ellipse(r, x, y, srr(1.5, 6), srr(1, 3), srr(0, 3)); r.fill();
  }
  g.globalCompositeOperation = 'source-over';
  g.shadowColor = 'rgba(30,12,4,0.5)'; g.shadowBlur = 6; g.shadowOffsetY = 3;
  g.drawImage(rc, 0, 0);
  g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
  g.globalCompositeOperation = 'source-atop';
}
function paintRockCell(g, i) {
  const x = cx(i) * CS + CS / 2, y = cy(i) * CS + CS / 2, h = hash1(i);
  const deep = cy(i) >= GH - 2;
  const base = deep ? [96, 88, 82] : [130 + h * 20, 124 + h * 18, 116 + h * 14];
  g.fillStyle = rgb(base, 1, -22); ellipse(g, x + 1, y + 1.5, CS * 0.95, CS * 0.85); g.fill();
  g.fillStyle = rgb(base, 1); ellipse(g, x, y, CS * 0.92, CS * 0.8, h * 3); g.fill();
  g.fillStyle = 'rgba(255,255,245,0.18)'; ellipse(g, x - 2, y - 2, CS * 0.45, CS * 0.25, -0.5); g.fill();
  if (h > 0.7) { g.strokeStyle = 'rgba(40,35,30,0.35)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x, y + 1.5); g.lineTo(x + 3, y - 1); g.stroke(); }
}
function paintTreasure(g, i, id) {
  const x = cx(i) * CS + CS / 2, y = cy(i) * CS + CS / 2;
  g.save(); g.translate(x, y);
  if (id === 'ambar') {
    g.fillStyle = 'rgba(235,150,30,0.9)'; ellipse(g, 0, 0, 7, 5, 0.3); g.fill();
    g.fillStyle = 'rgba(255,220,120,0.7)'; ellipse(g, -2, -2, 3, 1.5, 0.3); g.fill();
    g.fillStyle = 'rgba(70,30,10,0.8)'; ellipse(g, 1, 0.5, 2.4, 0.9, 0.3); g.fill();
  } else if (id === 'semente') {
    g.fillStyle = '#6b4424'; ellipse(g, 0, 0, 5, 3.6, 0.6); g.fill();
    g.strokeStyle = '#c59a5e'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-3, 1); g.quadraticCurveTo(0, -2, 3, -1); g.stroke();
  } else if (id === 'osso') {
    g.fillStyle = '#efe6d2'; g.rotate(0.3);
    g.fillRect(-6, -1.3, 12, 2.6);
    for (const s of [-1, 1]) { ellipse(g, s * 6, -1.4, 1.8, 1.8); g.fill(); ellipse(g, s * 6, 1.4, 1.8, 1.8); g.fill(); }
  } else if (id === 'concha') {
    g.fillStyle = '#e9d6c0'; g.beginPath(); g.moveTo(-6, 3); g.quadraticCurveTo(0, -9, 6, 3); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(120,90,60,0.6)'; g.lineWidth = 0.7;
    for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(0, 3); g.lineTo(k * 2.6, -3 + Math.abs(k)); g.stroke(); }
  } else {
    g.strokeStyle = 'rgba(235,225,205,0.9)'; g.lineWidth = 1.2; g.beginPath();
    for (let a = 0; a < 12; a += 0.3) { const r = a * 0.55; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke();
  }
  g.restore();
}

function paintInterior() {
  const g = ART.ig, T = 512;
  g.fillStyle = '#563220'; g.fillRect(0, 0, T, T);
  srand(world.seed * 13 + 1);
  const dab = (x, y, rx, ry, rot, col) => { // desenha repetindo nas bordas para a textura emendar
    for (const ox of [-T, 0, T]) for (const oy of [-T, 0, T]) {
      if (x + ox < -20 || x + ox > T + 20 || y + oy < -20 || y + oy > T + 20) continue;
      g.fillStyle = col; ellipse(g, x + ox, y + oy, rx, ry, rot); g.fill();
    }
  };
  for (let k = 0; k < 1300; k++) {
    const base = mixRGB([96, 56, 34], [112, 90, 70], srnd() * 0.5);
    dab(srr(0, T), srr(0, T), srr(2, 9), srr(1, 4), srr(-0.6, 0.6), rgb(base, srr(0.15, 0.45), srr(-22, 18)));
  }
  for (let k = 0; k < 450; k++) dab(srr(0, T), srr(0, T), srr(0.5, 1.4), srr(0.5, 1.2), 0, 'rgba(255,220,170,0.08)');
  ART.interPat = null; ART.interPixels=null;
}

// forma de bolha irregular determinística por célula
function blobPath(g, i, scale = 1) {
  const x = cx(i) * CS + CS / 2, y = cy(i) * CS + CS / 2;
  const r = CS * 0.9 * scale;
  g.beginPath();
  const a0 = hash1(i * 3 + 1) * TAU;
  for (let k = 0; k <= 10; k++) {
    const a = a0 + (k / 10) * TAU;
    const rr2 = r * (0.9 + 0.2 * hash1(i * 31 + k));
    const px = x + Math.cos(a) * rr2, py = y + Math.sin(a) * rr2;
    k ? g.lineTo(px, py) : g.moveTo(px, py);
  }
  g.closePath();
}
let terrainRebuildBudget=1,terrainUpgradeBudget=Infinity;
const TERRAIN_BLOCK=256,TERRAIN_GUTTER=24,terrainLODCache=new Map(),terrainDetailCache=new Map();
let surfacePaintCache=null;
// Não redimensionar o canvas descartado: o navegador pode ainda ter um drawImage
// pendente no quadro atual. A coleta de lixo libera o bloco após o uso.
function dropTerrainTile(cache,key){cache.delete(key);}
function clearTerrainTiles(){for(const cache of [terrainLODCache,terrainDetailCache])for(const key of cache.keys())dropTerrainTile(cache,key);surfacePaintCache=null;}
function invalidateTerrainLOD(r){
  // Invalida também o halo usado para calcular sombra e interpolação na borda.
  const pad=32;
  for(const cache of [terrainLODCache,terrainDetailCache])for(const [key,t] of cache){
    // O bloco antigo continua na tela até ser refeito (no máximo um por quadro): sem picos.
    if(t.x<r.x1+pad&&t.x+t.w>r.x0-pad&&t.y<r.y1+pad&&t.y+t.h>r.y0-pad)t.stale=true;
  }
  if(r.y0<(SURF+6)*CS+pad)surfacePaintCache=null;
}
// Confere a cobertura em centros de células internas, onde não deve haver
// transparência. O readback é feito apenas na criação de cada bloco, não por quadro.
function terrainTileValid(g,ox,oy,pw,ph,cw=pw,ch=ph){
  if(g.isContextLost?.())return false;
  const d=g.getImageData(0,0,cw,ch).data;
  const xa=Math.max(1,Math.ceil((ox-CS/2)/CS)),xb=Math.min(GW-2,Math.floor((ox+pw-1-CS/2)/CS));
  const ya=Math.max(SURF+6,Math.ceil((oy-CS/2)/CS)),yb=Math.min(GH-2,Math.floor((oy+ph-1-CS/2)/CS));
  for(let y=ya;y<=yb;y++)for(let x=xa;x<=xb;x++){
    const cell=world.cell[idx(x,y)];
    if(cell===AIR)continue;
    const px=Math.min(cw-1,Math.floor((x*CS+CS/2-ox)*cw/pw)),py=Math.min(ch-1,Math.floor((y*CS+CS/2-oy)*ch/ph));
    if(d[(py*cw+px)*4+3]<128)return false;
  }
  return true;
}
// Reserva visual leve: usa a mesma grade da simulação, sem cavar, preencher
// ou alterar um save. Substitui somente blocos cuja pintura falhou.
function terrainFallback(g,ox,oy,pw,ph){
  g.clearRect(0,0,pw,ph);
  const xa=Math.max(0,Math.floor(ox/CS)),xb=Math.min(GW,Math.ceil((ox+pw)/CS));
  const ya=Math.max(0,Math.floor(oy/CS)),yb=Math.min(GH,Math.ceil((oy+ph)/CS));
  for(let y=ya;y<yb;y++){
    const base=soilColorAt(y*CS-SURF*CS);
    for(let x=xa;x<xb;x++){
      const i=idx(x,y),cell=world.cell[i];
      if(cell===AIR)continue;
      g.fillStyle=cell===DUG?'#563220':cell===ROCK?'#746c66':rgb(cell===MOUND?MOUND_RGB:base,1,(hash1(i)-.5)*14);
      g.fillRect(x*CS-ox,y*CS-oy,CS,CS);
    }
  }
}
function recoverTerrainArt(){
  if(!ART.terrainRecovery)return;
  if([ART.sg,ART.mg,ART.ig].some(g=>!g||g.isContextLost?.()))return;
  fullRepaint();
  ART.terrainRecovery=false;
}
function terrainTile(tx,ty,low){
  const cache=low?terrainLODCache:terrainDetailCache,key=tx+':'+ty;
  let t=cache.get(key);
  // Os dois níveis cobrem a mesma área. Nunca refaça um bloco só para encolher
  // a imagem. Ao aproximar, use o bloco menor até haver tempo para refiná-lo.
  if(!t&&(low||Number.isFinite(terrainUpgradeBudget))){
    const other=(low?terrainDetailCache:terrainLODCache).get(key);
    if(other&&!other.stale&&!other.c.getContext('2d')?.isContextLost?.()){
      if(low||terrainUpgradeBudget<=0)return other;
      terrainUpgradeBudget--;
    }
  }
  if(t){
    if(!t.c.getContext('2d')?.isContextLost?.()&&(!t.stale||terrainRebuildBudget<=0||(t.retryAt||0)>performance.now())){
      cache.delete(key);cache.set(key,t);return t;
    }
    terrainRebuildBudget--;
  }
  const w=Math.min(TERRAIN_BLOCK,WW-tx),h=Math.min(TERRAIN_BLOCK,WH-ty);
  if(w<=0||h<=0)return null;
  const ox=Math.max(0,tx-TERRAIN_GUTTER),oy=Math.max(0,ty-TERRAIN_GUTTER);
  const x1=Math.min(WW,tx+w+TERRAIN_GUTTER),y1=Math.min(WH,ty+h+TERRAIN_GUTTER),pw=x1-ox,ph=y1-oy;
  let c=makeCanvas(pw,ph),g=c.getContext('2d',{willReadFrequently:true}),fallback=false;
  try{
    if(!g||[ART.sg,ART.mg,ART.ig].some(q=>!q||q.isContextLost?.()))throw Error('Buffer de terreno indisponível');
    composeTerrainTile(g,ox,oy,x1,y1);
    if(!terrainTileValid(g,ox,oy,pw,ph))throw Error('Bloco de terreno incompleto');
  }catch(error){
    fallback=true;
    c=makeCanvas(pw,ph);g=c.getContext('2d',{willReadFrequently:true});
    if(!g||g.isContextLost?.()){
      if(t){t.stale=true;t.retryAt=performance.now()+1000;return t;}
      return null;
    }
    terrainFallback(g,ox,oy,pw,ph);
    // Uma falha de cobertura pode ter origem nos buffers grandes, e não no bloco.
    // Solicita reconstrução única, com intervalo para não travar a partida.
    const now=performance.now();
    if(!ART.terrainRecoveryAt||now-ART.terrainRecoveryAt>10000){
      ART.terrainRecoveryAt=now;ART.terrainRecovery=true;
      console.warn('[Meu Formigueiro] Recuperando pintura do terreno:',error);
    }
  }
  if(low){
    const small=makeCanvas(Math.ceil(pw/2),Math.ceil(ph/2)),q=small.getContext('2d',{willReadFrequently:true});
    if(q&&!q.isContextLost?.()){
      q.imageSmoothingEnabled=true;q.imageSmoothingQuality='medium';
      try{q.drawImage(c,0,0,pw,ph,0,0,small.width,small.height);}catch{/* a versão original continua disponível */}
      // Evita guardar um bloco reduzido vazio após perda de contexto.
      try{if(terrainTileValid(q,ox,oy,pw,ph,small.width,small.height))c=small;}catch{/* mantém o bloco original válido */}
    }
  }
  t={x:tx,y:ty,w,h,ox,oy,pw,ph,c,stale:fallback,retryAt:fallback?performance.now()+1000:0};
  const max=low?Math.ceil(WW/TERRAIN_BLOCK)*Math.ceil(WH/TERRAIN_BLOCK):24;
  cache.delete(key);
  while(cache.size>=max)dropTerrainTile(cache,cache.keys().next().value);
  cache.set(key,t);return t;
}
function drawTerrainSlice(g,t,x,y,w,h,dx=x,dy=y,dw=w,dh=h){
  g.drawImage(t.c,(x-t.ox)*t.c.width/t.pw,(y-t.oy)*t.c.height/t.ph,w*t.c.width/t.pw,h*t.c.height/t.ph,dx,dy,dw,dh);
}
function drawTerrainView(g,x,y,w,h,low){
  for(let ty=Math.floor(y/TERRAIN_BLOCK)*TERRAIN_BLOCK;ty<y+h;ty+=TERRAIN_BLOCK)for(let tx=Math.floor(x/TERRAIN_BLOCK)*TERRAIN_BLOCK;tx<x+w;tx+=TERRAIN_BLOCK){
    const t=terrainTile(tx,ty,low);if(!t)continue;
    const x0=Math.max(x,tx),y0=Math.max(y,ty),x1=Math.min(x+w,tx+t.w),y1=Math.min(y+h,ty+t.h),dw=x1-x0,dh=y1-y0;
    if(dw>0&&dh>0){
      // Recorte em pixels físicos: vizinhos compartilham exatamente a mesma borda.
      const m=g.getTransform(),sx=m.a,sy=m.d;
      if(sx>0&&sy>0&&m.b===0&&m.c===0){
        const a=Math.round(x0*sx+m.e),b=Math.round(y0*sy+m.f),c=Math.round(x1*sx+m.e),d=Math.round(y1*sy+m.f);
        if(c<=a||d<=b)continue;
        g.save();g.setTransform(1,0,0,1,0,0);g.beginPath();g.rect(a,b,c-a,d-b);g.clip();
        try{g.setTransform(m.a,m.b,m.c,m.d,m.e,m.f);g.drawImage(t.c,t.ox,t.oy,t.pw,t.ph);}finally{g.restore();}
      }else drawTerrainSlice(g,t,x0,y0,dw,dh);
    }
  }
}
function drawTerrainEdge(g,left,x,w,y,h,low){
  if(w<=0||h<=0)return;
  const sx=left?0:WW-1,tx=Math.floor(sx/TERRAIN_BLOCK)*TERRAIN_BLOCK;
  for(let ty=Math.floor(y/TERRAIN_BLOCK)*TERRAIN_BLOCK;ty<y+h;ty+=TERRAIN_BLOCK){
    const t=terrainTile(tx,ty,low);if(!t)continue;
    const a=Math.max(y,ty),b=Math.min(y+h,ty+t.h);
    if(b>a)drawTerrainSlice(g,t,sx,a,1,b-a,x,a,w,b-a);
  }
}
// Extensão exclusivamente visual do visor: textura original sem galerias, formigas ou rochas de contenção.
const PHOTO_SOIL_WIDTH=192,PHOTO_SOIL_BOTTOM=128;
let photoSoilTiles=null,photoSoilPatterns=null;
function rememberPhotoSoil(){
  // A textura vem do solo original, antes de qualquer escavação. Duas tiras pequenas
  // bastam para toda a largura de tela, inclusive no zoom mais afastado.
  const w=Math.min(PHOTO_SOIL_WIDTH,WW-2*CS),h=WH-2*CS;
  const build=(sx,right)=>{
    const c=makeCanvas(w*2,h),q=c.getContext('2d');
    // Preenche a transparência acima das ondulações naturais; o visor recorta pela superfície real.
    const base=q.createLinearGradient(0,0,0,h);
    base.addColorStop(0,rgb(soilColorAt(0)));
    for(const [d,col] of STRATA){const y=SURF*CS+d;if(y>0&&y<h)base.addColorStop(y/h,rgb(col));}
    base.addColorStop(1,rgb(soilColorAt(h-SURF*CS)));
    q.fillStyle=base;q.fillRect(0,0,c.width,h);
    q.drawImage(ART.soil,sx,0,w,h,right?w:0,0,w,h);
    q.save();q.translate(right?w:2*w,0);q.scale(-1,1);
    q.drawImage(ART.soil,sx,0,w,h,0,0,w,h);q.restore();
    return c;
  };
  const left=build(CS,false),right=build(WW-CS-w,true);
  // Abaixo da última camada: repete só o saprólito original, em espelho vertical.
  const bh=Math.min(PHOTO_SOIL_BOTTOM,h),bottom=makeCanvas(left.width,bh*2),b=bottom.getContext('2d');
  b.drawImage(left,0,h-bh,left.width,bh,0,bh,left.width,bh);
  b.save();b.translate(0,bh);b.scale(1,-1);b.drawImage(left,0,h-bh,left.width,bh,0,0,left.width,bh);b.restore();
  photoSoilTiles={left,right,bottom};photoSoilPatterns=null;
}
function drawPhotoTerrainExtension(g,V,feather=false){
  const l=CS,r=WW-CS,b=WH-2*CS;
  if(V.x0>=l&&V.x1<=r&&V.y1<=b)return;
  if(!photoSoilTiles)return;
  if(!photoSoilPatterns||photoSoilPatterns.ctx!==g){
    photoSoilPatterns={ctx:g,left:g.createPattern(photoSoilTiles.left,'repeat-x'),
      right:g.createPattern(photoSoilTiles.right,'repeat-x'),bottom:g.createPattern(photoSoilTiles.bottom,'repeat')};
  }
  const p=photoSoilPatterns;
  // Em zoom distante, meio pixel do mundo não cobre sequer um pixel da tela.
  // Sobreposição em pixels físicos elimina a fresta causada pelo recorte arredondado dos blocos.
  const m=g.getTransform(),px=1/Math.max(.001,Math.abs(m.a)),pad=Math.min(20,3*px);
  const side=(edge,x0,x1,top,pattern)=>{
    const y0=Math.max(V.y0,top),y1=Math.min(V.y1,b);
    if(!pattern||x1<=x0||y1<=y0)return;
    g.save();g.translate(edge,0);g.fillStyle=pattern;
    g.fillRect(x0-edge,y0,x1-x0,y1-y0);g.restore();
  };
  const bottom=(x0,x1,y0,y1)=>{
    if(!p.bottom||x1<=x0||y1<=y0)return;
    g.save();g.translate(l,b);g.fillStyle=p.bottom;g.fillRect(x0-l,y0-b,x1-x0,y1-y0);g.restore();
  };
  g.save();
  if(!feather){
    // Primeiro o fundo, depois as laterais: as duas texturas se encontram sem mostrar o céu.
    if(V.y1>b)bottom(V.x0,V.x1,Math.max(V.y0,b-pad),V.y1);
    if(V.x0<l)side(l,V.x0,Math.min(V.x1,l+pad),groundSmooth(l),p.left);
    if(V.x1>r)side(r,Math.max(V.x0,r-pad),V.x1,groundSmooth(r),p.right);
  }else{
    // Disfarça somente a linha de contenção, cuja sombra ainda pode aparecer
    // por dentro do recorte. Faixa mínima, com transição suave para o terreno real.
    const width=Math.min(10,2.5*px);
    for(let k=3;k>=0;k--){
      const d0=width*k/4,d1=width*(k+1)/4;
      g.globalAlpha=(1-k/4)*.95;
      if(V.x0<l)side(l,l+d0-px*.25,l+d1,groundSmooth(l),p.left);
      if(V.x1>r)side(r,r-d1,r-d0+px*.25,groundSmooth(r),p.right);
      if(V.y1>b)bottom(Math.max(V.x0,l),Math.min(V.x1,r),b-d1,b-d0+px*.25);
    }
  }
  g.restore();
}

function markDirty(i, pad = 16) {
  const x = cx(i) * CS, y = cy(i) * CS;
  // Uma mudança no pé do funil também pode mudar a sua boca.
  const surface=cy(i)<SURFACE_ROWS;
  if(surface)pad=Math.max(pad,MOUND_VIS_PAD);
  const r = { x0: x - pad, y0: surface?0:y-pad, x1: x + CS + pad, y1: surface?Math.max(y+CS+pad,(SURF+6)*CS):y+CS+pad };
  // Agrupa alterações próximas; escavações distantes não repintam toda a faixa entre elas.
  const blocks=ART.dirtyBlocks||(ART.dirtyBlocks=new Map()),key=Math.floor(x/TERRAIN_BLOCK)+':'+Math.floor(y/TERRAIN_BLOCK);const d=blocks.get(key);
  blocks.set(key,d?{x0:Math.min(d.x0,r.x0),y0:Math.min(d.y0,r.y0),x1:Math.max(d.x1,r.x1),y1:Math.max(d.y1,r.y1)}:r);
}
function carveVisual(i, bulk = false) {
  const sg = ART.sg, mg = ART.mg;
  const size=!bulk && activeBuild()?.includes(i,2) ? .72 : 1;
  sg.globalCompositeOperation = 'destination-out';
  blobPath(sg, i, size); sg.fillStyle = '#000'; sg.fill();
  sg.globalCompositeOperation = 'source-over';
  mg.fillStyle = '#fff'; blobPath(mg, i, size*1.02); mg.fill();
  if (!bulk) { markDirty(i, cy(i) < (world.naturalTop[cx(i)] || SURF) ? MOUND_VIS_PAD : 16); markGrassDirty(i); }
}
function fillVisual(i) {
  const sg = ART.sg, mg = ART.mg;
  const y = cy(i) * CS + CS / 2;
  mg.globalCompositeOperation = 'destination-out'; blobPath(mg, i, 1.05); mg.fill(); mg.globalCompositeOperation = 'source-over';
  const above = cy(i) < (world.naturalTop[cx(i)] || SURF);
  const base = above ? MOUND_RGB : soilColorAt(y - SURF * CS);
  const intacto = !above && ART.chao && (cy(i) + 2) * CS <= ART.chao.height;
  if (intacto) {
    const px = (cx(i) - 1) * CS, py = (cy(i) - 1) * CS;
    sg.save(); blobPath(sg, i, 1.4); sg.clip(); sg.drawImage(ART.chao, px, py, CS * 3, CS * 3, px, py, CS * 3, CS * 3); sg.restore();
  } else { sg.fillStyle = rgb(base, 1, -6); blobPath(sg, i, 1.05); sg.fill(); }
  if (!intacto) for (let k = 0; k < 6; k++) {
    sg.fillStyle = rgb(base, 0.35, rr(-25, 20));
    ellipse(sg, cx(i) * CS + rr(0, CS), cy(i) * CS + rr(0, CS), rr(1.5, 4), rr(1, 2.5), rr(-0.4, 0.4)); sg.fill();
  }
  // restaura vizinhos ainda escavados
  for (const [dx, dy] of NB) {
    const j = i + dy * GW + dx; if (j >= 0 && j < NCELL && world.cell[j] === DUG) carveVisual(j, true);
  }
  markDirty(i, above ? MOUND_VIS_PAD : 24); markGrassDirty(i);
}
function moundVisual(i, bulk = false) {
  const sg = ART.sg;
  const x = cx(i) * CS + CS / 2, y = cy(i) * CS + CS / 2;
  sg.globalCompositeOperation = 'source-over';
  const up = world.cell[i - GW] === MOUND ? 0 : 1;
  sg.fillStyle = rgb(MOUND_RGB, 1, hash1(i) * 16 - 8 + up * 10); blobPath(sg, i, 1.25); sg.fill();
  if (up) { sg.fillStyle = 'rgba(240,170,110,0.35)'; ellipse(sg, x - 1, y - 3, CS * 0.7, CS * 0.3); sg.fill(); }
  for (let k = 0; k < 5; k++) {
    const h = hash1(i * 17 + k);
    sg.fillStyle = h < 0.5 ? 'rgba(120,52,24,0.45)' : 'rgba(230,160,100,0.4)';
    ellipse(sg, x + (hash1(i * 5 + k) - 0.5) * 12, y + (hash1(i * 9 + k) - 0.5) * 10, 1 + h * 2.2, 0.8 + h * 1.4); sg.fill();
  }
  if (!bulk) {
    // O novo depósito não pode pintar por cima da boca de um túnel existente.
    for (const [dx, dy] of NB) {
      const nx = cx(i) + dx, ny = cy(i) + dy;
      if (nx < 0 || nx >= GW || ny < 0 || ny >= GH) continue;
      const j = idx(nx, ny);
      if (world.cell[j] === DUG) carveVisual(j, true);
    }
    markDirty(i, MOUND_VIS_PAD); markGrassDirty(i);
  }
}
// composição: interior (só onde escavado) + solo com sombra interna
function composeTerrainTile(g,x0,y0,x1,y1) {
  const w = x1 - x0, h = y1 - y0; if (w <= 0 || h <= 0) return;
  g.save();
  g.translate(-x0,-y0);
  g.beginPath(); g.rect(x0, y0, w, h); g.clip();
  g.globalCompositeOperation = 'source-over';
  g.clearRect(x0, y0, w, h);
  g.drawImage(ART.mask, x0, y0, w, h, x0, y0, w, h);
  // A camada superficial é reconstruída abaixo a partir da grade real.
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = g.createPattern(ART.inter, 'repeat'); g.fillRect(x0, y0, w, h);
  // sombra do solo projetada para dentro dos túneis
  const ex = 24, ax = clamp(x0 - ex, 0, WW), ay = clamp(y0 - ex, 0, WH), aw = clamp(x1 + ex, 0, WW) - ax, ah = clamp(y1 + ex, 0, WH) - ay;
  g.globalCompositeOperation = 'source-atop';
  g.shadowColor = 'rgba(18,8,2,0.85)'; g.shadowBlur = 9; g.shadowOffsetY = 4; g.shadowOffsetX = 1;
  g.drawImage(ART.soil, ax, ay, aw, ah, ax, ay, aw, ah);
  g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0; g.shadowOffsetX = 0;
  g.globalCompositeOperation = 'source-over';
  g.drawImage(ART.soil, ax, ay, aw, ah, ax, ay, aw, ah);
  g.restore();
  repaintSurfaceStrip(g,x0,y0,x1,y1);
}
// Reconstitui o corte superficial em pixels, usando a mesma grade que move as formigas.
// Três classes: solo real, fundo de galeria/funil e ar exterior. A interpolação
// dos centros das células arredonda as bordas sem linhas retas nem manchas antigas.
// A borda do fundo de um funil aberto não é um teto plano: segue os
// ombros do monte e desce suavemente ao centro. Galerias cobertas não mudam.
function surfaceOpeningRim(inside,solid){
  const rim=new Float32Array(GW).fill(-1),top=new Int16Array(GW).fill(-1);
  for(let x=0;x<GW;x++){
    for(let y=0;y<SURFACE_ROWS;y++){
      const i=idx(x,y);
      if(solid[i])break;
      if(inside[i]){top[x]=y;break;}
    }
  }
  let start=0;
  while(start<GW){
    if(top[start]<0){start++;continue;}
    let end=start+1;
    while(end<GW&&top[end]>=0&&Math.abs(top[end]-top[end-1])<=2)end++;
    const width=end-start;
    for(let x=start;x<end;x++){
      const t=(x-start+.5)/width, y=top[x], i=idx(x,y);
      // Preserve o espaço de circulação e a água real na boca da galeria.
      const occupied=world.cell[i]===DUG;
      const depth=world.water[i]>.03?.20:occupied?.55:1.15;
      const sag=Math.min(depth,width*.20)*CS*Math.pow(Math.sin(Math.PI*t),1.5);
      const left=x>start?top[x-1]:y,right=x+1<end?top[x+1]:y;
      const base=(left+2*y+right)*CS*.25;
      const irregular=(Math.sin(x*1.83+world.seed*.13)*.14+Math.sin(x*.61+1.2)*.12)*CS;
      rim[x]=clamp(base+sag+irregular,y*CS-CS*.32,y*CS+depth*CS);
    }
    start=end;
  }
  return rim;
}
// Terra dos cones: grãos e torrões contínuos, mais clara no alto e na borda. Não depende
// das manchas pintadas célula a célula, que apareciam como quadrados claros de perto.
function moundPixel(x,y,ground,sp,out){
  const clump=hash1((x>>2)*7919+((y+(x>>3))>>2)*2683)-.5,grain=hash1(x*7349+y*1931)-.5;
  const light=clump*20+grain*15+Math.min(16,(ground-y)*.13)+(1-sp)*20-(hash1((x>>1)*977+(y>>1)*3119)>.965?17:0);
  for(let ch=0;ch<3;ch++)out[ch]=MOUND_RGB[ch]+light*(ch===2?.7:1);
  return out;
}
function repaintSurfaceStrip(g,x0,y0,x1,y1){
  const limit=(SURF+6)*CS;
  y1=Math.min(y1,limit);if(y1<=y0||x1<=x0)return;
  const w=x1-x0,h=y1-y0;
  if(!surfacePaintCache){
    const inside=surfaceVoidMap(),solid=new Uint8Array(SURFACE_ROWS*GW);
    for(let i=0;i<solid.length;i++)solid[i]=isSolidT(world.cell[i])?1:0;
    surfacePaintCache={inside,solid,rim:surfaceOpeningRim(inside,solid)};
  }
  const {inside,solid,rim}=surfacePaintCache;
  // Calculado por coluna de pixels, sem degraus na transição entre células.
  const lip=new Float32Array(w).fill(-1),lipWeight=new Float32Array(w);
  for(let x=x0;x<x1;x++){
    const u=clamp(x/CS-.5,0,GW-1),a=Math.floor(u),b=Math.min(a+1,GW-1),t=smooth(u-a);
    if(rim[a]>=0&&rim[b]>=0){lip[x-x0]=lerp(rim[a],rim[b],t);lipWeight[x-x0]=1;}
    else if(rim[a]>=0){lip[x-x0]=rim[a];lipWeight[x-x0]=1-t;}
    else if(rim[b]>=0){lip[x-x0]=rim[b];lipWeight[x-x0]=t;}
  }
  const src=ART.sg.getImageData(x0,y0,w,h).data,out=g.getImageData(0,0,w,h),d=out.data;
  if(!ART.interPixels)ART.interPixels=ART.ig.getImageData(0,0,512,512).data;
  const tex=ART.interPixels,mound=[0,0,0],grounds=new Float32Array(w);
  for(let x=x0;x<x1;x++)grounds[x-x0]=naturalGroundSmooth(x)+(hash1(x>>1)-.5)*3;
  for(let y=y0;y<y1;y++){
    const v=clamp(y/CS-.5,0,SURFACE_ROWS-1),r=Math.floor(v),r1=Math.min(r+1,SURFACE_ROWS-1),fy=v-r;
    for(let x=x0;x<x1;x++){
      const u=clamp(x/CS-.5,0,GW-1),c=Math.floor(u),c1=Math.min(c+1,GW-1),fx=u-c;
      const a=r*GW+c,b=r*GW+c1,k=r1*GW+c,l=r1*GW+c1;
      const wa=(1-fx)*(1-fy),wb=fx*(1-fy),wk=(1-fx)*fy,wl=fx*fy;
      const sp=solid[a]*wa+solid[b]*wb+solid[k]*wk+solid[l]*wl;
      const dp=inside[a]*wa+inside[b]*wb+inside[k]*wk+inside[l]*wl;
      // Caminho rápido: solo maciço ou céu aberto não precisam de ruído nem de borda.
      if(dp===0&&(sp===1||sp===0)){
        const off=((y-y0)*w+x-x0)*4,fade=clamp((limit-y)/(CS*2),0,1),oldA=d[off+3]/255;
        if(sp===1){
          const oa=fade+oldA*(1-fade);let base=null,grain=0;
          if(y<grounds[x-x0])base=moundPixel(x,y,grounds[x-x0],1,mound);
          else if(src[off+3]<=220){base=soilColorAt(y-SURF*CS);grain=(hash1(x*7349+y*1931)-.5)*12;}
          for(let ch=0;ch<3;ch++){const soil=base?base[ch]+grain:src[off+ch];d[off+ch]=oa>0?(soil*fade+d[off+ch]*oldA*(1-fade))/oa:0;}
          d[off+3]=oa*255;
        }else{
          const oa=oldA*(1-fade);
          for(let ch=0;ch<3;ch++)d[off+ch]=oa>0?(d[off+ch]*oldA*(1-fade))/oa:0;
          d[off+3]=oa*255;
        }
        continue;
      }
      // Ruído contínuo de baixa amplitude: evita segmentos artificiais
      // alinhados à grade, sem alterar os centros das células.
      const organic=.065*Math.sin(x*.29+y*.19)+.045*Math.sin(x*.53-y*.37);
      const noise=organic+(hash1((x>>1)*7349+(y>>1)*1931)-.5)*.08;
      const sa=clamp((sp-.38+noise)*4,0,1);
      const coverage=clamp((sp+dp-.38+noise)*4,0,1);
      const edge=lip[x-x0];
      const mouth=edge<0?1:lerp(1,smooth(clamp((y-edge+CS*.18+organic*CS)/(CS*.62),0,1)),lipWeight[x-x0]);
      const da=Math.max(0,coverage-sa)*mouth;
      const alpha=sa+da,off=((y-y0)*w+x-x0)*4,ti=((y&511)*512+(x&511))*4;
      const above=y<grounds[x-x0],base=above?moundPixel(x,y,grounds[x-x0],sp,mound):soilColorAt(y-SURF*CS);
      const grain=above?0:(hash1(x*7349+y*1931)-.5)*12;
      const shade=1-.32*clamp(sp*1.5,0,1);
      const fade=clamp((limit-y)/(CS*2),0,1);
      const oldA=d[off+3]/255,oa=alpha*fade+oldA*(1-fade);
      for(let ch=0;ch<3;ch++){
        const soil=!above&&src[off+3]>220?src[off+ch]:base[ch]+grain;
        const val=soil*sa+tex[ti+ch]*shade*da;
        d[off+ch]=oa>0?(val*fade+d[off+ch]*oldA*(1-fade))/oa:0;
      }
      d[off+3]=oa*255;
    }
  }
  g.putImageData(out,0,0);
}
function flushArt() {
  recoverTerrainArt();
  if (ART.dirty) { invalidateTerrainLOD(ART.dirty); ART.dirty = null; }
  if(ART.dirtyBlocks?.size){
    // Mudanças na superfície (montinhos de terra, bocas de olheiro) refazem blocos caros:
    // juntam-se e são aplicadas em lotes. As escavações no subsolo continuam imediatas.
    const lim=(SURF+6)*CS,pend=ART.surfPend||(ART.surfPend=new Map());
    for(const [k,r] of ART.dirtyBlocks){if(r.y0<lim){const d=pend.get(k);pend.set(k,d?{x0:Math.min(d.x0,r.x0),y0:Math.min(d.y0,r.y0),x1:Math.max(d.x1,r.x1),y1:Math.max(d.y1,r.y1)}:r);}else invalidateTerrainLOD(r);}
    ART.dirtyBlocks.clear();
  }
  if(ART.surfPend?.size){const now=performance.now(),obs=colony.observationMode===true;if(!ART.surfT||now-ART.surfT>(obs?700:350)){for(const r of ART.surfPend.values())invalidateTerrainLOD(r);ART.surfPend.clear();ART.surfT=now;}}
  // Grama: só os blocos onde a superfície mudou, e com intervalo maior (escavação automática
  // do Modo Observação mexe na superfície o tempo todo).
  const gap = ART.grassFull ? 250 : 700;
  if (ART.grassDirty && (!ART.grassT || performance.now() - ART.grassT > gap)) {
    paintGrass(ART.grassFull ? null : ART.grassRange); ART.grassDirty = false; ART.grassFull = false; ART.grassRange = null; ART.grassT = performance.now();
  }
}
function fullRepaint() {
  ART.dirtyBlocks?.clear();ART.surfPend?.clear();clearTerrainTiles();
  ART.mg.clearRect(0, 0, WW, WH);
  paintSoil(); paintInterior();
  // Os blocos compostos serão criados apenas quando visíveis.
  paintGrass(); paintRooms(); paintPlan();
}

// ---------- grama ----------
// Grama em blocos de alta resolução (2x), pintada só quando o terreno ou a estação mudam.
// Folhas afiladas em duas camadas, base sombreada, trevos, florzinhas e seixos.
const GRASS_TILE = 720, GRASS_RES = 2;
function ensureGrassTiles() {
  if (ART.grassTiles) return;
  const h = ART.grass.height;
  ART.grassTiles = [];
  for (let x0 = 0; x0 < WW; x0 += GRASS_TILE) { const c = makeCanvas(GRASS_TILE * GRASS_RES, h * GRASS_RES); ART.grassTiles.push({ x0, c, g: c.getContext('2d') }); }
}
function grassBlade(g, px, gy, len, bend, w, col, tip) {
  g.fillStyle = col; g.beginPath(); g.moveTo(px - w, gy + 1.5);
  g.quadraticCurveTo(px - w * 0.4 + bend * 0.35, gy - len * 0.55, px + bend, gy - len);
  g.quadraticCurveTo(px + w * 0.5 + bend * 0.3, gy - len * 0.5, px + w, gy + 1.5); g.closePath(); g.fill();
  g.fillStyle = tip; g.beginPath(); g.moveTo(px - w * 0.15 + bend * 0.12, gy - len * 0.25);
  g.quadraticCurveTo(px + bend * 0.45, gy - len * 0.68, px + bend, gy - len);
  g.quadraticCurveTo(px + w * 0.25 + bend * 0.4, gy - len * 0.6, px + w * 0.3 + bend * 0.1, gy - len * 0.25); g.closePath(); g.fill();
}
// Marca a grama para repintar só se a célula está na superfície (cavar no fundo não mexe na grama).
function markGrassDirty(i) {
  const x = cx(i), y = cy(i), top = Math.min(world.naturalTop[x] || SURF, world.top[x] || SURF);
  if (y > Math.max(SURF, top) + 2) return;
  const x0 = (x - 4) * CS, x1 = (x + 5) * CS, r = ART.grassRange;
  ART.grassRange = r ? { x0: Math.min(r.x0, x0), x1: Math.max(r.x1, x1) } : { x0, x1 };
  ART.grassDirty = true;
}
function paintGrass(range) {
  ensureGrassTiles();
  const oy = ART.grassTop, dry = typeof ECO_VIS !== 'undefined' ? ECO_VIS.dry : 0, bloom = typeof ECO_VIS !== 'undefined' ? ECO_VIS.bloom : 0, winterV = typeof ECO_VIS !== 'undefined' ? ECO_VIS.winter : 0;
  const back = ['#4f6e30', '#5b7a35', '#4a662c'], front = ['#6f8d3e', '#86a24a', '#7a9a42', '#93ad52'], tips = ['#a9c46a', '#b8cf78', '#9fbb5e'];
  const dryB = ['#7f7a45', '#8b8450'], dryF = ['#a39a55', '#b3a463', '#c2b070'], dryT = ['#d6c78e', '#cdbb7c'];
  const autumn=ECO_VIS.autumn,orange=smooth(clamp(autumn,0,1)),frost=smooth(clamp(winterV,0,1));
  const bare = x => !validPlantGround(x);
  for (const T of ART.grassTiles) {
    if (range && (T.x0 + GRASS_TILE < range.x0 || T.x0 > range.x1)) continue;
    const g = T.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, T.c.width, T.c.height);
    g.setTransform(GRASS_RES, 0, 0, GRASS_RES, -T.x0 * GRASS_RES, 0);
    const c0 = Math.max(0, Math.floor(T.x0 / CS) - 3), c1 = Math.min(GW - 1, Math.ceil((T.x0 + GRASS_TILE) / CS) + 3);
    // sombra úmida na base da grama
    g.fillStyle = 'rgba(40,28,12,.22)';
    for (let x = c0; x <= c1; x++) if (!bare(x)) for (let s = 0; s < CS; s += 2) g.fillRect(x * CS + s, groundSmooth(x * CS + s) - oy - 1, 2.2, 3);
    for (const layer of [0, 1]) for (let x = c0; x <= c1; x++) {
      if (bare(x)) continue;
      const n = (layer ? 4 : 5) + ((hash1(x * 91 + layer) * 4) | 0);
      for (let k = 0; k < n; k++) {
        const h = hash1(x * 131 + k * 17 + layer * 7), px = x * CS + h * CS, gy = groundSmooth(px) - oy + 2;
        const len = ((layer ? 6 : 4) + hash1(x * 7 + k + layer) * (layer ? 13 : 9))*(1-.40*frost), bend = (hash1(x * 3 + k * 5 + layer) - 0.5) * 9;
        const green=layer?front[(h*3)|0]:back[(h*2)|0],warm=layer?'#bb8246':'#966737';
        const amount=clamp(orange*.85+frost*.25+dry*.16,0,1);
        const col=mixHex(green,warm,amount),tip=mixHex(tips[k%3],'#d4aa70',amount);
        g.save();g.globalAlpha=1-frost*(.25+.6*hash1(x*17+k*29));
        grassBlade(g,px,gy,len,bend,((layer?.75:.6)+h*.5)*(1-frost*.28),col,tip);g.restore();
      }
      if (layer && frost<.99 && hash1(x * 53) > 0.9) { g.save();g.globalAlpha=1-frost; // trevinho
        const px = x * CS + 3, py = groundSmooth(px) - oy - 1;
        g.strokeStyle = '#4f7030'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(px, py + 2); g.lineTo(px + 0.5, py - 2); g.stroke();
        g.fillStyle = isDryCol(dry, x) ? '#9a9250' : '#6a9a3e'; for (let q = 0; q < 3; q++) { ellipse(g, px + 0.5 + Math.cos(q * 2.09 - 1.57) * 1.5, py - 2 + Math.sin(q * 2.09 - 1.57) * 1.5, 1.4, 1.1, q * 2.09); g.fill(); }g.restore();
      }
      if (layer && bloom>.01 && hash1(x * 77) > .85) { g.save();g.globalAlpha=smooth(bloom)*(1-frost); // florzinha (some no inverno)
        const gy = groundSmooth(x * CS + 4) - oy + 2, px = x * CS + 4, py = gy - 10 - hash1(x) * 6;
        g.strokeStyle = '#4f7030'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(px, gy); g.quadraticCurveTo(px + 1.5, (gy + py) / 2, px, py); g.stroke();
        const pc = hash1(x * 5) > 0.66 ? '#f3d36b' : hash1(x * 5) > 0.33 ? '#f2efe6' : '#e9a3b4';
        g.fillStyle = 'rgba(80,60,30,.25)'; for (let p = 0; p < 5; p++) { ellipse(g, px + Math.cos(p * 1.26) * 2 + 0.3, py + Math.sin(p * 1.26) * 2 + 0.4, 1.5, 1.5); g.fill(); }
        g.fillStyle = pc; for (let p = 0; p < 5; p++) { ellipse(g, px + Math.cos(p * 1.26) * 2, py + Math.sin(p * 1.26) * 2, 1.5, 1.5); g.fill(); }
        g.fillStyle = '#d0902f'; ellipse(g, px, py, 0.9, 0.9); g.fill();g.restore();
      }
      if (layer && hash1(x * 211) > 0.95) { const px = x * CS + 5, py = groundSmooth(px) - oy + 1.5; g.fillStyle = '#8c8170'; ellipse(g, px, py, 1.8, 1.1); g.fill(); g.fillStyle = 'rgba(255,250,235,.5)'; ellipse(g, px - 0.5, py - 0.4, 0.7, 0.35); g.fill(); }
    }
    // borda escura do torrão
    g.fillStyle = 'rgba(50,30,15,0.25)';
    for (let x = c0; x <= c1; x++) { const t = world.top[x]; if (!bare(x)) for (let s = 0; s < CS; s += 2) g.fillRect(x * CS + s, groundSmooth(x * CS + s) - oy, 2, 2); }
  }
}
function isDryCol(dry, x) { return hash1(x * 19) < dry * 0.75; }
// desenha só os blocos visíveis (coordenadas de mundo)
function drawGrass(g, V) {
  ensureGrassTiles();
  for (const T of ART.grassTiles) if (T.x0 + GRASS_TILE > V.x0 && T.x0 < V.x1) g.drawImage(T.c, T.x0, ART.grassTop, GRASS_TILE, ART.grass.height);
}

// ---------- sobreposições de baixa resolução (suaves quando ampliadas) ----------
function paintRooms() {
  const g = ART.rg, img = g.createImageData(GW, GH), d = img.data;
  for (let i = 0; i < NCELL; i++) {
    const r = world.room[i]; if (!r) continue;
    const c = ROOMS[r].color, p = i * 4;
    d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2]; d[p + 3] = world.cell[i] === DUG ? 70 : 120;
  }
  // A área futura aparece como uma marcação, sem atrair depósitos.
  const job=activeBuild();
  if(job)for(let k=job[1];k<job.length;k++){
    const i=job[k];if(!world.plan[i]||world.room[i])continue;
    const c=ROOMS[job[0]].color,p=i*4;
    d[p]=c[0];d[p+1]=c[1];d[p+2]=c[2];d[p+3]=120;
  }
  g.putImageData(img, 0, 0);
  world.roomsDirty = false;
}
function paintPlan() {
  const g = ART.pg, img = g.createImageData(GW, GH), d = img.data;
  for (let i = 0; i < NCELL; i++) {
    if (!world.plan[i] || !diggable(i)) continue;
    const p = i * 4; d[p] = 255; d[p + 1] = 236; d[p + 2] = 190; d[p + 3] = 150;
  }
  g.putImageData(img, 0, 0);
  world.planDirty = false;
}
function paintWater() {
  const d=ART.waterImg.data,w=world.water;let x0=GW,y0=GH,x1=-1,y1=-1;
  for(let y=0;y<GH;y++){
    const a=waterDirtyMin[y],b=waterDirtyMax[y];if(b<a)continue;
    for(let x=a;x<=b;x++){
      const i=y*GW+x,p=i*4,v=w[i],alpha=v<.03?0:Math.round(clamp(60+v*150,0,200));
      if(d[p+3]===alpha)continue;
      d[p]=70;d[p+1]=130;d[p+2]=170;d[p+3]=alpha;
      x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
    }
    waterDirtyMin[y]=GW;waterDirtyMax[y]=-1;
  }
  if(x1>=0)ART.wg.putImageData(ART.waterImg,0,0,x0,y0,x1-x0+1,y1-y0+1);
}

// ---------- céu, colinas, nuvens ----------
function buildSkyArt() {
  srand(99);
  // colinas distantes em duas camadas
  ART.hills = []; ART.seasonHills=[]; ART.seasonMix=[]; ART.hillBases=[];
  const specs = [
    { h: 260, base: [150, 172, 160], top: [176, 196, 182], trees: 34, treeCol: [[120, 146, 132], [136, 160, 140], [110, 136, 124]] },
    { h: 230, base: [104, 136, 84], top: [128, 156, 92], trees: 22, treeCol: [[78, 108, 60], [92, 124, 66], [104, 132, 70], [70, 96, 56]] },
  ];
  for (const spec of specs) {
    const index=ART.hills.length,seed=_seed,variants=[],bases=[];
    let endSeed=seed;
    for(let season=0;season<4;season++){
    _seed=seed;
    const tone=[[[158,184,162],[187,208,177]],[[150,172,160],[176,196,182]],[[185,151,104],[211,174,121]],[[151,151,132],[176,176,153]]][season];
    const nearTone=[[[111,154,86],[148,181,107]],[[104,136,84],[128,156,92]],[[159,112,60],[190,147,80]],[[136,130,94],[161,151,111]]][season];
    const cols=[spec.treeCol.map(v=>mixRGB(v,[118,172,95],.28)),spec.treeCol,[[183,116,57],[206,151,75],[157,98,52],[192,139,65]],spec.treeCol][season];
    const [base,top]=(index?nearTone:tone);
    const s={...spec,base,top,treeCol:cols};bases.push(base);
    const PAD = 150; // espaço para as copas das árvores
    const c = makeCanvas(2400, s.h + PAD), g = c.getContext('2d');
    g.translate(0, PAD);
    const ph = srr(0, 6);
    g.beginPath(); g.moveTo(0, s.h);
    for (let x = 0; x <= 2400; x += 12) g.lineTo(x, s.h * 0.45 + 34 * Math.sin(x * TAU / 2400 * 3 + ph) + 16 * Math.sin(x * TAU / 2400 * 10 + ph * 2));
    g.lineTo(2400, s.h); g.closePath();
    const gr = g.createLinearGradient(0, 0, 0, s.h); gr.addColorStop(0, rgb(s.top)); gr.addColorStop(1, rgb(s.base));
    g.fillStyle = gr; g.fill();
    g.globalCompositeOperation = 'source-atop';
    for (let k = 0; k < 2600; k++) { g.fillStyle = rgb(s.base, srr(0.08, 0.2), srr(-20, 24)); ellipse(g, srr(0, 2400), srr(0, s.h), srr(3, 16), srr(2, 6), srr(-0.3, 0.3)); g.fill(); }
    g.globalCompositeOperation = 'source-over';
    for (let k = 0; k < s.trees; k++) {
      const x = srr(0, 2400), y = s.h * 0.45 + 34 * Math.sin(x * TAU / 2400 * 3 + ph) + 16 * Math.sin(x * TAU / 2400 * 10 + ph * 2) + 6;
      const th = srr(40, 90) * (index===0 ? 0.7 : 1), st = _seed;
      paintTree(g, x, y, th, s.treeCol,season,index);
      if (x < 120 || x > 2280) { const keep = _seed; _seed = st; paintTree(g, x < 120 ? x + 2400 : x - 2400, y, th, s.treeCol,season,index); _seed = keep; }
    }
    variants.push(c);if(season===1)endSeed=_seed;
    }
    _seed=endSeed;ART.hills.push(variants[1]);ART.seasonHills.push(variants);ART.hillBases.push(bases);
  }
  // nuvens
  ART.clouds = [];
  for (let k = 0; k < 5; k++) {
    const c = makeCanvas(360, 150), g = c.getContext('2d');
    for (let j = 0; j < 46; j++) {
      const x = 180 + srr(-130, 130) * (1 - j / 70), y = 90 + srr(-34, 20) * (j / 46) - Math.abs(srr(0, 20));
      const r = srr(18, 44);
      const gr = g.createRadialGradient(x, y - r * 0.3, 2, x, y, r);
      gr.addColorStop(0, 'rgba(255,253,246,0.55)'); gr.addColorStop(0.7, 'rgba(250,244,232,0.25)'); gr.addColorStop(1, 'rgba(240,232,220,0)');
      g.fillStyle = gr; ellipse(g, x, y, r, r * 0.8); g.fill();
    }
    ART.clouds.push(c);
  }
  ART.cloudPos = Array.from({ length: 7 }, (_, k) => ({ x: srr(0, 3000), y: srr(30, 220), s: srr(0.6, 1.3), v: srr(4, 10), k: k % 5 }));
}
function paintTree(g, x, y, h, cols,season=1,layer=0) {
  g.strokeStyle = 'rgba(70,52,38,0.55)'; g.lineWidth = h * 0.06; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + h * 0.05, y - h * 0.5, x - h * 0.02, y - h * 0.7); g.stroke();
  // Galhos persistem nas quatro estações; nenhuma chamada aleatória extra muda a posição das árvores.
  g.strokeStyle=layer?'rgba(77,55,38,.58)':'rgba(86,83,67,.47)';
  for(const side of [-1,1])for(let j=0;j<3;j++){
    const bx=x+h*.025,by=y-h*(.40+j*.13),ex=x+side*h*(.22-j*.035),ey=y-h*(.63+j*.115);
    g.lineWidth=h*(.027-j*.004);g.beginPath();g.moveTo(bx,by);g.quadraticCurveTo(bx+side*h*.08,ey+h*.08,ex,ey);g.stroke();
    g.lineWidth=h*.012;g.beginPath();g.moveTo(ex-side*h*.06,ey+h*.06);g.lineTo(ex-side*h*.025,ey-h*.085);g.moveTo(ex,ey);g.lineTo(ex+side*h*.06,ey-h*.04);g.stroke();
  }
  for (let k = 0; k < 26; k++) {
    const a = srr(0, TAU), r = Math.sqrt(srnd()) * h * 0.38;
    const color=cols[Math.floor(hash1(_seed)*cols.length)],alpha=srr(.5,.85),shade=srr(-10,14),rx=h*srr(.1,.2),ry=h*srr(.08,.15),rot=srr(0,TAU);
    const px=x+Math.cos(a)*r,py=y-h*.78+Math.sin(a)*r*.62;
    if(season!==3){
      g.fillStyle=rgb(color,alpha,shade);ellipse(g,px,py,rx,ry,rot);g.fill();
      if(season===0&&k%3===0){
        g.fillStyle=layer?(k%2?'rgba(250,206,215,.8)':'rgba(255,238,197,.83)'):'rgba(242,223,216,.62)';
        for(let j=0;j<4;j++){const angle=j*TAU/4;ellipse(g,px+Math.cos(angle)*h*.018,py+Math.sin(angle)*h*.018,h*.023,h*.019);g.fill();}
      }
    }
  }
}
// Mistura premultiplicada em canvas reutilizável: folhas desaparecem sem duplicar a paisagem.
function seasonalHill(index,info){
  const set=ART.seasonHills[index],q=Math.round(info.blend*40)/40,first=info.idx,next=(first+1)%4;
  if(q<=0)return set[first];if(q>=1)return set[next];
  let b=ART.seasonMix[index];if(!b){const canvas=makeCanvas(set[0].width,set[0].height);b={canvas,g:canvas.getContext('2d'),key:''};ART.seasonMix[index]=b;}
  const key=first+':'+q;if(b.key!==key){
    const g=b.g;g.clearRect(0,0,b.canvas.width,b.canvas.height);
    g.globalCompositeOperation='source-over';g.globalAlpha=1-q;g.drawImage(set[first],0,0);
    g.globalCompositeOperation='lighter';g.globalAlpha=q;g.drawImage(set[next],0,0);
    g.globalCompositeOperation='source-over';g.globalAlpha=1;b.key=key;
  }return b.canvas;
}
function buildPaper() {
  const c = makeCanvas(256, 256), g = c.getContext('2d');
  const img = g.createImageData(256, 256), d = img.data;
  for (let i = 0; i < 256 * 256; i++) {
    const n = hash1(i * 2654435761 >>> 0) * 0.6 + hash1((i >> 3) * 97) * 0.4;
    const v = 128 + (n - 0.5) * 70; d[i * 4] = v; d[i * 4 + 1] = v * 0.96; d[i * 4 + 2] = v * 0.88; d[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  for (let k = 0; k < 220; k++) { g.strokeStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '60,40,20'},0.06)`; g.lineWidth = rr(0.5, 1.5); g.beginPath(); const x = rr(0, 256), y = rr(0, 256); g.moveTo(x, y); g.lineTo(x + rr(-20, 20), y + rr(-6, 6)); g.stroke(); }
  return c;
}

// ---------- sprites (fungo, folhas) ----------
function buildSprites() {
  ART.fungus=[];ART.fungusAutumn=[];
  // Cache de 18 massas irregulares: borda porosa, fibras e restos de substrato.
  for(let k=0;k<18;k++){
    const c=makeCanvas(64,64),g=c.getContext('2d'),rnd=n=>hash1(k*17389+n*719+83);
    const cx=32,cy=34,rx=16+rnd(1)*7,ry=12+rnd(2)*7;
    const nodes=[];
    for(let j=0;j<28;j++){
      const a=j*TAU/28,r=.72+rnd(j+9)*.38;
      nodes.push([cx+Math.cos(a)*rx*r,cy+Math.sin(a)*ry*r]);
    }
    g.beginPath();for(let j=0;j<nodes.length;j++){
      const p=nodes[j],n=nodes[(j+1)%nodes.length],m=[(p[0]+n[0])*.5,(p[1]+n[1])*.5];
      if(j===0)g.moveTo((nodes[27][0]+p[0])*.5,(nodes[27][1]+p[1])*.5);
      g.quadraticCurveTo(p[0],p[1],m[0],m[1]);
    }g.closePath();g.fillStyle='#8f876c';g.fill();g.save();g.clip();
    const gr=g.createRadialGradient(26,25,3,33,35,29);gr.addColorStop(0,'#e0dbc0');gr.addColorStop(.55,'#bdb69a');gr.addColorStop(1,'#80775d');g.fillStyle=gr;g.fillRect(0,0,64,64);
    for(let j=0;j<115;j++){
      const a=rnd(j*7+200)*TAU,r=Math.sqrt(rnd(j*7+201)),x=cx+Math.cos(a)*rx*r,y=cy+Math.sin(a)*ry*r;
      const sz=.8+rnd(j*7+202)*3.2,l=Math.floor(160+rnd(j*7+203)*75);
      g.fillStyle='rgba(86,72,49,.23)';ellipse(g,x+.6,y+.9,sz*1.05,sz*.85);g.fill();
      g.fillStyle='rgb('+l+','+(l-5)+','+(l-22)+')';ellipse(g,x,y,sz,sz*(.55+rnd(j*7+204)*.4),a);g.fill();
      if(j%3===0){g.strokeStyle='rgba(248,244,221,.4)';g.lineWidth=.65;g.beginPath();g.moveTo(x-1,y);g.quadraticCurveTo(x+sz,y-2,x+sz*1.6,y+.4);g.stroke();}
    }
    for(let j=0;j<5+k%4;j++){
      const a=rnd(j*9+1500)*TAU,r=.3+rnd(j*9+1501)*.65;
      g.save();g.translate(cx+Math.cos(a)*rx*r,cy+Math.sin(a)*ry*r);g.rotate(a);
      const len=3+rnd(j*9+1502)*5;g.fillStyle=['#788b43','#a1a463','#596c35','#928650'][j%4];leafShape(g,len,1.2+rnd(j*9+1503),.45);g.fill();
      g.strokeStyle='rgba(222,218,165,.55)';g.lineWidth=.45;g.beginPath();g.moveTo(.4,0);g.lineTo(len*.8,0);g.stroke();g.restore();
    }
    g.restore();ART.fungus.push(c);
    // Mesma massa branca, apenas os fragmentos vegetais ganham tons de outono.
    const ac=makeCanvas(64,64),ag=ac.getContext('2d');ag.drawImage(c,0,0);
    const img=ag.getImageData(0,0,64,64),d=img.data;for(let p=0;p<d.length;p+=4){const r=d[p],g=d[p+1],b=d[p+2];if(d[p+3]>0&&g>b+18&&g>=r*.93&&r<170){d[p]=Math.min(255,r+45);d[p+1]=Math.max(0,g-20);d[p+2]=Math.max(0,b-12);}}ag.putImageData(img,0,0);ART.fungusAutumn.push(ac);
  }
}

// folha (forma) em coordenadas locais
function leafShape(g, len, wid, cut) {
  g.beginPath();
  g.moveTo(0, 0);
  g.bezierCurveTo(len * 0.25, -wid, len * 0.75, -wid * 0.9, len, 0);
  if (cut > 0) {
    const r = len * 0.22 * cut;
    g.lineTo(len - r * 0.3, r * 0.4);
    g.arc(len * 0.72, wid * 0.5, r, -0.2, Math.PI * 0.9, false);
  }
  g.bezierCurveTo(len * 0.7, wid * 0.95, len * 0.25, wid * 0.9, 0, 0);
  g.closePath();
}

// ---------- detalhe fino do solo (só de perto) ----------
// Um ladrilho de grãos, seixos e radicelas, pintado uma vez em 4x e aplicado como padrão
// apenas sobre a terra sólida visível. Longe do zoom não custa nada.
const SOIL_TILE = 96, SOIL_RES = 4;
function soilGrainPattern(g) {
  if (ART.soilGrain) return ART.soilGrain;
  const c = makeCanvas(SOIL_TILE * SOIL_RES, SOIL_TILE * SOIL_RES), q = c.getContext('2d');
  q.scale(SOIL_RES, SOIL_RES); srand(4242);
  const wrap = (f) => { for (const ox of [-SOIL_TILE, 0, SOIL_TILE]) for (const oy of [-SOIL_TILE, 0, SOIL_TILE]) { q.save(); q.translate(ox, oy); f(); q.restore(); } };
  for (let k = 0; k < 420; k++) { const x = srr(0, SOIL_TILE), y = srr(0, SOIL_TILE), r = srr(0.18, 0.55), dark = srr(0, 1) < 0.62; wrap(() => { q.fillStyle = dark ? `rgba(40,18,8,${srr(.18, .38)})` : `rgba(255,214,170,${srr(.12, .28)})`; ellipse(q, x, y, r, r * srr(.6, 1)); q.fill(); }); }
  for (let k = 0; k < 9; k++) { const x = srr(0, SOIL_TILE), y = srr(0, SOIL_TILE), r = srr(0.9, 1.8), a = srr(0, 3); wrap(() => { q.fillStyle = 'rgba(60,32,18,.35)'; ellipse(q, x + .25, y + .35, r, r * .7, a); q.fill(); q.fillStyle = `rgba(${srr(150, 190) | 0},${srr(120, 150) | 0},${srr(96, 120) | 0},.55)`; ellipse(q, x, y, r, r * .7, a); q.fill(); q.fillStyle = 'rgba(255,240,220,.35)'; ellipse(q, x - r * .3, y - r * .3, r * .35, r * .2, a); q.fill(); }); }
  for (let k = 0; k < 4; k++) { let x = srr(0, SOIL_TILE), y = srr(0, SOIL_TILE), a = srr(0, TAU); const pts = [[x, y]]; for (let s = 0; s < 6; s++) { a += srr(-.6, .6); x += Math.cos(a) * 2.2; y += Math.sin(a) * 2.2; pts.push([x, y]); } wrap(() => { q.strokeStyle = 'rgba(214,170,120,.22)'; q.lineWidth = .35; q.lineCap = 'round'; q.beginPath(); pts.forEach(([px, py], i) => i ? q.lineTo(px, py) : q.moveTo(px, py)); q.stroke(); }); }
  const p = g.createPattern(c, 'repeat'); p.setTransform(new DOMMatrix([1 / SOIL_RES, 0, 0, 1 / SOIL_RES, 0, 0]));
  return (ART.soilGrain = p);
}
function drawSoilGrain(g, V, sc) {
  const a = clamp((sc - 1.3) / 0.9, 0, 1); if (a <= 0.02) return;
  const x0 = clamp(Math.floor(V.x0 / CS), 1, GW - 2), x1 = clamp(Math.ceil(V.x1 / CS), 1, GW - 2);
  const y0 = clamp(Math.floor(V.y0 / CS), 1, GH - 2), y1 = clamp(Math.ceil(V.y1 / CS), 1, GH - 2);
  const solid = i => { const t = world.cell[i]; return t === SOIL || t === MOUND; };
  g.save(); g.globalAlpha = a; g.fillStyle = soilGrainPattern(g); g.beginPath();
  for (let y = y0; y <= y1; y++) {
    let run = -1;
    for (let x = x0; x <= x1 + 1; x++) {
      const i = y * GW + x, ok = x <= x1 && solid(i) && solid(i - 1) && solid(i + 1) && solid(i - GW) && solid(i + GW);
      if (ok && run < 0) run = x;
      else if (!ok && run >= 0) { g.rect(run * CS, y * CS, (x - run) * CS, CS); run = -1; }
    }
  }
  g.fill(); g.restore();
}
// terra arrancada do topo do monte (granizo): apaga a pintura daquela célula
function moundErodeVisual(i) {
  const sg = ART.sg; if (!sg) return;
  sg.globalCompositeOperation = 'destination-out'; blobPath(sg, i, 1.15); sg.fillStyle = '#000'; sg.fill(); sg.globalCompositeOperation = 'source-over';
  const below = i + GW; if (world.cell[below] === MOUND && typeof moundVisual === 'function') moundVisual(below, true);
  // Sem monte por cima, o chão volta à cor natural: não fica mancha laranja sob a grama.
  else if (world.cell[below] === SOIL) fillVisual(below);
  markDirty(i, MOUND_VIS_PAD); markGrassDirty(i);
}
