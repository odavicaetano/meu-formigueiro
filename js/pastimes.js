'use strict';
// Passatempos isolados do estado e da economia do formigueiro.
const PASTIMES=(()=>{
  const W=480,H=300,reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const icons={
    games:'<path d="M4 18 6 9a4 4 0 0 1 4-3h4a4 4 0 0 1 4 3l2 9c.5 2-1.5 3-3 1l-3-3h-4l-3 3c-1.5 2-3.5 1-3-1Z"/><path d="M8 9v6M5 12h6M16 10h.01M18 13h.01"/>',
    leaf:'<path d="M4 20C1 9 10 3 21 3c0 11-6 20-17 17ZM4 20 17 7M9 15V9m4 2h5"/>',
    dig:'<path d="m14 3 7 7M17.5 6.5 8 16M4 13l7 7M4 13 2 20l2 2 7-2"/>',
    back:'<path d="m14 6-6 6 6 6"/>',reset:'<path d="M4 11a8 8 0 1 1 2 7M4 4v7h7"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>'
  };
  const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[k]+'</svg>';
  let root,stage,g,base,mask,layer,mode='',open=false,previousPause=false,previousFocus=null,raf=0,last=0,elapsed=0,down=false,pointer=null,prev=null,keyboard=false,ant={x:240,y:150,h:0},particles=[],pieces=[],treasures=[],count=0,soundAt=0,variant=0;
  let source=null,initialArea=0,detachedArea=0,detachAt=0,chipAt=0,removedArea=0,gardenCloseTimer=0;
  const config={
    leaf:{title:'Cortadeira',desc:'Toque ou deslize sobre a folha para recortar. Termine quando quiser.',button:'Nova folha',unit:'fragmentos'},
    dig:{title:'Pequena escavadora',desc:'Deslize sobre a terra para encontrar sementes, raízes e pedras.',button:'Novo terreno',unit:'descobertas'}
  };
  const canvas=()=>makeCanvas(W,H);
  const rand=(i,salt=0)=>hash1(i*7919+salt*131+variant*17389);
  function build(){
    if(root)return;
    root=document.createElement('section');root.id='pastimes';root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Passatempos');
    root.innerHTML='<div class="past-shell"><header class="past-head"><button class="past-round" data-past="back" aria-label="Voltar">'+icon('back')+'</button><div><h2>Passatempos</h2><p>Um momento no seu ritmo</p></div><button class="past-round cozy-close" data-past="close" aria-label="Fechar">'+icon('close')+'</button></header><div class="past-home"><p>Escolha uma atividade. Não há limite de tempo.</p><div class="past-grid"><button data-past="leaf" class="past-choice"><canvas data-preview="leaf" width="240" height="150" aria-hidden="true"></canvas><span><b>Cortadeira</b><small>Recorte folhas livremente</small></span>'+icon('back')+'</button><button data-past="dig" class="past-choice"><canvas data-preview="dig" width="240" height="150" aria-hidden="true"></canvas><span><b>Pequena escavadora</b><small>Descubra o que a terra esconde</small></span>'+icon('back')+'</button></div><small class="past-note">O formigueiro fica em pausa enquanto você brinca. Nenhum recurso ou progresso é alterado.</small></div><div class="past-play" hidden><p class="past-help"></p><canvas class="past-canvas" width="'+W+'" height="'+H+'" tabindex="0" aria-label="Área de jogo. Arraste para jogar ou use as setas e espaço para agir."></canvas><footer class="past-tools"><span class="past-count" role="status" aria-live="polite"></span><button data-past="finish" hidden>Concluir corte</button><button data-past="reset">'+icon('reset')+'<span></span></button></footer><small class="past-note">Use o dedo, o mouse ou as setas e a barra de espaço. Não há limite de tempo.</small></div></div>';
    document.body.appendChild(root);stage=root.querySelector('.past-canvas');g=stage.getContext('2d');
    root.addEventListener('click',e=>{const button=e.target.closest('[data-past]');if(!button)return;const action=button.dataset.past;audioInit();sfx('click');if(action==='close'||action==='finish')close();else if(action==='back')source?close():home();else if(action==='reset')reset();else select(action);});
    stage.addEventListener('pointerdown',e=>{if(!open||!mode||pointer!==null||e.button>0||gardenCloseTimer)return;e.preventDefault();audioInit();pointer=e.pointerId;try{stage.setPointerCapture(pointer);}catch{}down=true;keyboard=false;prev=point(e);stroke(prev,prev);});
    stage.addEventListener('pointermove',e=>{if(pointer!==e.pointerId||!down)return;const p=point(e);stroke(prev,p);prev=p;});
    const end=e=>{if(pointer!==e.pointerId)return;if(e.type==='pointerup'&&prev){const p=point(e);stroke(prev,p);}down=false;pointer=null;prev=null;if(mode==='leaf'){detach();measureCut();if(e.type==='pointerup')finishGardenGesture();}};
    stage.addEventListener('pointerup',end);stage.addEventListener('pointercancel',end);stage.addEventListener('lostpointercapture',end);
    stage.addEventListener('keydown',e=>{if(!mode)return;const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!dir&&e.code!=='Space')return;e.preventDefault();e.stopPropagation();keyboard=true;if(dir){const p={x:clamp(ant.x+dir[0]*7,0,W),y:clamp(ant.y+dir[1]*7,0,H)};if(down)stroke(ant,p);else{ant.h=Math.atan2(dir[1],dir[0]);ant.x=p.x;ant.y=p.y;}}else if(!down){audioInit();down=true;stroke(ant,ant);}});
    stage.addEventListener('keyup',e=>{if(e.code==='Space'){e.preventDefault();e.stopPropagation();down=false;if(mode==='leaf'){detach();measureCut();finishGardenGesture();}}});
    stage.addEventListener('blur',()=>{if(keyboard&&down){down=false;if(mode==='leaf')detach();}});
    window.addEventListener('keydown',e=>{if(!open)return;if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();source?close():mode?home():close();}else if(e.key==='Tab'){const a=[...root.querySelectorAll('button,canvas[tabindex]')].filter(x=>x.getClientRects().length);if(a.length&&((e.shiftKey&&document.activeElement===a[0])||(!e.shiftKey&&document.activeElement===a[a.length-1]))){e.preventDefault();a[e.shiftKey?a.length-1:0].focus();}}else if(e.target!==stage&&[' ','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.stopImmediatePropagation();}},true);
  }
  function paintLeaf(cv){
    const q=cv.getContext('2d');q.clearRect(0,0,W,H);q.save();q.translate(46,150);
    const length=388,width=source?clamp(length*source.leaf.wid*.5/Math.max(1,source.leaf.len),55,166):164;
    const color=source?.color||'#7b9a50';
    leafShape(q,length,width,source?1-source.hp:0);const grad=q.createLinearGradient(0,-115,180,110);grad.addColorStop(0,mixHex(color,'#fff1cd',.24));grad.addColorStop(.5,color);grad.addColorStop(1,mixHex(color,'#302a20',.32));q.fillStyle=grad;q.fill();q.clip();
    for(let i=0;i<2500;i++){q.fillStyle=rand(i,1)>.5?'rgba(235,242,183,.12)':'rgba(32,69,24,.13)';ellipse(q,rand(i,2)*length,(rand(i,3)-.5)*230,1+rand(i,4)*5,.5+rand(i,5)*2,rand(i,6)*TAU);q.fill();}
    q.strokeStyle=source?.leaf.petal?'rgba(255,237,227,.30)':'rgba(233,240,186,.56)';q.lineWidth=2.2;q.beginPath();q.moveTo(0,0);q.quadraticCurveTo(length*.48,-5,length,0);q.stroke();
    for(let i=1;i<=(source?.leaf.petal?4:9);i++)for(const side of [-1,1]){const x=i*length/10;q.lineWidth=1.3;q.beginPath();q.moveTo(x,0);q.quadraticCurveTo(x+23,side*42,x+65,side*(85-Math.abs(i-5)*8));q.stroke();q.lineWidth=.7;for(let j=1;j<3;j++){q.beginPath();q.moveTo(x+j*20,side*j*24);q.lineTo(x+j*20-12,side*(j*24+16));q.stroke();}}
    q.restore();
  }
  function soil(cv){
    const q=cv.getContext('2d'),gr=q.createLinearGradient(0,0,0,H);gr.addColorStop(0,rgb(soilColorAt(30)));gr.addColorStop(.45,rgb(soilColorAt(220)));gr.addColorStop(1,rgb(soilColorAt(450)));q.fillStyle=gr;q.fillRect(0,0,W,H);
    for(let i=0;i<4800;i++){const x=rand(i,1)*W,y=rand(i,2)*H;q.fillStyle=rand(i,3)>.5?'rgba(247,215,173,.15)':'rgba(56,28,12,.15)';ellipse(q,x,y,.5+rand(i,4)*5,.5+rand(i,5)*1.6,rand(i,6)*.5);q.fill();}
    for(let i=0;i<34;i++){const x=rand(i,8)*W,y=rand(i,9)*H;q.fillStyle='#896044';ellipse(q,x+1,y+1,3+rand(i,10)*4,2+rand(i,11)*3);q.fill();q.fillStyle='#c8a178';ellipse(q,x,y,3+rand(i,10)*4,2+rand(i,11)*3);q.fill();}
  }
  function preview(){
    for(const cv of root.querySelectorAll('[data-preview]')){
      const art=canvas(),q=cv.getContext('2d');if(cv.dataset.preview==='leaf')paintLeaf(art);else soil(art);
      q.fillStyle=cv.dataset.preview==='leaf'?'#eee3c5':'#785238';q.fillRect(0,0,240,150);q.drawImage(art,0,0,240,150);
      if(cv.dataset.preview==='leaf')drawAnt(q,135,78,.3,2.1,0,false,null,'worker',0,{});
      else{q.fillStyle='#513322';ellipse(q,115,80,39,20,-.25);q.fill();drawAnt(q,127,84,0,2,0,false,null,'worker',0,{});}
    }
  }
  function show(){if(isObservationMode()||open)return;build();previousFocus=document.activeElement;previousPause=S.paused;if(S.mode==='play'){S.paused=true;closeQuickMenu();closeHudStat(false);}root.hidden=false;open=true;home();root.querySelector('[data-past="close"]').focus({preventScroll:true});}
  function home(){mode='';down=false;pointer=null;cancelAnimationFrame(raf);root.querySelector('.past-home').hidden=false;root.querySelector('.past-play').hidden=true;root.querySelector('[data-past="back"]').style.visibility='hidden';root.querySelector('h2').textContent='Passatempos';preview();surgir([root.querySelector('.past-home')]);root.querySelector('[data-past="leaf"]').focus({preventScroll:true});}
  function close(){if(!open)return;clearTimeout(gardenCloseTimer);gardenCloseTimer=0;if(source){try{if(mode==='leaf')detach();applyCut();}catch(err){console.warn('Cuidado de folha:',err);toast('Não foi possível aplicar este corte. Tente outra folha.','',4);}finally{source=null;}}open=false;mode='';down=false;pointer=null;cancelAnimationFrame(raf);root.hidden=true;if(S.mode==='play')S.paused=previousPause;if(previousFocus?.isConnected&&previousFocus.getClientRects().length)previousFocus.focus({preventScroll:true});else if(S.mode==='play')$('btnMenu').focus({preventScroll:true});}
  function cut(plant,leaf){if(open||S.mode!=='play'||!ECO.cuttableLeaf(plant,leaf))return;build();source={plant,leaf,hp:leaf.hp,color:plantLeafDisplayColor(leaf)};previousFocus=document.activeElement;previousPause=S.paused;S.paused=true;closeQuickMenu();closeHudStat(false);root.hidden=false;open=true;select('leaf');root.querySelector('h2').textContent=leaf.petal?'Recortar pétala':'Recortar folha';root.querySelector('[data-past="back"]').style.visibility='hidden';root.querySelector('[data-past="reset"]').hidden=true;root.querySelector('.past-play .past-note').textContent='Ao sair, os pedaços ficam no chão para as formigas recolherem.';}
  function cutPile(pile){if(open||S.mode!=='play'||!COLONY_CARE.leafPile(pile))return;build();const k=Math.max(0,pile.n-1),color=pile.col||seasonalLeafColor(LEAF_COLS[k%LEAF_COLS.length],pile.x*13+k);source={pile,leaf:{petal:pile.kind==='petala',wid:9,len:11},hp:1,color};previousFocus=document.activeElement;previousPause=S.paused;S.paused=true;closeQuickMenu();closeHudStat(false);root.hidden=false;open=true;select('leaf');root.querySelector('h2').textContent='Recortar folha avulsa';root.querySelector('[data-past="back"]').style.visibility='hidden';root.querySelector('[data-past="reset"]').hidden=true;root.querySelector('.past-play .past-note').textContent='Os pedaços facilitam a coleta. A quantidade de alimento continua igual.';}
  function finishGardenGesture(){
    if(!source?.garden||gardenCloseTimer||removedArea/Math.max(1,initialArea)<.008)return;
    const current=source;gardenCloseTimer=setTimeout(()=>{gardenCloseTimer=0;if(open&&source===current)close();},reduce()?0:450);
  }
  function cutGarden(a){
    if(open||S.mode!=='play'||!$('modal').hidden||COLONY_CARE.isCleaning()||!COLONY_CARE.canCutGarden(a))return false;
    const b=a.ref,item=gardenSubstrateLayout().find(p=>p.ref===b);
    if(item){
      const pos=substratePosition(item.i,item.seed);
      S.follow=null;S.zoomTarget=0;clearEventFocus();
      S.eventCamera={x:pos.x,y:pos.y,z:Math.max(camZMin(),Math.min(4,Math.max(cam.z,3.5)))};
    }
    build();source={garden:a,owner:colony,leaf:{petal:b[6]==='petal',wid:9,len:11},hp:clamp(b[1]/2.4,.05,1),color:b[4]||'#77944d'};
    previousFocus=document.activeElement;previousPause=S.paused;S.paused=true;closeQuickMenu();closeHudStat(false);
    root.hidden=false;open=true;select('leaf');
    root.querySelector('h2').textContent=b[6]==='petal'?'Recortar pétala do jardim':'Recortar folha do jardim';
    root.querySelector('.past-help').textContent='Deslize sobre a folha. Solte o dedo para preparar os pedaços.';
    root.querySelector('[data-past="back"]').style.visibility='hidden';
    root.querySelector('[data-past="reset"]').hidden=true;
    root.querySelector('[data-past="finish"]').hidden=true;
    root.querySelector('.past-play .past-note').textContent='Os pedaços ficam no jardim. A quantidade de alimento continua igual.';
    return true;
  }
  function select(id){if(!config[id])return;mode=id;root.querySelector('.past-home').hidden=true;root.querySelector('.past-play').hidden=false;root.querySelector('[data-past="back"]').style.visibility='visible';root.querySelector('h2').textContent=config[id].title;root.querySelector('.past-help').textContent=config[id].desc;root.querySelector('[data-past="reset"]').hidden=!!source;root.querySelector('[data-past="finish"]').hidden=!source;root.querySelector('[data-past="reset"] span').textContent=config[id].button;root.querySelector('.past-play .past-note').textContent='Use o dedo, o mouse ou as setas e a barra de espaço. Não há limite de tempo.';reset();surgir([root.querySelector('.past-play')]);stage.focus({preventScroll:true});}
  function reset(){
    down=false;pointer=null;prev=null;count=0;elapsed=0;initialArea=0;detachedArea=0;removedArea=0;chipAt=0;variant++;particles=[];pieces=[];treasures=[];base=canvas();mask=canvas();layer=canvas();ant={x:mode==='leaf'?100:240,y:mode==='leaf'?150:80,h:0};
    const q=mask.getContext('2d',{willReadFrequently:true});if(mode==='leaf'){paintLeaf(base);q.drawImage(base,0,0);if(source){const d=q.getImageData(0,0,W,H).data;for(let i=3;i<d.length;i+=4)if(d[i]>=100)initialArea++;}}else{soil(base);q.fillRect(0,0,W,H);for(let i=0;i<12;i++)treasures.push({x:34+rand(i,40)*(W-68),y:35+rand(i,41)*(H-70),kind:i%3,found:false});}
    updateCount();cancelAnimationFrame(raf);last=performance.now();raf=requestAnimationFrame(tick);
  }
  function updateCount(){root.querySelector('.past-count').textContent=source?Math.round(clamp(removedArea/Math.max(1,initialArea),0,1)*100)+'% recortado':count+' '+config[mode].unit;root.querySelector('[data-past="finish"]').disabled=!!source&&removedArea/Math.max(1,initialArea)<.008;}
  function measureCut(){if(!source||!initialArea)return;const data=mask.getContext('2d').getImageData(0,0,W,H).data;let area=0;for(let k=3;k<data.length;k+=4)if(data[k]>=100)area++;removedArea=Math.max(0,initialArea-area);updateCount();}
  function point(e){const r=stage.getBoundingClientRect(),w=stage.clientWidth,h=stage.clientHeight,scale=Math.min(w/W,h/H);return {x:clamp((e.clientX-r.left-stage.clientLeft-(w-W*scale)/2)/scale,0,W),y:clamp((e.clientY-r.top-stage.clientTop-(h-H*scale)/2)/scale,0,H)};}
  function stroke(a,b){
    const q=mask.getContext('2d',{willReadFrequently:true}),radius=mode==='leaf'?10:12;
    if(Math.hypot(b.x-a.x,b.y-a.y)>.1)ant.h=Math.atan2(b.y-a.y,b.x-a.x);
    ant.x=b.x;ant.y=b.y;
    const over=mode!=='leaf'||q.getImageData(clamp(Math.floor(b.x),0,W-1),clamp(Math.floor(b.y),0,H-1),1,1).data[3]>60;
    q.save();q.globalCompositeOperation='destination-out';q.lineCap='round';q.lineJoin='round';q.lineWidth=radius*2;q.beginPath();q.moveTo(a.x,a.y);q.lineTo(b.x,b.y);q.stroke();q.beginPath();q.arc(b.x,b.y,radius,0,TAU);q.fill();q.restore();
    if(mode==='dig'){const dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;for(const o of treasures){const t=len?clamp(((o.x-a.x)*dx+(o.y-a.y)*dy)/len,0,1):0;if(!o.found&&Math.hypot(o.x-a.x-t*dx,o.y-a.y-t*dy)<radius){o.found=true;count++;updateCount();audioInit();if(count===treasures.length)sfx('gameWin');else sfx('journeySeed',count-1);}}}
    if(over&&!reduce()&&particles.length<100)for(let i=0;i<3;i++)particles.push({x:b.x,y:b.y,vx:rr(-20,20),vy:rr(-35,-8),life:rr(.3,.7),s:rr(.7,2.2)});
    const now=performance.now();if(mode==='leaf'&&now-chipAt>85){chipAt=now;chip(b.x,b.y);}if(over&&now-soundAt>85){sfx(mode==='leaf'?'careChew':'dig');soundAt=now;}if(mode==='leaf'&&now-detachAt>150){detachAt=now;detach();measureCut();}
  }
  function chip(x,y){
    const q=mask.getContext('2d',{willReadFrequently:true}),r=19,x0=Math.max(0,Math.floor(x-r)),y0=Math.max(0,Math.floor(y-r)),w=Math.min(W-x0,2*r+1),h=Math.min(H-y0,2*r+1);
    if(w<=0||h<=0)return;const im=q.getImageData(x0,y0,w,h),d=im.data,cv=makeCanvas(w,h),g=cv.getContext('2d'),out=g.createImageData(w,h);let n=0;
    for(let j=0;j<h;j++)for(let k=0;k<w;k++){const p=(j*w+k)*4;if(d[p+3]<100||Math.hypot(x0+k-x,y0+j-y)>r)continue;for(let z=0;z<4;z++)out.data[p+z]=d[p+z];d[p+3]=0;n++;}
    if(n<18)return;q.putImageData(im,x0,y0);detachedArea+=n;count++;updateCount();
    if(!reduce()){g.putImageData(out,0,0);pieces.push({cv,t:0,x:x0+w/2,y:y0+h/2,dx:rr(-25,25),spin:rr(-1,1)});while(pieces.length>8)pieces.shift();}sfx('careDrop');
  }
  // Identifica componentes realmente separados da folha; somente os fragmentos soltos caem.
  function components(data,w,h){
    const labels=new Int32Array(w*h),queue=new Int32Array(w*h),sizes=[0];let id=0;
    for(let i=0;i<labels.length;i++){if(labels[i]||data[i*4+3]<100)continue;id++;let read=0,end=1;queue[0]=i;labels[i]=id;
      while(read<end){const j=queue[read++],x=j%w;
        let k=j-1;if(x&&!labels[k]&&data[k*4+3]>=100){labels[k]=id;queue[end++]=k;}
        k=j+1;if(x<w-1&&!labels[k]&&data[k*4+3]>=100){labels[k]=id;queue[end++]=k;}
        k=j-w;if(k>=0&&!labels[k]&&data[k*4+3]>=100){labels[k]=id;queue[end++]=k;}
        k=j+w;if(k<labels.length&&!labels[k]&&data[k*4+3]>=100){labels[k]=id;queue[end++]=k;}
      }
      sizes[id]=end;
    }return {labels,sizes};
  }
  function detach(){
    if(!mask||mode!=='leaf')return;const q=mask.getContext('2d'),img=q.getImageData(0,0,W,H),d=img.data,{labels,sizes}=components(d,W,H);
    let main=0;for(let i=1;i<sizes.length;i++)if(sizes[i]>sizes[main])main=i;
    const selected=new Set(sizes.map((v,i)=>i!==main&&v>=18?i:0).filter(Boolean));if(!selected.size)return;
    const fragments=new Map();for(const id of selected)fragments.set(id,{x0:W,y0:H,x1:0,y1:0});
    for(let i=0;i<labels.length;i++){const r=fragments.get(labels[i]);if(!r)continue;const x=i%W,y=Math.floor(i/W);r.x0=Math.min(r.x0,x);r.y0=Math.min(r.y0,y);r.x1=Math.max(r.x1,x);r.y1=Math.max(r.y1,y);}
    for(const [id,r] of fragments){const w=r.x1-r.x0+1,h=r.y1-r.y0+1,cv=makeCanvas(w,h),fq=cv.getContext('2d'),fi=fq.createImageData(w,h);
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(r.y0+y)*W+r.x0+x;if(labels[i]===id){fi.data[(y*w+x)*4+3]=255;d[i*4+3]=0;}}
      if(!reduce()){fq.putImageData(fi,0,0);fq.globalCompositeOperation='source-in';fq.drawImage(base,-r.x0,-r.y0);fq.globalCompositeOperation='source-over';pieces.push({cv,t:0,x:r.x0+w/2,y:r.y0+h/2,dx:rr(-30,30),spin:rr(-1.2,1.2)});}
    }q.putImageData(img,0,0);while(pieces.length>8)pieces.shift();sfx('careDrop');
    count+=selected.size;for(const i of selected)detachedArea+=sizes[i];updateCount();if(!source){audioInit();sfx('gamePoint',count-1);}
  }
  function cutYield(hp,fraction){
    if(!Number.isFinite(hp)||hp<=.05||fraction<.008)return {units:0,loss:0};
    // A carga é proporcional à área e nunca multiplicada pela quantidade de cortes.
    const loss=Math.min(hp,Math.max(.34,hp*clamp(fraction,0,1))),units=Math.max(1,Math.min(3,Math.floor((loss+.001)/.34)));
    return {units,loss};
  }
  function applyCut(){
    measureCut();const {plant,leaf,color,hp,pile,garden,owner}=source;
    if(garden){if(owner===colony&&initialArea&&removedArea/initialArea>=.008){if(COLONY_CARE.complete(garden)){sfx('gameEnd');toast('Substrato preparado!','good',4);}else toast('Este substrato não está mais disponível.','',4);}return;}
    if(pile){if(!COLONY_CARE.leafPile(pile)||!initialArea||removedArea/initialArea<.008)return;pile.n--;const prepared={x:pile.x,n:1,col:color,prepared:true,...(pile.kind?{kind:pile.kind}:{})};piles.push(prepared);if(colony.weights.forage>0)prioritizeFood(prepared);COLONY_CARE.record('cut',color);sfx('careSnip');sfx('gameEnd');return;}
    if(!ECO.cuttableLeaf(plant,leaf)||!initialArea)return;
    const {units,loss}=cutYield(Math.min(hp,leaf.hp),removedArea/initialArea);
    if(!units)return;
    // Only a real, reachable surface pile is created. The regular foragers collect it.
    const x=clamp(Math.round(plant.x),1,GW-2);
    const col=[x,x-1,x+1,x-2,x+2].find(j=>j>0&&j<GW-1&&world.walk[surfCell(j)]);
    if(col===undefined)return;
    leaf.hp=Math.max(0,leaf.hp-loss);if(leaf.hp<=.05)leaf.hp=0;
    leaf.regrow=rr(DAY*.25,DAY*.5);
    const p={x:col,n:units,col:color,...(leaf.petal?{kind:'petala'}:{})};
    piles.push(p);if(colony.weights.forage>0)prioritizeFood(p);COLONY_CARE.record('cut',color);
    sfx('gameEnd');
  }
  function drawTreasure(o){
    g.save();g.translate(o.x,o.y);if(o.kind===0){g.fillStyle='#c8b99c';ellipse(g,0,0,7,4,-.4);g.fill();g.fillStyle='#f0dec0';ellipse(g,-2,-1,3,1.2,-.4);g.fill();}
    else if(o.kind===1){g.fillStyle='#9e6437';ellipse(g,0,0,6,3,-.5);g.fill();g.strokeStyle='#5b3d25';g.lineWidth=.7;g.beginPath();g.moveTo(-4,2);g.lineTo(4,-2);g.stroke();}
    else{g.strokeStyle='#c79861';g.lineWidth=2;g.lineCap='round';g.beginPath();g.moveTo(-8,5);g.quadraticCurveTo(-2,-5,7,-4);g.moveTo(-1,0);g.lineTo(2,6);g.stroke();}g.restore();
  }
  function tick(now){
    if(!open||!mode)return;const dt=Math.min(.04,(now-last)/1000);last=now;elapsed+=dt;
    g.fillStyle=source?.garden?'#79563b':mode==='leaf'?'#ece3ca':'#513322';g.fillRect(0,0,W,H);
    if(mode==='dig')for(const o of treasures)drawTreasure(o);
    const l=layer.getContext('2d');l.globalCompositeOperation='source-over';l.clearRect(0,0,W,H);l.drawImage(base,0,0);l.globalCompositeOperation='destination-in';l.drawImage(mask,0,0);l.globalCompositeOperation='source-over';
    g.drawImage(layer,0,0);
    for(const p of pieces){p.t+=dt;g.save();g.globalAlpha=Math.max(0,1-p.t/1.5);g.translate(p.x+p.dx*p.t,p.y+24*p.t+85*p.t*p.t);g.rotate(p.spin*p.t);g.drawImage(p.cv,-p.cv.width/2,-p.cv.height/2);g.restore();}pieces=pieces.filter(p=>p.t<1.5);
    for(const p of particles){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=dt*65;g.save();g.globalAlpha=Math.max(0,p.life);g.fillStyle=mode==='leaf'?(source?.color||'#718a49'):'#c2976a';ellipse(g,p.x,p.y,p.s,p.s*.7);g.fill();g.restore();}particles=particles.filter(p=>p.life>0);
    drawAnt(g,ant.x,ant.y,ant.h,2.05,elapsed*9,(down||!!source?.garden)&&!reduce(),null,'worker',reduce()?0:elapsed,{tap:down,chew:down});
    if(down){g.save();g.strokeStyle='rgba(255,232,164,.85)';g.lineWidth=1.25;g.setLineDash([3,3]);g.beginPath();g.arc(ant.x,ant.y,mode==='leaf'?9:12,0,TAU);g.stroke();g.restore();}
    raf=requestAnimationFrame(tick);
  }
  return {open:show,cut,cutPile,cutGarden,close,components,cutYield,isGardenCut:()=>open&&!!source?.garden};
})();
