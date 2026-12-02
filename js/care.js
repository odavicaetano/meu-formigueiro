'use strict';
const COLONY_CARE=(()=>{
  const bits={egg:1,larva:2,pupa:4};
  const cell=i=>Number.isInteger(i)&&i>=0&&i<NCELL&&world.cell[i]===DUG&&world.walk[i];
  const leafPile=p=>piles.includes(p)&&p.n>0&&!p.prepared&&(!p.kind||p.kind==='petala');
  const trash=i=>cell(i)?world.stats.trashCells.find(j=>j!==i&&cell(j)&&world.junk[j]<4&&world.water[j]<.3&&sameWalkRegion(i,j)):undefined;
  const food=i=>world.stats.gardenCells.find(j=>cell(j)&&world.fungus[j]>=.12&&sameWalkRegion(i,j));
  const validBatch=b=>!!b&&(colony.leafCulture||[]).includes(b)&&!b[9]&&b[1]>.05&&cell(b[2])&&world.room[b[2]]===ROOM_GARDEN&&world.water[b[2]]<.3;
  function action(o){
    if(!o)return null;
    if(o.kind==='resource'&&leafPile(o.ref))return {kind:'pile',label:'Recortar folha avulsa',ref:o.ref};
    if(o.kind==='brood'){
      const b=o.ref;if(!brood.includes(b)||b.dead||b.carried||!bits[b.type]||!cell(b.ci)||world.water[b.ci]>.3||((b.manualCare||0)&bits[b.type]))return null;
      if(b.type==='larva'&&(b.hunger>.4||b.fed<2)&&food(b.ci)===undefined)return null;
      return {kind:'brood',label:b.type==='egg'?'Cuidar do ovo':b.type==='larva'?'Cuidar da larva':'Cuidar da pupa',ref:b,type:b.type};
    }
    if(['junk','room'].includes(o.kind)&&cell(o.i)&&world.room[o.i]!==ROOM_TRASH&&world.water[o.i]<.3&&(world.junk[o.i]>0||colony.waste>=1)&&trash(o.i)!==undefined)return {kind:'clean',label:'Ajudar na limpeza',i:o.i};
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
    recordEcoAchievement('manualCare');recordEcoAchievement({cut:'manualCuts',brood:'manualBrood',clean:'manualClean',garden:'manualGarden'}[kind]);
    const st=colony.stats;st.manualKinds=(st.manualKinds||0)|{cut:1,brood:2,clean:4,garden:8}[kind];
    if(kind==='cut')st.manualColors=(st.manualColors||0)|colorBit(color);
    unlockFact({cut:'cuidado_corte',brood:'cuidado_cria',clean:'cuidado_limpeza',garden:'cuidado_substrato'}[kind],false);saveSoon();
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
    if(!a)return;if(a.kind==='pile'){PASTIMES.cutPile(a.ref);return;}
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
      let held=null,last=null,key={x:240,y:140},selected=null,finished=false;
      function draw(){
        g.drawImage(background,0,0);
        if(a.kind==='brood')drawBroodShape(g,a.type,240,140,a.type==='egg'?23:16,0,false);
        if(a.kind==='garden'&&ART.fungus?.length)g.drawImage(ART.fungus[0],155,55,170,170);
        if(a.kind==='clean'){g.save();g.strokeStyle='#ebd4a2';g.lineWidth=2;g.setLineDash([5,6]);g.beginPath();g.arc(410,140,43,0,TAU);g.stroke();g.restore();}
        for(const p of pieces){if(p.done)continue;g.save();g.translate(p.x,p.y);
          if(a.kind==='garden'){g.scale(2.5,2.5);drawLeafFragment(g,a.ref[4]||'#77944d');}
          else if(a.kind==='clean'){g.scale(.34,.34);drawJunkArt(g);}
          else{g.fillStyle='#ad8e62';ellipse(g,0,0,5,3,.5);g.fill();g.fillStyle='#cbb18a';ellipse(g,-1,-1,2,1);g.fill();}g.restore();}
        drawAnt(g,key.x,key.y,0,2,0,false,null,'worker',0,{tap:held!==null});
      }
      function point(e){const r=cv.getBoundingClientRect();return {x:clamp((e.clientX-r.left-cv.clientLeft)*480/cv.clientWidth,0,480),y:clamp((e.clientY-r.top-cv.clientTop)*280/cv.clientHeight,0,280)};}
      function act(p,prev){
        if(finished)return;key=p;const dx=p.x-prev.x,dy=p.y-prev.y,len=dx*dx+dy*dy;let changed=false;
        if(a.kind==='clean'){
          if(!selected)selected=pieces.find(o=>!o.done&&Math.hypot(o.x-prev.x,o.y-prev.y)<28)||null;
          if(selected){selected.x=p.x;selected.y=p.y;if(Math.hypot(p.x-410,p.y-140)<43){selected.done=true;selected=null;changed=true;}}
        }else for(const o of pieces){if(o.done)continue;const t=len?clamp(((o.x-prev.x)*dx+(o.y-prev.y)*dy)/len,0,1):0;if(Math.hypot(o.x-prev.x-t*dx,o.y-prev.y-t*dy)<27){o.done=true;changed=true;}}
        const n=pieces.filter(p=>p.done).length;status.textContent=n+' de 8 cuidados';done.disabled=n<8;
        if(changed){audioInit();sfx(a.kind==='garden'?'cut':'click');}draw();
      }
      cv.addEventListener('pointerdown',e=>{if(held!==null||e.button>0)return;e.preventDefault();held=e.pointerId;cv.setPointerCapture(held);last=point(e);act(last,last);});
      cv.addEventListener('pointermove',e=>{if(held!==e.pointerId)return;const p=point(e);act(p,last);last=p;});
      for(const name of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(name,e=>{if(held===e.pointerId){held=null;last=null;selected=null;draw();}});
      cv.addEventListener('keydown',e=>{const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!dir&&e.code!=='Space')return;e.preventDefault();e.stopPropagation();const p=dir?{x:clamp(key.x+dir[0]*14,0,480),y:clamp(key.y+dir[1]*14,0,280)}:key;if(e.shiftKey||e.code==='Space')act(p,key);else{selected=null;key=p;draw();}});
      done.onclick=()=>{if(finished||pieces.some(p=>!p.done))return;finished=true;done.disabled=true;const ok=complete(a);closeModal();if(ok)sfx('leaf');else toast('Este cuidado não está mais disponível.','',4);};
      draw();cv.focus({preventScroll:true});
    });
  }
  function tips(){
    if(S.mode!=='play'||S.paused||colony.alarm>0||colony.starveT>0||!$('modal').hidden||colony.time<(colony.manualTipAt||0))return;
    if(!Array.isArray(colony.manualTips))colony.manualTips=[];
    const opts=[
      ['cut','<b>Uma pequena ajuda</b>Clique em folhas ou pétalas, inclusive as avulsas, e escolha Recortar para ajudar as cortadeiras.','leaf',()=>plants.some(p=>p.leaves.some(L=>ECO.cuttableLeaf(p,L)))||piles.some(leafPile)],
      ['brood','<b>Uma nova geração</b>Toque em um ovo, larva ou pupa para ajudar as babás.','egg',()=>brood.some(b=>!b.dead&&!b.carried)],
      ['clean','<b>Um lar mais limpo</b>Use a lupa em uma câmara para ajudar a organizar os resíduos.','dig',()=>colony.waste>=1&&world.stats.trashCells.some(i=>world.junk[i]<4)],
      ['garden','<b>Cultivando a vida</b>Use a lupa em um fragmento do jardim para preparar o substrato.','fungus',()=>colony.leafCulture?.some(validBatch)]
    ];
    const tip=opts.find(([id,,,test])=>!colony.manualTips.includes(id)&&test());
    if(tip){colony.manualTips.push(tip[0]);colony.manualTipAt=colony.time+DAY*.75;toast(tip[1],'',7,null,tip[2]);saveSoon();}
    else colony.manualTipAt=colony.time+DAY*.25;
  }
  return {action,open,record,tips,leafPile,colorBit,complete};
})();
