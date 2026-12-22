'use strict';
// Interações de campo: orienta forrageamento e ajuda nas obstruções reais.
// Não cria alimento, não teletransporta formigas, não altera castas ou tempos biológicos.
const COLONY_FIELDWORK=(()=>{
  let mode='',pointer=null,last=null,stroke=new Set(),owner=null,slot=null,bar=null,scanAt=0,trailEvent=null,rescueEvent=null,trace=null,trailPanel=null;
  const TTL=DAY*.65,MAX_RESCUE=24,expiry=new Float64Array(GW);let lastSimTime=0;
  function state(){
    if(!Array.isArray(colony.fieldTrail))colony.fieldTrail=[];
    if(!Array.isArray(colony.fieldRescue))colony.fieldRescue=[];
    if(owner!==colony.fieldTrail||slot!==SLOTS.current){
      if(trace)closeTrace(false,false);owner=colony.fieldTrail;slot=SLOTS.current;mode='';pointer=null;last=null;stroke.clear();
      colony.fieldTrail=colony.fieldTrail.filter(r=>Array.isArray(r)&&Number.isInteger(r[0])&&r[0]>0&&r[0]<GW-1&&Number.isFinite(r[1])&&r[1]>colony.time&&r[1]<=colony.time+TTL).slice(0,GW);
      owner=colony.fieldTrail;expiry.fill(0);for(const r of owner)expiry[r[0]]=Math.max(expiry[r[0]],r[1]);lastSimTime=colony.time;
      colony.fieldRescue=colony.fieldRescue.filter(r=>Array.isArray(r)&&Number.isInteger(r[0])&&r[0]>GW*SURF&&r[0]<NCELL-GW&&['rain','worm','humid','unstable','risk'].includes(r[1])&&Number.isFinite(r[2])).slice(0,MAX_RESCUE);
      scanAt=0;
    }
  }
  const valid=i=>Number.isInteger(i)&&i>GW*SURF&&i<NCELL-GW&&cx(i)>1&&cx(i)<GW-2&&cy(i)>SURF+2&&world.cell[i]===SOIL&&!world.room[i]&&!world.treasure.has(i);
  const adjacent=i=>[i-1,i+1,i-GW,i+GW].some(j=>world.cell[j]===DUG&&world.walk[j]&&(world.fields.out[j]!==UNREACH||world.fields.r1[j]!==UNREACH));
  // Cada torrão guarda o que havia ali (função da câmara, lixo, folhas) para devolver ao ser reaberto.
  function register(cells,source,payload=null,group=null){
    state();let added=0;const g=group||source+':'+Math.round(colony.time);
    for(const i of cells){if(!valid(i)||colony.fieldRescue.some(r=>r[0]===i))continue;
      if(colony.fieldRescue.length>=MAX_RESCUE)break;
      const p=payload?.get?.(i)||[0,0,0];
      colony.fieldRescue.push([i,source,colony.time,p[0]|0,p[1]|0,p[2]|0,g]);added++;
    }
    if(added){saveSoon();scanAt=0;}
    return added;
  }
  // ---------- recuperação: devolve o que estava soterrado e comemora o fim de cada área ----------
  let recoverSoundAt=0;
  function recovered(r){
    const i=r[0],x=cx(i)*CS+CS/2,y=cy(i)*CS+CS/2;
    if(r[3]&&!world.room[i]&&world.cell[i]===DUG){world.room[i]=r[3];world.roomsDirty=true;}
    // O lixo soterrado não volta: só a função do espaço (ex.: lixeira) e a comida.
    if(r[5])colony.leaves=(colony.leaves||0)+r[5];
    addFx('dust',x,y,1.1);addFx('dust',x+rr(-2,2),y+rr(-2,2),1.4);addFx('sparkle',x,y,.9);
    const now=performance.now();if(now-recoverSoundAt>260){recoverSoundAt=now;audioInit();sfxAt('soilDrop',x,y);}
    if(!r[6])return;
    const book=colony.fieldRecovered||(colony.fieldRecovered={});
    const b=book[r[6]]||(book[r[6]]=[0,0,0,x,y]);b[0]++;b[1]+=r[3]===ROOM_TRASH?1:0;b[2]+=r[5]|0;b[3]=x;b[4]=y;
  }
  function finishGroups(){
    const book=colony.fieldRecovered;if(!book)return;
    for(const g of Object.keys(book)){
      if(colony.fieldRescue.some(r=>r[6]===g))continue;
      const [cells,trash,leaves]=book[g];delete book[g];if(!cells)continue;
      const helped=(colony.fieldHelped||[]).includes(g);colony.fieldHelped=(colony.fieldHelped||[]).filter(v=>v!==g);
      if(helped)recordEcoAchievement('manualRescueSessions');
      const goods=[leaves?'recuperaram a comida soterrada ('+leaves+(leaves>1?' fragmentos':' fragmento')+' de folha)':'',trash?'liberaram de novo o espaço da lixeira':''].filter(Boolean).join(' e ');
      audioInit();sfx('gameWin');ECO.log(g.startsWith('risk')?'as escavadeiras reabriram a passagem perto da câmara real':'as escavadeiras recuperaram uma área soterrada');
      toast('<b>Área recuperada!</b>As escavadeiras reabriram a passagem'+(goods?' e '+goods:'')+'.','good',6,null,'dig');
    }
    saveSoon();
  }
  function bias(x){
    // Somente na seleção de um recurso real e acessível. A IA mantém todas as demais regras.
    if(owner!==colony.fieldTrail||!Number.isFinite(x))return 1;
    let strength=0;const center=Math.round(x);
    for(let j=Math.max(1,center-3);j<=Math.min(GW-2,center+3);j++){if(expiry[j]<=colony.time)continue;strength=Math.max(strength,Math.min(1,(expiry[j]-colony.time)/TTL)*(1-Math.abs(j-x)/4));}
    return 1+.9*strength;
  }
  // A superfície visual pode ter degraus verticais; a trilha interpola a
  // altura entre colunas e é reamostrada por comprimento, não por X.
  function trailGround(x){
    const u=clamp(x/CS-.5,0,GW-1),a=Math.floor(u),b=Math.min(GW-1,a+1),t=u-a;
    return lerp(world.top[a],world.top[b],t*t*(3-2*t))*CS+4;
  }
  function makeRoute(r){
    const start=(r[2]+.5)*CS,end=(r[0]+.5)*CS,dx=end-start;
    if(!Number.isFinite(dx)||Math.abs(dx)<1)return {points:[],length:0};
    const count=Math.max(2,Math.ceil(Math.abs(dx)/.75)),raw=[];
    let length=0;
    for(let k=0;k<=count;k++){
      const t=k/count,x=start+dx*t,
        y=(trailGround(x-CS*1.5)+2*trailGround(x-CS*.75)+3*trailGround(x)+2*trailGround(x+CS*.75)+trailGround(x+CS*1.5))/9+Math.sin(t*Math.PI*2)*Math.sin(t*Math.PI)*3;
      if(k)length+=Math.hypot(x-raw[k-1].x,y-raw[k-1].y);
      raw.push({x,y,d:length});
    }
    const points=[raw[0]];let j=1;
    for(let d=1.5;d<length;d+=1.5){
      while(j<raw.length-1&&raw[j].d<d)j++;
      const a=raw[j-1],b=raw[j],t=(d-a.d)/Math.max(.00001,b.d-a.d);
      points.push({x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t),d});
    }
    points.push(raw[raw.length-1]);return {points,length};
  }
  // Pincel generoso no toque; o crédito limita o avanço à distância realmente arrastada.
  function advanceTrace(q,from,to,physical,tol){
    if(!Number.isFinite(physical)||physical<=0||q.ink<=0)return false;
    const steps=Math.max(1,Math.ceil(physical/Math.min(2,Math.max(.65,tol*.12)))),step=physical/steps;
    let advanced=false;
    for(let k=1;k<=steps&&q.ink>0&&q.cursor<q.points.length-1;k++){
      const t=k/steps,w={x:lerp(from.x,to.x,t),y:lerp(from.y,to.y,t)},p=q.points[q.cursor];
      const reach=Math.max(12,tol*1.1),limit=p.d+reach;
      let best=q.cursor,dist=Math.hypot(w.x-p.x,w.y-p.y);
      for(let i=q.cursor-1;i>=0&&q.points[i].d>=p.d-reach;i--){const v=q.points[i],gap=Math.hypot(w.x-v.x,w.y-v.y);if(gap<dist){dist=gap;best=i;}}
      for(let i=q.cursor+1;i<q.points.length&&q.points[i].d<=limit;i++){const v=q.points[i],gap=Math.hypot(w.x-v.x,w.y-v.y);if(gap<dist){dist=gap;best=i;}}
      const near=dist<=tol,forward=best>q.cursor;
      q.credit=near&&forward?Math.min(6,(q.credit||0)+step*1.8):near?(q.credit||0)*.75:0;
      while(best>q.cursor&&q.points[best].d-p.d>q.credit+.001)best--;
      const progress=near&&best>q.cursor?q.points[best].d-p.d:0;
      // Ajustes de dedo junto à linha custam pouco; desvios reais continuam punitivos.
      const cost=progress>0?Math.max(step*.76,progress*.78):step*(dist>tol?1.45:dist>tol*.72?.68:forward?.55:.22);
      if(cost>q.ink){q.ink=0;break;}
      q.ink=Math.max(0,q.ink-cost);
      if(progress>0){q.cursor=best;q.credit=Math.max(0,q.credit-progress);advanced=true;}
    }
    return advanced;
  }
  function frameTrace(q){
    const pts=q.points,x0=Math.min(...pts.map(p=>p.x)),x1=Math.max(...pts.map(p=>p.x)),y0=Math.min(...pts.map(p=>p.y)),y1=Math.max(...pts.map(p=>p.y));
    const pad=clamp(SW*.10,32,66),top=Math.min(SH*.48,(trailPanel?.getBoundingClientRect().bottom||0)+34),bottom=Math.max(top+36,SH-42);
    const targetScale=Math.min(4.3,Math.max(36,SW-pad*2)/Math.max(1,x1-x0),Math.max(36,bottom-top)/Math.max(1,y1-y0));
    cam.z=clamp(targetScale/baseScale(),camZMin(),7);
    const sc=scale();
    cam.x=(x0+x1)/2;cam.y=(y0+y1)/2-((top+bottom)/2-SH/2)/sc;
    clampCam();q.frameWidth=SW;q.frameHeight=SH;
  }
  function ensureTrailPanel(){
    if(trailPanel)return;
    trailPanel=document.createElement('div');trailPanel.id='fieldTrailHud';trailPanel.hidden=true;
    trailPanel.innerHTML='<div><b>Trilha de feromônios</b><small id="fieldTrailHint">Siga a linha com o dedo até o alimento.</small><div class="field-trail-meter"><span id="fieldTrailInk"></span></div><small id="fieldTrailCount"></small></div><button type="button" class="cozy-close" aria-label="Encerrar trilha">'+cozyCloseSVG+'</button>';
    trailPanel.querySelector('button').onclick=()=>closeTrace(true);
    document.body.append(trailPanel);
  }
  function refreshTrace(){
    if(!trace||!trailPanel)return;
    const pct=Math.max(0,Math.round(trace.ink/trace.budget*100)),progress=Math.round(trace.points[trace.cursor].d/trace.length*100);
    $('fieldTrailInk').style.width=pct+'%';$('fieldTrailCount').textContent=pct+'% de feromônio · '+progress+'% do caminho';
    trailPanel.classList.toggle('low-ink',pct<=22);
  }
  function startTrace(r){
    const route=makeRoute(r);if(!route.length)return false;
    const budget=route.length*1.70;
    trace={...route,ref:r,cursor:0,ink:budget,budget,last:null,lastScreen:null,previousPause:S.paused,previousCam:{x:cam.x,y:cam.y,z:cam.z},colony,slot:SLOTS.current,started:false};
    S.paused=true;S.follow=null;S.waterFollow=null;S.eventCamera=null;S.zoomTarget=0;
    ensureTrailPanel();trailPanel.hidden=false;document.body.classList.add('field-trail-active');refreshTrace();
    $('fieldTrailHint').textContent='Arraste da ponta inicial até o alimento.';
    frameTrace(trace);return true;
  }
  function closeTrace(commit=true,restore=true,reason=''){
    const q=trace;if(!q)return;trace=null;
    const same=q.colony===colony&&q.slot===SLOTS.current;
    mode='';if(pointer!==null){try{if(canvas.hasPointerCapture(pointer))canvas.releasePointerCapture(pointer);}catch{}}pointer=null;last=null;stroke.clear();
    if(trailPanel)trailPanel.hidden=true;document.body.classList.remove('field-trail-active');if(bar){bar.hidden=true;bar.style.display='none';}
    canvas.style.cursor='grab';
    if(same&&restore){S.paused=q.previousPause;S.eventCamera={...q.previousCam};}
    if(!commit||!same||!q.started)return;
    const complete=q.cursor===q.points.length-1;
    const columns=new Set(q.points.slice(0,q.cursor+1).map(p=>Math.floor(p.x/CS)));
    if(q.cursor>0)for(const j of columns){
      if(j<1||j>=GW-1||!isSolidT(world.cell[idx(j,world.top[j])]))continue;
      const until=colony.time+TTL*(complete?1:.38),row=colony.fieldTrail.find(r=>r[0]===j);
      if(row)row[1]=Math.max(row[1],until);else colony.fieldTrail.push([j,until]);expiry[j]=Math.max(expiry[j],until);
    }
    if(colony.fieldTrailOffer===q.ref)colony.fieldTrailOffer=null;
    if(complete){recordEcoAchievement('manualTrailStrokes');audioInit();sfx('gameWin');toast('<b>Trilha marcada!</b> As operárias podem aproveitar o caminho.','good',5,null,'leaf');}
    else {recordEcoAchievement('manualTrailIncomplete');const progress=Math.floor(q.points[q.cursor].d/q.length*100);toast(reason==='empty'?'<b>Feromônio esgotado</b> '+progress+'% do caminho ficou marcado. As operárias podem ter dificuldade para encontrar o alimento.':'<b>Caminho incompleto</b> As formigas podem ter dificuldade para seguir a trilha.','',7,null,'leaf');}
    saveSoon();
  }
  function mark(w,e){
    const q=trace;if(!q)return;
    const point=q.points[q.cursor],touch=e.pointerType!=='mouse',sc=Math.max(.05,scale());
    const tol=Math.max(4,(touch?43:25)/sc),screen={x:e.clientX,y:e.clientY};
    if(!q.lastScreen){
      if(Math.hypot(w.x-point.x,w.y-point.y)<=tol*1.15){
        q.lastScreen=screen;q.started=true;q.credit=0;
        $('fieldTrailHint').textContent='Siga o rastro. Você pode levantar o dedo e continuar.';
      }
      return;
    }
    const previous=q.lastScreen,physical=Math.hypot(screen.x-previous.x,screen.y-previous.y)/sc;
    if(physical*sc<.65)return;
    q.lastScreen=screen;
    const from=toWorld(previous.x,previous.y);
    const advanced=advanceTrace(q,from,w,physical,tol);
    if(advanced){
      const d=q.points[q.cursor].d,now=performance.now();
      if(d-(q.soundDistance||0)>=q.length*.065&&now-(q.soundAt||-Infinity)>145){
        q.soundDistance=d;q.soundAt=now;audioInit();sfx('careMatch');
      }
    }
    refreshTrace();
    if(q.cursor===q.points.length-1){closeTrace(true);return;}
    if(q.ink<=0){closeTrace(true,true,'empty');return;}
    if(q.ink/q.budget<.22)$('fieldTrailHint').textContent='Resta pouco feromônio. Siga o rastro branco.';
    else if(!advanced&&Math.hypot(w.x-point.x,w.y-point.y)>tol*1.1)$('fieldTrailHint').textContent='Volte à parte rosa e continue o caminho.';
    else if(advanced)$('fieldTrailHint').textContent='Siga o rastro. Você pode levantar o dedo e continuar.';
  }
  function camera(dt){
    if(!trace||mode!=='trail')return false;
    if(trace.colony!==colony||trace.slot!==SLOTS.current||S.mode!=='play'||!$('modal').hidden){closeTrace(false);return false;}
    // O percurso inteiro permanece fixo durante a pincelada.
    if(trace.frameWidth!==SW||trace.frameHeight!==SH){endStroke();frameTrace(trace);}
    return true;
  }
  function isTracing(){return !!trace&&mode==='trail';}
  function drawSpotlight(){
    if(!isTracing())return;
    const q=trace,pts=q.points;
    const a=toScreen(pts[0].x,pts[0].y),b=toScreen(pts[pts.length-1].x,pts[pts.length-1].y);
    const center={x:(a.x+b.x)/2,y:(a.y+b.y)/2},rad=Math.max(Math.min(SW,SH)*.52,Math.hypot(b.x-a.x,b.y-a.y)*.72+48);
    ctx.save();ctx.setTransform(DPR,0,0,DPR,0,0);
    const shade=ctx.createRadialGradient(center.x,center.y,rad*.40,center.x,center.y,rad*1.25);shade.addColorStop(0,'rgba(26,19,13,.10)');shade.addColorStop(1,'rgba(26,19,13,.78)');ctx.fillStyle=shade;ctx.fillRect(0,0,SW,SH);
    const path=(from,to)=>{ctx.beginPath();for(let i=from;i<=to;i++){const p=toScreen(pts[i].x,pts[i].y);if(i===from)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);}};
    const width=clamp(Math.min(SW,SH)*.09,30,43);
    ctx.lineCap='round';ctx.lineJoin='round';
    const smoke=(a,b,pink)=>{
      if(b<=a)return;
      const color=pink?'rgba(239,151,199,':'rgba(255,250,242,';
      ctx.shadowColor=color+'.35)';ctx.shadowBlur=9;
      ctx.lineWidth=width;ctx.strokeStyle=color+'.18)';path(a,b);ctx.stroke();
      ctx.shadowBlur=4;ctx.lineWidth=width*.70;ctx.strokeStyle=color+'.42)';path(a,b);ctx.stroke();
      ctx.shadowBlur=0;ctx.lineWidth=width*.38;ctx.strokeStyle=color+(pink?'.90)':'.72)');path(a,b);ctx.stroke();
    };
    smoke(0,pts.length-1,false);smoke(0,q.cursor,true);
    ctx.restore();
  }
  function rubble(w){
    const candidates=colony.fieldRescue.filter(r=>valid(r[0])&&adjacent(r[0])&&!stroke.has(r[0]));
    let best=null,dist=Math.max(CS*.85,10/scale());
    for(const r of candidates){const i=r[0],d=Math.hypot(w.x-(cx(i)*CS+CS/2),w.y-(cy(i)*CS+CS/2));if(d<=dist){best=r;dist=d;}}
    if(!best)return;
    const i=best[0];stroke.add(i);
    if(best[6]&&!(colony.fieldHelped||[]).includes(best[6]))(colony.fieldHelped||(colony.fieldHelped=[])).push(best[6]);
    if(!stroke.called){stroke.called=true;if(typeof callAntsAt==='function')callAntsAt(cx(i)*CS+CS/2,cy(i)*CS+CS/2);}
    // Cada toque/varredura ajuda na escavação; usa a mesma dureza e progresso das operárias.
    world.prog[i]=Math.min(hardness(i),world.prog[i]+hardness(i)*.62);
    const x=cx(i)*CS+CS/2,y=cy(i)*CS+CS/2;addFx('dust',x,y,1);audioInit();sfx('dig');
    // world.prog é Float32: compara com folga para o 100% ser reconhecido.
    if(world.prog[i]>=hardness(i)*.999){
      if(digCell(i)){
        recovered(best);colony.fieldRescue=colony.fieldRescue.filter(r=>r[0]!==i);
        recordEcoAchievement('manualRescueCells');addFx('sparkle',x,y,1);finishGroups();
        // Recalcula conectividade imediatamente para liberar o próximo torrão.
        rebuildFields();
        scanAt=0;
      }
    }
  }
  function endStroke(){
    if(mode==='trail'&&trace){trace.last=null;trace.lastScreen=null;trace.credit=0;}
    if(stroke.size&&(mode==='rescue'||S.tool==='dig'))saveSoon();
    pointer=null;last=null;stroke.clear();stroke.called=false;
  }
  function endMode(){if(trace){closeTrace(true);return;}endStroke();mode='';if(bar){bar.hidden=true;bar.style.display='none';}canvas.style.cursor='grab';}
  function nearAffected(w){
    const tol=Math.max(CS*1.6,26/scale());
    const k=colony.royalRisk;return !!k&&k.cells.some(i=>Math.hypot(w.x-(cx(i)*CS+CS/2),w.y-(cy(i)*CS+CS/2))<tol);
  }
  function reinforce(w){
    const k=colony.royalRisk;if(!k)return;
    for(const i of k.cells){const d=Math.hypot(w.x-(cx(i)*CS+CS/2),w.y-(cy(i)*CS+CS/2));if(d>Math.max(CS*.9,11/scale())||stroke.has('r'+i))continue;
      stroke.add('r'+i);k.prog=Math.min(1,k.prog+.16);k.helped=true;addFx('dust',cx(i)*CS+CS/2,cy(i)*CS+CS/2,.8);audioInit();sfxAt('dig',cx(i)*CS+CS/2,cy(i)*CS+CS/2);
      if(!stroke.called){stroke.called=true;if(typeof callAntsAt==='function')callAntsAt(cx(i)*CS+CS/2,cy(i)*CS+CS/2);}
    }
    if(k.prog>=1)riskSolved();
  }
  function action(e){
    // Reforço da passagem instável: a própria ferramenta Cavar, passada sobre a área marcada.
    if(!mode&&S.tool==='dig'&&(colony.royalRisk||pointer!==null)&&S.mode==='play'&&!S.restoreBusy&&!COLONY_CARE.isCleaning()&&$('modal').hidden){
      if(e.type==='pointerdown'){
        if(e.button!==0||pointer!==null||!nearAffected(toWorld(e.clientX,e.clientY)))return;
        pointer=e.pointerId;last=null;stroke.clear();stroke.called=false;try{canvas.setPointerCapture(pointer);}catch{}
      }else if(e.pointerId!==pointer)return;
      e.preventDefault();e.stopImmediatePropagation();
      if(e.type==='pointerup'||e.type==='pointercancel'||e.type==='lostpointercapture'){endStroke();return;}
      const w=toWorld(e.clientX,e.clientY);reinforce(w);return;
    }
    if(!mode||S.mode!=='play'||S.restoreBusy||COLONY_CARE.isCleaning())return;
    if(!$('modal').hidden){if(pointer!==null)endStroke();return;}
    if(e.type==='pointerdown'){
      if(e.button!==0||pointer!==null){e.preventDefault();e.stopImmediatePropagation();return;}
      pointer=e.pointerId;last=null;stroke.clear();try{canvas.setPointerCapture(pointer);}catch{}
    }else if(e.pointerId!==pointer)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.type==='pointerup'||e.type==='pointercancel'||e.type==='lostpointercapture'){if(e.type==='pointerup'&&mode==='trail'&&trace)mark(toWorld(e.clientX,e.clientY),e);endStroke();return;}
    const w=toWorld(e.clientX,e.clientY);
    if(mode==='trail'){
      const samples=e.type==='pointermove'&&typeof e.getCoalescedEvents==='function'?e.getCoalescedEvents():[];
      if(samples.length){for(const p of samples){if(!trace)break;mark(toWorld(p.clientX,p.clientY),{clientX:p.clientX,clientY:p.clientY,pointerType:e.pointerType});}}
      if(trace)mark(w,e);
    }else if(mode==='rescue')rubble(w);
  }
  for(const event of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,action,true);
  function ensureBar(){
    if(bar)return;
    bar=document.createElement('button');bar.type='button';bar.id='fieldworkFinish';bar.className='card';
    bar.style.cssText='display:none;align-items:center;gap:8px;padding:8px 12px;font:inherit;font-size:12px;color:var(--ink);background:var(--paper-solid);border:1.5px solid var(--line);border-radius:13px;max-width:100%;text-align:left';
    bar.hidden=true;bar.onclick=()=>{endMode();bar.style.display='none';selectTool('hand');audioInit();sfx('click');};
    document.querySelector('.bottom-center').append(bar);
  }
  function begin(kind,item){
    state();closeModal();selectTool('hand');closeHudStat(false);hideInspect();S.follow=null;S.waterFollow=null;clearEventFocus();S.zoomTarget=0;S.eventCamera=null;
    mode=kind;if(kind==='trail'){const r=colony.fieldTrailOffer;if(!Array.isArray(r)||!startTrace(r)){endMode();return;}canvas.style.cursor='crosshair';return;}ensureBar();bar.hidden=false;bar.style.display='inline-flex';
    bar.innerHTML=(kind==='trail'?statSvg('leaf'):svg('dig'))+'<span><b>'+(kind==='trail'?'Trilha de feromônios':'Operação de resgate')+'</b><br><small>'+(kind==='trail'?'Ligue a entrada à fonte de alimento pelo chão':'Esfregue os torrões marcados')+' · toque aqui para sair</small></span>';
    bar.querySelector('svg').style.cssText='width:22px;height:22px;flex:none';
    if(kind==='rescue'){
      const r=colony.fieldRescue.find(r=>r[0]===item?.i&&valid(r[0])&&adjacent(r[0]))||colony.fieldRescue.find(r=>valid(r[0])&&adjacent(r[0]));
      if(!r){endMode();return;}
      S.eventCamera={x:cx(r[0])*CS+CS/2,y:cy(r[0])*CS+CS/2,z:Math.max(cam.z,Math.min(4,2.8))};
    }
    canvas.style.cursor='crosshair';
  }
  function foodAt(x){
    return piles.some(p=>p.x===x&&p.n>=2)||carcasses.some(p=>p.x===x&&p.state==='rest'&&p.amount>=2)||plants.some(p=>p.x===x&&p.grow>=.5&&!p.departing&&p.leaves.filter(l=>l.hp>.05).length>=3);
  }
  function foundFood(a,item){
    if(isObservationMode()||!item||colony.founding||colony.rain>.35||colony.alarm>0||!Number.isFinite(item.x))return;
    const now=colony.time,old=colony.fieldTrailOffer;
    if(now<(Number(colony.fieldTrailNext)||0)||Array.isArray(old)&&old[1]>now)return;
    if(!foodAt(item.x)||world.entrances.every(x=>!Number.isFinite(x)))return;
    const x=Math.round(item.x),entry=Math.round(world.entrances.reduce((best,v)=>Math.abs(v-x)<Math.abs(best-x)?v:best));
    if(Math.abs(entry-x)<8||Math.abs(entry-x)>70)return;
    colony.fieldTrailOffer=[x,now+DAY*.65,entry];colony.fieldTrailNext=now+DAY*rr(.8,1.4);
    trailEvent={fieldEvent:'trail',ref:colony.fieldTrailOffer};saveSoon();
    toast('<b>Um caminho para o alimento</b>Uma operária encontrou uma fonte abundante. Ajude a marcar a trilha.','',12,trailEvent,'leaf');
  }
  function marker(item){
    if(item?.fieldEvent==='sign')return typeof COLONY_SIGNS!=='undefined'?COLONY_SIGNS.marker(item):null;
    if(item?.fieldEvent==='trail'){
      const r=colony.fieldTrailOffer;
      if(!Array.isArray(r)||item.ref!==r||r[1]<=colony.time||!foodAt(r[0]))return null;
      const x=r[0]*CS+CS/2;
      return {item,x,y:groundSmooth(x)-3,icon:'leaf',label:'Trilha de feromônios',priority:2};
    }
    if(item?.fieldEvent==='rescue'){
      const i=item.i,row=colony.fieldRescue?.find(r=>r[0]===i);if(!row||!valid(i)||!adjacent(i))return null;
      const food=colony.fieldRescue.some(r=>r[6]===row[6]&&r[5]>0);
      return {item,x:cx(i)*CS+CS/2,y:cy(i)*CS+CS/2,icon:food?'leaf':'dig',label:food?'Comida soterrada':'Área soterrada',priority:3};
    }
    if(item?.fieldEvent==='risk'){
      const k=colony.royalRisk;if(!k||!k.cells.length)return null;const i=k.cells[0];
      return {item,x:cx(i)*CS+CS/2,y:cy(i)*CS+CS/2,icon:'dig',label:'Passagem instável',priority:4};
    }
    return null;
  }
  function markers(){
    if(isObservationMode())return [];
    const r=colony.fieldTrailOffer;
    if(Array.isArray(r)&&trailEvent?.ref!==r)trailEvent={fieldEvent:'trail',ref:r};
    const block=colony.fieldRescue?.find(r=>valid(r[0])&&adjacent(r[0]));
    if(block&&rescueEvent?.i!==block[0])rescueEvent={fieldEvent:'rescue',i:block[0]};
    if(colony.royalRisk&&!riskEvent)riskEvent={fieldEvent:'risk'};
    return [marker(trailEvent),marker(rescueEvent),colony.royalRisk?marker(riskEvent):null,...(typeof COLONY_SIGNS!=='undefined'?COLONY_SIGNS.markers():[])].filter(Boolean);
  }
  function activate(item){
    if(isObservationMode()||mode||S.mode!=='play'||!$('modal').hidden||COLONY_CARE.isCleaning())return false;
    const m=marker(item);if(!m)return false;
    if(item.fieldEvent==='sign')return COLONY_SIGNS.activate(item);
    if(item.fieldEvent==='rescue'||item.fieldEvent==='risk'){
      // Usa a ferramenta que o jogador já conhece: seleciona Cavar e leva a câmera até a área.
      closeModal();closeHudStat(false);hideInspect();S.follow=null;S.waterFollow=null;selectTool('dig');
      S.eventCamera={x:m.x,y:m.y,z:Math.max(cam.z,2.8)};
      toast(item.fieldEvent==='risk'?'Use Cavar na passagem marcada para chamar as escavadeiras.':'Use Cavar na terra marcada. As formigas reabrem o caminho e recuperam o que ficou sob a terra.','',5,null,'dig');
      return true;
    }
    begin(item.fieldEvent,item);return !!mode;
  }
  function tap(w){
    if(isObservationMode()||mode)return false;
    const m=markers().find(m=>Math.hypot(w.x-m.x,w.y-m.y)<clamp(10/scale(),CS*.6,CS*1.4));
    return m?activate(m.item):false;
  }
  function tick(){
    if(S.mode!=='play'||S.restoreBusy||!S.loaded)return;
    state();const now=performance.now();if(now<scanAt)return;scanAt=now+1000;
    const delta=Math.max(0,colony.time-lastSimTime);lastSimTime=colony.time;const rows=colony.fieldTrail;for(let i=rows.length-1;i>=0;i--){const r=rows[i];if(colony.rain>.35)r[1]-=delta*colony.rain*1.5;if(r[1]<=colony.time){expiry[r[0]]=0;rows.splice(i,1);}else expiry[r[0]]=r[1];}
    const count=colony.fieldRescue.length;
    for(const r of colony.fieldRescue)if(!valid(r[0])&&world.cell[r[0]]===DUG)recovered(r);
    colony.fieldRescue=colony.fieldRescue.filter(r=>valid(r[0]));
    if(count!==colony.fieldRescue.length){saveSoon();finishGroups();if(mode==='rescue'&&!colony.fieldRescue.length)endMode();}
    // O jogador cava a terra solta com Cavar; se ninguém agir, as escavadeiras assumem depois de um tempo.
    if(S.tool==='recover')selectTool('dig');
    const lonely=(colony.isolated||[]).length>0;let planned=false;
    for(const r of colony.fieldRescue){const i=r[0];if(!valid(i))continue;
      if(world.plan[i]&&!r[7]){r[7]=2;if(r[6]&&!(colony.fieldHelped||[]).includes(r[6]))(colony.fieldHelped||(colony.fieldHelped=[])).push(r[6]);recordEcoAchievement('manualRescueCells');}
      const age=colony.time-r[2],wait=isObservationMode()?DAY*.15:String(r[6]).startsWith('risk')?DAY*.35:lonely?DAY*.3:DAY*1.2;
      if(!world.plan[i]&&age>wait){world.plan[i]=1;r[7]=r[7]||1;planned=true;}
    }
    if(planned){world.planDirty=true;saveSoon();}
    riskTick(delta);
    const alertTool=$('tool-dig');if(alertTool)alertTool.classList.toggle('tool-alert',!!(colony.royalRisk||colony.fieldRescue.some(r=>valid(r[0]))));
    if(!mode&&bar){bar.hidden=true;bar.style.display='none';}
    if(!S.paused&&!mode&&!COLONY_CARE.isCleaning()&&$('modal').hidden){const m=markers().find(m=>m.item.fieldEvent==='rescue');if(m&&colony.time>=(Number(colony.fieldRescueNoticeAt)||0)){colony.fieldRescueNoticeAt=colony.time+DAY*.65;toast('<b>'+m.label+'</b>Use Cavar na área marcada para reabrir a passagem.','alert',12,m.item,m.icon);saveSoon();}}
    if(mode==='trail'&&!marker(trailEvent))closeTrace(false);
  }
  function draw(V){
    if(S.mode!=='play')return;
    const rows=colony.fieldTrail;if(Array.isArray(rows)&&rows.length&&mode!=='trail'){
      ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=2.1;
      const active=rows.filter(r=>r[1]>colony.time&&r[0]*CS>=V.x0-CS&&r[0]*CS<=V.x1+CS).sort((a,b)=>a[0]-b[0]);
      for(const r of active){const x=r[0],px=x*CS;if(!isSolidT(world.cell[idx(x,world.top[x])]))continue;
        const y=trailGround(px+CS/2)-3.2;if(y<V.y0-CS||y>V.y1+CS)continue;
        ctx.strokeStyle='rgba(240,145,197,'+Math.min(.75,.18+.57*(r[1]-colony.time)/TTL)+')';
        ctx.beginPath();for(let k=0;k<=8;k++){const xx=px+CS*k/8,yy=trailGround(xx)-3.2;if(!k)ctx.moveTo(xx,yy);else ctx.lineTo(xx,yy);}ctx.stroke();
      }ctx.restore();
    }
    if(mode==='trail')return;
    // Terra soterrada: mais clara e úmida, irregular, com farelos soltos. Sem contornos nem blocos.
    const t=performance.now()/1000,active=S.tool==='dig';
    ctx.save();
    const stain=(i,col,crumb,crack)=>{
      const x=cx(i)*CS+CS/2,y=cy(i)*CS+CS/2;if(x<V.x0-CS||x>V.x1+CS||y<V.y0-CS||y>V.y1+CS)return;
      // Terra solta que caiu na passagem: tom do solo local, um pouco mais claro e úmido, bordas irregulares.
      const base=typeof soilColorAt==='function'?soilColorAt(y-SURF*CS):[150,96,60];
      ctx.fillStyle=rgb(base,.94,10);ctx.beginPath();for(let k=0;k<=10;k++){const a=k/10*TAU,rad=CS*(.58+.16*hash1(i*31+k%10));const px=x+Math.cos(a)*rad,py=y+Math.sin(a)*rad*.92;k?ctx.lineTo(px,py):ctx.moveTo(px,py);}ctx.closePath();ctx.fill();
      for(let k=0;k<5;k++){const a=hash1(i*7+k)*TAU,d=hash1(i*13+k)*CS*.32,r=CS*(.16+hash1(i*3+k)*.18);ctx.fillStyle=k%2?rgb(base,.5,26):col;ctx.beginPath();ctx.ellipse(x+Math.cos(a)*d,y+Math.sin(a)*d,r,r*(.7+hash1(i+k)*.3),a,0,TAU);ctx.fill();}
      for(let k=0;k<7;k++){const px=x+(hash1(i*5+k)-.5)*CS*.95,py=y+(hash1(i*11+k)-.5)*CS*.95;ctx.fillStyle=k%2?'rgba(206,160,110,.55)':'rgba(70,42,22,.45)';ctx.fillRect(px,py,.5+hash1(i+k*3)*.5,.5);}
      if(crack){ctx.strokeStyle='rgba(70,44,24,.55)';ctx.lineWidth=.35;ctx.beginPath();ctx.moveTo(x-CS*.4,y-CS*.1);ctx.lineTo(x-CS*.1,y+CS*.05);ctx.lineTo(x+CS*.05,y-CS*.2);ctx.lineTo(x+CS*.38,y-CS*.05);ctx.stroke();}
      // farelo caindo de vez em quando: sinal sutil de instabilidade
      const u=(t*crumb+hash1(i))%1;if(u<.45){ctx.fillStyle='rgba(214,170,118,.8)';ctx.beginPath();ctx.arc(x+(hash1(i*17)-.5)*CS*.6,y+CS*(-.35+u*1.6),.5,0,TAU);ctx.fill();}
      const prog=world.cell[i]===SOIL?Math.min(1,world.prog[i]/hardness(i)):0;if(prog>0){ctx.fillStyle='rgba(255,236,196,'+(.12+.25*prog)+')';ctx.beginPath();ctx.arc(x,y,CS*.45*prog,0,TAU);ctx.fill();}
      if(active){const p=.5+.5*Math.sin(t*3+i);ctx.fillStyle='rgba(255,226,160,'+(.06+.08*p)+')';ctx.beginPath();ctx.arc(x,y,CS*.62,0,TAU);ctx.fill();}
    };
    for(const r of colony.fieldRescue||[])if(valid(r[0]))stain(r[0],'rgba(118,78,46,.20)',.55,false);
    if(colony.royalRisk)for(const i of colony.royalRisk.cells)stain(i,'rgba(150,112,74,'+(.14+.16*(1-colony.royalRisk.prog))+')',.9,true);
    ctx.restore();
  }
  const origTool=selectTool;selectTool=function(id){endMode();return origTool(id);};
  const origHUD=updateHUD;updateHUD=function(){tick();return origHUD();};
  const origTrail=drawTrail;drawTrail=function(V){origTrail(V);draw(V);};
  const origGo=goMenu;goMenu=function(){endMode();return origGo();};
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&mode)endMode();});
  GOALS.push(
    {id:'manual_trail_first',title:'Uma trilha para as operárias',category:'Cooperação',text:'Desenhe uma <b>trilha de feromônios</b> perto da superfície.',check:()=>Number(colony.stats?.manualTrailStrokes||0)>=1,prog:()=>Math.min(1,Number(colony.stats?.manualTrailStrokes||0))+'/1 trilha',bonus:false},
    {id:'manual_rescue_first',title:'Passagem reaberta',category:'Cooperação',text:'Ajude a remover <b>terra de uma obstrução natural</b>.',check:()=>Number(colony.stats?.manualRescueCells||0)>=1,prog:()=>Math.min(1,Number(colony.stats?.manualRescueCells||0))+'/1 torrão',bonus:false}
  );
  // ---------- risco perto da câmara real (preventivo) ----------
  // Uma passagem fora da câmara fica instável. Reforçar a tempo evita o desabamento;
  // se ninguém agir, cede só a passagem (nunca a câmara, o berçário, a rainha ou as crias).
  let riskEvent=null;
  function royalRiskStart(){
    state();if(colony.royalRisk||colony.founding)return false;
    const royal=world.stats.royalCells||[];if(!royal.length)return false;
    const protectedCell=i=>world.room[i]===ROOM_ROYAL||world.room[i]===ROOM_NURSERY||world.room[i]===ROOM_GARDEN;
    const seen=new Map(),q=[];for(const i of royal){seen.set(i,0);q.push(i);}
    const options=[];
    for(let h=0;h<q.length&&q.length<4000;h++){const i=q[h],d=seen.get(i);if(d>=7)continue;
      for(const j of [i-1,i+1,i-GW,i+GW]){if(seen.has(j)||world.cell[j]!==DUG)continue;seen.set(j,d+1);q.push(j);
        if(d+1>=2&&!world.room[j]&&cy(j)>SURF+3&&!journeyReserved(j))options.push(j);}
    }
    let c0=null;for(let t=0;t<8&&options.length&&c0==null;t++){const j=pick(options);if(!wouldIsolateQueen([j]))c0=j;}
    if(c0==null)return false;
    const cells=[c0];
    for(const j of [c0-1,c0+1,c0-GW,c0+GW])if(cells.length<3&&world.cell[j]===DUG&&!world.room[j]&&!protectedCell(j)&&!journeyReserved(j)&&!wouldIsolateQueen([...cells,j]))cells.push(j);
    colony.royalRisk={cells,until:colony.time+DAY*.8,prog:0,helped:false};
    riskEvent={fieldEvent:'risk'};saveSoon();
    toast('<b>Passagem em risco</b>A terra perto da rainha está úmida. Use Cavar na área marcada para reforçar o túnel.','alert',14,riskEvent,'dig');
    ECO.log('uma passagem perto da câmara real ficou instável');
    return true;
  }
  function riskSolved(){
    const k=colony.royalRisk;if(!k)return;colony.royalRisk=null;riskEvent=null;
    for(const i of k.cells){addFx('sparkle',cx(i)*CS+CS/2,cy(i)*CS+CS/2,1);}
    audioInit();sfx('gameWin');if(k.helped)recordEcoAchievement('manualRescueSessions');
    ECO.log('as escavadeiras reforçaram a passagem perto da câmara real');
    toast('<b>Passagem reforçada!</b>A câmara real está segura.','good',6,null,'dig');saveSoon();
  }
  function riskTick(delta){
    const k=colony.royalRisk;if(!k)return;
    if(!Array.isArray(k.cells)||!k.cells.length||k.cells.some(i=>world.cell[i]!==DUG)){colony.royalRisk=null;riskEvent=null;return;}
    // As escavadeiras resolvem sozinhas, mais devagar: cada uma por perto acelera o reforço.
    const c=k.cells[0],near=ants.filter(a=>!a.dead&&a.job==='dig'&&Math.abs(cx(a.ci)-cx(c))+Math.abs(cy(a.ci)-cy(c))<8).length;
    k.prog=Math.min(1,k.prog+delta/(DAY*.9)*(.6+.3*Math.min(4,near)));
    if(k.prog>=1){riskSolved();return;}
    if(colony.time<k.until)return;
    colony.royalRisk=null;riskEvent=null;
    const safe=k.cells.filter(i=>!ants.some(a=>!a.dead&&a.ci===i)&&!brood.some(b=>b.ci===i)&&!world.room[i]);
    while(safe.length&&wouldIsolateQueen(safe))safe.pop();
    if(!safe.length)return;
    const payload=new Map();for(const i of safe){payload.set(i,[0,0,0]);fillCell(i);addFx('dust',cx(i)*CS+CS/2,cy(i)*CS+CS/2,1.2);}
    world.planDirty=true;if(typeof rebuildFields==='function')rebuildFields();
    register(safe,'risk',payload,'risk:'+Math.round(colony.time));
    scanAt=0;const m=markers().find(m=>m.item.fieldEvent==='rescue');
    toast('<b>Parte da passagem cedeu</b>A rainha está segura. Use Cavar na área marcada para abrir o caminho.','alert',10,m?.item||null,'dig');
    colony.fieldRescueNoticeAt=colony.time+DAY*.65;saveSoon();
  }
  function rescueTarget(){state();const m=markers().find(m=>m.item.fieldEvent==='rescue');return m?.item||null;}
  return {rescueTarget,register,bias,foundFood,marker,markers,activate,tap,camera,isTracing,isActive:()=>!!mode,endMode,drawSpotlight,royalRiskStart};
})();
