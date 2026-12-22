'use strict';
// ============================================================
//  MUNDO: grade de solo escavável, campos de distância, água
// ============================================================
const CS = 8;               // tamanho da célula em px de mundo
const GW = 360, GH = 180;   // largura/altura da grade (mundo grande: formigueiros gigantes)
const WW = GW * CS, WH = GH * CS;
const SURF = 34;            // linha nominal do chão
const MOUND_LIMIT = SURF - 16;
const NCELL = GW * GH;
const CM_PER_CELL = 4;      // escala exibida: 1 célula ≈ 4 cm

const AIR = 0, SOIL = 1, DUG = 2, ROCK = 3, MOUND = 4;
const UNREACH = 65535;

const ROOM_NONE = 0, ROOM_ROYAL = 1, ROOM_GARDEN = 2, ROOM_NURSERY = 3, ROOM_TRASH = 4;
const ROOMS = [
  null,
  { id: 1, key: 'royal', name: 'Câmara real', color: [222, 166, 64], tip: 'Onde a rainha vive e põe os ovos. Melhor bem funda.' },
  { id: 2, key: 'garden', name: 'Jardim de fungos', color: [236, 236, 214], tip: 'As folhas viram fungo aqui: é a comida da colônia. Precisa de umidade.' },
  { id: 3, key: 'nursery', name: 'Berçário', color: [238, 170, 160], tip: 'Ovos, larvas e pupas ficam aqui, cuidados pelas babás.' },
  { id: 4, key: 'trash', name: 'Lixeira', color: [128, 120, 92], tip: 'Restos do jardim. Sem lixeira o fungo adoece.' },
];

const world = {
  seed: 1,
  cell: new Uint8Array(NCELL),
  room: new Uint8Array(NCELL),
  plan: new Uint8Array(NCELL),
  prog: new Float32Array(NCELL),
  water: new Float32Array(NCELL),
  junk: new Uint8Array(NCELL),
  block: new Uint8Array(NCELL),         // obstáculos na superfície (galhos caídos)
  infect: new Uint8Array(NCELL),        // contaminação do jardim (0..255)
  fieldsVer: 0, graphVer: 0,          // lixo guardado em cada célula de lixeira (0..4)
  chamberAt: new Int16Array(NCELL).fill(-1),
  chambers: [],                         // {id, type, cells, field}
  fungus: new Float32Array(NCELL),
  walk: new Uint8Array(NCELL),
  top: new Int16Array(GW),
  naturalTop:new Int16Array(GW),
  treasure: new Map(),       // célula -> id de curiosidade
  fields: {},
  fieldsDirty: true,
  roomsDirty: true,
  planDirty: true,
  wet: false,
  entrances: [],             // colunas com olheiro
  stats: { plan: 0, dug: 0, rooms: [0, 0, 0, 0, 0], maxDepth: 0, olheiros: 0, gardenCells: [], nurseryCells: [], royalCells: [], trashCells: [] },
};
for (const k of ['out', 'dig', 'r1', 'r2', 'r3', 'r4', 'inv']) world.fields[k] = new Uint16Array(NCELL).fill(UNREACH);

// Índice de água: mantém as linhas molhadas e os pixels alterados, sem mudar a física.
const waterRowCount=new Uint16Array(GH),waterDirtyMin=new Int16Array(GH).fill(GW),waterDirtyMax=new Int16Array(GH).fill(-1);
function resetWaterIndex(){
  waterRowCount.fill(0);
  waterDirtyMin.fill(0);waterDirtyMax.fill(GW-1);
  if(typeof ART!=='undefined')ART.waterNeeds=true;
  for(let i=0;i<NCELL;i++)if(world.water[i]>0)waterRowCount[(i/GW)|0]++;
}
function setWater(i,value){
  const w=world.water,old=w[i];w[i]=value;const next=w[i];
  if(old===next)return;
  if(typeof ART!=='undefined')ART.waterNeeds=true;
  const y=(i/GW)|0,x=i%GW;
  if(old<=0&&next>0)waterRowCount[y]++;
  else if(old>0&&next<=0)waterRowCount[y]--;
  if(x<waterDirtyMin[y])waterDirtyMin[y]=x;
  if(x>waterDirtyMax[y])waterDirtyMax[y]=x;
}
const idx = (x, y) => y * GW + x;
const cx = i => i % GW;
const cy = i => (i / GW) | 0;
const isSolidT = t => t === SOIL || t === ROCK || t === MOUND;
// Reserva apenas a pequena base de cada galeria, sem mudar a geometria ou a navegação.
function journeyReserved(i){
  if(!Number.isInteger(i)||i<0||i>=NCELL||!Array.isArray(colony.journeyEntrances))return false;
  const x=cx(i),y=cy(i);
  return colony.journeyEntrances.some(r=>Array.isArray(r)&&Number.isInteger(r[0])&&(r[1]>colony.time||colony.journeyBoard&&colony.journeyActiveSite===r[0])&&Math.abs(cx(r[0])-x)<=1&&Math.abs(cy(r[0])-y)<=1);
}
const diggable = i => { const t = world.cell[i]; return (t === SOIL || t === MOUND)&&!journeyReserved(i); };
const cellAt = (x, y) => idx(clamp((x / CS) | 0, 0, GW - 1), clamp((y / CS) | 0, 0, GH - 1));
const depthCm = y => Math.max(0, (y - SURF)) * CM_PER_CELL;

const SURFACE_ROWS=SURF+8;
let surfaceTerrainDirty=true;
function invalidateSurfaceTerrain(i){
  if(cy(i)<SURFACE_ROWS){surfaceTerrainDirty=true;}
}
// Fundo de corte: espaços entre duas paredes, conectados a uma galeria.
// O céu permanece céu nas encostas abertas; nenhuma célula sólida é inventada.
function surfaceVoidMap(){
  const h=SURFACE_ROWS,n=h*GW,candidate=new Uint8Array(n),inside=new Uint8Array(n),q=new Int32Array(n);
  let head=0,tail=0;
  const add=i=>{if(candidate[i]&&!inside[i]){inside[i]=1;q[tail++]=i;}};
  for(let y=0;y<h;y++){
    let left=-1;
    for(let x=0;x<GW;x++){
      if(!isSolidT(world.cell[idx(x,y)]))continue;
      if(left>=0&&x-left<=10)for(let j=left+1;j<x;j++)candidate[idx(j,y)]=1;
      left=x;
    }
  }
  for(let x=0;x<GW;x++){
    let roof=false;
    for(let y=0;y<h;y++){
      const i=idx(x,y),t=world.cell[i];
      if(isSolidT(t)){roof=true;continue;}
      if(y>=(world.naturalTop[x]||SURF)||roof)candidate[i]=1;
      if(t===DUG&&(candidate[i]||world.room[i])){candidate[i]=1;add(i);}
    }
  }
  while(head<tail){
    const i=q[head++],x=cx(i),y=cy(i);
    if(x>0)add(i-1);if(x<GW-1)add(i+1);if(y>0)add(i-GW);if(y<h-1)add(i+GW);
  }
  return inside;
}
// Só retira terra realmente solta, sem conexão sólida com o solo natural.
function repairSurfaceTerrain(protectedCells=new Set()){
  if(!surfaceTerrainDirty)return 0;
  surfaceTerrainDirty=false;
  const h=SURFACE_ROWS,n=h*GW,seen=new Uint8Array(n),q=new Int32Array(n);
  let head=0,tail=0,changed=0;
  const add=i=>{if(!seen[i]&&isSolidT(world.cell[i])){seen[i]=1;q[tail++]=i;}};
  for(let x=0;x<GW;x++)for(let y=world.naturalTop[x]||SURF;y<h;y++)add(idx(x,y));
  while(head<tail){
    const i=q[head++],x=cx(i),y=cy(i);
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      const xx=x+dx,yy=y+dy;if(xx>=0&&xx<GW&&yy>=0&&yy<h)add(idx(xx,yy));
    }
  }
  const preserve=i=>protectedCells.has(i)||world.room[i]||world.fungus[i]||world.junk[i]||world.water[i]>.01||world.infect[i]||world.plan[i]||world.treasure.has(i)||world.block[i];
  const clear=i=>{
    world.cell[i]=AIR;world.prog[i]=0;changed++;
    if(typeof ART!=='undefined'&&ART.sg&&typeof markDirty==='function'){markDirty(i,CS*12);ART.grassDirty=true;ART.grassFull=true;}
  };
  for(let i=0;i<n;i++)if(cy(i)<(world.naturalTop[cx(i)]||SURF)&&!seen[i]&&(world.cell[i]===MOUND||world.cell[i]===SOIL)&&!preserve(i))clear(i);
  const inside=surfaceVoidMap();
  for(let i=0;i<n;i++)if(cy(i)<(world.naturalTop[cx(i)]||SURF)&&world.cell[i]===DUG&&!inside[i]&&!preserve(i))clear(i);
  if(changed){
    for(let x=0;x<GW;x++)recalcTop(x);
    for(let i=0;i<Math.min(NCELL,n+GW);i++)world.walk[i]=computeWalk(i);invalidateNavAll();
    world.fieldsDirty=world.roomsDirty=world.planDirty=true;
  }
  return changed;
}
// Restos que ninguém alcança: covinhas rasas sem ligação com o ninho, falhas estreitas no chão
// e montinhos longe de uma entrada de verdade. `livre(x0,x1)` diz se não há ninguém por ali;
// `maduro(chave)` deixa esperar antes de mexer durante a partida.
const COVA_MAX=12,MONTINHO_MAX=30,GRAO_MAX=8,CONE_FALSO_MAX=80;
function limparRestosDaSuperficie({protectedCells=new Set(),livre=()=>true,maduro=()=>true}={}){
  const natural=x=>world.naturalTop[x]||SURF,topo=x=>world.cell[idx(x,world.top[x])];
  const conteudo=i=>protectedCells.has(i)||world.room[i]||world.fungus[i]||world.junk[i]||world.infect[i]||world.block[i]||world.treasure.has(i);
  const covas=[],reais=[],visto=new Set();
  for(let x=1;x<GW-1;x++){
    const i=idx(x,world.top[x]);if(world.cell[i]!==DUG)continue;
    if(visto.has(i)){if(!covas.some(c=>c.includes(i)))reais.push(x);continue;}
    const grupo=[i],tem=new Set(grupo);let raso=true;
    for(let k=0;k<grupo.length&&raso;k++){
      const a=grupo[k];if(cy(a)>natural(cx(a))+3){raso=false;break;}
      for(const [dx,dy] of NB){const xx=cx(a)+dx,yy=cy(a)+dy;if(xx<0||xx>=GW||yy<0||yy>=GH)continue;const j=idx(xx,yy);if(world.cell[j]===DUG&&!tem.has(j)){tem.add(j);grupo.push(j);}}
      if(grupo.length>COVA_MAX)raso=false;
    }
    if(raso){for(const j of grupo)visto.add(j);covas.push(grupo);}else reais.push(x);
  }
  // Sem uma entrada ligada ao ninho (fundação), nada é resto.
  if(!reais.length)return 0;
  let n=0;const pintar=[],mexidas=new Set();
  const troca=(i,t)=>{world.cell[i]=t;world.prog[i]=0;world.plan[i]=0;setWater(i,0);pintar.push(i);mexidas.add(cx(i));n++;};
  for(const c of covas){
    const xs=c.map(cx),x0=Math.min(...xs),x1=Math.max(...xs);
    // Obra em andamento ou passagem reservada: ainda não é resto.
    if(c.some(i=>conteudo(i)||world.plan[i]||journeyReserved(i)||NB.some(([dx,dy])=>{const j=i+dy*GW+dx;return j>=0&&j<NCELL&&world.plan[j]&&diggable(j);}))||!livre(x0-1,x1+1)||!maduro('c'+Math.min(...c)+':'+c.length)){reais.push(...c.filter(i=>cy(i)===world.top[cx(i)]).map(cx));continue;}
    for(const i of c.slice().sort((a,b)=>a-b)){const x=cx(i),y=cy(i);troca(i,y>=natural(x)?SOIL:world.cell[i-GW]===AIR?AIR:MOUND);}
    for(let x=x0;x<=x1;x++)recalcTop(x);
  }
  // Falha estreita: ar abaixo da linha natural do chão, que nenhuma ferramenta preenche.
  for(let x=2;x<GW-2;x++){
    const funda=k=>world.top[k]>natural(k)&&topo(k)!==DUG;
    if(!funda(x))continue;let fim=x;while(fim<GW-3&&funda(fim+1))fim++;
    let ok=fim-x<4&&livre(x-1,fim+1)&&maduro('f'+x+':'+fim);
    for(let k=x;ok&&k<=fim;k++)if(world.top[k]-natural(k)>3)ok=false;
    if(ok)for(let k=x;k<=fim;k++){for(let y=natural(k);y<world.top[k];y++)troca(idx(k,y),SOIL);recalcTop(k);}
    x=fim;
  }
  for(let x=2;x<GW-2;x++){
    const alto=k=>world.top[k]<natural(k)&&(topo(k)===MOUND||topo(k)===SOIL);
    if(!alto(x))continue;let fim=x;while(fim<GW-3&&alto(fim+1))fim++;
    let tam=0,preso=false,solo=false,falso=false;
    for(let k=x;k<=fim;k++){
      if(topo(k)===SOIL)solo=true;if(mexidas.has(k)||mexidas.has(k-1)||mexidas.has(k+1))falso=true;
      for(let y=world.top[k];y<natural(k);y++){const i=idx(k,y);tam++;if(world.cell[i]===DUG||world.cell[i]===ROCK||conteudo(i)||journeyReserved(i))preso=true;}
    }
    const perto=Math.min(...reais.map(e=>e<x?x-e:e>fim?e-fim:0));
    const resto=perto>2&&(tam<=GRAO_MAX||perto>CONE_REACH&&!solo&&(tam<=MONTINHO_MAX||falso&&tam<=CONE_FALSO_MAX));
    if(resto&&!preso&&livre(x-1,fim+1)&&maduro('m'+x+':'+fim))for(let k=x;k<=fim;k++){for(let y=world.top[k];y<natural(k);y++)troca(idx(k,y),AIR);recalcTop(k);}
    x=fim;
  }
  if(n){
    for(const x of mexidas)for(let xx=x-1;xx<=x+1;xx++)for(let y=1;y<SURFACE_ROWS+1;y++){const i=idx(xx,y);world.walk[i]=computeWalk(i);}
    invalidateNavAll();surfaceTerrainDirty=true;world.fieldsDirty=world.roomsDirty=world.planDirty=true;
    if(typeof ART!=='undefined'&&ART.sg)for(const i of pintar){if(world.cell[i]===AIR){if(typeof moundErodeVisual==='function')moundErodeVisual(i);}else terrainHooks.fill&&terrainHooks.fill(i);}
  }
  return n;
}
function computeWalk(i) {
  if (world.block[i]) return 0;
  const t = world.cell[i];
  if (t === DUG) return 1;
  if (t === AIR) {
    const y = cy(i);
    if (y >= GH - 1 || y < 1) return 0;
    const b = world.cell[i + GW];
    if (isSolidT(b) || world.block[i + GW] || (b===DUG&&y+1===world.top[cx(i)])) return 1;
    // escalar paredes: ar ao lado de terra sólida
    const x = i % GW;
    if (y > MOUND_LIMIT - 2 && ((x > 0 && isSolidT(world.cell[i - 1])) || (x < GW - 1 && isSolidT(world.cell[i + 1])))) return 1;
    return 0;
  }
  return 0;
}
function refreshWalkAround(i,terrainChanged=true) {
  const x=cx(i),y=cy(i);
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    const xx=x+dx,yy=y+dy;if(xx>=0&&xx<GW&&yy>=0&&yy<GH){const j=idx(xx,yy);world.walk[j]=computeWalk(j);}
  }
  invalidateNavAround(i);if(terrainChanged)invalidateSurfaceTerrain(i);
}
function recalcTop(x) {
  let y = 0; while (y < GH && world.cell[idx(x, y)] === AIR) y++;
  world.top[x] = y;
}

// ---------- geração ----------
function generateWorld(seed) {
  resetNavigation();
  surfaceTerrainDirty=true; world.seed = seed; srand(seed);
  const { cell, room, plan, prog, water, fungus } = world;
  cell.fill(SOIL); room.fill(0); plan.fill(0); prog.fill(0); water.fill(0); resetWaterIndex(); fungus.fill(0); world.junk.fill(0); world.block.fill(0); world.infect.fill(0);
  world.treasure.clear();
  const p1 = srr(0, 6), p2 = srr(0, 6);
  for (let x = 0; x < GW; x++) {
    const t = Math.round(SURF + 1.6 * Math.sin(x * 0.045 + p1) + 1.0 * Math.sin(x * 0.12 + p2));
    world.naturalTop[x]=t;
    for (let y = 0; y < t; y++) cell[idx(x, y)] = AIR;
  }
  // rocha de fundo e bordas
  for (let x = 0; x < GW; x++) { cell[idx(x, GH - 1)] = ROCK; cell[idx(x, GH - 2)] = ROCK; }
  for (let y = SURF - 2; y < GH; y++) { if (cell[idx(0, y)] !== AIR) cell[idx(0, y)] = ROCK; if (cell[idx(GW - 1, y)] !== AIR) cell[idx(GW - 1, y)] = ROCK; }
  // pedras espalhadas
  const mid = GW / 2;
  for (let k = 0; k < 26; k++) {
    const rx = srr(1.4, 4.2), ry = rx * srr(0.55, 0.9);
    const x0 = srr(4, GW - 4), y0 = srr(SURF + 6, GH - 4);
    if (Math.abs(x0 - mid) < 14 && y0 < SURF + 30) continue;
    for (let y = Math.floor(y0 - ry); y <= y0 + ry; y++) for (let x = Math.floor(x0 - rx); x <= x0 + rx; x++) {
      if (x < 1 || x >= GW - 1 || y < SURF || y >= GH) continue;
      const d = ((x - x0) / rx) ** 2 + ((y - y0) / ry) ** 2;
      if (d < 1 + srr(-0.25, 0.1)) cell[idx(x, y)] = ROCK;
    }
  }
  // tesouros enterrados (viram curiosidades)
  const spots = [['ambar', 0.25, 0.7], ['semente', 0.6, 0.25], ['osso', 0.78, 0.55], ['concha', 0.12, 0.4], ['fossil', 0.45, 0.85]];
  for (const [id, fx, fy] of spots) {
    let x = Math.round(fx * GW + srr(-8, 8)), y = Math.round(SURF + 8 + fy * (GH - SURF - 14));
    x = clamp(x, 3, GW - 4); y = clamp(y, SURF + 6, GH - 4);
    const i = idx(x, y); cell[i] = SOIL; world.treasure.set(i, id);
  }
  for (let x = 0; x < GW; x++) recalcTop(x);
  for (let i = 0; i < NCELL; i++) world.walk[i] = computeWalk(i);
  world.fieldsDirty = world.roomsDirty = world.planDirty = true;
}

// ---------- alterações de terreno ----------
const terrainHooks = { carve: null, fill: null, mound: null, treasure: null, rooms: null };

function digCell(i) {
  if(journeyReserved(i))return false;
  // Terra solta sai sempre pelo topo: cavar por baixo de um grão novo abriria um buraco falso na superfície.
  if(world.cell[i]===MOUND&&!world.room[i]&&looseDirt(i)){
    const alto=idx(cx(i),world.top[cx(i)]);
    if(alto!==i&&world.cell[alto]===MOUND&&!world.room[alto]&&!world.block[alto]){world.prog[i]=0;return digCell(alto);}
  }
  const t = world.cell[i];
  if (t !== SOIL && t !== MOUND) return false;
  const x0=cx(i),y0=cy(i),exposed=y0<(world.naturalTop[x0]||SURF)&&!world.room[i]&&y0===world.top[x0]&&world.cell[i-GW]===AIR;
  world.cell[i] = exposed?AIR:DUG; world.plan[i] = 0; world.prog[i] = 0;
  const x = cx(i); if (cy(i) <= world.top[x]) recalcTop(x);
  refreshWalkAround(i);
  if(exposed){if(typeof moundErodeVisual==='function')moundErodeVisual(i);}else terrainHooks.carve && terrainHooks.carve(i);
  if (world.treasure.has(i)) { const id = world.treasure.get(i); world.treasure.delete(i); terrainHooks.treasure && terrainHooks.treasure(id, i); }
  world.fieldsDirty = world.planDirty = true;
  return true;
}
function fillCell(i) {
  if(journeyReserved(i))return false;
  if (world.cell[i] !== DUG) return false;
  world.cell[i] = cy(i)<(world.naturalTop[cx(i)]||SURF)?MOUND:SOIL; world.room[i] = 0; setWater(i,0); world.fungus[i] = 0; world.junk[i] = 0; world.infect[i] = 0;
  const x = cx(i); if (cy(i) <= world.top[x] + 1) recalcTop(x);
  refreshWalkAround(i);
  terrainHooks.fill && terrainHooks.fill(i);
  world.fieldsDirty = world.roomsDirty = true;
  return true;
}
// Aterro manual, sobre terra apoiada; a curva limita somente depósitos automáticos.
function buildSurfaceCell(i){const x=cx(i),y=cy(i);if(world.cell[i]!==AIR||y<MOUND_LIMIT||y>=(world.naturalTop[x]||SURF)||!isSolidT(world.cell[i+GW])||world.block[i]||world.plan[i]||world.room[i])return false;world.cell[i]=MOUND;recalcTop(x);refreshWalkAround(i);terrainHooks.mound&&terrainHooks.mound(i);world.fieldsDirty=world.roomsDirty=true;return true;}
// deposita uma porção de terra na superfície, perto da coluna x (forma o murundum)
// Altura máxima do monte em cada coluna: perto do olheiro é mais alto e cai em curva,
// formando um cone arredondado (sem topo reto).
function moundCap(x) {
  let d = 99; for (const e of world.entrances) d = Math.min(d, Math.abs(e - x));
  if (d === 99) return world.naturalTop[x]||SURF;
  // topo arredondado (parábola suave) que encontra a encosta natural de 45°
  const scar = typeof colony !== "undefined" && colony.moundScar > 0 ? Math.round(colony.moundScar * Math.max(0, 1 - d / 6)) : 0;
  return Math.min(world.naturalTop[x]||SURF,MOUND_LIMIT + 3 + scar + Math.max(0,d-1));
}
// Além desta distância das entradas, a terra não faz parte de nenhum cone.
const CONE_REACH = 15;
function nearestEntrance(x) {
  let best = -1; for (const e of world.entrances) if (best < 0 || Math.abs(e - x) < Math.abs(best - x)) best = e;
  return best;
}
function looseDirt(i) {
  if (world.cell[i] !== MOUND || !world.entrances.length) return false;
  return Math.abs(nearestEntrance(cx(i)) - cx(i)) > CONE_REACH;
}
// Leva um grão do topo de uma coluna para outra, sem criar nem perder terra.
function moveSurfaceGrain(from, to) {
  const i = idx(from, world.top[from]), j = idx(to, world.top[to] - 1);
  if (world.cell[i] !== MOUND || world.plan[i] || world.room[i] || world.block[i]) return false;
  if (!buildSurfaceCell(j)) return false;
  world.cell[i] = AIR; world.prog[i] = 0; recalcTop(from); refreshWalkAround(i); world.fieldsDirty = true;
  if (typeof moundErodeVisual === 'function') moundErodeVisual(i);
  return true;
}
// Alisa o cone: procura a troca de um grão que mais reduz picos e buracos da silhueta.
function smoothCone() {
  const usable = x => x > 2 && x < GW - 3 && !holeNear(x) && !(typeof plants !== 'undefined' && plants.some(p => Math.abs(p.x - x) <= 1));
  let best = null, gain = 1.5;
  for (const e of world.entrances) {
    const lo = Math.max(3, e - CONE_REACH), hi = Math.min(GW - 4, e + CONE_REACH), h = new Map();
    for (let x = lo - 1; x <= hi + 1; x++) if (!holeNear(x)) h.set(x, (world.naturalTop[x] || SURF) - world.top[x]);
    const rough = x => h.has(x - 1) && h.has(x) && h.has(x + 1) ? (h.get(x - 1) - 2 * h.get(x) + h.get(x + 1)) ** 2 : 0;
    for (let x = lo; x <= hi; x++) {
      if (!usable(x) || world.cell[idx(x, world.top[x])] !== MOUND) continue;
      for (let d = -4; d <= 4; d++) {
        const y = x + d; if (!d || y < lo || y > hi || !usable(y) || world.top[y] <= world.top[x]) continue;
        const near = new Set([x - 1, x, x + 1, y - 1, y, y + 1]);
        let before = 0, after = 0; for (const k of near) before += rough(k);
        h.set(x, h.get(x) - 1); h.set(y, h.get(y) + 1);
        for (const k of near) after += rough(k);
        h.set(x, h.get(x) + 1); h.set(y, h.get(y) - 1);
        if (before - after > gain) { gain = before - after; best = [x, y]; }
      }
    }
  }
  return best ? moveSurfaceGrain(best[0], best[1]) : false;
}
function depositSoil(x, depth = 0) {
  x = clamp(x | 0, 2, GW - 3);
  for (let step = 0; step < 10; step++) {
    const t = world.top[x];
    let moved = false;
    for (const s of (Math.random() < 0.5 ? [-1, 1] : [1, -1])) {
      const nx = x + s; if (nx < 2 || nx > GW - 3) continue;
      if (world.top[nx] > t + 1 && ![-1,0,1].some(k=>holeNear(nx+k))) { x = nx; moved = true; break; }
    }
    if (!moved) break;
  }
  const t = world.top[x];
  if ([-1,0,1].some(k=>holeNear(x+k))||typeof plants!=='undefined'&&plants.some(p=>Math.abs(p.x-x)<=1)) return false;
  if (t - 1 < moundCap(x)) {
    // o topo chegou ao limite: a terra escorre para a encosta mais próxima
    if (depth > 0) return false;
    const dir = Math.random() < 0.5 ? -1 : 1;
    for (const s of [dir, -dir]) for (let k = 1; k < 16; k++) {
      const nx = x + s * k; if (nx < 2 || nx > GW - 3) break;
      if (![-1,0,1].some(k=>holeNear(nx+k)) && world.top[nx] - 1 >= moundCap(nx)) return depositSoil(nx, depth + 1);
    }
    return false;
  }
  if(t<1||!isSolidT(world.cell[idx(x,t)]))return false;
  const i = idx(x, t - 1);
  if (world.cell[i] !== AIR) return false;
  world.cell[i] = MOUND;
  setWater(i,0);
  world.top[x] = t - 1;
  refreshWalkAround(i);
  terrainHooks.mound && terrainHooks.mound(i);
  world.fieldsDirty = true;
  return true;
}
// Saves antigos: apara topos acima da curva e devolve a terra às encostas (sem perder terra).
function reshapeMounds() {
  let moved = 0;
  for (let x = 2; x < GW - 2; x++) {
    while (world.cell[idx(x, world.top[x])] === MOUND && world.top[x] < moundCap(x)) {
      const i = idx(x, world.top[x]); world.cell[i] = AIR; world.top[x]++; moved++;
    }
  }
  let lost = 0;
  for (let k = 0; k < moved; k++) {
    const e = world.entrances.length ? world.entrances[k % world.entrances.length] : GW >> 1;
    let ok = false;
    for (let r = 3; r < 40 && !ok; r++) for (const s of k % 2 ? [1, -1] : [-1, 1]) if (!ok && depositSoil(e + s * r, 0)) ok = true;
    if (!ok) lost++;
  }
  if(moved)invalidateNavAll();return moved - lost;
}
// A silhueta do monte vem da terra sólida, não do primeiro pixel de túnel.
function moundEnvelope(x){
  let t=world.naturalTop[x]||SURF;
  for(let j=Math.max(1,x-16);j<=Math.min(GW-2,x+16);j++){
    const top=world.top[j];let y=top;
    while(y<t&&world.cell[idx(j,y)]===DUG)y++;
    if(world.cell[idx(j,y)]===MOUND)t=Math.min(t,y+Math.abs(j-x));
  }
  return t;
}
// Retira só resíduos de escavação expostos acima da silhueta; nunca toca câmaras ou conteúdo.
function repairExposedMoundTunnels(protectedCells=new Set()){
  const envelope=Array.from({length:GW},(_,x)=>moundEnvelope(x));let n=0;
  for(let x=1;x<GW-1;x++){
    let y=world.top[x];
    while(y<envelope[x]){
      const i=idx(x,y);
      if(world.cell[i]!==DUG||protectedCells.has(i)||world.room[i]||world.fungus[i]||world.junk[i]||world.water[i]>.01||world.infect[i]||world.plan[i])break;
      world.cell[i]=AIR;setWater(i,0);world.prog[i]=0;y++;n++;
    }
    recalcTop(x);
  }
  if(n){invalidateNavAll();world.fieldsDirty=world.roomsDirty=world.planDirty=true;}
  return n;
}
function validPlantGround(x){
  return x>=3&&x<GW-3&&world.cell[idx(x,world.top[x])]===SOIL&&world.top[x]>=(world.naturalTop[x]||SURF)-1&&!holeNear(x);
}
function repairPlantGrounds(){
  let removed=0;
  for(let j=plants.length-1;j>=0;j--){
    const p=plants[j];if(validPlantGround(p.x))continue;
    ECO.discardPlant(p);removed++;
  }
  return removed;
}
function holeNear(x) {
  for (let k = 0; k <= 0; k++) {
    const xx = x + k; if (xx < 0 || xx >= GW) continue;
    const t = world.top[xx];
    if (world.cell[idx(xx, t)] === DUG) return true;
  }
  return false;
}

// ---------- campos de distância (BFS multi-fonte) ----------
const BFSQ = new Int32Array(NCELL);
const NB = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
// A geometria é compartilhada por todos os campos. 0 = não calculada;
// os 8 bits seguintes guardam exatamente as mesmas arestas do BFS original.
const navOffsets=Int32Array.from(NB,([dx,dy])=>dy*GW+dx),navMasks=new Uint16Array(NCELL);
function navMask(i){
  const cached=navMasks[i];if(cached)return cached-1;
  const x=i%GW;let mask=0;
  for(let k=0;k<8;k++){const dx=NB[k][0],dy=NB[k][1],j=i+navOffsets[k];if(x+dx<0||x+dx>=GW||j<0||j>=NCELL||!world.walk[j])continue;if(dx&&dy&&isSolidT(world.cell[i+dx])&&isSolidT(world.cell[i+dy*GW]))continue;mask|=1<<k;}
  navMasks[i]=mask+1;return mask;
}
function invalidateNavAround(i){const x=i%GW,y=(i/GW)|0;for(let yy=Math.max(0,y-2);yy<=Math.min(GH-1,y+2);yy++)navMasks.fill(0,yy*GW+Math.max(0,x-2),yy*GW+Math.min(GW,x+3));}
function invalidateNavAll(){navMasks.fill(0);}
function runNavBfs(out,tail){let h=0,t=tail;while(h<t){const i=BFSQ[h++],d=out[i]+1;let mask=navMask(i);while(mask){const bit=mask&-mask,k=31-Math.clz32(bit),j=i+navOffsets[k];mask^=bit;if(out[j]>d){out[j]=d;BFSQ[t++]=j;}}}return t;}

function bfs(out, test) {
  out.fill(UNREACH);
  const walk = world.walk;
  let h = 0, t = 0;
  for (let i = 0; i < NCELL; i++) if (walk[i] && test(i)) { out[i] = 0; BFSQ[t++] = i; }
  t=runNavBfs(out,t);
  return t;
}
function digFrontier(i) {
  const x = i % GW;
  const c = world.plan;
  if (x > 0 && c[i - 1] && diggable(i - 1)) return true;
  if (x < GW - 1 && c[i + 1] && diggable(i + 1)) return true;
  if (i - GW >= 0 && c[i - GW] && diggable(i - GW)) return true;
  if (i + GW < NCELL && c[i + GW] && diggable(i + GW)) return true;
  return false;
}
// Snapshot da conectividade: alterações de plano/câmara não invalidam caminhos
// de destino fixo. Aberturas propagam só distâncias que diminuíram. Fechamentos
// usam BFS completo para impedir que uma região isolada mantenha distâncias antigas.
const navWalk=new Uint8Array(NCELL),navSolid=new Uint8Array(NCELL);
let navReady=false,navDelta={kind:'full',nodes:[],from:-1};
const navSources=new WeakMap(),navQueued=new Uint8Array(NCELL),navScratchSolid=new Uint8Array(NCELL);
function resetNavigation(){invalidateNavAll();navReady=false;world.graphVer++;navDelta={kind:'full',nodes:[],from:-1};}
function navEdge(i,j,dx,dy,walk,solid){
  return !!walk[i]&&!!walk[j]&&(!dx||!dy||!(solid[i+dx]&&solid[i+dy*GW]));
}
function updateNavigationGraph(){
  const previous=world.graphVer,walk=world.walk,solid=navScratchSolid,changed=[];
  for(let i=0;i<NCELL;i++){solid[i]=Number(isSolidT(world.cell[i]));if(walk[i]!==navWalk[i]||solid[i]!==navSolid[i])changed.push(i);}
  if(!navReady){invalidateNavAll();navReady=true;navWalk.set(walk);navSolid.set(solid);world.graphVer++;return navDelta={kind:'full',nodes:[],from:previous};}
  if(!changed.length)return navDelta={kind:'same',nodes:[],from:previous};
  for(const i of changed)invalidateNavAround(i);
  const affected=new Set();
  for(const i of changed){const x=i%GW,y=(i/GW)|0;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const xx=x+dx,yy=y+dy;if(xx>=0&&xx<GW&&yy>=0&&yy<GH)affected.add(yy*GW+xx);}
  }
  let removed=false,added=false;
  for(const i of affected){
    if(navWalk[i]&&!walk[i])removed=true;
    if(!navWalk[i]&&walk[i])added=true;
    const x=i%GW;
    for(const [dx,dy] of NB){
      const j=i+dy*GW+dx;if(x+dx<0||x+dx>=GW||j<0||j>=NCELL)continue;
      const a=navEdge(i,j,dx,dy,navWalk,navSolid),b=navEdge(i,j,dx,dy,walk,solid);
      if(a&&!b)removed=true;if(!a&&b)added=true;
    }
  }
  navWalk.set(walk);navSolid.set(solid);
  if(removed||added){world.graphVer++;return navDelta={kind:removed?'full':'add',nodes:[...affected],from:previous};}
  return navDelta={kind:'same',nodes:[],from:previous};
}
function bfsSources(out,sources){
  out.fill(UNREACH);let t=0;
  for(const i of sources)if(world.walk[i]&&out[i]!==0){out[i]=0;BFSQ[t++]=i;}
  runNavBfs(out,t);
}
// Fila circular com marca de presença: cada célula ocupa no máximo uma vaga.
function relaxNavigation(out,added,nodes){
  let head=0,tail=0,count=0;navQueued.fill(0);
  const enqueue=i=>{if(navQueued[i])return;navQueued[i]=1;BFSQ[tail]=i;tail=(tail+1)%NCELL;count++;};
  for(const i of added)if(world.walk[i]&&out[i]!==0){out[i]=0;enqueue(i);}
  for(const i of nodes)if(world.walk[i]){
    let best=out[i],mask=navMask(i);
    while(mask){const bit=mask&-mask,j=i+navOffsets[31-Math.clz32(bit)];mask^=bit;if(out[j]<UNREACH&&out[j]+1<best)best=out[j]+1;}
    if(best<out[i]){out[i]=best;enqueue(i);}
    else if(best<UNREACH)enqueue(i);
  }
  while(count){
    const i=BFSQ[head];head=(head+1)%NCELL;count--;navQueued[i]=0;
    const d=out[i]+1;if(d>=UNREACH)continue;let mask=navMask(i);
    while(mask){const bit=mask&-mask,j=i+navOffsets[31-Math.clz32(bit)];mask^=bit;if(out[j]>d){out[j]=d;enqueue(j);}}
  }
}
function updateNavField(out,sources,delta){
  const prev=navSources.get(out);
  if(!prev||delta.kind==='full'){bfsSources(out,sources);}
  else if(prev.length===sources.length&&prev.every((i,k)=>i===sources[k])){if(delta.kind==='add')relaxNavigation(out,[],delta.nodes);else return;}
  else{
    const next=new Set(sources);
    if(prev.some(i=>!next.has(i)))bfsSources(out,sources);
    else{
      const added=sources.filter(i=>out[i]!==0);
      if(added.length||delta.kind==='add')relaxNavigation(out,added,delta.nodes);
    }
  }
  navSources.set(out,sources);
}
function rebuildFields() {
  const {cell,room,fields,walk}=world,delta=updateNavigationGraph();
  const sources=[[],[],[],[],[],[]];
  for(let i=0;i<NCELL;i++)if(walk[i]){
    if(cell[i]===AIR)sources[0].push(i);
    if(digFrontier(i))sources[1].push(i);
    if(cell[i]===DUG&&room[i]>=1&&room[i]<=4)sources[room[i]+1].push(i);
  }
  for(let k=0;k<6;k++)updateNavField(fields[k===0?'out':k===1?'dig':'r'+(k-1)],sources[k],delta);
  rebuildChambers(delta);
  world.fieldsDirty=false;world.fieldsVer++;
  rebuildStats();terrainHooks.rooms&&terrainHooks.rooms();
}
const MAX_CHAMBERS=96;
function rebuildChambers(delta) {
  const at=world.chamberAt,room=world.room,cell=world.cell,old=world.chambers;
  at.fill(-1);const list=[];
  for(let i=0;i<NCELL;i++){
    const r=room[i];if(!r||cell[i]!==DUG||at[i]>=0||list.length>=MAX_CHAMBERS)continue;
    const id=list.length,cells=[],stack=[i];at[i]=id;
    while(stack.length){const j=stack.pop();cells.push(j);const x=j%GW;
      for(const k of [x>0?j-1:-1,x<GW-1?j+1:-1,j-GW,j+GW]){
        if(k<0||k>=NCELL||at[k]>=0||room[k]!==r||cell[k]!==DUG)continue;
        at[k]=id;stack.push(k);
      }
    }
    const prev=old[id],same=prev&&prev.type===r&&prev.cells.length===cells.length&&prev.cells.every((v,k)=>v===cells[k]);
    const c=same?prev:{id,type:r,cells,field:new Uint16Array(NCELL)};
    updateNavField(c.field,cells.filter(j=>world.walk[j]),delta);
    list.push(c);
  }
  world.chambers=list;
}
function rebuildInvField(cells) {
  const set = new Set(cells);
  bfs(world.fields.inv, i => set.has(i));
}

function rebuildStats() {
  const { cell, room, plan } = world, st = world.stats;
  st.plan = 0; st.dug = 0; st.rooms = [0, 0, 0, 0, 0]; st.maxDepth = 0;
  st.gardenCells = []; st.nurseryCells = []; st.royalCells = []; st.trashCells = []; st.looseFungusCells=[];st.looseTrashCells=[];st.dugCells=[];
  for (let i = 0; i < NCELL; i++) {
    if (plan[i] && diggable(i)) st.plan++;
    if (cell[i] === DUG) {
      st.dug++;st.dugCells.push(i);
      const y = cy(i); if (y > st.maxDepth) st.maxDepth = y;
      const r = room[i];
      if(r!==ROOM_GARDEN&&(world.fungus[i]>0||world.infect[i]))st.looseFungusCells.push(i);
      if(r!==ROOM_TRASH&&world.junk[i])st.looseTrashCells.push(i);
      if (r) {
        st.rooms[r]++;
        if (r === 2) st.gardenCells.push(i); else if (r === 3) st.nurseryCells.push(i); else if (r === 1) st.royalCells.push(i); else st.trashCells.push(i);
      }
    }
  }
  // olheiros: colunas onde o túnel chega à superfície (agrupadas)
  const ent = []; let prev = -9;
  for (let x = 0; x < GW; x++) {
    const t = world.top[x];
    if (cell[idx(x, t)] === DUG) { if (x - prev > 2) ent.push(x); prev = x; }
  }
  world.entrances = ent; st.olheiros = ent.length;
}

// ---------- água (autômato celular simples) ----------
function waterStep(rain) {
  const w = world.water, c = world.cell;
  let any = false, soaked = 0;
  if (rain > 0) {
    for (let x = 1; x < GW - 1; x++) {
      const t = world.top[x], i = idx(x, t);
      if (c[i] === DUG) { setWater(i,Math.min(1.2,w[i]+rain*.05)); any = true; }
    }
  }
  if (!any && !world.wet) return 0;
  for (let y = GH - 3; y >= 1; y--) {
    if(!waterRowCount[y])continue;
    const dir = (y & 1) ? 1 : -1;
    for (let k = 1; k < GW - 1; k++) {
      const x = dir > 0 ? k : GW - 1 - k, i = y * GW + x;
      let v = w[i]; if (v <= 0) continue;
      if (c[i] !== DUG) { setWater(i,0); continue; }
      any = true;
      const b = i + GW;
      if (c[b] === DUG && w[b] < 1) { const m = Math.min(v, 1 - w[b]); setWater(b,w[b]+m); v -= m; }
      if (v > 0.02) {
        const l = i - 1, r = i + 1;
        if (c[l] === DUG && w[l] < v) { const d = (v - w[l]) / 3; setWater(l,w[l]+d); v -= d; }
        if (c[r] === DUG && w[r] < v) { const d = (v - w[r]) / 3; setWater(r,w[r]+d); v -= d; }
      }
      const s = Math.min(v, 0.0016 + (y > SURF + 30 ? 0.0012 : 0));
      v -= s; soaked += s;
      setWater(i,v<0.003?0:v);
    }
  }
  world.wet = any;
  return soaked;
}

// ---------- serialização (RLE) ----------
function rleEncode(arr) {
  const out = []; let prev = arr[0], n = 0;
  for (let i = 0; i < arr.length; i++) {
    const v = arr[i];
    if (v === prev && n < 60000) n++; else { out.push(n > 1 ? prev + 'x' + n : '' + prev); prev = v; n = 1; }
  }
  out.push(n > 1 ? prev + 'x' + n : '' + prev);
  return out.join(',');
}
function rleDecode(str, arr) {
  let p = 0;
  for (const part of str.split(',')) {
    const k = part.indexOf('x');
    const v = +(k < 0 ? part : part.slice(0, k)), n = k < 0 ? 1 : +part.slice(k + 1);
    for (let j = 0; j < n && p < arr.length; j++) arr[p++] = v;
  }
}
