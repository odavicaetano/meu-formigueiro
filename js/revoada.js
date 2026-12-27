'use strict';
// Revoada: a pessoa guia uma içá pelo céu, desvia dos pássaros, junta sementes e escolhe onde pousar.
// O voo é só uma lembrança bonita da revoada real: nenhuma formiga da colônia depende dele.
const MF_REVOADA = (() => {
  const {calmo,tinge,suave,sorteio,torrao,pedra,tela,terra,poeira,pintarPoeira}=MF_CENA;
  const TRECHOS=[11,11,12], PASSAROS=[2.7,2.05,1.55], VELOZ=[30,36,42];

  // ---------- convite ----------
  const pode=()=>!S.visita&&!isObservationMode()&&colony.time<(colony.revoadaAte||0)&&!!(world.entrances||[]).length;
  function convite(){
    if(!(world.entrances||[]).length||!MF_CENA.livre('revoada'))return false;
    colony.revoadaAte=colony.time+DAY*.5;MF_CENA.convidar('revoada','<b>Hora da revoada!</b>Guie uma içá pelo céu.','flight');return true;
  }
  function lugar(){
    const v=reproductives.find(a=>a.sex==='F'&&(a.state==='flying'||a.state==='departing')),e=v?clamp(Math.round(v.x/CS),1,GW-2):world.entrances[0];
    if(e===undefined)return null;const i=surfCell(e);return {x:cx(i)*CS+CS/2,y:cy(i)*CS-CS*6};
  }
  const marcador=item=>{if(!pode())return null;const p=lugar();return p?{item,...p,icon:'flight',priority:2}:null;};

  // ---------- cenário ----------
  const LUGARES=['pedra','agua','terra'];
  function medir(q,antes){
    const m=q.m;m.chao=m.emPe?SH*.85:SH*.83;m.u*=m.emPe?.82:1;m.alto=m.topo+m.u*7;m.baixo=m.chao-m.u*9;m.lote=Math.min(SW*.27,m.u*46);
    if(antes){const kx=SW/antes.sw,ky=v=>lerp(m.alto,m.baixo,(v-antes.alto)/(antes.baixo-antes.alto));q.x0*=kx;q.y0=ky(q.y0);q.ax*=kx;q.ay=ky(q.ay);for(const l of [q.aves,q.sementes])for(const o of l){o.x*=kx;o.y=ky(o.y);}}
    else{q.x0=q.ax=SW*.28;q.y0=q.ay=lerp(m.alto,m.baixo,.45);}
    pintarFundo(q);
  }
  function pintarFundo(q){
    const m=q.m,u=m.u,rnd=sorteio(77),R=(a,b)=>a+(b-a)*rnd();
    // fim de tarde, com lua nascendo
    const [ceu,g]=tela();let c=g.createLinearGradient(0,0,0,m.chao);c.addColorStop(0,'#2d3a68');c.addColorStop(.42,'#7a5f8c');c.addColorStop(.74,'#d98f72');c.addColorStop(1,'#f3c58b');g.fillStyle=c;g.fillRect(0,0,SW,SH);
    for(let k=0;k<70;k++){const y=rnd()**1.7*m.chao*.6;g.fillStyle='rgba(255,250,225,'+R(.15,.8)*(1-y/m.chao)+')';const s=R(.8,2);g.fillRect(rnd()*SW,y,s,s);}
    const lx=SW*.80,ly=m.topo+m.H*.13,lr=Math.max(16,u*4.6);c=g.createRadialGradient(lx,ly,lr*.5,lx,ly,lr*4);c.addColorStop(0,'rgba(255,240,205,.42)');c.addColorStop(1,'rgba(255,240,205,0)');g.fillStyle=c;g.fillRect(lx-lr*4,ly-lr*4,lr*8,lr*8);
    c=g.createRadialGradient(lx-lr*.3,ly-lr*.3,0,lx,ly,lr);c.addColorStop(0,'#fffbea');c.addColorStop(1,'#ecdcb6');g.fillStyle=c;ellipse(g,lx,ly,lr,lr);g.fill();g.fillStyle='rgba(196,176,138,.35)';for(const [a,b,r] of [[-.3,.1,.2],[.25,-.3,.14],[.3,.35,.17]]){ellipse(g,lx+a*lr,ly+b*lr,r*lr,r*lr*.9);g.fill();}
    q.ceu=ceu;
    // colinas do mapa, já com a luz do entardecer
    if(!ART.hills)buildSkyArt();const est=ECO.seasonInfo(),dpr=Math.min(DPR,2);
    q.colinas=[0,1].map(k=>{const im=seasonalHill(k,est),h=m.H*(k?.30:.38)+u*4,e=h/im.height,w=im.width*e,cv=makeCanvas(Math.ceil(w*dpr),Math.ceil(h*dpr)),x=cv.getContext('2d');x.drawImage(im,0,0,cv.width,cv.height);x.globalCompositeOperation='source-atop';const l=x.createLinearGradient(0,0,0,cv.height);l.addColorStop(0,k?'rgba(74,48,84,.42)':'rgba(140,92,124,.5)');l.addColorStop(1,k?'rgba(44,38,58,.5)':'rgba(196,122,108,.46)');x.fillStyle=l;x.fillRect(0,0,cv.width,cv.height);return {cv,w,h};});
    // chão que se repete sem emenda
    const L=q.faixa=Math.max(720,Math.ceil(SW*.9)),ca=u*7,H=SH-m.chao+ca,cv=makeCanvas(Math.ceil(L*dpr),Math.ceil(H*dpr)),s=cv.getContext('2d');s.setTransform(dpr,0,0,dpr,0,ca*dpr);
    const base=soilColorAt(CS*3).slice(0,3).map(Number),tom=k=>base.map(v=>clamp(v*k,0,255)),dobra=(x,f)=>{f(x);if(x<60)f(x+L);if(x>L-60)f(x-L);},alt=x=>Math.sin(x/L*TAU*2)*u*.5;
    c=s.createLinearGradient(0,0,0,H-ca);c.addColorStop(0,rgb(tom(.92)));c.addColorStop(1,rgb(tom(.6)));s.fillStyle=c;s.beginPath();s.moveTo(0,H);for(let x=0;x<=L;x+=10)s.lineTo(x,alt(x));s.lineTo(L,alt(L));s.lineTo(L,H);s.fill();
    for(let k=0;k<L*(H-ca)/420;k++){const x=rnd()*L,y=R(u*1.5,H-ca),r=R(1.2,u*.9),t=tom(R(.62,1.05)),l=rnd;dobra(x,X=>torrao(s,X,y,r,t,l,.6));}
    for(let k=0;k<7;k++){const x=rnd()*L,y=R(u*4,H-ca),r=u*R(.7,1.6),a=R(-.4,.4),t=R(-40,-10);dobra(x,X=>pedra(s,X,y,r,a,t));}
    s.lineCap='round';for(let k=0;k<L/(u*.34);k++){const x=rnd()*L,h=u*R(1.6,4.8),a=R(-.4,.4)*h,b=R(-.8,.8)*h,cor=rgb([[78,104,58],[98,124,64],[60,84,52],[124,134,74]][rnd()*4|0]);s.lineWidth=Math.max(1,u*R(.18,.36));s.strokeStyle=cor;dobra(x,X=>{s.beginPath();s.moveTo(X,alt(x)+u*.8);s.quadraticCurveTo(X+a,alt(x)-h*.55,X+b,alt(x)-h);s.stroke();});}
    q.chao=cv;q.chaoH=H;q.chaoCa=ca;
    q.lotes=Object.fromEntries(LUGARES.map(id=>[id,pintarLote(q,id,tom)]));
  }
  // Cada lugar de pouso se explica pelo desenho: pedra lisa, poça e terra fofa.
  function pintarLote(q,id,tom){
    const m=q.m,u=m.u,w=m.lote,h=u*22,a=w/2,rnd=sorteio(id.length*91+3),R=(p,z)=>p+(z-p)*rnd(),dpr=Math.min(DPR,2),cv=makeCanvas(Math.ceil((w+u*8)*dpr),Math.ceil(h*dpr)),g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,(a+u*4)*dpr,u*12*dpr);
    if(id==='pedra'){
      for(const [x,y,r] of [[-a*.42,u*.6,a*.34],[a*.46,u*.8,a*.3],[0,-u*.6,a*.52]]){g.save();g.translate(x,y);g.scale(1,Math.min(1,u*8.5/r));pedra(g,0,0,r,R(-.05,.05),R(-34,-14));g.restore();}
      for(let k=0;k<9;k++)pedra(g,R(-a,a),u*R(2,3.6),u*R(.5,1.2),R(-.4,.4),R(-34,0));
    }else if(id==='agua'){
      for(let k=0;k<90;k++){const t=rnd()*TAU;torrao(g,Math.cos(t)*a*.98,u*1.6+Math.sin(t)*u*3.6,R(1.4,u*.95),tom(R(.5,.8)),rnd,.6);}
      let c=g.createLinearGradient(0,-u*2,0,u*5);c.addColorStop(0,'#e0a487');c.addColorStop(.45,'#7f7d9a');c.addColorStop(1,'#33516b');g.fillStyle=c;ellipse(g,0,u*1.5,a*.92,u*3.1);g.fill();
      g.strokeStyle='rgba(255,240,214,.6)';g.lineWidth=Math.max(1,u*.22);for(const [x,y,l] of [[-a*.3,u*.6,a*.24],[a*.25,u*1.7,a*.3],[-a*.1,u*2.7,a*.2]]){g.beginPath();g.moveTo(x-l,y);g.quadraticCurveTo(x,y-u*.5,x+l,y);g.stroke();}
    }else{
      const c=g.createLinearGradient(0,-u*4,0,u*4);c.addColorStop(0,'#b47a4c');c.addColorStop(1,'#7a4a2d');g.fillStyle=c;g.beginPath();g.moveTo(-a,u*2);g.bezierCurveTo(-a*.6,-u*1,-a*.45,-u*3.4,0,-u*3.2);g.bezierCurveTo(a*.45,-u*3.4,a*.6,-u*1,a,u*2);g.bezierCurveTo(a*.5,u*5,-a*.5,u*5,-a,u*2);g.fill();
      for(let k=0;k<230;k++){const x=R(-1,1),topo=-u*3.2*(1-Math.abs(x)**1.7);torrao(g,x*a*.97,lerp(topo,u*3.2,rnd()),R(1.3,u*1.05),tinge([178,118,74],R(.7,1.1)),rnd,1);}
      g.lineCap='round';for(const s of [-1,1]){const x=s*a*.72,y=-u*.6;g.strokeStyle='#7f9c50';g.lineWidth=u*.4;g.beginPath();g.moveTo(x,y+u*1.4);g.quadraticCurveTo(x+s*u*.3,y-u*1.5,x,y-u*3);g.stroke();for(const l of [-1,1]){g.fillStyle='#93b55c';ellipse(g,x+l*u*1.1,y-u*3.3,u*1.25,u*.62,l*-.5);g.fill();}}
    }
    return {cv,w:w+u*8,h,oy:u*12};
  }

  // ---------- partida ----------
  function inicio(nivel){
    const ordem=[...LUGARES].sort(()=>Math.random()-.5);
    return {trecho:-1,rolar:0,vel:1,aves:[],sementes:[],penas:[],pegas:0,vistas:0,susto:0,livre:0,vy:0,proxAve:2.2,proxSem:1,relogio:0,ordem,desloc:null,pousada:null,mao:null,bater:0};
  }
  const xLote=(q,k)=>SW/2+(k-1)*SW*.325+(q.desloc||0);
  function passo(q,dt,concluir){
    const m=q.m,u=m.u,larg=clamp(SW/900,.62,1.25);
    if(q.fase==='entra'){if(q.entra>=1&&q.t>1.1){q.fase='voa';q.trecho=0;q.relogio=0;}}
    if(q.fase==='voa'){
      q.relogio+=dt;if(q.relogio>=TRECHOS[q.trecho]){
        q.trecho++;q.relogio=0;
        if(q.trecho>=TRECHOS.length){q.fase='pouso';q.desloc=SW*1.15;q.texto('Escolha onde pousar.');audioInit();sfx('gameStar',1);}
        else{q.texto(q.trecho===1?'Mais pássaros à vista!':'Última parte do voo!');audioInit();sfx('gameStar',q.trecho-1);}
      }else q.texto();
    }
    // velocidade do vento: um susto só atrasa por um instante
    q.livre=Math.max(0,q.livre-dt);q.susto=Math.max(0,q.susto-dt);q.vel+=((q.susto>0?.3:1)-q.vel)*Math.min(1,dt*4);
    let v=u*VELOZ[clamp(q.trecho,0,2)]*larg*q.vel*(1+q.nivel*.05)*dt;
    if(q.desloc!==null){v=Math.min(v,q.desloc*1.5*dt);q.desloc=Math.max(0,q.desloc-v-(q.desloc>0?dt*4:0));}
    if(q.pousada)v=0;q.rolar+=v;
    if(q.fase==='voa'){
      q.proxSem-=dt;q.proxAve-=dt;const resta=TRECHOS[q.trecho]-q.relogio;
      if(q.proxSem<=0){q.proxSem=rr(1.5,2.1);const y=rr(m.alto+u*2,m.baixo-u*2),n=1+(Math.random()<.45)+(q.trecho&&Math.random()<.3);for(let k=0;k<n;k++){q.sementes.push({x:SW+u*(6+k*9),y:clamp(y+Math.sin(k*1.4)*u*4,m.alto,m.baixo),f:rr(0,6)});q.vistas++;}}
      if(q.proxAve<=0&&(resta>2.5||q.trecho<2)){
        q.proxAve=PASSAROS[q.trecho]*rr(.85,1.2)-q.nivel*.1;const y=Math.random()<.5?clamp(q.y0+rr(-6,6)*u,m.alto,m.baixo):rr(m.alto,m.baixo);
        q.aves.push({x:SW+u*16,y,y0:y,k:Math.random()<.5?'sabia':'bird',v:u*rr(20,30)*larg*(1+q.trecho*.14),f:rr(0,6),amp:u*(q.trecho?rr(2,6):rr(0,2)),s:u*rr(.52,.64)});if(Math.random()<.25){audioInit();sfx('bird');}
      }
    }
    for(const s of q.sementes){
      s.x-=v;s.y+=Math.sin(q.t*1.6+s.f)*u*.9*dt;const dx=q.x0-s.x,dy=q.y0-s.y,d=Math.hypot(dx,dy);
      if(d<u*13&&q.susto<=0){s.x+=dx*dt*4.5;s.y+=dy*dt*4.5;}
      if(d<u*5.6&&q.susto<=0&&!s.fim){s.fim=true;q.pegas++;audioInit();sfx('gamePoint',q.pegas-1);poeira(q,s.x,s.y,5,'255,236,180',.7);}
    }
    q.sementes=q.sementes.filter(s=>!s.fim&&s.x>-u*8);
    for(const a of q.aves){
      a.x-=v*.35+a.v*dt;a.y=a.y0+Math.sin(q.t*1.5+a.f)*a.amp;
      if(!q.livre&&!q.pousada&&Math.hypot((a.x-q.x0)/1.35,a.y-q.y0)<u*7.2){q.susto=.95;q.livre=2.1;q.vy+=(q.y0<a.y?-1:1)*u*46;audioInit();sfx('scare');for(let k=0;k<5&&!calmo();k++)q.penas.push({x:a.x,y:a.y,vx:rr(-20,24),vy:rr(-26,4),r:rr(0,6),t:0,c:a.k==='sabia'?'#cd8248':'#efc33a'});}
    }
    q.aves=q.aves.filter(a=>a.x>-u*20);
    for(const p of q.penas){p.t+=dt;p.x+=(p.vx+Math.sin(p.t*5+p.r)*18)*dt-v;p.vy+=(26-p.vy)*dt*1.6;p.y+=p.vy*dt;p.r+=dt*2;}if(q.penas.length)q.penas=q.penas.filter(p=>p.t<2.2);
    // a içá segue o dedo com leveza
    if(!q.pousada){
      const baixo=q.fase==='pouso'&&q.desloc<u*4?m.chao-u*2:m.baixo,tx=clamp(q.ax,u*8,q.fase==='pouso'?SW-u*8:SW*.68),ty=clamp(q.ay,m.alto,baixo),k=Math.min(1,dt*(q.susto>0?1.2:5.2)),ax=q.x0,ay=q.y0;
      q.vy*=Math.exp(-dt*5);q.x0+=(tx-q.x0)*k;q.y0=clamp(q.y0+(ty-q.y0)*k+q.vy*dt,m.alto-u*2,baixo);
      q.incl=lerp(q.incl||0,clamp((q.y0-ay)/dt/(u*70),-.55,.55),Math.min(1,dt*8));
      if(q.fase==='pouso'&&q.desloc<u*3&&!q.livre&&q.y0>m.chao-u*8.5){
        let n=-1;for(let j=0;j<3;j++)if(Math.abs(q.x0-xLote(q,j))<m.lote*.56)n=j;const id=q.ordem[n];
        if(id==='terra'){q.pousada={t:0,x:xLote(q,n)};q.mao=null;q.x0=q.pousada.x;q.texto('Terra fofinha! Ótima escolha.');audioInit();sfx('soilDrop');poeira(q,q.x0,m.chao-u*3,10);}
        else if(id){q.livre=1;q.ay=lerp(m.alto,m.baixo,.4);q.vy=-u*70;audioInit();if(id==='agua'){sfx('careWater');poeira(q,q.x0,m.chao,12,'196,226,232');}else{sfx('careCrumb');poeira(q,q.x0,m.chao-u*4,5,'200,186,170');}q.texto(id==='agua'?'Aí ela se molha! Tente outro lugar.':'Muito duro para cavar! Tente outro.');}
      }
    }else{
      const p=q.pousada,a=p.t;p.t+=dt;q.y0=m.chao-u*4.2;q.incl=0;
      if(a<.7&&p.t>=.7&&!calmo())for(const s of [-1,1])q.penas.push({asa:s,x:q.x0-u*3,y:q.y0-u*2,vx:s*rr(14,24),vy:-30,r:s,t:-.6,c:'#fff'});
      if(p.t>1.2&&p.t<2.9&&Math.random()<dt*22)poeira(q,q.x0+rr(-3,5)*u,m.chao-u*2.6,2);if(a<1.3&&p.t>=1.3){audioInit();sfx('soilDrop');}
      if(a<1.05&&p.t>=1.05)fotografar(q);
      if(p.t>=2.7&&q.fase!=='fim')concluir(q.vistas?clamp(q.pegas/(q.vistas*.7),0,1):1,1.7);
    }
  }
  function toque(q,tipo,x,y){
    if(q.pousada)return;if(tipo==='up'||tipo==='cancel'){q.mao=null;return;}
    // no celular ela voa um pouco acima do dedo, para não ficar escondida
    q.mao=true;q.ax=x;q.ay=y-(q.dedo?q.m.u*8:0);
  }

  // ---------- desenho ----------
  function semente(g,x,y,s,t){
    g.save();g.translate(x,y);g.rotate(Math.sin(t*1.3)*.22);g.scale(s,s);
    g.strokeStyle='rgba(255,250,232,.95)';g.lineWidth=.22;g.lineCap='round';g.beginPath();for(let k=-4;k<=4;k++){const a=k*.27;g.moveTo(0,-.4);g.lineTo(Math.sin(a)*3.4,-.4-Math.cos(a)*3.4);}g.moveTo(0,-.4);g.lineTo(0,2.2);g.stroke();
    g.fillStyle='#fffdf2';for(let k=-4;k<=4;k++){const a=k*.27;ellipse(g,Math.sin(a)*3.4,-.4-Math.cos(a)*3.4,.42,.42);g.fill();}
    g.fillStyle='#8a5a2c';ellipse(g,0,3.1,.75,1.35);g.fill();g.fillStyle='#d8a45c';ellipse(g,-.2,2.7,.28,.6);g.fill();g.restore();
  }
  function pintar(q,g){
    const m=q.m,u=m.u,t=q.t,manso=calmo();g.drawImage(q.ceu,0,0,SW,SH);
    if(ART.clouds)for(let k=0;k<5;k++){const w=m.W*(.26+k%3*.1)+110,h=w*.42,L=SW+w*2,x=((k*L*.29-q.rolar*(.05+k*.008))%L+L)%L-w;g.save();g.globalAlpha*=.5;g.drawImage(ART.clouds[k%ART.clouds.length],x,m.topo+m.H*(.05+(k*.37%1)*.34),w,h);g.restore();}
    q.colinas.forEach((c,k)=>{const y=m.chao-c.h+u*(k?3:1);let x=-((q.rolar*(k?.3:.12))%c.w);for(;x<SW;x+=c.w)g.drawImage(c.cv,x,y,c.w+1,c.h);});
    let x=-Math.round(q.rolar%q.faixa);for(;x<SW;x+=q.faixa-1)g.drawImage(q.chao,x,m.chao-q.chaoCa,q.faixa,q.chaoH);
    if(q.desloc!==null)q.ordem.forEach((id,k)=>{const l=q.lotes[id],X=xLote(q,k);if(X<SW+l.w)g.drawImage(l.cv,X-l.w/2,m.chao-l.oy,l.w,l.h);});
    // vaga-lumes
    if(!manso)for(let k=0;k<12;k++){const X=((hash1(k*13)*SW*1.2-q.rolar*.6)%(SW*1.2)+SW*1.2)%(SW*1.2)-20,Y=m.chao-u*(4+hash1(k*5)*16)+Math.sin(t*.9+k)*u*2,a=Math.max(0,Math.sin(t*1.7+k*2.1));g.fillStyle='rgba(236,244,150,'+.18*a+')';ellipse(g,X,Y,u*1.7,u*1.7);g.fill();g.fillStyle='rgba(250,255,190,'+.9*a+')';ellipse(g,X,Y,u*.36,u*.36);g.fill();}
    for(const s of q.sementes){const c=g.createRadialGradient(s.x,s.y,0,s.x,s.y,u*6.5);c.addColorStop(0,'rgba(255,240,190,.34)');c.addColorStop(1,'rgba(255,240,190,0)');g.fillStyle=c;g.fillRect(s.x-u*6.5,s.y-u*6.5,u*13,u*13);semente(g,s.x,s.y,u*.92,t+s.f);}
    for(const a of q.aves){g.save();g.translate(a.x,a.y+a.s*8);g.rotate(Math.cos(t*1.5+a.f)*-.05);g.scale(a.s,a.s);drawBird(g,{kind:a.k,state:'fly',x:0,y:0,dir:-1,t:0},t+a.f);g.restore();}
    ica(q,g,t);
    for(const p of q.penas){const a=clamp(1-p.t/2.2,0,1);g.save();g.globalAlpha*=a;g.translate(p.x,p.y);g.rotate(Math.sin(p.r)*.8);if(p.asa){g.fillStyle='rgba(244,247,240,.75)';g.strokeStyle='rgba(110,100,86,.5)';g.lineWidth=u*.12;ellipse(g,0,0,u*4.8,u*1.3);g.fill();g.stroke();}else{g.fillStyle=p.c;ellipse(g,0,0,u*1.5,u*.5);g.fill();}g.restore();}
    pintarPoeira(q,g);
  }
  function ica(q,g,t){
    const m=q.m,u=m.u,p=q.pousada;
    if(p){
      const cava=suave((p.t-1.2)/1.7),sem=p.t>.7;g.save();
      if(cava>0){g.fillStyle='rgba(34,15,7,.85)';ellipse(g,p.x+u*2,m.chao-u*2.1,u*(1+cava*4.6),u*(.4+cava*1.7));g.fill();g.beginPath();g.rect(0,0,SW,m.chao-u*1.6);g.clip();}
      drawAnt(g,p.x+cava*u*2.4,q.y0+cava*u*6.4,cava*.75,u*.98,t*14,cava>0&&cava<1,null,sem?'queen':'alate',t,{wings:!sem,flying:false});g.restore();return;
    }
    const s=q.susto>0?(1-q.susto/.95):1,giro=q.susto>0&&!calmo()?Math.sin(s*Math.PI)*1.5*Math.sin(s*12)*.6:0,pisca=q.livre>0&&q.fase==='voa'&&q.susto<=0?.62+.38*Math.abs(Math.sin(t*7)):1;
    g.save();g.globalAlpha*=pisca;const c=g.createRadialGradient(q.x0,q.y0,0,q.x0,q.y0,u*12);c.addColorStop(0,'rgba(255,238,196,.3)');c.addColorStop(1,'rgba(255,238,196,0)');g.fillStyle=c;g.fillRect(q.x0-u*12,q.y0-u*12,u*24,u*24);
    drawAnt(g,q.x0,q.y0+(calmo()?0:Math.sin(t*3)*u*.5),(q.incl||0)-.12+giro,u*.98,t*3,false,null,'alate',t,{flying:!calmo(),wings:true});g.restore();
  }

  // ---------- lembrança e prêmio ----------
  // A foto sai da própria cena, no instante do pouso.
  function fotografar(q){
    try{
      const m=q.m,l=Math.min(SW,SH-m.topo,m.u*78),x=clamp(q.pousada.x-l/2,0,SW-l),y=clamp(m.chao-l*.68,0,SH-l),c=makeCanvas(1000,1000);
      c.getContext('2d').drawImage(canvas,x*DPR,y*DPR,l*DPR,l*DPR,0,0,1000,1000);q.foto=c;
    }catch(e){console.warn('Foto da revoada',e);}
  }
  function premiar(q,f){
    const n=clamp(Math.round(f*3),1,3);recordEcoAchievement('journeySeeds',n);colony.revoadaAte=0;ECO.log('uma içá pousou longe do ninho e começou uma nova colônia');
    if(q.foto&&window.MF_FOTO?.guardarNoAlbum)MF_FOTO.guardarNoAlbum(MF_FOTO.montarPolaroid(q.foto),['revoada']);
    return {n,foto:!!q.foto};
  }
  function despedida(q){const n=q.premio.n;toast('<b>A nova rainha pousou!</b> '+n+(n>1?' sementes raras':' semente rara')+(q.premio.foto?' e uma foto no álbum.':'.'),'good',6,null,'flight');}
  const jogo=MF_CENA.criar({titulo:'Revoada',instrucao:'Pegue sementes e fuja dos pássaros.',final:'A nova rainha pousou!',nivel:'revoadaNivel',recuo:1.1,zoom:3,zFim:1.6,
    pode,lugar,inicio,medir,passo,toque,pintar,premiar,despedida,marcador,
    progresso:q=>q.fase==='pouso'||q.fase==='fim'?1:q.trecho<0?0:(TRECHOS.slice(0,q.trecho).reduce((a,b)=>a+b,0)+q.relogio)/TRECHOS.reduce((a,b)=>a+b,0)});
  return MF_CENA.registrar('revoada',Object.assign(jogo,{convite}));
})();
