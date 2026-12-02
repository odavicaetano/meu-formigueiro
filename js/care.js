'use strict';
const COLONY_CARE=(()=>{
  const bits={egg:1,larva:2,pupa:4};
  const cell=i=>Number.isInteger(i)&&i>=0&&i<NCELL&&world.cell[i]===DUG&&world.walk[i];
  const leafPile=p=>piles.includes(p)&&p.n>0&&!p.prepared&&(!p.kind||p.kind==='petala');
  const trash=i=>cell(i)?world.stats.trashCells.find(j=>j!==i&&cell(j)&&world.junk[j]<4&&world.water[j]<.3&&sameWalkRegion(i,j)):undefined;
  const food=i=>world.stats.gardenCells.find(j=>cell(j)&&world.fungus[j]>=.12&&sameWalkRegion(i,j));
  const validBatch=b=>!!b&&(colony.leafCulture||[]).includes(b)&&!b[9]&&b[1]>.05&&cell(b[2])&&world.room[b[2]]===ROOM_GARDEN&&world.water[b[2]]<.3;
  function wetPool(i){
    if(!Number.isInteger(i)||i<0||i>=NCELL||world.cell[i]!==DUG||world.water[i]<=.05)return [];
    const queue=[i],seen=new Set(queue);
    for(let k=0;k<queue.length&&queue.length<24;k++){const j=queue[k],x=j%GW;for(const n of [x>0?j-1:-1,x<GW-1?j+1:-1,j-GW,j+GW]){
      if(queue.length>=24)break;if(n<0||n>=NCELL||seen.has(n)||world.cell[n]!==DUG||world.water[n]<=.03)continue;
      seen.add(n);queue.push(n);
    }}return queue;
  }
  function drainPool(cells,amount){
    let left=Math.max(0,amount),removed=0;
    for(const i of cells){if(left<=1e-6)break;if(world.cell[i]!==DUG)continue;const v=Math.min(left,Math.max(0,world.water[i]));world.water[i]-=v;left-=v;removed+=v;}
    if(removed>0){world.wet=true;paintWater();}
    return removed;
  }
  function action(o){
    if(!o)return null;
    if(o.kind==='water'&&wetPool(o.i).length)return {kind:'water',label:'Retirar água',i:o.i};
    if(o.kind==='resource'&&leafPile(o.ref))return {kind:'pile',label:'Recortar folha avulsa',ref:o.ref};
    if(o.kind==='brood'){
      const b=o.ref;if(!brood.includes(b)||b.dead||b.carried||!bits[b.type]||!cell(b.ci)||world.water[b.ci]>.3||((b.manualCare||0)&bits[b.type]))return null;
      if(b.type==='larva'&&(b.hunger>.4||b.fed<2)&&food(b.ci)===undefined)return null;
      return {kind:'brood',label:b.type==='egg'?'Cuidar do ovo':b.type==='larva'?'Cuidar da larva':'Cuidar da pupa',ref:b,type:b.type};
    }
    if(['junk','room'].includes(o.kind)&&cleanTargets(o.i).length)return {kind:'clean',label:'Ajudar na limpeza',i:o.i};
    if(['leaf','fungus'].includes(o.kind)){
      const b=o.kind==='leaf'?o.ref:(colony.leafCulture||[]).find(b=>b[2]===o.i&&validBatch(b))||(colony.leafCulture||[]).find(b=>validBatch(b)&&cell(o.i)&&world.chamberAt[o.i]>=0&&world.chamberAt[b[2]]===world.chamberAt[o.i]);
      if(validBatch(b))return {kind:'garden',label:'Preparar substrato',ref:b,i:b[2]};
    }return null;
  }
  function colorBit(hex){
    if(!/^#[0-9a-f]{6}$/i.test(hex||''))return 0;
    const n=parseInt(hex.slice(1),16),r=n>>16,g=n>>8&255,b=n&255,max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;if(d<24)return 16;
    const h=((max===r?(g-b)/d:max===g?2+(b-r)/d:4+(r-g)/d)*60+360)%360;
    return h>=310||h<12?2:h<43?4:h<70?8:h<180?1:32;
  }
  function record(kind,color){
    recordEcoAchievement('manualCare');recordEcoAchievement({cut:'manualCuts',brood:'manualBrood',clean:'manualClean',garden:'manualGarden',water:'manualDrainSessions'}[kind]);
    const st=colony.stats;st.manualKinds=(st.manualKinds||0)|{cut:1,brood:2,clean:4,garden:8,water:16}[kind];
    if(kind==='cut')st.manualColors=(st.manualColors||0)|colorBit(color);
    unlockFact({cut:'cuidado_corte',brood:'cuidado_cria',clean:'cuidado_limpeza',garden:'cuidado_substrato',water:'cuidado_agua'}[kind],false);saveSoon();
  }
  function complete(a){
    if(a.kind==='brood'){
      const b=a.ref;if(!action({kind:'brood',ref:b})||b.type!==a.type)return false;
      if(b.type==='larva'&&(b.hunger>.4||b.fed<2)){const j=food(b.ci);if(j===undefined)return false;world.fungus[j]-=.12;fungusDelta(-.12);b.hunger=Math.max(0,b.hunger-.55);b.fed++;recordEcoAchievement('larvaFeeds');}
      const t=({egg:24,larva:30,pupa:24}[b.type])*(1+clamp((b.ox||0)/3,-1,1)*.16);
      if(b.t<t*.85)b.t=Math.min(t*.85,b.t+2);b.hp=Math.min(1,b.hp+.08);b.manualCare=(b.manualCare||0)|bits[b.type];record('brood');return true;
    }
    if(a.kind==='clean'){
      const i=a.i,j=trash(i);if(!action({kind:'room',i})||j===undefined)return false;
      if(world.junk[i]>0)world.junk[i]--;else{colony.waste-=1;colony.trash=(colony.trash||0)+1;}
      world.junk[j]++;recordEcoAchievement('wasteDelivered');record('clean');return true;
    }
    if(a.kind==='garden'){
      const b=a.ref;if(!validBatch(b))return false;
      if(b[0]>colony.time)b[0]=Math.max(colony.time,b[0]-10);
      else{const made=growFungus(Math.min(.35,b[1]),b[2]);if(made<=.0001)return false;b[1]-=made;if(b[1]<=.05){colony.leafCulture.splice(colony.leafCulture.indexOf(b),1);colony.waste+=.18;recordEcoAchievement('leafProcessed');}}
      b[9]=1;record('garden');return true;
    }return false;
  }
  function open(a){
    if(!a)return;if(a.kind==='clean'){startClean(a.i);return;}if(a.kind==='water'){openWater(a);return;}if(a.kind==='pile'){PASTIMES.cutPile(a.ref);return;}
    if(S.mode!=='play'||!$('modal').hidden)return;
    if(!S.paused){S.paused=true;S.modalPaused=true;}
    const [title,desc,note]={
      brood:['Pequena babá','Deslize suavemente sobre as partículas para cuidar da cria.','Até 2 segundos de auxílio, sem pular etapas. Nas larvas, o cuidado usa alimento do jardim quando necessário.'],
      clean:['Faxina subterrânea','Arraste os resíduos até o círculo claro à direita.','Uma unidade de resíduo pendente será encaminhada à lixeira, se houver espaço.'],
      garden:['Pequena jardineira','Passe sobre os fragmentos para preparar o substrato.','Ajuda a preparar o lote real, sem criar alimento extra.']
    }[a.kind];
    openModal('<h2>'+title+'</h2><p class="small-note">'+desc+'</p><canvas class="care-stage" id="careStage" width="480" height="280" tabindex="0" aria-label="'+desc+'"></canvas><div class="care-foot"><span id="careStatus" role="status">0 de 8 cuidados</span><button id="careDone" class="primary" disabled>Concluir</button></div><p class="small-note">'+note+' Totalmente opcional.</p>',()=>{
      const cv=$('careStage'),g=cv.getContext('2d'),status=$('careStatus'),done=$('careDone'),background=makeCanvas(480,280),bg=background.getContext('2d');
      bg.fillStyle='#70492f';bg.fillRect(0,0,480,280);
      for(let k=0;k<1500;k++){bg.fillStyle=k%2?'rgba(230,190,141,.12)':'rgba(40,18,8,.14)';ellipse(bg,hash1(k*17)*480,hash1(k*31)*280,1+hash1(k*5)*5,1+hash1(k*3));bg.fill();}
      const pieces=Array.from({length:8},(_,k)=>({x:a.kind==='clean'?65+(k%4)*65:240+Math.cos(k*2.4)*(65+k*4),y:a.kind==='clean'?86+Math.floor(k/4)*85:140+Math.sin(k*2.4)*(52+k*3),done:false}));
      let held=null,last=null,key={x:240,y:140},selected=null,finished=false,heading=0,gait=0,raf=0,lastFrame=0,sparks=[],trails=[],reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
      for(const p of pieces){p.anim=0;p.ox=p.x;p.oy=p.y;}
      const burst=(x,y,col)=>{if(reduced)return;for(let k=0;k<9;k++)sparks.push({x,y,vx:rr(-45,45),vy:rr(-70,10),life:rr(.35,.65),col});if(sparks.length>100)sparks.splice(0,sparks.length-100);};
      function draw(dt=0){
        g.drawImage(background,0,0);
        if(a.kind==='brood')drawBroodShape(g,a.type,240,140,a.type==='egg'?23:16,reduced?0:performance.now()/1000,false);
        if(a.kind==='garden'&&ART.fungus?.length)g.drawImage(ART.fungus[0],155,55,170,170);
        if(a.kind==='clean'){g.save();g.strokeStyle='#ebd4a2';g.lineWidth=2;g.setLineDash([5,6]);g.beginPath();g.arc(410,140,43,0,TAU);g.stroke();g.restore();}
        for(const p of pieces){if(p.done&&p.anim>=1)continue;p.anim=p.done?Math.min(1,p.anim+dt*3.2):0;g.save();g.globalAlpha=p.done?1-p.anim:1;g.translate(p.x,p.y);if(p.done)g.scale(1+p.anim*.25,1+p.anim*.25);
          if(a.kind==='garden'){g.scale(2.5,2.5);drawLeafFragment(g,a.ref[4]||'#77944d');}
          else if(a.kind==='clean'){g.scale(.34,.34);drawJunkArt(g);}
          else{g.fillStyle='#ad8e62';ellipse(g,0,0,5,3,.5);g.fill();g.fillStyle='#cbb18a';ellipse(g,-1,-1,2,1);g.fill();}g.restore();}
        for(const p of sparks){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=90*dt;p.life-=dt;g.save();g.globalAlpha=clamp(p.life*2,0,1);g.fillStyle=p.col;ellipse(g,p.x,p.y,1.8,1.2);g.fill();g.restore();}sparks=sparks.filter(p=>p.life>0);
        for(const p of trails){p.life-=dt;g.save();g.globalAlpha=clamp(p.life*2,0,.22);g.fillStyle='#f2d5a0';ellipse(g,p.x,p.y,9,3,heading);g.fill();g.restore();}trails=trails.filter(p=>p.life>0);
        drawAnt(g,key.x,key.y,heading,2,gait,held!==null&&!reduced,null,'worker',reduced?0:performance.now()/1000,{tap:held!==null,chew:a.kind==='garden'&&held!==null});
      }
      function point(e){const r=cv.getBoundingClientRect();return {x:clamp((e.clientX-r.left-cv.clientLeft)*480/cv.clientWidth,0,480),y:clamp((e.clientY-r.top-cv.clientTop)*280/cv.clientHeight,0,280)};}
      function act(p,prev){
        if(finished)return;key=p;const dx=p.x-prev.x,dy=p.y-prev.y,len=dx*dx+dy*dy;let changed=false;if(len>.25){heading=Math.atan2(dy,dx);gait+=Math.sqrt(len)*.24;if(!reduced&&trails.length<35)trails.push({x:p.x,y:p.y,life:.3});}
        if(a.kind==='clean'){
          if(!selected)selected=pieces.find(o=>!o.done&&Math.hypot(o.x-prev.x,o.y-prev.y)<28)||null;
          if(selected){selected.x=p.x;selected.y=p.y;if(Math.hypot(p.x-410,p.y-140)<43){selected.done=true;selected.anim=reduced?1:0;burst(selected.x,selected.y,'#c5a778');selected=null;changed=true;}}
        }else for(const o of pieces){if(o.done)continue;const t=len?clamp(((o.x-prev.x)*dx+(o.y-prev.y)*dy)/len,0,1):0;if(Math.hypot(o.x-prev.x-t*dx,o.y-prev.y-t*dy)<27){o.done=true;o.anim=reduced?1:0;burst(o.x,o.y,a.kind==='garden'?a.ref[4]||'#82964e':'#f5e4bd');changed=true;}}
        const n=pieces.filter(p=>p.done).length;status.textContent=n+' de 8 cuidados';done.disabled=n<8;
        if(changed){audioInit();sfx(a.kind==='garden'?'careCrumb':a.kind==='clean'?'careDrop':'careBrush');}draw();
      }
      cv.addEventListener('pointerdown',e=>{if(held!==null||e.button>0)return;e.preventDefault();held=e.pointerId;cv.setPointerCapture(held);last=point(e);act(last,last);});
      cv.addEventListener('pointermove',e=>{if(held!==e.pointerId)return;const p=point(e);act(p,last);last=p;});
      for(const name of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(name,e=>{if(held===e.pointerId){held=null;last=null;selected=null;draw();}});
      cv.addEventListener('keydown',e=>{const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!dir&&e.code!=='Space')return;e.preventDefault();e.stopPropagation();const p=dir?{x:clamp(key.x+dir[0]*14,0,480),y:clamp(key.y+dir[1]*14,0,280)}:key;if(e.shiftKey||e.code==='Space')act(p,key);else{selected=null;key=p;draw();}});
      done.onclick=()=>{if(finished||pieces.some(p=>!p.done))return;finished=true;done.disabled=true;const ok=complete(a);closeModal();if(ok)sfx('careDone');else toast('Este cuidado não está mais disponível.','',4);};
      function animate(now){if(!cv.isConnected||!$('modal')||$('modal').hidden||$('modal').classList.contains('cozy-closing'))return;const dt=Math.min(.045,(now-(lastFrame||now))/1000);lastFrame=now;draw(dt);raf=requestAnimationFrame(animate);}
      draw();if(!reduced)raf=requestAnimationFrame(animate);cv.focus({preventScroll:true});
    });
  }
  function openWater(a){
    if(S.mode!=='play'||!$('modal').hidden)return;
    const cells=wetPool(a.i),total=Math.min(3.2,cells.reduce((n,i)=>n+world.water[i],0));if(total<=.05)return;
    if(!S.paused){S.paused=true;S.modalPaused=true;}
    openModal('<h2>Gotinhas de chuva</h2><p class="small-note">Arraste as gotas umas sobre as outras para juntá-las. Leve-as ao coletor de folha, à direita.</p><canvas class="care-stage" id="waterStage" width="480" height="280" tabindex="0" aria-label="Junte e arraste gotas até o coletor. Use as setas e espaço para selecionar ou soltar."></canvas><div class="care-progress"><span id="waterBar"></span></div><div class="care-foot"><span id="waterStatus" role="status">0% retirado</span><button id="waterDone" class="primary">Voltar ao ninho</button></div><p class="small-note">Cada gota entregue reduz a água real desta região. Você pode sair a qualquer momento.</p>',()=>{
      const cv=$('waterStage'),g=cv.getContext('2d'),bar=$('waterBar'),status=$('waterStatus'),done=$('waterDone'),bg=makeCanvas(480,280),q=bg.getContext('2d');
      const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
      q.fillStyle='#70492f';q.fillRect(0,0,480,280);for(let k=0;k<1300;k++){q.fillStyle=k%2?'rgba(232,187,139,.13)':'rgba(40,18,8,.15)';ellipse(q,hash1(k*73)*480,hash1(k*113)*280,1+hash1(k*7)*4,.8);q.fill();}
      const drops=Array.from({length:8},(_,i)=>({x:64+i%4*76,y:86+Math.floor(i/4)*112,r:13+(i%3)*3,volume:total/8,done:false,pulse:0}));
      let held=null,picked=null,removed=0,recorded=false,time=0,last=0,bursts=[],cursor={x:64,y:86},keyboard=false,finished=false;
      const radius=o=>o.r;
      function droplet(o){
        const r=radius(o),x=o.x,y=o.y,scale=1+(reduced?0:Math.sin(time*4+o.x*.1)*.025)+o.pulse*.12;
        g.save();g.translate(x,y);g.scale(scale,scale);
        const grad=g.createRadialGradient(-r*.26,-r*.32,1,0,0,r*1.2);grad.addColorStop(0,'#c4edf0');grad.addColorStop(.35,'#7bbac7');grad.addColorStop(1,'#3d829b');
        g.beginPath();g.moveTo(0,-r*1.08);g.bezierCurveTo(r*.2,-r*.75,r*1.05,-r*.2,r*.98,r*.33);g.bezierCurveTo(r*.89,r*1.24,-r*.89,r*1.24,-r*.98,r*.33);g.bezierCurveTo(-r*1.05,-r*.2,-r*.2,-r*.75,0,-r*1.08);g.fillStyle=grad;g.fill();g.strokeStyle='rgba(227,249,244,.5)';g.lineWidth=1.2;g.stroke();
        g.fillStyle='rgba(255,255,245,.76)';ellipse(g,-r*.34,-r*.23,r*.16,r*.3,.45);g.fill();g.restore();
      }
      function ripple(x,y){if(!reduced)bursts.push({x,y,t:0});if(bursts.length>12)bursts.shift();}
      function update(){const percent=clamp(Math.round(removed/total*100),0,100);bar.style.width=percent+'%';status.textContent=percent+'% retirado';if(drops.every(o=>o.done)){status.textContent=cells.some(i=>world.water[i]>.05)?'Porção retirada!':'Poça drenada!';finished=true;done.textContent='Concluir';sfx('careDone');}}
      function deliver(o){
        const n=drainPool(cells,o.volume);removed+=n;o.done=true;picked=null;ripple(410,140);audioInit();sfx('careWater');
        if(n>0){if(!recorded){record('water');recorded=true;}recordEcoAchievement('manualWaterVolume',n);saveSoon();}update();
      }
      function move(p){
        cursor=p;if(!picked||finished)return;picked.x=p.x;picked.y=p.y;
        if(Math.hypot(p.x-410,p.y-140)<39){deliver(picked);return;}
        for(const o of drops){if(o===picked||o.done)continue;if(Math.hypot(o.x-p.x,o.y-p.y)<(o.r+picked.r)*.62){
          picked.volume+=o.volume;picked.r=Math.sqrt(picked.r*picked.r+o.r*o.r);o.done=true;picked.pulse=1;ripple(p.x,p.y);audioInit();sfx('careDrop');break;}}
      }
      function draw(dt=0){
        g.drawImage(bg,0,0);
        const level=clamp(1-removed/total,0,1);
        if(level>.001){g.fillStyle='rgba(78,148,175,.23)';g.beginPath();g.moveTo(15,270);for(let x=15;x<=350;x+=5)g.lineTo(x,270-level*(24+Math.sin(x*.07+time*2)*2));g.lineTo(350,280);g.lineTo(15,280);g.closePath();g.fill();}
        g.save();g.translate(371,140);g.rotate(-.12);g.fillStyle='#78994f';leafShape(g,82,46,0);g.fill();g.strokeStyle='#c7d89a';g.lineWidth=2;g.beginPath();g.moveTo(3,0);g.lineTo(76,0);g.stroke();g.restore();
        g.save();g.strokeStyle='#e7d8a9';g.lineWidth=1.4;g.setLineDash([4,5]);g.beginPath();g.arc(410,140,40,0,TAU);g.stroke();g.restore();
        for(const o of drops)if(!o.done&&o!==picked){o.pulse=Math.max(0,o.pulse-dt*3);droplet(o);}if(picked){picked.pulse=Math.max(0,picked.pulse-dt*3);droplet(picked);}
        for(const p of bursts){p.t+=dt;g.save();g.globalAlpha=clamp(1-p.t/.6,0,1);g.strokeStyle='#c4e5e1';g.lineWidth=1.6;g.beginPath();g.arc(p.x,p.y,8+p.t*58,0,TAU);g.stroke();g.restore();}bursts=bursts.filter(p=>p.t<.6);
        if(keyboard){g.strokeStyle='#ffe8a4';g.lineWidth=1.5;g.beginPath();g.arc(cursor.x,cursor.y,9,0,TAU);g.stroke();}
      }
      function point(e){const r=cv.getBoundingClientRect();return {x:clamp((e.clientX-r.left-cv.clientLeft)*480/cv.clientWidth,0,480),y:clamp((e.clientY-r.top-cv.clientTop)*280/cv.clientHeight,0,280)};}
      function pick(p){cursor=p;let best=null,dist=Infinity;for(const o of drops){if(o.done)continue;const z=Math.hypot(o.x-p.x,o.y-p.y);if(z<o.r+18&&z<dist){best=o;dist=z;}}picked=best;if(best){best.pulse=1;audioInit();sfx('careWater');}}
      cv.addEventListener('pointerdown',e=>{if(held!==null||e.button>0||finished)return;e.preventDefault();keyboard=false;held=e.pointerId;cv.setPointerCapture(held);pick(point(e));draw();});
      cv.addEventListener('pointermove',e=>{if(held!==e.pointerId)return;move(point(e));draw();});
      for(const event of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(event,e=>{if(held===e.pointerId){if(event==='pointerup')move(point(e));held=null;picked=null;draw();}});
      cv.addEventListener('keydown',e=>{const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!dir&&e.code!=='Space')return;e.preventDefault();e.stopPropagation();keyboard=true;if(dir)move({x:clamp(cursor.x+dir[0]*13,0,480),y:clamp(cursor.y+dir[1]*13,0,280)});else if(picked)picked=null;else pick(cursor);draw();});
      done.onclick=closeModal;
      function tick(now){if(!cv.isConnected||$('modal').hidden||$('modal').classList.contains('cozy-closing'))return;const dt=Math.min(.045,(now-(last||now))/1000);last=now;time+=dt;draw(dt);requestAnimationFrame(tick);}
      draw();if(!reduced)requestAnimationFrame(tick);cv.focus({preventScroll:true});
    });
  }
  // Faxina contextual: o cenário real permanece visível, sem um segundo tabuleiro.
  let cleaning=null,panel=null,noticeAt=0,noticeOwner=null;
  const surfaceReach=i=>Number.isInteger(i)&&i>=0&&i<NCELL&&world.fields.out[i]!==UNREACH;
  const cleanEligible=i=>cell(i)&&world.water[i]<.3&&(surfaceReach(i)||trash(i)!==undefined);
  function cleanTargets(i){
    if(!cleanEligible(i))return [];
    const inTrash=world.room[i]===ROOM_TRASH,room=world.chambers[world.chamberAt[i]];
    const near=(room?.cells||[i]).filter(j=>cell(j)&&world.water[j]<.3&&Math.abs(cx(j)-cx(i))<=4&&Math.abs(cy(j)-cy(i))<=3);
    if(!near.includes(i))near.unshift(i);
    near.sort((a,b)=>Math.abs(cx(a)-cx(i))+Math.abs(cy(a)-cy(i))-Math.abs(cx(b)-cx(i))-Math.abs(cy(b)-cy(i)));
    const cap=surfaceReach(i)?6:Math.min(6,world.stats.trashCells.reduce((n,j)=>n+(cell(j)&&world.water[j]<.3&&world.junk[j]<4&&sameWalkRegion(i,j)?4-world.junk[j]:0),0)),out=[];
    for(const j of near){if(world.room[j]===ROOM_TRASH&&!surfaceReach(j))continue;for(let k=0;k<world.junk[j]&&out.length<cap;k++)out.push({i:j,source:'junk',x:cx(j)*CS+CS/2+((k%2)*2-1)*2,y:antFloorY(j)-2-Math.floor(k/2)*3.2});}
    const pending=Math.min(Math.floor(colony.waste||0),cap-out.length);
    if(!inTrash&&pending>0&&(world.room[i]===ROOM_GARDEN||world.junk[i]>0)){
      const floor=near.filter(j=>world.cell[j+GW]!==DUG),sites=floor.length?floor:near;
      for(let k=0;k<pending;k++){const j=sites[k%sites.length];out.push({i:j,source:'pending',x:cx(j)*CS+CS/2+((k%2)*2-1)*2,y:antFloorY(j)-2-Math.floor(k/sites.length)*3.2});}
    }return out;
  }
  function cleanMarker(i){const p=cleanTargets(i)[0];return p?{x:p.x,y:p.y}:null;}
  function cleanNotice(){
    if(noticeOwner!==colony){noticeOwner=colony;noticeAt=colony.time+6;}
    if(cleaning||S.paused||colony.founding||colony.alarm>0||colony.time<noticeAt||!$('modal').hidden)return;
    noticeAt=colony.time+12;
    const loose=(world.stats.looseTrashCells||[]).filter(i=>world.junk[i]>0),bins=world.stats.trashCells.filter(i=>world.junk[i]>0),garden=colony.waste>=1?world.stats.gardenCells:[];
    const i=[...bins,...loose,...garden.slice(0,80)].find(j=>cleanTargets(j).length);
    if(i!==undefined){noticeAt=colony.time+DAY*.75;toast('<b>Uma pequena faxina</b>Ajude as formigas a limpar os resíduos.','',14,{eventCell:i,icon:'dig',cleanEvent:true},'dig');}
  }
  function startClean(i){
    if(cleaning||S.mode!=='play'||!$('modal').hidden)return false;
    const targets=cleanTargets(i);if(!targets.length){toast('Não há resíduos disponíveis para limpar nesta região.','',4);return false;}
    closeQuickMenu();closeHudStat(false);hideInspect();clearEventFocus();resetHandTaps();S.eventCamera=null;S.zoomTarget=0;S.follow=null;pointers.clear();gesture=null;S.lastPaint=null;S.hover=null;
    const xs=targets.map(p=>p.x),ys=targets.map(p=>p.y),x=(Math.min(...xs)+Math.max(...xs))/2,y=(Math.min(...ys)+Math.max(...ys))/2;
    cleaning={owner:colony,targets,x,y,spanX:Math.max(...xs)-Math.min(...xs)+CS*3,spanY:Math.max(...ys)-Math.min(...ys)+CS*3,previousPause:S.paused,ready:false,at:performance.now(),pointer:null,last:null,particles:[],removed:0,finishAt:0};
    S.paused=true;$('hud').inert=true;document.body.classList.add('cleaning-active');
    if(!panel){panel=document.createElement('section');panel.id='cleanCareHud';panel.setAttribute('aria-label','Faxina subterrânea');panel.innerHTML='<div><b>Faxina subterrânea</b><small id="cleanCareText" role="status">Passe o dedo ou toque nos resíduos.</small><div class="care-progress"><span id="cleanCareProgress"></span></div></div><button type="button" class="cozy-close" aria-label="Sair da limpeza">'+cozyCloseSVG+'</button>';document.body.appendChild(panel);panel.querySelector('button').onclick=()=>stopClean(false);}
    panel.hidden=false;updateCleanProgress();audioInit();sfx('uiDrop');return true;
  }
  function updateCleanProgress(){if(!cleaning)return;const n=cleaning.removed,total=cleaning.targets.length;$('cleanCareText').textContent=n===total?'Câmara organizada!':n+' de '+total+' resíduos · toque ou deslize';$('cleanCareProgress').style.width=(100*n/total)+'%';}
  function stopClean(done=false){
    const q=cleaning;if(!q)return;cleaning=null;panel.hidden=true;document.body.classList.remove('cleaning-active');$('hud').inert=false;
    if(q.owner===colony&&S.mode==='play'){S.paused=q.previousPause;if(q.removed)saveSoon();if(done){audioInit();sfx('careDone');toast('Câmara organizada. Obrigado pela pequena ajuda!','good',4);}}
  }
  function cleanCamera(dt){
    const q=cleaning;if(!q)return false;if(q.owner!==colony||S.mode!=='play'){stopClean(false);return false;}
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const z=clamp(Math.min(SW*.72/q.spanX,SH*.57/q.spanY)/baseScale(),camZMin(),Math.max(camZMin(),7)),k=reduced?1:1-Math.exp(-dt*10);
    cam.z=lerp(cam.z,z,k);cam.x=lerp(cam.x,q.x,k);cam.y=lerp(cam.y,q.y,k);clampCam();
    // The target may be near a map edge; clamp rather than waiting forever.
    if(reduced||performance.now()-q.at>220)q.ready=true;
    if(q.finishAt&&performance.now()>=q.finishAt)stopClean(true);
    return true;
  }
  function cleanSweep(from,to){
    const q=cleaning;if(!q||q.finishAt)return;
    const r=clamp(30/Math.max(.2,scale()),5,18),dx=to.x-from.x,dy=to.y-from.y,len=dx*dx+dy*dy;
    for(const p of q.targets){
      if(p.done)continue;const t=len?clamp(((p.x-from.x)*dx+(p.y-from.y)*dy)/len,0,1):0;
      if(Math.hypot(p.x-from.x-t*dx,p.y-from.y-t*dy)>r)continue;
      // Transfer exactly the represented unit. Never consume a different source.
      const inTrash=world.room[p.i]===ROOM_TRASH,j=inTrash?undefined:trash(p.i);
      if(j===undefined&&!surfaceReach(p.i)){stopClean(false);return;}
      if(p.source==='junk'){if(!world.junk[p.i])continue;world.junk[p.i]--;if(j===undefined)colony.trash=Math.max(0,(colony.trash||0)-1);}
      else{if(colony.waste<1)continue;colony.waste-=1;if(j!==undefined)colony.trash=(colony.trash||0)+1;}
      if(j!==undefined){world.junk[j]++;recordEcoAchievement('wasteDelivered');}
      p.done=true;p.doneAt=performance.now();q.removed++;record('clean');
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)for(let k=0;k<7;k++)q.particles.push({x:p.x,y:p.y,vx:rr(-7,7),vy:rr(-13,-3),life:rr(.25,.55)});
      audioInit();sfx('careBrush');
    }
    updateCleanProgress();if(q.removed===q.targets.length)q.finishAt=performance.now()+500;
  }
  function cleanPointer(e,type){
    const q=cleaning;if(!q)return false;
    if(type==='down'){if(e.button>0||q.pointer!==null)return true;e.preventDefault();q.pointer=e.pointerId;try{canvas.setPointerCapture(e.pointerId);}catch{}q.last=toWorld(e.clientX,e.clientY);cleanSweep(q.last,q.last);}
    else if(q.pointer===e.pointerId){if(type==='move'||type==='up'){const p=toWorld(e.clientX,e.clientY);cleanSweep(q.last||p,p);q.last=p;}if(type!=='move'){q.pointer=null;q.last=null;}}
    return true;
  }
  function drawClean(dt){
    const q=cleaning;if(!q)return;
    const sc=scale(),now=performance.now(),center=toScreen(q.x,q.y),rx=Math.min(SW*.48,Math.max(54,q.spanX*sc*.65)),ry=Math.min(SH*.44,Math.max(48,q.spanY*sc*.7));
    ctx.save();ctx.setTransform(DPR,0,0,DPR,0,0);ctx.fillStyle='rgba(32,20,10,.25)';ctx.beginPath();ctx.rect(0,0,SW,SH);ctx.ellipse(center.x,center.y,rx,ry,0,0,TAU);ctx.fill('evenodd');ctx.restore();
    ctx.save();ctx.setTransform(DPR*sc,0,0,DPR*sc,DPR*(SW/2-cam.x*sc),DPR*(SH/2-cam.y*sc));
    for(const p of q.targets){
      const fade=p.done?clamp(1-(now-p.doneAt)/380,0,1):1;if(!fade)continue;
      ctx.save();ctx.globalAlpha=fade;ctx.translate(p.x,p.y);ctx.scale(.22*fade,.22*fade);drawJunkArt(ctx);ctx.restore();
      if(!p.done)drawSelectionRing(ctx,p.x,p.y,Math.max(4,14/sc),sc,.72);
    }
    for(const p of q.particles){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=28*dt;ctx.save();ctx.globalAlpha=clamp(p.life*2,0,1);ctx.fillStyle='#e3c69c';ellipse(ctx,p.x,p.y,.6,.4);ctx.fill();ctx.restore();}
    q.particles=q.particles.filter(p=>p.life>0);ctx.restore();
  }
  function tips(){
    if(S.mode!=='play'||S.paused||colony.alarm>0||!$('modal').hidden)return;
    cleanNotice();
    if(colony.starveT>0||colony.time<(colony.manualTipAt||0))return;
    if(!Array.isArray(colony.manualTips))colony.manualTips=[];
    const opts=[
      ['water','<b>Gotinhas de chuva</b>Toque na água acumulada e escolha Retirar água. Junte e conduza as gotas para ajudar a proteger o ninho.','water',()=>world.wet&&world.water.some(v=>v>.12)],
      ['cut','<b>Uma pequena ajuda</b>Clique em folhas ou pétalas, inclusive as avulsas, e escolha Recortar para ajudar as cortadeiras.','leaf',()=>plants.some(p=>p.leaves.some(L=>ECO.cuttableLeaf(p,L)))||piles.some(leafPile)],
      ['brood','<b>Uma nova geração</b>Toque em um ovo, larva ou pupa para ajudar as babás.','egg',()=>brood.some(b=>!b.dead&&!b.carried)],
      ['garden','<b>Cultivando a vida</b>Use a lupa em um fragmento do jardim para preparar o substrato.','fungus',()=>colony.leafCulture?.some(validBatch)]
    ];
    const tip=opts.find(([id,,,test])=>!colony.manualTips.includes(id)&&test());
    if(tip){colony.manualTips.push(tip[0]);colony.manualTipAt=colony.time+DAY*.75;toast(tip[1],'',7,null,tip[2]);saveSoon();}
    else colony.manualTipAt=colony.time+DAY*.25;
  }
  return {action,open,record,tips,leafPile,colorBit,complete,wetPool,drainPool,startClean,stopClean,cleanCamera,drawClean,cleanPointer,cleanMarker,isCleaning:()=>!!cleaning};
})();
