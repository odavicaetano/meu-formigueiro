'use strict';
// Base dos minijogos que acontecem dentro do formigueiro: arte de terra, convite único por dia,
// entrada e saída da câmera. Cada jogo se registra aqui; o resto do jogo só conversa com MF_CENA.
const MF_CENA = (() => {
  const calmo=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tinge=(c,k)=>c.map(v=>clamp(v*k,0,255));
  const suave=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  const sorteio=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};

  // ---------- arte ----------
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

  // Terra maciça da tela inteira, com folga para a câmera recuar. Devolve o tom do solo nessa altura do mapa.
  function terra(g,y,px,py,rnd){
    const R=(a,b)=>a+(b-a)*rnd(),solo=soilColorAt(y-SURF*CS).slice(0,3).map(Number),tom=(k,d=0)=>solo.map(v=>clamp(v*k+d,0,255)),area=SW*SH;
    let c=g.createLinearGradient(0,0,0,SH);c.addColorStop(0,rgb(tom(1.06)));c.addColorStop(1,rgb(tom(.86)));const tudo=()=>g.fillRect(-px,-py,SW+px*2,SH+py*2),RX=()=>R(-px,SW+px),RY=()=>R(-py,SH+py);g.fillStyle=c;tudo();
    for(let k=0;k<30;k++){const x=RX(),y=RY(),r=R(60,190),z=g.createRadialGradient(x,y,0,x,y,r),l=rnd()<.5;z.addColorStop(0,l?'rgba(255,190,130,.10)':'rgba(50,16,4,.13)');z.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=z;g.fillRect(x-r,y-r,r*2,r*2);}
    const graos=(alvo,n,claro)=>{for(let k=0;k<n;k++){const v=rnd();alvo.fillStyle=v<.5?'rgba(40,14,5,'+R(.08,.3)+')':claro+R(.06,.24)+')';const s=R(.5,2.1);alvo.fillRect(RX(),RY(),s,s*R(.6,1.2));}};
    graos(g,Math.min(15000,area/70|0),'rgba(255,214,168,');
    for(let k=0;k<area/5200;k++)torrao(g,RX(),RY(),R(2,7),tom(R(.78,1.12)),rnd,.7);
    for(let k=0;k<area/42000+5;k++)pedra(g,RX(),RY(),R(5,15),R(-.6,.6),R(-22,14));
    return {tom,graos,tudo};
  }
  function tela(ox=0,oy=0,w=SW,h=SH,y0=0){const dpr=Math.min(DPR,2),c=makeCanvas(Math.ceil((w+ox*2)*dpr),Math.ceil((h+oy*2)*dpr)),g=c.getContext('2d');g.setTransform(dpr,0,0,dpr,ox*dpr,(oy-y0)*dpr);return [c,g];}
  function poeira(q,x,y,n,cor='196,150,104',forca=1){if(calmo())return;for(let k=0;k<n;k++)q.graos.push({x:x+rr(-10,10)*forca,y:y+rr(-3,4),vx:rr(-34,34)*forca,vy:rr(-44,-8)*forca,r:rr(1.2,q.m.u*.75),v:rr(.4,.8),t:0,cor});}
  function moverPoeira(q,dt){for(const p of q.graos){p.t+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=70*dt;p.vx*=1-dt*1.6;}if(q.graos.length)q.graos=q.graos.filter(p=>p.t<p.v);}
  function pintarPoeira(q,g){for(const p of q.graos){g.fillStyle='rgba('+p.cor+','+.6*(1-p.t/p.v)+')';ellipse(g,p.x,p.y,p.r*(1+p.t),p.r*(1+p.t)*.8);g.fill();}}

  // ---------- convite: um por dia da colônia e nunca o mesmo duas vezes seguidas ----------
  function livre(id){
    if(S.mode!=='play'||S.visita||isObservationMode()||colony.founding||!queen||queen.dead)return false;
    if(colony.convidaDia===undefined&&colony.ordemDia!==undefined){colony.convidaDia=colony.ordemDia;colony.convidaUltimo='ordem';}
    return colony.convidaDia!==Math.floor(colony.time/DAY)&&colony.convidaUltimo!==id;
  }
  function convidar(id,html,icone,tipo=''){
    colony.convidaDia=Math.floor(colony.time/DAY);colony.convidaUltimo=id;
    toast(html,tipo,14,{minijogo:id,icon:icone},icone);
  }

  // ---------- registro e ponte com o jogo ----------
  const jogos=new Map();
  const registrar=(id,j)=>{jogos.set(id,j);return j;};
  const atual=()=>{for(const j of jogos.values())if(j.ativo())return j;return null;};
  const ponte={
    ativo:()=>!!atual(), cobre:()=>!!atual()?.cobre(), parar:()=>atual()?.parar(), camera:dt=>atual()?.camera(dt)||false,
    toque:(e,t)=>atual()?.toque(e,t)||false, desenhar(dt){const a=atual();for(const j of jogos.values())if(a&&j!==a)j.esquecer?.();else j.desenhar(dt);},
    vigiar(){for(const j of jogos.values())j.vigiar?.();}, marcador:item=>jogos.get(item.minijogo)?.marcador(item)||null, abrir:id=>!!jogos.get(id)?.abrir()
  };

  // Motor comum: cuida da câmera, do painel, do toque e da passagem suave. O jogo só descreve a cena.
  function criar(def){
    let q=null,saindo=null;
    const texto=t=>{if(t&&$('cleanCareText'))$('cleanCareText').textContent=t;if(q&&$('cleanCareProgress'))$('cleanCareProgress').style.width=100*clamp(def.progresso(q),0,1)+'%';};
    function medir(){
      const painel=$('cleanCareHud')?.getBoundingClientRect(),topo=Math.round((painel?.bottom||76)+10),antes=q.m;
      const W=Math.min(SW-20,1120),x0=(SW-W)/2,y1=SH-Math.max(10,SH*.03),H=y1-topo;
      q.m={topo,x0,W,H,y1,u:clamp(Math.min(W/76,H/96),2.9,6.4),emPe:H>W*1.25,sw:SW,sh:SH,dpr:DPR};def.medir(q,antes);
    }
    function abrir(){
      if(q||S.mode!=='play'||!$('modal').hidden||COLONY_CARE.isCleaning()||!def.pode())return false;
      const p=def.lugar();if(!p)return false;
      const nivel=clamp(Math.round(colony[def.nivel]||0),0,4);
      COLONY_CARE.prepararCena(def.titulo);
      q={dono:colony,x:p.x,y:p.y,pausa:S.paused,cam:{x:cam.x,y:cam.y,z:cam.z},t:0,entra:0,fase:'entra',nivel,graos:[],ponteiro:null,fimEm:Infinity,texto,...def.inicio(nivel)};
      S.paused=true;saindo=null;document.body.classList.add('cena-ativa');medir();texto(def.instrucao);return true;
    }
    function parar(){
      const o=q;if(!o)return;q=null;COLONY_CARE.encerrarCena();document.body.classList.remove('cena-ativa');
      if(o.ponteiro!==null){try{if(canvas.hasPointerCapture(o.ponteiro))canvas.releasePointerCapture(o.ponteiro);}catch{}}
      if(o.dono!==colony||S.mode!=='play')return;
      S.paused=o.pausa;S.eventCamera=o.premio?{x:o.x,y:o.y,z:Math.max(camZMin(),def.zFim||2.2),rate:4}:{...o.cam};
      if(o.entra>.05){o.sai=o.entra;saindo=o;}
      if(o.premio)def.despedida(o);
    }
    // Chamado pelo jogo ao terminar: premia uma vez e deixa a cena respirar antes de sair.
    function concluir(f,espera=1.8){
      if(q.fase==='fim')return;q.fase='fim';q.fimEm=q.t+espera;colony[def.nivel]=clamp(q.nivel+(f>=.85?1:f<.5?-1:0),0,4);
      q.premio=def.premiar(q,f)||{};saveSoon();texto(def.final);$('cleanCareHud')?.classList.add('care-celebrate');audioInit();sfx('gameWin');
    }
    function camera(dt){
      if(!q)return false;if(q.dono!==colony||S.mode!=='play'){parar();return false;}
      const m=q.m;if(m.sw!==SW||m.sh!==SH||m.dpr!==DPR)medir();
      const r=calmo(),k=r?1:1-Math.exp(-dt*5),z=clamp(def.zoom||6,camZMin(),7);cam.z=lerp(cam.z,z,k);cam.x=lerp(cam.x,q.x,k);cam.y=lerp(cam.y,q.y,k);clampCam();
      q.entra=Math.min(1,q.entra+dt/(r?.2:.9));const d=Math.min(dt,.05);q.t+=d;def.passo(q,d,concluir);moverPoeira(q,d);
      if(q&&q.t>=q.fimEm)parar();return true;
    }
    function pintar(o,alfa,zoom){
      const g=ctx;g.save();try{g.setTransform(DPR,0,0,DPR,0,0);g.globalAlpha=alfa;if(zoom!==1){g.translate(SW/2,SH/2);g.scale(zoom,zoom);g.translate(-SW/2,-SH/2);}def.pintar(o,g,zoom,alfa);}finally{g.restore();}
    }
    function desenhar(dt){
      if(q){const k=suave((q.entra-.25)/.75);if(k>0)pintar(q,k,lerp(def.recuo,1,k));return;}
      if(saindo){saindo.sai-=dt/(calmo()?.15:.55);if(saindo.sai<=0||saindo.dono!==colony||S.mode!=='play'){saindo=null;return;}const k=suave(saindo.sai);pintar(saindo,k,lerp(def.recuo,1,k));}
    }
    function toque(e,tipo){
      if(!q)return false;const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*SW/r.width,y=(e.clientY-r.top)*SH/r.height;
      if(tipo==='down'){
        if(e.button>0||q.ponteiro!==null||q.fase==='fim')return true;e.preventDefault();q.ponteiro=e.pointerId;q.dedo=e.pointerType!=='mouse';
        try{canvas.setPointerCapture(e.pointerId);}catch{}def.toque(q,'down',x,y);
      }else if(q.ponteiro===e.pointerId){def.toque(q,tipo,x,y);if(tipo!=='move')q.ponteiro=null;}
      return true;
    }
    return {abrir,parar,camera,desenhar,toque,ativo:()=>!!q,cobre:()=>!!q&&q.entra>=1,esquecer(){saindo=null;},vigiar:def.vigiar,marcador:def.marcador,_q:()=>q};
  }
  return {...ponte,registrar,criar,livre,convidar,calmo,tinge,suave,sorteio,torrao,pedra,raiz,fungo,terra,tela,poeira,pintarPoeira};
})();
