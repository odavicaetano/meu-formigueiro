'use strict';
// Interações de campo: orienta forrageamento e ajuda nas obstruções reais.
// Não cria alimento, não teletransporta formigas, não altera castas ou tempos biológicos.
const COLONY_FIELDWORK=(()=>{
  let mode='',pointer=null,last=null,stroke=new Set(),owner=null,slot=null,bar=null,scanAt=0;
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
    if(added){saveSoon();refreshMenuNotices();}
  }
  function bias(x){
    // Somente na seleção de um recurso real e acessível. A IA mantém todas as demais regras.
    if(owner!==colony.fieldTrail||!Number.isFinite(x))return 1;
    let strength=0;const center=Math.round(x);
    for(let j=Math.max(1,center-3);j<=Math.min(GW-2,center+3);j++){if(expiry[j]<=colony.time)continue;strength=Math.max(strength,Math.min(1,(expiry[j]-colony.time)/TTL)*(1-Math.abs(j-x)/4));}
    return 1+.9*strength;
  }
  function mark(w){
    const x=Math.floor(w.x/CS);if(x<1||x>=GW-1)return;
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
  function endStroke(){
    if(stroke.size&&mode==='trail'){recordEcoAchievement('manualTrailStrokes');audioInit();sfx('careReward');saveSoon();}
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
    bar.innerHTML=(kind==='trail'?statSvg('leaf'):svg('dig'))+'<span><b>'+(kind==='trail'?'Trilha de feromônios':'Operação de resgate')+'</b><br><small>'+(kind==='trail'?'Arraste junto ao chão':'Esfregue os torrões marcados')+' · toque aqui para sair</small></span>';
    bar.querySelector('svg').style.cssText='width:22px;height:22px;flex:none';
    if(kind==='rescue'){
      const r=colony.fieldRescue.find(r=>valid(r[0])&&adjacent(r[0]))||colony.fieldRescue.find(r=>valid(r[0]));
      if(!r){endMode();return;}
      S.eventCamera={x:cx(r[0])*CS+CS/2,y:cy(r[0])*CS+CS/2,z:Math.max(cam.z,Math.min(4,2.8))};
    }
    canvas.style.cursor='crosshair';
  }
  function open(){
    state();const count=colony.fieldRescue.filter(r=>valid(r[0])).length;
    openModal('<div class="achievement-heading"><span class="achievement-badge">'+svg('objectives')+'</span><div><h2>Ajude a colônia</h2><p class="small-note">Pequenas ações, grandes diferenças.</p></div></div><div class="achievement-gallery"><div class="achievement-entry"><span class="achievement-badge">'+statSvg('leaf')+'</span><div class="achievement-copy"><b>Trilha de feromônios</b><span>Desenhe perto do solo para indicar uma fonte de alimento. A marca desaparece com o tempo; as cortadeiras ainda escolhem rotas seguras.</span><div class="actions"><button id="fieldTrailStart">Desenhar trilha</button><button id="fieldTrailClear">Apagar trilhas</button></div></div></div><div class="achievement-entry"><span class="achievement-badge">'+svg('dig')+'</span><div class="achievement-copy"><b>Operação de resgate</b><span>'+(count?count+' torrão(ões) aguardando ajuda. Esfregue a terra para reabrir as passagens.':'Nenhuma obstrução registrada. Aparece após desmoronamentos ou a passagem de minhocas.')+'</span><div class="actions"><button id="fieldRescueStart" '+(count?'':'disabled')+'>Ajudar no resgate</button></div></div></div></div><div class="actions"><button class="primary" id="mClose">Fechar</button></div>',()=>{
      $('mClose').onclick=closeModal;$('fieldTrailStart').onclick=()=>begin('trail');
      $('fieldTrailClear').onclick=()=>{colony.fieldTrail.length=0;expiry.fill(0);saveSoon();open();};
      $('fieldRescueStart').onclick=()=>begin('rescue');
    });
  }
  function menu(){
    let b=$('quickMenu').querySelector('[data-q="fieldwork"]');
    if(!b){const anchor=$('quickMenu').querySelector('[data-q="history"]')||$('quickMenu').querySelector('[data-q="diary"]');if(!anchor)return;
      b=document.createElement('button');b.type='button';b.dataset.q='fieldwork';b.setAttribute('role','menuitem');
      b.innerHTML=svg('objectives')+'<span><b>Ajude a colônia</b><small>Trilhas e resgates</small></span><i class="menu-notice-dot" hidden aria-hidden="true"></i>';
      b.onclick=()=>{endMode();closeQuickMenu();audioInit();sfx('click');open();};anchor.after(b);}
    const active=S.mode==='play'&&Array.isArray(colony.fieldRescue)&&colony.fieldRescue.some(r=>valid(r[0]));
    b.classList.toggle('menu-item-alert',active);b.querySelector('i').hidden=!active;
    if(active){$('btnMenu').classList.add('menu-alert');$('btnMenu').setAttribute('aria-label','Abrir menu: novidades na colônia');$('btnMenu').title='Menu · novidades na colônia';}
  }
  function tick(){
    if(S.mode!=='play'||S.restoreBusy||!S.loaded)return;
    state();const now=performance.now();if(now<scanAt)return;scanAt=now+1000;
    const delta=Math.max(0,colony.time-lastSimTime);lastSimTime=colony.time;const rows=colony.fieldTrail;for(let i=rows.length-1;i>=0;i--){const r=rows[i];if(colony.rain>.35)r[1]-=delta*colony.rain*1.5;if(r[1]<=colony.time){expiry[r[0]]=0;rows.splice(i,1);}else expiry[r[0]]=r[1];}
    const count=colony.fieldRescue.length;colony.fieldRescue=colony.fieldRescue.filter(r=>valid(r[0]));
    if(count!==colony.fieldRescue.length){saveSoon();if(mode==='rescue'&&!colony.fieldRescue.length)endMode();}
    if(!mode&&bar){bar.hidden=true;bar.style.display='none';}
    menu();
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
    if(mode!=='rescue')return;
    ctx.save();ctx.lineWidth=.9;ctx.lineCap='round';
    for(const r of colony.fieldRescue||[]){const i=r[0];if(!valid(i))continue;const x=cx(i)*CS+CS/2,y=cy(i)*CS+CS/2;if(x<V.x0-CS||x>V.x1+CS||y<V.y0-CS||y>V.y1+CS)continue;
      const can=adjacent(i);ctx.fillStyle=can?'rgba(239,208,141,.38)':'rgba(239,208,141,.12)';ctx.strokeStyle=can?'#f6d28d':'#ad875c';
      ctx.beginPath();ctx.arc(x,y,CS*.49,0,TAU);ctx.fill();ctx.stroke();
      const prog=Math.min(1,world.prog[i]/hardness(i));if(prog>0){ctx.strokeStyle='#fff3d0';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(x,y,CS*.39,-Math.PI/2,-Math.PI/2+TAU*prog);ctx.stroke();ctx.lineWidth=.9;}
    }ctx.restore();
  }
  const origTool=selectTool;selectTool=function(id){endMode();return origTool(id);};
  const origHUD=updateHUD;updateHUD=function(){tick();return origHUD();};
  const origNotice=refreshMenuNotices;refreshMenuNotices=function(){origNotice();menu();};
  const origTrail=drawTrail;drawTrail=function(V){origTrail(V);draw(V);};
  const origGo=goMenu;goMenu=function(){endMode();return origGo();};
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&mode)endMode();});
  GOALS.push(
    {id:'manual_trail_first',title:'Uma trilha para as operárias',category:'Cooperação',text:'Desenhe uma <b>trilha de feromônios</b> perto da superfície.',check:()=>Number(colony.stats?.manualTrailStrokes||0)>=1,prog:()=>Math.min(1,Number(colony.stats?.manualTrailStrokes||0))+'/1 trilha',bonus:false},
    {id:'manual_rescue_first',title:'Passagem reaberta',category:'Cooperação',text:'Ajude a remover <b>terra de uma obstrução natural</b>.',check:()=>Number(colony.stats?.manualRescueCells||0)>=1,prog:()=>Math.min(1,Number(colony.stats?.manualRescueCells||0))+'/1 torrão',bonus:false}
  );
  menu();
  return {register,bias};
})();
