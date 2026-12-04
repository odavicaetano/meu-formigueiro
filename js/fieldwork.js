'use strict';
// Interações de campo: orienta forrageamento e ajuda nas obstruções reais.
// Não cria alimento, não teletransporta formigas, não altera castas ou tempos biológicos.
const COLONY_FIELDWORK=(()=>{
  let mode='',pointer=null,last=null,stroke=new Set(),owner=null,slot=null,bar=null,scanAt=0,trailEvent=null,rescueEvent=null;
  const TTL=DAY*.65,MAX_RESCUE=24,expiry=new Float64Array(GW);let lastSimTime=0;
  function state(){
    if(!Array.isArray(colony.fieldTrail))colony.fieldTrail=[];
    if(!Array.isArray(colony.fieldRescue))colony.fieldRescue=[];
    if(owner!==colony.fieldTrail||slot!==SLOTS.current){
      owner=colony.fieldTrail;slot=SLOTS.current;mode='';pointer=null;last=null;stroke.clear();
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
  function mark(w){
    const x=Math.floor(w.x/CS),r=colony.fieldTrailOffer;if(x<1||x>=GW-1||!Array.isArray(r)||x<Math.min(r[0],r[2])-3||x>Math.max(r[0],r[2])+3)return;
    if(Math.abs(w.y-groundSmooth(w.x))>Math.max(12,18/scale())){last=null;return;}
    if(!isSolidT(world.cell[idx(x,world.top[x])])){last=null;return;}
    const from=last===null?x:last;
    // Não preenche saltos de câmera ou gestos muito longos.
    const a=Math.abs(x-from)>35?x:from;
    for(let j=Math.min(a,x);j<=Math.max(a,x);j++){
      if(!isSolidT(world.cell[idx(j,world.top[j])]))continue;
      const row=colony.fieldTrail.find(r=>r[0]===j);
      if(row)row[1]=colony.time+TTL;else colony.fieldTrail.push([j,colony.time+TTL]);
      expiry[j]=colony.time+TTL;stroke.add(j);
    }
    last=x;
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
  function routeComplete(r){const a=Math.min(r[0],r[2]),b=Math.max(r[0],r[2]);if(expiry[a]<=colony.time||expiry[b]<=colony.time)return false;let n=0,marked=0;for(let j=a;j<=b;j++){if(!isSolidT(world.cell[idx(j,world.top[j])]))continue;n++;if(expiry[j]>colony.time)marked++;}return n>0&&marked/n>=.8;}
  function endStroke(){
    if(stroke.size&&mode==='trail'){const r=colony.fieldTrailOffer;if(Array.isArray(r)&&routeComplete(r)){recordEcoAchievement('manualTrailStrokes');audioInit();sfx('careReward');colony.fieldTrailOffer=null;toast('Trilha marcada! As operárias podem aproveitar o caminho.','good',5,null,'leaf');mode='';canvas.style.cursor='grab';if(bar){bar.hidden=true;bar.style.display='none';}}saveSoon();}
    if(stroke.size&&mode==='rescue')saveSoon();
    pointer=null;last=null;stroke.clear();
  }
  function endMode(){endStroke();mode='';if(bar){bar.hidden=true;bar.style.display='none';}canvas.style.cursor='grab';}
  function action(e){
    if(!mode||S.mode!=='play'||S.restoreBusy||COLONY_CARE.isCleaning())return;
    if(!$('modal').hidden){if(pointer!==null)endStroke();return;}
    if(e.type==='pointerdown'){
      if(e.button!==0||pointer!==null){e.preventDefault();e.stopImmediatePropagation();return;}
      pointer=e.pointerId;last=null;stroke.clear();canvas.setPointerCapture(pointer);
    }else if(e.pointerId!==pointer)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.type==='pointerup'||e.type==='pointercancel'||e.type==='lostpointercapture'){endStroke();return;}
    const w=toWorld(e.clientX,e.clientY);
    if(mode==='trail')mark(w);else if(mode==='rescue')rubble(w);
  }
  for(const event of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,action,true);
  function ensureBar(){
    if(bar)return;
    bar=document.createElement('button');bar.type='button';bar.id='fieldworkFinish';bar.className='card';
    bar.style.cssText='display:none;align-items:center;gap:8px;padding:8px 12px;font:inherit;font-size:12px;color:var(--ink);background:var(--paper-solid);border:1.5px solid var(--line);border-radius:13px;max-width:100%;text-align:left';
    bar.hidden=true;bar.onclick=()=>{endMode();bar.style.display='none';selectTool('hand');audioInit();sfx('click');};
    document.querySelector('.bottom-center').append(bar);
  }
  function begin(kind){
    state();closeModal();selectTool('hand');hideInspect();S.follow=null;clearEventFocus();S.zoomTarget=0;S.eventCamera=null;
    mode=kind;ensureBar();bar.hidden=false;bar.style.display='inline-flex';
    bar.innerHTML=(kind==='trail'?statSvg('leaf'):svg('dig'))+'<span><b>'+(kind==='trail'?'Trilha de feromônios':'Operação de resgate')+'</b><br><small>'+(kind==='trail'?'Ligue a entrada à fonte de alimento pelo chão':'Esfregue os torrões marcados')+' · toque aqui para sair</small></span>';
    bar.querySelector('svg').style.cssText='width:22px;height:22px;flex:none';
    if(kind==='trail'){const r=colony.fieldTrailOffer;if(!Array.isArray(r)){endMode();return;}const x=(r[0]+r[2])/2*CS;S.eventCamera={x,y:groundSmooth(x),z:Math.max(camZMin(),Math.min(cam.z,SW/(Math.abs(r[0]-r[2])*CS*1.3*baseScale())))};}
    if(kind==='rescue'){
      const r=colony.fieldRescue.find(r=>valid(r[0])&&adjacent(r[0]))||colony.fieldRescue.find(r=>valid(r[0]));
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
    if(S.mode!=='play'||!$('modal').hidden||COLONY_CARE.isCleaning()||!marker(item))return false;
    begin(item.fieldEvent);return true;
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
    if(mode==='trail'&&!marker(trailEvent))endMode();
  }
  function draw(V){
    if(S.mode!=='play')return;
    const rows=colony.fieldTrail;if(Array.isArray(rows)&&rows.length){
      ctx.save();ctx.lineCap='round';ctx.lineWidth=1.8;
      for(const r of rows){const x=r[0],px=x*CS;if(r[1]<=colony.time||px<V.x0-CS||px>V.x1||!isSolidT(world.cell[idx(x,world.top[x])]))continue;
        const y=groundSmooth(px+CS/2)+.8;if(y<V.y0||y>V.y1)continue;
        ctx.strokeStyle='rgba(255,120,200,'+Math.min(.9,.25+.65*(r[1]-colony.time)/TTL)+')';
        ctx.beginPath();ctx.moveTo(px+2,groundSmooth(px+2)+.8);ctx.lineTo(px+CS-2,groundSmooth(px+CS-2)+.8);ctx.stroke();
      }ctx.restore();
    }
    if(mode==='trail'){const r=colony.fieldTrailOffer;if(Array.isArray(r)){ctx.save();ctx.strokeStyle='rgba(255,228,171,.75)';ctx.lineWidth=1.1/scale();ctx.setLineDash([4/scale(),5/scale()]);ctx.beginPath();for(let j=Math.min(r[0],r[2]);j<=Math.max(r[0],r[2]);j++){const x=j*CS+CS/2,y=groundSmooth(x)-3;if(j===Math.min(r[0],r[2]))ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();ctx.restore();}}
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
  return {register,bias,foundFood,marker,markers,activate,tap};
})();
