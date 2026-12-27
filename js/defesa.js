'use strict';
// Defesa da entrada: quando a correição chega, a pessoa leva as soldadas para o túnel certo.
// A cena é um corte da entrada do ninho. Ninguém morre no minijogo; o prêmio diminui as perdas da invasão real.
const MF_DEFESA = (() => {
  const {calmo,tinge,suave,sorteio,torrao,pedra,raiz,terra,tela,poeira,pintarPoeira}=MF_CENA;
  const ONDAS=[5,7,9], DESCE=[6.6,5.5,4.7], INTERVALO=[2.8,2.2,1.7], POSTO=.44;

  // ---------- convite e prêmio ----------
  const pode=()=>!!colony.raid&&!S.visita&&!isObservationMode()&&!!(world.entrances||[]).length&&!(colony.time<(colony.defesaAte||0));
  // Na primeira invasão da colônia fica o aviso de sempre, que ensina a tocar nas invasoras.
  function convite(){
    if(!(colony.stats?.raids>0)||!pode()||!MF_CENA.livre('defesa'))return false;
    MF_CENA.convidar('defesa','<b>Invasão!</b>Proteja a entrada do formigueiro.','invader','alert');return true;
  }
  function lugar(){
    const lado=colony.raid?.side??GW/2,e=[...(world.entrances||[])].sort((a,b)=>Math.abs(a-lado)-Math.abs(b-lado))[0];if(e===undefined)return null;
    const i=surfCell(e);return {x:cx(i)*CS+CS/2,y:cy(i)*CS+CS*3};
  }
  const marcador=item=>{if(!pode())return null;const p=lugar();return p?{item,x:p.x,y:p.y-CS*3,icon:'invader',priority:4}:null;};
  const escudo=()=>colony.raid&&colony.time<(colony.defesaAte||0)?1-clamp(colony.defesaForca||0,0,.6):1;

  // ---------- cenário ----------
  const ponto=(m,n,s)=>{const t=m.tuneis[n];return {x:lerp(t.xe,t.xm,suave(s))+Math.sin(s*Math.PI*2+t.f)*t.amp*Math.sin(Math.PI*clamp(s,0,1)),y:lerp(t.ye,t.ym,s)};};
  const rumo=(m,n,s,sentido)=>{const a=ponto(m,n,clamp(s-.02,0,1)),b=ponto(m,n,clamp(s+.02,0,1));return Math.atan2((b.y-a.y)*sentido,(b.x-a.x)*sentido);};
  const chao=(m,x)=>m.solo+Math.sin(x*.013+1)*m.u*.7+Math.sin(x*.031)*m.u*.35;
  function medir(q){
    const m=q.m,u=m.u,meio=SW/2;m.solo=m.topo+Math.max(m.H*.13,u*9);
    const cy0=m.y1-Math.max(m.H*.13,u*7.5);m.sala={x:meio,y:cy0,a:Math.min(m.W*.44,u*62),b:Math.max(m.H*.115,u*7)};m.largo=Math.min(u*11.5,m.W*.17);
    m.tuneis=[-1,0,1].map((k,n)=>{const xe=meio+k*m.W*.325+(k?0:-m.W*.02);return {xe,ye:chao(m,xe),xm:meio+k*m.sala.a*.6,ym:m.sala.y-m.sala.b*.45,f:[.4,2.6,3.6][n],amp:Math.min(m.W*.055,u*7)};});
    m.compr=m.sala.y-m.solo;pintarCenario(q);
  }
  // Contorno irregular dos três túneis e da sala, todos no mesmo sentido para virarem um buraco só.
  function formas(m){
    const lista=[];
    m.tuneis.forEach((t,n)=>{
      const e=[],d=[];for(let k=0;k<=36;k++){const s=k/36,p=ponto(m,n,s),h=rumo(m,n,s,1),l=m.largo/2*(1+.13*Math.sin(s*17+n*2)+.07*Math.sin(s*41+n))*(1+.45*Math.max(0,1-s*9)),nx=-Math.sin(h),ny=Math.cos(h);e.push([p.x+nx*l,p.y+ny*l]);d.push([p.x-nx*l,p.y-ny*l]);}
      e[0][1]-=m.u*3;d[0][1]-=m.u*3;lista.push([...e,...d.reverse()]);
    });
    const r=[];for(let k=0;k<72;k++){const t=k/72*TAU,o=1+.035*Math.sin(t*5+1)+.025*Math.sin(t*11)+.015*Math.sin(t*23);r.push([m.sala.x+Math.cos(t)*m.sala.a*o,m.sala.y+Math.sin(t)*m.sala.b*o]);}
    lista.push(r);
    return lista.map(p=>{let a=0;for(let k=0;k<p.length;k++){const A=p[k],B=p[(k+1)%p.length];a+=A[0]*B[1]-B[0]*A[1];}return a<0?p.reverse():p;});
  }
  function pintarCenario(q){
    const m=q.m,u=m.u,px=m.px=Math.ceil(SW*.09),py=m.py=Math.ceil(SH*.09),rnd=sorteio(Math.round(q.x*3+7)),R=(a,b)=>a+(b-a)*rnd(),dpr=Math.min(DPR,2);
    const [fundo,g]=tela(px,py),[solo,s]=tela(px,py),{tom}=terra(s,q.y+CS*6,px,py,rnd),listas=formas(m),buraco=new Path2D();
    for(const p of listas){p.forEach((P,k)=>k?buraco.lineTo(P[0],P[1]):buraco.moveTo(P[0],P[1]));buraco.closePath();}
    // miolo escuro com terra solta
    const c=g.createLinearGradient(0,m.solo,0,m.y1);c.addColorStop(0,'#8a6142');c.addColorStop(.5,'#5d3b28');c.addColorStop(1,'#68452f');g.fillStyle=c;g.fillRect(-px,-py,SW+px*2,SH+py*2);
    const luz=g.createRadialGradient(m.sala.x,m.sala.y,0,m.sala.x,m.sala.y,m.sala.a);luz.addColorStop(0,'rgba(255,206,142,.3)');luz.addColorStop(1,'rgba(255,206,142,0)');g.fillStyle=luz;g.fillRect(0,m.sala.y-m.sala.a,SW,m.sala.a*2);
    for(let k=0;k<SW*SH/900;k++)torrao(g,R(m.x0,m.x0+m.W),R(m.solo,m.y1),R(1.2,u*.85),tinge([108,72,48],R(.62,1.14)),rnd,.6);
    // a terra ganha o recorte e joga a própria sombra para dentro do buraco
    for(let k=0;k<5;k++)raiz(s,R(m.x0,m.x0+m.W),m.solo-2,Math.PI/2+R(-.5,.5),m.compr*R(.16,.34),clamp(u*R(.6,1.2),2,7),rnd);
    s.save();s.globalCompositeOperation='destination-out';s.fillStyle='#000';s.fill(buraco);s.beginPath();s.moveTo(-px,-py);s.lineTo(SW+px,-py);for(let x=SW+px;x>=-px;x-=12)s.lineTo(x,chao(m,x));s.lineTo(-px,-py);s.fill();s.restore();
    for(const [b,a] of [[u*5,.9],[u*2,.8]]){g.save();g.shadowColor='rgba(18,6,2,'+a+')';g.shadowBlur=b*dpr;g.shadowOffsetY=u*.5*dpr;g.drawImage(solo,-px,-py,SW+px*2,SH+py*2);g.restore();}
    // céu do momento, com as colinas do mapa
    g.save();g.beginPath();g.moveTo(-px,-py);g.lineTo(SW+px,-py);for(let x=SW+px;x>=-px;x-=12)g.lineTo(x,chao(m,x));g.closePath();g.clip();ceu(g,-px,-py,SW+px*2,m.solo+py+u*2,dayFactor(),colony.rain||0);g.restore();
    // borda esfarelada, só onde a parede existe mesmo
    const teste=(p,x,y)=>{let d=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const A=p[i],B=p[j];if((A[1]>y)!==(B[1]>y)&&x<(B[0]-A[0])*(y-A[1])/(B[1]-A[1])+A[0])d=!d;}return d;};
    listas.forEach((p,n)=>p.forEach((P,k)=>{
      if(P[1]<chao(m,P[0])+u||listas.some((o,j)=>j!==n&&teste(o,P[0],P[1])))return;
      const B=p[(k+1)%p.length];for(let j=0;j<4;j++){const t=rnd(),baixo=n===3&&P[1]>m.sala.y;torrao(g,lerp(P[0],B[0],t)+R(-u,u),lerp(P[1],B[1],t)+R(-u*.8,u*.8),R(1.6,u*1.15),tom(baixo?R(1,1.3):R(.72,1.08)),rnd,baixo?1:.6);}
    }));
    // capim e montinho de cada olheiro
    const capim=(x,h)=>{const y=chao(m,x)+u*.5;g.strokeStyle=rgb([[92,140,58],[118,164,70],[74,116,48]][rnd()*3|0],.95);g.lineWidth=Math.max(1,u*R(.18,.36));g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+R(-.4,.4)*h,y-h*.6,x+R(-.8,.8)*h,y-h);g.stroke();};
    g.lineCap='round';g.strokeStyle='#5f8a3c';g.lineWidth=u*.9;g.beginPath();for(let x=-px;x<=SW+px;x+=12){const vao=m.tuneis.some(t=>Math.abs(t.xe-x)<m.largo*.85);vao?g.moveTo(x+12,chao(m,x+12)):g.lineTo(x,chao(m,x)+u*.3);}g.stroke();
    for(let x=-px;x<SW+px;x+=u*.42)if(!m.tuneis.some(t=>Math.abs(t.xe-x)<m.largo*.95))capim(x,u*R(1.6,4.2));
    for(const t of m.tuneis)for(const l of [-1,1])for(let k=0;k<46;k++){const v=rnd(),x=t.xe+l*(m.largo*.62+v*m.largo*.75),alto=(1-v)*u*3.4;torrao(g,x,chao(m,x)+u*.6-R(0,alto),R(1.5,u*1.15),tom(R(.95,1.35)),rnd,1);}
    for(let k=0;k<4;k++)pedra(g,R(m.x0,m.x0+m.W),m.sala.y+m.sala.b*R(.5,.75),u*R(.7,1.5),R(-.4,.4),R(-30,-8));
    const v=g.createRadialGradient(SW/2,SH*.5,Math.min(SW,SH)*.42,SW/2,SH/2,Math.max(SW,SH)*.76);v.addColorStop(0,'rgba(30,12,4,0)');v.addColorStop(1,'rgba(30,12,4,.36)');g.fillStyle=v;g.fillRect(-px,m.solo,SW+px*2,SH);
    q.fundo=fundo;q.crias=Array.from({length:9},(_,k)=>({tipo:['egg','larva','pupa'][k%3],x:m.sala.x+(k-4)*u*4.1+R(-1,1)*u,y:m.sala.y+m.sala.b*(.42+(k%2)*.16),f:R(0,6)}));
  }
  // Céu pintado uma vez: as mesmas cores e colinas da estação que estão no mapa.
  function ceu(g,x,y,w,h,luz,chuva){
    const [a,b]=skyColors(luz,chuva),c=g.createLinearGradient(0,y,0,y+h);c.addColorStop(0,rgb(a));c.addColorStop(1,rgb(b));g.fillStyle=c;g.fillRect(x,y,w,h);
    if(luz<.4)for(let k=0;k<40;k++){g.fillStyle='rgba(255,255,240,'+(.5-luz)*hash1(k)*1.6+')';g.fillRect(x+hash1(k*11)*w,y+hash1(k*7)*h*.8,1.6,1.6);}
    if(!ART.hills)buildSkyArt();const est=ECO.seasonInfo();
    [0,1].forEach(k=>{const im=seasonalHill(k,est),e=clamp(h/im.height*(k?.8:.95),.2,1.2);for(let X=x-260*k;X<x+w;X+=im.width*e)g.drawImage(im,X,y+h-im.height*e+(k?h*.1:0),im.width*e,im.height*e);});
    if(luz<.95){g.fillStyle='rgba(16,22,48,'+(1-luz)*.42+')';g.fillRect(x,y,w,h);}
  }

  // ---------- partida ----------
  function inicio(nivel){
    return {onda:-1,fila:[],inv:[],prox:0,feitas:0,resolvidas:0,total:ONDAS.reduce((s,n)=>s+n+Math.min(nivel,3),0),mao:null,
      sol:[0,1].map(k=>({k,tun:null,alvo:null,s:1.1,x:null,passo:0,h:k?Math.PI:0,luta:null,pulo:0})),oper:[0,1,2].map(k=>({k,x:0,passo:0,dir:k%2?1:-1}))};
  }
  function proxima(q,concluir){
    q.onda++;if(q.onda>=ONDAS.length){concluir(q.feitas/q.total);return;}
    const n=ONDAS[q.onda]+Math.min(q.nivel,3);let a=-1,b=-1;
    for(let k=0;k<n;k++){let t;do t=Math.random()*3|0;while(t===a&&t===b);b=a;a=t;q.fila.push(t);}
    q.fase='joga';q.prox=q.onda?.9:1.6;q.texto(['Leve as soldadas ao túnel certo.','Elas vêm mais rápido.','Última onda!'][q.onda]);audioInit();sfx(q.onda?'gameStar':'rally',q.onda-1);
  }
  const casa=(q,s)=>q.m.sala.x+(s.k?1:-1)*q.m.sala.a*.26;
  function mandar(q,s,n){if(s.alvo===n)return;s.alvo=n;s.pulo=1;audioInit();sfx('careNurture');}
  function passo(q,dt,concluir){
    const m=q.m,u=m.u;
    if(q.fase==='entra'){if(q.entra>=1&&q.t>1.1)proxima(q,concluir);}
    else if(q.fase==='joga'){
      q.prox-=dt;
      if(q.fila.length&&q.prox<=0){
        const t=q.fila.shift(),lado=m.tuneis[t].xe<SW/2-m.W*.1?-1:m.tuneis[t].xe>SW/2+m.W*.1?1:Math.random()<.5?-1:1;
        q.prox=INTERVALO[q.onda]*rr(.85,1.12)-q.nivel*.12;q.inv.push({t,lado,x:SW/2+lado*(SW/2+u*8),s:0,fase:'anda',passo:rr(0,6),luta:0});
      }
      if(!q.fila.length&&!q.inv.some(i=>['anda','desce','luta','passou'].includes(i.fase))){q.fase='respiro';q.ate=q.t+1.1;}
    }else if(q.fase==='respiro'&&q.t>=q.ate)proxima(q,concluir);
    // soldadas: descem do túnel antigo, cruzam a sala e sobem no novo
    for(const s of q.sol){
      s.pulo=Math.max(0,s.pulo-dt*3);if(s.x===null)s.x=casa(q,s);
      if(s.luta){s.passo+=dt*9;continue;}
      const vt=1.02*dt,vx=Math.max(m.sala.a*1.9,u*46)*dt;s.anda=false;
      if(s.tun!==null&&s.alvo!==s.tun){s.s+=vt;s.h=rumo(m,s.tun,Math.min(s.s,1),1);s.anda=true;if(s.s>=1){s.x=ponto(m,s.tun,1).x;s.tun=null;s.s=1.1;}}
      else if(s.tun===null){
        const al=s.alvo===null?casa(q,s):ponto(m,s.alvo,1).x,d=al-s.x;
        if(Math.abs(d)>vx){s.x+=Math.sign(d)*vx;s.h=d>0?0:Math.PI;s.anda=true;}else{s.x=al;if(s.alvo!==null){s.tun=s.alvo;s.s=1;}}
      }else{
        const par=q.sol.find(o=>o!==s&&o.tun===s.tun&&o.alvo===s.tun),post=par&&s.k?POSTO+.17:POSTO;
        if(Math.abs(s.s-post)>vt){const d=Math.sign(post-s.s);s.s+=d*vt;s.h=rumo(m,s.tun,s.s,d);s.anda=true;}else{s.s=post;s.h=rumo(m,s.tun,s.s,-1);}
      }
      if(s.anda)s.passo+=dt*17;
    }
    for(const i of q.inv){
      i.passo+=dt*(i.fase==='foge'||i.fase==='sai'?20:12);const t=m.tuneis[i.t];
      if(i.fase==='anda'||i.fase==='sai'){
        const al=i.fase==='anda'?t.xe:SW/2+i.lado*(SW/2+u*10),v=m.W*(i.fase==='anda'?.34:.6)*dt*(1+q.onda*.12),d=al-i.x;
        if(Math.abs(d)<=v){if(i.fase==='anda'){i.fase='desce';i.s=0;}else i.fase='fim';}else i.x+=Math.sign(d)*v;
      }else if(i.fase==='desce'){
        const freio=q.inv.some(o=>o!==i&&o.t===i.t&&(o.fase==='luta'||o.fase==='desce')&&o.s>i.s&&o.s-i.s<.11);
        if(!freio)i.s+=dt/(DESCE[q.onda]-q.nivel*.22);
        const s=q.sol.find(s=>s.tun===i.t&&!s.luta&&i.s<s.s+.02&&s.s-i.s<.115);
        if(s){i.fase='luta';i.luta=.72;s.luta=i;i.sol=s;audioInit();sfx('careChew');}
        else if(i.s>=1){i.fase='passou';i.espera=.75;audioInit();sfx('scare');}
      }else if(i.fase==='luta'){
        i.luta-=dt;const p=ponto(m,i.t,i.s+.05);if(Math.random()<dt*16)poeira(q,p.x,p.y,2);
        if(i.luta<=0){i.fase='foge';i.sol.luta=null;q.feitas++;q.resolvidas++;audioInit();sfx('gamePoint',q.feitas-1);poeira(q,p.x,p.y,8);q.texto();}
      }else if(i.fase==='passou'){ // as operárias da sala expulsam, sem perda
        i.espera-=dt;if(i.espera<=0){i.fase='foge';q.resolvidas++;const p=ponto(m,i.t,1);poeira(q,p.x,p.y,7);q.texto();}
      }else if(i.fase==='foge'){i.s-=dt*.62;if(i.s<=0){i.fase='sai';i.x=t.xe;}}
    }
    q.inv=q.inv.filter(i=>i.fase!=='fim');
    const alarme=q.inv.find(i=>i.fase==='passou');
    for(const o of q.oper){const al=alarme?ponto(m,alarme.t,1).x+(o.k-1)*u*5:m.sala.x+(o.k-1)*m.sala.a*.42+Math.sin(q.t*.35+o.k*2)*u*5,d=al-(o.x||m.sala.x),v=Math.min(Math.abs(d),(alarme?u*60:u*7)*dt);o.x=(o.x||m.sala.x)+Math.sign(d)*v;o.anda=v>u*.6*dt;if(o.anda){o.passo+=v/u*1.5;o.dir=Math.sign(d);}}
  }
  const lugarDe=(q,s)=>s.tun===null?{x:s.x,y:q.m.sala.y-q.m.u*.6}:ponto(q.m,s.tun,s.s);
  function tunelEm(q,x,y){
    const m=q.m;if(y>m.sala.y+m.sala.b||y<m.topo)return -1;let n=-1,d=Math.max(m.largo*1.5,m.W*.15);
    m.tuneis.forEach((t,k)=>{const s=clamp((y-t.ye)/(t.ym-t.ye),0,1),e=Math.abs(ponto(m,k,s).x-x);if(e<d){d=e;n=k;}});return n;
  }
  function toque(q,tipo,x,y){
    const m=q.m;
    if(tipo==='down'){
      if(q.fase!=='joga'&&q.fase!=='respiro')return;let s=null,d=Math.max(30,m.u*6.5);
      for(const o of q.sol){const p=lugarDe(q,o),e=Math.hypot(p.x-x,p.y-y);if(e<d){d=e;s=o;}}
      q.mao={s,x,y,x0:x,y0:y};return;
    }
    if(!q.mao)return;q.mao.x=x;q.mao.y=y;if(tipo==='move')return;
    const o=q.mao;q.mao=null;if(tipo==='cancel')return;const n=tunelEm(q,x,y);if(n<0)return;
    if(o.s&&Math.hypot(x-o.x0,y-o.y0)>14){mandar(q,o.s,n);return;}
    if(o.s&&o.s.tun===n)return;
    // toque simples no túnel: vai quem estiver mais livre e mais perto
    const custo=s=>(s.alvo===n?-99:0)+(s.luta?4:0)+(s.alvo!==null&&q.inv.some(i=>i.t===s.alvo&&['anda','desce'].includes(i.fase))?3:0)+Math.abs((s.tun===null?s.x:ponto(m,s.tun,1).x)-ponto(m,n,1).x)/m.sala.a;
    mandar(q,[...q.sol].sort((a,b)=>custo(a)-custo(b))[0],n);
  }

  // ---------- desenho ----------
  const cria=(g,b,u,t)=>drawBroodShape(g,b.tipo,b.x,b.y,u*.72,calmo()?0:t+b.f,false);
  function pintar(q,g){
    const m=q.m,u=m.u,t=q.t;g.drawImage(q.fundo,-m.px,-m.py,SW+m.px*2,SH+m.py*2);
    for(const b of q.crias)cria(g,b,u,t);
    // mão levando a soldada: o túnel escolhido acende
    if(q.mao){
      const n=tunelEm(q,q.mao.x,q.mao.y);
      if(n>=0){g.save();g.lineCap='round';g.lineJoin='round';for(const [w,a] of [[1.1,.07],[.75,.09],[.4,.12]]){g.strokeStyle='rgba(255,224,150,'+a+')';g.lineWidth=m.largo*w;g.beginPath();for(let k=0;k<=18;k++){const p=ponto(m,n,k/18);k?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y);}g.stroke();}g.restore();}
      if(q.mao.s){const p=lugarDe(q,q.mao.s);g.save();g.strokeStyle='rgba(255,236,186,.75)';g.lineWidth=Math.max(2,u*.45);g.lineCap='round';g.setLineDash([u*.2,u*1.5]);g.beginPath();g.moveTo(p.x,p.y);g.quadraticCurveTo((p.x+q.mao.x)/2,(p.y+q.mao.y)/2-u*3,q.mao.x,q.mao.y);g.stroke();g.restore();}
    }
    const sombra=(x,y,r)=>{g.fillStyle='rgba(18,6,2,.3)';ellipse(g,x,y+u*1.6,r*u,u*1.5);g.fill();};
    for(const o of q.oper){const x=o.x||m.sala.x,y=m.sala.y+m.sala.b*.12+(o.k-1)*u*.8;sombra(x,y,5);drawAnt(g,x,y,o.dir>0?0:Math.PI,u*.74,o.passo,o.anda,null,'worker',t+o.k,{pitch:.5});}
    for(const s of q.sol){
      const p=lugarDe(q,s),treme=s.luta&&!calmo()?Math.sin(t*34)*u*.35:0,h=s.luta?rumo(m,s.tun,s.s,-1):s.h,esc=u*1.12*(1+suave(s.pulo)*.1);
      if(q.mao?.s===s){const c=g.createRadialGradient(p.x,p.y,0,p.x,p.y,u*10);c.addColorStop(0,'rgba(255,226,160,.45)');c.addColorStop(1,'rgba(255,226,160,0)');g.fillStyle=c;g.fillRect(p.x-u*10,p.y-u*10,u*20,u*20);}
      sombra(p.x,p.y,6.4);drawAnt(g,p.x+treme,p.y,h,esc,s.passo,!!(s.anda||s.luta),null,'soldier',t+s.k,{pitch:.62});
    }
    for(const i of q.inv){
      let x,y,h,p=.62;if(i.fase==='anda'||i.fase==='sai'){x=i.x;y=chao(m,x)-u*1.9;h=(i.fase==='anda'?-i.lado:i.lado)>0?0:Math.PI;p=.12;}
      else{const a=ponto(m,i.t,i.s);x=a.x;y=a.y;h=rumo(m,i.t,i.s,i.fase==='foge'?-1:1);if(i.fase==='luta'&&!calmo())x+=Math.sin(t*31+1)*u*.4;}
      if(p>.3)sombra(x,y,5.4);drawAnt(g,x,y,h,u*1.0,i.passo,i.fase!=='passou',null,'army',t,{pitch:p});
    }
    pintarPoeira(q,g);
  }
  function premiar(q,f){colony.defesaForca=+(.25+.3*f).toFixed(3);colony.defesaAte=colony.time+DAY;return {f};}
  function despedida(){
    toast('<b>Entrada protegida!</b> As soldadas aguentam mais nesta invasão.','good',5,null,'ant');
    const v=invaders.find(v=>!v.dead&&!v.gone&&v.state==='in');if(v)rallyAt(v.x,v.y,CS*3);
  }
  const jogo=MF_CENA.criar({titulo:'Defesa da entrada',instrucao:'Leve as soldadas ao túnel certo.',final:'Entrada protegida!',nivel:'defesaNivel',recuo:.86,zoom:5,
    pode,lugar,inicio,medir,passo,toque,pintar,premiar,despedida,marcador,progresso:q=>q.resolvidas/q.total});
  return MF_CENA.registrar('defesa',Object.assign(jogo,{convite,escudo,ceu}));
})();
