'use strict';
// ============================================================
//  ECOSSISTEMA: estações, diretor de eventos naturais, criaturas,
//  obstáculos, infecção do jardim, desmoronamentos, seca, vento e
//  estatísticas de longo prazo. Roda dentro do simStep (respeita
//  pausa e velocidade).
// ============================================================
const SEASON_DAYS = 6, YEAR_DAYS = SEASON_DAYS * 4;
// clima inspirado no Sudeste brasileiro (sem neve)
const SEASONS = [
  { id: 'primavera', name: 'Primavera', art: 'da', growth: 1.4, rain: 1.0, storm: 0.12, temp: 23, dry: 1.0, insects: 1.5, autumn: 0, winter: 0, bloom: 1, drought: 0.05,
    desc: 'As plantas crescem mais rápido. Surgem flores e insetos.' },
  { id: 'verao', name: 'Verão', art: 'do', growth: 1.2, rain: 1.7, storm: 0.45, temp: 29, dry: 1.3, insects: 1.3, autumn: 0, winter: 0, bloom: 0.25, drought: 0.05,
    desc: 'Calor e chuvas fortes. Observe se os túneis alagam.' },
  { id: 'outono', name: 'Outono', art: 'do', growth: 0.9, rain: 0.6, storm: 0.08, temp: 22, dry: 1.05, insects: 0.9, autumn: 1, winter: 0, bloom: 0, drought: 0.25,
    desc: 'As folhas caem e chove menos. Guarde alimento para o inverno.' },
  { id: 'inverno', name: 'Inverno', art: 'do', growth: 0.55, rain: 0.32, storm: 0.0, temp: 16, dry: 1.25, insects: 0.4, autumn: 0.25, winter: 1, bloom: 0, drought: 0.7,
    desc: 'Os dias ficam secos. Confira a umidade e o alimento guardado.' },
];
const ECO_VIS = { autumn: 0, winter: 0, dry: 0, bloom: 0, tintKey: -1 };
let worms = [], hoppers = [], spiders = [], branches = [], pits = [], swarms = [], ladybugs = [], butterflies = [], butterflyBrood = [];

const ECO = (() => {
  let C = null, checkT = 0, choreT = 0, slowT = 0, lastFieldsVer = -1;

  // ---------- calendário ----------
  function seasonInfo(t = colony.time) {
    const day = t / DAY, pos = day / SEASON_DAYS, k = Math.floor(pos), idx = ((k % 4) + 4) % 4, frac = pos - k;
    const blend = smooth(clamp((frac - 0.8) / 0.2, 0, 1));
    const a = SEASONS[idx], b = SEASONS[(idx + 1) % 4];
    const mix = key => a[key] + (b[key] - a[key]) * blend;
    return { idx, season: a, next: b, frac, blend, daysLeft: (1 - frac) * SEASON_DAYS, year: Math.floor(day / YEAR_DAYS) + 1, mix };
  }
  const droughtActive = () => (colony.droughtUntil || 0) > colony.time;
  const seasonKey = () => { const s = seasonInfo(); return s.season.id + ':' + s.year; };
  function syncVisualSeason(info=seasonInfo()){
    ECO_VIS.autumn=info.mix('autumn');ECO_VIS.winter=info.mix('winter');ECO_VIS.bloom=info.mix('bloom');
    ECO_VIS.dry=clamp(ECO_VIS.autumn*.6+ECO_VIS.winter*.5+(droughtActive()?.3:0),0,1);
    const key=[ECO_VIS.autumn,ECO_VIS.winter,ECO_VIS.bloom,ECO_VIS.dry].reduce((acc,v)=>acc*41+Math.round(v*24),0);
    if(key!==ECO_VIS.tintKey){ECO_VIS.tintKey=key;ART.grassDirty=true;ART.grassFull=true;}
  }
  function climate() {
    const s = seasonInfo(), m = s.mix;
    const c = { info: s, growth: m('growth'), rain: m('rain'), storm: m('storm'), dry: m('dry'), insects: m('insects'),
      autumn: m('autumn'), winter: m('winter'), bloom: m('bloom'), drought: m('drought') };
    c.temp = m('temp') + (dayFactor() - 0.5) * 7 - (colony.rain > 0.3 ? 3 : 0) + (droughtActive() ? 2 : 0);
    return c;
  }

  // ---------- estatísticas e histórico (inicialização segura) ----------
  function ensureStats() {
    const s = colony.stats && typeof colony.stats === 'object' ? colony.stats : (colony.stats = {});
    if (!s.deathsBy || typeof s.deathsBy !== 'object') s.deathsBy = {};
    for (const k of ['repelled', 'raids', 'plantsPlanted', 'events', 'obstacles', 'recoveries', 'rescued', 'generations', 'sprouts', 'broodLost', 'leafDelivered', 'petalDelivered', 'morselDelivered', 'farDelivered', 'edgeLeft', 'edgeRight', 'larvaFeeds', 'broodRescued', 'wasteDelivered', 'infectionRecovered', 'droughtSurvived', 'gardenStable', 'gardenStableBest', 'aphidsEaten', 'aphidControlled', 'ladyPeak', 'hopperRepelled','hopperFalls','hopperDefeated','fragmentDelivered','seedDelivered','ladyAttractions','butterflyColors','butterflyCycles','butterflyHatches','butterflyPupae','butterflyBorn','butterflyPollination'])
      if (typeof s[k] !== 'number') s[k] = 0;
    if (typeof s.peakPop !== 'number') s.peakPop = ants.length;
    if (typeof s.genBase !== 'number') s.genBase = colony.born || 0;
    if (typeof s.since !== 'number') s.since = Math.floor(colony.time / DAY) + 1;   // a partir de quando há registro
    if (!Array.isArray(colony.popHist)) colony.popHist = [];
    if (!Array.isArray(colony.log)) colony.log = [];
    if (!colony.cd || typeof colony.cd !== 'object') colony.cd = {};
    if (typeof colony.seasonIdx !== 'number') colony.seasonIdx = seasonInfo().idx;
    if (typeof colony.ecoNext !== 'number') colony.ecoNext = colony.time + 45;
    for (const k of ['windPow', 'windTarget', 'windLeft', 'rainbowT', 'stormPow']) if (typeof colony[k] !== 'number') colony[k] = k === 'stormPow' ? 0.75 : 0;
    if (!Array.isArray(colony.sprouts)) colony.sprouts = [];
  }
  const dayNum = () => Math.floor(colony.time / DAY) + 1;
  function log(text) {
    ensureStats();
    colony.log.push([dayNum(), text]);
    if(!Number.isFinite(colony.menuReportUnread))colony.menuReportUnread=0;
    if(!Number.isFinite(colony.menuReportReadAt))colony.menuReportReadAt=colony.time;
    colony.menuReportUnread++;
    if (colony.log.length > 80) colony.log.splice(0, colony.log.length - 80);
  }
  function onDeath(a) {
    ensureStats();
    const k = a.cause || 'outras';
    colony.stats.deathsBy[k] = (colony.stats.deathsBy[k] || 0) + 1;
  }

  // ---------- auxiliares ----------
  const nestCol = () => world.entrances[0] ?? (GW >> 1);
  // Superfície "vista de fora": olheiros e buracos estreitos (até 4 colunas) são atravessados pela borda,
  // para insetos que andam ou voam não mergulharem no túnel e voltarem de repente.
  const groundAt = col => {
    col=clamp(col|0,0,GW-1);let t=world.top[col];
    for(let d=1;d<=2;d++){const l=world.top[clamp(col-d,0,GW-1)],r=world.top[clamp(col+d,0,GW-1)];t=Math.min(t,Math.max(l,r));}
    return t*CS;
  };
  const colOf = x => clamp(Math.round((x - CS / 2) / CS), 1, GW - 2);
  const isHoleCol = c => world.cell[idx(c, world.top[c])] === DUG;
  const isMoundCol = c => !validPlantGround(c);
  function freeSurfaceCol(minD, maxD, avoidPlants = 3) {
    const e = nestCol();
    for (let k = 0; k < 40; k++) {
      const c = clamp(Math.round(e + (Math.random() < 0.5 ? -1 : 1) * rr(minD, maxD)), 4, GW - 5);
      if (isHoleCol(c) || isMoundCol(c) || plants.some(p => Math.abs(p.x - c) < avoidPlants)) continue;
      if (branches.some(b => c >= b.x0 - 1 && c <= b.x0 + b.len) || pits.some(p => Math.abs(p.col - c) < 4)) continue;
      return c;
    }
    return -1;
  }
  const foragersOutside = () => ants.filter(a => a.job === 'forage' && onSurface(a)).length;
  const shuffle = arr => { for (let i = arr.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  function visibleX(x) { const V = typeof visibleRect === 'function' ? visibleRect() : null; return !V || (x > V.x0 && x < V.x1); }

  // =====================================================================
  //  CRIATURAS E OBSTÁCULOS
  // =====================================================================
  // ---------- minhocas ----------
  // Escolhe uma galeria real, em vez de depender de sorte na grade inteira.
  function wormGalleryTarget(x,y,maxDist=440){
    const candidates=[];
    for(let i=0;i<NCELL;i++){
      if(world.cell[i]!==DUG||cy(i)<SURF+4)continue;
      const px=cx(i)*CS+CS/2,py=cy(i)*CS+CS/2,d=Math.hypot(px-x,py-y);
      if(d<maxDist)candidates.push({x:px,y:py,d});
    }
    candidates.sort((a,b)=>a.d-b.d);
    const near=candidates.filter(p=>p.d<Math.min(maxDist,(candidates[0]?.d||0)+80));
    return near.length?pick(near):null;
  }
  function wormValid(x,y){
    if(x<3*CS||x>WW-3*CS||y<(SURF+3)*CS||y>(GH-3)*CS)return false;
    const c=world.cell[cellAt(x,y)];return c===SOIL||c===DUG||c===MOUND;
  }
  function spawnWorm(){
    if(worms.length>=2)return false;
    const e=nestCol(),visit=Math.random()<.68,home=visit?wormGalleryTarget(e*CS,(SURF+16)*CS,580):null;
    for(let k=0;k<60;k++){
      const x0=home?clamp(Math.round(home.x/CS+rr(-15,15)),5,GW-6):clamp(Math.round(e+rr(-50,50)),5,GW-6);
      const y0=home?clamp(Math.round(home.y/CS+rr(-10,12)),SURF+5,GH-8):clamp(Math.round(SURF+8+rr(0,36)),SURF+5,GH-8);
      if(world.cell[idx(x0,y0)]!==SOIL)continue;
      const x=x0*CS+4,y=y0*CS+4;
      if(home&&Math.hypot(home.x-x,home.y-y)<36)continue;
      worms.push({kind:'worm',x,y,h:home?Math.atan2(home.y-y,home.x-x):rr(0,TAU),spd:rr(5.5,8),pts:[],life:DAY*rr(.55,1.15),hp:14,max:14,state:'roam',tgt:home,paintD:0,alpha:0,marked:0,ci:idx(x0,y0),dmg:0,phase:rr(0,TAU),visit});
      log('uma minhoca começou a cavar perto do ninho');
      toast('Uma minhoca está cavando perto do ninho.','',5,worms[worms.length-1]);
      return true;
    }
    return false;
  }
  function fleeWorm(w,announce=false){
    if(w.state==='leave'||w.state==='gone')return false;
    w.state='leave';w.tgt=null;w.roomT=0;w.marked=0;w.hp=Math.max(1,w.hp);
    w.escapeT=0;w.escapeDistance=0;w.escapeH=(w.x<nestCol()*CS?Math.PI*.72:Math.PI*.28);
    if(announce){colony.stats.repelled++;log('as formigas espantaram uma minhoca');toast('A minhoca voltou para a terra.','good',5);}
    return true;
  }
  // Amostras espaçadas por distância percorrida. A cabeça permanece contínua
  // mesmo entre duas amostras; o corpo desliza em vez de saltar em blocos.
  function wormTrail(w,ox,oy,moved){
    if(!w.pts.length)w.pts.push([ox,oy]);
    const spacing=1.05;
    let rem=w.trailRem||0;
    for(let d=spacing-rem;d<=moved+1e-7;d+=spacing){
      const p=Math.min(1,d/moved);
      w.pts.unshift([ox+(w.x-ox)*p,oy+(w.y-oy)*p]);
    }
    w.trailRem=(rem+moved)%spacing;
    if(!w.bodySamples){w.bodySamples=Math.round(rr(44,96));w.bodyWidth=rr(.95,1.55);}
    while(w.pts.length>w.bodySamples)w.pts.pop();
  }
  // Mudanças físicas persistem na malha do terreno e no save normal.
  function wormEarthwork(w,wasIn){
    if(w.state!=='roam'||w.alpha<.3||colony.founding||colony.time<(w.earthAt||0))return;
    w.earthAt=colony.time+1.6;
    const i=w.ci;if(cy(i)<SURF+5||cx(i)<3||cx(i)>GW-4)return;
    if(!wasIn&&world.cell[i]===SOIL&&!world.treasure.has(i)&&(w.dug||0)<30){
      if(digCell(i)){if(typeof COLONY_JOURNEY!=='undefined')COLONY_JOURNEY.discovered(i);w.dug=(w.dug||0)+1;addFx('dust',w.x,w.y);if(w.dug===1){log('uma minhoca abriu uma nova galeria');toast('A minhoca está abrindo novos caminhos no solo.','alert',5,w);}}
      return;
    }
    if(world.cell[i]!==DUG||(w.blocked||0)>=3||!w.warned||colony.time<(w.blockAt||0))return;
    w.blockAt=colony.time+12;
    const j=[i-1,i+1,i-GW,i+GW].find(j=>world.cell[j]===DUG&&!world.room[j]&&!world.block[j]&&cy(j)>SURF+5&&Math.abs(cx(j)-cx(i))<=1&&!world.fungus[j]&&!world.junk[j]&&!ants.some(a=>!a.dead&&a.ci===j)&&!brood.some(b=>b.ci===j)&&!reproductives.some(a=>a.ci===j)&&!wouldIsolateQueen([j]));
    if(j==null)return;
    if(fillCell(j)){world.plan[j]=1;world.planDirty=true;if(typeof COLONY_FIELDWORK!=='undefined')COLONY_FIELDWORK.register([j],'worm');w.blocked=(w.blocked||0)+1;addFx('dust',cx(j)*CS+CS/2,cy(j)*CS+CS/2);log('uma minhoca obstruiu um trecho de túnel');toast('Uma minhoca bloqueou a passagem. As formigas vão tentar reabri-la.','alert',6,w);}
  }
  function updateWorm(w,dt){
    w.alpha=w.state==='gone'?Math.max(0,w.alpha-dt*.65):Math.min(1,w.alpha+dt*.65);
    if(w.state==='gone')return;
    w.life-=dt;w.phase=(w.phase||0)+dt*(w.state==='leave'?8:4.1);
    if(w.state==='roam'&&w.hp<=w.max*.52)fleeWorm(w,true);
    if(w.life<=0&&w.state==='roam')fleeWorm(w);
    if(w.roomT>0)w.roomT-=dt;
    if(w.state==='leave'){w.escapeT=(w.escapeT||0)+dt;if(w.escapeH==null)w.escapeH=w.x<nestCol()*CS?Math.PI*.72:Math.PI*.28;}
    let want=w.h+Math.sin(w.phase*.24)*.32;
    if(w.state==='leave')want=w.escapeH+Math.sin(w.phase*.18)*.32;
    else if(w.tgt){
      want=Math.atan2(w.tgt.y-w.y,w.tgt.x-w.x);
      if(Math.hypot(w.tgt.x-w.x,w.tgt.y-w.y)<6)w.tgt=null;
    }
    // Evita o giro brusco de 180 graus ao tocar uma parede.
    const flee=w.state==='leave',speed=w.spd*(flee?3.2:w.inGallery?1.25:1)*(.83+.17*Math.sin(w.phase));
    const ok=(h,d)=>wormValid(w.x+Math.cos(h)*d,w.y+Math.sin(h)*d);
    if(!ok(want,5)){
      let best=null,score=Infinity;
      for(const off of [0,.45,-.45,.9,-.9,1.35,-1.35,1.9,-1.9,2.6,-2.6,Math.PI]){
        const h=want+off;
        if(!ok(h,5))continue;
        const cost=Math.abs(off)+Math.abs(angDiff(w.h,h))*.35;
        if(cost<score){best=h;score=cost;}
      }
      if(best!=null)want=best;
    }
    w.h+=angDiff(w.h,want)*(1-Math.exp(-dt*(flee?5:2.7)));
    const sp=speed*dt,ox=w.x,oy=w.y,nx=ox+Math.cos(w.h)*sp,ny=oy+Math.sin(w.h)*sp;
    if(wormValid(nx,ny)){
      w.x=nx;w.y=ny;w.ci=cellAt(nx,ny);wormTrail(w,ox,oy,sp);
    }
    const moved=Math.hypot(w.x-ox,w.y-oy),wasIn=w.inGallery;
    w.inGallery=world.cell[w.ci]===DUG;
    if(!w.inGallery){
      w.paintD+=moved;
      if(w.paintD>5&&ART.sg){
        w.paintD=0;ART.sg.globalCompositeOperation='source-atop';ART.sg.fillStyle='rgba(60,28,12,0.16)';
        ellipse(ART.sg,w.x,w.y,2.9,2.2,w.h);ART.sg.fill();ART.sg.globalCompositeOperation='source-over';markDirty(w.ci,5);
        colony.soil=Math.min(1,(colony.soil||0)+.0006);
      }
    }else if(!wasIn&&!flee){
      unlockFact('minhoca');
      if(!w.seen){w.seen=true;log('uma minhoca atravessou uma galeria');}
      if(!w.warned){
        w.warned=true;w.roomT=rr(9,18);w.tgt=null;
        toast('Uma minhoca entrou no formigueiro. Toque nela para espantá-la.','alert',5,w);
        for(const a of ants)if(a.caste!=='queen'&&!a.carry&&Math.abs(a.x-w.x)+Math.abs(a.y-w.y)<200&&(a.caste==='sol'||Math.random()<.28))a.alarmT=7;
      }
    }
    if(moved>.001)wormEarthwork(w,w.inGallery);
    if(flee){
      w.escapeDistance=(w.escapeDistance||0)+moved;
      const buried=([x,y])=>world.cell[cellAt(x,y)]===SOIL||world.cell[cellAt(x,y)]===MOUND;
      if(!w.inGallery&&buried([w.x,w.y])&&w.pts.every(buried)&&w.escapeDistance>Math.max(32,(w.bodySamples||44)*1.05)){w.state='gone';w.alpha=0;}
      else if(w.escapeT>7&&moved<.01){w.escapeH=rr(0,TAU);w.escapeT=4;}
    }
  }
  function drawWorm(g,w){
    if(w.alpha<=.02)return;
    const pts=[[w.x,w.y],...w.pts];if(pts.length<2)return;
    // Uma pequena onda de contração ao longo do corpo, sem quebrar a silhueta.
    const p=pts.map(([x,y],k)=>{
      if(!k)return[x,y];
      const prev=pts[k-1],next=pts[Math.min(k+1,pts.length-1)],an=Math.atan2(next[1]-prev[1],next[0]-prev[0]);
      const bend=Math.sin((w.phase||0)-k*.28)*.65*Math.min(1,k/5);
      return[x-Math.sin(an)*bend,y+Math.cos(an)*bend];
    });
    g.save();g.globalAlpha=w.alpha*(w.inGallery?1:.76);g.lineCap='round';g.lineJoin='round';
    const path=()=>{g.beginPath();if(w.state==='leave'){let active=false;for(const q of p){if(world.cell[cellAt(q[0],q[1])]===DUG){if(active)g.lineTo(...q);else g.moveTo(...q);active=true;}else active=false;}return;}g.moveTo(...p[0]);for(let k=1;k<p.length-1;k++)g.quadraticCurveTo(p[k][0],p[k][1],(p[k][0]+p[k+1][0])/2,(p[k][1]+p[k+1][1])/2);g.lineTo(...p[p.length-1]);};
    const width=(w.bodyWidth||1)*(1+.045*Math.sin(w.phase||0));
    path();g.strokeStyle='#704238';g.lineWidth=5.6*width;g.stroke();
    path();g.strokeStyle='#c58e7d';g.lineWidth=4.3*width;g.stroke();
    path();g.strokeStyle='rgba(238,187,168,.25)';g.lineWidth=2.1*width;g.stroke();
    if(w.state!=='leave'&&p.length>12){g.beginPath();g.moveTo(...p[7]);for(let k=8;k<=12;k++)g.lineTo(...p[k]);g.strokeStyle='#dba898';g.lineWidth=5*width;g.stroke();}
    g.strokeStyle='rgba(108,59,48,.36)';g.lineWidth=.55;
    for(let k=3;k<p.length-1;k+=3){const [x,y]=p[k],[x2,y2]=p[k+1];if(w.state==='leave'&&world.cell[cellAt(x,y)]!==DUG)continue;const an=Math.atan2(y2-y,x2-x)+Math.PI/2;g.beginPath();g.moveTo(x+Math.cos(an)*1.95*width,y+Math.sin(an)*1.95*width);g.lineTo(x-Math.cos(an)*1.95*width,y-Math.sin(an)*1.95*width);g.stroke();}
    g.restore();
  }

  // ---------- grilos e gafanhotos vivos ----------
  // Saltadores disputam recursos de forma limitada: procuram folhas, comem
  // alguns bocados e voltam a explorar. Defensoras podem afastá-los sem matar.
  function spawnHopper(kind) {
    if(hoppers.length>=3)return false;
    const night=dayFactor()<.45;
    kind=(C&&C.winter>.6)?'grilo':kind||(night||Math.random()<.5?'grilo':'gafanhoto');
    const col=freeSurfaceCol(8,80,0);if(col<0)return false;
    const h={kind,x:col*CS+4,y:groundAt(col)-1,vx:0,vy:0,air:false,dir:Math.random()<.5?-1:1,jumpT:rr(1,4),life:DAY*rr(.6,1.6),t:0,chirpT:rr(2,6),leaving:false,foodT:rr(1,4),meals:0,hp:kind==='gafanhoto'?7:5.5,max:kind==='gafanhoto'?7:5.5,marked:0,dmg:0};
    hoppers.push(h);
    toast('Um '+kind+' apareceu no terreno em busca de alimento.','',5,h);
    log('um '+kind+' apareceu no terreno');return true;
  }
  function hopperFood(h){
    let best=null,cost=Infinity;
    for(const p of plants){
      if(p.grow<.45||Math.abs(p.x*CS+4-h.x)>CS*95||p===h.lastPlant)continue;
      for(const L of p.leaves){
        if(L.petal||L.hp<.48)continue;
        const pos=leafWorld(p,L),base=groundAt(p.x);
        // Preferência pelas folhas inferiores: não salta para o alto das árvores.
        if(base-pos.y>45||Math.abs(pos.x-p.x*CS-4)>36)continue;
        const d=Math.abs(p.x*CS+4-h.x)+Math.max(0,base-pos.y)*2+Math.max(0,1-L.hp)*16;
        if(d<cost){cost=d;best={p,L};}
      }
    }
    return best;
  }
  function hopperGround(h){
    h.perch=null;h.food=null;h.feeding=false;h.air=false;
    h.x=clamp(h.x,CS*1.5,WW-CS*1.5);h.y=groundAt(colOf(h.x))-1;
  }
  function hopperDescend(h){
    if(!h.perch){h.food=null;h.feeding=false;return;}
    h.feeding=false;
    if(h.perch.mode==='down')return;
    h.perch={mode:'down',t:0,x:h.x,y:h.y,tx:clamp(h.perch.baseX,CS*1.5,WW-CS*1.5),ty:groundAt(colOf(h.perch.baseX))-1,baseX:h.perch.baseX};
  }
  function fleeHopper(h,defended=false){
    if(h.leaving)return;
    h.leaving=true;h.marked=0;h.held=false;h.food=null;h.feeding=false;h.life=Math.max(h.life,8);
    h.dir=h.x<nestCol()*CS?-1:1;
    if(h.perch)hopperDescend(h);
    else if(!h.air){h.jumpT=.08;}
    else h.vx=h.dir*Math.max(65,Math.abs(h.vx));
    h.life=Math.min(h.life,18);
    if(defended){
      colony.stats.repelled++;
      recordEcoAchievement('hopperRepelled');unlockFact('saltadores',false);
      log('as defensoras afastaram um '+h.kind);
      toast('As formigas afastaram o '+h.kind+' e protegeram as plantas!','good',5);
    }
  }
  // O chamado não força um salto. O inseto mantém seu ciclo natural até
  // encontrar defensoras. Operárias contêm; soldados podem concluir o combate.
  function callHopper(h){
    orderExteriorAttack(h,45);h.marked=Math.max(h.marked||0,45);colony.rallyT=Math.max(colony.rallyT||0,45);colony.invT=0;
    const target=surfCell(colOf(h.perch?.baseX??h.x));h.ci=target;
    const f=travelField(target);
    const free=ants.filter(a=>!a.dead&&!a.carry&&a.caste!=='queen'&&(!f||f[a.ci]!==UNREACH));
    const distance=a=>f?f[a.ci]:Math.abs(a.x-h.x)+Math.abs(a.y-h.y);
    const workers=free.filter(a=>a.caste==='med'||a.caste==='min').sort((a,b)=>Number(b.caste==='med')-Number(a.caste==='med')||distance(a)-distance(b));
    const soldiers=free.filter(a=>a.caste==='sol').sort((a,b)=>distance(a)-distance(b));
    for(const a of workers.slice(0,6))a.alarmT=Math.max(a.alarmT||0,48);
    for(const a of soldiers.slice(0,4))a.alarmT=Math.max(a.alarmT||0,48);
    markThreat(h,h.x,h.y-3.5*hopperDrawScale(h.kind));sfx('rally');
  }
  function defeatHopper(h){
    if(h.gone)return;
    h.gone=true;h.marked=0;h.food=null;h.feeding=false;
    colony.stats.repelled++;
    recordEcoAchievement('hopperDefeated');unlockFact('defesa_cooperativa',false);
    log('as defensoras derrotaram um '+h.kind);
    addCarcass(colOf(h.x),h.kind,true);
  }
  function hopperDefense(h,dt){
    if(h.leaving||h.gone)return;
    h.marked=Math.max(0,(h.marked||0)-dt);
    h.checkT=(h.checkT||0)-dt;if(h.checkT>0)return;
    const tick=.30;h.checkT=tick;
    const base=h.perch?.baseX??h.x;
    const nearby=ants.filter(a=>!a.dead&&!a.carry&&a.caste!=='queen'&&onSurface(a)&&Math.abs(a.x-base)<28&&Math.abs(a.y-groundAt(colOf(a.x)))<18);
    if(h.feeding&&h.marked<=0&&nearby.length>=2&&colony.rain<.35)callHopper(h);
    if(h.marked<=0){h.engaged=false;h.held=false;h.contained=false;h.encounter=0;h.escapeLeft=null;return;}
    h.ci=surfCell(colOf(base));
    const grounded=!h.air&&!h.perch;
    const radius=8+5*hopperDrawScale(h.kind);
    const contact=grounded?nearby.filter(a=>Math.hypot(a.x-h.x,a.y-h.y)<radius):[];
    const workers=contact.filter(a=>a.caste==='med'||a.caste==='min').length;
    const soldiers=contact.filter(a=>a.caste==='sol').length;
    if(h.perch&&h.perch.mode==='eat'&&h.food){
      const gripping=ants.filter(a=>!a.dead&&a.hopperGrip?.hopper===h);
      const candidates=nearby.filter(a=>!a.hopperGrip&&!a.carry&&a.caste!=='sol'&&!a.chore&&!a.task&&!a.playerCall&&(a.alarmT>0||h.marked>0));
      candidates.sort((a,b)=>Number(b.caste==='med')-Number(a.caste==='med')||Math.abs(a.x-base)-Math.abs(b.x-base));
      for(const a of candidates.slice(0,Math.max(0,2-gripping.length))){
        if(a.leaf)releaseClaim(a);dropCarc(a);a.pile=null;a.plant=null;
        a.hopperGrip={hopper:h,p:h.food.p,leaf:h.food.L,stage:'climb',u:0,slot:gripping.length};gripping.push(a);a.wp=false;a.alarmT=Math.max(a.alarmT||0,12);
      }
      if(gripping.some(a=>a.hopperGrip.stage==='hold')){
        h.gripT=(h.gripT||0)+tick;
        if(h.gripT>=.55){
          h.engaged=false;h.contained=true;h.held=false;h.food=null;h.feeding=false;
          h.perch={mode:'fall',baseX:base};h.air=true;h.vy=20;h.vx=h.dir*rr(9,17);h.gripT=0;
        }
      }
    }
    if(!grounded)return;
    if(workers+soldiers>0){
      if(!h.engaged){h.engaged=true;h.escapeLeft=rr(3.8,5.4);h.encounter=0;}
      h.encounter+=tick;
      h.held=workers>0;h.marked=Math.max(h.marked,8);
      // A contenção atrasa a fuga, mas jamais a impede indefinidamente.
      h.escapeLeft-=tick*(workers>=2?.48:workers===1?.7:1);
      if(workers>0)h.contained=true;
      for(const a of contact.slice(0,8))a.alarmT=Math.max(a.alarmT||0,6);
      if(h.contained&&soldiers>0){
        h.hp-=tick*(Math.min(3,soldiers)*1.45+Math.min(3,workers)*.16);
        if(h.hp<=0){defeatHopper(h);return;}
      }else if(workers>0)h.hp=Math.min(h.hp,Math.max(h.max*.65,h.hp-tick*Math.min(3,workers)*.15));
      if(h.escapeLeft<=0||h.encounter>=10){h.held=false;fleeHopper(h,true);return;}
      // Interrompe o próximo salto enquanto estiver cercado.
      h.jumpT=Math.max(h.jumpT,.5);
    }else if(h.engaged){
      h.held=false;h.escapeLeft-=tick;
      if(h.escapeLeft<=0){fleeHopper(h,true);return;}
    }else h.held=false;
  }
  function hopperAntAI(a,dt){
    const G=a.hopperGrip;if(!G)return false;
    const h=G.hopper;
    if(h.gone||h.leaving||!h.perch||a.dead||a.carry||!plants.includes(G.p)||!G.p.leaves.includes(G.leaf)){
      a.hopperGrip=null;a.state='out';a.wp=false;placeOnSurface(a);a.alarmT=Math.max(a.alarmT||0,6);return false;
    }
    const ox=a.x,oy=a.y;
    if(h.perch.mode==='fall'||G.stage==='hold'){
      if(G.stage==='hold'){a.x=h.x+(G.slot%2?3:-4)*hopperDrawScale(h.kind);a.y=h.y-2*hopperDrawScale(h.kind);a.chew=true;}
      else {a.hopperGrip=null;placeOnSurface(a);a.state='out';return false;}
    }else{
      if(h.perch.mode!=='eat'){a.hopperGrip=null;placeOnSurface(a);a.state='out';return false;}
      const base=plantBase(G.p),lw=leafWorld(G.p,G.leaf),length=Math.max(10,Math.hypot(lw.x-base.x,lw.y-base.y));
      G.u=Math.min(1,G.u+dt*Math.max(8,a.spd*.95)/length);
      const u=G.u,midX=lerp(base.x,lw.x,.18),px=u<.5?lerp(base.x,midX,u*2):lerp(midX,h.x+(G.slot%2?3:-4)*hopperDrawScale(h.kind),(u-.5)*2);
      a.x=px;a.y=lerp(base.y-2,h.y-2*hopperDrawScale(h.kind),u);
      if(u>=1)G.stage='hold';
    }
    a.ci=surfCell(colOf(h.perch.baseX??h.x));a.moving=G.stage==='climb';a.wp=false;
    const dx=a.x-ox,dy=a.y-oy;if(Math.hypot(dx,dy)>.05){a.h+=angDiff(a.h,Math.atan2(dy,dx))*Math.min(1,dt*10);a.gait+=Math.hypot(dx,dy)*.55/a.s;}
    return true;
  }
  function updateHopper(h,dt){
    h.t+=dt;h.life-=dt;
    h.max=Number.isFinite(h.max)?h.max:(h.kind==='gafanhoto'?7:5.5);
    h.hp=Number.isFinite(h.hp)?h.hp:h.max;
    h.foodT=(h.foodT??2)-dt;
    if(h.life<=0&&!h.leaving){
      if(!h.perch&&!h.air&&Math.random()<.5&&carcasses.length<3){addCarcass(colOf(h.x),h.kind);h.gone=true;return;}
      fleeHopper(h);
    }
    if(h.leaving&&h.life<=0){h.exitFade=(h.exitFade||0)+dt;if(h.exitFade>=1.2)h.gone=true;return;}
    hopperDefense(h,dt);
    if(h.gone)return;
    if(h.held&&!h.leaving&&!h.air&&!h.perch){followGround(h,dt);return;}
    if(h.perch?.mode==='fall'){
      h.vy+=235*dt;h.x=clamp(h.x+h.vx*dt,CS*1.5,WW-CS*1.5);h.y+=h.vy*dt;
      const gy=groundAt(colOf(h.x))-1;
      if(h.y>=gy){hopperGround(h);h.jumpT=.7;h.foodT=rr(14,24);h.marked=Math.max(h.marked,12);for(const a of ants)if(a.hopperGrip?.hopper===h){a.hopperGrip=null;a.x=h.x+(a.id%2?5:-5);placeOnSurface(a);a.state='out';a.alarmT=Math.max(a.alarmT||0,12);}h.contained=true;h.held=true;h.checkT=0;recordEcoAchievement('hopperFalls');unlockFact('defesa_cooperativa',false);addFx('dust',h.x,h.y,.65);saveSoon();}
      return;
    }
    if(h.perch){
      const P=h.perch;P.t+=dt;
      if(P.mode==='up'){
        if(!h.food||!plants.includes(h.food.p)||h.food.L.hp<.22){hopperDescend(h);return;}
        const u=clamp(P.t/(P.duration||1.15),0,1),q=u*u*(3-2*u);
        h.x=lerp(P.x,P.tx,q);h.y=lerp(P.y,P.ty,q)-Math.sin(Math.PI*u)*Math.min(14,Math.max(6,Math.abs(P.ty-P.y)*.24));
        h.vy=(P.ty-P.y)/(P.duration||1.15)-Math.cos(Math.PI*u)*20;
        if(u>=1){P.mode='eat';P.t=0;unlockFact('saltadores',false);h.feeding=true;h.biteT=.45;h.bites=0;h.gripWait=0;
          if(!h.warned){h.warned=true;toast('Um '+h.kind+' está comendo as folhas. Toque nele para chamar as defensoras.','alert',5,h);log('um '+h.kind+' disputou folhas com a colônia');}
        }
      }else if(P.mode==='eat'){
        const F=h.food;
        if(!F||!plants.includes(F.p)||F.L.hp<.24){hopperDescend(h);return;}
        // Dá às operárias que já começaram a subir uma chance limitada de alcançar o inseto.
        if(ants.some(a=>!a.dead&&a.hopperGrip?.hopper===h)&&(h.gripWait=(h.gripWait||0)+dt)<4.5)return;
        h.biteT-=dt;
        if(h.biteT<=0){
          h.biteT=rr(.7,1.1);h.bites++;
          F.L.hp=Math.max(.16,F.L.hp-(h.kind==='gafanhoto'?.18:.12));
          if(F.L.regrow===undefined)F.L.regrow=0;
          const pos=leafWorld(F.p,F.L);addFx('leafdrop',pos.x,pos.y,.6);
          if(visibleX(h.x))sfx('cut');
          if(h.bites>=(h.kind==='gafanhoto'?3:2)||F.L.hp<=.24){h.meals=(h.meals||0)+1;h.lastPlant=F.p;hopperDescend(h);}
        }
      }else{
        const u=clamp(P.t/.65,0,1),q=u*u*(3-2*u);
        h.x=lerp(P.x,P.tx,q);h.y=lerp(P.y,P.ty,q);
        if(u>=1){hopperGround(h);h.foodT=rr(14,24);h.jumpT=h.leaving?.08:rr(.7,1.5);}
      }
    }else if(h.air){
      h.vy+=320*dt;
      // Bate de leve num barranco mais alto em vez de atravessá-lo e "brotar" em cima.
      const nx=h.x+h.vx*dt;if(groundAt(colOf(nx))-1<h.y-2&&groundAt(colOf(nx))<groundAt(colOf(h.x)))h.vx=-h.vx*.35;
      h.x+=h.vx*dt;h.y+=h.vy*dt;
      const gy=groundAt(colOf(h.x))-1;
      if(h.y>=gy&&h.vy>0){if(h.y-gy<4)h.y=gy;h.air=false;h.vx=0;}
    }else{
      followGround(h,dt);
      if(!h.leaving&&h.foodT<=0&&!h.food&&(h.meals||0)<3){h.food=hopperFood(h);h.foodT=rr(8,15);}
      if(h.food&&(!plants.includes(h.food.p)||h.food.L.hp<.24))h.food=null;
      if(h.food&&!h.leaving){
        const base=h.food.p.x*CS+4,dx=base-h.x;
        if(Math.abs(dx)<8){
          const pos=leafWorld(h.food.p,h.food.L),sc=hopperDrawScale(h.kind);
          h.dir=pos.x>=base?1:-1;
          h.perch={mode:'up',t:0,x:h.x,y:h.y,tx:clamp(pos.x-h.dir*6.4*sc,CS*1.5,WW-CS*1.5),ty:pos.y+4.5*sc,baseX:base,duration:1.2};h.air=false;
        }else{
          h.dir=dx>=0?1:-1;h.jumpT-=dt;
          if(h.jumpT<=0){jump(h,base);h.jumpT=rr(.45,.85);}
        }
      }else{
        h.jumpT-=dt;
        if(h.jumpT<=0){jump(h);h.jumpT=h.leaving?rr(.25,.55):rr(1.5,5);}
      }
    }
    const left=CS*1.5,right=WW-CS*1.5;
    if(h.x<left||h.x>right){
      if(h.leaving){h.life=0;h.x=clamp(h.x,left,right);return;}
      const side=h.x<left?1:-1;h.x=clamp(h.x,left,right);h.dir=side;if(h.air)h.vx=side*Math.abs(h.vx);
    }
    if(h.kind==='grilo'){
      h.chirpT-=dt;
      if(h.chirpT<=0){h.chirpT=rr(1.4,4);if(!h.feeding&&dayFactor()<.45&&visibleX(h.x)){sfx('cricket');if(!h.heard){h.heard=true;unlockFact('grilo');}}}
    }
  }
  function jump(h,target=null){
    if(h.perch)return;
    if(target!=null)h.dir=target>=h.x?1:-1;
    else if(!h.leaving&&Math.random()<.3)h.dir=-h.dir;
    h.air=true;h.vy=-rr(70,130);
    const flight=-2*h.vy/320;
    h.vx=h.dir*(target==null?rr(40,95):clamp(Math.abs(target-h.x)/flight,8,100));
  }
  // ---------- grilo em 2,5D: modelo anatômico com giro (lateral, 3/4, frente, costas) e inclinação dorsal ----------
  // Estado só visual (não salvo). Ao inverter o sentido, o giro passa ora pela frente, ora pelas costas.
  const cricketYaws=new WeakMap(),spiderViews=new WeakMap();
  function cricketYaw(h,t){
    const dir=h.dir<0?-1:1;let s=cricketYaws.get(h);
    if(!s){s={q:dir<0?Math.PI:0,dir,t};cricketYaws.set(h,s);return s.q;}
    if(s.dir!==dir){s.dir=dir;s.goal=dir<0?(Math.random()<.5?Math.PI:-Math.PI):0;}
    if(s.goal==null)s.goal=dir<0?(s.q<0?-Math.PI:Math.PI):0;
    const dt=clamp(t-s.t,0,.1);s.t=t;
    if(typeof S==='undefined'||!S.paused)s.q+=clamp(s.goal-s.q,-dt*Math.PI/.32,dt*Math.PI/.32);
    return s.q;
  }
  function cricketModel(g,o){
    // Gafanhoto: corpo comprimido dos lados, cabeça alta, antenas curtas, tégminas em telhado e sem cercos.
    const gr=o.kind==='gafanhoto';
    const body=gr?'#84934b':'#554331',dark=gr?'#536236':'#32281f',light=gr?'#b0b96e':'#8b7051',wing=gr?'#95a55a':'#705b44';
    const W=gr?.74:1;
    const c=Math.cos(o.q),z=Math.sin(o.q),E=.17,cp=Math.cos(o.pitch),sp=Math.sin(o.pitch),EY=E*cp+sp;
    const P=(x,y,d)=>[x*c-d*z,y*cp+(d*c+x*z)*EY];
    const near=(x,d)=>d*c+x*z;
    const sx=(rx,w)=>Math.sqrt(rx*rx*c*c+w*w*z*z);
    const sy=(ry,rx,w)=>Math.hypot(ry*cp,Math.sqrt(w*w*c*c+rx*rx*z*z)*sp);
    const items=[],add=(n,f,layer=0)=>items.push([n*cp+layer*sp,f]);
    const ell=(x,y,rx,ry,w,col,rot=0)=>{const p=P(x,y,0);faunaOval(g,col,p[0],p[1],sx(rx,w),sy(ry,rx,w),rot*c*cp);};
    const path=pts=>{g.beginPath();for(let i=0;i<pts.length;i++){const v=P(pts[i][0],pts[i][1],pts[i][2]);i?g.lineTo(v[0],v[1]):g.moveTo(v[0],v[1]);}};
    const line=(pts,w,col)=>{g.strokeStyle=col;g.lineWidth=w;g.lineCap='round';g.lineJoin='round';path(pts);g.stroke();};
    const poly=(pts,col)=>{g.fillStyle=col;path(pts);g.closePath();g.fill();};
    const curve=(a,b,e,n=6)=>{const r=[];for(let k=0;k<=n;k++){const u=k/n,v=1-u;r.push([v*v*a[0]+2*v*u*b[0]+u*u*e[0],v*v*a[1]+2*v*u*b[1]+u*u*e[1],v*v*a[2]+2*v*u*b[2]+u*u*e[2]]);}return r;};
    const {crouch,ext,kick,t,dead,air,detail}=o;
    // Pernas saltatórias: fêmur robusto (com faixa clara), tíbia espinhosa e tarso; abrem para os lados no salto.
    for(const s of [-1,1]){
      const hip=[-.75,-.65,s*1.35],knee=[-4.1-ext*1.5,-4.6+crouch*.9+kick*2,s*(2.1+ext*.5)];
      const foot=dead?[-4.9,-1.6,s*2.3]:[-9.2-ext*2.6,2-crouch*.65+(air?kick*.6:0),s*(2.5+ext*.8)],toe=[foot[0]+1.2,foot[1],foot[2]];
      add(near(-3.5,s*2.3),()=>{
        const far=near(0,s)<0;
        line([hip,knee],1.55,dark);line([[hip[0],hip[1]-.12,hip[2]],[knee[0],knee[1]-.12,knee[2]]],.85,far?body:light);
        line([knee,foot,toe],.55,dark);
        if(detail){g.strokeStyle=light;g.lineWidth=.22;g.beginPath();for(let k=1;k<4;k++){const u=k/4,x=lerp(knee[0],foot[0],u),y=lerp(knee[1],foot[1],u),d=lerp(knee[2],foot[2],u),a=P(x,y,d),b=P(x-.55,y-.65,d);g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);}g.stroke();}
      },-3);
    }
    // Quatro pernas anteriores.
    for(const s of [-1,1])for(let k=0;k<2;k++){
      const x=1.7+k*2,fold=dead?-2:air?-.9+kick*.6:o.busy?Math.sin(t*16+k*Math.PI+s)*.45:Math.sin(t*5+k+s)*.08;
      add(near(x,s*2.2),()=>line([[x,-.1,s*.9],[x+1.05,1.35+fold,s*2.0],[x+1.85,2.1+fold,s*2.45]],.46,dark),-3);
    }
    // Asas posteriores membranosas: abrem em leque para os lados durante o voo curto.
    if(o.open>.025)for(const s of [-1,1])add(near(-4,s*2.5),()=>{
      const f=o.open*(.72+.28*Math.sin(t*19+s*.8)),root=[1.8,-2.6,s*.55],tip=[-11,-4.2-2.6*f,s*(1+5.5*f)],back=[-8.6,-1.6,s*(.6+2.8*f)];
      poly([root,[-4,-5.6-2*f,s*(.8+3.6*f)],tip,back],gr?'rgba(218,229,180,.62)':'rgba(218,201,165,.62)');
      if(detail){g.strokeStyle=gr?'#8c9c6c':'#9f8b6e';g.lineWidth=.3;g.beginPath();const a=P(...root);for(let k=0;k<4;k++){const u=k/4,b=P(lerp(tip[0],back[0],u),lerp(tip[1],back[1],u),lerp(tip[2],back[2],u));g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);}g.stroke();}
    },2);
    // Cercos (os dois "rabinhos" do grilo).
    if(!gr)add(near(-9.5,0)-.4,()=>{for(const s of [-1,1])line([[-8.5,-1.3,s*.45],[-10.6,-1.7+s*.35,s*1.7]],.28,dark);},-1);
    // Abdômen segmentado.
    add(near(-2,0),()=>{
      ell(-2,-1.3,6.6,2.4,2.55*W,dark);ell(-2,-1.55,6.35,2.15,2.3*W,body,-.06);
      if(detail){g.strokeStyle=dark;g.lineWidth=.2;g.beginPath();for(let k=0;k<6;k++){const x=-7.1+k*1.35,a=P(x+.3,-2.7*cp-.4*sp,-2.05*sp),b=P(x,.35*cp,2.05*sp);g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);}g.stroke();}
    });
    // Tégminas dobradas sobre o dorso (duas placas que se cruzam vistas de cima).
    add(near(-2,0)+.02,()=>{
      if(gr)for(const s of [-1,1])poly([[2.4,-2.6,s*.25],[0,-3.4,s*.55],[-10.2,-2.5,s*.35],[-10,-1.1,s*1.25],[1.6,-.9,s*1.45]],wing);
      else for(const s of [-1,1])poly([[2.3,-2.35,s*.15],[0,-3.25,s*1.75],[-8.8,-2.35,s*1.35],[-8.5,-1.9,s*.25],[1.6,-1.85,s*.3]],wing);
      ell(-2.4,-2.75,4.7,.44,.5,light,-.06);
      if(detail)line([[-6.1,-2.05,0],[-.9,-3.1,0],[3,-2.35,0]],.24,dark);
    },1);
    // Pronoto em sela.
    add(near(2.9,0)+.03,()=>{ell(2.95,-1.6,2.15,2.4,2.2*W,dark,-.12);ell(2.9,-1.7,2,2.25,2.05*W,body,-.12);ell(2.65,-2.6,1.2,.6,1.4*W,light,-.1);
      if(gr&&detail)line([[1.2,-3.75,0],[2.9,-3.95,0],[4.4,-3.6,0]],.3,dark);},.5);
    // Cabeça, olhos, peças bucais e antenas longas.
    add(near(5.1,0)+.04,()=>{
      if(gr){ell(5.3,-1.6,1.9,2.45,1.75,dark,.25);ell(5.1,-1.85,1.7,2.2,1.6,body,.25);}
      else{ell(5.2,-1.8,2.1,2,2.05,dark);ell(5,-2.05,1.85,1.72,1.85,body);}
      for(const s of [-1,1]){
        const v=clamp((s*c*.95+Math.abs(z)*.55*(z>0?1:.2))*(1-sp)+sp*.8,0,1);if(v<.12)continue;
        const p=P(5.95,gr?-2.7:-2.5,s*(gr?1.05:1.2)),r=(gr?.7:.63)*(.55+.45*v);
        if(dead)drawDeadEye(g,p[0],p[1],r);else{faunaOval(g,'#201c16',p[0],p[1],r,r);faunaOval(g,'rgba(255,255,230,.55)',p[0]-.13*r,p[1]-.19,.17,.17);}
      }
      if(o.feeding){const ch=Math.sin(t*20)*.25;poly([[6.55,-1.5,0],[7.5,-1.1+ch,0],[6.6,-.7,0]],dark);}
      for(const s of [-1,1]){const w=Math.sin(t*(3.8+(s>0?.6:0))+o.seed+s)*.65;if(gr)line(curve([6.2,-3.4,s*.45],[8,-6.2+w*.5,s*1.4],[10.8-(s>0?0:.8),-6.4+w*.6-(s>0?0:.6),s*2.4]),.34,dark);
        else line(curve([6.3,-3,s*.5],[8.8,-6.7+w,s*2.2],[13-(s>0?0:.8),-6.1+w-(s>0?0:.7),s*4.2]),.3,dark);}
    });
    items.sort((a,b)=>a[0]-b[0]);
    for(const it of items)it[1]();
  }
  function drawHopper(g,h,t){
    const size=hopperDrawScale(h.kind);
    const crouch=h.deadPose?1:h.air||h.perch?0:1-clamp(h.jumpT/.32,0,1);
    const rising=h.perch?.mode==='up',falling=h.perch?.mode==='fall',flying=h.air||rising;
    const u=rising?clamp(h.perch.t/(h.perch.duration||1.15),0,1):0;
    const kick=flying?clamp((h.vy+115)/170,0,1):0;
    const extension=rising?Math.sin(Math.PI*u):h.air?Math.sin(Math.PI*(.2+.8*kick)):0;
    const tilt=falling?.18*Math.sin(h.t*15)+.25:flying?clamp(h.vy/340,-.40,.36):0;
    // Grilo e gafanhoto: modelo 2,5D. Parado, vira a cabeça de leve para os lados (frente/costas) de vez em quando.
    const q=(h.live?cricketYaw(h,t):(h.dir<0?Math.PI:0))+(h.live&&!h.air&&!h.perch&&!h.deadPose?.42*Math.sin(t*.37+(h.x||0)*.05)*Math.max(0,Math.sin(t*.13+(h.x||0)*.11)):0);
    const front=smooth(clamp((.70-Math.abs(Math.cos(q)))/.43,0,1));
    g.save();g.globalAlpha*=(1-clamp((h.exitFade||0)/1.2,0,1))*clamp((h.t||0)/.8,0,1);{const m=h.perch?.mode==='eat'&&h.food?.p&&plants.includes(h.food.p)?plantLeafMotion(h.food.p,h.food.L,h.x,h.y):null;g.translate(h.x+(m?m.dx:0),h.y+(m?m.dy:0)-2.5*size);}g.scale(size,size);
    if(!h.deadPose&&!h.air&&!h.perch)faunaOval(g,'rgba(30,15,5,.12)',0,2.4,lerp(7,3.5,front),1);
    g.translate(0,crouch*.65);g.rotate(tilt+(h.feeding?Math.sin(t*16)*.045:0));
    {
      const open=rising?Math.sin(Math.PI*u):h.air&&!falling?.3*Math.max(0,1-Math.abs(h.vy)/130):falling?.65:0;
      const m=g.getTransform(),detail=Math.hypot(m.a,m.b)>2.2;
      cricketModel(g,{kind:h.kind,q,pitch:Math.min(.8,(flying?.3*extension:0)+.45*open),crouch,ext:extension,kick,t,dead:!!h.deadPose,air:!!h.air,open,feeding:!!h.feeding,busy:!!(h.perch&&h.perch.mode!=='eat'),detail,seed:(h.x||0)*.2});
      g.restore();return;
    }
  }

  // ---------- aranhas ----------
  function spawnSpider(large=false) {
    if (spiders.length >= 1) return false;
    const e = nestCol(), cand = plants.filter(p => p.grow > 0.5 && Math.abs(p.x - e) < 90 && Math.abs(p.x - e) > 6);
    if (!cand.length) return false;
    const p = pick(cand), col = clamp(p.x + (Math.random() < 0.5 ? -2 : 2), 3, GW - 4);
    if (isHoleCol(col)) return false;
    spiders.push({ kind: 'spider', col, plantX: p.x, x: col * CS + 4, y: groundAt(col) - 12, hp: large?36:9, max: large?36:9, large, state: 'build', web: 0, captures: 0, life: DAY * rr(0.8, 1.4), t: 0, marked: 0, dir: Math.random() < 0.5 ? -1 : 1, ci: surfCell(col), dmg: large?1.5:0.5 });
    unlockFact('aranha');if(large)unlockFact('aranhalobo');
    toast(large?'Há uma aranha-de-teia-dourada perto da trilha. Toque nela para chamar as defensoras.':'Uma aranha tece a teia perto da planta. Toque nela para chamar as defensoras.', 'alert',0,spiders[spiders.length-1]);
    log(large?'uma aranha-de-teia-dourada apareceu perto da trilha':'uma aranha montou teia perto da trilha');
    return true;
  }
  function webGeometry(s){
    const gy=groundAt(s.col);
    return {x:(s.plantX+s.col)*CS*.5+4,gy,y:gy-(s.large?23:14),rx:s.large?32:19,ry:s.large?25:16};
  }
  function freeSpiderPrey(s,rec,rescued=false){
    const a=rec.ant;if(a?.webTrap===s){a.webTrap=null;a.webSafeUntil=colony.time+12;a.wp=false;}
    if(rescued&&!a.dead){addFx('sparkle',a.x,a.y,1.2);log('uma formiga foi libertada da teia');toast('Uma formiga foi resgatada da teia!','good',4,s);}
  }
  function releaseSpiderWeb(s){for(const rec of s.traps||[])freeSpiderPrey(s,rec,false);s.traps=[];s.strike=null;}
  function spiderTrapStep(s,dt){
    if(!s.traps)s.traps=[];
    // Reata vítimas de saves após a população adulta ser carregada.
    if(s.savedTraps){
      for(const row of s.savedTraps){const a=ants.find(a=>!a.dead&&a.name===row[0]&&a.caste!=='queen'&&!a.reserveHidden&&!a.webTrap);
        if(!a||!onSurface(a))continue;
        a.webTrap=s;a.wp=false;if(typeof lembrarPerigo==="function")lembrarPerigo(cx(a.ci));
        s.traps.push({ant:a,left:clamp(Number(row[1])||1,1,s.large?13:10),rescue:clamp(Number(row[2])||0,0,6)});
      }s.savedTraps=null;
    }
    const g=webGeometry(s);
    for(let i=s.traps.length-1;i>=0;i--){
      const rec=s.traps[i],a=rec.ant;
      if(!a||a.dead||!ants.includes(a)||!onSurface(a)){freeSpiderPrey(s,rec);s.traps.splice(i,1);continue;}
      const help=ants.filter(o=>o!==a&&!o.dead&&!o.reserveHidden&&!o.webTrap&&o.caste!=='queen'&&!o.carry&&onSurface(o)&&Math.hypot(o.x-a.x,o.y-a.y)<(s.large?23:17));
      const guards=help.filter(o=>o.caste==='sol').length,workers=help.length-guards;
      rec.rescue=Math.max(0,rec.rescue+dt*(Math.min(3,guards)*.9+Math.min(4,workers)*.38-(help.length?0:.18)));
      if(rec.rescue>=(s.large?5.2:2.8)){freeSpiderPrey(s,rec,true);s.traps.splice(i,1);continue;}
      rec.left-=dt;
      if(rec.left<=1.2&&!s.strike)s.strike={prey:a,x:a.x,y:a.y,t:0,done:false};
      if(rec.left<=0){a.dead=true;a.cause='aranha';s.captures++;addFx('alarm',a.x,a.y);freeSpiderPrey(s,rec);s.traps.splice(i,1);
        log('uma formiga não foi resgatada da teia');toast('Uma formiga foi capturada pela aranha. '+s.captures+' baixa(s) nesta teia.','alert',5,s);}
    }
    if(s.web<.65||s.traps.length>=(s.large?2:1)||s.hp<=0)return;
    s.trapCheck=(s.trapCheck||0)-dt;if(s.trapCheck>0)return;s.trapCheck=.6;
    const prey=ants.filter(a=>!a.dead&&!a.reserveHidden&&!a.webTrap&&!a.hopperGrip&&!a.hitchHost&&a.caste!=='queen'&&onSurface(a)&&!['climb','down','cut','landing'].includes(a.state)&&(a.webSafeUntil||0)<=colony.time&&Math.abs(a.x-g.x)<g.rx*s.web&&Math.abs(a.y-groundAt(colOf(a.x)))<9);
    if(!prey.length)return;
    // Não captura todas as formigas que passam: risco aumenta na teia grande.
    const a=pick(prey),prob=(s.large?.38:.23)*(a.caste==='sol'?.55:1);
    if(Math.random()>=prob)return;
    if(a.hitchRider)detachHitch(a.hitchRider);
    a.webTrap=s;a.wp=false;if(typeof lembrarPerigo==="function")lembrarPerigo(cx(a.ci));a.moving=false;a.turning=false;a.lastStepAt=-Infinity;
    s.traps.push({ant:a,left:s.large?13:10,rescue:0});
    addFx('alarm',a.x,a.y);toast('Há uma formiga presa na teia. Toque na aranha para chamar as defensoras.','alert',5,s);
  }
  function updateSpider(s, dt) {
    s.t += dt; s.life -= dt;
    if (s.state === 'leave') {
      releaseSpiderWeb(s);
      // Desce pelo fio até o chão antes de ir embora andando.
      const gyS=groundAt(colOf(s.x))-2,alto=gyS-s.y>3;
      if(alto)s.y+=Math.min(gyS-s.y,dt*(26+(gyS-s.y)*2.2));else{s.x += s.dir * 34 * Math.min(1,(s.walkT=(s.walkT||0)+dt)/.6) * dt;s.y+=(groundAt(colOf(s.x))-2-s.y)*Math.min(1,dt*12);}
      s.web = Math.max(0, s.web - dt * 0.3);
      s.exitT=(s.exitT||0)+dt;if(s.exitT>8)s.gone=true;
      return;
    }
    s.ci = surfCell(s.col); s.fight = clamp((s.fight || 0) + (s.marked > 0 ? dt * 1.5 : -dt * 0.4), 0, 1);
    s.y = groundAt(s.col) - 6 - s.web * 8;
    if(s.life<=0||s.hp<=0){
      const [x,y]=spiderPos(s),col=colOf(x);releaseSpiderWeb(s);s.gone=true;
      const max=s.large?10:7,drop=clamp(groundAt(col)-y-2,0,180);
      const c={x:col,kind:'spider',amount:max,max,claims:0,col:s.large?'#8b7043':'#614638',state:drop>3?'falling':'rest',drop:drop>3?drop:0,t:0,seed:Math.random()*10};
      carcasses.push(c);markCollectionAttention(c,true);unlockFact('restos',false);saveSoon();
      toast('Uma aranha morreu. Seus restos podem ser coletados.','',5,c);return;
    }
    if(s.hp<s.max*(s.large?.22:.30)||s.captures>=(s.large?5:3)){
      const repelled=s.hp<s.max*(s.large?.22:.30);
      const [x,y]=spiderPos(s);s.x=x;s.y=y;s.state='leave';s.dir=x<nestCol()*CS?-1:1;
      if(repelled){colony.stats.repelled++;log('as defensoras afastaram uma aranha');toast('A aranha foi afastada pelas defensoras!','good');}
      for(const rec of s.traps||[])freeSpiderPrey(s,rec,repelled);s.traps=[];s.strike=null;return;
    }
    if(s.state==='build'){s.web=Math.min(1,s.web+dt/(s.large?22:12));if(s.web>=1)s.state='lurk';}
    if(s.strike){s.strike.t+=dt;if(s.strike.t>=1.25)s.strike=null;}
    spiderTrapStep(s,dt);
  }
  function drawSpider(g,s,t){
    const geom=webGeometry(s),gy=geom.gy,px=s.plantX*CS+4,top=gy-(s.large?53:34);
    const cxw=geom.x,cyw=geom.y,radius=geom.rx,vertical=geom.ry;
    if(s.web>.02){
      g.save();g.globalAlpha=.72*s.web;g.strokeStyle=s.large?'#e6c98a':'#f1eee5';g.lineWidth=s.large?.65:.52;
      // Fios radiais e espiral irregular, ancorados à planta e ao solo.
      g.beginPath();g.moveTo(cxw,cyw);g.lineTo(px,top);
      g.moveTo(cxw,cyw);g.lineTo(px,gy-6);
      g.moveTo(cxw,cyw);g.lineTo(s.col*CS+4+(s.col>s.plantX?8:-8),gy);
      g.moveTo(cxw,cyw);g.lineTo(s.col*CS+4,gy);
      for(let k=0;k<12;k++){const a=k*TAU/12;g.moveTo(cxw,cyw);g.lineTo(cxw+Math.cos(a)*radius*s.web,cyw+Math.sin(a)*vertical*s.web);}g.stroke();
      g.beginPath();for(let j=3;j<=radius*s.web;j+=s.large?3.3:2.6){for(let k=0;k<=12;k++){const a=k*TAU/12,rad=j*(1+.045*Math.sin(k*5+s.col));const x=cxw+Math.cos(a)*rad,y=cyw+Math.sin(a)*rad*vertical/radius;if(k===0)g.moveTo(x,y);else g.lineTo(x,y);}}g.stroke();g.restore();
    }
    for(const rec of s.traps||[]){const a=rec.ant;if(!a||a.dead)continue;g.save();g.translate(a.x,a.y-2);g.strokeStyle=s.large?'#e8d19b':'#eee9dc';g.globalAlpha=.8;g.lineWidth=.55;
      for(let j=0;j<4;j++){g.beginPath();g.moveTo(-7,-4+j*2);g.quadraticCurveTo(0,3-j*1.3,7,3-j*2);g.stroke();}
      g.beginPath();g.moveTo(0,-2);g.lineTo(cxw-a.x,cyw-a.y+2);g.stroke();g.restore();}
    const [sx,y0]=spiderPos(s),leaving=s.state==='leave',sy=y0+(leaving?0:Math.sin(t*2)*.35),size=FAUNA_VISUAL.spider*(s.large?3.35:1.6);
    const active=s.large||leaving||s.state==='build'||s.marked>0||!!s.strike;
    const phase=t*(leaving||s.strike?19:8),amp=active?1:.13;
    // Na teia: vista dorsal, de cabeça para baixo (como as orbitelas reais) ou virada para a presa.
    // No chão: vista lateral/3-4, andando sobre as oito pernas.
    let qT=Math.PI/2,pT=Math.PI/2-.05;
    if(leaving){qT=s.dir<0?Math.PI:0;pT=.16;}
    else if(s.strike){const dx=s.strike.x-(s.plantX*CS+4+s.col*CS+4)/2,dy=s.strike.y-(gy-12);qT=Math.atan2(dy,dx);}
    let v=spiderViews.get(s);if(!v){v={q:qT,p:pT,t};spiderViews.set(s,v);}
    const dt=clamp(t-v.t,0,.1);v.t=t;
    if(typeof S==='undefined'||!S.paused){
      v.q+=clamp(Math.atan2(Math.sin(qT-v.q),Math.cos(qT-v.q)),-dt*Math.PI/.35,dt*Math.PI/.35);
      v.p+=clamp(pT-v.p,-dt*2.6,dt*2.6);
    }
    g.save();g.globalAlpha*=clamp((8-(s.exitT||0))/2,0,1);g.translate(sx,sy);g.scale(size,size);
    // No chão, o corpo sobe para que as patas (perto e longe) se apoiem ao redor da linha do solo.
    const lift=Math.max(0,Math.cos(v.p));g.translate(0,-2.9*lift);
    if(lift>.35)faunaOval(g,"rgba(30,15,5,.13)",0,2.9*lift,5.4,1.2*lift);
    const m=g.getTransform();
    spiderModel(g,{q:v.q,pitch:v.p,t,phase,amp,large:!!s.large,strike:!!s.strike,detail:Math.hypot(m.a,m.b)>2.2});
    g.restore();
  }
  // Aranha em 2,5D: x para a frente, y para baixo, d para o lado. Pernas com fêmur alto (joelho acima do corpo).
  function spiderModel(g,o){
    const L=o.large,k0=.86;
    const c=Math.cos(o.q),z=Math.sin(o.q),E=.17,cp=Math.cos(o.pitch),sp=Math.sin(o.pitch),EY=E*cp+sp;
    const P=(x,y,d)=>[(x*c-d*z)*k0,(y*cp+(d*c+x*z)*EY)*k0];
    const sx=(rx,w)=>Math.sqrt(rx*rx*c*c+w*w*z*z)*k0,sy=(ry,rx,w)=>Math.hypot(ry*cp,Math.sqrt(w*w*c*c+rx*rx*z*z)*sp)*k0;
    const depth=(x,y,d)=>(d*c+x*z)*cp-y*sp;
    const items=[],add=(k,f)=>items.push([k,f]);
    const ell=(x,y,d,rx,ry,w,col)=>{const q=P(x,y,d);faunaOval(g,col,q[0],q[1],sx(rx,w),sy(ry,rx,w));};
    const path=pts=>{g.beginPath();for(let i=0;i<pts.length;i++){const v=P(pts[i][0],pts[i][1],pts[i][2]);i?g.lineTo(v[0],v[1]):g.moveTo(v[0],v[1]);}};
    const line=(pts,w,col)=>{g.strokeStyle=col;g.lineWidth=w*k0;g.lineCap='round';g.lineJoin='round';path(pts);g.stroke();};
    // Marca sobre um elipsoide: só aparece se aquela parte da superfície estiver voltada para a câmera.
    const mark=(cx0,cy0,rx,ry,w,x,d,r,col)=>{
      const u=1-((x-cx0)/rx)**2-(d/w)**2;if(u<=0)return;
      const y=cy0-ry*Math.sqrt(u),nx=(x-cx0)/(rx*rx),ny=(y-cy0)/(ry*ry),nd=d/(w*w),nl=Math.hypot(nx,ny,nd);
      const dot=(nx*z*cp-ny*sp+nd*c*cp)/nl;if(dot<.12)return;
      const q=P(x,y,d);faunaOval(g,col,q[0],q[1],r*(.45+.55*dot)*k0,r*(.45+.55*dot)*k0);
    };
    const legDark=L?'#3a2c1c':'#382820',legMid=L?'#6e5630':'#584032',band=L?'#d8b45e':null;
    const abdC=L?'#8b7043':'#614638',abdD=L?'#4c3a22':'#37271f',ceph=L?'#5a4630':'#69503f',cephD='#36271f';
    const ground=2.5,ANG=[.72,1.22,1.92,2.5],LEN=L?[7.2,6.3,4.9,6.8]:[5.7,5,4.4,5.6];
    // Oito pernas: tetrápode alternado (L1,R2,L3,R4 contra os outros quatro).
    for(const s of [-1,1])for(let k=0;k<4;k++){
      const ph=o.phase+(k%2?Math.PI:0)+(s>0?Math.PI:0),st=Math.sin(ph)*o.amp*.95,lift=Math.max(0,Math.cos(ph))*o.amp*.8;
      const a=ANG[k],ka=a+(a<1.57?.28:-.22),len=LEN[k];
      const hip=[1.55-k*.42,-.95,s*.7];
      const kr=len*.42,knee=[hip[0]+Math.cos(ka)*kr+st*.4,L?-4.1:-3.3,hip[2]+s*Math.sin(ka)*kr];
      let foot=[hip[0]+Math.cos(a)*len+st,ground-lift,hip[2]+s*Math.sin(a)*len];
      if(o.strike&&k===0)foot=[hip[0]+len*.95,-2.6+Math.sin(o.phase*.5)*.4,s*1.6];
      const tip=[foot[0]+Math.cos(a)*.7,foot[1]+(o.strike&&k===0?-.3:0),foot[2]+s*Math.sin(a)*.7];
      add(depth(knee[0],-1,knee[2])-.5,()=>{
        line([hip,knee],L?.62:.58,legDark);
        line([knee,foot,tip],L?.42:.4,legMid);
        if(band){g.strokeStyle=band;g.lineWidth=.42*k0;g.beginPath();for(const u of [.35,.7]){const a1=P(lerp(knee[0],foot[0],u-.06),lerp(knee[1],foot[1],u-.06),lerp(knee[2],foot[2],u-.06)),b1=P(lerp(knee[0],foot[0],u+.06),lerp(knee[1],foot[1],u+.06),lerp(knee[2],foot[2],u+.06));g.moveTo(a1[0],a1[1]);g.lineTo(b1[0],b1[1]);}g.stroke();}
        const kp=P(...knee);faunaOval(g,L?'#7b6038':'#74523d',kp[0],kp[1],.3*k0,.3*k0);
      });
    }
    // Abdômen (opistossoma): globoso na aranha comum, alongado na teia-dourada.
    const ax=L?-3.1:-2.15,ay=-1.25,arx=L?3.3:2.45,ary=L?1.55:1.95,aw=L?1.45:2.15;
    add(depth(ax,-1.2,0),()=>{
      ell(ax,ay,0,arx+.15,ary+.15,aw+.15,abdD);ell(ax,ay-.1,0,arx,ary,aw,abdC);
      // fieiras na ponta
      {const q=P(ax-arx+.1,ay+.3,0);faunaOval(g,abdD,q[0],q[1],.35*k0,.35*k0);}
      if(L){for(const s of [-1,1])for(let j=0;j<4;j++)mark(ax,ay-.1,arx,ary,aw,ax+1.9-j*1.3,s*.55,.32,'#e2bd62');
        mark(ax,ay-.1,arx,ary,aw,ax+2.3,0,.5,'#c9a352');}
      else{mark(ax,ay-.1,arx,ary,aw,ax+.9,0,.62,'#83634d');mark(ax,ay-.1,arx,ary,aw,ax-.2,0,.5,'#83634d');mark(ax,ay-.1,arx,ary,aw,ax-1.2,0,.36,'#83634d');
        for(const s of [-1,1])mark(ax,ay-.1,arx,ary,aw,ax+.2,s*.9,.2,'#3e2c22');}
      if(o.detail&&sp>.5){g.strokeStyle='rgba(30,20,14,.35)';g.lineWidth=.18*k0;for(const s of [-1,1]){path([[ax+arx*.7,ay-ary*.7*cp,s*.3],[ax,ay-ary,s*aw*.35],[ax-arx*.7,ay-ary*.6*cp,s*.25]]);g.stroke();}}
    });
    // Cefalotórax (prossoma), quelíceras, pedipalpos e os olhos no alto da carapaça.
    add(depth(1.05,-1.3,0)+.3,()=>{
      ell(1.05,-.95,0,1.55,1.0,1.25,cephD);ell(1.0,-1.05,0,1.42,.88,1.12,ceph);
      mark(1.0,-1.05,1.42,.88,1.12,.45,0,.32,cephD);
      for(const s of [-1,1]){line([[2.2,-.7,s*.35],[2.9,-.3,s*.45],[3.0,.25,s*.35]],.36,cephD);
        const pw=Math.sin(o.phase*.6+s)*.2*o.amp;line([[2.0,-.6,s*.6],[2.8+pw,-1.3,s*.95],[3.5+pw,-.6,s*1.0]],.3,legMid);}
      for(const s of [-1,1])for(let j=0;j<2;j++)mark(1.0,-1.05,1.42,.88,1.12,2.05-j*.35,s*(.28+j*.2),.17,'#141009');
      mark(1.0,-1.05,1.42,.88,1.12,2.15,0,.1,'rgba(255,238,210,.55)');
    });
    items.sort((a,b)=>a[0]-b[0]);for(const it of items)it[1]();
  }

  // ---------- formiga-leão ----------
  function spawnPit() {
    if (pits.length >= 1) return false;
    const col = freeSurfaceCol(8, 45, 3); if (col < 0) return false;
    pits.push({ kind: 'pit', col, known: false, fill: 0, captures: 0, life: DAY * rr(3, 5), t: 0, called: false, field: null, fv: -1 });
    log('um pequeno funil de areia apareceu perto da trilha');
    return true;
  }
  function updatePit(p, dt) {
    p.t += dt; p.life -= dt;
    if (p.life <= 0) { p.gone = true; log('a formiga-leão foi embora e o funil se desfez'); return; }
    if (p.fill >= 1) { p.gone = true; colony.stats.obstacles++; log('trilha protegida: a armadilha da formiga-leão foi aterrada'); toast('As operárias aterraram a armadilha. A trilha está protegida.', 'good'); unlockFact('trilhas'); return; }
    if (Math.random() < dt * 1.2) {
      const victim = ants.find(a => a.caste !== 'queen' && a.caste !== 'sol' && onSurface(a) && Math.abs(colOf(a.x) - p.col) <= 0 && a.moving);
      if (victim && Math.random() < (p.known ? 0.04 : 0.3)) {
        victim.dead = true; victim.cause = 'formiga-leão'; p.captures++;
        addFx('dust', victim.x, victim.y); addFx('dust', victim.x + 2, victim.y);
        if (!p.known) { p.known = true; unlockFact('formigaleao'); toast('Uma formiga-leão capturou uma operária. As outras vão fechar o funil.', 'alert',0,p); log('as formigas identificaram a armadilha de uma formiga-leão'); }
      }
    }
  }
  function drawPit(g, p, t) {
    const x = p.col * CS + 4, y = groundAt(p.col);
    const r = 8 * (1 - p.fill * 0.8);
    g.save();
    const gr = g.createRadialGradient(x, y - 1, 0, x, y - 1, r);
    gr.addColorStop(0, 'rgba(90,60,30,.8)'); gr.addColorStop(0.55, 'rgba(196,160,104,.9)'); gr.addColorStop(1, 'rgba(216,192,138,0)');
    g.fillStyle = gr; ellipse(g, x, y - 0.5, r + 3, 3.4); g.fill();
    g.fillStyle='rgba(232,212,160,.7)';g.beginPath();
    for(let k=0;k<10;k++){
      const u=hash1(p.col*31+k),xx=x+(u-.5)*2*(r+2),yy=y-.8-hash1(p.col*19+k)*1.7;
      g.moveTo(xx+.48,yy);g.ellipse(xx,yy,.48,.30,0,0,TAU);
    }g.fill();
    // Grão ocasional escorregando pelo funil, sem criar partículas na simulação.
    if(p.fill<.8){const u=(t*.27+hash1(p.col))%1;faunaOval(g,'rgba(225,198,139,.65)',x+(1-u)*r*.75,y-1.8+u*.9,.45,.3);}
    g.restore();
  }

  // ---------- moscas parasitoides ----------
  function spawnSwarm() {
    if (swarms.length) return false;
    const out = ants.filter(a => a.job === 'forage' && onSurface(a));
    if (out.length < 3) return false;
    const a0 = pick(out);
    swarms.push({ kind: 'swarm', x: a0.x, col: colOf(a0.x), t: 0, life: rr(65, 100), n: 7, pressure:0, called:0, attacks:0 });
    unlockFact('forideos');
    toast('Há moscas parasitoides na trilha. Algumas cortadeiras voltam ao ninho.', 'alert',0,swarms[swarms.length-1]);
    log('moscas parasitoides rondaram a trilha das cortadeiras');
    return true;
  }
  // Degraus do terreno viram uma subida/descida curta, sem o inseto pular de uma vez.
  function followGround(h,dt){const gy=groundAt(colOf(h.x))-1,d=gy-h.y;h.y=Math.abs(d)<.6?gy:h.y+d*Math.min(1,dt*12);}
  // Para quem voa: o ponto mais alto do terreno ao redor, então a boca do olheiro não "puxa" o voo para dentro.
  function flyGroundAt(col){col=col|0;let t=Infinity;for(let d=-5;d<=5;d++)t=Math.min(t,world.top[clamp(col+d,0,GW-1)]);return t*CS;}
  function swarmGround(s){const f=s.x/CS-.5,c=Math.floor(f),u=f-c;return lerp(flyGroundAt(c),flyGroundAt(c+1),u);}
  function swarmY(s){return (Number.isFinite(s.gy)?s.gy:swarmGround(s))-23-(s.lift||0);}
  function easeSwarmGround(s,dt){const g=swarmGround(s);s.gy=Number.isFinite(s.gy)?s.gy+(g-s.gy)*Math.min(1,dt*2.2):g;}
  function updateSwarm(s,dt){
    s.t+=dt;s.life-=dt;s.called=Math.max(0,(s.called||0)-dt);
    const out=ants.filter(a=>!a.dead&&!a.reserveHidden&&a.job==='forage'&&onSurface(a)&&Math.abs(a.x-s.x)<160);
    const guards=ants.filter(a=>!a.dead&&!a.reserveHidden&&a.caste==='sol'&&onSurface(a)&&Math.abs(a.x-s.x)<42);
    if(s.leaving){
      // Partida orgânica: acelera aos poucos, sobe em curva e some só depois de se afastar.
      s.leaveT=(s.leaveT||0)+dt;const k=Math.min(1,s.leaveT/2.2);
      s.lift=(s.lift||0)+dt*(6+22*k);s.x=clamp(s.x+(s.dir||1)*dt*(8+34*k),-80,WW+80);s.col=colOf(clamp(s.x,0,WW-1));easeSwarmGround(s,dt);
      if(s.life<=0)s.gone=true;return;
    }
    const tg=out.find(a=>!a.hitchRider)||out[0];
    if(tg)s.x=clamp(s.x+clamp(tg.x-s.x,-22,22)*dt,CS,WW-CS);
    else s.x=clamp(s.x+Math.sin(s.t*.8)*dt*8,CS,WW-CS);
    s.col=colOf(s.x);easeSwarmGround(s,dt);s.lift=lerp(s.lift||0,guards.length?8:0,Math.min(1,dt*2));
    s.pressure=clamp((s.pressure||0)+dt*(Math.min(5,guards.length)*.17+(s.called>0?.035:0)-(guards.length?0:.09)),0,10);
    for(const a of out)if(!a.hitchRider&&Math.abs(a.x-s.x)<55&&Math.random()<dt*.22)a.fearT=Math.max(a.fearT||0,rr(6,12));
    s.attackAt=(s.attackAt||0)-dt;
    if(s.t>5&&s.attackAt<=0){s.attackAt=rr(8,13);
      const prey=out.find(a=>!a.hitchRider&&!a.webTrap&&Math.abs(a.x-s.x)<27&&!ants.some(o=>o!==a&&!o.dead&&!o.reserveHidden&&onSurface(o)&&Math.hypot(o.x-a.x,o.y-a.y)<12));
      if(prey&&!guards.length&&(s.attacks||0)<2&&Math.random()<.35){
        const q=colony.phoridRisks||(colony.phoridRisks=[]);
        if(q.length<4&&!q.some(r=>r[0]===prey.name)){q.push([prey.name,colony.time+DAY*.35]);s.attacks=(s.attacks||0)+1;prey.fearT=16;toast('Uma mosca parasitoide atacou uma cortadeira. A operária pode morrer.','alert',6,s);}
      }
    }
    if(s.life<=0||s.pressure>=8){const repelled=s.pressure>=8;s.leaving=true;s.life=6;s.leaveT=0;s.dir=s.x<nestCol()*CS?-1:1;
      if(repelled){colony.stats.repelled++;log('as defensoras dispersaram as moscas parasitoides');toast('As moscas se afastaram da trilha.','good',4,s);}}
  }
  function updatePhoridRisks(){
    if(!Array.isArray(colony.phoridRisks))return;
    colony.phoridRisks=colony.phoridRisks.filter(r=>{
      if(!Array.isArray(r)||typeof r[0]!=='string'||!Number.isFinite(r[1]))return false;
      const a=ants.find(a=>a.name===r[0]&&!a.dead);if(!a)return false;
      if(colony.time<r[1])return true;
      a.dead=true;a.cause='forideos';log('uma cortadeira morreu após o ataque de uma mosca parasitoide');toast('Uma cortadeira morreu após o ataque das moscas.','alert',5);return false;
    });
  }
  function drawSwarm(g,s,t){
    const y=swarmY(s),a=Math.min(1,s.t*2,s.life*.8);
    g.save();g.globalAlpha=Math.max(0,a);
    for(let k=0;k<s.n;k++){
      const phase=t*(2.6+k*.4)+k*2,fx=s.x+Math.sin(phase)*23,fy=y+Math.cos(t*(3.4+k*.3)+k)*10;
      // Direção do voo vira giro 3D contínuo (passa pela vista de frente/de trás ao inverter), sem espelhar.
      const vx=Math.cos(phase)*23*(2.6+k*.4),vy=-Math.sin(t*(3.4+k*.3)+k)*10*(3.4+k*.3);
      const ux=clamp(vx/(23*(2.6+k*.4)),-1,1),q=.3+(Math.PI-.6)*Math.acos(ux)/Math.PI,tilt=clamp(vy/120,-1,1)*.35*ux;
      const flap=.5+.5*Math.sin(t*44+k*2.1);
      g.save();g.translate(fx,fy);g.rotate(tilt);g.scale(2.1,2.1);
      drawPhoridFly(g,flap,t+k,q,.42);g.restore();
    }g.restore();
  }

  // ---------- galhos ----------
  function dropBranch() {
    if (branches.length >= 2) return false;
    const e = nestCol(), len = Math.round(rr(5, 13));
    let x0;
    const holes = world.entrances.filter(c => !branches.some(b => c >= b.x0 && c < b.x0 + b.len));
    if (holes.length && Math.random() < 0.45) { const h = pick(holes); x0 = h - Math.round(rr(1, len - 2)); }
    else { const c = freeSurfaceCol(8, 70, 0); if (c < 0) return false; x0 = c - (len >> 1); }
    x0 = clamp(x0, 3, GW - len - 4);
    if (branches.some(b => x0 < b.x0 + b.len + 2 && x0 + len > b.x0 - 2)) return false;
    branches.push({ kind: 'branch', x0, len, hp: len * 3, max: len * 3, state: 'fall', fy: -170, ang: rr(-0.7, 0.7), cells: [], blocks: false, field: null, fv: -1, auto: false, called: false, t: 0, seed: Math.random() * 10, life: DAY * 6 });
    sfx('drop');
    return true;
  }
  function branchGround(c){const y=world.top[clamp(c,0,GW-1)];return isSolidT(world.cell[idx(c,y)])?y*CS:Infinity;}
  function branchPose(b){
    const span=Math.max(1,b.len*clamp(b.hp/b.max,.08,1)),L=span*CS/2,x=(b.x0+b.len/2)*CS;
    let best=null;
    for(let k=-20;k<=20;k++){const ang=k*.05,cs=Math.cos(ang),sn=Math.sin(ang),half=L*cs;let y=Infinity;
      const samples=[];for(let j=0;j<=Math.max(8,Math.ceil(span*3));j++){const t=-1+2*j/Math.max(8,Math.ceil(span*3)),px=x+t*half,c=clamp(Math.floor(px/CS),1,GW-2),ground=branchGround(c);if(!Number.isFinite(ground))continue;const limit=ground-3.7-t*L*sn;samples.push({t,limit});y=Math.min(y,limit);}
      if(!Number.isFinite(y))continue;
      const supports=samples.filter(p=>p.limit-y<=CS*.64),left=supports.some(p=>p.t<-.08),right=supports.some(p=>p.t>.08);
      const center=supports.some(p=>Math.abs(p.t)<=.2),score=y-(left&&right?0:center?CS*.35:CS*1.25)-Math.abs(ang)*.1;
      if(!best||score>best.score)best={x,y,ang,L,score};
    }
    return best||{x,y:(world.naturalTop[clamp(Math.floor(x/CS),1,GW-2)]||SURF)*CS-4,ang:0,L,score:0};
  }
  function restTop(b){return (branchPose(b).y+4)/CS;}
  function releaseBranchBlocks(b){const old=b.cells||[];for(const i of old)world.block[i]=0;for(const i of old)refreshWalkAround(i,false);b.cells=[];if(old.length)world.fieldsDirty=true;}
  function syncBranchBlocks(b,p){
    const previous=new Set(b.cells||[]),cells=new Set(),cs=Math.cos(p.ang),sn=Math.sin(p.ang),left=p.x-p.L*cs,right=p.x+p.L*cs;
    for(let x=clamp(Math.floor(left/CS),1,GW-2);x<=clamp(Math.floor(right/CS),1,GW-2);x++){
      const dx=clamp((x+.5)*CS-p.x,-p.L*cs,p.L*cs),y=p.y+dx*sn/cs,top=world.top[x];
      const row=Math.floor((y+2)/CS);
      if(row<1||row>=GH-1)continue;
      // Só ocupa o espaço físico do galho. Não preenche o poço inteiro.
      const i=idx(x,row);if(world.cell[i]===AIR&&(!world.block[i]||previous.has(i)))cells.add(i);
      if(isHoleCol(x)&&Math.abs(row-(top-1))<=1){const j=idx(x,top-1);if(world.cell[j]===AIR&&(!world.block[j]||previous.has(j)))cells.add(j);}
    }
    const changed=[];for(const i of previous)if(!cells.has(i)){world.block[i]=0;changed.push(i);}for(const i of cells)if(!previous.has(i)){world.block[i]=1;changed.push(i);}
    b.cells=[...cells];for(const i of changed)refreshWalkAround(i,false);
    b.blocks=b.cells.some(i=>isHoleCol(cx(i))&&cy(i)>=world.top[cx(i)]-2);
    if(changed.length){b.fv=-1;world.fieldsDirty=true;}
    const target=b.fieldPose;if(!target||Math.abs(target.x-p.x)+Math.abs(target.y-p.y)+Math.abs(target.L-p.L)+Math.abs(target.ang-p.ang)*p.L>=CS*.5){b.fieldPose=p;b.fv=-1;}
  }
  function branchTerrainKey(b){let key=Math.round(b.hp*10)+'|';for(let c=Math.max(1,b.x0-1);c<Math.min(GW-1,b.x0+b.len+1);c++)key+=world.top[c]+','+world.cell[idx(c,world.top[c])]+',';return key;}
  function landBranch(b){
    b.state='rest';b.fy=0;const p=b.pose&&b.terrainKey===branchTerrainKey(b)?b.pose:branchPose(b);b.pose=p;b.ang=p.ang;b.ry=p.y+4;b.terrainKey=branchTerrainKey(b);syncBranchBlocks(b,p);b.n0=b.cells.length;
    addFx('dust',p.x,p.y);
    // As operárias cuidam disso sozinhas; o toque do jogador só reforça a equipe.
    if(b.blocks){toast('Um galho tapou uma entrada. As operárias já vão tirar.',colony.observationMode===true?'':'alert',5,b);log('um galho caiu e bloqueou uma entrada');}
    else{log('um galho caiu no terreno');toast('Um galho caiu. As operárias já vão tirar.','',5,b);}
  }
  function updateBranch(b,dt){
    b.t+=dt;
    if(b.state==='fall'){
      const key=branchTerrainKey(b),p=b.pose&&b.terrainKey===key?b.pose:branchPose(b);b.pose=p;b.terrainKey=key;b.ry=p.y+4;b.fy+=240*dt;b.ang+=(p.ang-b.ang)*Math.min(1,dt*3);
      if(b.fy>=0)landBranch(b);return;
    }
    b.life-=dt;const key=branchTerrainKey(b);
    if(key!==b.terrainKey||!b.pose){
      const p=branchPose(b),old=b.pose;b.pose=p;b.ry=p.y+4;b.ang=p.ang;b.terrainKey=key;
      if(old&&p.y-old.y>CS*.7){releaseBranchBlocks(b);b.state='fall';b.fy=old.y-p.y;b.ang=old.ang;return;}
      syncBranchBlocks(b,p);
    }
    if(!b.auto&&b.t>(b.blocks?6:12))b.auto=true; // tempo de as operárias descobrirem o galho
    if(b.hp<=0){releaseBranchBlocks(b);b.gone=true;colony.stats.obstacles++;log('as operárias removeram um galho');unlockFact('trilhas');toast('O galho foi removido e a passagem está livre.','good');}
    else if(b.life<=(b.blocks?-DAY:0)){releaseBranchBlocks(b);b.gone=true;log('um galho apodreceu e virou adubo');unlockFact('decomposicao');}
  }
  function drawBranch(g, b, t) {
    if(b.gone)return;const p=b.pose||branchPose(b),L=p.L;
    g.save();g.translate(p.x,p.y+(b.fy||0));g.rotate(b.ang??p.ang);
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(30,15,5,.2)'; g.lineWidth = 7; g.beginPath(); g.moveTo(-L, 3); g.lineTo(L, 3); g.stroke();
    g.strokeStyle = '#5d4128'; g.lineWidth = 6; g.beginPath(); g.moveTo(-L, 0); g.quadraticCurveTo(0, -2, L, 0.5); g.stroke();
    g.strokeStyle = '#7a5838'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(-L + 2, -1.5); g.quadraticCurveTo(0, -3, L - 2, -1); g.stroke();
    g.strokeStyle = '#5d4128'; g.lineWidth = 1.8;
    for (let k = 0; k < 3; k++) { const px = -L + (k + 0.6) * (2 * L / 3.2); g.beginPath(); g.moveTo(px, -1); g.lineTo(px + 5, -7 - (k % 2) * 3); g.stroke(); }
    g.fillStyle = 'rgba(60,40,22,.6)'; for (let k = 0; k < 4; k++) { ellipse(g, -L + (k + 0.5) * (2 * L / 4), 0, 1, 0.6); g.fill(); }
    g.restore();
  }

  // ---------- borboletas: visitantes pacíficas ----------
  function butterflyFlower(b,purpose){
    const opts=[];
    for(const p of plants){
      if(p.grow<.35||Math.abs(p.x*CS+4-b.x)>CS*65)continue;
      for(let i=0;i<p.leaves.length;i++){
        const L=p.leaves[i];if(L.hp<.4)continue;
        if(purpose==='nectar'&&!L.petal||purpose==='eggs'&&(L.petal||p.grow<.5||butterflyBrood.some(e=>e.p===p&&!e.gone)))continue;
        const q=leafWorld(p,L),d=Math.hypot(q.x-b.x,q.y-b.y);
        const repeat=b.lastPlant===p&&b.lastLeaf===i?180:0;
        opts.push({p,i,score:d+Math.random()*95+repeat});
      }
    }
    opts.sort((a,b)=>a.score-b.score);return opts[0]||null;
  }
  function butterflyDestination(b,rest=false){
    const canLay=colony.time>=(b.layAt||0)&&butterflyBrood.length<6;
    const purpose=rest?'shelter':canLay&&Math.random()<.45?'eggs':Math.random()<.65?'nectar':'rest';
    b.purpose=purpose;b.target=butterflyFlower(b,purpose);
    if(!b.target&&purpose!=='rest'&&purpose!=='shelter'){b.purpose='rest';b.target=butterflyFlower(b,'rest');}
    if(b.target&&(rest||Math.random()<.78)){
      const q=leafWorld(b.target.p,b.target.p.leaves[b.target.i]);
      b.tx=clamp(q.x,CS*2,WW-CS*2);b.ty=q.y-3;b.land=true;
    }else{
      b.target=null;b.land=rest;b.purpose=rest?'shelter':'explore';
      const dir=Math.random()<.5?-1:1;
      b.tx=clamp(b.x+dir*rr(45,150),CS*2,WW-CS*2);
      if(Math.abs(b.tx-b.x)<20)b.tx=clamp(b.x-dir*90,CS*2,WW-CS*2);
      b.ty=groundAt(colOf(b.tx))-(rest?3:rr(25,76));
    }
    b.tripT=0;b.activity=rest?'Buscando abrigo':b.purpose==='nectar'?'Procurando flores':b.purpose==='eggs'?'Procurando local para pôr ovos':'Explorando o jardim';
  }
  function spawnButterfly(){
    if(butterflies.length>=3||dayFactor()<.48||colony.rain>.25||colony.founding)return false;
    const col=freeSurfaceCol(8,70,0);if(col<0)return false;
    const x=col*CS+4,y=groundAt(col)-rr(30,68);
    const b={kind:'borboleta',x,y,life:DAY*rr(4,8),palette:Math.floor(rr(0,BUTTERFLY_COLORS.length)),scale:rr(.88,1.12),phase:rr(0,TAU),t:0,vx:0,vy:0,state:'fly',dir:1,tripT:0};
    butterflyDestination(b);butterflies.push(b);ensureStats();colony.stats.butterflyColors|=1<<b.palette;unlockFact('borboletas',false);saveSoon();return true;
  }
  function butterflyDeath(b){
    if(b.gone)return;b.gone=true;
    const x=colOf(b.x),drop=clamp(groundAt(x)-b.y-2*FAUNA_VISUAL.borboleta,0,180);
    const c={x,kind:'borboleta',amount:7,max:7,claims:0,palette:b.palette,col:butterflyPalette(b.palette)[0],state:drop>3?'falling':'rest',drop:drop>3?drop:0,t:0,seed:b.phase};
    carcasses.push(c);markCollectionAttention(c,true);recordEcoAchievement('butterflyCycles');unlockFact('borboletas',false);unlockFact('restos',false);saveSoon();
    toast('Uma borboleta morreu. As formigas podem recolher os restos.','',5,c);
    log('uma borboleta completou seu ciclo de vida');
  }
  function updateButterfly(b,dt){
    b.t+=dt;b.life-=dt;
    if(b.life<=0){butterflyDeath(b);return;}
    if(b.state==='emerge'){b.activity='Expandindo as asas';b.emergeT-=dt;if(b.emergeT<=0){b.state='fly';butterflyDestination(b);}return;}
    const quiet=dayFactor()<.38||colony.rain>.35;
    if(b.state==='rest'){
      if(b.target&&plants.includes(b.target.p)&&b.target.p.leaves[b.target.i]?.hp>.2){
        const q=leafWorld(b.target.p,b.target.p.leaves[b.target.i]);b.x=q.x;b.y=q.y-3;
      }else if(b.target){b.target=null;b.y=groundAt(colOf(b.x))-3;}
      if(quiet)b.activity=colony.rain>.35?'Abrigada da chuva':'Descansando à noite';
      else{
        const leaf=b.target?.p.leaves[b.target.i];
        b.activity=leaf?.petal?'Alimentando-se de néctar':b.purpose==='eggs'?'Examinando a folha':'Descansando';
        b.perchT=(b.perchT||0)+dt;
        if(b.laidHere)b.activity='Depositando ovo';
        if(b.perchT>=2&&b.target&&!b.perchAction){b.perchAction=true;butterflyReproduce(b);}
        b.restT-=dt;
        if(b.restT<=0){b.lastPlant=b.target?.p;b.lastLeaf=b.target?.i;b.state='fly';b.laidHere=false;butterflyDestination(b);b.vx=0;b.vy=-5;}
      }
      return;
    }
    if(!Number.isFinite(b.tx)||!Number.isFinite(b.ty)||b.target&&(!plants.includes(b.target.p)||!(b.target.p.leaves[b.target.i]?.hp>.2)))butterflyDestination(b,quiet);
    if(quiet&&b.purpose!=='shelter')butterflyDestination(b,true);
    if(!quiet&&b.purpose==='shelter')butterflyDestination(b);
    b.tripT=(b.tripT||0)+dt;
    if(b.target){const L=b.target.p.leaves[b.target.i],q=leafWorld(b.target.p,L),m=plantLeafMotion(b.target.p,L,q.x,q.y-3);b.tx=q.x+m.dx;b.ty=q.y-3+m.dy;}
    const dx=b.tx-b.x,dy=b.ty-b.y,d=Math.hypot(dx,dy);
    if(d<4){
      if(b.land){b.state='rest';b.restT=rr(3.5,7.5);b.perchT=0;b.perchAction=false;b.laidHere=false;if(b.target){const q=leafWorld(b.target.p,b.target.p.leaves[b.target.i]);b.x=q.x;b.y=q.y-3;}else{b.x=b.tx;b.y=b.ty;}b.vx=b.vy=0;return;}
      butterflyDestination(b,quiet);return;
    }
    if(b.tripT>18){butterflyDestination(b,quiet);return;}
    const speed=quiet?20:33,slow=Math.min(1,Math.max(.32,d/14)),angle=Math.atan2(dy,dx);
    const sway=Math.sin(b.t*3+b.phase)*Math.min(5,d*.18);
    const vx=Math.cos(angle)*speed*slow-Math.sin(angle)*sway,vy=Math.sin(angle)*speed*slow+Math.cos(angle)*sway;
    b.vx=lerp(b.vx||0,vx,Math.min(1,dt*5));b.vy=lerp(b.vy||0,vy,Math.min(1,dt*5));
    b.x=clamp(b.x+b.vx*dt,CS*2,WW-CS*2);{const fg=b.target?groundAt(colOf(b.x)):flyGroundAt(colOf(b.x));b.y=clamp(b.y+b.vy*dt,fg-170,fg-2);}
    if(Math.abs(b.vx)>3)b.dir=b.vx>0?1:-1;
  }
  // Borboleta em 2,5D: no voo, vista de três quartos com as asas batendo em ângulo real;
  // pousada, de perfil com as asas fechadas para cima (verso visível), abrindo de vez em quando ao sol.
  const butterflyViews=new WeakMap();
  function drawButterfly(g,b,t){
    const fly=b.state==='fly',phase=b.t*15+b.phase,dir=b.dir<0?-1:1;
    let phi,wingScale=1;
    if(b.state==='emerge'){const u=clamp(1-b.emergeT/12,0,1);phi=lerp(1.45,.95,u);wingScale=.45+.55*u;}
    else if(fly)phi=lerp(1.4,-.3,.16+.84*Math.abs(Math.sin(phase)));
    else phi=lerp(1.42,.2,Math.pow(.5+.5*Math.sin(b.t*.95+b.phase),5));
    const qT=fly?(dir>0?.45:Math.PI-.45):(dir>0?.12:Math.PI-.12),pT=fly?.7:.35;
    let v=butterflyViews.get(b);if(!v){v={q:qT,p:pT,t};butterflyViews.set(b,v);}
    const dt=clamp(t-v.t,0,.1);v.t=t;
    if(typeof S==='undefined'||!S.paused){v.q+=clamp(qT-v.q,-dt*Math.PI/.35,dt*Math.PI/.35);v.p+=clamp(pT-v.p,-dt*2,dt*2);}
    g.save();if(b.state==='fly'&&!b.fromBrood)g.globalAlpha*=clamp((b.t||0)/1,0,1);{const m=b.state==='rest'&&b.target?.p?plantLeafMotion(b.target.p,b.target.p.leaves[b.target.i],b.x,b.y):null;g.translate(b.x+(m?m.dx:0),b.y+(m?m.dy:0));}
    if(fly)g.rotate(clamp((b.vy||0)/160,-.35,.35)*dir);
    const scale=FAUNA_VISUAL.borboleta*b.scale*1.12;g.scale(scale,scale);
    if(!fly)g.translate(0,-1.8);
    butterflyModel(g,{palette:b.palette,q:v.q,pitch:v.p,phi,t,alive:true,legs:!fly,wingScale});
    g.restore();
  }

  // ---------- metamorfose: usa as mesmas plantas e adultos ----------
  function butterflyReproduce(b){
    const p=b.target.p,i=b.target.i,L=p.leaves[i];
    if(!L||L.hp<.55||p.grow<.5)return;
    if(L.petal && colony.time>=(b.pollinateAt||0)){
      b.pollinateAt=colony.time+DAY;
      recordEcoAchievement('butterflyPollination');
      if(colony.sprouts.length<4&&Math.random()<.25){
        const col=freeSurfaceCol(8,70,3);
        if(col>=0)colony.sprouts.push({x:col,at:colony.time+rr(15,30),readyAt:colony.time+6,src:'vento'});
      }
    }
    if(L.petal||b.purpose!=='eggs'||butterflyBrood.length>=6||colony.time<(b.layAt||0))return;
    if(Math.random()>.85*(C||climate()).insects||butterflyBrood.some(e=>e.p===p)){b.layAt=colony.time+15;return;}
    b.layAt=colony.time+DAY*rr(3,5);b.laidHere=true;
    const q=leafWorld(p,L);
    const e={kind:'borboleta',p,i,x:q.x,y:q.y,stage:'egg',left:DAY*rr(1,2),palette:b.palette,phase:rr(0,TAU),age:0};
    butterflyBrood.push(e);unlockFact('borboleta_ovo',false);toast('Uma borboleta depositou um ovo em uma folha.','',5,e);saveSoon();
  }
  function updateButterflyBrood(e,dt){
    const L=e.p.leaves[e.i];
    if(!plants.includes(e.p)||!L||L.hp<.12){e.gone=true;saveSoon();return;}
    const q=leafWorld(e.p,L);e.age+=dt;e.x=q.x;e.y=q.y+2;
    if(e.stage==='larva'){
      e.x+=Math.sin(e.age*.35+e.phase)*3;
      L.hp=Math.max(Math.min(.24,L.hp),L.hp-dt*.00065);
      if(L.regrow===undefined)L.regrow=0;
    }
    e.left-=dt;
    if(e.left>0)return;
    if(e.stage==='egg'){
      if(butterflyBrood.filter(v=>v.stage==='larva'&&!v.gone).length>=3){e.left=5;return;}
      e.stage='larva';e.age=0;e.left=DAY*rr(3,5);
      recordEcoAchievement('butterflyHatches');unlockFact('borboleta_lagarta',false);
      toast('Uma pequena lagarta nasceu no jardim.','',5,e);
    }else if(e.stage==='larva'){
      if(butterflyBrood.filter(v=>v.stage==='pupa'&&!v.gone).length>=3){e.left=5;return;}
      e.stage='pupa';e.left=DAY*rr(2,4);e.age=0;
      recordEcoAchievement('butterflyPupae');unlockFact('borboleta_pupa',false);
      toast('Uma lagarta iniciou sua metamorfose.','',5,e);
    }else{
      if(butterflies.length>=4){e.left=5;return;}
      const b={kind:'borboleta',x:e.x,y:e.y,life:DAY*rr(4,8),palette:e.palette,scale:rr(.88,1.12),phase:e.phase,t:0,vx:0,vy:0,state:'emerge',emergeT:12,dir:1,tripT:0,layAt:colony.time+DAY};
      butterflies.push(b);e.gone=true;ensureStats();colony.stats.butterflyColors|=1<<b.palette;
      recordEcoAchievement('butterflyBorn');unlockFact('borboleta_adulta',false);
      toast('Uma nova borboleta nasceu no seu terreno!','good',5,b);
    }
    saveSoon();
  }
  function drawButterflyBrood(g,e){
    g.save();{const m=e.p&&plants.includes(e.p)?plantLeafMotion(e.p,e.p.leaves[e.i],e.x,e.y):null;g.translate(e.x+(m?m.dx:0),e.y+(m?m.dy:0));}
    if(e.stage==='egg'){
      faunaOval(g,'#b9ad6a',0,.15,1.65,2.05);faunaOval(g,'#ece2a8',-.1,0,1.45,1.85);
      g.strokeStyle='rgba(160,146,84,.6)';g.lineWidth=.16;g.beginPath();for(const x of [-.8,-.3,.2,.7]){g.moveTo(x,-1.6);g.quadraticCurveTo(x*1.15,0,x,1.7);}g.stroke();
      faunaOval(g,'rgba(255,255,240,.8)',-.55,-.85,.35,.5);
    }else if(e.stage==='larva'){
      const size=clamp(.55+e.age/(DAY*4),.55,1.25),seg=[];
      g.scale(size,size);
      for(let i=0;i<8;i++)seg.push([(i-3.5)*1.55,Math.sin(e.age*5-i*.7)*.7,1.25+(i>0&&i<7?.25:0)]);
      g.strokeStyle='#4f5d2e';g.lineWidth=.35;g.lineCap='round';g.beginPath();
      for(let i=1;i<7;i++){const [x,y,r]=seg[i];g.moveTo(x,y+r*.6);g.lineTo(x-.15,y+r+.35);}g.stroke();
      for(const [x,y,r] of seg)faunaOval(g,'#5f7a37',x,y+.12,r,r*1.05);
      for(const [x,y,r] of seg)faunaOval(g,'#93b056',x-.05,y-.08,r*.92,r*.9);
      for(const [x,y,r] of seg)faunaOval(g,'#c7d77e',x-.2,y-r*.45,r*.5,r*.25);
      for(let i=1;i<7;i++){const [x,y,r]=seg[i];faunaOval(g,'#2f3a1e',x,y+r*.2,.18,.18);faunaOval(g,i%2?'#e7c64f':'#f3efd2',x+.2,y-r*.15,.26,.22);}
      const [hx,hy]=seg[7];faunaOval(g,'#3f4a26',hx+1.1,hy,1.15,1.2);faunaOval(g,'#5d6b36',hx+.95,hy-.35,.55,.35);faunaOval(g,'#151a0e',hx+1.6,hy-.25,.2,.2);
    }else{
      g.strokeStyle='#b7ae86';g.lineWidth=.35;g.beginPath();g.moveTo(-.4,-3.6);g.lineTo(0,-2.4);g.moveTo(.4,-3.6);g.lineTo(0,-2.4);g.stroke();
      faunaOval(g,'#d8d2b5',0,-2.35,.55,.3);
      g.fillStyle='#4f7a3e';g.beginPath();g.moveTo(0,-2.2);g.bezierCurveTo(2.6,-1.6,2.6,3.6,.4,5.6);g.quadraticCurveTo(0,6.1,-.4,5.6);g.bezierCurveTo(-2.6,3.6,-2.6,-1.6,0,-2.2);g.fill();
      g.fillStyle='#7aa75a';g.beginPath();g.moveTo(0,-1.9);g.bezierCurveTo(1.9,-1.2,2,3.3,.3,5.1);g.quadraticCurveTo(-1.2,2.2,0,-1.9);g.fill();
      g.strokeStyle='rgba(42,70,34,.55)';g.lineWidth=.18;g.beginPath();g.moveTo(-1.4,.2);g.quadraticCurveTo(0,1.4,1.5,.1);g.moveTo(-.9,2.6);g.quadraticCurveTo(0,3.3,1.1,2.5);g.stroke();
      g.fillStyle='#d9b444';for(const [x,y] of [[-1.2,.25],[-.4,.55],[.5,.5],[1.25,.2],[0,3.6]]){ellipse(g,x,y,.2,.17);g.fill();}
      faunaOval(g,'rgba(255,255,230,.45)',-.8,0,.3,1.4,.15);
    }
    g.restore();
  }

  // ---------- controle biológico: pulgões e joaninhas ----------
  const aphidCount=p=>(p.aphids||[]).reduce((n,v)=>n+(v||0),0);
  const plantHealth=p=>Math.round(100*(p.leaves.length?p.leaves.reduce((n,L)=>n+clamp(L.hp,0,1),0)/p.leaves.length:1));
  const eligiblePlant=p=>p.grow>.55&&p.kind!=='capim'&&p.leaves.some(L=>!L.petal&&L.hp>.32);
  const aphidPlants=()=>plants.filter(p=>aphidCount(p)>0);
  function spawnAphids(){
    if(aphidPlants().length>=2)return false;
    const options=plants.filter(p=>eligiblePlant(p)&&!aphidCount(p)&&(p.aphidSafeUntil||0)<=colony.time);
    if(!options.length)return false;
    const p=pick(options),ls=p.leaves.map((L,i)=>!L.petal&&L.hp>.55?i:-1).filter(i=>i>=0);
    if(!ls.length)return false;
    p.aphids=p.leaves.map(()=>0);p.aphids[pick(ls)]=4;p.aphidBirth=rr(12,22);p.aphidEaten=0;
    toast('Há pulgões na planta. Toque nela para atrair joaninhas.','alert',5,p);
    log('pulgões colonizaram uma planta');unlockFact('pulgoes',false);return true;
  }
  function segmentDistance(px,py,ax,ay,bx,by){
    const dx=bx-ax,dy=by-ay,t=clamp(((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy||1),0,1);
    return Math.hypot(px-ax-dx*t,py-ay-dy*t);
  }
  // Madeira e folhas acompanham o mesmo balanço do desenho.
  function plantHitDistance(p,w){
    const base=plantBase(p),grow=p.grow,sw=Math.sin(S.t*1.3+(p.sway||0))*(1.5+(S.plantWind||0)*4);
    const point=(x,y)=>[base.x+(x-sw*y/80)*grow,base.y+y*grow];
    let best=Infinity;
    const line=(a,b,r)=>{best=Math.min(best,Math.max(0,segmentDistance(w.x,w.y,a[0],a[1],b[0],b[1])-r));};
    for(const br of p.branches||[]){
      let prev=point(br.x0,br.y0);
      for(let j=1;j<=8;j++){
        const t=j/8,v=1-t,q=point(v*v*br.x0+2*v*t*((br.x0+br.x1)/2+2)+t*t*br.x1,lerp(br.y0,br.y1,t));
        line(prev,q,br.w*grow*.5);prev=q;
      }
    }
    if(ECO_VIS.winter<=.6)for(const L of p.leaves){
      if(L.hp<=.02)continue;
      const a=point(L.x,L.y),angle=L.a+Math.sin(S.t*2+L.x)*.05*(1+(S.plantWind||0)*3),sc=.45+.55*L.hp;
      const b=[a[0]+Math.cos(angle)*L.len*sc*grow,a[1]+Math.sin(angle)*L.len*sc*grow];
      line(a,b,Math.max(1,L.wid*.5*sc*grow));
    }
    return best;
  }
  function leafOccupancy(p,L){
    const i=p?.leaves.indexOf(L)??-1;if(i<0)return null;
    const brood=butterflyBrood.find(e=>!e.gone&&e.p===p&&e.i===i);
    if(brood)return {kind:'brood',ref:brood};
    const butterfly=butterflies.find(b=>!b.gone&&b.state==='rest'&&b.target?.p===p&&b.target.i===i);
    if(butterfly)return {kind:'butterfly',ref:butterfly};
    const lady=ladybugs.find(l=>!l.gone&&l.state!=='leave'&&l.p===p&&l.li===i);
    if(lady)return {kind:'ladybug',ref:lady};
    const hopper=hoppers.find(h=>!h.gone&&!h.leaving&&h.perch&&['up','eat'].includes(h.perch.mode)&&h.food?.p===p&&h.food.L===L);
    if(hopper)return {kind:'hopper',ref:hopper};
    if((p.aphids?.[i]||0)>0)return {kind:'aphids',count:p.aphids[i]};
    return null;
  }
  function visibleLeaf(p,L){return !!p&&plants.includes(p)&&!p.departing&&p.kind!=='capim'&&p.grow>.2&&L.hp>.05&&(ECO_VIS.winter<.56||!!leafOccupancy(p,L));}
  function cuttableLeaf(p,L){return visibleLeaf(p,L)&&p.leaves.includes(L)&&!leafOccupancy(p,L);}
  function nearestCutLeaf(p,w){
    if(!p)return null;const b=plantBase(p);let best=null,bd=Infinity;
    for(const L of p.leaves){if(!visibleLeaf(p,L))continue;const x=b.x+(L.x+Math.cos(L.a)*L.len*.45)*p.grow,y=b.y+(L.y+Math.sin(L.a)*L.len*.45)*p.grow,d=Math.hypot(w.x-x,w.y-y);if(d<bd){bd=d;best=L;}}return best;
  }
  function leafAt(w,r=3){
    let hit=null,bd=r;
    for(const p of plants){
      if(p.departing||p.kind==='capim'||p.grow<=.2)continue;
      const base=plantBase(p),grow=p.grow,sw=Math.sin(S.t*1.3+(p.sway||0))*(1.5+(S.plantWind||0)*4);
      if(Math.abs(w.x-base.x)>120*grow+r||w.y>base.y+r||w.y<base.y-220*grow-r)continue;
      for(const L of p.leaves){
        if(!visibleLeaf(p,L))continue;
        const x=base.x+(L.x-sw*L.y/80)*grow,y=base.y+L.y*grow,angle=L.a+Math.sin(S.t*2+L.x)*.05*(1+(S.plantWind||0)*3),sc=(.45+.55*L.hp)*grow;
        const dx=w.x-x,dy=w.y-y,c=Math.cos(angle),s=Math.sin(angle),lx=(dx*c+dy*s)/sc,ly=(-dx*s+dy*c)/sc,len=L.len,width=L.wid*.5;
        // The leafShape cubic bulges to about 70% of its width, narrow at both ends.
        const t=clamp(lx/Math.max(.1,len),0,1),half=width*3*t*(1-t)*.95;
        const dist=Math.hypot(Math.max(0,-lx,lx-len),Math.max(0,Math.abs(ly)-half))*sc;
        const score=dist+Math.abs(ly)*sc*.025;
        if(score<bd){bd=score;hit={plant:p,leaf:L};}
      }
    }return hit;
  }
  function plantAt(w,r,infestedOnly=false){
    let best=null,bd=r;
    for(const p of plants){
      if(p.departing||infestedOnly&&!aphidCount(p))continue;
      const d=plantHitDistance(p,w);
      if(d<bd){bd=d;best=p;}
    }return best;
  }
  function attractionInfo(p){
    return {count:aphidCount(p),health:plantHealth(p),visitors:ladybugs.filter(l=>l.p===p&&l.state!=='leave').length,
      active:(p.attractUntil||0)>colony.time,cooldown:Math.max(0,(p.attractCooldown||0)-colony.time)};
  }
  function attractLadybugs(p){
    if((C||climate()).winter>=.6||!plants.includes(p)||p.departing||!aphidCount(p)||(p.attractCooldown||0)>colony.time)return false;
    // Atração é um estímulo temporário, não teletransporte. A chegada depende
    // do clima e de espaço para visitantes; joaninhas presentes podem migrar.
    p.attractUntil=colony.time+DAY*.75;p.attractCooldown=colony.time+DAY;
    p.attractCheck=colony.time+rr(8,14);recordEcoAchievement('ladyAttractions');saveSoon();
    log('o jardim foi preparado para atrair joaninhas');return true;
  }
  function aphidLeaf(p){
    const cand=p.leaves.map((L,i)=>({i,n:p.aphids?.[i]||0,L})).filter(q=>q.n>0&&q.L.hp>.15).sort((a,b)=>b.n-a.n);
    if(cand.length)return cand[0].i;
    const ls=p.leaves.map((L,i)=>L.hp>=.2&&!L.petal?i:-1).filter(i=>i>=0);
    return ls.length?pick(ls):-1;
  }
  function ladyTarget(exclude=null){
    const opts=plants.filter(p=>p!==exclude&&eligiblePlant(p)&&!ladybugs.some(l=>l.p===p&&l.state!=='leave'));
    const weighted=opts.map(p=>({p,w:1+aphidCount(p)*2+(p.attractUntil>colony.time?18:0)+(p.bloomT>0||p.leaves.some(L=>L.petal&&L.hp>.3)?3:0)}));
    weighted.sort((a,b)=>b.w-a.w);
    if(!weighted.length)return null;
    let n=weighted.reduce((a,b)=>a+b.w,0)*Math.random();
    for(const q of weighted){n-=q.w;if(n<=0)return q.p;}
    return weighted[0].p;
  }
  function ladyPoint(p,li){const L=p?.leaves[li];if(!L)return null;const q=leafWorld(p,L);return {x:q.x,y:q.y-1.4*FAUNA_VISUAL.ladybug};}
  function ladyFly(l,p,li){
    const q=ladyPoint(p,li);if(!q)return false;
    const same=l.p===p&&l.state==='walk';
    l.p=p;l.li=li;l.state='fly';l.flight=0;l.fromX=l.x;l.fromY=l.y;l.eating=false;
    const d=Math.hypot(q.x-l.x,q.y-l.y);l.flightDur=clamp(d/(same?15:48)+(same?.85:.6),1.3,12);l.flightArc=same?clamp(d*.20,3,12):clamp(d*.13,9,24);l.dir=q.x>=l.x?1:-1;return true;
  }
  function spawnLadybug(preferred=null){
    if(ladybugs.length>=3)return false;
    const p=preferred&&eligiblePlant(preferred)?preferred:ladyTarget();
    if(!p||ladybugs.some(l=>l.p===p&&l.state!=='leave'))return false;
    const li=aphidLeaf(p),q=ladyPoint(p,li);if(!q)return false;
    const l={kind:'ladybug',p,li,x:q.x+(Math.random()<.5?-1:1)*110,y:q.y-80,t:0,life:DAY*rr(.55,.95),biteT:1,state:'fly',dir:1};
    ladyFly(l,p,li);ladybugs.push(l);
    if(ladybugs.filter(l=>l.state!=='leave').length>=3)colony.stats.ladyPeak=Math.max(3,colony.stats.ladyPeak||0);
    unlockFact('relacoes',false);return true;
  }
  function finishAphids(p){
    if(aphidCount(p)>0)return;
    p.aphids=null;p.aphidSafeUntil=colony.time+DAY*1.6;p.attractUntil=0;
    if(p.aphidEaten>0){
      colony.stats.aphidControlled++;p.ladyT=DAY*.45;
      toast('As joaninhas reduziram os pulgões. A planta se recupera.','good',5,p);
      log('uma infestação foi controlada pelas joaninhas');unlockFact('controlebiologico',false);saveSoon();
    }
    p.aphidEaten=0;
  }
  function updateAphids(dt){
    for(const p of plants){
      if(!aphidCount(p))continue;
      for(let i=0;i<p.leaves.length;i++){
        const L=p.leaves[i],n=p.aphids[i]||0;if(!n)continue;
        if(L.hp<.12||L.petal){p.aphids[i]=0;continue;}
        // Fração pequena de seiva; plantas não morrem de uma infestação.
        L.hp=Math.max(Math.min(.24,L.hp),L.hp-n*.00038*dt);if(L.regrow===undefined)L.regrow=0;
        if(colony.rain>.65&&Math.random()<dt*.025)p.aphids[i]=Math.max(0,n-1);
      }
      if(!aphidCount(p)){finishAphids(p);continue;}
      p.aphidBirth=(p.aphidBirth??15)-dt;
      if(p.aphidBirth<=0){
        p.aphidBirth=rr(15,26);
        if(aphidCount(p)<18){
          const ls=p.leaves.map((L,i)=>!L.petal&&L.hp>.35&&(p.aphids[i]||0)<5?i:-1).filter(i=>i>=0);
          if(ls.length)p.aphids[pick(ls)]++;
        }
      }
      if(p.attractUntil>colony.time&&(p.attractCheck||0)<=colony.time){
        p.attractCheck=colony.time+rr(9,16);
        if(colony.rain<.35&&!ladybugs.some(l=>l.p===p&&l.state!=='leave')){
          const visitor=ladybugs.find(l=>l.state==='walk'&&!aphidCount(l.p));
          if(visitor)ladyFly(visitor,p,aphidLeaf(p));
          else if(Math.random()<.65)spawnLadybug(p);
        }
      }
    }
  }
  function updateLadybug(l,dt){
    l.t+=dt;l.life-=dt;
    if(l.state==='leave'){l.leaveT=(l.leaveT||0)+dt;l.x+=l.dir*45*dt;l.y-=(45+Math.min(75,l.leaveT*22))*dt;if(l.leaveT>4.5){l.gone=true;l.p=null;}return;}
    const q=ladyPoint(l.p,l.li);
    if(l.life<=0||!plants.includes(l.p)||!q){l.state='leave';l.dir=l.x<WW/2?-1:1;return;}
    if(l.state==='fly'){
      l.flight+=dt;const u=clamp(l.flight/l.flightDur,0,1),f=clamp((u-.14)/.72,0,1),v=f*f*(3-2*f);
      l.x=lerp(l.fromX,q.x,v);l.y=lerp(l.fromY,q.y,v)-Math.sin(f*Math.PI)*(l.flightArc||12);
      if(u>.86){l.x=q.x;l.y=q.y;}
      if(u>=1){l.state='walk';l.biteT=1;l.idleT=0;unlockFact('asas_joaninha',false);if(aphidCount(l.p)>0&&l.notifiedPlant!==l.p){l.notifiedPlant=l.p;toast('Uma joaninha encontrou os pulgões.','',4,l,'ladybug');unlockFact('controlebiologico',false);}}
      return;
    }
    const n=l.p.aphids?.[l.li]||0;
    if(n){
      // Aproxima-se do pulgão que será consumido, com pausa de mastigação.
      const target=aphidPoint(l.p,l.li,n-1);
      const dx=target.x-l.x,dy=target.y-l.y,d=Math.hypot(dx,dy);
      l.dir=dx>=0?1:-1;
      if(d>2.4){l.x+=dx/d*Math.min(d,dt*8);l.y+=dy/d*Math.min(d,dt*8);l.eating=false;return;}
      l.eating=true;l.idleT=0;l.biteT-=dt;
      if(l.biteT<=0){l.biteT=rr(1.7,2.8);l.p.aphids[l.li]=Math.max(0,n-1);l.p.aphidEaten=(l.p.aphidEaten||0)+1;colony.stats.aphidsEaten++;
        if(!aphidCount(l.p))finishAphids(l.p);
      }
    }else{
      l.eating=false;l.idleT=(l.idleT||0)+dt;
      if(aphidCount(l.p)>0){const li=aphidLeaf(l.p);if(li>=0&&li!==l.li)ladyFly(l,l.p,li);}
      else{
        l.x=lerp(l.x,q.x+Math.sin(l.t*1.4)*1.6,Math.min(1,dt*3));l.y=lerp(l.y,q.y,Math.min(1,dt*3));
        if(l.idleT>6){const p=ladyTarget(l.p);if(p&&aphidCount(p))ladyFly(l,p,aphidLeaf(p));else if(l.idleT>18){l.state='leave';l.dir=l.x<WW/2?-1:1;}}
      }
    }
  }
  function aphidPoint(p,i,k){
    const L=p.leaves[i],q=leafWorld(p,L),angle=L.a;
    const along=(k%3-1)*2.7,side=(Math.floor(k/3)-.5)*2.8;
    return {x:q.x+Math.cos(angle)*along-Math.sin(angle)*side,y:q.y+Math.sin(angle)*along+Math.cos(angle)*side};
  }
  function drawAphids(g,p,t){
    for(let i=0;i<p.leaves.length;i++)for(let k=0;k<(p.aphids?.[i]||0);k++){
      const q=aphidPoint(p,i,k),m=plantLeafMotion(p,p.leaves[i],q.x,q.y);g.save();g.translate(q.x+m.dx,q.y+m.dy);g.rotate(p.leaves[i].a+.4*k);
      g.strokeStyle='#455634';g.lineWidth=.25;g.beginPath();
      for(const sign of [-1,1]){for(let j=0;j<3;j++){g.moveTo(-.5+j*.5,sign*.2);g.lineTo(-.8+j*.5,sign*(1.1+.08*Math.sin(t*5+j)));}g.moveTo(1,sign*.3);g.lineTo(1.75,sign*(.75+.12*Math.sin(t*4+k)));}g.stroke();
      faunaOval(g,'#607849',-.45,0,1.25,.85);faunaOval(g,'#94ac62',-.65,-.2,.72,.43);faunaOval(g,'#465b34',.75,0,.57,.53);g.restore();
    }
  }
  // ---------- joaninha em 2,5D ----------
  // Cúpula dos élitros com pintas que acompanham a curvatura; pronoto com manchas claras; asas
  // membranosas sob os élitros. Na folha é vista de cima e gira no plano para onde anda; no voo,
  // a câmera desce para três quartos. Estado visual não salvo.
  const ladyPoses=new WeakMap();
  function ladyPose(l,t,flying){
    let s=ladyPoses.get(l);
    const hd0=l.dir<0?Math.PI:0;
    if(!s){s={hd:hd0,q:flying?(l.dir<0?Math.PI-.35:.35):0,rot:0,p:flying?.55:1.4,x:l.x,y:l.y,t};ladyPoses.set(l,s);}
    const dt=clamp(t-s.t,0,.1);s.t=t;
    const live=typeof S==='undefined'||!S.paused;
    const dx=l.x-s.x,dy=l.y-s.y;s.x=l.x;s.y=l.y;
    if(!flying&&dx*dx+dy*dy>.0004)s.hd=Math.atan2(dy,dx);
    let qT,rotT,pT;
    if(flying){qT=l.dir<0?Math.PI-.35:.35;rotT=0;pT=.55;}
    else{const back=Math.cos(s.hd)<0;qT=back?Math.PI:0;rotT=Math.atan2(Math.sin(s.hd-qT),Math.cos(s.hd-qT));pT=1.4;}
    if(live){
      const k=Math.min(1,dt*7);
      s.q+=clamp(qT-s.q,-dt*Math.PI/.3,dt*Math.PI/.3);
      s.rot+=Math.atan2(Math.sin(rotT-s.rot),Math.cos(rotT-s.rot))*k;
      s.p+=clamp(pT-s.p,-dt*3,dt*3);
    }
    return s;
  }
  function ladybugModel(g,o){
    const c=Math.cos(o.q),z=Math.sin(o.q),E=.17,cp=Math.cos(o.pitch),sp=Math.sin(o.pitch),EY=E*cp+sp;
    const P=(x,y,d)=>[x*c-d*z,y*cp+(d*c+x*z)*EY];
    const sx=(rx,w)=>Math.sqrt(rx*rx*c*c+w*w*z*z),sy=(ry,rx,w)=>Math.hypot(ry*cp,Math.sqrt(w*w*c*c+rx*rx*z*z)*sp);
    const depth=(x,y,d)=>(d*c+x*z)*cp-y*sp;
    const items=[],add=(k,f)=>items.push([k,f]);
    const ell=(x,y,d,rx,ry,w,col)=>{const q=P(x,y,d);faunaOval(g,col,q[0],q[1],sx(rx,w),sy(ry,rx,w));};
    const path=pts=>{g.beginPath();for(let i=0;i<pts.length;i++){const v=P(pts[i][0],pts[i][1],pts[i][2]);i?g.lineTo(v[0],v[1]):g.moveTo(v[0],v[1]);}};
    const line=(pts,w,col)=>{g.strokeStyle=col;g.lineWidth=w;g.lineCap='round';g.lineJoin='round';path(pts);g.stroke();};
    // Marca sobre um elipsoide: só aparece se a superfície estiver voltada para a câmera.
    const mark=(cx0,cy0,cd,rx,ry,w,x,d,r,col)=>{
      const u=1-((x-cx0)/rx)**2-((d-cd)/w)**2;if(u<=0)return;
      const y=cy0-ry*Math.sqrt(u),nx=(x-cx0)/(rx*rx),ny=(y-cy0)/(ry*ry),nd=(d-cd)/(w*w),nl=Math.hypot(nx,ny,nd);
      const dot=(nx*z*cp-ny*sp+nd*c*cp)/nl;if(dot<.1)return;
      const q=P(x,y,d);faunaOval(g,col,q[0],q[1],r*(.4+.6*dot),r*(.4+.6*dot));
    };
    const {t,open,walk,detail}=o;
    // Pernas: três pares saindo de baixo do corpo.
    for(const s of [-1,1])for(let k=0;k<3;k++){
      const x=-.8+k*.85,st=walk?Math.sin(t*9+k*Math.PI+(s>0?Math.PI:0))*.27:0,fold=open>.3?-.35:0;
      add(depth(x,.7,s*1.3),()=>line([[x,.45,s*.55],[x+st-.2,.6+fold,s*1.35],[x+st-.45,1.0+fold,s*1.85]],.25,'#35241b'));
    }
    // Ventre escuro.
    add(depth(0,.45,0)-.01,()=>ell(0,.4,0,1.65,.38,1.3,'#2a1e19'));
    // Asas membranosas (voo).
    if(open>.02)for(const s of [-1,1]){
      const f=Math.sin(t*24+s*.1),lift=open*(1.1+.5*f),spread=open*(.75+.25*f);
      add(depth(-1.6,-1.2-lift,s*2.2)+.2,()=>{
        const pts=[[.6,-.9,s*.35],[-1.5,-1.7-lift,s*(1.2+2.2*spread)],[-4.1,-1.1-lift*.6,s*(1+1.6*spread)],[-3.4,-.5,s*.6]];
        g.fillStyle='rgba(235,230,204,.6)';path(pts);g.closePath();g.fill();
        if(detail)line([[.6,-.9,s*.35],[-3.7,-1.05-lift*.6,s*(.9+1.5*spread)]],.2,'rgba(139,126,100,.55)');
      });
    }
    // Élitros: cúpula fechada ou duas metades erguidas no voo.
    const EX=1.7,EY0=-.3,ER=1.25,EW=1.55,EC=-.3;
    if(open>.02){
      // Cada élitro é uma concha num plano inclinado: ergue-se e abre para o lado no voo.
      for(const s of [-1,1]){
        const C=[-.45,-.85-open*.7,s*(.5+.4*open)],A=[1.55,-.4*open,0],B=[0,-.22*open,s*.8];
        const at=(a,b)=>[C[0]+a*A[0]+b*B[0],C[1]+a*A[1]+b*B[1],C[2]+a*A[2]+b*B[2]];
        add(depth(...C)+.1,()=>{
          const rim=[];for(let k=0;k<20;k++){const th=k/20*TAU;rim.push(at(Math.cos(th),Math.sin(th)));}
          g.fillStyle='#c94632';path(rim);g.closePath();g.fill();g.strokeStyle='#872d24';g.lineWidth=.22;g.stroke();
          if(detail){for(const [a,b,r] of [[-.55,.15,.25],[.05,.45,.22],[.5,-.05,.24]]){const q=P(...at(a,b));faunaOval(g,'#30221e',q[0],q[1],r,r);}}
        });
      }
    }else add(depth(0,-.9,0),()=>{
      ell(EC,EY0,0,EX,ER,EW,'#872d24');ell(EC-.04,EY0-.08,0,EX*.94,ER*.92,EW*.9,'#c94632');
      // brilho: de cima e à esquerda da tela
      const hq=P(-.45,EY0-ER*.85,-.45*(c>=0?1:-1));faunaOval(g,'rgba(240,120,90,.75)',hq[0],hq[1],.8*Math.max(.45,sx(1,1)/1.4),.36);
      // sutura entre os élitros
      const seam=[];for(let k=0;k<=8;k++){const x=-EX*.95+k*EX*1.9/8,u=1-(x/EX)**2;seam.push([EC+x,EY0-ER*Math.sqrt(Math.max(0,u)),0]);}
      if(detail)line(seam,.16,'#5f241d');
      // marca(cx,...) usa o centro EC da cúpula; as pintas seguem a curvatura
      const M=(x,d,r)=>mark(EC,EY0,0,EX,ER,EW,EC+x,d,r,'#30221e');
      for(const s of [-1,1]){M(-.88,s*.67,.31);M(-.02,s*.91,.27);M(.62,s*.47,.29);}
      M(-1.35,0,.24);
      faunaOval(g,'rgba(255,242,205,.42)',hq[0]-.2,hq[1]-.05,.42,.15);
    });
    // Pronoto preto com manchas claras e cabeça pequena.
    // pronoto à frente dos élitros (na vista de cima, por cima da borda deles)
    add(depth(1.25,-.9,0)+.02,()=>{
      ell(1.25,-.1,0,.72,.8,1.1,'#352722');
      for(const s of [-1,1])mark(1.25,-.1,0,.72,.8,1.1,1.35,s*.62,.27,'#e6d5bd');
    });
    add(depth(1.85,-.9,0)+.03,()=>{
      ell(1.82,.08,0,.45,.45,.58,'#201a17');
      const w=Math.sin(t*4)*.1;
      for(const s of [-1,1])line([[2.1,-.05,s*.3],[2.4,-.25+w,s*.55],[2.65,-.2+w,s*.92]],.19,'#241c17');
    });
    items.sort((a,b)=>a[0]-b[0]);for(const it of items)it[1]();
  }
  function drawLadybug(g,l,t){
    const size=FAUNA_VISUAL.ladybug,flying=l.state==='fly'||l.state==='leave';
    g.save();if(l.state==='leave')g.globalAlpha*=clamp((4.5-(l.leaveT||0))/2,0,1);{const m=!flying&&l.p?plantLeafMotion(l.p,l.p.leaves[l.li],l.x,l.y):null;g.translate(l.x+(m?m.dx:0),l.y+(m?m.dy:0));}g.scale(size,size);
    const u=l.state==='fly'?clamp(l.flight/l.flightDur,0,1):l.state==='leave'?clamp((l.leaveT||0)/.3,0,1):0;
    const open=l.state==='leave'?u:flying?Math.min(1,u/.14,(1-u)/.14):0;
    const pose=ladyPose(l,t,flying);
    g.rotate(pose.rot+(l.eating?Math.sin(t*18)*.07:flying?0:.06*Math.sin(t*1.4+(l.li||0)+.7)));
    const m=g.getTransform(),detail=Math.hypot(m.a,m.b)>2;
    ladybugModel(g,{q:pose.q,pitch:pose.p,t,open,walk:!flying&&!l.eating,detail});
    g.restore();
  }

  // =====================================================================
  //  EVENTOS DE AMBIENTE
  // =====================================================================
  function gust(pow, dur, quiet) {
    colony.windTarget = Math.max(colony.windTarget || 0, pow);
    colony.windLeft = Math.max(colony.windLeft || 0, dur);
    if (pow > 0.65 && !quiet) {
      toast('O vento forte dificulta o transporte das folhas.', 'alert');
      log('uma ventania atravessou o terreno');
      breakPlants(pow);
    }
    return true;
  }
  const flyingDebris=[];const puddles=[];
  function detachPlantLeaf(p,L,pow){
    if(leafOccupancy(p,L))return;
    const q=leafWorld(p,L);if(flyingDebris.length<60)flyingDebris.push({x:q.x,y:q.y,vx:rr(45,100)*pow,vy:rr(-75,-25),a:L.a,spin:rr(-3,3),life:4,max:4,col:L.col,len:L.len*p.grow,w:L.wid*p.grow});
    L.hp=0;L.regrow=rr(DAY*.4,DAY*.8);
  }
  function uprootPlant(p,pow){
    if(flyingDebris.length<60)flyingDebris.push({plant:p,x:plantBase(p).x,y:plantBase(p).y,vx:rr(50,85)*pow,vy:-65,a:0,spin:rr(1,2),life:5,max:5});
    discardPlant(p);
  }
  function discardPlant(p){
    if(!plants.includes(p))return;
    p.departing=true;
    for(const a of ants)if(a.plant===p){releaseClaim(a);a.plant=null;a.surfaceSide=null;a.wp=false;if(['climb','cut','down'].includes(a.state))placeOnSurface(a);a.state=a.carry?'home':'out';}
    plants.splice(plants.indexOf(p),1);
    for(const l of ladybugs)if(l.p===p){l.state='leave';l.leaveT=0;l.dir=l.x<WW/2?-1:1;}
    for(const e of butterflyBrood)if(e.p===p)e.gone=true;
    for(const h of hoppers)if(h.perch===p||h.perch?.p===p){h.perch=null;h.feeding=false;}
    for(const b of butterflies)if(b.target===p||b.target?.p===p){b.target=null;b.land=false;b.state='fly';}
  }
  function breakPlants(pow) {
    const young = shuffle(plants.filter(p => p.grow < 0.75||pow>.85&&plants.length>24&&!p.planted));
    const maxBreak = Math.min(2, Math.max(1, Math.floor(plants.length * 0.15)));
    let broken = 0;
    for (const p of young) {
      if (broken >= maxBreak) break;
      if (Math.random() < 0.55 * pow) {
        uprootPlant(p,pow); broken++;
        const gx = p.x * CS + 4, gy = groundAt(p.x);
        addFx('poof', gx, gy - 2);
        for (let k = 0; k < 4; k++) { const f = addFx('leaffall', gx + rr(-8, 8), gy - rr(20, 50)); f.gy = gy - 2; f.col = pick(LEAF_COLS); }
      }
    }
    // plantas grandes perdem algumas folhas, que ficam no chão para as formigas
    for (const p of shuffle(plants.filter(p => p.grow >= 0.75)).slice(0, 3)) {
      let lost = 0;
      for (const L of p.leaves) if (L.hp > 0.4 && Math.random() < 0.2 * pow) { detachPlantLeaf(p,L,pow);lost++; }
      if (lost) piles.push({ x: clamp(p.x + (Math.random() < 0.5 ? -3 : 3), 3, GW - 4), n: Math.min(5, lost + 1) });
    }
    if (broken) { toast(`A ventania derrubou ${broken === 1 ? 'uma muda' : broken + ' mudas'}. Replante com Plantar quando o vento passar.`); log(`a ventania derrubou ${broken === 1 ? 'uma planta' : broken + ' plantas'}`); }
  }
  function leafFall() {
    const cand = shuffle(plants.filter(p => p.grow > 0.6 && p.kind !== 'capim')).slice(0, 2);
    if (!cand.length) return false;
    let fallen=0;
    for (const p of cand) {
      let n = 0;
      for (const L of p.leaves) if (L.hp > 0.5 && !leafOccupancy(p,L) && Math.random() < 0.25 && n < 4) { L.hp = 0; L.regrow = rr(DAY * 0.4, DAY * 0.8); n++; }
      if (!n) continue;
      const gx = p.x * CS + 4, gy = groundAt(p.x);
      for (let k = 0; k < n + 2; k++) { const f = addFx('leaffall', gx + rr(-14, 14), gy - rr(40, 80)); f.gy = gy - 2; f.col = C.autumn > 0.4 ? pick(['#c9963e', '#b8743a', '#d4b04a', '#a8823a']) : pick(LEAF_COLS); }
      piles.push({ x: clamp(p.x + (Math.random() < 0.5 ? -2 : 2), 3, GW - 4), n: n + 1 });fallen+=n;
    }
    if(fallen)toast('As formigas podem recolher as folhas que caíram.','',4,piles[piles.length-1]);
    return fallen>0;
  }
  function windSeed() {
    if (plants.length >= 26) return false;
    const col = freeSurfaceCol(10, 90, 4); if (col < 0) return false;
    colony.sprouts.push({ x: col, at: colony.time + rr(15, 30), readyAt:colony.time+6, src: 'vento' });
    const f = addFx('seedfly', (col - 30) * CS, groundAt(col) - 120, 6); f.tx = col * CS + 4; f.gy = groundAt(col) - 1;
    log('o vento trouxe uma semente');
    toast('O vento trouxe uma nova semente para o terreno.','',4,f);
    return true;
  }
  function fruitFall() {
    const cand = plants.filter(p => p.grow > 0.8 && p.kind === 'arbusto');
    if (!cand.length) return false;
    const p = pick(cand);
    piles.push({ x: clamp(p.x + (Math.random() < 0.5 ? -2 : 2), 3, GW - 4), n: 6, kind: 'fruta' });
    toast('Há frutos maduros no chão para recolher.','',4,piles[piles.length-1]);
    log('frutos maduros caíram no terreno');
    unlockFact('decomposicao');
    return true;
  }
  function bloom() {
    const cand = plants.filter(p => p.grow > 0.5 && p.kind !== 'capim');
    if (!cand.length) return false;
    for (const p of cand) { p.bloomT = DAY * 1.2; for (const L of p.leaves) if (L.hp < 1) L.hp = Math.min(1, L.hp + 0.5); }
    toast('Surgiram flores e folhas novas.', 'good');
    log('floração abundante');
    return true;
  }
  function leafReserve() {
    const cand = plants.filter(p => p.grow > 0.6);
    if (!cand.length) return false;
    const p = pick(cand);
    piles.push({ x: clamp(p.x + (Math.random() < 0.5 ? -3 : 3), 3, GW - 4), n: 10 });
    toast('Uma reserva natural de folhas se formou na superfície.','',4,piles[piles.length-1]);
    log('formou-se uma reserva natural de folhas');
    return true;
  }
  function favorable() {
    colony.growBoostUntil = colony.time + DAY;
    toast('As plantas vão crescer e brotar mais rápido.', 'good');
    log('começou um período favorável ao crescimento das plantas');
    return true;
  }
  function drought() {
    if (droughtActive()) return false;
    colony.droughtUntil = colony.time + DAY * rr(2, 4);
    colony.nextRain = Math.max(colony.nextRain, colony.droughtUntil + DAY * 0.2);
    colony.droughtOn = 1;
    toast('Começou a seca. Regue as plantas e confira a umidade do jardim.', 'alert');
    log('começou um período de seca');
    unlockFact('seca');
    return true;
  }
  function startRain(pow, dur, label) {
    if (colony.rainLeft > 0 || droughtActive()) return false;
    colony.rainLeft = dur; colony.stormPow = pow;
    if (label) { toast(label, 'alert', 5); log(label.toLowerCase().replace(/[.!].*$/, '')); }
    unlockFact('chuva');
    return true;
  }
  function storm() {
    if (!startRain(1, rr(60, 90), 'A tempestade pode levar água para dentro do ninho.')) return false;
    gust(0.9, 70, true);
    breakPlants(0.9);
    if(branches.length<2&&Math.random()<.65)dropBranch();
    return true;
  }
  // ---------- infecção do jardim (inspirada no Escovopsis) ----------
  const infectionTotal = () => { let s = 0; for (const i of world.stats.gardenCells) s += world.infect[i]; return s; };
  function infect() {
    const chs = world.chambers.filter(c => c.type === ROOM_GARDEN && c.cells.length >= 6);
    if (!chs.length || infectionTotal() > 0) return false;
    const ch = pick(chs);
    const affected=shuffle(ch.cells.slice()).slice(0,2+((Math.random()*3)|0));
    for(const i of affected)world.infect[i]=210;
    colony.infectionOn = 1;
    toast('Há um fungo parasita no jardim. Toque no jardim para ajudar as jardineiras.', 'alert',12,{eventCell:affected[0],icon:'fungus',fungusCare:true});
    log('um fungo parasita contaminou parte do jardim');
    unlockFact('fungo_parasita');
    return true;
  }
  function infectionStep(dt) {
    const g = world.stats.gardenCells; if (!g.length) return;
    let total = 0, infected = 0;
    const moistOK = colony.moist > 35 && colony.moist < 85;
    for (const i of g) {
      const v = world.infect[i]; if (!v) continue;
      total += v; infected++;
      const old=world.fungus[i];world.fungus[i] = Math.max(0, old - 0.006 * (v / 255) * dt);fungusDelta(world.fungus[i]-old);
      world.infect[i] = Math.max(0, v - (moistOK ? 0.9 : 0.3) * dt);
    }
    const gardeners = ants.filter(a => a.job === 'garden').length;
    if (infected && infected < g.length * 0.4 && Math.random() < dt * 0.08 * (colony.moist > 85 ? 1.8 : 1) * (gardeners < 2 ? 1.5 : 1)) {
      const src = g.filter(i => world.infect[i] > 100);
      if (src.length) { const s = pick(src), n = s + pick([1, -1, GW, -GW]); if (world.room[n] === ROOM_GARDEN && world.cell[n] === DUG) world.infect[n] = Math.min(255, world.infect[n] + 120); }
    }
    if (colony.infectionOn && !g.some(i=>world.infect[i]>0)) {
      colony.infectionOn = 0; colony.stats.recoveries++; colony.stats.infectionRecovered++;
      log('o jardim de fungos se recuperou da contaminação');
      toast('As jardineiras eliminaram a contaminação do jardim.', 'good');
    }
  }
  // ---------- desmoronamentos ----------
  // Soterramentos pequenos e recuperáveis. Causas: chuva forte, solo encharcado e túneis longos sem apoio.
  // Nunca atingem a câmara real, berçários, jardins, crias ou formigas; lixeiras e túneis podem ceder,
  // e o que havia ali (lixo, fragmentos de folha) fica guardado para voltar na recuperação.
  function caveInAllowed(){
    return !colony.founding&&colony.time>DAY*3&&ants.length>=25&&colony.time-(colony.lastCaveIn??-1e9)>DAY*2.2&&(colony.fieldRescue?.length||0)<8&&!colony.royalRisk;
  }
  function tunnelRun(i){let n=1;for(const s of [-1,1]){let j=i+s;while(n<30&&world.cell[j]===DUG&&!world.room[j]){n++;j+=s;}}return n;}
  function collapse(cause='rain') {
    const royal = world.stats.royalCells,soft=[...(world.stats.nurseryCells||[]),...(world.stats.gardenCells||[])];
    const near = (i, list, d) => list.some(r => Math.abs(cx(r) - cx(i)) + Math.abs(cy(r) - cy(i)) < d);
    const open=i=>world.cell[i]===DUG&&(!world.room[i]||world.room[i]===ROOM_TRASH)&&!journeyReserved(i);
    const wetNear=i=>{for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){const j=i+dx+dy*GW;if(j>0&&j<NCELL&&world.water[j]>.18)return true;}return false;};
    // Sorteia entre túneis reais (antes o sorteio era no mapa todo e raramente acertava um túnel).
    const pool=[];for(let i=GW*(SURF+3);i<Math.min(NCELL,GW*(SURF+41));i++)if(open(i))pool.push(i);
    for (let tries = 0; tries < 90 && pool.length; tries++) {
      const i0 = pool[(Math.random() * pool.length) | 0];
      if (near(i0, royal, 9) || world.entrances.some(c => Math.abs(c - cx(i0)) < 2 && cy(i0) < world.top[c] + 3)) continue;
      if (cause==='humid'&&!wetNear(i0)&&colony.moist<84) continue;
      if (cause==='unstable'&&(tunnelRun(i0)<8||world.cell[i0-GW]!==SOIL)) continue;
      const region = [i0], seen = new Set([i0]), size = cause==='rain'?3 + ((Math.random() * 4) | 0):2+((Math.random()*2)|0);
      for (let k = 0; k < region.length && region.length < size; k++) for (const d of [1, -1, GW, -GW]) {
        const j = region[k] + d; if (seen.has(j)) continue; seen.add(j);
        if (open(j) && cy(j) > SURF + 2 && region.length < size) region.push(j);
      }
      if (region.some(i => brood.some(b => b.ci === i) || ants.some(a=>!a.dead&&a.ci===i) || reproductives.some(a=>!a.dead&&a.ci===i) || world.treasure.has(i) || near(i, royal, 9) || near(i, soft, 3))) continue;
      if(wouldIsolateQueen(region))continue; // o desabamento nunca separa a rainha da colônia
      // Insumos soterrados: o lixo das células e, perto do jardim, alguns fragmentos de folha em trânsito.
      const payload=new Map();
      for (const i of region) payload.set(i,[world.room[i]|0,world.junk[i]|0,0]);
      // Folhas a caminho do jardim ficam soterradas (não se perdem): voltam quando a terra for cavada.
      if((colony.leaves||0)>=3&&(near(i0,world.stats.gardenCells||[],10)||Math.random()<.55)){const k=Math.min(4,Math.max(1,Math.floor(colony.leaves*.1)));colony.leaves-=k;payload.get(i0)[2]=k;}
      for (const i of region) { fillCell(i); addFx('dust',cx(i)*CS+CS/2,cy(i)*CS+CS/2,1.2); }
      world.planDirty = true;
      rebuildFields();
      const iso = ants.filter(a => a.caste !== 'queen' && world.fields.r1[a.ci] === UNREACH && world.fields.out[a.ci] === UNREACH);
      colony.isolated = [...new Set([...(colony.isolated||[]).filter(v=>typeof v==='string'),...iso.map(a=>a.name)])];
      colony.lastCaveIn=colony.time;
      let target=null;
      if(typeof COLONY_FIELDWORK!=='undefined'){COLONY_FIELDWORK.register(region,cause,payload,cause+':'+Math.round(colony.time));target=COLONY_FIELDWORK.rescueTarget();}
      colony.fieldRescueNoticeAt=colony.time+DAY*.65;
      const why={rain:'depois da chuva forte',humid:'com o solo encharcado',unstable:'num túnel longo e sem apoio'}[cause]||'';
      const food=[...payload.values()].reduce((n,p)=>n+p[2],0),trash=[...payload.values()].some(p=>p[0]===ROOM_TRASH);
      const head=food?'Comida soterrada!':trash?'Lixeira soterrada':'Passagem soterrada';
      const obs=typeof isObservationMode==='function'&&isObservationMode();
      const what=obs?(food?` e cobriu ${food} ${food>1?'fragmentos':'fragmento'} de folha. As escavadeiras logo vão recuperá-${food>1?'los':'lo'}.`:'. As escavadeiras logo vão reabrir a passagem.'):food?` e cobriu ${food} ${food>1?'fragmentos':'fragmento'} de folha. Cave a terra marcada com Cavar para recuperá-${food>1?'los':'lo'}.`:trash?'. Cave a terra marcada com Cavar para recuperar o espaço da lixeira.':'. Cave a terra marcada com Cavar para reabrir o túnel.';
      toast(`<b>${head}</b>Um trecho de túnel cedeu ${why}${what}${iso.length ? ` ${iso.length} formiga(s) ficaram isoladas.` : ''}`, 'alert',12,target,food?'leaf':'dig');
      log(`um túnel desmoronou ${why}${iso.length ? ` e isolou ${iso.length} formiga(s)` : ''}`);
      unlockFact('reconstrucao');
      return true;
    }
    return false;
  }
  function checkIsolated() {
    if (!colony.isolated || !colony.isolated.length) return;
    const alive = colony.isolated.map(id => ants.find(a => !a.dead&&(typeof id==='string'?a.name===id:a.id===id))).filter(Boolean);
    const stuck = alive.filter(a => world.fields.r1[a.ci] === UNREACH && world.fields.out[a.ci] === UNREACH);
    if (!stuck.length) {
      const n = alive.length;
      colony.isolated = null;
      colony.stats.recoveries++;
      if (n) { colony.stats.rescued += n; log(`${n} formiga(s) isolada(s) foram resgatadas`); toast(`A passagem foi reaberta: ${n} formiga(s) isolada(s) foram resgatadas!`, 'good'); }
    }
  }

  // =====================================================================
  //  DIRETOR DE EVENTOS (comuns, ocasionais, raros)
  // =====================================================================
  const EVENTS = [
    { id: 'folhas', tier: 'common', w: c => 0.3 + c.autumn * 3, run: leafFall },
    { id: 'grilo', tier: 'common', w: c => hoppers.length < 3 ? 1.1 * c.insects * (1 - 0.6 * c.winter) : 0, run: () => spawnHopper() },
    { id: 'semente', tier: 'common', w: c => plants.length < 26 ? 0.4 + c.bloom * 0.5 + (1 - c.winter) * 0.3 : 0, run: windSeed },
    { id: 'brisa', tier: 'common', w: c => 0.7, run: () => gust(rr(0.3, 0.5), rr(20, 40)) },
    { id: 'pulgoes', tier: 'common', w:c=>aphidPlants().length<2&&plants.some(eligiblePlant)? .55*c.insects:0, run:spawnAphids },
    { id: 'borboleta', tier: 'common', w:c=>butterflies.length<3&&dayFactor()>.48&&colony.rain<.25&&c.winter<.6?(.8+c.bloom*.6)*c.insects:0, run:spawnButterfly },
    { id: 'joaninha', tier: 'common', w: c => ladybugs.length < 3 ? (aphidPlants().length?2.0:.45) * c.insects * (1-.7*c.winter) : 0, run:()=>spawnLadybug() },
    { id: 'minhoca', tier: 'occasional', w: c => worms.length < 2 ? (1 + (colony.moist > 60 ? 0.5 : 0)) * (1 + c.winter) : 0, run: spawnWorm },
    { id: 'aranha', tier: 'occasional', threat: true, w: c => spiders.length < 1 && plants.length ? 0.8 * c.insects : 0, run: spawnSpider },
    { id: 'chuvaforte', tier: 'occasional', w: c => colony.rainLeft <= 0 && !droughtActive() ? 0.6 * c.rain : 0, run: () => startRain(0.95, rr(40, 65), 'Chuva forte! A água pode entrar pelos olheiros.') },
    { id: 'galho', tier: 'occasional', threat: true, w: c => branches.length < 2 ? 0.6 + (colony.windPow > 0.5 ? 1 : 0) : 0, run: dropBranch },
    { id: 'ventania', tier: 'occasional', w: c => 0.5 + c.storm, run: () => gust(rr(0.7, 1), rr(30, 60)) },
    { id: 'moscas', tier: 'occasional', threat: true, w: c => !swarms.length && dayFactor() > 0.5 && foragersOutside() >= 3 ? 0.9 * c.insects : 0, run: spawnSwarm },
    { id: 'fruto', tier: 'occasional', w: c => 0.3 + c.bloom * 0.4 + c.autumn * 0.3, run: fruitFall },
    { id: 'floracao', tier: 'occasional', w: c => c.bloom * 1.2, run: bloom },
    { id: 'reserva', tier: 'occasional', w: c => c.autumn * 1.0, run: leafReserve },
    { id: 'favoravel', tier: 'occasional', w: c => colony.moist > 45 && c.winter < 0.5 ? 0.45 : 0, run: favorable },
    { id:'aranhalobo',tier:'rare',threat:true,w:c=>!spiders.length&&ants.length>=80&&plants.length&&colony.rain<.35?.8*c.insects:0,run:()=>spawnSpider(true) },
    { id: 'desmoronamento', tier: 'rare', threat: true, w: c => colony.time - (colony.lastHeavyRain || -1e9) < DAY * 0.5 && caveInAllowed() ? 2 : 0, run: () => collapse('rain') },
    { id: 'soloencharcado', tier: 'rare', threat: true, w: c => caveInAllowed() && (colony.moist >= 80 || world.wet) ? 0.9 : 0, run: () => collapse('humid') },
    { id: 'soloinstavel', tier: 'rare', threat: true, w: c => caveInAllowed() && (world.stats.dug || 0) > 260 ? 0.35 : 0, run: () => collapse('unstable') },
    // Preventivo: no máximo uma vez por estação, e só com a câmara real estabelecida.
    { id: 'riscoreal', tier: 'rare', threat: true, w: c => caveInAllowed() && (world.stats.royalCells||[]).length >= 4 && (colony.moist >= 62 || colony.rain > .3) && colony.royalRiskSeason !== seasonKey() ? 0.7 : 0, run: () => { const ok = typeof COLONY_FIELDWORK!=='undefined' && COLONY_FIELDWORK.royalRiskStart(); if (ok) { colony.royalRiskSeason = seasonKey(); colony.lastCaveIn = colony.time; } return ok; } },
    { id: 'infeccao', tier: 'rare', threat: true, w: c => world.stats.gardenCells.length >= 8 && !colony.infectionOn ? 1 + (colony.moist > 85 ? 1 : 0) : 0, run: infect },
    { id: 'seca', tier: 'rare', w: c => !droughtActive() ? c.drought * 2 : 0, run: drought },
    { id: 'tempestade', tier: 'rare', threat: true, w: c => colony.rainLeft <= 0 ? c.storm * 2 : 0, run: storm },
    { id: 'granizo', tier: 'rare', threat: true, w: c => colony.rainLeft <= 0 && c.winter < 0.4 ? c.storm * 1.4 + c.bloom * 0.35 : 0, run: hailStorm },
    { id: 'formigaleao', tier: 'rare', threat: true, w: c => pits.length < 1 && c.winter < 0.7 ? 1 : 0, run: spawnPit },
  ];
  const TIER_CD={common:.40,occasional:1.25,rare:3.5};
  const EVENT_FAMILY={folhas:'vegetacao',semente:'vegetacao',fruto:'vegetacao',floracao:'vegetacao',reserva:'vegetacao',brisa:'clima',ventania:'clima',chuvaforte:'clima',tempestade:'clima',granizo:'clima',seca:'clima',grilo:'fauna',borboleta:'fauna',joaninha:'fauna',pulgoes:'fauna',minhoca:'fauna',aranha:'ameaca',aranhalobo:'ameaca',moscas:'ameaca',formigaleao:'ameaca',galho:'obstaculo',desmoronamento:'obstaculo',soloencharcado:'obstaculo',soloinstavel:'obstaculo',riscoreal:'obstaculo',infeccao:'jardim',favoravel:'jardim'};
  function director(){
    if(colony.founding)return false;
    const now=colony.time,maturity=clamp((ants.length-10)/70,0,1);
    const recent=(Array.isArray(colony.directorHistory)?colony.directorHistory:[]).filter(v=>Array.isArray(v)&&Number.isFinite(v[2])&&now-v[2]<DAY*5).slice(-12);
    colony.directorHistory=recent;
    const roll=Math.random(),tier=roll<.035+.025*maturity?'rare':roll<.25?'occasional':roll<.78?'common':null;
    if(!tier)return false; // deliberately quiet intervals
    const stressed=colony.alarm>0||colony.starveT>5||world.wet||colony.raid||colony.infectionOn||colony.moist<18;
    const calm=now<(colony.calmUntil||0)||ants.length<14||stressed;
    const candidates=[];
    for(const ev of EVENTS){
      if(ev.tier!==tier||(colony.cd[ev.id]||0)>now||ev.threat&&calm)continue;
      if(C.winter>=.6&&['folhas','grilo','pulgoes','borboleta','joaninha','aranha','aranhalobo','moscas','formigaleao','floracao','fruto','reserva'].includes(ev.id))continue;
      const family=EVENT_FAMILY[ev.id]||ev.id;
      const last=recent[recent.length-1],same=recent.filter(v=>v[0]===ev.id),familyRecent=recent.slice(-3).filter(v=>v[1]===family).length;
      if(last?.[0]===ev.id||same.some(v=>now-v[2]<DAY*.80))continue;
      let w=ev.w(C);if(C.winter>=.6&&ev.id==='minhoca')w*=1.25;
      if(ev.threat)w*=.3+.7*maturity;
      w*=1/(1+familyRecent*1.5+same.length*.8);
      if(w>0)candidates.push([ev,w,family]);
    }
    if(!candidates.length)return false;
    let r=Math.random()*candidates.reduce((sum,v)=>sum+v[1],0),selected=candidates[0];
    for(const item of candidates){r-=item[1];if(r<=0){selected=item;break;}}
    const [ev,,family]=selected;
    if(!ev.run())return false;
    colony.directorHistory=[...recent,[ev.id,family,now]].slice(-12);
    colony.cd[ev.id]=now+DAY*TIER_CD[ev.tier]*rr(.85,1.45);
    if(ev.tier!=='common')colony.stats.events++;
    if(ev.threat)colony.calmUntil=now+DAY*(ev.tier==='rare'?2:.8);
    return true;
  }

  // =====================================================================
  //  TAREFAS ESPECIAIS DAS FORMIGAS (remover galho, aterrar funil, limpar jardim)
  // =====================================================================
  function targetField(T) {
    if (!T.field) T.field = new Uint16Array(NCELL);
    if (T.fv !== world.fieldsVer) {
      T.fv = world.fieldsVer;
      if (T.kind === 'branch') {
        const set = new Set(T.cells),p=T.pose||branchPose(T),cs=Math.cos(p.ang),sn=Math.sin(p.ang);
        bfs(T.field, i => { if(set.has(i))return false;const x=i%GW;for(const d of [1,-1,GW,-GW,GW+1,GW-1,-GW+1,-GW-1]){const j=i+d;if(set.has(j)&&Math.abs(j%GW-x)<=1)return true;}if(world.cell[i]!==AIR)return false;const px=(x+.5)*CS,py=antFloorY(i);return segmentDistance(px,py,p.x-p.L*cs,p.y-p.L*sn,p.x+p.L*cs,p.y+p.L*sn)<CS*1.6; });
      } else if (T.kind === 'pit') {
        const c0 = T.col; bfs(T.field, i => world.cell[i] === AIR && Math.abs(cx(i) - c0) <= 1 && cy(i) >= world.top[cx(i)] - 2);
      }
    }
    return T.field;
  }
  // Ritmo do trabalho lá fora: 0 parado, 1 reduzido, 2 normal. O serviço espera o tempo melhorar e continua de onde parou.
  function ritmoFora(T){
    if(colony.hailT>0||colony.raid&&!T.called)return 0;
    if((colony.coldOut||0)>.4)return T.blocks&&!exitOptions().length?1:0; // só se todas as saídas estiverem tapadas
    if((colony.rain||0)>.35&&!T.called)return 0;
    if(C&&C.winter>.6||winterShelterActive())return dayFactor()>.45?1:0;
    return 2;
  }
  function soltarTarefa(a,pausa=0){
    if(a.carry==='twig')a.carry=null;
    a.chore=null;a.wp=false;if(pausa)a.choreSkip=colony.time+pausa;
  }
  // Quem travou, enfraqueceu no frio ou ficou sem condição de trabalhar passa a vez a outra operária.
  function conferirTarefa(a){
    const c=a.chore,T=c.target;if(!c.out||!alive(T))return;
    if((colony.coldOut||0)>.05&&fracaNoFrio(a)){soltarTarefa(a,DAY*.3);return;}
    if(c.st!=='haul'&&c.st!=='dump'&&!ritmoFora(T)){soltarTarefa(a);return;}
    // Distância que falta em cada fase: enquanto ela diminui, a operária está trabalhando, por mais longe que seja.
    const d=c.st==='go'?targetField(T)[a.ci]:c.st==='haul'?world.fields.out[a.ci]:c.st==='dump'||c.st==='pos'?Math.abs(cx(a.ci)-c.tx):0;
    if(c.fase!==c.st||d<c.perto){c.fase=c.st;c.rota=T.fv;c.perto=d;c.desde=colony.time;}
    else if(c.rota!==T.fv){c.rota=T.fv;c.perto=d;} // o galho encolheu: mede a partir da rota nova
    else if(colony.time-c.desde>25){integrityCount('integrityTasks');soltarTarefa(a,45);}
  }
  function assignChores() {
    const busy = new Map();
    for (const a of ants) if (a.chore && a.chore.target) { conferirTarefa(a); if (a.chore) busy.set(a.chore.target, (busy.get(a.chore.target) || 0) + 1); }
    const jobs = [],teto=Math.max(1,Math.floor(ants.length*.06));
    for (const b of branches) if (b.state === 'rest' && !b.gone && (b.called || b.auto)) {
      const r=ritmoFora(b);if(!r)continue;
      jobs.push([b,'clear',b.called?(r===2?8:4):Math.min(teto,r===2?clamp(Math.ceil(b.hp/6),2,6)+(b.blocks?1:0):3)]);
    }
    for (const p of pits) if ((p.called || p.known) && !p.gone) { const r=ritmoFora(p); if(r)jobs.push([p, 'fill', p.called?3:Math.min(teto,2)]); }
    if (colony.infectionOn) {
      const chs = world.chambers.filter(c => c.type === ROOM_GARDEN && c.cells.some(i => world.infect[i] > 0));
      if (chs.length) {
        const ch = chs.sort((p, q) => q.cells.reduce((s, i) => s + world.infect[i], 0) - p.cells.reduce((s, i) => s + world.infect[i], 0))[0];
        jobs.push([ch, 'weed', Math.min(4, 1 + ants.filter(a => a.job === 'garden').length)]);
      }
    }
    jobs.sort((a,b)=>Number(!!b[0].called)-Number(!!a[0].called)||Number(!!b[0].blocks)-Number(!!a[0].blocks));
    const frio=(colony.coldOut||0)>.05;
    for (const [T, kind, want] of jobs) {
      let have = busy.get(T) || 0;
      if (have >= want) continue;
      const fora=kind!=='weed',f = fora ? targetField(T) : T.field;
      const cands = ants.filter(a => !a.dead && !a.restVisit && !a.playerCall && !a.chore && !a.carry && !a.task && !a.leaf && !a.carc && !a.pile && !a.waterTrip && !a.webTrap && !a.hopperGrip && !a.hitchHost && !a.royalVisit && a.caste !== 'queen' && !['climb', 'cut', 'down', 'nibble', 'dig', 'landing'].includes(a.state) && a.alarmT <= 0 && f[a.ci] !== UNREACH
        && (!fora || !(a.choreSkip>colony.time) && !(frio && fracaNoFrio(a)))
        && (fora || a.job === 'garden' || a.job === 'nurse' || a.job === 'idle'));
      if(!fora)cands.sort((p,q)=>f[p.ci]-f[q.ci]);
      else if(T.called)cands.sort((p,q)=>Number(q.caste==='sol')-Number(p.caste==='sol')||f[p.ci]-f[q.ci]);
      else{ // por conta própria: quem está livre e perto; berçário e jardim só em último caso
        const custo=a=>f[a.ci]+(a.job==='idle'?0:a.job==='forage'||a.job==='guard'?14:a.job==='dig'?25:70)+(a.guardReserve?30:0);
        cands.sort((p,q)=>custo(p)-custo(q));
      }
      for (const a of cands) { if (have >= want) break; a.wp=false;a.chore = { kind, target: T, st: 'go', t: 0, out: fora, k: have, n: want, voltas: 0 }; have++; }
      // Obstáculo sem ninguém: refaz o caminho; se continuar inalcançável, o tempo dá conta dele.
      if(!fora)continue;
      if(have)T.sozinho=0;
      else if((T.sozinho=(T.sozinho||0)+1)%30===0){T.fv=-1;if(T.sozinho>DAY*.75)T.life=T.blocks?-DAY:0;}
    }
  }
  function alive(T) {
    if (T.kind === 'branch') return branches.includes(T) && !T.gone && T.state === 'rest';
    if (T.kind === 'pit') return pits.includes(T) && !T.gone;
    return world.chambers[T.id] === T;
  }
  function choreAI(a, dt) {
    const c = a.chore, T = c.target;
    if (!T || !alive(T)) {
      if(a.carry==='twig'&&c.st==='dump'&&walkSurface(a,dt,c.tx)===false&&(c.fim=(c.fim||0)+dt)<12)return true; // leva o último pedaço até o fim
      soltarTarefa(a); return false;
    }
    if (c.kind === 'weed') {
      if (c.st === 'go') { const r = follow(a, dt, T.field); if (r === 1) { c.st = 'work'; c.t = 2.2; } else if (r === 2) a.chore = null; return !!a.chore; }
      a.chew = true; c.t -= dt; wander(a, dt * 0.4, ROOM_GARDEN);
      if (c.t > 0) return true;
      let best = -1, bv = 0; for (const i of T.cells) if (world.infect[i] > bv) { bv = world.infect[i]; best = i; }
      a.chore = null;
      if (best < 0) return false;
      world.infect[best] = Math.max(0, world.infect[best] - 150);const old=world.fungus[best];world.fungus[best]*=.85;fungusDelta(world.fungus[best]-old);
      a.carry = 'waste'; a.job = 'garden'; a.state = 'trash'; a.bin = null;
      return false;
    }
    const f = targetField(T);
    if (c.st === 'go') { const r = follow(a, dt, f, 1.1); if (r === 1) {
      c.st='work';c.t=rr(1.4,2.4);
      // Cada uma pega um trecho do galho, em vez de todas roerem a mesma ponta.
      if(c.kind==='clear'&&onSurface(a)&&c.n>1){const vao=T.len*clamp(T.hp/T.max,.08,1),x=Math.round(T.x0+T.len/2-vao/2+vao*(c.k+.5)/c.n);if(!isHoleCol(x)){c.st='pos';c.tx=clamp(x,2,GW-3);c.t=3.5;}}
    } else if (r === 2) soltarTarefa(a,10); return !!a.chore; }
    if (c.st === 'pos') { c.t-=dt; if (walkSurface(a,dt,c.tx,.9)||c.t<=0) { a.wp=false;c.st='work';c.t=rr(1.4,2.4); } return true; }
    if (c.st === 'work') {
      a.chew = true; c.t -= dt; if (Math.random() < dt * 4) sfxAt('cut',a.x,a.y);
      if (c.t > 0) return true;
      if (c.kind === 'fill') { T.fill += 0.25; a.chore = null; return false; }
      T.hp -= 1; a.carry = 'twig'; c.st = 'haul';
      return true;
    }
    if (c.st === 'haul') {
      if (onSurface(a)) { c.st = 'dump'; const x=cx(a.ci),lado=x>=nearestEntrance(x)?1:-1; c.tx = clamp(x + (Math.random() < 0.2 ? -lado : lado) * Math.round(rr(8, 14)), 2, GW - 3); return true; }
      const r = follow(a, dt, world.fields.out);
      if (r === 2) { a.carry = null; a.chore = null; return false; }
      return true;
    }
    if (c.st === 'dump') { if (walkSurface(a, dt, c.tx)) { a.carry = null; addFx('dust', a.x, a.y); if(++c.voltas<4&&T.hp>0){c.st='go';a.wp=false;}else a.chore = null; } return true; }
    a.chore = null; return false;
  }

  // =====================================================================
  //  INTERAÇÃO (prioridade sobre a ferramenta selecionada)
  // =====================================================================
  function nearWorm(w, x, y, r) { return w.alpha > 0.3 && w.state !== 'gone' && (Math.hypot(w.x-x,w.y-y)<r+2||w.pts.some(([px,py])=>Math.hypot(px-x,py-y)<r+2)); }
  function spiderPos(s) {if(s.state==='leave')return [s.x,s.y];const geom=webGeometry(s),x=geom.x,y=geom.y+(s.fight||0)*(s.large?19:11);if(!s.strike)return [x,y];const t=s.strike.t,u=t<.48?clamp(t/.48,0,1):clamp((1.25-t)/.77,0,1),q=u*u*(3-2*u);return [lerp(x,s.strike.x,q),lerp(y,s.strike.y,q)]; }
  function branchHit(b, x, y, r) {
    if(b.gone||b.state!=='rest')return false;
    const p=b.pose||branchPose(b),ang=b.ang??p.ang,dx=x-p.x,dy=y-p.y,L=p.L;
    const px=dx*Math.cos(ang)+dy*Math.sin(ang),py=-dx*Math.sin(ang)+dy*Math.cos(ang);
    if(segmentDistance(px,py,-L,0,L,0)<r+3.5)return true;
    for(let k=0;k<3;k++){const bx=-L+(k+.6)*(2*L/3.2);if(segmentDistance(px,py,bx,-1,bx+5,-7-(k%2)*3)<r+1)return true;}
    return false;
  }
  function entityAt(x, y, r) {
    for (const w of worms) if (nearWorm(w, x, y, r + 4)) return w;
    for (const s of spiders) { if(s.gone||s.state==='leave')continue;const [sx, sy] = spiderPos(s); if (Math.hypot(sx - x, sy - y) < r + 7*FAUNA_VISUAL.spider*(s.large?3.35:1.6)) return s; }
    for (const p of pits) if (!p.gone&&Math.abs(p.col * CS + 4 - x) < r + 10 && Math.abs(groundAt(p.col) - y) < r + 8) return p;
    for (const s of swarms) if (!s.gone&&!s.leaving&&Math.abs(s.x-x)<r+30&&Math.abs(swarmY(s)-y)<r+18)return s;
    for (const h of hoppers) {if(h.gone||h.leaving)continue;const s=hopperDrawScale(h.kind);if(((h.x-x)/(11*s+r))**2+((h.y-3.5*s-y)/(5*s+r))**2<1)return h;}
    for (const b of branches) if (branchHit(b, x, y, Math.min(r,8))) return b;
    return null;
  }
  function rallyFoe(f) {
    f.marked = f.large?60:30;orderExteriorAttack(f,f.marked); colony.rallyT = f.marked; colony.invT = 0;colony.guardReserveAt=0;
    let helpers = 0;
    for (const a of ants) {
      if (a.caste === 'queen' || a.carry) continue;
      if (a.caste === 'sol') a.alarmT = f.marked;
      else if (helpers < 8 && Math.abs(a.x - f.x) + Math.abs(a.y - f.y) < 420) { a.alarmT = 8; helpers++; }
    }
    markThreat(f,f.x,f.y); sfx('rally');
  }
  function hit(w, tol) {
    const e = entityAt(w.x, w.y, tol); if (!e) return false;
    if (e.kind === 'worm') {
      if(fleeWorm(e,true)){
        S.invalidToolTap={x:w.x,y:w.y,at:performance.now()};
        sfx('uiDrop');unlockFact('minhoca',false);
      }
    } else if (e.kind === 'spider') { if (e.state !== 'leave') { e.x = spiderPos(e)[0]; e.y = spiderPos(e)[1]; rallyFoe(e); } }
    else if (e.kind === 'branch') { markThreat(e,w.x,w.y);if (!e.called) { e.called = true; choreT=0; sfx('rally'); if((colony.coldOut||0)>.4)toast('Frio demais agora. Elas vão quando esquentar.','cold',4); }else sfx('uiDrop'); }
    else if (e.kind === 'pit') { markThreat(e,e.col*CS+4,groundAt(e.col)-4);e.known=true;if(!e.called){e.called=true;choreT=0;sfx('rally');unlockFact('formigaleao',false);}else sfx('uiDrop'); }
    else if(e.kind==='swarm'){if(!e.leaving){const first=!(e.called>0);e.called=30;e.marked=30;orderExteriorAttack(e,30);e.ci=surfCell(e.col);colony.guardReserveAt=0;colony.invT=0;markThreat(e,e.x,swarmY(e));sfx('rally');if(first)toast('As defensoras estão a caminho da trilha para afastar as moscas.','',4,e);}}
    else if(e.kind==='gafanhoto'||e.kind==='grilo'){
      if(e.gone)return true;
      if(e.kind==='grilo'){sfx('cricketTap');e.chirpT=rr(2,5);if(!e.heard){e.heard=true;unlockFact('grilo',false);}}
      else sfx('uiDrop');
      if(e.leaving)return true;
      e.ci=surfCell(colOf(e.perch?.baseX??e.x));
      const wasMarked=e.marked>0;callHopper(e);
      if(!wasMarked)toast('Defensoras chamadas para afastar o '+e.kind+'.','',4,e);
    }
    else { investigateSurface(colOf(e.x),e);sfx('click'); }
    return true;
  }
  // Durante o levantamento o tempo está parado. Calcular a pose dos
  // galhos e a posição das teias uma vez evita refazê-las a cada célula.
  function surveyProtection() {
    const poses=branches.filter(b=>!b.gone && b.state==='rest').map(b=>({...b,pose:b.pose||branchPose(b)}));
    const webs=spiders.filter(s=>!s.gone && s.state!=='leave').map(spiderPos);
    return (x,y,r)=>protects(x,y,r,poses,webs);
  }
  function protects(x, y, r, obstacles=branches, webs=null) {
    for (const w of worms) if (nearWorm(w, x, y, r)) return true;
    if(webs) {
      for(const [sx,sy] of webs) if(Math.hypot(sx-x,sy-y)<r+6) return true;
    } else for (const s of spiders) { if(s.gone||s.state==='leave')continue; const [sx, sy] = spiderPos(s); if (Math.hypot(sx - x, sy - y) < r + 6) return true; }
    for (const b of obstacles) if (branchHit(b, x, y, r * 0.5)) return true;
    for (const p of pits) if (!p.gone&&Math.abs(p.col * CS + 4 - x) < r + 6 && Math.abs(groundAt(p.col) - y) < r + 6) return true;
    return false;
  }

  // =====================================================================
  //  PASSO PRINCIPAL
  // =====================================================================
  let winterCleanupOwner=null,winterCleanupAt=0;
  // Virada de estação e um ponto por dia no histórico da população.
  function virarDia(){
    if (C.info.idx !== colony.seasonIdx) {
      colony.seasonIdx = C.info.idx;
      const s = C.info.season;
      log(`início ${s.art} ${s.name.toLowerCase()}`);
      toast(`Começou ${s.art === 'da' ? 'a' : 'o'} ${s.name.toLowerCase()}. ${s.desc}`, 'good', 6);
      unlockFact('estacoes');
      seasonTip(s.id);
    }
    syncVisualSeason(C.info);
    const d = dayNum();
    if (colony.histDay !== d) {
      colony.histDay = d;
      colony.popHist.push([d, ants.length, brood.length]);
      if (colony.popHist.length > 360) colony.popHist = colony.popHist.filter((_, k) => k % 2 === 0 || k === colony.popHist.length - 1);
    }
    if (ants.length > colony.stats.peakPop) colony.stats.peakPop = ants.length;
    while ((colony.born || 0) - colony.stats.genBase >= 60) { colony.stats.genBase += 60; colony.stats.generations++; log('uma nova geração de operárias nasceu'); }
  }
  // Predadores e pragas de passagem vão embora sem deixar formigas presas.
  function dispensarVisitantes(){
    for(const a of ants)if(a.hopperGrip){a.hopperGrip=null;placeOnSurface(a);a.state=a.carry?'home':'out';}
    for(const h of hoppers)fleeHopper(h);hoppers=[];
    for(const sp of spiders)releaseSpiderWeb(sp);spiders=[];
    swarms=[];pits=[];
  }
  // Tempo fora, em bloco: estação, plantas no inverno e galhos. O ritmo dos galhos foi medido ao vivo.
  function emLote(dt,operarias){
    ensureStats();C=climate();virarDia();winterShed();
    const forca=dt/DAY*(C.winter>.6?12:C.winter>.2?26:46)*clamp(operarias/60,.1,1);
    for(const b of branches){
      if(b.state==='fall')landBranch(b);
      b.auto=true;b.t+=dt;b.life=Math.max(b.life-dt,1);
      b.resto=(b.resto||0)+forca;const n=Math.min(b.hp,Math.floor(b.resto));b.resto-=n;b.hp-=n;
      updateBranch(b,0);
    }
    branches=branches.filter(b=>!b.gone);
  }
  function step(dt) {
    // Rainwater uses the existing terrain/water simulation, not decorative random puddles.
    if(puddles.length)puddles.length=0;
    if(colony.time>(colony.vegBalanceAt||0)){colony.vegBalanceAt=colony.time+DAY;
      if(plants.length>plantCapacity()+3){const p=plants.find(p=>!p.planted&&p.grow>.65&&p.leaves.every(l=>!l.claim));if(p){uprootPlant(p,.3);log('uma planta antiga deixou espaço para novas mudas');}}
    }
    for(let i=flyingDebris.length-1;i>=0;i--){const d=flyingDebris[i];d.life-=dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.vy+=dt*12;d.a+=d.spin*dt;if(d.life<=0||d.x>WW+200||d.x< -200)flyingDebris.splice(i,1);}
    ensureStats();
    C = climate();
    virarDia();
    // vento
    if (colony.windLeft > 0) colony.windLeft -= dt; else colony.windTarget = 0;
    colony.windPow += (colony.windTarget - colony.windPow) * Math.min(1, dt * 0.8);
    if (colony.windPow > 0.25 && !S.lowFx && Math.random() < dt * colony.windPow * 5) {
      const V = visibleRect(), f = addFx('windleaf', V.x0, rr(Math.max(V.y0, (SURF - 30) * CS), SURF * CS), 4);
      f.col = C.autumn > 0.4 ? pick(['#c9963e', '#b8743a', '#d4b04a']) : pick(LEAF_COLS); f.vx = 110 + colony.windPow * 170;
    }
    // pré-tempestade (as cortadeiras aceleram antes da chuva)
    const until = colony.nextRain - colony.time;
    colony.stormSoon = colony.rainLeft <= 0 && until > 0 && until < 25 && !droughtActive() ? 1 : 0;
    if (colony.stormSoon && foragersOutside() >= 2) unlockFact('tempestade');
    if (colony.rain > 0.85) colony.lastHeavyRain = colony.time;
    if (colony.droughtOn && !droughtActive()) { colony.droughtOn = 0; if(fungusTotal()>0&&queen&&!queen.dead)colony.stats.droughtSurvived++; log('a seca terminou'); toast('A seca terminou. As chuvas devem voltar aos poucos.', 'good'); }
    if (colony.rainbowT > 0) colony.rainbowT -= dt;
    // Inverno: criaturas de superfície se recolhem; não deixar referências ou presas órfãs.
    if(C.winter>=.6&&(winterCleanupOwner!==colony||colony.time>=winterCleanupAt||hoppers.length||spiders.length||swarms.length||butterflies.length||butterflyBrood.length||ladybugs.length||pits.length)){
      winterCleanupOwner=colony;winterCleanupAt=colony.time+.75;
      dispensarVisitantes();
      butterflies=[];butterflyBrood=[];ladybugs=[];
      for(const p of plants){p.aphids=null;p.attractUntil=0;p.ladyT=0;}
    }
    // criaturas
    for (const w of worms) updateWorm(w, dt);
    worms = worms.filter(w => !(w.state === 'gone' && w.alpha <= 0));
    for (const h of hoppers) updateHopper(h, dt);
    hoppers = hoppers.filter(h => !h.gone);
    for (const s of spiders) { updateSpider(s, dt); if (s.marked > 0) s.marked -= dt; }
    spiders = spiders.filter(s => !s.gone);
    for (const b of branches) updateBranch(b, dt);
    branches = branches.filter(b => !b.gone);
    for (const p of pits) updatePit(p, dt);
    pits = pits.filter(p => !p.gone);
    for (const s of swarms) updateSwarm(s, dt);
    updatePhoridRisks();
    swarms = swarms.filter(s => !s.gone);
    for(const e of butterflyBrood)updateButterflyBrood(e,dt);
    butterflyBrood=butterflyBrood.filter(e=>!e.gone);
    for(const b of butterflies)updateButterfly(b,dt);
    butterflies=butterflies.filter(b=>!b.gone);
    if(C.winter<.6)updateAphids(dt);
    for(const l of ladybugs)updateLadybug(l,dt);
    ladybugs=ladybugs.filter(l=>!l.gone);
    if(ladybugs.filter(l=>l.state!=='leave').length>=3)colony.stats.ladyPeak=Math.max(3,colony.stats.ladyPeak||0);
    for (const w of worms) if (w.marked > 0) w.marked -= dt;
    // tarefas e verificações periódicas
    choreT -= dt; if (choreT <= 0) { choreT = 1; assignChores(); }
    rainTips(); winterCold(dt); hailStep(dt);
    // a cicatriz do granizo no topo do monte some aos poucos: as operárias reconstroem
    if (colony.moundScar > 0) colony.moundScar = Math.max(0, colony.moundScar - dt / (DAY * 0.35));
    slowT -= dt;
    if (slowT <= 0) { slowT = 2; winterShed(); infectionStep(2); checkIsolated(); }
    // diretor de eventos
    if(colony.time>=colony.ecoNext){const happened=director();colony.ecoNext=colony.time+(happened?rr(40,72):rr(22,42));}
  }

  // ---------- multiplicadores usados pela simulação ----------
  const webSlow=a=>{if(!onSurface(a))return 1;for(const s of spiders){if(s.state==='leave'||s.web<.35)continue;const g=webGeometry(s),x=g.x,gy=g.gy,r=g.rx*s.web;if(Math.abs(a.x-x)<r&&Math.abs(a.y-gy)<12)return s.large?.46:.70;}return 1;};
  const growthMult = p => {
    const c = C || climate();
    let m = c.growth;
    if (droughtActive()) m *= 0.55;
    if ((colony.growBoostUntil || 0) > colony.time) m *= 1.6;
    if(p){m*=1-Math.min(.38,aphidCount(p)*.022);if(p.ladyT>0)m*=1.15;}
    if (c.info.season.id === 'verao' && colony.moist < 35) m *= 0.75;
    return m;
  };
  const dryMult = () => (C || climate()).dry * (droughtActive() ? 1.6 : 1) * (1 - Math.min(0.15, (colony.soil || 0) * 0.3));
  const rainInterval = () => { const c = C || climate(); return 1 / Math.max(0.25, c.rain); };
  const rainPower = () => { const c = C || climate(); return Math.random() < c.storm ? 1 : rr(0.55, 0.85); };
  // Modelo lúdico, não medição física: a amplitude do clima cai com a profundidade.
  function soilTemperature(surface,depth){return 24+(surface-24)*Math.exp(-Math.max(0,depth)/12);}
  let thermalOwner=null,thermalAt=-Infinity,thermalSurface=24;
  const thermalDepth=new Float32Array(GH+SURF);
  function temperatureAt(i){
    if(thermalOwner!==colony||colony.time>=thermalAt||colony.time<thermalAt-2){
      thermalOwner=colony;thermalAt=colony.time+1;thermalSurface=climate().temp;
      for(let y=0;y<thermalDepth.length;y++)thermalDepth[y]=soilTemperature(thermalSurface,y);
    }
    if(!Number.isInteger(i)||i<0||i>=NCELL||world.cell[i]===AIR)return thermalSurface;
    return thermalDepth[clamp(cy(i)-(world.naturalTop[cx(i)]||SURF),0,thermalDepth.length-1)];
  }
  function thermalComfort(i){return clamp(1-Math.max(0,Math.abs(temperatureAt(i)-24)-2)*.035,.72,1);}
  const fungusTemp=i=>thermalComfort(i);
  function nestTemperature(){
    const cells=world.stats.gardenCells.length?world.stats.gardenCells:world.stats.royalCells;
    if(!cells.length)return temperatureAt(-1);
    const step=Math.max(1,Math.ceil(cells.length/48));let n=0,t=0;
    for(let k=0;k<cells.length;k+=step){t+=temperatureAt(cells[k]);n++;}
    return t/n;
  }
  const fireflyBoost = () => { const c = C || climate(); return clamp((1 - c.winter) * (colony.moist > 50 ? 1.5 : 1) * (colony.rain > 0.2 ? 0.3 : 1), 0.2, 1.6); };
  const trailPenalty = (x0, x1) => { for (const p of pits) if (p.known && p.col > Math.min(x0, x1) && p.col < Math.max(x0, x1)) return 0.35; return 1; };
  const foes = () => {
    const out = [];
    for (const w of worms) if (w.inGallery && w.state === 'roam' && w.alpha > 0.3) out.push(w);
    for (const s of spiders) if (s.state !== 'leave') { const [x, y] = spiderPos(s); s.x = x; s.y = y; out.push(s); }
    for(const h of hoppers)if(!h.leaving&&h.marked>0){h.ci=surfCell(colOf(h.perch?.baseX??h.x));out.push(h);}
    for(const s of swarms)if(!s.leaving&&s.called>0){s.marked=s.called;s.ci=surfCell(s.col);s.y=swarmY(s);out.push(s);}
    return out;
  };

  // Modo lupa: consulta pura; não chama hit(), não altera marcação ou comportamento.
  function observeAt(w,tol,includePlants=true){
    let best=null,bd=Infinity;
    const offer=(obj,x,y,rx,ry=rx)=>{if(!obj||obj.gone)return;const d=Math.hypot((w.x-x)/(rx+tol),(w.y-y)/(ry+tol));if(d<=1&&d<bd){best=obj;bd=d;}};
    for(const b of butterflies)offer(b,b.x+(b.state==='rest'&&b.target?.p?plantSwayDX(b.target.p,b.y):0),b.y,10*FAUNA_VISUAL.borboleta,9*FAUNA_VISUAL.borboleta);
    for(const e of butterflyBrood)if(!e.gone&&plants.includes(e.p))offer(e,e.x+plantSwayDX(e.p,e.y),e.y,4);
    for(const l of ladybugs)offer(l,l.x+(l.state!=='fly'&&l.state!=='leave'&&l.p?plantSwayDX(l.p,l.y):0),l.y,5*FAUNA_VISUAL.ladybug);
    for(const s of spiders){const [x,y]=spiderPos(s);offer(s,x,y,7*FAUNA_VISUAL.spider*(s.large?3.35:1.6));}
    for(const h of hoppers)offer(h,h.x,h.y-2.5*hopperDrawScale(h.kind),11*hopperDrawScale(h.kind),5*hopperDrawScale(h.kind));
    for(const s of swarms)offer(s,s.x,swarmY(s),28,13);
    for(const p of pits)offer(p,p.col*CS+4,groundAt(p.col)-4,10,6);
    for(const w0 of worms){if(w0.state==='gone'||w0.alpha<.3)continue;offer(w0,w0.x,w0.y,4);for(const p of w0.pts||[])offer(w0,p[0],p[1],3);}
    if(best)return best;
    for(const b of branches)if(branchHit(b,w.x,w.y,Math.min(tol,5)))return b;
    return includePlants?plantAt(w,tol):null;
  }
  // ---------- dicas com atalho para a divisão de tarefas ----------
  const forageHint = (target, text, icon) => ({ job: 'forage', target, text, icon });
  // Com estoque bom, o melhor é recolher todas; com pouco, coletar só um pouco, de dia.
  const stocked = () => (colony.leaves || 0) + fungusTotal() > ants.length * 0.6;
  const winterAdvice = () => stocked() ? [0, 'Recolha as cortadeiras: coleta em 0.', 'Há alimento para o inverno. Você pode deixar a coleta em 0.'] : [1, 'Estoque baixo: coleta em 1, só de dia.', 'Há pouco alimento. Deixe a coleta em 1 e aumente a jardinagem.'];
  function seasonTip(id) {
    const w = colony.weights || {};
    if (id === 'outono') toast('<b>O inverno está chegando</b>Encha o estoque e plante mudas.', '', 9, null, 'tasks', null, { job: 'forage', icon: 'season' });
    else if (id === 'inverno') { colony.winterForageWas = w.forage || colony.winterForageWas || 2; const [v, msg, text] = winterAdvice(); if ((w.forage || 0) > v) toast('<b>Inverno</b>' + msg, 'alert', 9, null, 'tasks', null, forageHint(v, text, 'cold')); }
    else if (id === 'primavera' && (w.forage || 0) === 0) toast('<b>Primavera</b>As plantas rebrotam: volte a coleta.', 'good', 8, null, 'tasks', null, forageHint(Math.max(1, colony.winterForageWas || 2), 'Chegou a primavera. Retome a coleta de folhas para o jardim.', 'season'));
  }
  function rainTips() {
    const raining = colony.rainLeft > 0, w = colony.weights || {};
    if (raining && !colony.rainTipOn) {
      colony.rainTipOn = 1;
      if ((w.forage || 0) > 0 && (C.winter || 0) < 0.6) { colony.rainForageWas = w.forage; toast('<b>Chuva</b>Recolha as cortadeiras: coleta em 0.', 'alert', 8, null, 'tasks', null, forageHint(0, 'Para manter as cortadeiras no ninho durante a chuva, deixe a coleta em 0.', 'rain')); }
    } else if (!raining && colony.rainTipOn) {
      colony.rainTipOn = 0;
      if (colony.rainForageWas && (w.forage || 0) === 0 && (C.winter || 0) < 0.6) toast('<b>A chuva passou</b>Volte a coleta de folhas.', 'good', 7, null, 'tasks', null, forageHint(colony.rainForageWas, 'A chuva passou: volte a coleta de folhas.', 'rain'));
      colony.rainForageWas = 0;
    }
  }
  // ---------- frio do inverno: quem fica do lado de fora perde força ----------
  const HP_BASE = { min: 2, med: 2.5, sol: 7 };
  // ---------- granizo: pedras de gelo derrubam folhas e plantas e lascam o topo do monte ----------
  let hail = [];
  function hailStorm() {
    if (colony.rainLeft > 0 || (C && C.winter > 0.5)) return false;
    colony.rainLeft = rr(40, 60); colony.stormPow = 1; colony.hailT = rr(18, 28); colony.hailHits = 0;
    toast('<b>Granizo</b>As cortadeiras buscam abrigo.', 'alert', 7);
    log('uma chuva de granizo atingiu o terreno'); unlockFact('chuva');
    return true;
  }
  function erodeMoundTop() {
    // a coluna mais alta do monte perde o topo; a terra escorre pela encosta
    let best = -1, bt = GH;
    for (const e of world.entrances) for (let x = e - 12; x <= e + 12; x++) { if (x < 2 || x > GW - 3) continue; const t = world.top[x]; if (world.cell[idx(x, t)] === MOUND && t < bt) { bt = t; best = x; } }
    if (best < 0) return false;
    // lasca o pico e a coluna vizinha; a terra rola para o pé da encosta
    for (const c of [best, best + (Math.random() < 0.5 ? -1 : 1)]) {
      const t = world.top[c], i = idx(c, t); if (world.cell[i] !== MOUND) continue;
      world.cell[i] = AIR; recalcTop(c); refreshWalkAround(i); world.fieldsDirty = true;
      if (typeof moundErodeVisual === 'function') moundErodeVisual(i);
      addFx('dust', c * CS + 4, t * CS);
      const e = world.entrances.reduce((p, q) => Math.abs(q - c) < Math.abs(p - c) ? q : p, world.entrances[0] ?? c);
      depositSoil(c + (c >= e ? 1 : -1) * Math.round(rr(9, 16)));
    }
    return true;
  }
  function hailStep(dt) {
    if (!(colony.hailT > 0)) { if (hail.length) hail = hail.filter(h => (h.life -= dt) > 0); return; }
    colony.hailT -= dt;
    const V = typeof visibleRect === 'function' ? visibleRect() : null;
    if (V && !S.lowFx) for (let k = 0; k < (dt * 70 | 0) + (Math.random() < (dt * 70) % 1 ? 1 : 0) && hail.length < 90; k++)
      hail.push({ x: rr(V.x0, V.x1), y: V.y0 - 10, vx: rr(-12, 12), vy: rr(160, 230), r: rr(0.9, 2), life: 2.4, b: 0 });
    for (const h of hail) {
      h.life -= dt; h.vy += 400 * dt; h.x += h.vx * dt; h.y += h.vy * dt;
      const gy = groundAt(colOf(h.x)) - 1;
      if (h.y >= gy && h.vy > 0) { h.y = gy; if (h.b < 2) { h.vy *= -0.32; h.vx *= 0.5; h.b++; } else { h.vy = 0; h.vx = 0; } }
    }
    hail = hail.filter(h => h.life > 0);
    // danos a cada meio segundo, contidos
    colony.hailTick = (colony.hailTick || 0) - dt;
    if (colony.hailTick > 0) return;
    colony.hailTick = 0.5;
    const grown = plants.filter(p => p.grow > 0.4 && p.kind !== 'capim');
    if (grown.length) { const p = pick(grown); let n = 0; for (const L of p.leaves) if (L.hp > 0.3 && !leafOccupancy(p,L) && Math.random() < 0.35 && n < 3) { L.hp = 0; L.regrow = rr(DAY * 0.3, DAY * 0.6); n++; } if (n) { const gx = p.x * CS + 4, gy = groundAt(p.x); for (let k = 0; k < n; k++) { const f = addFx('leaffall', gx + rr(-10, 10), gy - rr(25, 60)); f.gy = gy - 2; f.col = pick(LEAF_COLS); } } }
    // no máximo uma planta derrubada por granizo; mudas jovens quebram mais fácil
    if (!colony.hailToppled && plants.length > 4 && Math.random() < 0.06) {
      const cand = plants.filter(p => p.kind !== 'capim').sort((a, b) => a.grow - b.grow);
      const p = cand[Math.random() < 0.6 ? 0 : (Math.random() * cand.length) | 0];
      if (p) { colony.hailToppled = 1; plants.splice(plants.indexOf(p), 1); const gx = p.x * CS + 4, gy = groundAt(p.x); addFx('poof', gx, gy - 2); piles.push({ x: clamp(p.x, 3, GW - 4), n: Math.min(8, 2 + (p.leaves.filter(L => L.hp > 0.2).length >> 1)) }); toast('O granizo derrubou uma planta. Quando passar, use Plantar.', 'alert', 6); log('o granizo derrubou uma planta'); }
    }
    if (Math.random() < 0.6 && (colony.hailHits || 0) < 12 && erodeMoundTop()) { colony.hailHits = (colony.hailHits || 0) + 1; colony.moundScar = Math.min(4, (colony.moundScar || 0) + 0.4); }
    for (const a of ants) if (!a.dead && a.caste !== 'queen' && !a.reserveHidden && onSurface(a) && Math.random() < 0.15) { a.hp -= 0.22 * (a.caste === 'sol' ? 0.5 : 1); a.lastAttackCause = 'granizo'; }
    if (colony.hailT <= 0) { colony.hailToppled = 0; if (colony.hailHits) { log('o granizo lascou o topo do formigueiro'); toast('O granizo lascou o topo do formigueiro; a terra escorreu pelas encostas.', '', 6); } }
  }
  function drawHail(g, V) {
    for (const h of hail) {
      if (h.x < V.x0 || h.x > V.x1 || h.y < V.y0 - 20 || h.y > V.y1) continue;
      g.globalAlpha = Math.min(1, h.life * 1.5);
      g.fillStyle = 'rgba(120,140,160,.35)'; ellipse(g, h.x + 0.4, h.y + 0.5, h.r, h.r * 0.9); g.fill();
      g.fillStyle = '#eef6fb'; ellipse(g, h.x, h.y, h.r, h.r * 0.9); g.fill();
      g.fillStyle = 'rgba(255,255,255,.9)'; ellipse(g, h.x - h.r * 0.3, h.y - h.r * 0.3, h.r * 0.35, h.r * 0.3); g.fill();
    }
    g.globalAlpha = 1;
  }
  function winterCold(dt) {
    const cold = clamp((22 - C.temp) / 7, 0, 1) * clamp((C.winter - 0.75) / 0.2, 0, 1);
    colony.coldOut = cold;
    // dentro do ninho, aquecidas, as feridas e o frio se recuperam devagar
    for (const a of ants) if (!a.dead && a.caste !== 'queen' && !onSurface(a)) { const max = HP_BASE[a.caste]; if (max && a.hp < max) a.hp = Math.min(max, a.hp + dt * 0.012); }
    if (cold < 0.05) return;
    let hurt = 0;
    for (const a of ants) {
      if (a.dead || a.caste === 'queen' || a.reserveHidden || !onSurface(a)) continue;
      a.hp -= dt * 0.026 * cold * (a.caste === 'sol' ? 0.6 : 1); a.lastAttackCause = 'frio'; a.coldAt = colony.time; hurt++;
    }
    if (hurt && colony.time > (colony.coldTipAt || 0)) {
      colony.coldTipAt = colony.time + DAY * 0.5;
      const [v, , text] = winterAdvice();
      toast('<b>Frio intenso</b>' + hurt + (hurt === 1 ? ' formiga lá fora perdendo força.' : ' formigas lá fora perdendo força.'), 'alert', 8, null, 'tasks', null, forageHint(v, text, 'cold'));
      unlockFact('estacoes');
    }
  }
  // plantas perdem as folhas aos poucos no inverno; as que caem viram montinhos coletáveis
  function winterShed(){
    if(C.winter<.6)return;
    for(const p of plants){
      for(const L of p.leaves){
        if(L.hp<=0)continue;L.hp=0;L.regrow=Math.max(L.regrow||0,rr(DAY*.08,DAY*.35));
      }
    }
  }
  function observeInfo(a){
    if(!a||a.gone)return null;
    const metric=(n,v,c='energy')=>[n,v,c],hp=()=>metric('Saúde',a.hp/Math.max(1,a.max)*100,'hygiene');
    const d=(title,icon,role,action,desc,detail,metrics=[],extra={})=>({title,icon,role,action,desc,detail,metrics,art:'eco',subject:a,...extra});
    if(butterflies.includes(a))return d('Borboleta','borboleta','Polinizadora · adulta',a.activity||(a.state==='emerge'?'Expandindo as asas':a.state==='rest'?'Descansando':'Voando'),'Visita flores, alimenta-se de néctar e pode depositar ovos nas folhas.','Vida restante estimada: '+Math.max(0,(a.life/DAY)).toFixed(1).replace('.',',')+' dias de jogo',[]);
    if(butterflyBrood.includes(a))return d(({egg:'Ovo de borboleta',larva:'Lagarta',pupa:'Crisálida'})[a.stage],'borboleta','Ciclo da borboleta',a.stage==='egg'?'Incubação':a.stage==='larva'?'Alimentando-se da folha':'Metamorfose','Cada fase depende de uma planta viva que ofereça abrigo e alimento.',Math.ceil(Math.max(0,a.left))+' s de jogo para a próxima fase',[]);
    if(ladybugs.includes(a))return d('Joaninha','ladybug','Predadora de pulgões',a.state==='fly'?'Voando':a.state==='leave'?'Indo embora':a.eating?'Comendo pulgões':'Explorando folhas','Ajuda a controlar pulgões nas plantas.','Vida restante: '+Math.ceil(Math.max(0,a.life))+' s de jogo',[]);
    if(spiders.includes(a))return d(a.large?'Aranha-de-teia-dourada':'Aranha','spider','Predadora',a.state==='leave'?'Recuando':a.state==='build'?'Construindo teia':a.strike?'Atacando':a.traps?.length?'Capturando presas':'À espera de presas','A teia pode prender formigas e exigir resgate.','Capturas: '+a.captures+' · Presas na teia: '+(a.traps?.length||0),[hp(),metric('Teia construída',a.web*100,'nutrition')]);
    if(hoppers.includes(a))return d(a.kind==='grilo'?'Grilo':'Gafanhoto',a.kind,'Herbívoro',a.leaving?'Fugindo':a.engaged?'Sob ataque':a.feeding?'Comendo folhas':a.air?'Saltando':a.perch?'Sobre a vegetação':'Explorando','Alimenta-se de plantas e tenta fugir das defensoras.','Refeições: '+(a.meals||0),[hp()]);
    if(worms.includes(a))return d('Minhoca','worm','Organismo do solo',a.state==='leave'?'Afastando-se':a.inGallery?'Atravessando galeria':'Escavando','Abre caminhos no solo e pode deslocar terra para dentro de túneis.','Células abertas: '+(a.dug||0)+' · Obstruções: '+(a.blocked||0),[hp()]);
    if(swarms.includes(a))return d('Moscas parasitoides','fly','Visitantes da trilha',a.leaving?'Dispersando':a.called>0?'Evitando defensoras':'Procurando cortadeiras','Voam sobre as trilhas e podem atacar cortadeiras isoladas.','Ataques: '+(a.attacks||0),[metric('Dispersão',(a.pressure||0)/8*100,'energy')]);
    if(pits.includes(a))return d('Formiga-leão','pit','Predadora subterrânea',a.fill>=1?'Armadilha aterrada':'Aguardando presas','Constrói um funil de areia onde pequenos insetos podem cair.','Capturas: '+a.captures,[metric('Aterramento',a.fill*100,'nutrition')]);
    if(branches.includes(a))return d('Galho caído','branch','Obstáculo natural',ants.some(w=>w.chore?.target===a)?'Operárias removendo':!ritmoFora(a)?'Esperando o tempo melhorar':a.blocks?'Bloqueando passagem':'Na fila para remover','Pode obstruir saídas e requer trabalho das operárias.','Estrutura orgânica',[metric('Restante',a.hp/a.max*100,'energy')]);
    if(plants.includes(a)){const info=attractionInfo(a),leaves=a.leaves.filter(l=>!l.petal&&l.hp>.15).length,flowers=a.leaves.filter(l=>l.petal&&l.hp>.15).length;return d(({arbusto:'Arbusto',muda:'Muda',flor:'Planta florida',arvore:'Árvore',capim:'Capim'})[a.kind]||'Planta','leaf','Vegetação',info.count?'Com pulgões':a.grow<.95?'Crescendo':flowers?'Em floração':'Saudável','Fornece material vegetal e abrigo para visitantes.','Folhas: '+leaves+' · Flores: '+flowers+' · Pulgões: '+info.count,[metric('Saúde',info.health,'hygiene'),metric('Crescimento',a.grow*100,'nutrition')],info.count?{plant:a}:{});}
    return null;
  }
  function observePortrait(g,a,t){
    // Retratos são desenhados com os vetores do próprio jogo; nenhuma imagem externa.
    g.save();g.beginPath();g.arc(80,80,76,0,TAU);g.clip();
    if(butterflies.includes(a)){g.translate(80,80);g.scale(5,5);drawButterflyBody(g,a.palette,.86,t,true);}
    else if(butterflyBrood.includes(a)){g.translate(80,72);g.scale(a.stage==='larva'?7:12,a.stage==='larva'?7:12);drawButterflyBrood(g,{...a,x:0,y:0,p:null});}
    else if(ladybugs.includes(a)){g.translate(80,80);g.scale(7/FAUNA_VISUAL.ladybug,7/FAUNA_VISUAL.ladybug);drawLadybug(g,{...a,x:0,y:0,state:'walk',dir:1,p:null},t);}
    else if(hoppers.includes(a)){const k=5.8/hopperDrawScale(a.kind);g.translate(80,87);g.scale(k,k);drawHopper(g,{...a,x:0,y:0,dir:1,air:false,perch:null,exitFade:0,jumpT:1,live:false,deadPose:false,feeding:false},t);}
    else if(spiders.includes(a)){const k=7/(FAUNA_VISUAL.spider*(a.large?3.35:1.6));g.translate(80,72);g.scale(k,k);drawSpider(g,{...a,state:'leave',x:0,y:0,web:0,traps:[],strike:null,exitT:0,dir:1},t);}
    else if(plants.includes(a)){const p=plantBase(a);g.translate(80,126);g.scale(2.0,2.0);g.translate(-p.x,-p.y);drawPlant(g,a,t,0);}
    else if(worms.includes(a)){g.translate(80,68);g.scale(2.7,2.7);drawWorm(g,{...a,state:'walk',x:19,y:0,alpha:1,inGallery:true,pts:Array.from({length:32},(_,i)=>[19-i*1.3,Math.sin(i*.22)*3]),bodyWidth:1.3});}
    else if(swarms.includes(a)){g.translate(80,84);g.scale(20,20);drawPhoridFly(g,.5+.45*Math.sin(t*30),t,.5,.4);}
    else if(pits.includes(a)){g.translate(80,78);drawAntlionArt(g,t);}
    else {g.translate(80,82);drawTwigArt(g);}
    g.restore();
  }

  // ---------- desenho ----------
  function drawUnder(g, V, t) {
    // contaminação do jardim: pontinhos cinza-esverdeados sobre o fungo
    const gc = world.stats.gardenCells;
    if (colony.infectionOn) for (const i of gc) {
      const v = world.infect[i]; if (v < 20) continue;
      const x = cx(i) * CS + CS / 2, y = cy(i) * CS + CS / 2; if (x < V.x0 || x > V.x1 || y < V.y0 || y > V.y1) continue;
      g.fillStyle = `rgba(110,125,85,${0.25 + 0.5 * v / 255})`;
      for (let k = 0; k < 4; k++) { ellipse(g, x + (hash1(i * 7 + k) - 0.5) * 8, y - 2 + (hash1(i * 3 + k) - 0.5) * 6, 1.2, 1); g.fill(); }
    }
    for (const w of worms) if (w.x > V.x0 - 112 && w.x < V.x1 + 112 && w.y > V.y0 - 112 && w.y < V.y1 + 112) drawFocusedObject(g,w,layer=>drawWorm(layer,w));
  }
  function drawSurface(g, V, t) {
    drawHail(g, V);
    for(const d of flyingDebris){if(d.x<V.x0-100||d.x>V.x1+100||d.y<V.y0-120||d.y>V.y1+120)continue;
      g.save();g.globalAlpha*=clamp(d.life/1.5,0,1);g.translate(d.x,d.y);g.rotate(d.a);
      if(d.plant){const b=plantBase(d.plant);g.translate(-b.x,-b.y);drawPlant(g,d.plant,t,0);}
      else{g.fillStyle=d.col;leafShape(g,d.len,d.w*.5,0);g.fill();}g.restore();
    }
    for (const p of pits) if (p.col * CS > V.x0 - 30 && p.col * CS < V.x1 + 30) drawFocusedObject(g,p,layer=>drawPit(layer,p, t));
    for(const b of branches){const p=b.pose||branchPose(b),y=p.y+(b.fy||0);if(p.x+p.L+12<V.x0||p.x-p.L-12>V.x1||y+p.L+14<V.y0||y-p.L-14>V.y1)continue;drawFocusedObject(g,b,layer=>drawBranch(layer,b,t));}
    for (const s of spiders) drawFocusedObject(g,s,layer=>drawSpider(layer,s, t));
    for (const h of hoppers) if (h.x > V.x0 - 15*hopperDrawScale(h.kind) && h.x < V.x1 + 15*hopperDrawScale(h.kind)) {h.live=true;drawFocusedObject(g,h,layer=>drawHopper(layer,h, t));}
    for(const p of plants)if(p.aphids&&p.x*CS>V.x0-100&&p.x*CS<V.x1+100)drawAphids(g,p,t);
    for(const l of ladybugs)if(l.x>V.x0-20&&l.x<V.x1+20&&l.y>V.y0-20&&l.y<V.y1+20)drawFocusedObject(g,l,layer=>drawLadybug(layer,l,t));
    for(const e of butterflyBrood)if(e.x>V.x0-15&&e.x<V.x1+15&&e.y>V.y0-15&&e.y<V.y1+15)drawButterflyBrood(g,e);
    for(const b of butterflies)if(b.x>V.x0-25&&b.x<V.x1+25&&b.y>V.y0-25&&b.y<V.y1+25)drawButterfly(g,b,t);
    for (const s of swarms) drawFocusedObject(g,s,layer=>drawSwarm(layer,s, t));
  }
  function drawSky(g, groundS, day) {
    if (colony.rainbowT <= 0 || day < 0.45) return;
    const a = Math.min(1, colony.rainbowT / 6, (60 - colony.rainbowT) / 6) * 0.32;
    const cxr = SW * 0.62, cyr = groundS + 40, R = Math.min(SW, 900) * 0.55;
    const cols = ['#d86b5a', '#e3a352', '#e8d27a', '#8dbb7a', '#7aa6c9', '#8b7fc0'];
    g.save(); g.globalAlpha = a; g.lineWidth = 7;
    cols.forEach((c, k) => { g.strokeStyle = c; g.beginPath(); g.arc(cxr, cyr, R - k * 7, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); });
    g.restore();
  }

  // ---------- salvar / carregar ----------
  function serialize() {
    return {
      v: 1,
      worms: worms.filter(w => w.state !== 'gone').map(w => [Math.round(w.x), Math.round(w.y), +w.h.toFixed(2), w.hp, w.state, Math.round(w.life),w.dug||0,w.blocked||0]),
      hoppers: hoppers.filter(h=>!h.gone).map(h => [h.kind, Math.round(h.x), Math.round(h.life),h.hp??h.max??5.5,h.meals||0,h.leaving?1:0]),
      spiders: spiders.filter(s => s.state !== 'leave').map(s => [s.col, s.plantX, +s.hp.toFixed(1), +s.web.toFixed(2), s.captures, Math.round(s.life),s.large?1:0,Math.round(s.roamX??s.x)]),
      spiderTraps:spiders.filter(s=>s.state!=='leave').flatMap(s=>(s.traps||[]).filter(r=>r.ant&&!r.ant.dead).map(r=>[s.col,r.ant.name,Math.max(0,r.left),Math.max(0,r.rescue)])),
      branches: branches.filter(b => !b.gone).map(b => [b.x0, b.len, b.hp, b.max, b.cells, b.blocks ? 1 : 0, b.auto ? 1 : 0, b.called ? 1 : 0, Math.round(b.life), b.n0 || b.cells.length]),
      pits: pits.map(p => [p.col, p.known ? 1 : 0, +p.fill.toFixed(2), p.captures, Math.round(p.life), p.called ? 1 : 0]),
      swarms: swarms.map(s=>[Math.round(s.x),Math.round(s.life),s.pressure||0,s.called||0,s.attacks||0,s.leaving?1:0,s.lift||0,s.dir||1]),
      plantEcology:plants.filter(p=>p.aphids||p.attractCooldown||p.aphidSafeUntil||p.ladyT).map(p=>[p.x,p.aphids||[],p.aphidBirth||0,p.aphidEaten||0,p.attractUntil||0,p.attractCooldown||0,p.attractCheck||0,p.aphidSafeUntil||0,p.ladyT||0]),
      butterflies:butterflies.filter(b=>!b.gone).map(b=>[b.x,b.y,b.life,b.palette,b.scale,b.phase,b.layAt||0,b.pollinateAt||0]),
      butterflyBrood:butterflyBrood.filter(e=>!e.gone).map(e=>[e.p.x,e.i,e.stage,e.left,e.palette,e.phase,e.age]),
      ladybugs:ladybugs.filter(l=>l.state!=='leave'&&plants.includes(l.p)).map(l=>[l.p.x,l.li,Math.max(0,Math.round(l.life))]),
    };
  }
  function reset() {
    flyingDebris.length=0;puddles.length=0;worms = []; hoppers = []; spiders = []; branches = []; pits = []; swarms = []; ladybugs = []; butterflies = []; butterflyBrood = [];
    C = null; checkT = 0; choreT = 0; slowT = 0;
  }
  // d pode faltar (saves antigos); off/mapI convertem coordenadas de mundos menores
  function load(d, off = 0, mapI = i => i) {
    reset();
    if (!d) return;
    try {
      worms = (d.worms || []).map(([x, y, h, hp, state, life,dug=0,blocked=0]) => ({ kind: 'worm', x: x + off * CS, y, h, spd: rr(5.5, 8), pts: [], life, hp: Math.max(1,hp), max: 14, state, tgt: null, paintD: 0, alpha: 1, marked: 0, ci: cellAt(x + off * CS, y), dmg: 0, seen: true,dug:clamp(Number(dug)||0,0,30),blocked:clamp(Number(blocked)||0,0,3) }));
      hoppers = (d.hoppers || []).map(([kind, x, life,hp,meals,leaving]) => ({ kind, x: x + off * CS, y: groundAt(colOf(x+off*CS))-1, vx: 0, vy: 0, air: false, dir: x+off*CS<WW/2?-1:1, jumpT: rr(1, 4), life, t: 0, chirpT: rr(2, 6), leaving: !!leaving, foodT:rr(2,5),meals:clamp(Number(meals)||0,0,3),hp:clamp(Number(hp)||(kind==='gafanhoto'?7:5.5),.1,kind==='gafanhoto'?7:5.5),max:kind==='gafanhoto'?7:5.5,marked:0,dmg:0 }));
      spiders = (d.spiders || []).map(([col, plantX, hp, web, captures, life,large=0,x]) => ({ kind: 'spider', col: col + off, plantX: plantX + off, x: Number.isFinite(x)?x+off*CS:(col+off)*CS+4, y: 0, hp:Math.max(.1,Math.min(large?36:9,hp)), max: large?36:9, large:!!large,state: web >= 1 ? 'lurk' : 'build', web, captures, life, t: 0, marked: 0, dir: 1, ci: 0, dmg: large?1.5:0.5 }));
      for(const s of spiders)s.savedTraps=(Array.isArray(d.spiderTraps)?d.spiderTraps:[]).filter(r=>Array.isArray(r)&&r[0]+off===s.col&&typeof r[1]==='string'&&Number.isFinite(r[2])&&Number.isFinite(r[3])).slice(0,s.large?2:1).map(r=>r.slice(1));
      branches = (d.branches || []).map(([x0, len, hp, max, cells, blocks, auto, called, life, n0]) => {
        const b = { kind: 'branch', x0: x0 + off, len, hp, max, state: 'rest', fy: 0, ang: 0, cells: cells.map(mapI), blocks: !!blocks, field: null, fv: -1, auto: !!auto, called: !!called, t: 20, seed: Math.random() * 10, life, n0: n0 || cells.length };
        b.pose=null;b.terrainKey=null;
        for(const i of b.cells)if(i>=0&&i<NCELL)world.block[i]=1;
        return b;
      });
      pits = (d.pits || []).map(([col, known, fill, captures, life, called]) => ({ kind: 'pit', col: col + off, known: !!known, fill, captures, life, t: 0, called: !!called, field: null, fv: -1 }));
      swarms = (d.swarms || []).map(([x,life,pressure=0,called=0,attacks=0,leaving=0,lift=0,dir=1])=>({kind:'swarm',x:x+off*CS,col:0,t:1,life,n:7,pressure:clamp(pressure,0,10),called:clamp(called,0,30),attacks:clamp(attacks,0,2),leaving:!!leaving,lift:clamp(lift,0,100),dir:dir<0?-1:1}));
      for (const s of swarms) s.col = clamp(Math.round(s.x / CS), 1, GW - 2);
    } catch (e) { reset(); }
  }

  function loadPlantEcology(d,off=0){
    for(const row of (Array.isArray(d?.butterflies)?d.butterflies:[]).slice(0,4)){
      if(!Array.isArray(row)||(row.length!==6&&row.length!==8)||!row.every(Number.isFinite))continue;
      const [x,y,life,palette,scale,phase,layAt=0,pollinateAt=0]=row;if(life<=0)continue;
      const b={kind:'borboleta',x:clamp(x+off*CS,CS*2,WW-CS*2),y,life:Math.min(life,DAY*8),layAt,pollinateAt,palette:clamp(Math.floor(palette),0,BUTTERFLY_COLORS.length-1),scale:clamp(scale,.88,1.12),phase,t:0,vx:0,vy:0,state:'fly',dir:1};
      b.y=clamp(b.y,groundAt(colOf(b.x))-180,groundAt(colOf(b.x))-2);butterflyDestination(b);butterflies.push(b);
    }
    for(const row of (Array.isArray(d?.butterflyBrood)?d.butterflyBrood:[]).slice(0,6)){
      if(!Array.isArray(row))continue;const [x,i,stage,left,palette,phase,age]=row;
      if(![x,i,left,palette,phase,age].every(Number.isFinite)||!['egg','larva','pupa'].includes(stage))continue;
      const p=plants.find(p=>p.x===x+off);if(!p?.leaves[i])continue;const q=leafWorld(p,p.leaves[i]);
      butterflyBrood.push({kind:'borboleta',p,i,stage,left:clamp(left,0,DAY*5),palette:clamp(Math.floor(palette),0,BUTTERFLY_COLORS.length-1),phase,age:Math.max(0,age),x:q.x,y:q.y});
    }
    for(const row of (Array.isArray(d?.plantEcology)?d.plantEcology:[]).slice(0,40)){
      if(!Array.isArray(row)||!Array.isArray(row[1]))continue;const [x,counts,birth,eaten,until,cd,check,safe,lady]=row,p=plants.find(p=>p.x===x+off);if(!p)continue;
      let remaining=18;p.aphids=p.leaves.map((L,i)=>{const n=Math.min(remaining,5,Math.max(0,Math.floor(Number(counts[i])||0)));remaining-=n;return n;});
      p.aphidBirth=clamp(Number(birth)||15,0,30);p.aphidEaten=clamp(Number(eaten)||0,0,1000);p.attractUntil=Number(until)||0;p.attractCooldown=Number(cd)||0;p.attractCheck=Number(check)||0;p.aphidSafeUntil=Number(safe)||0;p.ladyT=clamp(Number(lady)||0,0,DAY);
    }
    for(const row of (Array.isArray(d?.ladybugs)?d.ladybugs:[]).slice(0,3)){
      if(!Array.isArray(row))continue;const [x,li,life]=row,p=plants.find(p=>p.x===x+off),q=ladyPoint(p,li);if(!q||!Number.isFinite(life)||!(life>0))continue;
      ladybugs.push({kind:'ladybug',p,li,x:q.x,y:q.y,t:0,life:Math.min(DAY*2,life),biteT:1,state:'walk',dir:1});
    }
  }
  function snapshot() {
    ensureStats();
    const c = climate(), s = c.info;
    const hasWeather = colony.rainLeft > 0 ? (colony.stormPow > 0.9 ? 'Tempestade' : 'Chuva') : droughtActive() ? 'Seca' : colony.windPow > 0.6 ? 'Ventania' : dayFactor() > 0.45 ? 'Tempo firme' : 'Noite calma';
    return { season: s.season, next: s.next, daysLeft: s.daysLeft, frac: s.frac, year: s.year, temp: c.temp, weather: hasWeather, drought: droughtActive() };
  }

  return {
    seasonInfo, syncVisualSeason, climate: () => C || climate(), step, log, onDeath, ensureStats, hit, protects, surveyProtection, foes, observeAt, observeInfo, observePortrait,
    choreAI, webSlow, growthMult, dryMult, rainInterval, rainPower, fungusTemp, temperatureAt, thermalComfort, nestTemperature, fireflyBoost, trailPenalty,
    drawUnder, drawSurface, drawSky, serialize, load, loadPlantEcology, reset, snapshot, droughtActive, plantAt, leafAt, nearestCutLeaf, visibleLeaf, leafOccupancy, cuttableLeaf, attractionInfo, attractLadybugs, hopperAntAI, discardPlant,
    // Posição exata dos pequenos seres; a marca acompanha o balanço da folha.
    focusMarker:item=>{
      if(!item||item.gone||item.leaving)return null;
      if(butterflyBrood.includes(item)){
        if(!plants.includes(item.p))return null;
        return {item,x:item.x+plantSwayDX(item.p,item.y),y:item.y,icon:'borboleta',priority:1};
      }
      if(butterflies.includes(item))return {item,x:item.x+(item.state==='rest'&&item.target?.p?plantSwayDX(item.target.p,item.y):0),y:item.y,icon:'borboleta',priority:1};
      if(ladybugs.includes(item)&&item.state!=='leave')return {item,x:item.x+(item.state!=='fly'&&item.p?plantSwayDX(item.p,item.y):0),y:item.y,icon:'ladybug',priority:1};
      if(hoppers.includes(item))return {item,x:item.x,y:item.y-4*hopperDrawScale(item.kind),icon:item.kind,priority:item.feeding?3:1};
      if(spiders.includes(item)&&item.state!=='leave'){const [x,y]=spiderPos(item);return {item,x,y,icon:'spider',priority:item.large?4:3};}
      if(swarms.includes(item))return {item,x:item.x,y:swarmY(item),icon:'fly',priority:2};
      if(branches.includes(item)&&item.state==='rest'){const p=item.pose||branchPose(item);return {item,x:p.x,y:p.y,icon:'branch',priority:item.blocks?4:2};}
      if(pits.includes(item)&&item.known)return {item,x:item.col*CS+4,y:groundAt(item.col)-4,icon:'pit',priority:3};
      if(plants.includes(item)&&aphidCount(item)){const li=aphidLeaf(item),q=li>=0?leafWorld(item,item.leaves[li]):plantBase(item);return {item,x:q.x+plantSwayDX(item,q.y),y:q.y,icon:'attention',plant:true,priority:2};}
      return null;
    },
    eventMarkers:()=>{
      const marks=branches.filter(b=>!b.gone&&b.state==='rest').map(b=>{
        const p=b.pose||branchPose(b);
        return {item:b,x:p.x,y:p.y,label:'Galho',icon:'branch',priority:b.blocks?4:2};
      });
      for(const s of spiders)if(s.state!=='leave'){const [x,y]=spiderPos(s);marks.push({item:s,x,y,label:s.large?'Aranha-de-teia-dourada':'Aranha',icon:'spider',priority:s.large?4:3});}
      for(const p of pits)if(p.known&&!p.gone)marks.push({item:p,x:p.col*CS+4,y:groundAt(p.col)-4,label:'Formiga-leão',icon:'pit',priority:3});
      for(const w of worms)if(w.state!=='gone')marks.push({item:w,x:w.x,y:w.y,label:w.inGallery?'Minhoca na galeria':'Minhoca no solo',icon:'worm',priority:w.inGallery?3:2});
      for(const s of swarms)if(!s.leaving&&s.life>1.2)marks.push({item:s,x:s.x,y:swarmY(s),label:'Moscas',icon:'fly',priority:2});
      for(const h of hoppers)if(!h.gone&&!h.leaving)marks.push({item:h,x:h.x,y:h.y-4*hopperDrawScale(h.kind),label:(h.kind==='grilo'?'Grilo':'Gafanhoto')+(h.feeding?' comendo folhas':''),icon:h.kind,priority:h.feeding?3:1});
      for(const p of aphidPlants()){const li=aphidLeaf(p),q=li>=0?leafWorld(p,p.leaves[li]):plantBase(p);marks.push({item:p,x:q.x,y:q.y,label:'Infestação de pulgões',icon:'attention',priority:2,plant:true});}
      for(const l of ladybugs)if(l.state!=='leave')marks.push({item:l,x:l.x,y:l.y,label:'Joaninha',icon:'ladybug',priority:1});
      for(const e of butterflyBrood)if(!e.gone&&plants.includes(e.p))marks.push({item:e,x:e.x,y:e.y,label:({egg:'Ovo de borboleta',larva:'Lagarta',pupa:'Crisálida'})[e.stage],icon:'attention',priority:1});
      return marks;
    },
    addCarcass: (col, kind) => addCarcass(col, kind),
    // modelo do grilo (retratos e testes visuais)
    cricketModel: (g, o) => cricketModel(g, o),
    ladybugModel: (g, o) => ladybugModel(g, o),
    spiderModel: (g, o) => spiderModel(g, o),
    // usado em testes: dispara um evento específico
    // grilo/gafanhoto morto: o mesmo modelo do vivo, deitado e com as patas recolhidas
    drawHopperDead: (g, kind, seed) => { const size = hopperDrawScale(kind); g.save(); g.scale(1 / size, 1 / size); g.rotate(.30); drawHopper(g, { kind, x: 0, y: 1.2 * size, dir: 1, air: false, perch: null, jumpT: 0, t: 0, exitFade: 0, feeding: false,deadPose:true }, 0); g.restore(); },
    regrowFactor: () => { const w = (C || climate()).winter; return w > 0.6 ? 0 : 1; },
    leafToolMult: () => 1 + 1.3 * (C || climate()).winter,
    winterActive: () => (C&&C.info.idx===Math.floor(colony.time/DAY/SEASON_DAYS)%4?C.winter:seasonInfo().mix('winter')) > 0.6,
    // easter egg: tocar numa borboleta (fora da lupa) faz ela levantar voo, assustada
    startleButterfly: (w, tol) => {
      let hit = null, bd = Infinity;
      for (const b of butterflies) { if (b.gone || b.state === 'emerge') continue; const d = Math.hypot(b.x - w.x, b.y - 4 - w.y); if (d < tol + 16 && d < bd) { bd = d; hit = b; } }
      if (!hit) return false;
      const dir = w.x < hit.x ? 1 : w.x > hit.x ? -1 : (Math.random() < 0.5 ? -1 : 1);
      hit.state = 'fly'; hit.target = null; hit.land = false; hit.purpose = 'explore'; hit.laidHere = false; hit.perchAction = false;
      hit.tx = clamp(hit.x + dir * rr(110, 190), CS * 2, WW - CS * 2); hit.ty = groundAt(colOf(hit.tx)) - rr(80, 130);
      hit.tripT = 0; hit.vx = dir * 55; hit.vy = -70; hit.dir = dir; hit.activity = 'Assustada, voando para longe';
      for (let k = 0; k < 3; k++) { const f = addFx('sparkle', hit.x + rr(-6, 6), hit.y + rr(-6, 4)); if (f) f.life = 0.6; }
      return true;
    },
    emLote, dispensarVisitantes,
    collapse: cause => collapse(cause),
    force: id => { const e = EVENTS.find(x => x.id === id); if (!e) return false; C = C || climate(); ensureStats(); return e.run(); },
  };
})();

// carcaça de inseto (reaproveita o sistema de restos existente)
function addCarcass(col, kind, defeated=false) {
  col=clamp(Math.round(col),1,GW-2);
  const max = kind === 'gafanhoto' ? 8 : kind === 'grilo' ? 6 : 7;
  carcasses.push({ x: col, kind, amount: max, max, claims: 0, col: kind === 'gafanhoto' ? '#8c9550' : kind === 'grilo' ? '#6a5640' : '#c99a5c', state: 'rest', drop: 0, t: 0, seed: Math.random() * 10 });
  markCollectionAttention(carcasses[carcasses.length-1],true);
  unlockFact('restos',false);
  toast(defeated?`As defensoras derrotaram o ${kind}. Seus restos podem ser coletados.`:`Um ${kind} completou seu ciclo de vida. Seus restos estão disponíveis para coleta.`,defeated?'good':'',5,carcasses[carcasses.length-1]);
  if(defeated){prioritizeFood(carcasses[carcasses.length-1]);saveSoon();}
}
// velocidade das formigas afetada pelo ambiente
function ecoSpeed(a) {
  let m = ECO.webSlow(a);
  if (colony.windPow > 0.5 && (a.carry === 'leaf' || a.carry === 'petal') && world.cell[a.ci] === AIR) m *= 1 - (colony.windPow - 0.5) * 0.8;
  if (colony.stormSoon && a.job === 'forage') m *= 1.3;
  return m;
}
function choreAI(a, dt) { return ECO.choreAI(a, dt); }
