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
      colony.fieldRescue=colony.fieldRescue.filter(r=>Array.isArray(r)&&Number.isInteger(r[0])&&r[0]>GW*SURF&&r[0]<NCELL-GW&&['rain','worm'].includes(r[1])&&Number.isFinite(r[2])).slice(0,MAX_RESCUE);
      scanAt=0;
    }
  }
  const valid=i=>Number.isInteger(i)&&i>GW*SURF&&i<NCELL-GW&&cx(i)>1&&cx(i)<GW-2&&cy(i)>SURF+2&&world.cell[i]===SOIL&&world.plan[i]&&!world.room[i]&&!world.treasure.has(i);
  const adjacent=i=>[i-1,i+1,i-GW,i+GW].some(j=>world.cell[j]===DUG&&world.walk[j]&&(world.fields.out[j]!==UNREACH||world.fields.r1[j]!==UNREACH));
  function register(cells,source){
    state();let added=0;
    for(const i of cells){if(!valid(i)||colony.fieldRescue.some(r=>r[0]===i))continue;
      if(colony.fieldRescue.length>=MAX_RESCUE)break;
      colony.fieldRescue.push([i,source,colony.time]);added++;
    }
    if(added){saveSoon();scanAt=0;}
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
      const t=k/count,x=start+dx*t,y=trailGround(x)+Math.sin(t*Math.PI*2)*Math.sin(t*Math.PI)*3;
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
  // Uma pincelada só pinta o trecho contínuo que o dedo realmente percorreu.
  // Desviar ou voltar também gasta feromônio, sem apagar o progresso já feito.
  function advanceTrace(q,from,to,physical,tol){
    if(!Number.isFinite(physical)||physical<=0||q.ink<=0)return false;
    const steps=Math.max(1,Math.ceil(physical/1.5)),step=physical/steps;
    let advanced=false;
    for(let k=1;k<=steps&&q.ink>0&&q.cursor<q.points.length-1;k++){
      const t=k/steps,w={x:lerp(from.x,to.x,t),y:lerp(from.y,to.y,t)},p=q.points[q.cursor];
      const limit=p.d+Math.max(3,step*2.4);
      let best=q.cursor,dist=Math.hypot(w.x-p.x,w.y-p.y);
      for(let i=q.cursor+1;i<q.points.length&&q.points[i].d<=limit;i++){
        const v=q.points[i],gap=Math.hypot(w.x-v.x,w.y-v.y);
        if(gap<dist){dist=gap;best=i;}
      }
      const progress=dist<=tol?q.points[best].d-p.d:0;
      const cost=progress>0?Math.max(step*.88,progress*.86):step*(dist>tol?1.3:.75);
      if(cost>q.ink){q.ink=0;break;}
      q.ink=Math.max(0,q.ink-cost);
      if(progress>0){q.cursor=best;advanced=true;}
    }
    return advanced;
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
    const budget=route.length*1.55;
    trace={...route,ref:r,cursor:0,ink:budget,budget,last:null,lastScreen:null,previousPause:S.paused,previousCam:{x:cam.x,y:cam.y,z:cam.z},colony,slot:SLOTS.current,started:false};
    S.paused=true;S.follow=null;S.waterFollow=null;S.eventCamera=null;S.zoomTarget=0;
    ensureTrailPanel();trailPanel.hidden=false;document.body.classList.add('field-trail-active');refreshTrace();
    $('fieldTrailHint').textContent='Comece na ponta da fumacinha branca.';
    return true;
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
    if(complete){recordEcoAchievement('manualTrailStrokes');audioInit();sfx('careReward');toast('<b>Trilha marcada!</b> As operárias podem aproveitar o caminho.','good',5,null,'leaf');}
    else {recordEcoAchievement('manualTrailIncomplete');const progress=Math.floor(q.points[q.cursor].d/q.length*100);toast(reason==='empty'?'<b>Feromônio esgotado</b> '+progress+'% do caminho ficou marcado. As operárias podem ter dificuldade para encontrar o alimento.':'<b>Caminho incompleto</b> As formigas podem ter dificuldade para seguir a trilha.','',7,null,'leaf');}
    saveSoon();
  }
  function mark(w,e){
    const q=trace;if(!q)return;
    const point=q.points[q.cursor],tol=clamp(31/Math.max(.1,scale()),5.5,23),screen={x:e.clientX,y:e.clientY};
    if(!q.lastScreen){
      if(Math.hypot(w.x-point.x,w.y-point.y)<=tol*1.25){
        q.last=w;q.lastScreen=screen;q.started=true;
        $('fieldTrailHint').textContent='Pinte a fumacinha. Evite desperdiçar o feromônio.';
      }
      return;
    }
    const previous=q.lastScreen,physical=Math.hypot(screen.x-previous.x,screen.y-previous.y)/Math.max(.1,scale());
    q.last=w;q.lastScreen=screen;
    if(physical<.12)return;
    // Reprojeta a posição anterior na câmera atual: a câmera não pinta nem gasta tinta.
    const from=toWorld(previous.x,previous.y);
    const advanced=advanceTrace(q,from,w,physical,tol);
    if(advanced&&performance.now()-(q.soundAt||-Infinity)>115){q.soundAt=performance.now();audioInit();sfx('careMatch');}
    refreshTrace();
    if(q.cursor===q.points.length-1){closeTrace(true);return;}
    if(q.ink<=0){closeTrace(true,true,'empty');return;}
    if(q.ink/q.budget<.22)$('fieldTrailHint').textContent='Pouco feromônio! Siga a fumacinha branca.';
  }
  function camera(dt){
    if(!trace||mode!=='trail')return false;
    if(trace.colony!==colony||trace.slot!==SLOTS.current||S.mode!=='play'||!$('modal').hidden){closeTrace(false);return false;}
    const p=trace.points[trace.cursor],ahead=trace.points[Math.min(trace.points.length-1,trace.cursor+10)];
    const z=clamp(Math.min(SW,SH)/(86*baseScale()),camZMin(),7),k=matchMedia('(prefers-reduced-motion: reduce)').matches?1:1-Math.exp(-dt*4);
    cam.z=lerp(cam.z,z,k);cam.x=lerp(cam.x,(p.x+ahead.x)/2,k);cam.y=lerp(cam.y,p.y,k);clampCam();return true;
  }
  function isTracing(){return !!trace&&mode==='trail';}
  function drawSpotlight(){
    if(!isTracing())return;
    const q=trace,p=q.points[q.cursor],center=toScreen(p.x,p.y),rad=Math.min(SW,SH)*.38;
    ctx.save();ctx.setTransform(DPR,0,0,DPR,0,0);
    const shade=ctx.createRadialGradient(center.x,center.y,rad*.68,center.x,center.y,rad*1.07);shade.addColorStop(0,'rgba(26,19,13,0)');shade.addColorStop(1,'rgba(26,19,13,.82)');ctx.fillStyle=shade;ctx.fillRect(0,0,SW,SH);
    const path=(from,to)=>{ctx.beginPath();for(let i=from;i<=to;i++){const a=toScreen(q.points[i].x,q.points[i].y);if(i===from)ctx.moveTo(a.x,a.y);else ctx.lineTo(a.x,a.y);}};
    const reach=Math.ceil(rad/Math.max(.1,scale())/1.5)+16,from=Math.max(0,q.cursor-reach),to=Math.min(q.points.length-1,q.cursor+reach);
    const width=clamp(Math.min(SW,SH)*.078,26,40);
    ctx.lineCap='round';ctx.lineJoin='round';
    const smoke=(a,b,pink)=>{
      if(b<=a)return;
      const color=pink?'rgba(240,145,197,':'rgba(255,250,242,';
      ctx.lineCap=pink?'butt':'round';ctx.shadowColor=color+'.35)';ctx.shadowBlur=10;
      ctx.lineWidth=width;ctx.strokeStyle=color+'.15)';path(a,b);ctx.stroke();
      ctx.shadowBlur=5;ctx.lineWidth=width*.72;ctx.strokeStyle=color+'.32)';path(a,b);ctx.stroke();
      ctx.shadowBlur=0;ctx.lineWidth=width*.40;ctx.strokeStyle=color+'.64)';path(a,b);ctx.stroke();
    };
    smoke(q.cursor,to,false);smoke(from,q.cursor,true);
    ctx.restore();
  }
  function rubble(w){
    const candidates=colony.fieldRescue.filter(r=>valid(r[0])&&adjacent(r[0])&&!stroke.has(r[0]));
    let best=null,dist=Math.max(CS*.85,10/scale());
    for(const r of candidates){const i=r[0],d=Math.hypot(w.x-(cx(i)*CS+CS/2),w.y-(cy(i)*CS+CS/2));if(d<=dist){best=r;dist=d;}}
    if(!best)return;
    const i=best[0];stroke.add(i);
    // Cada toque/varredura ajuda na escavação; usa a mesma dureza e progresso das operárias.
    world.prog[i]=Math.min(hardness(i),world.prog[i]+hardness(i)*.62);
    const x=cx(i)*CS+CS/2,y=cy(i)*CS+CS/2;addFx('dust',x,y,1);audioInit();sfx('dig');
    if(world.prog[i]>=hardness(i)){
      if(digCell(i)){
        colony.fieldRescue=colony.fieldRescue.filter(r=>r[0]!==i);
        recordEcoAchievement('manualRescueCells');addFx('sparkle',x,y,1);
        // Recalcula conectividade imediatamente para liberar o próximo torrão.
        rebuildFields();
        if(!colony.fieldRescue.some(r=>valid(r[0]))){
          recordEcoAchievement('manualRescueSessions');audioInit();sfx('careReward');ECO.log('o jogador ajudou a reabrir uma passagem obstruída');
          toast('Passagem desobstruída! As formigas podem continuar a trabalhar.','good',5,null,'dig');
          endMode();
        }
      }
    }
  }
  function endStroke(){
    if(mode==='trail'&&trace){trace.last=null;trace.lastScreen=null;}
    if(stroke.size&&mode==='rescue')saveSoon();
    pointer=null;last=null;stroke.clear();
  }
  function endMode(){if(trace){closeTrace(true);return;}endStroke();mode='';if(bar){bar.hidden=true;bar.style.display='none';}canvas.style.cursor='grab';}
  function action(e){
    if(!mode||S.mode!=='play'||S.restoreBusy||COLONY_CARE.isCleaning())return;
    if(!$('modal').hidden){if(pointer!==null)endStroke();return;}
    if(e.type==='pointerdown'){
      if(e.button!==0||pointer!==null){e.preventDefault();e.stopImmediatePropagation();return;}
      pointer=e.pointerId;last=null;stroke.clear();try{canvas.setPointerCapture(pointer);}catch{}
    }else if(e.pointerId!==pointer)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.type==='pointerup'||e.type==='pointercancel'||e.type==='lostpointercapture'){if(e.type==='pointerup'&&mode==='trail'&&trace)mark(toWorld(e.clientX,e.clientY),e);endStroke();return;}
    const w=toWorld(e.clientX,e.clientY);
    if(mode==='trail')mark(w,e);else if(mode==='rescue')rubble(w);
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
    if(!item||colony.founding||colony.rain>.35||colony.alarm>0||!Number.isFinite(item.x))return;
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
    if(item?.fieldEvent==='trail'){
      const r=colony.fieldTrailOffer;
      if(!Array.isArray(r)||item.ref!==r||r[1]<=colony.time||!foodAt(r[0]))return null;
      const x=r[0]*CS+CS/2;
      return {item,x,y:groundSmooth(x)-3,icon:'leaf',label:'Trilha de feromônios',priority:2};
    }
    if(item?.fieldEvent==='rescue'){
      const i=item.i;if(!colony.fieldRescue?.some(r=>r[0]===i)||!valid(i)||!adjacent(i))return null;
      return {item,x:cx(i)*CS+CS/2,y:cy(i)*CS+CS/2,icon:'dig',label:'Passagem obstruída',priority:3};
    }
    return null;
  }
  function markers(){
    const r=colony.fieldTrailOffer;
    if(Array.isArray(r)&&trailEvent?.ref!==r)trailEvent={fieldEvent:'trail',ref:r};
    const block=colony.fieldRescue?.find(r=>valid(r[0])&&adjacent(r[0]));
    if(block&&rescueEvent?.i!==block[0])rescueEvent={fieldEvent:'rescue',i:block[0]};
    return [marker(trailEvent),marker(rescueEvent)].filter(Boolean);
  }
  function activate(item){
    if(mode||S.mode!=='play'||!$('modal').hidden||COLONY_CARE.isCleaning()||!marker(item))return false;
    begin(item.fieldEvent,item);return !!mode;
  }
  function tap(w){
    if(mode)return false;
    const m=markers().find(m=>Math.hypot(w.x-m.x,w.y-m.y)<clamp(10/scale(),CS*.6,CS*1.4));
    return m?activate(m.item):false;
  }
  function tick(){
    if(S.mode!=='play'||S.restoreBusy||!S.loaded)return;
    state();const now=performance.now();if(now<scanAt)return;scanAt=now+1000;
    const delta=Math.max(0,colony.time-lastSimTime);lastSimTime=colony.time;const rows=colony.fieldTrail;for(let i=rows.length-1;i>=0;i--){const r=rows[i];if(colony.rain>.35)r[1]-=delta*colony.rain*1.5;if(r[1]<=colony.time){expiry[r[0]]=0;rows.splice(i,1);}else expiry[r[0]]=r[1];}
    const count=colony.fieldRescue.length;colony.fieldRescue=colony.fieldRescue.filter(r=>valid(r[0]));
    if(count!==colony.fieldRescue.length){saveSoon();if(mode==='rescue'&&!colony.fieldRescue.length)endMode();}
    if(!mode&&bar){bar.hidden=true;bar.style.display='none';}
    if(!S.paused&&!mode&&!COLONY_CARE.isCleaning()&&$('modal').hidden){const m=markers().find(m=>m.item.fieldEvent==='rescue');if(m&&colony.time>=(Number(colony.fieldRescueNoticeAt)||0)){colony.fieldRescueNoticeAt=colony.time+DAY*.65;toast('<b>Passagem obstruída</b>Ajude as escavadeiras a remover a terra.','alert',12,m.item,'dig');saveSoon();}}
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
    if(mode!=='rescue'){
      for(const m of markers()){if(m.x<V.x0||m.x>V.x1||m.y<V.y0||m.y>V.y1)continue;ctx.save();ctx.strokeStyle='#f7dd9d';ctx.fillStyle='rgba(126,82,42,.28)';ctx.lineWidth=1/scale();ctx.setLineDash([3/scale(),3/scale()]);ctx.beginPath();ctx.arc(m.x,m.y,Math.max(CS*.55,8/scale()),0,TAU);ctx.fill();ctx.stroke();ctx.restore();}
      return;
    }
    ctx.save();ctx.lineWidth=.9;ctx.lineCap='round';
    for(const r of colony.fieldRescue||[]){const i=r[0];if(!valid(i))continue;const x=cx(i)*CS+CS/2,y=cy(i)*CS+CS/2;if(x<V.x0-CS||x>V.x1+CS||y<V.y0-CS||y>V.y1+CS)continue;
      const can=adjacent(i);ctx.fillStyle=can?'rgba(239,208,141,.38)':'rgba(239,208,141,.12)';ctx.strokeStyle=can?'#f6d28d':'#ad875c';
      ctx.beginPath();ctx.arc(x,y,CS*.49,0,TAU);ctx.fill();ctx.stroke();
      const prog=Math.min(1,world.prog[i]/hardness(i));if(prog>0){ctx.strokeStyle='#fff3d0';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(x,y,CS*.39,-Math.PI/2,-Math.PI/2+TAU*prog);ctx.stroke();ctx.lineWidth=.9;}
    }ctx.restore();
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
  return {register,bias,foundFood,marker,markers,activate,tap,camera,isTracing,isActive:()=>!!mode,drawSpotlight};
})();
