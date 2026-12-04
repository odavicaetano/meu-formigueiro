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
  let model=null,owner=null,cv=null,g=null,raf=0,busy=false,texture=null;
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
    $('journeyStatus').textContent=message||(n===3?(home?'Tudo registrado! Conclua a expedição.':'Todas as descobertas registradas. Volte ao ponto verde no mapa.'):'Explore as passagens e encontre três sinais no solo.');
    $('journeyCount').textContent=n+' de 3 observações · '+labels[owner[2]];
    $('journeyProgress').value=n;
    const list=$('journeyFinds');if(list)list.innerHTML=model.theme.finds.map(([name,desc],i)=>'<div class="fact'+(owner[3]&bit(i)?'':' locked')+'">'+(owner[3]&bit(i)?'<b>'+esc(name)+'</b>'+esc(desc):'Observação ainda não encontrada')+'</div>').join('');
    $('journeyFinish').disabled=!(n===3&&home);
    const [x,y]=pos(owner[1]),[dx,dy]=dirs[owner[2]];
    $('journeyForward').disabled=!!model.walls[cell(x+dx,y+dy)];
    $('journeyBack').disabled=!!model.walls[cell(x-dx,y-dy)];
    map();
  }
  function discover(){
    const i=model.targets.indexOf(owner[1]);
    if(i<0||owner[3]&bit(i)){status();return;}
    owner[3]|=bit(i);audioInit();sfx('careReward');
    status(model.theme.finds[i][0]+': '+model.theme.finds[i][1]);saveSoon();
  }
  function move(command){
    if(!cv?.isConnected||owner!==colony.journeyState||busy)return;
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
      if(!cv?.isConnected||owner!==colony.journeyState){busy=false;raf=0;return;}
      const t=Math.min(1,(now-start)/180),u=t*t*(3-2*t);
      render(x+.5+(nx-x)*u,y+.5+(ny-y)*u,a+(angle-a)*u,t*8,old!==next);
      if(t<1)raf=requestAnimationFrame(frame);else{busy=false;raf=0;discover();}
    };raf=requestAnimationFrame(frame);
  }
  function finish(){
    if(busy||owner!==colony.journeyState||owner[1]!==HOME||owner[3]!==7)return;
    const round=roundNumber();
    if(!Array.isArray(colony.journeyArchive))colony.journeyArchive=[];
    colony.journeyArchive.push([round,Math.floor(colony.time/DAY)+1]);colony.journeyArchive=colony.journeyArchive.slice(-30);
    colony.journeyCompleted=round+1;colony.journeyState=null;
    recordEcoAchievement('journeyCompleted');recordEcoAchievement('journeyObservations',3);
    ECO.log('uma expedição subterrânea retornou com três observações');
    saveSoon();audioInit();sfx('careReward');closeModal();toast('Expedição concluída! As observações foram registradas na história da colônia.','good',6,null,'dig');
  }
  function open(){
    if(S.mode!=='play'||S.restoreBusy||!S.loaded||COLONY_CARE.isCleaning())return;
    if(colony.founding||!ants.some(a=>!a.dead&&['min','med'].includes(a.caste))){toast('A primeira operária precisa nascer antes da expedição.','',5);return;}
    cancelAnimationFrame(raf);busy=false;prepare();texture=makeTexture();
    if(!S.paused){S.paused=true;S.modalPaused=true;}
    closeQuickMenu();closeHudStat(false);hideInspect();selectTool('hand');
    openModal('<div class="achievement-heading"><span class="achievement-badge">'+svg('dig')+'</span><div><h2>Expedição subterrânea</h2><p class="small-note">'+esc(model.theme.name)+' · Jornada '+(owner[0]+1)+'</p></div></div><canvas id="journeyView" width="'+W+'" height="'+H+'" tabindex="0" aria-label="Vista da galeria subterrânea. Use as setas para andar e virar." style="display:block;width:100%;height:auto;border-radius:12px;background:#493225;touch-action:manipulation"></canvas><div style="display:flex;gap:10px;align-items:center;margin:10px 0"><canvas id="journeyMap" width="130" height="110" style="width:104px;height:88px;flex:none;background:#eee3ca;border:1px solid var(--line);border-radius:9px" aria-label="Mapa de passagens visitadas. Verde: entrada. Laranja: jogador."></canvas><div style="flex:1;min-width:0"><b id="journeyCount"></b><progress class="achievement-progress" id="journeyProgress" max="3" value="0"></progress><p class="small-note" id="journeyStatus" role="status"></p></div></div><div class="actions" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px"><button id="journeyLeft" aria-label="Virar à esquerda">↶ Esquerda</button><button id="journeyForward" aria-label="Andar para frente">↑ Avançar</button><button id="journeyRight" aria-label="Virar à direita">Direita ↷</button><button id="journeyBack" style="grid-column:2" aria-label="Andar para trás">↓ Voltar</button></div><p class="small-note">Use as setas ou os botões. A colônia fica em pausa; a jornada é salva e pode ser retomada. Não há limite de tempo nem perda de recursos.</p><details><summary>Observações desta jornada</summary><div id="journeyFinds"></div></details><details><summary>Expedições anteriores ('+roundNumber()+')</summary>'+((Array.isArray(colony.journeyArchive)?colony.journeyArchive:[]).filter(r=>Array.isArray(r)&&Number.isInteger(r[0])&&r[0]>=0&&Number.isFinite(r[1])).slice(-30).reverse().map(r=>'<div class="fact"><b>'+esc(themes[r[0]%themes.length].name)+'</b>Dia '+Math.floor(r[1])+' · 3 observações registradas</div>').join('')||'<p class="small-note">Nenhuma expedição concluída.</p>')+'</details><div class="actions"><button id="mClose">Sair e salvar</button><button class="primary" id="journeyFinish" disabled>Concluir jornada</button></div>',()=>{
      cv=$('journeyView');g=cv.getContext('2d');const [x,y]=pos(owner[1]);render(x+.5,y+.5,owner[2]*Math.PI/2);discover();
      for(const [id,command] of [['journeyLeft','left'],['journeyRight','right'],['journeyForward','forward'],['journeyBack','back']])$(id).onclick=()=>{audioInit();move(command);};
      $('mClose').onclick=()=>{saveSoon();closeModal();};$('journeyFinish').onclick=finish;
      $('sheet').addEventListener('keydown',key,true);
      cv.focus({preventScroll:true});saveSoon();
    });
  }
  function key(e){
    if(!cv?.isConnected)return;
    const command={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'forward',ArrowDown:'back',a:'left',d:'right',w:'forward',s:'back'}[e.key];
    if(command){e.preventDefault();e.stopImmediatePropagation();audioInit();move(command);}
  }
  function menu(){
    if($('quickMenu').querySelector('[data-q="journey"]'))return;
    const anchor=$('quickMenu').querySelector('[data-q="fieldwork"]')||$('quickMenu').querySelector('[data-q="history"]');if(!anchor)return;
    const b=document.createElement('button');b.type='button';b.dataset.q='journey';b.setAttribute('role','menuitem');
    b.innerHTML=svg('dig')+'<span><b>Expedição subterrânea</b><small>Explore na perspectiva de uma formiga</small></span>';
    b.onclick=()=>{closeQuickMenu();audioInit();sfx('uiDrop');open();};anchor.after(b);
  }
  GOALS.push({id:'journey_first',title:'Exploradora subterrânea',category:'Exploração',text:'Conclua uma <b>expedição subterrânea</b> e retorne à entrada.',check:()=>roundNumber()>=1,prog:()=>Math.min(1,roundNumber())+'/1 jornada',bonus:false},
    {id:'journey_three',title:'Conhecedora do solo',category:'Exploração',text:'Conclua <b>três expedições subterrâneas</b>.',check:()=>roundNumber()>=3,prog:()=>Math.min(3,roundNumber())+'/3 jornadas',bonus:false});
  const original=refreshMenuNotices;refreshMenuNotices=function(){original();menu();};menu();
  return {open,build};
})();
