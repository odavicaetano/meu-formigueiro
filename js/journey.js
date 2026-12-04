'use strict';
// Expedição subterrânea: projeção em perspectiva por raycasting, sem WebGL ou dependências.
// Galerias de reconhecimento independentes: não escavam nem alteram o terreno do ninho.
const COLONY_JOURNEY=(()=>{
  const W=480,H=270,MW=13,MH=11,N=MW*MH,HOME=MW+1;
  const dirs=[[1,0],[0,1],[-1,0],[0,-1]],labels=['Leste','Sul','Oeste','Norte'];
  const themes=[
    {name:'Galeria das raízes',walls:['#67452e','#a17b53'],finds:[['Raízes finas','Raízes liberam compostos orgânicos e estruturam o solo.'],['Grãos minerais','A textura e a porosidade do solo influenciam a escavação.'],['Passagem de minhoca','Minhocas abrem galerias que favorecem a circulação de ar e água.']]},
    {name:'Galeria da umidade',walls:['#534333','#8d7859'],finds:[['Solo úmido','A umidade ajuda a manter a estabilidade do solo e do fungo.'],['Fibras vegetais','Restos vegetais servem de abrigo e alimento a pequenos organismos.'],['Pedra porosa','Pequenos poros podem reter água e abrigar microrganismos.']]},
    {name:'Galeria profunda',walls:['#533b2c','#936d51'],finds:[['Camada compacta','A compactação altera a dificuldade de abrir novos túneis.'],['Raiz antiga','Raízes em decomposição deixam espaços no solo.'],['Galeria natural','Passagens subterrâneas podem conectar diferentes regiões do solo.']]}
  ];
  let model=null,owner=null,cv=null,g=null,raf=0,busy=false,texture=null,held=null,drag=null,returnTo=null,activeEntrance=null;
  const offerCache=new WeakMap();
  const relics=[['Semente dourada','Escavação +5% por nível','dig','#e4bd67'],['Néctar âmbar','Deslocamento das operárias +3% por nível','speed','#e2a958'],['Esporo luminoso','Experiência profissional +15% por nível','xp','#b1cb83']];
  function level(i){return Math.min(3,Math.max(0,Math.floor(Number(colony.journeyRelics?.[i])||0)));}
  function bonus(kind){const i=kind==='dig'?0:kind==='speed'?1:kind==='xp'?2:-1;return i<0?1:1+level(i)*(i===0?.05:i===1?.03:.15);}
  function collection(){return relics.map((r,i)=>({name:r[0],desc:r[1],level:level(i)}));}
  const pos=i=>[i%MW,Math.floor(i/MW)];
  const cell=(x,y)=>y*MW+x;
  const bit=n=>1<<n;
  function countBits(n){return Number(!!(n&1))+Number(!!(n&2))+Number(!!(n&4));}
  function build(seed,round){
    let rng=((Math.floor(Number(seed)||1)^Math.imul(round+1,0x9e3779b1))>>>0)||1;
    const rand=()=>{rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return (rng>>>0)/4294967296;};
    const walls=new Uint8Array(N).fill(1),stack=[HOME];walls[HOME]=0;
    while(stack.length){
      const i=stack[stack.length-1],[x,y]=pos(i);
      const choices=dirs.map(([dx,dy])=>[x+dx*2,y+dy*2,dx,dy]).filter(([xx,yy])=>xx>0&&xx<MW-1&&yy>0&&yy<MH-1&&walls[cell(xx,yy)]);
      if(!choices.length){stack.pop();continue;}
      const [xx,yy,dx,dy]=choices[Math.floor(rand()*choices.length)];walls[cell(x+dx,y+dy)]=0;walls[cell(xx,yy)]=0;stack.push(cell(xx,yy));
    }
    // Algumas conexões alternativas reduzem corredores longos sem saída.
    const joins=[];
    for(let y=1;y<MH-1;y++)for(let x=1;x<MW-1;x++){
      const i=cell(x,y);if(!walls[i])continue;
      if((!walls[i-1]&&!walls[i+1])||(!walls[i-MW]&&!walls[i+MW]))joins.push(i);
    }
    for(let k=0;k<4&&joins.length;k++){const j=Math.floor(rand()*joins.length);walls[joins.splice(j,1)[0]]=0;}
    const dist=new Int16Array(N).fill(-1),queue=[HOME];dist[HOME]=0;
    for(let k=0;k<queue.length;k++){const i=queue[k],[x,y]=pos(i);for(const [dx,dy] of dirs){const j=cell(x+dx,y+dy);if(!walls[j]&&dist[j]<0){dist[j]=dist[i]+1;queue.push(j);}}}
    const max=Math.max(...dist),targets=[],pool=queue.filter(i=>dist[i]>=4);
    for(const fraction of [.35,.62,.88]){
      const desired=Math.max(4,max*fraction);
      const candidates=pool.filter(i=>!targets.includes(i)).sort((a,b)=>{
        const spacing=i=>targets.length?Math.min(...targets.map(j=>Math.abs(pos(i)[0]-pos(j)[0])+Math.abs(pos(i)[1]-pos(j)[1]))):4;
        return Math.abs(dist[a]-desired)-Math.abs(dist[b]-desired)-.7*(Math.min(5,spacing(a))-Math.min(5,spacing(b)));
      });targets.push(candidates[0]);
    }
    return {walls,dist,targets,theme:themes[round%themes.length]};
  }
  function roundNumber(){return Math.max(0,Math.min(999999,Math.floor(Number(colony.journeyCompleted)||0)));}
  function prepare(){
    const round=roundNumber();model=build(world.seed,round);
    let r=colony.journeyState;
    if(!Array.isArray(r)||r[0]!==round||!Number.isInteger(r[1])||r[1]<0||r[1]>=N||model.walls[r[1]]||!Number.isInteger(r[2])||r[2]<0||r[2]>3){
      const face=dirs.findIndex(([dx,dy])=>!model.walls[HOME+dx+dy*MW]);
      r=[round,HOME,Math.max(0,face),0,[HOME]];colony.journeyState=r;
    }
    r[3]=Number.isInteger(r[3])?r[3]&7:0;
    r[4]=Array.isArray(r[4])?[...new Set(r[4].filter(i=>Number.isInteger(i)&&i>=0&&i<N&&!model.walls[i]))]:[HOME];
    if(!r[4].includes(r[1]))r[4].push(r[1]);owner=r;return r;
  }
  function makeTexture(){
    const t=makeCanvas(64,64),p=t.getContext('2d');
    p.fillStyle=model.theme.walls[1];p.fillRect(0,0,64,64);
    if(typeof ART!=='undefined'&&ART.paper){p.save();p.globalAlpha=.22;p.drawImage(ART.paper,0,0,64,64);p.restore();}
    for(let i=0;i<260;i++){const x=hash1(i*29+7)*64,y=hash1(i*19+9)*64;p.fillStyle=i%2?'rgba(255,222,170,.16)':'rgba(36,20,12,.22)';p.fillRect(x,y,1+hash1(i*11)*3,1+hash1(i*13)*2);}
    for(let k=0;k<5;k++){p.strokeStyle=k%2?'#816044':'#795337';p.globalAlpha=.36;p.lineWidth=1.4;p.beginPath();p.moveTo(0,8+k*12);p.bezierCurveTo(16,1+k*12,38,15+k*12,64,6+k*12);p.stroke();}p.globalAlpha=1;
    return t;
  }
  function cast(x,y,dx,dy){
    let mx=Math.floor(x),my=Math.floor(y);
    const ddx=Math.abs(1/(dx||1e-9)),ddy=Math.abs(1/(dy||1e-9)),sx=dx<0?-1:1,sy=dy<0?-1:1;
    let ax=(dx<0?x-mx:mx+1-x)*ddx,ay=(dy<0?y-my:my+1-y)*ddy,side=0,dist=1;
    for(let i=0;i<MW+MH+8;i++){
      if(ax<ay){dist=ax;ax+=ddx;mx+=sx;side=0;}else{dist=ay;ay+=ddy;my+=sy;side=1;}
      if(mx<0||my<0||mx>=MW||my>=MH||model.walls[cell(mx,my)])break;
    }
    const hit=side===0?y+dy*dist:x+dx*dist;
    return {d:Math.max(.045,dist),side,u:hit-Math.floor(hit)};
  }
  function render(x,y,a,gait=0,moving=false){
    if(!g||!cv?.isConnected||!model)return;
    const horizon=H*.43,dx=Math.cos(a),dy=Math.sin(a),px=-dy*.65,py=dx*.65;
    const ceil=g.createLinearGradient(0,0,0,horizon);ceil.addColorStop(0,'#291b14');ceil.addColorStop(1,model.theme.walls[0]);g.fillStyle=ceil;g.fillRect(0,0,W,horizon);
    const floor=g.createLinearGradient(0,horizon,0,H);floor.addColorStop(0,'#38261b');floor.addColorStop(1,model.theme.walls[1]);g.fillStyle=floor;g.fillRect(0,horizon,W,H-horizon);
    // 120 texture strips instead of a full 3D mesh; correct perpendicular distances.
    const rays=120,depth=new Float32Array(rays);
    for(let i=0;i<rays;i++){
      const f=2*(i+.5)/rays-1,r=cast(x,y,dx+px*f,dy+py*f);depth[i]=r.d;
      const h=Math.min(H*5,H*.82/r.d),top=horizon-h*.54,left=i*4,tex=Math.floor(r.u*63);
      g.drawImage(texture,tex,0,1,64,left,top,4.1,h);
      g.fillStyle='rgba(28,18,12,'+Math.min(.87,.12+r.d*.085+(r.side?.15:0))+')';g.fillRect(left,top,4.1,h);
    }
    // Pistas tridimensionais: apenas se a observação estiver de fato visível no corredor.
    const sprites=[{i:HOME,id:-1},...model.targets.map((i,id)=>({i,id}))].map(o=>({...o,rx:o.i%MW+.5-x,ry:Math.floor(o.i/MW)+.5-y})).map(o=>({...o,z:o.rx*dx+o.ry*dy,l:o.rx*(-dy)+o.ry*dx})).filter(o=>o.z>.26&&Math.abs(o.l/o.z)<.85).sort((a,b)=>b.z-a.z);
    for(const o of sprites){
      const sx=W/2+o.l/o.z*W/1.3,ray=Math.max(0,Math.min(rays-1,Math.floor(sx/4)));
      if(depth[ray]<o.z-.12)continue;
      const sy=horizon+H*.30/o.z,r=Math.min(23,Math.max(4,19/o.z)),done=o.id>=0&&(owner[3]&bit(o.id));
      g.save();g.translate(sx,sy);g.strokeStyle=done?'#9bb775':'#f3d38a';g.fillStyle=done?'#799751':'#d8aa61';g.lineWidth=1.5;
      g.beginPath();g.ellipse(0,0,r,r*.55,0,0,TAU);g.fill();g.stroke();
      g.strokeStyle='#fff0c9';g.lineWidth=1.2;g.beginPath();
      if(o.id===-1){g.moveTo(-r*.45,0);g.lineTo(0,-r*.5);g.lineTo(r*.45,0);g.moveTo(0,-r*.5);g.lineTo(0,r*.4);}else if(done){g.moveTo(-r*.45,0);g.lineTo(-r*.1,r*.22);g.lineTo(r*.5,-r*.35);}else{g.moveTo(0,-r*.5);g.lineTo(0,r*.12);g.moveTo(0,r*.33);g.lineTo(0,r*.35);}g.stroke();g.restore();
    }
    // A mesma formiga vetorial do simulador, vista por trás.
    g.save();g.globalAlpha=.22;g.fillStyle='#1d150f';g.beginPath();g.ellipse(W/2,H*.86,24,10,0,0,TAU);g.fill();g.restore();
    drawAnt(g,W/2,H*.86,-Math.PI/2,3.25,gait,moving,null,'worker',gait,{});
    const vignette=g.createRadialGradient(W/2,horizon,65,W/2,horizon,245);vignette.addColorStop(0,'rgba(22,14,9,0)');vignette.addColorStop(1,'rgba(22,14,9,.52)');g.fillStyle=vignette;g.fillRect(0,0,W,H);
  }
  function map(){
    const m=$('journeyMap');if(!m)return;const p=m.getContext('2d'),u=10;
    p.clearRect(0,0,m.width,m.height);
    const visited=new Set(owner[4]);for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){
      const i=cell(x,y);if(!visited.has(i))continue;p.fillStyle='#ae895d';p.fillRect(x*u+1,y*u+1,u-2,u-2);
    }
    for(const i of owner[4]){const [x,y]=pos(i);for(const [dx,dy] of dirs){const j=cell(x+dx,y+dy);if(!model.walls[j]&&!visited.has(j)){p.fillStyle='#ddd1b3';p.fillRect((x+dx)*u+3,(y+dy)*u+3,u-6,u-6);}}}
    const [hx,hy]=pos(HOME);p.fillStyle='#789453';p.fillRect(hx*u+2,hy*u+2,6,6);
    for(let n=0;n<3;n++)if(owner[3]&bit(n)){const [x,y]=pos(model.targets[n]);p.fillStyle='#dfb761';p.fillRect(x*u+2,y*u+2,6,6);}
    const [x,y]=pos(owner[1]);p.save();p.translate(x*u+5,y*u+5);p.rotate(owner[2]*Math.PI/2);p.fillStyle='#9c4e31';p.beginPath();p.moveTo(5,0);p.lineTo(-4,-4);p.lineTo(-4,4);p.closePath();p.fill();p.restore();
  }
  function status(message=''){
    if(!$('journeyStatus'))return;
    const n=countBits(owner[3]),home=owner[1]===HOME;
    $('journeyStatus').textContent=message||(n===3?(home?'Alimentos reunidos. Retornando à colônia...':'Alimentos reunidos! Volte ao ponto verde no mapa.'):'Explore as passagens e recolha três fragmentos de alimento raro.');
    $('journeyCount').textContent=n+' de 3 fragmentos · '+labels[owner[2]];
    $('journeyProgress').value=n;
    const list=$('journeyFinds');if(list)list.innerHTML=model.theme.finds.map(([name,desc],i)=>'<div class="fact'+(owner[3]&bit(i)?'':' locked')+'">'+(owner[3]&bit(i)?'<b>'+esc(name)+'</b>'+esc(desc):'Observação ainda não encontrada')+'</div>').join('');
    if(n===3&&home&&!busy){finish();return;}
    map();
  }
  function discover(){
    const i=model.targets.indexOf(owner[1]);
    if(i<0||owner[3]&bit(i)){status();return;}
    owner[3]|=bit(i);audioInit();sfx('careReward');
    status('Fragmento recolhido · '+model.theme.finds[i][0]+'. '+model.theme.finds[i][1]);saveSoon();
  }
  function move(command){
    if(!live()||owner!==colony.journeyState||busy)return;
    const old=owner[1],dir=owner[2],a=dir*Math.PI/2;
    let next=old,nd=dir,angle=a;
    if(command==='left'){nd=(dir+3)%4;angle=a-Math.PI/2;}else if(command==='right'){nd=(dir+1)%4;angle=a+Math.PI/2;}
    else{
      const [dx,dy]=dirs[dir],k=command==='back'?-1:1;next=old+k*(dx+dy*MW);
      if(model.walls[next]!==0){audioInit();sfx('click');return;}
    }
    owner[1]=next;owner[2]=nd;if(!owner[4].includes(next))owner[4].push(next);saveSoon();
    const [x,y]=pos(old),[nx,ny]=pos(next);
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(reduced){render(nx+.5,ny+.5,nd*Math.PI/2);discover();return;}
    busy=true;const start=performance.now();
    const frame=now=>{
      if(!live()||owner!==colony.journeyState){busy=false;raf=0;return;}
      const t=Math.min(1,(now-start)/180),u=t*t*(3-2*t);
      render(x+.5+(nx-x)*u,y+.5+(ny-y)*u,a+(angle-a)*u,t*8,old!==next);
      if(t<1)raf=requestAnimationFrame(frame);else{busy=false;raf=0;discover();}
    };raf=requestAnimationFrame(frame);
  }
  function finish(){
    if(busy||owner!==colony.journeyState||owner[1]!==HOME||owner[3]!==7)return;
    const round=roundNumber(),kind=round%3,old=level(kind);
    colony.journeyRelics=relics.map((_,i)=>level(i));colony.journeyRelics[kind]=Math.min(3,old+1);
    if(!Array.isArray(colony.journeyArchive))colony.journeyArchive=[];
    colony.journeyArchive.push([round,Math.floor(colony.time/DAY)+1,kind]);colony.journeyArchive=colony.journeyArchive.slice(-30);
    colony.journeyCompleted=round+1;colony.journeyState=null;
    if(activeEntrance){colony.journeyLastSite=activeEntrance[0];colony.journeyEntrances=entrances().filter(r=>r!==activeEntrance);activeEntrance=null;}
    colony.journeyNext=colony.time+DAY*rr(.65,1.15);held=null;drag=null;
    recordEcoAchievement('journeyCompleted');recordEcoAchievement('journeyObservations',3);
    ECO.log('uma expedição subterrânea retornou com três observações');
    saveSoon();audioInit();closeModal();sfx('careReward');if(returnTo)S.eventCamera={...returnTo};toast(old<3?'<b>'+relics[kind][0]+' recuperado!</b>'+relics[kind][1]+' · nível '+(old+1)+'/3.':'<b>Expedição concluída!</b>Alimento raro registrado na coleção. O bônus já está no nível máximo.','good',7,null,'leaf');
  }
  function open(item){
    const m=marker(item);if(!m)return false;
    if(S.mode!=='play'||S.restoreBusy||!S.loaded||COLONY_CARE.isCleaning())return;
    if(colony.founding||!ants.some(a=>!a.dead&&['min','med'].includes(a.caste))){toast('A primeira operária precisa nascer antes da expedição.','',5);return;}
    cancelAnimationFrame(raf);busy=false;held=null;drag=null;activeEntrance=item.ref;returnTo={x:m.x,y:m.y,z:Math.max(cam.z,2)};prepare();texture=makeTexture();
    if(!S.paused){S.paused=true;S.modalPaused=true;}
    closeQuickMenu();closeHudStat(false);hideInspect();selectTool('hand');
    openModal('<div class="journey-game"><header class="journey-head"><div><b>'+esc(model.theme.name)+'</b><small>Jornada '+(owner[0]+1)+' · '+esc(relics[owner[0]%3][0])+'</small></div><button id="mClose" type="button" class="cozy-close" aria-label="Sair e salvar">'+cozyCloseSVG+'</button></header><div class="journey-stage"><canvas id="journeyView" width="'+W+'" height="'+H+'" tabindex="0" aria-label="Arraste para caminhar e virar. Use também as setas ou WASD."></canvas><canvas id="journeyMap" width="130" height="110" aria-label="Mapa explorado. Verde: entrada."></canvas><div class="journey-hint" id="journeyHint">Arraste e segure para andar ou virar</div></div><div class="journey-info"><b id="journeyCount"></b><progress id="journeyProgress" max="3" value="0"></progress><p id="journeyStatus" role="status"></p><small>Ao retornar à entrada com os três fragmentos, o alimento raro é registrado automaticamente.</small></div><details class="journey-notes"><summary>Descobertas e coleção</summary><div id="journeyFinds"></div>'+relics.map((r,i)=>'<div class="fact"><b>'+esc(r[0])+' · nível '+level(i)+'/3</b>'+esc(r[1])+'</div>').join('')+'</details></div>',()=>{
      cv=$('journeyView');g=cv.getContext('2d');const [x,y]=pos(owner[1]);render(x+.5,y+.5,owner[2]*Math.PI/2);discover();
      $('mClose').onclick=()=>{held=null;drag=null;saveSoon();closeModal();if(returnTo)S.eventCamera={...returnTo};};
      cv.addEventListener('pointerdown',down);cv.addEventListener('pointermove',pointerMove);for(const k of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(k,up);
      cv.addEventListener('keydown',key);cv.addEventListener('keyup',()=>{held=null;});cv.addEventListener('blur',()=>{held=null;});
      cv.focus({preventScroll:true});saveSoon();
    });
    return true;
  }
  function live(){return !!cv?.isConnected&&!$('modal').hidden&&!$('modal').classList.contains('cozy-closing')&&S.mode==='play'&&owner===colony.journeyState;}
  function down(e){if(!live()||drag||e.button!==0)return;e.preventDefault();audioInit();cv.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,at:performance.now()};held='forward';$('journeyHint').hidden=true;drive(drag);}
  function pointerMove(e){if(!drag||drag.id!==e.pointerId)return;e.preventDefault();const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.max(Math.abs(dx),Math.abs(dy))<12)return;held=Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'forward':'back');}
  function up(e){if(drag?.id!==e.pointerId)return;held=null;drag=null;}
  function drive(token){if(!held||!live()||drag!==token)return;move(held);setTimeout(()=>drive(token),held==='left'||held==='right'?260:195);}
  function key(e){
    if(!live())return;
    const command={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'forward',ArrowDown:'back',a:'left',d:'right',w:'forward',s:'back'}[e.key];
    if(command){e.preventDefault();e.stopImmediatePropagation();audioInit();move(command);}
  }
  // Pontos temporários na terra comum, independentes das câmaras e da malha de navegação.
  const neighbors=i=>[i-1,i+1,i-GW,i+GW];
  function plainTunnel(i){return world.cell[i]===DUG&&world.walk[i]&&!world.room[i]&&world.water[i]<.2&&!world.plan[i]&&world.fields.out[i]!==UNREACH;}
  function validEntrance(i){
    if(!Number.isInteger(i)||i<=GW*(SURF+3)||i>=NCELL-GW*2||cx(i)<3||cx(i)>GW-4||cy(i)<=world.top[cx(i)]+3||world.room[i]||world.plan[i]||world.treasure.has(i)||world.water[i]>.15)return false;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(world.room[i+dy*GW+dx])return false;
    const n=neighbors(i);if(world.cell[i]===SOIL)return n.some(plainTunnel);
    // Só um trecho estreito de túnel, nunca o interior de uma câmara ampla.
    return plainTunnel(i)&&n.filter(j=>world.cell[j]===SOIL).length>=2;
  }
  function entrances(){
    if(!Array.isArray(colony.journeyEntrances)){
      const old=colony.journeyEntrance?.[0];colony.journeyEntrances=validEntrance(old)?[[old,colony.time+DAY*.9]]:[];
      delete colony.journeyEntrance;
    }
    return colony.journeyEntrances;
  }
  function distance(a,b){return Math.abs(cx(a)-cx(b))+Math.abs(cy(a)-cy(b));}
  function discovered(i){
    if(colony.founding||!Number.isInteger(i)||cy(i)<SURF+4||world.room[i])return;
    colony.journeyCandidate=i;
  }
  function chooseSite(rows){
    const opts=new Set(),prev=colony.journeyLastSite;
    for(const i of world.stats.dugCells||[]){
      if(!plainTunnel(i))continue;
      for(const j of neighbors(i))if(world.cell[j]===SOIL&&validEntrance(j))opts.add(j);
      if(validEntrance(i))opts.add(i);
    }
    const allowed=[...opts].filter(i=>rows.every(r=>distance(i,r[0])>=6)&&(!Number.isInteger(prev)||distance(i,prev)>=5));
    if(!allowed.length)return null;
    const soil=allowed.filter(i=>world.cell[i]===SOIL),pool=soil.length?soil:allowed;
    const candidate=colony.journeyCandidate,near=Number.isInteger(candidate)?pool.filter(i=>distance(i,candidate)<=5):[];
    const choices=near.length&&Math.random()<.6?near:pool;
    return choices[Math.floor(Math.random()*choices.length)];
  }
  function marker(item){
    if(item?.journeyEvent!==true||!entrances().includes(item.ref)||item.ref[1]<=colony.time||!validEntrance(item.ref[0]))return null;
    const i=item.ref[0];return {item,x:cx(i)*CS+CS/2,y:cy(i)*CS+CS/2,icon:'journey',label:'Ponto de exploração',priority:2};
  }
  function markers(){
    if(S.mode!=='play'||!S.loaded||S.restoreBusy)return [];
    return entrances().slice(0,2).filter(r=>Array.isArray(r)).map(r=>{if(!offerCache.has(r))offerCache.set(r,{journeyEvent:true,ref:r});return marker(offerCache.get(r));}).filter(Boolean);
  }
  function tick(){
    if(S.mode!=='play'||!S.loaded||S.restoreBusy||S.paused||colony.founding||COLONY_CARE.isCleaning()||!$('modal').hidden||world.fieldsDirty)return;
    if(!ants.some(a=>!a.dead&&['min','med'].includes(a.caste)))return;
    const old=entrances(),now=colony.time,rows=old.filter(r=>Array.isArray(r)&&Number.isFinite(r[1])&&r[1]>now&&validEntrance(r[0])).slice(0,2);
    if(rows.length!==old.length){
      const lost=old.find(r=>Array.isArray(r)&&!rows.includes(r));
      if(lost)colony.journeyLastSite=lost[0];
      colony.journeyEntrances=rows;colony.journeyNext=Math.max(Number(colony.journeyNext)||0,now+DAY*rr(.22,.5));saveSoon();
    }
    if(rows.length>=2||now<(Number(colony.journeyNext)||0))return;
    const i=chooseSite(rows);
    if(i==null){colony.journeyNext=now+DAY*.2;return;}
    const row=[i,now+DAY*rr(1.2,2.1)];entrances().push(row);colony.journeyCandidate=null;colony.journeyNext=now+DAY*rr(.45,.8);
    const item={journeyEvent:true,ref:row};offerCache.set(row,item);
    toast('<b>Um novo ponto de exploração</b>Uma abertura surgiu na terra. Procure a marca verde no mapa.','',13,item,'journey');saveSoon();
  }
  function tap(w){const m=markers().find(m=>Math.hypot(w.x-m.x,w.y-m.y)<clamp(10/scale(),CS*.6,CS*1.4));return !!m&&open(m.item);}
  function draw(V){
    for(const m of markers()){
      if(m.x<V.x0||m.x>V.x1||m.y<V.y0||m.y>V.y1)continue;
      const r=Math.max(CS*.65,9/scale()),x=m.x,y=m.y;ctx.save();
      ctx.fillStyle='#4b3829';ctx.beginPath();ctx.ellipse(x,y,r*.89,r*.7,-.15,0,TAU);ctx.fill();
      ctx.fillStyle='#29271b';ctx.beginPath();ctx.ellipse(x,y+r*.07,r*.56,r*.48,-.15,0,TAU);ctx.fill();
      ctx.lineWidth=1.6/scale();ctx.strokeStyle='#89a970';ctx.setLineDash([3/scale(),2/scale()]);ctx.beginPath();ctx.ellipse(x,y,r*1.04,r*.88,0,0,TAU);ctx.stroke();ctx.setLineDash([]);
      ctx.fillStyle='#bad392';ctx.beginPath();ctx.arc(x+r*.7,y-r*.66,Math.max(1.1,2.4/scale()),0,TAU);ctx.fill();ctx.restore();
    }
  }
  GOALS.push({id:'journey_first',title:'Exploradora subterrânea',category:'Exploração',text:'Conclua uma <b>expedição subterrânea</b> e retorne à entrada.',check:()=>roundNumber()>=1,prog:()=>Math.min(1,roundNumber())+'/1 jornada',bonus:false},
    {id:'journey_three',title:'Conhecedora do solo',category:'Exploração',text:'Conclua <b>três expedições subterrâneas</b>.',check:()=>roundNumber()>=3,prog:()=>Math.min(3,roundNumber())+'/3 jornadas',bonus:false});
  let nextScan=0;const oldHUD=updateHUD;updateHUD=function(){const now=performance.now();if(now>=nextScan){nextScan=now+1000;tick();}return oldHUD();};
  const oldTrail=drawTrail;drawTrail=function(V){oldTrail(V);draw(V);};
  return {open,build,discovered,marker,markers,tap,bonus,collection};
})();
