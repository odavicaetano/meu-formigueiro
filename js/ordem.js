'use strict';
// Ordem na câmara: depois da chuva forte, a pessoa leva as crias espalhadas para os ninhos secos.
// A cena é pintada sobre o próprio berçário, com a mesma arte do mapa. É sempre opcional:
// sem ajuda, as formigas arrumam sozinhas. Errar não tira nada e sair no meio não muda a colônia.
const MF_ORDEM = (() => {
  const TIPOS=['egg','larva','pupa'], LEVAS=[4,6,8], TEMPO=[34,31,28], CHUVA_FORTE=.68;
  const calmo=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  let q=null, saindo=null;
  const tinge=(c,k)=>c.map(v=>clamp(v*k,0,255));
  const suave=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  const sorteio=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};

  // ---------- convite ----------
  const crias=()=>brood.filter(b=>!b.dead&&!b.carried);
  function podeConvidar(){
    return !S.visita&&!isObservationMode()&&!colony.founding&&!(colony.alarm>0)&&!colony.raid&&queen&&!queen.dead&&
      crias().length>=6&&(world.stats.nurseryCells||[]).length>=8;
  }
  function vigiar(){
    if(S.mode!=='play'||S.visita||isObservationMode())return;
    if(colony.rainLeft>0){colony.ordemChuva=Math.max(colony.ordemChuva||0,colony.stormPow||0);return;}
    if(!colony.ordemChuva||S.paused||colony.rain>.25||COLONY_CARE.isCleaning()||!$('modal').hidden)return;
    const forte=colony.ordemChuva>=CHUVA_FORTE, dia=Math.floor(colony.time/DAY);
    if(!forte||colony.ordemDia===dia){colony.ordemChuva=0;return;}
    if(!podeConvidar())return;
    colony.ordemChuva=0;colony.ordemDia=dia;colony.ordemAte=colony.time+DAY*.6;
    toast('<b>Crias espalhadas</b>A chuva bagunçou o berçário.','',14,{ordemEvent:true,icon:'egg'},'egg');
  }
  function centro(){
    const c=world.stats.nurseryCells||[];if(!c.length)return null;
    const mx=c.reduce((s,i)=>s+cx(i),0)/c.length,my=c.reduce((s,i)=>s+cy(i),0)/c.length;
    let m=c[0],d=1e9;for(const i of c){const e=Math.hypot(cx(i)-mx,cy(i)-my);if(e<d){d=e;m=i;}}
    return {x:cx(m)*CS+CS/2,y:cy(m)*CS+CS/2};
  }
  function marcador(item){
    if(!(colony.time<(colony.ordemAte||0))||!podeConvidar())return null;
    const p=centro();return p?{item,...p,icon:'egg',priority:2}:null;
  }

  // ---------- início e fim ----------
  function abrir(){
    if(q||S.mode!=='play'||!$('modal').hidden||COLONY_CARE.isCleaning()||!podeConvidar())return false;
    const p=centro();if(!p)return false;
    COLONY_CARE.prepararCena('Ordem na câmara');
    const nivel=clamp(Math.round(colony.ordemNivel||0),0,4);
    q={dono:colony,x:p.x,y:p.y,pausa:S.paused,cam:{x:cam.x,y:cam.y,z:cam.z},t:0,entra:0,fase:'entra',nivel,leva:-1,itens:[],
      babas:TIPOS.map(()=>({dx:0,olha:0,erra:0,passo:0})),socorro:[],graos:[],ponteiro:null,mao:null,agua:0,feitos:0,resolvidos:0,
      total:LEVAS.reduce((s,n)=>s+n+Math.min(nivel,3),0),motes:Array.from({length:16},()=>[Math.random(),Math.random(),Math.random()])};
    S.paused=true;saindo=null;document.body.classList.add('ordem-ativa');
    medir();TIPOS.forEach((tipo,n)=>q.itens.push({tipo,n,guardado:0,fixo:true,fase:Math.random()*9}));
    texto('Leve cada cria ao seu ninho.');return true;
  }
  function texto(t){if($('cleanCareText'))$('cleanCareText').textContent=t;if(q&&$('cleanCareProgress'))$('cleanCareProgress').style.width=100*q.resolvidos/q.total+'%';}
  function parar(){
    const o=q;if(!o)return;q=null;COLONY_CARE.encerrarCena();document.body.classList.remove('ordem-ativa');
    if(o.ponteiro!==null){try{if(canvas.hasPointerCapture(o.ponteiro))canvas.releasePointerCapture(o.ponteiro);}catch{}}
    if(o.dono!==colony||S.mode!=='play')return;
    S.paused=o.pausa;
    // No fim, a câmera recua e fica no berçário, para a pessoa ver o que arrumou.
    S.eventCamera=o.premio?{x:o.x,y:o.y,z:Math.max(camZMin(),2.6),rate:4}:{...o.cam};
    if(o.entra>.05){o.sai=o.entra;saindo=o;}
    if(o.premio){
      toast('<b>Berçário em ordem!</b> As crias crescem mais rápido por 1 dia.','good',5,null,'egg');
      if(!calmo())for(const b of o.premio.slice(0,14))addFx('sparkle',b.x+rr(-3,3),b.y+rr(-3,2),rr(.8,1.5));
    }
  }
  // O que a pessoa fez vale na colônia: crias soltas vão para o berçário e todas crescem mais rápido por um dia.
  function premiar(){
    const f=q.feitos/q.total;
    colony.criaBonus=+(1.15+.2*f).toFixed(3);colony.criaBonusAte=colony.time+DAY;colony.ordemAte=0;
    colony.ordemNivel=clamp(q.nivel+(f>=.85?1:f<.5?-1:0),0,4);
    const secas=(world.stats.nurseryCells||[]).filter(i=>world.walk[i]&&world.water[i]<.1),movidas=[];
    if(secas.length&&!earlyBroodCare())for(const b of brood){
      if(movidas.length>=q.feitos)break;
      if(b.dead||b.carried||b.feedClaim||world.room[b.ci]===ROOM_NURSERY)continue;
      b.claim=0; // quem ia buscar percebe e escolhe outra tarefa
      placeBrood(b,pick(secas));movidas.push(b);
    }
    q.premio=movidas.length?movidas:crias().filter(b=>world.room[b.ci]===ROOM_NURSERY);
    saveSoon();
  }
  const bonus=()=>colony.time<(colony.criaBonusAte||0)?clamp(colony.criaBonus||1,1,1.35):1;

  // ---------- medidas ----------
  function medir(){
    const painel=$('cleanCareHud')?.getBoundingClientRect(),topo=Math.round((painel?.bottom||76)+10),antes=q.m;
    const W=Math.min(SW-20,1120),x0=(SW-W)/2,y1=SH-Math.max(10,SH*.03),H=y1-topo;
    const u=clamp(Math.min(W/76,H/96),2.9,6.4),emPe=H>W*1.25,nw=emPe?W*.37:Math.min(W*.295,236,H*.62),nh=nw*.44,desce=emPe?nh*1.3:H*.035,ny=topo+(emPe?H*.21:Math.max(H*.27,u*9+nh*.4));
    const ninhos=[-1,0,1].map(k=>({x:SW/2+k*W*(emPe?.285:.31),y:ny+(k?0:desce),w:nw,h:nh}));
    const zona={x0:x0+W*.11,x1:x0+W*.89,y0:ny+desce+nh*.55+u*6,y1:y1-H*.10};
    const m=q.m={topo,x0,W,H,y1,u,ninhos,zona,sw:SW,sh:SH,dpr:DPR,seco:ny+desce+nh*.62};
    if(antes)for(const o of q.itens){
      const troca=(x,y)=>[lerp(zona.x0,zona.x1,(x-antes.zona.x0)/(antes.zona.x1-antes.zona.x0)),lerp(zona.y0,zona.y1,(y-antes.zona.y0)/(antes.zona.y1-antes.zona.y0))];
      if(o.x!==undefined)[o.x,o.y]=paraDentro(m,...troca(o.x,o.y));if(o.casaX!==undefined)[o.casaX,o.casaY]=paraDentro(m,...troca(o.casaX,o.casaY));
    }
    pintarCena(m);
  }
  // Dentro da câmara, com folga da parede.
  const dentro=(m,x,y)=>Math.abs((x-m.x0-m.W/2)/(m.W/2))**2.6+Math.abs((y-(m.topo+m.y1)/2)/(m.H/2))**2.6<.62;
  function paraDentro(m,x,y){const cx0=m.x0+m.W/2,cy0=(m.topo+m.y1)/2;for(let k=0;k<30&&!dentro(m,x,y);k++){x+=(cx0-x)*.06;y+=(cy0-y)*.06;}return [x,y];}
  function vaga(n,k){
    const a=q.m.ninhos[n],ordem=[5,6,1,2,9,4,7,0,3,8,10],j=ordem[k%11],linha=j<4?0:j<8?1:2,col=linha===2?j-8:j%4,qt=linha===2?3:4;
    return {x:a.x+(col-(qt-1)/2)*a.w*.178+(linha===1?a.w*.03:0),y:a.y-a.h*.20+linha*a.h*.21+((k*7)%3-1)*a.h*.03,s:Math.min(q.m.u*.86,a.w/38)};
  }

  // ---------- pintura do cenário ----------
  function contorno(m,folga=0,semente=11){
    const r=sorteio(semente),p=new Path2D(),n=64,cxx=m.x0+m.W/2,cyy=(m.topo+m.y1)/2,a=m.W/2+folga,b=(m.y1-m.topo)/2+folga,pts=[];
    const f1=r()*6,f2=r()*6,f3=r()*6;
    for(let k=0;k<n;k++){
      const t=k/n*TAU,c=Math.cos(t),s=Math.sin(t),e=2/2.9,o=1-.026*(1+Math.sin(t*3+f3))-.02*(1+Math.sin(t*7+f1))-.013*(1+Math.sin(t*13+f2))-.007*(1+Math.sin(t*23+f3));
      pts.push([cxx+Math.sign(c)*Math.abs(c)**e*a*o,cyy+Math.sign(s)*Math.abs(s)**e*b*o]);
    }
    for(let k=0;k<n;k++){const A=pts[k],B=pts[(k+1)%n],x=(A[0]+B[0])/2,y=(A[1]+B[1])/2;k?p.quadraticCurveTo(A[0],A[1],x,y):p.moveTo((pts[n-1][0]+A[0])/2,(pts[n-1][1]+A[1])/2),k||p.quadraticCurveTo(A[0],A[1],x,y);}
    p.closePath();return {p,pts};
  }
  // Torrão de terra: sombra embaixo, corpo e luz por cima.
  function torrao(g,x,y,r,cor,rnd,luz=1){
    const forma=(dx,dy,k)=>{g.beginPath();for(let j=0;j<7;j++){const a=j/7*TAU,q=r*k*(.78+.34*((Math.sin(x*3.1+j*2.3)+1)/2));const X=x+dx+Math.cos(a)*q,Y=y+dy+Math.sin(a)*q*.8;j?g.lineTo(X,Y):g.moveTo(X,Y);}g.closePath();g.fill();};
    g.fillStyle='rgba(28,12,5,.34)';forma(r*.12,r*.3,1.06);
    g.fillStyle=rgb(cor);forma(0,0,1);
    g.fillStyle=rgb(cor.map(v=>Math.min(255,v+34)),.55*luz);forma(-r*.16,-r*.24,.62);
  }
  function pedra(g,x,y,r,rot,tom){
    g.save();g.translate(x,y);g.rotate(rot);
    g.fillStyle='rgba(24,10,4,.4)';ellipse(g,r*.1,r*.24,r*1.12,r*.82);g.fill();
    const c=g.createLinearGradient(0,-r,0,r);c.addColorStop(0,rgb([196+tom,176+tom,158+tom]));c.addColorStop(.55,rgb([150+tom,126+tom,110+tom]));c.addColorStop(1,rgb([94+tom,72+tom,60+tom]));
    g.fillStyle=c;ellipse(g,0,0,r,r*.74);g.fill();
    g.fillStyle='rgba(255,246,232,.42)';ellipse(g,-r*.28,-r*.32,r*.4,r*.17,-.2);g.fill();
    g.strokeStyle='rgba(70,46,34,.28)';g.lineWidth=Math.max(.6,r*.05);g.beginPath();g.moveTo(-r*.5,r*.12);g.quadraticCurveTo(0,r*.3,r*.56,r*.02);g.stroke();
    g.restore();
  }
  function raiz(g,x,y,ang,comp,larg,rnd,nivel=0){
    const n=16;let px=x,py=y,a=ang;const pts=[[x,y,larg]];
    for(let k=1;k<=n;k++){a+=(rnd()-.5)*.38;px+=Math.cos(a)*comp/n;py+=Math.sin(a)*comp/n;pts.push([px,py,larg*(1-k/n*.86)]);}
    g.lineCap='round';g.lineJoin='round';
    for(const [dx,dy,cor,k] of [[1.5,2.4,'rgba(24,10,4,.35)',1.1],[0,0,'#8a6240',1],[-.12,-.2,'#c09a6c',.42]])
      for(let j=1;j<pts.length;j++){const A=pts[j-1],B=pts[j];g.strokeStyle=cor;g.lineWidth=Math.max(.6,B[2]*k);g.beginPath();g.moveTo(A[0]+dx*larg*.2,A[1]+dy*larg*.2);g.lineTo(B[0]+dx*larg*.2,B[1]+dy*larg*.2);g.stroke();}
    g.strokeStyle='rgba(196,162,118,.5)';g.lineWidth=.7;
    for(let j=3;j<pts.length;j+=2){const P=pts[j],L=(.4+rnd())*larg*2,s=rnd()<.5?-1:1;g.beginPath();g.moveTo(P[0],P[1]);g.quadraticCurveTo(P[0]+s*L*.5,P[1]+L*.2,P[0]+s*L,P[1]+L*.8);g.stroke();}
    if(nivel<1)for(const j of [6,10])raiz(g,pts[j][0],pts[j][1],ang+(rnd()-.5)*1.7,comp*.42,larg*.5,rnd,nivel+1);
  }
  function fungo(g,x,y,r,rnd){
    g.fillStyle='rgba(24,12,6,.32)';ellipse(g,x,y+r*.4,r*1.15,r*.5);g.fill();
    for(let k=0;k<46;k++){
      const a=rnd()*TAU,d=Math.sqrt(rnd())*r,s=r*(.12+rnd()*.17),X=x+Math.cos(a)*d,Y=y+Math.sin(a)*d*.55,t=205+rnd()*40;
      g.fillStyle='rgba(98,94,78,.5)';ellipse(g,X+s*.15,Y+s*.3,s,s*.85);g.fill();g.fillStyle=rgb([t,t-2,t-18]);ellipse(g,X,Y,s,s*.86);g.fill();
      g.fillStyle='rgba(255,255,250,.6)';ellipse(g,X-s*.25,Y-s*.3,s*.4,s*.26);g.fill();
    }
  }
  function pintarCena(m){
    const dpr=Math.min(DPR,2),px=m.px=Math.ceil(SW*.09),py=m.py=Math.ceil(SH*.09);
    const nova=(ox,oy)=>{const c=makeCanvas(Math.ceil((SW+ox*2)*dpr),Math.ceil((SH+oy*2)*dpr)),g=c.getContext('2d');g.setTransform(dpr,0,0,dpr,ox*dpr,oy*dpr);return [c,g];};
    m.frente=null;const [fundo,g]=nova(px,py),[frente,f]=(()=>{const fy=m.fy=Math.floor(Math.min(...m.ninhos.map(n=>n.y-n.h))),fh=m.fh=Math.ceil(Math.max(...m.ninhos.map(n=>n.y+n.h))-fy),c=makeCanvas(Math.ceil(SW*dpr),Math.ceil(fh*dpr)),g=c.getContext('2d');g.setTransform(dpr,0,0,dpr,0,-fy*dpr);return [c,g];})(),rnd=sorteio(Math.round(q.x*7+q.y)),R=(a,b)=>a+(b-a)*rnd();
    const solo=soilColorAt(q.y-SURF*CS).slice(0,3).map(Number),tom=(k,d=0)=>solo.map(v=>clamp(v*k+d,0,255)),area=SW*SH;
    // terra maciça
    let c=g.createLinearGradient(0,0,0,SH);c.addColorStop(0,rgb(tom(1.06)));c.addColorStop(1,rgb(tom(.86)));const tudo=()=>g.fillRect(-px,-py,SW+px*2,SH+py*2),RX=()=>R(-px,SW+px),RY=()=>R(-py,SH+py);g.fillStyle=c;tudo();
    for(let k=0;k<30;k++){const x=RX(),y=RY(),r=R(60,190),z=g.createRadialGradient(x,y,0,x,y,r),l=rnd()<.5;z.addColorStop(0,l?'rgba(255,190,130,.10)':'rgba(50,16,4,.13)');z.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=z;g.fillRect(x-r,y-r,r*2,r*2);}
    const graos=(alvo,n,claro)=>{for(let k=0;k<n;k++){const v=rnd();alvo.fillStyle=v<.5?'rgba(40,14,5,'+R(.08,.3)+')':claro+R(.06,.24)+')';const s=R(.5,2.1);alvo.fillRect(RX(),RY(),s,s*R(.6,1.2));}};
    graos(g,Math.min(15000,area/70|0),'rgba(255,214,168,');
    for(let k=0;k<area/5200;k++)torrao(g,RX(),RY(),R(2,7),tom(R(.78,1.12)),rnd,.7);
    for(let k=0;k<area/42000+5;k++)pedra(g,RX(),RY(),R(5,15),R(-.6,.6),R(-22,14));
    // cavidade
    const {p,pts}=contorno(m);m.borda=pts;
    g.save();g.shadowColor='rgba(30,10,3,.75)';g.shadowBlur=26*dpr;g.fillStyle='#3a2015';g.fill(p);g.restore();
    g.save();g.clip(p);
    c=g.createRadialGradient(SW/2,m.topo+m.H*.30,m.H*.06,SW/2,m.topo+m.H*.42,Math.max(m.W,m.H)*.66);
    c.addColorStop(0,'#8d6443');c.addColorStop(.42,'#6b4630');c.addColorStop(.8,'#472a1c');c.addColorStop(1,'#331b11');g.fillStyle=c;g.fillRect(0,0,SW,SH);
    graos(g,Math.min(13000,area/80|0),'rgba(255,220,176,');
    for(let k=0;k<area/1900;k++){const x=R(m.x0,m.x0+m.W),y=R(m.topo,m.y1),d=1-Math.abs(y-(m.topo+m.H*.36))/m.H;torrao(g,x,y,R(1.4,5.5),tinge([92+38*d,60+27*d,41+19*d],R(.74,1.12)),rnd,.6);}
    // túneis laterais, de onde vêm as crias e as ajudantes
    m.tuneis=[-1,1].map(l=>({x:SW/2+l*m.W*.485,y:m.topo+m.H*.60,l}));
    for(const t of m.tuneis){const r=clamp(Math.min(m.H*.11,m.W*.13),24,74),z=g.createRadialGradient(t.x,t.y,r*.2,t.x,t.y,r*1.25);z.addColorStop(0,'rgba(14,6,3,.95)');z.addColorStop(.62,'rgba(22,10,5,.78)');z.addColorStop(1,'rgba(30,14,7,0)');g.fillStyle=z;ellipse(g,t.x,t.y,r*1.25,r*1.1);g.fill();}
    for(let k=0;k<4;k++)raiz(g,m.x0+m.W*(.14+k*.24)+R(-20,20),m.topo-4,Math.PI/2+R(-.4,.4),m.H*R(.10,.19),clamp(m.u*R(.7,1.3),2,8),rnd);
    fungo(g,m.x0+m.W*.10,m.y1-m.H*.12,m.u*5.2,rnd);fungo(g,m.x0+m.W*.905,m.y1-m.H*.15,m.u*4.2,rnd);
    for(let k=0;k<7;k++)pedra(g,R(m.zona.x0,m.zona.x1),m.y1-R(.02,.09)*m.H,R(m.u*.9,m.u*2.3),R(-.4,.4),R(-34,-6));
    // luz quente de cima
    c=g.createRadialGradient(SW/2,m.topo-m.H*.05,0,SW/2,m.topo,m.H*.62);c.addColorStop(0,'rgba(255,206,142,.24)');c.addColorStop(1,'rgba(255,206,142,0)');g.fillStyle=c;g.fillRect(0,0,SW,SH);
    // sombra da borda para dentro
    g.lineJoin='round';for(let k=0;k<16;k++){g.strokeStyle='rgba(20,8,3,.06)';g.lineWidth=(6+k*8)*clamp(m.u/5,.55,1.2);g.stroke(p);}
    m.ninhos.forEach((n,k)=>ninho(g,n,rnd,false,m,k));
    g.restore();
    // borda esfarelada, com luz por baixo e sombra por cima
    for(const P of pts)for(let k=0;k<5;k++){const luz=P[1]>m.topo+m.H*.5;torrao(g,P[0]+R(-13,13),P[1]+R(-9,9),R(2,m.u*1.35),tom(luz?R(.95,1.25):R(.66,.92)),rnd,luz?1:.45);}
    m.ninhos.forEach((n,k)=>ninho(f,n,rnd,true,m,k));
    c=g.createRadialGradient(SW/2,SH*.45,Math.min(SW,SH)*.4,SW/2,SH/2,Math.max(SW,SH)*.74);c.addColorStop(0,'rgba(30,12,4,0)');c.addColorStop(1,'rgba(30,12,4,.42)');g.fillStyle=c;tudo();
    q.fundo=fundo;q.frente=frente;
  }
  // Ninho de terra fofa em duas camadas: a cama atrás das crias e a beirada na frente delas.
  function ninho(g,n,rnd,frente,m,lado){
    const R=(a,b)=>a+(b-a)*rnd(),a=n.w/2,b=n.h/2,terra=[158,106,68],ruga=lado*2.1;
    // o mesmo recorte irregular nas duas camadas
    const raio=t=>1+.045*Math.sin(t*3+ruga)+.035*Math.sin(t*5+ruga*2)+.02*Math.sin(t*9+ruga*3);
    const ponto=(t,k,dy=0)=>[n.x+Math.cos(t)*a*k*raio(t),n.y+dy+Math.sin(t)*b*k*raio(t)];
    const arco=(k,de,ate,dy,inicio)=>{for(let j=0;j<=40;j++){const P=ponto(lerp(de,ate,j/40),k,dy);j||!inicio?g.lineTo(P[0],P[1]):g.moveTo(P[0],P[1]);}};
    if(!frente){
      let c=g.createRadialGradient(0,0,0,0,0,1);c.addColorStop(0,'rgba(18,7,3,.62)');c.addColorStop(.6,'rgba(18,7,3,.34)');c.addColorStop(1,'rgba(18,7,3,0)');
      g.save();g.translate(n.x,n.y+b*.62);g.scale(a*1.34,b*1.5);g.fillStyle=c;g.beginPath();g.arc(0,0,1,0,TAU);g.fill();g.restore();
      for(let k=0;k<70;k++){const P=ponto(R(0,TAU),R(1.02,1.2),b*.16);torrao(g,P[0],P[1],R(1.4,m.u*.8),tinge([112,72,46],R(.7,1.1)),rnd,.6);}
      c=g.createLinearGradient(0,n.y-b,0,n.y+b*1.2);c.addColorStop(0,'#a8734a');c.addColorStop(.5,'#8a5b39');c.addColorStop(1,'#5a3622');g.fillStyle=c;g.beginPath();arco(1,0,TAU,b*.08,true);g.closePath();g.fill();
      for(let k=0;k<150;k++){const t=R(0,TAU),P=ponto(t,R(.80,1.04),b*.06);torrao(g,P[0],P[1],R(1.4,m.u*1.05),tinge(terra,R(.66,1.08)),rnd,.85);}
      g.save();g.beginPath();arco(.80,0,TAU,0,true);g.closePath();
      c=g.createRadialGradient(n.x,n.y+b*.45,0,n.x,n.y+b*.1,a*.84);c.addColorStop(0,'#7b5335');c.addColorStop(.6,'#573521');c.addColorStop(1,'#2c170d');g.fillStyle=c;g.fill();g.clip();
      for(let k=0;k<80;k++){const P=ponto(R(0,TAU),Math.sqrt(rnd())*.8);torrao(g,P[0],P[1],R(1,m.u*.6),tinge([104,68,44],R(.7,1.15)),rnd,.7);}
      g.lineCap='round';for(let k=0;k<70;k++){const P=ponto(R(0,TAU),Math.sqrt(rnd())*.78),l=R(4,12)*m.u/5,h=R(-.5,.5),v=R(-.5,.5)*l;g.strokeStyle=rnd()<.6?'rgba(222,186,134,.5)':'rgba(40,20,11,.45)';g.lineWidth=R(.7,1.6);g.beginPath();g.moveTo(P[0]-l,P[1]-v);g.quadraticCurveTo(P[0],P[1]+h*l,P[0]+l,P[1]+v);g.stroke();}
      c=g.createLinearGradient(0,n.y-b*.8,0,n.y+b*.1);c.addColorStop(0,'rgba(16,6,2,.62)');c.addColorStop(1,'rgba(16,6,2,0)');g.fillStyle=c;g.fillRect(n.x-a,n.y-b,a*2,b*2);g.restore();
      return;
    }
    const c=g.createLinearGradient(0,n.y,0,n.y+b*1.2);c.addColorStop(0,'#a8744b');c.addColorStop(.55,'#8a5b39');c.addColorStop(1,'#553220');g.fillStyle=c;
    g.beginPath();arco(1,0,Math.PI,b*.08,true);arco(.76,Math.PI,0,0,false);g.closePath();g.fill();
    for(let k=0;k<150;k++){const t=R(.02,.98)*Math.PI,d=R(.79,1.05),P=ponto(t,d,b*.06);torrao(g,P[0],P[1],R(1.5,m.u*1.15),tinge(terra,R(.70,1.12)*(1.16-.3*(d-.79)/.26)),rnd,.95);}
  }

  // ---------- levas, água e ajudantes ----------
  function proxima(){
    q.leva++;if(q.leva>=LEVAS.length){q.fase='fim';q.fimEm=q.t+1.7;premiar();texto('Berçário em ordem!');$('cleanCareHud')?.classList.add('care-celebrate');audioInit();sfx('gameWin');return;}
    const n=LEVAS[q.leva]+Math.min(q.nivel,3),z=q.m.zona,lista=[],pos=[];
    while(lista.length<n)lista.push(...[0,1,2].sort(()=>Math.random()-.5));lista.length=n;
    for(let k=0;k<n;k++){
      let melhor=null,nota=-1;
      for(let j=0;j<40;j++){const x=rr(z.x0,z.x1),y=rr(z.y0,z.y1);if(!dentro(q.m,x,y))continue;const d=pos.length?Math.min(...pos.map(o=>Math.hypot(o[0]-x,o[1]-y))):99;if(d>nota){nota=d;melhor=[x,y];}}
      melhor=melhor||paraDentro(q.m,rr(z.x0,z.x1),lerp(z.y0,z.y1,.3));pos.push(melhor);const t=q.m.tuneis[melhor[0]<SW/2?0:1];
      q.itens.push({tipo:TIPOS[lista[k]],n:lista[k],x:t.x,y:t.y,deX:t.x,deY:t.y,casaX:melhor[0],casaY:melhor[1],entra:-k*.09,fase:Math.random()*9,rumo:rr(0,TAU)});
    }
    q.fase='joga';q.relogio=-(q.leva?1.2:2.4);q.dura=TEMPO[q.leva]-q.nivel*2;q.agua=0;
    texto(['Leve cada cria ao seu ninho.','A água sobe mais rápido.','Última leva!'][q.leva]);
    audioInit();if(q.leva)sfx('gameStar',q.leva-1);
  }
  const nivelAgua=()=>lerp(q.m.y1+q.m.u*2,q.m.seco,q.agua);
  const livres=()=>q.itens.filter(o=>!o.fixo);
  function poeira(x,y,n,cor='196,150,104'){if(calmo())return;for(let k=0;k<n;k++)q.graos.push({x:x+rr(-10,10),y:y+rr(-3,4),vx:rr(-34,34),vy:rr(-44,-8),r:rr(1.2,q.m.u*.75),v:rr(.4,.8),t:0,cor});}
  function guardar(o,pessoa){
    o.fixo=true;o.guardado=0;o.deX=o.x;o.deY=o.y;o.vaga=q.itens.filter(p=>p!==o&&p.fixo&&p.n===o.n).length;o.pessoa=pessoa;
    q.resolvidos++;if(pessoa){q.feitos++;audioInit();sfx('gamePoint',q.feitos-1);}
    texto($('cleanCareText')?.textContent||'');
  }
  function socorrer(o){ // a água encostou: uma operária busca, sem perda
    o.socorrida=true;const t=q.m.tuneis[o.x<SW/2?0:1];q.socorro.push({o,x:t.x,y:t.y,passo:0,ida:true,h:0,casa:t});audioInit();sfx('careDrop');
  }
  function passo(dt){
    const m=q.m,z=m.zona,mansa=calmo();q.t+=dt;
    if(q.fase==='entra'){if(q.entra>=1&&q.t>1.1)proxima();}
    else if(q.fase==='joga'){
      q.relogio+=dt;const alvo=clamp(q.relogio/q.dura,0,1);q.agua+=(alvo-q.agua)*Math.min(1,dt*4);
      for(const o of livres()){
        if(o.entra<1){o.entra=Math.min(1,o.entra+dt/.75);const k=suave(o.entra);o.x=lerp(o.deX,o.casaX,k);o.y=lerp(o.deY,o.casaY,k)-Math.sin(k*Math.PI)*m.u*4;continue;}
        if(o.volta!==undefined){o.volta=Math.min(1,o.volta+dt/.45);const k=suave(o.volta);o.x=lerp(o.deX,o.casaX,k);o.y=lerp(o.deY,o.casaY,k);if(o.volta>=1)delete o.volta;continue;}
        if(o===q.mao||o.socorrida)continue;
        if(o.tipo==='larva'&&q.leva>0){o.rumo+=rr(-1.6,1.6)*dt;const v=m.u*(.7+q.leva*.35)*dt;const nx=clamp(o.x+Math.cos(o.rumo)*v,z.x0,z.x1),ny=clamp(o.y+Math.sin(o.rumo)*v,z.y0,z.y1);if(dentro(m,nx,ny)){o.x=nx;o.y=ny;}else o.rumo+=2.4;o.casaX=o.x;o.casaY=o.y;}
        if(nivelAgua()<o.y+m.u)socorrer(o);
      }
      if(!livres().length&&!q.socorro.some(s=>s.ida||s.o)){q.fase='respiro';q.ate=q.t+(mansa?.6:1.25);}
    }else if(q.fase==='respiro'){q.agua*=Math.exp(-dt*3.2);if(q.t>=q.ate)proxima();}
    else if(q.fase==='fim'){q.agua*=Math.exp(-dt*3);}
    // ajudantes da água
    for(const s of q.socorro){
      const a=m.ninhos[s.o?.n??0],alvo=s.ida?{x:s.o.x,y:s.o.y}:s.o?{x:a.x,y:a.y+a.h*.2}:s.casa,dx=alvo.x-s.x,dy=alvo.y-s.y,d=Math.hypot(dx,dy),v=m.H*(s.o&&!s.ida?.62:.85)*dt;
      s.h=Math.atan2(dy,dx);s.passo+=dt*15;
      if(d<=v+m.u*(s.ida?4:1)){
        if(s.ida)s.ida=false;else if(s.o){guardar(s.o,false);poeira(s.o.x,s.o.y,5);s.o=null;}else s.fim=true;
      }else{s.x+=dx/d*v;s.y+=dy/d*v;}
      if(s.o&&!s.ida){s.o.x=s.x+Math.cos(s.h)*m.u*4.6;s.o.y=s.y+Math.sin(s.h)*m.u*4.6;}
    }
    q.socorro=q.socorro.filter(s=>!s.fim);
    // babás acompanham a cria que está chegando
    q.babas.forEach((b,n)=>{
      const a=m.ninhos[n],novo=q.itens.find(o=>o.fixo&&o.n===n&&o.guardado>0&&o.guardado<1&&o.deX!==undefined);
      const perto=q.mao&&sobre(q.mao)===n;let alvo=novo?vaga(n,novo.vaga).x-a.x-m.u*3.2:perto?clamp(q.mao.x-a.x-m.u*3,-a.w*.42,a.w*.2):-a.w*.27+Math.sin(q.t*.5+n*2)*a.w*.05*(mansa?0:1);
      const antes=b.dx;b.dx+=(alvo-b.dx)*Math.min(1,dt*(novo?9:perto?5:1.6));b.passo+=(b.dx-antes)/m.u*1.7;b.anda=Math.abs(b.dx-antes)>dt*m.u*.8;
      b.olha+=((novo?1:perto?.6:0)-b.olha)*Math.min(1,dt*8);b.erra=Math.max(0,b.erra-dt*1.8);
    });
    for(const o of q.itens)if(o.fixo&&o.guardado<1){const antes=o.guardado;o.guardado=Math.min(1,o.guardado+dt/.62);if(antes<.82&&o.guardado>=.82&&o.vaga!==undefined){const v=vaga(o.n,o.vaga);poeira(v.x,v.y+m.u,8);if(o.pessoa)sfx('soilDrop');}}
    for(const p of q.graos){p.t+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=70*dt;p.vx*=1-dt*1.6;}
    if(q.graos.length)q.graos=q.graos.filter(p=>p.t<p.v);
  }
  function sobre(o){const m=q.m;let n=-1,d=1;m.ninhos.forEach((a,k)=>{const e=Math.hypot((o.x-a.x)/(a.w*.60),(o.y-a.y+a.h*.1)/(a.h*1.0+m.u*4));if(e<d){d=e;n=k;}});return n;}

  // ---------- toque ----------
  function toque(e,tipo){
    if(!q)return false;const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*SW/r.width,y=(e.clientY-r.top)*SH/r.height,m=q.m;
    if(tipo==='down'){
      if(e.button>0||q.ponteiro!==null||q.fase!=='joga')return true;e.preventDefault();
      let melhor=null,d=Math.max(34,m.u*7);
      for(const o of livres()){if(o.socorrida||o.entra<.7)continue;const k=Math.hypot(o.x-x,o.y-y);if(k<d){d=k;melhor=o;}}
      if(!melhor)return true;
      q.ponteiro=e.pointerId;q.mao=melhor;melhor.entra=1;if(melhor.volta===undefined){melhor.casaX=melhor.x;melhor.casaY=melhor.y;}delete melhor.volta;melhor.pega=[melhor.x-x,melhor.y-y];melhor.vx=0;
      try{canvas.setPointerCapture(e.pointerId);}catch{}audioInit();sfx('careNurture');poeira(melhor.x,melhor.y+m.u*2,4);
    }else if(q.ponteiro===e.pointerId){
      const o=q.mao;
      if(o&&tipo!=='cancel'){const nx=clamp(x+o.pega[0],8,SW-8),ny=clamp(y+o.pega[1],8,SH-8);o.vx=lerp(o.vx||0,nx-o.x,.4);o.x=nx;o.y=ny;}
      if(tipo!=='move'){
        q.ponteiro=null;q.mao=null;if(!o)return true;const n=tipo==='up'?sobre(o):-1;
        if(n===o.n)guardar(o,true);
        else{
          if(n>=0){q.babas[n].erra=1;audioInit();sfx('careCrumb');o.deX=o.x;o.deY=o.y;o.volta=0;}
          else{const z=m.zona;[o.casaX,o.casaY]=paraDentro(m,clamp(o.x,z.x0,z.x1),clamp(o.y,z.y0,z.y1));o.deX=o.x;o.deY=o.y;o.volta=0;poeira(o.x,o.y+m.u*2,3);}
        }
      }
    }
    return true;
  }

  // ---------- câmera e desenho ----------
  function camera(dt){
    if(!q)return false;if(q.dono!==colony||S.mode!=='play'){parar();return false;}
    const m=q.m;if(m.sw!==SW||m.sh!==SH||m.dpr!==DPR)medir();
    const r=calmo(),k=r?1:1-Math.exp(-dt*5),z=clamp(7,camZMin(),7);cam.z=lerp(cam.z,z,k);cam.x=lerp(cam.x,q.x,k);cam.y=lerp(cam.y,q.y,k);clampCam();
    q.entra=Math.min(1,q.entra+dt/(r?.2:.9));passo(Math.min(dt,.05));
    if(q&&q.fase==='fim'&&q.t>=q.fimEm)parar();return true;
  }
  const carimbos=new Map();
  function cria(g,o,x,y,s,giro=0,t=q.t){
    const fr=o.tipo==='larva'&&!calmo()?Math.floor((t+o.fase)*7)%14:0,ppu=Math.ceil(s*Math.min(DPR,2)),ch=o.tipo+fr+'|'+ppu;let c=carimbos.get(ch);
    if(!c){if(carimbos.size>150)carimbos.clear();c=makeCanvas(13*ppu,11*ppu);const k=c.getContext('2d');k.setTransform(ppu,0,0,ppu,6.5*ppu,5.5*ppu);drawBroodShape(k,o.tipo,0,0,1,fr/14*TAU,false);carimbos.set(ch,c);}
    g.save();g.translate(x,y);g.rotate(giro);g.drawImage(c,-6.5*s,-5.5*s,13*s,11*s);g.restore();
  }
  // A água segue o contorno da câmara ponto a ponto: recortar a tela a cada quadro pesava demais.
  function agua(g,m,t){
    const y=nivelAgua(),o=calmo()?0:1,u=m.u,meio=m.x0+m.W/2,baixo=m.borda.filter(p=>p[1]>y);if(baixo.length<3)return;
    const lados=yy=>{let a=meio,b=meio;const P=m.borda;for(let k=0;k<P.length;k++){const A=P[k],B=P[(k+1)%P.length];if((A[1]>yy)===(B[1]>yy))continue;const x=A[0]+(B[0]-A[0])*(yy-A[1])/(B[1]-A[1]);if(x<a)a=x;if(x>b)b=x;}return [a,b];};
    const [xa,xb]=lados(y);if(xb-xa<u*4)return;
    const n=Math.max(6,Math.ceil((xb-xa)/22)),onda=x=>(Math.sin(x*.021+t*1.5)*u*.42+Math.sin(x*.047-t*2.1)*u*.22)*o;
    const crista=(d,volta)=>{for(let k=0;k<=n;k++){const x=lerp(xa,xb,(volta?n-k:k)/n),h=y+d+onda(x+d*9);k||volta?g.lineTo(x,h):g.moveTo(x,h);}};
    g.save();
    g.fillStyle='rgba(158,206,214,.28)';g.beginPath();crista(-u*.9);crista(0,true);g.closePath();g.fill();
    const c=g.createLinearGradient(0,y,0,m.y1);c.addColorStop(0,'rgba(122,182,192,.50)');c.addColorStop(.22,'rgba(70,132,154,.58)');c.addColorStop(1,'rgba(30,64,84,.80)');
    g.fillStyle=c;g.beginPath();crista(0);for(const p of baixo)g.lineTo(p[0],p[1]);g.closePath();g.fill();
    g.lineCap='round';g.lineWidth=Math.max(1,u*.28);g.strokeStyle='rgba(186,230,230,.2)';g.beginPath();
    for(let k=0;k<14;k++){const yy=y+u*(2.6+(k%5)*4.6+k*.3);if(yy>m.y1-u*2)continue;const [a,b]=lados(yy),l=u*(4+k%3*2);if(b-a<l*4)continue;const x=lerp(a+l*1.6,b-l*1.6,(k*.381+.05+t*.004*(k%2?1:-1)*o+9)%1),h=Math.sin(t*.9*o+k*2)*u*.7;g.moveTo(x-l,yy);g.bezierCurveTo(x-l*.4,yy+h,x+l*.3,yy-h,x+l,yy+h*.3);}
    g.stroke();
    g.strokeStyle='rgba(226,246,246,.78)';g.lineWidth=Math.max(1.2,u*.3);g.beginPath();crista(0);g.stroke();
    g.restore();
  }
  function pintar(o,alfa,zoom){
    const g=ctx,atual=q;q=o; // a despedida usa o mesmo desenho, já sem controlar o jogo
    try{
      const m=o.m,t=o.t,u=m.u,manso=calmo();g.save();g.setTransform(DPR,0,0,DPR,0,0);g.globalAlpha=alfa;
      g.translate(SW/2,SH/2);g.scale(zoom,zoom);g.translate(-SW/2,-SH/2);
      if(zoom===1){const d=Math.min(DPR,2);g.drawImage(o.fundo,m.px*d,m.py*d,SW*d,SH*d,0,0,SW,SH);}
      else g.drawImage(o.fundo,-m.px,-m.py,SW+m.px*2,SH+m.py*2);
      const perto=o.mao?sobre(o.mao):-1;
      m.ninhos.forEach((a,n)=>{ // luz suave no ninho sob a mão
        const b=o.babas[n];b.luz=(b.luz||0)+((perto===n?1:0)-(b.luz||0))*.16;if(b.luz<.02)return;
        const c=g.createRadialGradient(a.x,a.y,0,a.x,a.y,a.w*.72);c.addColorStop(0,'rgba(255,226,160,'+.34*b.luz+')');c.addColorStop(1,'rgba(255,226,160,0)');g.fillStyle=c;g.fillRect(a.x-a.w,a.y-a.w,a.w*2,a.w*2);
      });
      const baba=n=>{
        const a=m.ninhos[n],b=o.babas[n],x=a.x+b.dx+Math.sin(b.erra*22)*b.erra*u*1.3,y=a.y-a.h*.58+b.olha*u*1.5;
        g.fillStyle='rgba(20,8,3,.3)';ellipse(g,x-u*1.5,y+u*2.9,u*7,u*1.2);g.fill();
        drawAnt(g,x,y,b.olha*.24+(manso?0:Math.sin(t*1.3+n)*.02),u*1.02,b.passo,b.anda,null,'worker',t+n,{pitch:.42,breath:manso?0:Math.sin(t*2+n)});
      };
      for(let n=0;n<3;n++)baba(n);
      const guardadas=o.itens.filter(i=>i.fixo).map(i=>{if(i.vaga===undefined)i.vaga=0;return i;});
      for(const i of guardadas.filter(i=>i.guardado>=1||i.deX===undefined).map(i=>[i,vaga(i.n,i.vaga)]).sort((a,b)=>a[1].y-b[1].y).map(p=>p[0])){const v=vaga(i.n,i.vaga);cria(g,i,v.x,v.y+(manso?0:Math.sin(t*1.7+i.fase)*.4),v.s,i.tipo==='larva'?0:Math.sin(i.fase)*.35);}
      g.drawImage(o.frente,0,m.fy,SW,m.fh);
      agua(g,m,t);
      for(const i of o.itens)if(!i.fixo&&i!==o.mao){
        const mexe=manso?0:i.tipo==='larva'?Math.sin(t*2.6+i.fase)*.16:Math.sin(t*1.1+i.fase)*.04,giro=i.entra<1?(1-suave(i.entra))*5*(i.casaX>i.deX?-1:1):0;
        const molhada=i.socorrida&&!manso?Math.sin(t*3+i.fase)*u*.5:0;
        cria(g,i,i.x,i.y+molhada,u*1.12,mexe+giro+(i.tipo==='larva'?0:Math.sin(i.fase)*.5));
      }
      for(const s of o.socorro)drawAnt(g,s.x,s.y,s.h,u*.98,s.passo,true,null,'worker',t,{pitch:.7});
      for(const i of guardadas)if(i.guardado<1&&i.deX!==undefined){const v=vaga(i.n,i.vaga),k=suave(i.guardado);cria(g,i,lerp(i.deX,v.x,k),lerp(i.deY,v.y,k)-Math.sin(k*Math.PI)*u*3.4,lerp(u*1.2,v.s,k),i.tipo==='larva'?Math.sin(k*9)*.2:Math.sin(i.fase)*.35);}
      if(o.mao){const i=o.mao;g.fillStyle='rgba(16,6,2,.28)';ellipse(g,i.x+u,i.y+u*4.4,u*4.4,u*1.4);g.fill();cria(g,i,i.x,i.y-u*.8,u*1.36,clamp((i.vx||0)*.02,-.4,.4)+(i.tipo==='larva'&&!manso?Math.sin(t*7)*.22:0));i.vx=(i.vx||0)*.86;}
      for(const p of o.graos){g.fillStyle='rgba('+p.cor+','+.6*(1-p.t/p.v)+')';ellipse(g,p.x,p.y,p.r*(1+p.t),p.r*(1+p.t)*.8);g.fill();}
      if(!manso)for(const [a,b,c] of o.motes){const x=m.x0+m.W*((a+t*.006*(c+.4))%1),y=m.topo+m.H*(b*.7+.04*Math.sin(t*.4+c*9));g.fillStyle='rgba(255,226,176,'+(.10+.14*Math.abs(Math.sin(t*.7+c*7)))+')';ellipse(g,x,y,1+c*1.4,1+c*1.4);g.fill();}
    }finally{g.restore();q=atual;}
  }
  function desenhar(dt){
    if(q){const k=suave((q.entra-.25)/.75);if(k>0)pintar(q,k,lerp(.86,1,k));return;}
    if(saindo){saindo.sai-=dt/(calmo()?.15:.55);if(saindo.sai<=0||saindo.dono!==colony||S.mode!=='play'){saindo=null;return;}const k=suave(saindo.sai);pintar(saindo,k,lerp(.86,1,k));}
  }
  return {vigiar,marcador,abrir,parar,camera,desenhar,toque,bonus,ativo:()=>!!q,cobre:()=>!!q&&q.entra>=1,_q:()=>q};
})();
