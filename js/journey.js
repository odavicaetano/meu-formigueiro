'use strict';
// Expedição subterrânea: projeção em perspectiva por raycasting, sem WebGL ou dependências.
// Galerias de reconhecimento independentes: não escavam nem alteram o terreno do ninho.
const COLONY_JOURNEY=(()=>{
  const W=480,H=270,MW=21,MH=21,N=MW*MH,HOME=MW+1;
  const dirs=[[1,0],[0,1],[-1,0],[0,-1]],labels=['Leste','Sul','Oeste','Norte'];
  const themes=[
    {name:'Galeria das raízes',walls:['#67452e','#a17b53'],finds:[['Raízes finas','Raízes liberam compostos orgânicos e estruturam o solo.'],['Grãos minerais','A textura e a porosidade do solo influenciam a escavação.'],['Passagem de minhoca','Minhocas abrem galerias que favorecem a circulação de ar e água.']]},
    {name:'Galeria da umidade',walls:['#534333','#8d7859'],finds:[['Solo úmido','A umidade ajuda a manter a estabilidade do solo e do fungo.'],['Fibras vegetais','Restos vegetais servem de abrigo e alimento a pequenos organismos.'],['Pedra porosa','Pequenos poros podem reter água e abrigar microrganismos.']]},
    {name:'Galeria profunda',walls:['#533b2c','#936d51'],finds:[['Camada compacta','A compactação altera a dificuldade de abrir novos túneis.'],['Raiz antiga','Raízes em decomposição deixam espaços no solo.'],['Galeria natural','Passagens subterrâneas podem conectar diferentes regiões do solo.']]}
  ];
  let model=null,owner=null,cv=null,g=null,raf=0,busy=false,texture=null,soilPixels=null,tunnelBuffer=null,tunnelImage=null,lightMask=null,held=null,drag=null,returnTo=null,activeEntrance=null,noticeTimer=0,stoneFx=null,aimed=null,queued=null,walking=false,tunnelScale=1,drawCost=0;
  const offerCache=new WeakMap();let readySignal=null,closingSites=[],closingOwner=null;
  const relics=[['Semente dourada','Escavação +5% por nível','dig','#e4bd67'],['Néctar âmbar','Deslocamento das operárias +3% por nível','speed','#e2a958'],['Esporo luminoso','Experiência profissional +15% por nível','xp','#b1cb83']];
  function level(i){return Math.min(3,Math.max(0,Math.floor(Number(colony.journeyRelics?.[i])||0)));}
  const blessings=[['defense','Vigor das guardiãs','+25% de força em combate durante 2 dias de jogo',1.25],['birth','Fertilidade da rainha','Postura de ovos 20% mais rápida durante 2 dias de jogo',1.20],['dig','Energia das escavadeiras','+20% de velocidade de escavação durante 2 dias de jogo',1.20]];
  function temporaryBonus(kind){const r=colony.journeyBlessing;return Array.isArray(r)&&r[0]===kind&&r[1]>colony.time?(blessings.find(b=>b[0]===kind)?.[3]||1):1;}
  function bonus(kind){const i=kind==='dig'?0:kind==='speed'?1:kind==='xp'?2:-1;return (i<0?1:1+level(i)*(i===0?.05:i===1?.03:.15))*temporaryBonus(kind);}
  // O prêmio é sorteado ao abrir a galeria, para a pessoa saber o que está buscando.
  function choosePrize(){const previous=colony.journeyBlessing?.[0];return pick(blessings.map((_,i)=>i).filter(i=>blessings[i][0]!==previous&&(blessings[i][0]!=='dig'||roundNumber()%3!==0)));}
  function awardBlessing(i){const b=blessings[i]||blessings[choosePrize()];colony.journeyBlessing=[b[0],colony.time+DAY*2];return b;}
  const relicPrizes=[['dig','Cavar mais rápido'],['antHead','Formigas mais velozes'],['star','Aprender mais rápido']];
  const blessingPrizes={defense:['achievement','Guardiãs mais fortes'],birth:['egg','Mais ovos da rainha'],dig:['dig','Super escavação']};
  function collection(){return relics.map((r,i)=>({name:r[0],desc:r[1],level:level(i)}));}
  const pos=i=>[i%MW,Math.floor(i/MW)];
  const cell=(x,y)=>y*MW+x;
  const bit=n=>1<<n;
  function roundNumber(){return Math.max(0,Math.min(999999,Math.floor(Number(colony.journeyCompleted)||0)));}
  // Tabuleiros menores continuam aparecendo mesmo em colônias avançadas.
  const boardSizes=[3,4,5,7,9];
  const sizeFor=(r,variant=0,seed=0)=>{
    if(r===0&&variant===0)return 3;
    const pool=r<2?[3,4,5]:r<5?[3,4,5,7]:[3,4,5,7,9];
    return pool[Math.abs(Math.imul(r+1,31)+Math.imul(variant,17)+Math.floor(Number(seed)||0))%pool.length];
  };
  const goalFor=n=>({3:2,4:3,5:5,7:10,9:20}[n]||5);
  // Campo [12]=1: galeria com pedras e movimentos na medida do tabuleiro.
  // As galerias começadas antes disso seguem até o fim com as regras antigas.
  const movesOf=r=>(r[12]===1?{3:5,4:8,5:12,7:18,9:24}:{3:7,4:10,5:12,7:18,9:24})[r[1]]||12;
  const stonesFor=n=>({3:1,4:2,5:4,7:8,9:12}[n]||0);
  // Todas as casas sem pedra precisam continuar ligadas à entrada.
  function connected(n,stones){
    const seen=new Set([0]),queue=[0];
    for(const i of queue)for(const j of [i-n,i+n,i%n?i-1:-1,i%n<n-1?i+1:-1])
      if(j>=0&&j<n*n&&!stones.has(j)&&!seen.has(j)){seen.add(j);queue.push(j);}
    return seen.size===n*n-stones.size;
  }
  const attemptNumber=r=>Math.max(0,Math.floor(Number(r?.[9])||0));
  const variantNumber=r=>Math.max(0,Math.floor(Number(r?.[10])||0));
  function collapseChance(attempt){return attempt<2?0:attempt===2?.30:attempt===3?.55:.80;}
  function collapseRoll(seed,round,variant,attempt){
    let x=(Math.floor(Number(seed)||1)^Math.imul(round+1,0x9e3779b1)^Math.imul(variant+1,0x85ebca6b)^Math.imul(attempt,0xc2b2ae35))>>>0;
    x^=x>>>16;x=Math.imul(x,0x7feb352d);x^=x>>>15;x=Math.imul(x,0x846ca68b);x^=x>>>16;
    return (x>>>0)/4294967296;
  }
  const tileCell=(i,n)=>(2*Math.floor(i/n)+1)*MW+2*(i%n)+1;
  function build(seed,round,size=sizeFor(round,0,seed),variant=0,rocky=false){
    const n=boardSizes.includes(size)?size:5,walls=new Uint8Array(N).fill(1),tiles=[];
    // variant=0 reproduz exatamente a distribuição de sementes dos saves antigos.
    let rng=((Math.floor(Number(seed)||1)^Math.imul(round+1,0x9e3779b1)^Math.imul(variant,0x85ebca6b))>>>0)||1;
    const rand=()=>{rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return (rng>>>0)/4294967296;};
    for(let i=0;i<n*n;i++){const j=tileCell(i,n);walls[j]=0;if(i%n<n-1)walls[j+1]=0;if(Math.floor(i/n)<n-1)walls[j+MW]=0;if(i)tiles.push(i);}
    for(let i=tiles.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[tiles[i],tiles[j]]=[tiles[j],tiles[i]];}
    const seeds=tiles.slice(0,goalFor(n)),stones=new Set();
    if(rocky)for(const i of tiles.slice(seeds.length)){
      if(stones.size>=stonesFor(n))break;
      stones.add(i);if(!connected(n,stones))stones.delete(i);
    }
    return {n,walls,seeds,stones,targets:seeds.map(i=>tileCell(i,n)),theme:themes[round%themes.length]};
  }
  // Campos adicionais opcionais: [9] turnos esgotados, [10] variante, [11] desmoronamento pendente,
  // [12] galeria com pedras, [13] prêmio temporário sorteado, [14] pedras achadas, [15] pedras quebradas.
  const boardOf=row=>Array.isArray(row?.[2])?row[2]:null;
  const boardRow=r=>entrances().find(e=>boardOf(e)===r);
  function prepare(row){
    let r=boardOf(row);
    const existing=Array.isArray(r)&&Number.isInteger(r[0])&&r[0]>=0&&boardSizes.includes(r[1])&&Number.isInteger(r[2])&&r[2]>=0&&r[2]<r[1]**2;
    const round=existing?r[0]:roundNumber()+entrances().filter(e=>e!==row&&boardOf(e)).length;
    const variant=existing?variantNumber(r):Math.max(0,Math.floor(Number(colony.journeyVariant)||0));
    const size=existing?r[1]:sizeFor(round,variant,world.seed);
    model=build(world.seed,round,size,variant,!existing||r[12]===1);
    if(!existing){
      const previous=colony.journeyState,old=Array.isArray(previous)&&previous[0]===round?[1,2,4].filter(x=>previous[3]&x).length:0;
      const migrated=model.seeds.slice(0,old);r=[round,model.n,0,[0,...migrated],migrated,0,0,0,0,0,variant,0,1,choosePrize()];r[5]=movesOf(r);row[2]=r;row[3]=0;colony.journeyVariant=variant+1;colony.journeyState=null;
    }
    const valid=i=>Number.isInteger(i)&&i>=0&&i<model.n**2;
    r[3]=Array.isArray(r[3])?[...new Set(r[3].filter(valid))]:[0];if(!r[3].includes(r[2]))r[3].push(r[2]);
    r[4]=Array.isArray(r[4])?[...new Set(r[4].filter(i=>model.seeds.includes(i)&&r[3].includes(i)))]:[];
    r[5]=Number.isFinite(r[5])?clamp(Math.floor(r[5]),0,movesOf(r)):movesOf(r);
    r[6]=Number.isFinite(r[6])?Math.max(0,r[6]):0;r[8]=Number.isInteger(r[8])?clamp(r[8],0,3):0;
    r[9]=attemptNumber(r);r[10]=variant;r[11]=r[11]===1?1:0;r[12]=r[12]===1?1:0;
    if(!blessings[r[13]])r[13]=choosePrize();
    for(const k of [14,15])r[k]=Array.isArray(r[k])?[...new Set(r[k].filter(i=>model.stones.has(i)))]:[];
    for(const i of r[15])model.stones.delete(i);
    stoneFx=null;
    owner=r;return r;
  }
  function makeTexture(){
    const t=makeCanvas(64,64),p=t.getContext('2d');
    p.fillStyle=model.theme.walls[1];p.fillRect(0,0,64,64);
    if(typeof ART!=='undefined'&&ART.paper){p.save();p.globalAlpha=.22;p.drawImage(ART.paper,0,0,64,64);p.restore();}
    for(let i=0;i<260;i++){const x=hash1(i*29+7)*64,y=hash1(i*19+9)*64;p.fillStyle=i%2?'rgba(255,222,170,.16)':'rgba(36,20,12,.22)';p.fillRect(x,y,1+hash1(i*11)*3,1+hash1(i*13)*2);}
    for(let k=0;k<5;k++){p.strokeStyle=k%2?'#816044':'#795337';p.globalAlpha=.36;p.lineWidth=1.4;p.beginPath();p.moveTo(0,8+k*12);p.bezierCurveTo(16,1+k*12,38,15+k*12,64,6+k*12);p.stroke();}p.globalAlpha=1;
    return t;
  }
  // União de tubos arredondados que percorrem os eixos centrais do tabuleiro.
  // A câmera permanece no eixo; a superfície tem teto em arco e piso contínuo.
  function tunnelClearance(x,y,z,n){
    const lo=1.5,hi=2*n-.5,cl=(v)=>Math.max(lo,Math.min(hi,v));
    const a=cl(x),b=cl(y),gx=cl(Math.round((x-lo)/2)*2+lo),gy=cl(Math.round((y-lo)/2)*2+lo);
    const d2=Math.min((x-a)**2+(y-gy)**2,(x-gx)**2+(y-b)**2);
    const h=(z-.37)*.78;
    return Math.min(z+.06,.62-Math.sqrt(d2+h*h));
  }
  // Pedra dentro do mesmo traçado de raios do túnel: herda a resolução, a textura e a luz dele.
  function rockDistance(X,Y,Z,k){
    const w=.52*(.6+.4*k.size),px=(X-k.x)/w,py=(Y-k.y)/w,pz=(Z-.03)/(.46*k.size),p=k.phase;
    const bump=.13*Math.sin(px*4.3+p)*Math.sin(py*4.9+p*2)+.09*Math.sin(pz*5.2+px*3.1+p)+.05*Math.sin(px*9+pz*8-py*7);
    return (Math.sqrt(px*px+py*py+pz*pz)-1+bump)*.3*k.size;
  }
  function traceRock(x,y,dx,dy,dz,k,max){
    // A marcha só acontece dentro do elipsoide que envolve a pedra.
    const w=.52*(.6+.4*k.size),h=.46*k.size,ox=(x-k.x)/w,oy=(y-k.y)/w,oz=.32/h,vx=dx/w,vy=dy/w,vz=dz/h;
    const a=vx*vx+vy*vy+vz*vz,b=ox*vx+oy*vy+oz*vz,q=b*b-a*(ox*ox+oy*oy+oz*oz-1.6);
    if(q<=0)return 0;
    const root=Math.sqrt(q),end=Math.min(max,(root-b)/a);let t=Math.max(.05,(-root-b)/a);
    for(let n=0;n<26&&t<end;n++){
      const d=rockDistance(x+dx*t,y+dy*t,.35+dz*t,k);if(d<.008)return t;
      t+=Math.max(.012,d);
    }
    return 0;
  }
  function visibleRocks(x,y,a){
    const n=model.n,dx=Math.cos(a),dy=Math.sin(a),list=[];
    for(const i of model.stones){
      const fx=stoneFx?.i===i?stoneFx:null;if(!fx&&!owner[14].includes(i))continue;
      const [sx,sy]=pos(tileCell(i,n)),ox=sx+.5-x,oy=sy+.5-y,f=ox*dx+oy*dy;
      if(Math.min(Math.abs(ox),Math.abs(oy))>.6||f<.3||f>6||fx?.size<=.05)continue;
      list.push({x:sx+.5,y:sy+.5,phase:hash1(i*13+7)*TAU,size:fx?fx.size:1,reveal:fx?fx.reveal:1,f});
    }
    return list.sort((p,q)=>p.f-q.f);
  }
  function rockColor(X,Y,Z,k,dx,dy,t,out,o){
    const e=.02,d=rockDistance(X,Y,Z,k),nx=rockDistance(X+e,Y,Z,k)-d,ny=rockDistance(X,Y+e,Z,k)-d,nz=rockDistance(X,Y,Z+e,k)-d,m=Math.hypot(nx,ny,nz)||1;
    const light=.30+.80*Math.max(0,(-nx*dx*.62-ny*dy*.62+nz*.66)/m);
    const tx=((X+Y*.7)*52)|0,ty=((Z*1.3+X*.3)*52)|0,p=((ty&63)*64+(tx&63))*4,tex=.58+(soilPixels[p]+soilPixels[p+1])/2/255*.75;
    // Rachaduras aparecem conforme a formiga quebra.
    const crack=k.size<.98&&Math.abs(Math.sin(X*11+Z*9+k.phase)*Math.cos(Y*10-Z*7))<.12?.5:1;
    const shade=(.32+.77/(1+t*.49+t*t*.095))*light*tex*crack,v=k.reveal;
    out[o]=out[o]*(1-v)+(118*shade+7)*v;out[o+1]=out[o+1]*(1-v)+(111*shade+6)*v;out[o+2]=out[o+2]*(1-v)+(104*shade+5)*v;
  }
  let nearField=null;
  // Contorno da pedra à frente, medido no mesmo ponto de vista do túnel.
  function rockShape(i,x,y,a){
    const dx=Math.cos(a),dy=Math.sin(a),[sx,sy]=pos(tileCell(i,model.n)),k={x:sx+.5,y:sy+.5,phase:hash1(i*13+7)*TAU,size:1};
    const back=.30;if(tunnelClearance(x-dx*back,y-dy*back,.35,model.n)>.24){x-=dx*back;y-=dy*back;}
    const w=160,h=90,mask=makeCanvas(w,h),p=mask.getContext('2d'),im=p.createImageData(w,h),box=[w,h,0,0];
    for(let j=0;j<h;j++)for(let q=0;q<w;q++){
      const v=(.43-(j+.5)/h)*.85,u=((q+.5)/w*2-1)*.62,rx=dx-dy*u,ry=dy+dx*u,t=traceRock(x,y,rx,ry,v,k,6.5);
      if(!t||tunnelClearance(x+rx*t,y+ry*t,.35+v*t,model.n)<=0)continue;
      const o=(j*w+q)*4;im.data[o]=255;im.data[o+1]=224;im.data[o+2]=138;im.data[o+3]=255;
      box[0]=Math.min(box[0],q);box[1]=Math.min(box[1],j);box[2]=Math.max(box[2],q+1);box[3]=Math.max(box[3],j+1);
    }
    if(box[2]<=box[0])return null;
    p.putImageData(im,0,0);
    return {mask,x:box[0]/w,y:box[1]/h,w:(box[2]-box[0])/w,h:(box[3]-box[1])/h};
  }
  function drawTunnel(x,y,a,paintAnt){
    // Em aparelhos lentos o traçado usa menos pontos; o quadro final tem o mesmo tamanho.
    const w=Math.round(176*tunnelScale),h=Math.round(99*tunnelScale);
    if(!tunnelBuffer||tunnelBuffer.width!==w){tunnelBuffer=makeCanvas(w,h);tunnelImage=tunnelBuffer.getContext('2d').createImageData(w,h);}
    if(!soilPixels)soilPixels=texture.getContext('2d').getImageData(0,0,64,64).data;
    const out=tunnelImage.data,px=soilPixels,dx=Math.cos(a),dy=Math.sin(a),n=model.n;
    // Pequeno recuo seguro da câmera, especialmente no fim de um túnel.
    const back=.30;if(tunnelClearance(x-dx*back,y-dy*back,.35,n)>.24){x-=dx*back;y-=dy*back;}
    const rocks=visibleRocks(x,y,a);
    // Cada bloco de pontos avança junto pelo vão livre e só depois se separa.
    const B=8,bw=Math.ceil(w/B),spread=.5*B*Math.hypot(1.24/w,.85/h)*1.08;
    if(!nearField||nearField.length<bw*Math.ceil(h/B))nearField=new Float32Array(bw*Math.ceil(h/B));
    for(let q=0,o=0;q<h;q+=B)for(let p=0;p<w;p+=B,o++){
      const v=(.43-(q+B/2)/h)*.85,u=((p+B/2)/w*2-1)*.62,rx=dx-dy*u,ry=dy+dx*u;let t=.035;
      for(let k=0;k<40&&t<6.5;k++){const c=tunnelClearance(x+rx*t,y+ry*t,.35+v*t,n)*.82-spread*t;if(c<.02)break;t+=Math.min(.40,c);}
      nearField[o]=t;
    }
    for(let j=0;j<h;j++){
      const v=(.43-(j+.5)/h)*.85,line=(j/B|0)*bw;
      for(let i=0;i<w;i++){
        const u=((i+.5)/w*2-1)*.62,rx=dx-dy*u,ry=dy+dx*u,k=(j*w+i)*4;
        let rock=null,rt=0;
        for(let q=0;q<rocks.length;q++){rt=traceRock(x,y,rx,ry,v,rocks[q],6.5);if(rt){rock=rocks[q];break;}}
        // Pedra inteira à vista: o que está atrás dela não precisa ser traçado.
        if(rock&&rock.reveal>=1&&tunnelClearance(x+rx*rt,y+ry*rt,.35+v*rt,n)>0){out[k+3]=255;rockColor(x+rx*rt,y+ry*rt,.35+v*rt,rock,dx,dy,rt,out,k);continue;}
        let t=nearField[line+(i/B|0)],hit=false,X=0,Y=0,Z=0;
        for(let s=0;s<68&&t<6.5;s++){
          X=x+rx*t;Y=y+ry*t;Z=.35+v*t;const c=tunnelClearance(X,Y,Z,n);
          if(c<.012){hit=true;break;}
          t+=Math.max(.018,Math.min(.40,c*.82));
        }
        if(!hit){out[k]=16;out[k+1]=15;out[k+2]=12;out[k+3]=255;}
        else{
          const floor=Z<-.035,tx=(X+Y*.71)*32,ty=(floor?Y-X*.3:Z+X*.17+Y*.13)*47,ix=Math.floor(tx),iy=Math.floor(ty),fx=tx-ix,fy=ty-iy;
          const shade=(.32+.77/(1+t*.49+t*t*.095))*(floor?.83:1)*(.78+.22*Math.max(0,1-Math.abs(u)))*(.88+.12*Math.sin((X+Y)*4+Z*8));
          const r0=(iy&63)*64,r1=((iy+1)&63)*64,c0=ix&63,c1=(ix+1)&63,p00=(r0+c0)*4,p10=(r0+c1)*4,p01=(r1+c0)*4,p11=(r1+c1)*4;
          const w00=(1-fx)*(1-fy)*shade,w10=fx*(1-fy)*shade,w01=(1-fx)*fy*shade,w11=fx*fy*shade;
          out[k]=px[p00]*w00+px[p10]*w10+px[p01]*w01+px[p11]*w11+9;
          out[k+1]=px[p00+1]*w00+px[p10+1]*w10+px[p01+1]*w01+px[p11+1]*w11+5;
          out[k+2]=px[p00+2]*w00+px[p10+2]*w10+px[p01+2]*w01+px[p11+2]*w11+2;out[k+3]=255;
        }
        if(rock&&rt<t)rockColor(x+rx*rt,y+ry*rt,.35+v*rt,rock,dx,dy,rt,out,k);
      }
    }
    const tg=tunnelBuffer.getContext('2d');tg.putImageData(tunnelImage,0,0);const k=tunnelScale;
    // Lascas na mesma resolução baixa do cenário.
    if(stoneFx?.chips)for(const c of stoneFx.chips){
      const s=(performance.now()-c.at)/620;if(s<0||s>=1)continue;
      tg.fillStyle=c.c;tg.globalAlpha=1-s*s;tg.fillRect(Math.round(w/2+(c.x+c.vx*s)*k),Math.round(h*.52+(c.y+c.vy*s+58*s*s)*k),Math.max(1,Math.round(c.r*k)),Math.max(1,Math.round(c.r*k)));
    }
    tg.globalAlpha=1;
    // A formiga entra na mesma resolução baixa do cenário.
    tg.save();tg.scale(w/W,h/H);paintAnt(tg);tg.restore();
    g.imageSmoothingEnabled=true;g.drawImage(tunnelBuffer,0,0,W,H);
  }
  // Sprite em perspectiva traseira: mesmas cores da operária, anatomia e seis patas articuladas.
  function drawRearAnt(g,x,y,gait,moving,yaw=0){
    const pal=ANT_PAL.worker,phase=moving?gait:0,bob=moving?Math.sin(phase*2)*.9:0;
    g.save();g.translate(x,y+bob);g.scale(.62,.62);
    const c=Math.cos(yaw),s=Math.sin(yaw),P=(px,py)=>[px*c+(py+12)*s*.9,(py+12)*(.62+.38*Math.abs(c))-px*s*.46-12];
    g.fillStyle='rgba(22,14,9,.38)';g.beginPath();g.ellipse(0,15,29,9,0,0,TAU);g.fill();
    const stroke=(pts,width,col)=>{g.strokeStyle=col;g.lineWidth=width;g.lineCap='round';g.lineJoin='round';g.beginPath();pts.forEach(([px,py],i)=>{const [X,Y]=P(px,py);i?g.lineTo(X,Y):g.moveTo(X,Y);});g.stroke();};
    for(const side of [-1,1]){
      for(let k=0;k<3;k++){
        const p=phase+(k+(side<0?1:0))*Math.PI, stride=moving?Math.cos(p)*7:0,lift=moving?Math.max(0,Math.sin(p))*3:0;
        const hip=[side*(5+k*1.1),-19+k*8],knee=[side*(21+k*2),-29+k*12+stride*.38-lift],foot=[side*(29+k*3),-19+k*15+stride-lift],toe=[foot[0]+side*4,foot[1]+3];
        stroke([hip,knee,foot,toe],3.4,rgb(pal.dark));stroke([hip,knee,foot],1.9,rgb(pal.leg));stroke([foot,toe],1.15,rgb(pal.light,.65));
      }
      const sw=moving?Math.sin(phase+side)*1.6:0;stroke([[side*5,-34],[side*(14+sw),-43],[side*(17+sw),-52]],1.9,rgb(pal.leg));stroke([[side*(14+sw),-43],[side*(17+sw),-52]],.9,rgb(pal.light,.7));
    }
    const part=(px,py,rx,ry)=>{[px,py]=P(px,py);const stretch=Math.abs(s);rx=rx*(1+.30*stretch);ry=ry*(1-.20*stretch);const gr=g.createRadialGradient(px-rx*.35,py-ry*.43,1,px,py,Math.max(rx,ry));gr.addColorStop(0,rgb(pal.light));gr.addColorStop(.42,rgb(pal.body));gr.addColorStop(1,rgb(pal.dark));g.beginPath();g.ellipse(px,py,rx,ry,-yaw*.6,0,TAU);g.fillStyle=gr;g.fill();g.strokeStyle=rgb(pal.dark);g.lineWidth=1;g.stroke();};
    part(0,-31,10,8);part(0,-17,8,11);part(0,-5,4.8,6);part(0,7,14,18);
    g.strokeStyle=rgb(pal.dark,.58);g.lineWidth=1.1;for(const yy of [0,8,15]){g.beginPath();const r=Math.sqrt(Math.max(0,1-((yy-7)/18)**2))*13;g.moveTo(...P(-r,yy));g.quadraticCurveTo(...P(0,yy+4),...P(r,yy));g.stroke();}
    g.restore();
  }
  // Máscara pré-renderizada: dois focos com bordas difusas, sem WebGL.
  function makeLightMask(){
    const c=makeCanvas(W,H),p=c.getContext('2d');
    function light(x,y,rx,ry,strength){
      p.save();p.translate(x,y);p.scale(rx,ry);
      const l=p.createRadialGradient(0,0,0,0,0,1);
      l.addColorStop(0,'rgba(0,0,0,'+strength+')');
      l.addColorStop(.43,'rgba(0,0,0,'+(strength*.94)+')');
      l.addColorStop(.75,'rgba(0,0,0,'+(strength*.4)+')');
      l.addColorStop(1,'rgba(0,0,0,0)');
      p.fillStyle=l;p.fillRect(-1,-1,2,2);p.restore();
    }
    light(W*.5,H*.42,W*.46,H*.47,.99);
    light(W*.5,H*.85,W*.29,H*.17,.98);
    return c;
  }
  function render(x,y,a,gait=0,moving=false,discovery=0,yaw=0){
    if(!g||!cv?.isConnected||!model)return;
    const began=performance.now();
    drawTunnel(x,y,a,p=>drawRearAnt(p,W/2,H*.85,gait,moving,yaw));
    walkerAt=[x,y,a,gait,moving];drawWalker();
    // Foco da passagem e foco da exploradora, fundidos com o fundo da tela.
    if(!lightMask)lightMask=makeLightMask();
    // Fora da luz o quadro fica transparente e se mistura ao fundo da tela.
    g.globalCompositeOperation='destination-in';g.drawImage(lightMask,0,0);g.globalCompositeOperation='source-over';
    // Se o aparelho não acompanha, a próxima cena usa menos pontos.
    drawCost=drawCost*.9+Math.min(30,performance.now()-began)*.1;
    if(drawCost>11&&tunnelScale>.5){tunnelScale=Math.max(.5,tunnelScale-.17);drawCost=5;}
    // Iluminação localizada, nunca revela sementes de casas ainda não visitadas.
    const home=owner[2]===0,alpha=clamp(discovery,0,1);
    if(alpha>0||home){
      const sx=W*.5,sy=H*.67,r=alpha>0?44:32,glow=g.createRadialGradient(sx,sy,1,sx,sy,r);
      glow.addColorStop(0,alpha>0?'rgba(237,196,105,'+(.29*alpha)+')':'rgba(141,180,103,.14)');
      glow.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=glow;g.fillRect(sx-r,sy-r,r*2,r*2);
      if(alpha>0){g.save();g.translate(sx,sy);g.rotate(-.35);g.globalAlpha=alpha;g.fillStyle='#e7c37c';g.strokeStyle='#ffe2a2';g.lineWidth=1;g.beginPath();g.ellipse(0,0,6,10,0,0,TAU);g.fill();g.stroke();g.beginPath();g.moveTo(0,-7);g.quadraticCurveTo(-3,0,0,7);g.stroke();g.restore();}
    }
  }
  function adjacentTile(a,b,n){return Math.abs(a%n-b%n)+Math.abs(Math.floor(a/n)-Math.floor(b/n))===1;}
  // Peças do tabuleiro: a própria operária do jogo, a pedra do túnel e a semente.
  let rockTile='';
  // Operária vista de cima, com a cabeça para o alto do desenho: seis patas presas ao tórax,
  // cintura fina e antenas dobradas. Corpo com 44 unidades.
  function drawTopAnt(p,gait,moving,thin){
    const pal=ANT_PAL.worker,dark=rgb(pal.dark),phase=moving?gait:0;
    p.lineCap=p.lineJoin='round';
    const line=(pts,w,col)=>{p.strokeStyle=col;p.lineWidth=w;p.beginPath();pts.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y));p.stroke();};
    const legs=[[-9,9,-14,13.5,-22],[-5.5,11,-7.5,18,-3],[-2,9.5,4.5,14.5,16]];
    // Três patas apoiam enquanto as outras três avançam.
    for(const side of [-1,1])legs.forEach(([hy,kx,ky,fx,fy],k)=>{
      const q=phase+((k+(side<0?1:0))%2)*Math.PI,go=moving?Math.cos(q)*4.2:0,up=moving?Math.max(0,Math.sin(q))*1.8:0;
      line([[side*2.4,hy],[side*(kx-up*.4),ky+go*.45],[side*(fx-up),fy+go]],thin,dark);
    });
    for(const side of [-1,1]){const sway=moving?Math.sin(phase+side)*1.3:0;line([[side*2.4,-19],[side*7.2,-23],[side*(5.4+sway),-30.5]],thin*.8,dark);}
    for(const side of [-1,1])line([[side*3,-19.5],[side*2.6,-22.6],[side*.5,-23]],thin,dark);
    const part=(x,y,rx,ry)=>{
      const f=p.createRadialGradient(x-rx*.3,y-ry*.35,.3,x,y,Math.max(rx,ry)*1.08);f.addColorStop(0,rgb(pal.light));f.addColorStop(.5,rgb(pal.body));f.addColorStop(1,dark);
      p.beginPath();p.ellipse(x,y,rx,ry,0,0,TAU);p.fillStyle=f;p.fill();p.strokeStyle=dark;p.lineWidth=.8;p.stroke();
    };
    part(0,13.6,6.9,8.6);part(0,4.6,2.1,2);part(0,1.6,1.7,1.7);part(0,-5.4,3.5,6.4);
    p.strokeStyle=rgb(pal.dark,.5);p.lineWidth=.9;for(const [y,r] of [[10.4,5.9],[14.4,6.3],[18.2,4.8]]){p.beginPath();p.moveTo(-r,y);p.quadraticCurveTo(0,y+2.4,r,y);p.stroke();}
    // Cabeça em formato de coração, mais larga atrás.
    p.beginPath();p.moveTo(0,-11.4);p.bezierCurveTo(3,-9.6,6.6,-11.4,5.9,-15.4);p.bezierCurveTo(5.400,-18.6,3.4,-20.6,0,-20.6);p.bezierCurveTo(-3.4,-20.6,-5.4,-18.6,-5.9,-15.4);p.bezierCurveTo(-6.6,-11.4,-3,-9.6,0,-11.4);
    const f=p.createRadialGradient(-1.6,-17.4,.4,0,-15.4,7);f.addColorStop(0,rgb(pal.light));f.addColorStop(.5,rgb(pal.body));f.addColorStop(1,dark);p.fillStyle=f;p.fill();p.strokeStyle=dark;p.lineWidth=.8;p.stroke();
    p.fillStyle='#1d0d06';for(const side of [-1,1]){p.beginPath();p.ellipse(side*4.5,-16.4,.95,1.3,side*.3,0,TAU);p.fill();}
  }
  // O tabuleiro é a própria terra: a formiga anda e o túnel se abre atrás dela.
  let walkerAt=null,walkerBox=null,groundBase=null,groundKey='',openCells=null,groundTimer=0;
  function measureBoard(){
    const w=$('journeyBoard')?.clientWidth||0;
    walkerBox=w?{size:w,p:w/model.n,k:Math.min(3,window.devicePixelRatio||1)}:null;return walkerBox;
  }
  function drawWalker(){
    const el=$('journeyBoard')?.querySelector('.journey-walker');if(!el||!walkerAt)return;
    if(!walkerBox&&!measureBoard())return;
    const [x,y,a,gait,moving]=walkerAt,{p:cell,k}=walkerBox,len=clamp(cell*.62,17,30),size=Math.ceil(cell*1.7),px=Math.round(size*k);
    if(el.width!==px){el.width=el.height=px;el.style.width=el.style.height=size+'px';}
    const p=el.getContext('2d'),s=px/size*len/44;p.setTransform(1,0,0,1,0,0);p.clearRect(0,0,px,px);p.translate(px/2,px/2);
    const halo=p.createRadialGradient(0,0,0,0,0,px/2);halo.addColorStop(0,'rgba(255,240,190,.5)');halo.addColorStop(.5,'rgba(255,226,150,.2)');halo.addColorStop(1,'rgba(255,226,150,0)');p.fillStyle=halo;p.fillRect(-px/2,-px/2,px,px);
    p.save();p.translate(0,2.6*s);p.rotate(a+Math.PI/2);p.scale(s,s);p.fillStyle='rgba(50,24,8,.28)';p.beginPath();p.ellipse(0,-15,6.500,5.500,0,0,TAU);p.ellipse(0,-5,4,7,0,0,TAU);p.ellipse(0,13,8,9.500,0,0,TAU);p.fill();p.restore();
    p.rotate(a+Math.PI/2);p.scale(s,s);p.translate(0,3);drawTopAnt(p,gait,moving,Math.max(1.7,1.05*k/s));
    el.style.transform='translate('+((x-.5)/2*cell-size/2)+'px,'+((y-.5)/2*cell-size/2)+'px)';
  }
  const roundCell=(path,x,y,w,h,r)=>{path.moveTo(x+r,y);path.arcTo(x+w,y,x+w,y+h,r);path.arcTo(x+w,y+h,x,y+h,r);path.arcTo(x,y+h,x,y,r);path.arcTo(x,y,x+w,y,r);path.closePath();};
  // Terra fechada: só é pintada de novo quando o tamanho muda.
  function soilBoard(n,size,k){
    const key=[n,size,k,owner[0]].join();if(groundKey===key)return groundBase;
    const px=Math.round(size*k),c=makeCanvas(px,px),p=c.getContext('2d'),cell=size/n;p.scale(k,k);
    p.fillStyle='#5f3b22';p.fillRect(0,0,size,size);
    for(let i=0;i<n*n;i++){
      const x=i%n*cell,y=Math.floor(i/n)*cell,e=cell*.045,w=cell-e*2,r=cell*.24,alt=(i%n+Math.floor(i/n))%2;
      p.fillStyle='rgba(38,20,9,.5)';p.beginPath();roundCell(p,x+e,y+e+cell*.035,w,w,r);p.fill();
      const f=p.createLinearGradient(0,y,0,y+cell);f.addColorStop(0,alt?'#95613a':'#a06a41');f.addColorStop(1,alt?'#7c4d2c':'#865532');
      p.fillStyle=f;p.beginPath();roundCell(p,x+e,y+e,w,w-cell*.02,r);p.fill();
    }
    const dots=Math.round(size*size/62);
    for(let j=0;j<dots;j++){
      const x=hash1(j*13+5)*size,y=hash1(j*29+11)*size,r=.4+hash1(j*7)*1.1;
      p.fillStyle=j%3?'rgba(48,26,12,.26)':'rgba(231,184,128,.24)';p.beginPath();p.ellipse(x,y,r*1.3,r,hash1(j*3)*3,0,TAU);p.fill();
    }
    // Pedrinhas e raízes finas, só enfeite: não mostram onde estão as pedras de verdade.
    for(let j=0;j<n*2+4;j++){
      const x=hash1(j*71+3)*size,y=hash1(j*53+9)*size,r=1.3+hash1(j*17)*1.5;
      p.fillStyle='rgba(40,22,10,.4)';p.beginPath();p.ellipse(x,y+.8,r*1.25,r,.3,0,TAU);p.fill();
      p.fillStyle=j%2?'#b39a7c':'#9a8068';p.beginPath();p.ellipse(x,y,r*1.2,r*.9,.3,0,TAU);p.fill();
    }
    p.lineCap='round';
    for(let j=0;j<4;j++){
      let x=(.12+hash1(j*97+2)*.76)*size,y=0;p.strokeStyle='rgba(222,184,136,.3)';p.lineWidth=1.3;p.beginPath();p.moveTo(x,y);
      for(let q=0;q<4;q++){const nx=x+(hash1(j*31+q*7)-.5)*size*.09,ny=y+size*(.03+hash1(j*19+q)*.035);p.quadraticCurveTo(x,(y+ny)/2,nx,ny);x=nx;y=ny;}p.stroke();
    }
    groundBase=c;groundKey=key;return c;
  }
  function paintGround(){
    cancelAnimationFrame(groundTimer);groundTimer=0;
    const c=$('journeyBoard')?.querySelector('.journey-ground');if(!c||!openCells||!walkerBox&&!measureBoard())return;
    const {size,p:cell,k}=walkerBox,n=model.n,px=Math.round(size*k),now=performance.now();
    if(c.width!==px)c.width=c.height=px;
    const p=c.getContext('2d');p.setTransform(1,0,0,1,0,0);p.drawImage(soilBoard(n,size,k),0,0,px,px);p.scale(k,k);
    let growing=false;
    // Abre com um balanço de gelatina.
    const grow=i=>{const at=openCells.get(i);if(at===undefined)return 0;const t=(now-at)/520;if(t>=1)return 1;growing=true;if(t<=0)return 0;return t<.55?Math.sin(t/.55*Math.PI/2)*1.08:1+Math.cos((t-.55)/.45*Math.PI*1.5)*.08*(1-(t-.55)/.45);};
    const path=new Path2D(),sizes=new Map();for(const i of openCells.keys())sizes.set(i,grow(i));
    for(const [i,s] of sizes){
      if(s<=0)continue;const x=(i%n+.5)*cell,y=(Math.floor(i/n)+.5)*cell,h=cell*.41*s;roundCell(path,x-h,y-h,h*2,h*2,h*.66);
      for(const [j,dx,dy] of [[i%n<n-1?i+1:-1,1,0],[i+n,0,1]]){
        const o=sizes.get(j)||0;if(o<=0)continue;const w=cell*.29*Math.min(s,o);
        path.rect(dx?x:x-w,dy?y:y-w,dx?cell:w*2,dy?cell:w*2);
      }
    }
    p.lineJoin='round';p.strokeStyle='rgba(46,25,12,.55)';p.lineWidth=cell*.1;p.stroke(path);
    p.save();p.clip(path);p.fillStyle='#7d5230';p.fillRect(0,0,size,size);
    p.translate(0,cell*.055);p.fillStyle='#cda06a';p.fill(path);p.translate(0,cell*.05);p.fillStyle='#d9b27c';p.fill(path);p.translate(0,-cell*.105);
    for(const i of openCells.keys()){
      const ox=i%n*cell,oy=Math.floor(i/n)*cell;
      for(let q=0;q<7;q++){p.fillStyle=q%3?'rgba(140,92,50,.3)':'rgba(255,240,208,.55)';p.beginPath();p.ellipse(ox+hash1(i*41+q*13)*cell,oy+hash1(i*23+q*31)*cell,.6+hash1(q*5+i)*.9,.5+hash1(q+i*3)*.6,0,0,TAU);p.fill();}
    }
    for(const i of owner[4]){
      const x=(i%n+.5)*cell,y=(Math.floor(i/n)+.5)*cell,f=p.createRadialGradient(x,y,0,x,y,cell*.5);f.addColorStop(0,'rgba(255,196,52,.75)');f.addColorStop(1,'rgba(255,196,52,0)');p.fillStyle=f;p.fillRect(x-cell/2,y-cell/2,cell,cell);
    }
    p.restore();
    if(growing)groundTimer=requestAnimationFrame(paintGround);
  }
  function rockIcon(){
    if(!rockTile){
      const n=72,c=makeCanvas(n,n),p=c.getContext('2d'),im=p.createImageData(n,n),k={x:2,y:0,phase:1.3,size:1};
      if(!soilPixels)soilPixels=texture.getContext('2d').getImageData(0,0,64,64).data;
      for(let j=0;j<n;j++)for(let i=0;i<n;i++){
        const u=((i+.5)/n-.5)*.98,v=(.5-(j+.5)/n)*.80-.1,o=(j*n+i)*4,t=traceRock(.4,0,1,u,v,k,9);
        if(t){const col=[0,0,0];rockColor(.4+t,u*t,.35+v*t,{...k,reveal:1},1,0,.4,col,0);for(let q=0;q<3;q++)im.data[o+q]=Math.min(255,col[q]*1.2);im.data[o+3]=255;}
      }
      p.putImageData(im,0,0);rockTile=c.toDataURL();
    }
    return '<img class="journey-rock" alt="" draggable="false" src="'+rockTile+'">';
  }
  const seedIcon='<svg class="journey-seed" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3C26 9 28 21 21 27c-3 2.6-7 2.6-10 0C4 21 6 9 16 3Z" fill="#c98a2e" stroke="#7a4b17" stroke-width="1.6"/><path d="M15.4 5.6C9 10.5 7.600 19 12 24.500 11 17 12 11 15.400 5.600Z" fill="#f2c868"/><path d="M17 8c2.400 5 2.400 12 0 17" fill="none" stroke="#8d5a1e" stroke-width="1.300" stroke-linecap="round"/></svg>';
  // Olheiro visto de cima: meio buraco encostado na borda, com terra solta em volta.
  const homeIcon=(()=>{
    // Contorno torto, sem repetição: monte largo, borda clara e a boca do túnel.
    const blob=(r,wave,seed)=>{let d='';for(let j=0;j<=26;j++){const a=j%26/26*TAU,q=r*(1+wave*(Math.sin(a*2+seed)*.5+Math.sin(a*3-seed*2)*.35+Math.sin(a*5+seed*3)*.3));d+=(j?'L':'M')+(20+Math.cos(a)*q).toFixed(1)+' '+(20+Math.sin(a)*q).toFixed(1);}return d+'Z';};
    const tones=['#8a5732','#b67a49','#7a4a29','#cb935d'];let grains='';
    for(let j=0;j<64;j++){
      // Mais terra perto da boca e alguns grãos soltos por fora.
      const a=hash1(j*17+3)*TAU,r=9.6+Math.pow(hash1(j*29+7),1.5)*3.6,s=.4+hash1(j*11+1)*.7;
      grains+='<ellipse cx="'+(20+Math.cos(a)*r).toFixed(1)+'" cy="'+(20+Math.sin(a)*r).toFixed(1)+'" rx="'+(s*1.25).toFixed(1)+'" ry="'+s.toFixed(1)+'" fill="'+tones[j%4]+'" transform="rotate('+Math.round(hash1(j*5)*180)+' '+(20+Math.cos(a)*r).toFixed(1)+' '+(20+Math.sin(a)*r).toFixed(1)+')"/>';
    }
    return '<svg class="journey-door" viewBox="6 20 28 15" aria-hidden="true"><path d="'+blob(12.7,.08,1)+'" fill="#b98352"/><path d="'+blob(11.3,.08,2.2)+'" fill="#a06a3d"/>'+grains+'<path d="'+blob(9.7,.05,4)+'" fill="#6e4224"/><path d="'+blob(8.7,.05,4)+'" fill="#351c0e"/><path d="'+blob(7,.05,4)+'" fill="#170a04"/></svg>';
  })();
  const stepsIcon='<svg viewBox="0 0 32 32" aria-hidden="true" fill="currentColor"><ellipse cx="11" cy="19" rx="4.200" ry="6.200" transform="rotate(-12 11 19)"/><circle cx="6.500" cy="10.500" r="1.900"/><circle cx="10.500" cy="8.800" r="1.900"/><circle cx="14.300" cy="10.600" r="1.700"/><ellipse cx="22.500" cy="24" rx="3.300" ry="4.700" transform="rotate(14 22.500 24)"/><circle cx="20.500" cy="16.800" r="1.500"/><circle cx="23.800" cy="16" r="1.500"/><circle cx="26.800" cy="17.800" r="1.400"/></svg>';
  function board(){
    const el=$('journeyBoard');if(!el)return;const n=model.n,visited=new Set(owner[3]),found=new Set(owner[4]),rocks=new Set(owner[14].filter(i=>model.stones.has(i))),broken=new Set(owner[15]);(el.closest('.journey-game')||el).style.setProperty('--journey-size',n);
    if(el.querySelectorAll('button').length!==n*n){el.replaceChildren();for(let i=0;i<n*n;i++){const b=document.createElement('button');b.type='button';b.onclick=()=>press(i);el.append(b);}
      const w=document.createElement('canvas');w.className='journey-walker';w.setAttribute('aria-hidden','true');el.append(w);walkerBox=null;openCells=null;
      const f=document.createElement('canvas');f.className='journey-ground';f.setAttribute('aria-hidden','true');el.append(f);}
    for(let i=0;i<n*n;i++){
      const b=el.children[i],name='journey-tile'+(visited.has(i)?' visited':'')+(found.has(i)?' found':'')+(i===owner[2]?' current':'')+(i===0?' home':'')+((i%n+Math.floor(i/n))%2?' alt':'')+(rocks.has(i)?' stone':'')+(broken.has(i)&&!visited.has(i)?' cleared':'')+(i===aimed?' aimed':'')+(i===queued?' queued':'');
      const allowed=adjacentTile(owner[2],i,n)&&owner[5]>0&&owner[6]<=colony.time&&(!busy||walking);
      const full=name+(allowed?' reachable':'');if(b.className!==full)b.className=full;b.disabled=!allowed;b.setAttribute('aria-label','Linha '+(Math.floor(i/n)+1)+', coluna '+(i%n+1)+(rocks.has(i)?', pedra':found.has(i)?', semente encontrada':visited.has(i)?', explorada':', desconhecida')+(i===owner[2]?', posição atual':''));
      const art=i===owner[2]?'':rocks.has(i)?'rock':found.has(i)?'seed':i===0?'home':'';
      if(b.dataset.art!==art){b.dataset.art=art;b.innerHTML=i===owner[2]?'':rocks.has(i)?rockIcon():found.has(i)?seedIcon:i===0?homeIcon:'';}
    }
    // A casa nova começa a abrir quando a formiga já virou para ela.
    const cells=[...owner[3],...owner[15].filter(i=>!model.stones.has(i))],before=openCells;openCells=new Map();
    for(const i of cells)if(!openCells.has(i))openCells.set(i,before?before.get(i)??(still()?-1e9:performance.now()+(walking?120:0)):-1e9);
    paintGround();drawWalker();
  }
  // Um toque durante o passo vale para o passo seguinte.
  function press(i){
    if(!live())return;
    if(busy){if(walking&&adjacentTile(owner[2],i,model.n)){queued=i;board();}return;}
    if(i===aimed)breakStone(i);else if(model.stones.has(i))bump(i);else step(i);
  }
  function goOn(){const i=queued;queued=null;if(i===null||i===undefined)return false;if(owner[5]<=0){board();return false;}press(i);return true;}
  function status(message=''){
    if(!$('journeyStatus'))return;const total=model.seeds.length,count=owner[4].length;
    const notice=$('journeyStatus'),msg=message;
    if(msg){notice.textContent=msg;const note=$('journeyNotice');if(note){clearTimeout(noticeTimer);note.classList.add('visible');noticeTimer=setTimeout(()=>note.classList.remove('visible'),3800);const kind=/^Semente/.test(msg)?'found':owner[6]>colony.time?'rest':'hint';note.dataset.kind=kind;const glyph=note.querySelector('.journey-notice-icon');if(glyph)glyph.innerHTML=kind==='found'?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 3C23 10 20 20 12 21 4 20 1 10 12 3Z"/><path d="M12 6c-3 5-3 9 0 12"/></svg>':kind==='rest'?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M20 15A9 9 0 0 1 9 4 9 9 0 1 0 20 15Z"/></svg>':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><path d="M12 8v.1M12 11v5"/></svg>';if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&note.animate)note.animate([{opacity:.45,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],{duration:220,easing:'ease-out'});}}
    $('journeyCount').textContent=count+' de '+total;$('journeyMoves').textContent=owner[5];$('journeyCount').parentElement.setAttribute('aria-label',count+' de '+total+' sementes');$('journeyMoves').parentElement.setAttribute('aria-label',owner[5]+' movimentos');$('journeyMoves').closest('span').classList.toggle('few',owner[5]<=2);board();
  }
  function live(){return !!cv?.isConnected&&!$('modal').hidden&&!$('modal').classList.contains('cozy-closing')&&S.mode==='play'&&!!boardRow(owner);}
  // Ao acabar os movimentos, a exploradora descansa ou a galeria cede.
  function spendMove(){
    owner[5]--;
    if(owner[5]>0||owner[4].length>=model.seeds.length)return;
    owner[9]=attemptNumber(owner)+1;
    owner[11]=collapseRoll(world.seed,owner[0],variantNumber(owner),owner[9])<collapseChance(owner[9])?1:0;
    if(!owner[11]){owner[6]=colony.time+DAY*.3;owner[7]=0;recordEcoAchievement('journeyRests');ECO.log('a exploradora descansou entre etapas da busca por sementes');}
  }
  function heading(i){
    const n=model.n,from=owner[2],dx=i%n-from%n,dy=Math.floor(i/n)-Math.floor(from/n),dir=dirs.findIndex(d=>d[0]===dx&&d[1]===dy);
    const angle=dir*Math.PI/2,oldAngle=owner[8]*Math.PI/2;
    return {dx,dy,dir,angle,oldAngle,turn:((angle-oldAngle+Math.PI*3)%TAU)-Math.PI};
  }
  // A pedra encontrada pisca no túnel e no tabuleiro. Tocar nela quebra.
  function closeChoice(){
    if(aimed===null)return;
    aimed=null;const c=$('journeyBreak');if(!c)return;
    c.classList.add('leaving');c.disabled=true;setTimeout(()=>{if(aimed===null)c.hidden=true;},still()?0:190);
  }
  function placeChoice(){
    const c=$('journeyBreak'),s=c?.shape;if(!s||!cv?.isConnected||c.hidden)return;
    const r=cv.getBoundingClientRect(),o=cv.parentElement.getBoundingClientRect(),k=Math.min(r.width/W,r.height/H);
    const left=r.left-o.left+(r.width-W*k)/2,top=r.top-o.top+(r.height-H*k)/2;
    c.style.left=left+s.x*W*k+'px';c.style.top=top+s.y*H*k+'px';c.style.width=s.w*W*k+'px';c.style.height=s.h*H*k+'px';
    c.style.setProperty('--pill-x',(.5-s.x)*W*k+'px');c.style.setProperty('--pill-y',(.965-s.y)*H*k+'px');
  }
  // Movimento curto da formiga contra a pedra, usado ao encontrar e ao quebrar.
  function moveAt(turnFrom,turn,total,paint,done){
    const start=performance.now(),turnMs=Math.abs(turn)>.01?260:0;let paintAt=-Infinity;
    const frame=now=>{if(!live()){busy=false;raf=0;stoneFx=null;return;}
      const rot=turnMs?clamp((now-start)/turnMs,0,1):1,ms=clamp(now-start-turnMs,0,total);
      if(now-paintAt>=15||ms>=total){paintAt=now;paint(ms,turnFrom+turn*rot*rot*(3-2*rot),turn*Math.sin(Math.PI*rot)*.68);}
      if(ms<total)raf=requestAnimationFrame(frame);else{raf=0;done();}};
    raf=requestAnimationFrame(frame);
  }
  const still=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  // A pedra só aparece quando a formiga encosta nela. Achar não gasta movimento.
  function bump(i){
    if(!live()||busy||owner[5]<=0||owner[6]>colony.time||!adjacentTile(owner[2],i,model.n))return;
    closeChoice();$('journeyNotice')?.classList.remove('visible');
    const {dx,dy,dir,angle,oldAngle,turn}=heading(i),[x,y]=pos(tileCell(owner[2],model.n)),fresh=!owner[14].includes(i);
    audioInit();sfx('journeyTap');owner[8]=dir;if(fresh)owner[14].push(i);saveSoon();busy=true;
    stoneFx={i,reveal:fresh?0:1,size:1};if(!fresh)board();
    const done=()=>{busy=false;stoneFx=null;render(x+.5,y+.5,angle);status();$('journeyBoard')?.children[i]?.classList.add('bumped');offer(i,x+.5,y+.5,angle);};
    if(still()){sfx('journeyBump');done();return;}
    let hit=false;
    moveAt(oldAngle,turn,640,(ms,a,yaw)=>{
      const t=ms/640,go=Math.sin(Math.PI*t)*.42;stoneFx.reveal=fresh?clamp(t/.42,0,1):1;
      if(t>=.5&&!hit){hit=true;sfx('journeyBump');}
      render(x+.5+dx*go,y+.5+dy*go,a,t*TAU*1.5,t>0&&t<1,0,yaw);
    },done);
  }
  function offer(i,x,y,a){
    const c=$('journeyBreak');if(!c)return;
    const s=rockShape(i,x,y,a);aimed=i;board();
    $('journeyStatus').textContent='Pedra! Toque nela para quebrar.';
    if(!s)return;
    c.shape=s;const cut=c.querySelector('canvas'),p=cut.getContext('2d');
    // Véu da cor do botão com a forma da pedra.
    const sx=s.x*s.mask.width,sy=s.y*s.mask.height,sw=s.w*s.mask.width,sh=s.h*s.mask.height,m=6;
    cut.width=Math.round(s.w*W)+m*2;cut.height=Math.round(s.h*H)+m*2;
    const bw=cut.width-m*2,bh=cut.height-m*2;
    for(let q=0;q<12;q++)p.drawImage(s.mask,sx,sy,sw,sh,m+Math.cos(q*TAU/12)*1.6,m+Math.sin(q*TAU/12)*1.6,bw,bh);
    p.globalCompositeOperation='source-in';p.fillStyle='#e8743c';p.fillRect(0,0,cut.width,cut.height);
    cut.style.inset=(-m/bh*100)+'% '+(-m/bw*100)+'%';cut.style.width=cut.width/bw*100+'%';cut.style.height=cut.height/bh*100+'%';
    // O aviso toca junto com as exclamações, uma vez só.
    setTimeout(()=>{if(aimed===i&&!busy&&live()){audioInit();sfx('journeyAlert');}},still()?0:520);
    c.hidden=false;c.disabled=false;c.classList.remove('leaving');c.onclick=()=>{if(!busy&&aimed===i)breakStone(i);};
    placeChoice();
  }
  // Quebrar gasta um movimento e leva alguns segundos: quatro mordidas até a pedra desmanchar.
  function breakStone(i){
    if(!live()||busy||owner[5]<=0||!model.stones.has(i)||!adjacentTile(owner[2],i,model.n))return;
    closeChoice();const {dx,dy,dir,angle,oldAngle,turn}=heading(i),[x,y]=pos(tileCell(owner[2],model.n));
    owner[8]=dir;owner[15].push(i);spendMove();saveSoon();busy=true;let sizeAt=0;audioInit();sfx('journeyTap');status('Quebrando...');
    const done=()=>{busy=false;stoneFx=null;model.stones.delete(i);render(x+.5,y+.5,angle);if(owner[5]===0){rest();return;}status('Caminho livre!');};
    if(still()){sfx('journeyBreak');done();return;}
    stoneFx={i,reveal:1,size:1,chips:[]};let bites=0;const BITE=640,N=4;
    moveAt(oldAngle,turn,BITE*N+260,(ms,a,yaw)=>{
      const k=Math.min(N-1,Math.floor(ms/BITE)),t=clamp((ms-k*BITE)/BITE,0,1),go=.12+Math.sin(Math.PI*t)*.2;
      if(ms>=(bites+.5)*BITE&&bites<N){
        bites++;sfx(bites<N?'journeyCrack':'journeyBreak',bites);
        for(let q=0;q<9+(bites===N?14:0);q++)stoneFx.chips.push({at:performance.now(),x:(Math.random()-.5)*34,y:(Math.random()-.6)*18,vx:(Math.random()-.5)*62,vy:-12-Math.random()*26,r:1+Math.floor(Math.random()*3),c:['#4b4641','#6a635b','#39342f','#5d4736'][q%4]});
      }
      const goal=bites>=N?0:1-bites*.17;stoneFx.size=Math.max(goal,stoneFx.size-(ms-sizeAt)*.0011);sizeAt=ms;
      render(x+.5+dx*go,y+.5+dy*go,a,ms/BITE*TAU*1.5,true,0,yaw);
    },done);
  }
  function step(i){
    if(!live()||busy||owner[5]<=0||owner[6]>colony.time||!adjacentTile(owner[2],i,model.n))return;
    if(model.stones.has(i))return;
    closeChoice();$('journeyNotice')?.classList.remove('visible');
    const n=model.n,from=owner[2],{dir,angle,oldAngle,turn}=heading(i);
    audioInit();sfx('journeyTap');
    const [x,y]=pos(tileCell(from,n)),[nx,ny]=pos(tileCell(i,n));
    owner[2]=i;owner[8]=dir;if(!owner[3].includes(i))owner[3].push(i);
    const found=model.seeds.includes(i)&&!owner[4].includes(i);if(found){owner[4].push(i);recordEcoAchievement('journeySeeds');unlockFact('exploracao_sementes',false);}
    recordEcoAchievement('journeyMoves');spendMove();saveSoon();busy=walking=true;queued=null;status();
    const done=()=>{busy=walking=false;raf=0;if(owner[4].length===model.seeds.length){finish();return;}if(owner[5]===0){rest();return;}if(owner[5]===1){audioInit();sfx('gameLast');}status(found?'Semente achada!':owner[5]===1?'Último movimento!':'');goOn();};
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){render(nx+.5,ny+.5,angle,0,false,found?1:0);if(found)sfx('journeySeed',owner[4].length-1);done();return;}
    const start=performance.now(),turnMs=Math.abs(turn)>.01?260:0,walkMs=520,endMs=turnMs+walkMs;let lastStep=-1,paintAt=-Infinity,seedSound=false;
    const frame=now=>{if(!live()){busy=walking=false;raf=0;return;}const hold=found&&queued===null?650:0,elapsed=now-start,t=clamp((elapsed-turnMs)/walkMs,0,1),u=t*t*(3-2*t),rot=turnMs?clamp(elapsed/turnMs,0,1):1,heading=oldAngle+turn*rot*rot*(3-2*rot),yaw=turn*Math.sin(Math.PI*rot)*.68,glow=found?clamp((elapsed-endMs+30)/180,0,1)*clamp((endMs+650-elapsed)/200,0,1):0;
      if(elapsed>=turnMs&&t<1){const k=Math.min(3,Math.floor(t*4));if(k!==lastStep){lastStep=k;sfx('journeyStep');}}
      if(found&&!seedSound&&elapsed>=endMs){seedSound=true;sfx('journeySeed',owner[4].length-1);}
      if(now-paintAt>=15||elapsed>=endMs+hold){paintAt=now;render(x+.5+(nx-x)*u,y+.5+(ny-y)*u,heading,t*TAU*2,t>0&&t<1,glow,yaw);}
      if(elapsed<endMs+hold)raf=requestAnimationFrame(frame);else done();};raf=requestAnimationFrame(frame);
  }
  function loseSite(r,fromGame=false){
    const row=boardRow(r);if(!row||r[11]!==1)return false;
    const site=row[0],count=Array.isArray(r[4])?r[4].length:0;
    colony.journeyLastSite=site;queueClosing(site,false);
    colony.journeyEntrances=entrances().filter(e=>e!==row);
    if(activeEntrance===row)activeEntrance=null;if(readySignal?.row===row)readySignal=null;
    colony.journeyNext=colony.time+DAY*rr(.45,.8);
    recordEcoAchievement('journeyCollapses');
    ECO.log('uma galeria desmoronou durante a coleta. A exploradora voltou em segurança');
    if(fromGame){closeModal();if(returnTo)S.eventCamera={...returnTo};}
    if(fromGame)ultimoGesto=performance.now();
    toast('<b>A galeria desabou</b>A formiga voltou bem'+(count?', mas as sementes ficaram lá':'')+'. Logo aparece outra galeria.','',10,null,'journey');
    saveSoon();return true;
  }
  function rest(){
    audioInit();if(owner[11]===1){sfx('journeyFall');loseSite(owner,true);return;}
    sfx('gameRest');
    saveSoon();closeModal();if(returnTo)S.eventCamera={...returnTo};
    ultimoGesto=performance.now();
    toast('<b>Acabaram os movimentos</b>A formiga vai descansar. Espere um pouco e continue de onde parou.','',8,null,'rest');
  }
  const prizeCard=([icon,title],detail)=>'<li><span aria-hidden="true">'+svg(icon)+'</span><div><b>'+title+'</b><small>'+detail+'</small></div></li>';
  function finish(){
    const row=boardRow(owner);if(busy||!row||owner[4].length!==model.seeds.length)return;
    const round=roundNumber(),kind=round%3,old=level(kind),count=model.seeds.length;
    colony.journeyRelics=relics.map((_,i)=>level(i));colony.journeyRelics[kind]=Math.min(3,old+1);
    if(!Array.isArray(colony.journeyArchive))colony.journeyArchive=[];
    colony.journeyArchive.push([round,Math.floor(colony.time/DAY)+1,kind,count,model.n]);colony.journeyArchive=colony.journeyArchive.slice(-30);
    const blessing=awardBlessing(owner[13]);colony.journeyCompleted=round+1;
    colony.journeyLastSite=row[0];queueClosing(row[0],true);colony.journeyEntrances=entrances().filter(e=>e!==row);activeEntrance=null;if(readySignal?.row===row)readySignal=null;
    colony.journeyNext=colony.time+DAY*rr(.65,1.15);
    recordEcoAchievement('journeyCompleted');recordEcoAchievement('journeyObservations',count);recordEcoAchievement('journeyBoard'+model.n);unlockFact('exploracao_tabuleiro',false);
    ECO.log('uma expedição subterrânea encontrou '+count+' sementes raras em um tabuleiro '+model.n+' × '+model.n+' e concedeu '+blessing[1]+': '+blessing[2]);
    saveSoon();audioInit();sfx('gameWin');
    // O ganho aparece em uma janela própria: um aviso passageiro poderia nem ser visto.
    openModal('<div class="modal-heading"><span class="modal-heading-icon" aria-hidden="true">'+svg('leaf')+'</span><div><h2>Você ganhou!</h2><p class="small-note">A formiga achou todas as sementes.</p></div></div><ul class="journey-win">'
      +(old<3?prizeCard(relicPrizes[kind],'Para sempre · nível '+(old+1)+' de 3'):'')+prizeCard(blessingPrizes[blessing[0]],'Por 2 dias do jogo')
      +'</ul><div class="actions"><button type="button" class="primary" id="journeyWinOk">Continuar</button></div>',()=>{$('journeyWinOk').onclick=()=>closeModal();$('journeyWinOk').focus({preventScroll:true});});
    suspended=null;if(returnTo)S.eventCamera={...returnTo};
  }
  function open(item,resume=false){
    if(isObservationMode())return false;
    const m=marker(item);if(!m||S.mode!=='play'||S.restoreBusy||!S.loaded||COLONY_CARE.isCleaning()||(!resume&&!$('modal').hidden))return false;
    if(colony.founding||!ants.some(a=>!a.dead&&['min','med'].includes(a.caste)))return false;
    const r=boardOf(item.ref);
    if(r?.[11]===1){loseSite(r,false);return true;}
    if(r?.[6]>colony.time){toast('A exploradora desta galeria ainda está descansando.','',5);return true;}
    cancelAnimationFrame(raf);busy=walking=false;queued=aimed=null;activeEntrance=item.ref;returnTo={x:m.x,y:m.y,z:Math.max(cam.z,2)};prepare(item.ref);
    item.ref[3]=0;texture=makeTexture();soilPixels=null;clearTimeout(noticeTimer);
    if(owner[5]===0&&owner[6]<=colony.time){owner[5]=movesOf(owner);owner[6]=0;owner[7]=1;}
    if(!S.paused){S.paused=true;S.modalPaused=true;}
    closeQuickMenu();closeHudStat(false);hideInspect();selectTool('hand');
    openModal('<div class="journey-game journey-board-game journey-spotlight"><header class="journey-head"><div><b>'+esc(model.theme.name)+'</b><small>Ache as sementes</small></div></header><div class="journey-stage"><canvas id="journeyView" width="'+W+'" height="'+H+'" aria-label="Animação iluminada da exploradora nos túneis"></canvas><button type="button" id="journeyBreak" class="journey-hit" aria-label="Quebrar a pedra, gasta 1 movimento" hidden><canvas aria-hidden="true"></canvas><span class="journey-ask" aria-hidden="true"><i>!</i><i>!</i><i>!</i></span><span class="journey-pill"><b>Quebrar</b><i>-1'+stepsIcon+'</i></span></button></div><div class="journey-talk"><div id="journeyNotice" class="journey-notice" data-kind="hint"><span class="journey-notice-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M3 12h18M7 7l10 10M17 7 7 17"/><circle cx="12" cy="12" r="5"/></svg></span><p id="journeyStatus" role="status" aria-live="polite"></p></div></div><div class="journey-board-area"><div class="journey-score"><span role="img" title="Sementes">'+seedIcon+'<b id="journeyCount"></b></span><span role="img" title="Movimentos">'+stepsIcon+'<b id="journeyMoves"></b></span></div><div id="journeyBoard" class="journey-board" aria-label="Tabuleiro de exploração"></div></div><button id="mClose" type="button" class="journey-x"></button></div>',()=>{
      cv=$('journeyView');g=cv.getContext('2d');
      // O X fica ao lado dos movimentos.
      const close=$('mClose'),stage=$('sheet').querySelector('.journey-game'),score=stage.querySelector('.journey-score'),generic=close.parentElement;score.append(close);if(generic!==score&&generic.classList.contains('cozy-modal-head')&&!generic.children.length)generic.remove();
      close.className='journey-x';close.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';close.setAttribute('aria-label','Sair da galeria');close.title='Sair da galeria';
      const preserve=()=>{clearTimeout(noticeTimer);cancelAnimationFrame(raf);raf=0;busy=walking=false;saveGame();};
      // Prepara a peça da pedra antes do primeiro encontro, para não prender o quadro.
      if(model.stones.size)rockIcon();
      if(typeof ResizeObserver!=='undefined'){const watch=new ResizeObserver(()=>{placeChoice();walkerBox=null;paintGround();drawWalker();});watch.observe(cv);watch.observe($('journeyBoard'));}
      const [x,y]=pos(tileCell(owner[2],model.n));render(x+.5,y+.5,owner[8]*Math.PI/2);status(model.stones.size?'Cuidado: pedras escondidas!':'Toque em uma casa ao lado.');
      $('mClose').onclick=()=>{preserve();closeModal();if(returnTo)S.eventCamera={...returnTo};};
      if(owner[4].length===model.seeds.length)finish();saveSoon();
    });return true;
  }
  // Pontos temporários na terra comum, independentes das câmaras e da malha de navegação.
  const neighbors=i=>[i-1,i+1,i-GW,i+GW];
  function plainTunnel(i){return world.cell[i]===DUG&&world.walk[i]&&!world.room[i]&&world.water[i]<.2&&!world.plan[i]&&world.fields.out[i]!==UNREACH;}
  function validEntrance(i,existing=false){
    if(!Number.isInteger(i)||i<=GW*(SURF+3)||i>=NCELL-GW*2||cx(i)<3||cx(i)>GW-4||world.room[i]||world.treasure.has(i))return false;
    if(existing)return world.cell[i]===SOIL||world.cell[i]===DUG;
    if(cy(i)<=world.top[cx(i)]+3||world.water[i]>.15)return false;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const j=i+dy*GW+dx;if(world.room[j]||world.plan[j]||world.treasure.has(j)||world.block[j])return false;}
    const n=neighbors(i);if(world.cell[i]===SOIL)return n.some(plainTunnel);
    // Só um trecho estreito de túnel, nunca o interior de uma câmara ampla.
    return plainTunnel(i)&&n.filter(j=>world.cell[j]===SOIL).length>=2;
  }
  function entrances(){
    if(!Array.isArray(colony.journeyEntrances)){
      const old=colony.journeyEntrance?.[0];colony.journeyEntrances=validEntrance(old)?[[old,colony.time+DAY*.9]]:[];
      delete colony.journeyEntrance;
    }
    // Migra o tabuleiro único anterior sem alterar sua distribuição de sementes.
    if(Array.isArray(colony.journeyBoard)){
      const row=colony.journeyEntrances.find(e=>e[0]===colony.journeyActiveSite)||colony.journeyEntrances[0];
      if(row&&!boardOf(row)){row[2]=colony.journeyBoard;row[3]=0;colony.journeyVariant=Math.max(Number(colony.journeyVariant)||0,variantNumber(row[2])+1);}
      if(row){colony.journeyBoard=null;delete colony.journeyActiveSite;}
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
    if(item?.journeyEvent!==true||!entrances().includes(item.ref)||!entrances().slice(0,2).includes(item.ref)||!validEntrance(item.ref[0],true))return null;
    const r=boardOf(item.ref);if(item.ref[1]<=colony.time&&!r)return null;
    const i=item.ref[0];return {item,x:cx(i)*CS+CS/2,y:cy(i)*CS+CS/2,icon:'journey',label:r?(r[6]>colony.time?'Exploradora descansando':'Galeria pendente · '+r[4].length+'/'+goalFor(r[1])+' sementes'):'Ponto de exploração',priority:2};
  }
  function markers(){
    if(isObservationMode())return [];
    if(S.mode!=='play'||!S.loaded||S.restoreBusy)return [];
    return entrances().slice(0,2).filter(r=>Array.isArray(r)).map(r=>{if(!offerCache.has(r))offerCache.set(r,{journeyEvent:true,ref:r});return marker(offerCache.get(r));}).filter(Boolean);
  }
  let reminderOwner=null,reminderClock=0,reminderGap=0;
  function tick(){
    const clock=performance.now(),elapsed=Math.min(1.5,Math.max(0,(clock-reminderClock)/1000));reminderClock=clock;
    if(reminderOwner!==colony){reminderOwner=colony;reminderGap=0;}
    if(isObservationMode()||document.hidden||S.mode!=='play'||!S.loaded||S.restoreBusy||S.paused||colony.founding||COLONY_CARE.isCleaning()||!$('modal').hidden||world.fieldsDirty)return;
    if(!ants.some(a=>!a.dead&&['min','med'].includes(a.caste)))return;
    const old=entrances(),now=colony.time;
    for(const row of old.slice()){
      const r=boardOf(row);
      if(r&&(r[11]===1||!validEntrance(row[0],true))){r[11]=1;loseSite(r,false);}
    }
    const current=entrances(),rows=current.filter(r=>Array.isArray(r)&&Number.isFinite(r[1])&&(r[1]>now||boardOf(r))&&validEntrance(r[0],true)).slice(0,2);
    if(rows.length!==current.length){
      const lost=current.find(r=>Array.isArray(r)&&!rows.includes(r));
      if(lost)colony.journeyLastSite=lost[0];for(const r of current)if(Array.isArray(r)&&!rows.includes(r)&&Number.isInteger(r[0]))queueClosing(r[0],false);
      colony.journeyEntrances=rows;colony.journeyNext=Math.max(Number(colony.journeyNext)||0,now+DAY*rr(.22,.5));saveSoon();
    }
    reminderGap=Math.max(0,reminderGap-elapsed);
    for(const row of rows){
      const r=boardOf(row);if(!r)continue;
      if(r[6]>0&&now>=r[6]){r[7]=1;r[5]=movesOf(r);r[6]=0;readySignal={row,at:clock,owner:colony};saveSoon();}
      if(r[6]>now||r[4].length>=goalFor(r[1]))continue;
      // Minutos de jogo ativo, não tempo acelerado da simulação.
      row[3]=Math.min(900,(Number(row[3])||0)+elapsed);
      const threshold=row[4]===1?900:480;
      if(row[3]>=threshold&&reminderGap<=0){
        if(!offerCache.has(row))offerCache.set(row,{journeyEvent:true,ref:row});
        toast('<b>Uma galeria aguarda você</b>'+r[4].length+' de '+goalFor(r[1])+' sementes encontradas. Continue quando quiser.','',9,offerCache.get(row),'journey');
        row[3]=0;row[4]=1;reminderGap=900;saveSoon();
      }
    }
    if(rows.length>=2||now<(Number(colony.journeyNext)||0))return;
    const i=chooseSite(rows);if(i==null){colony.journeyNext=now+DAY*.2;return;}
    const row=[i,now+DAY*rr(1.2,2.1)];entrances().push(row);colony.journeyCandidate=null;colony.journeyNext=now+DAY*rr(.45,.8);
    const item={journeyEvent:true,ref:row};offerCache.set(row,item);
    toast('<b>Um novo ponto de exploração</b>Explore a nova passagem para procurar sementes.','',13,item,'journey');saveSoon();
  }
  function tap(w){const m=markers().find(m=>Math.hypot(w.x-m.x,w.y-m.y)<clamp(16/scale(),CS*1.15,CS*2));return !!m&&open(m.item);}
  const soilPatchCache=new Map();let soilPatchOwner=null;
  function drawEntranceSoil(i){
    if(soilPatchOwner!==colony){soilPatchCache.clear();soilPatchOwner=colony;}
    let c=soilPatchCache.get(i);
    if(!c){
      const w=112,h=96;c=makeCanvas(w,h);const p=c.getContext('2d'),x=(cx(i)+.5)*CS,y=(cy(i)+.5)*CS;
      // Usa a mesma segunda camada marrom que aparece no fundo das galerias.
      // A textura é independente do recorte do solo: continua existindo se o entorno for cavado.
      p.fillStyle='#6c472f';p.fillRect(0,0,w,h);
      if(typeof ART!=='undefined'&&ART.inter){
        p.save();p.scale(w/(CS*4),h/(CS*3.4));p.translate(-x+CS*2,-y+CS*1.7);
        const pat=p.createPattern(ART.inter,'repeat');if(pat){p.fillStyle=pat;p.fillRect(x-CS*2,y-CS*1.7,CS*4,CS*3.4);}p.restore();
      }
      p.fillStyle='rgba(85,52,31,.22)';p.fillRect(0,0,w,h);
      for(let j=0;j<85;j++){p.fillStyle=j%2?'rgba(175,123,80,.10)':'rgba(52,32,20,.15)';p.beginPath();p.ellipse(hash1(i*7+j*31)*w,hash1(i*11+j*17)*h,1+hash1(j*13)*2,1+hash1(j*3),0,0,TAU);p.fill();}
      // Contorno orgânico, opaco sob a porta, com somente a franja exterior borrada.
      // A máscara é calculada uma vez por entrada; não aplica blur a cada frame.
      const im=p.getImageData(0,0,w,h),data=im.data,phase=hash1(i*13+9)*TAU;
      for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++){
        const dx=(xx-w*.5)/(w*.49),dy=(yy-h*.51)/(h*.48),angle=Math.atan2(dy,dx);
        const edge=.95+.07*Math.sin(angle*3+phase)+.045*Math.cos(angle*5-phase)+.028*Math.sin(angle*8+phase);
        const v=Math.hypot(dx,dy)/edge;
        const t=clamp((v-.66)/.34,0,1),alpha=1-t*t*(3-2*t);
        data[(yy*w+xx)*4+3]=Math.round(255*alpha);
      }
      p.putImageData(im,0,0);
      if(soilPatchCache.size>=8)soilPatchCache.delete(soilPatchCache.keys().next().value);soilPatchCache.set(i,c);
    }
    ctx.drawImage(c,-CS*2,-CS*1.7,CS*4,CS*3.4);
  }
  const CLOSE_MS=1800;
  const collapseSmooth=t=>{const u=clamp(t,0,1);return u*u*(3-2*u);};
  function queueClosing(i,completed){
    if(closingOwner!==colony){closingOwner=colony;closingSites=[];}
    const now=performance.now();
    closingSites=closingSites.filter(c=>c.i!==i);
    closingSites.push({i,at:now+(completed?350:0),start:null,completed,played:false});
  }
  // Camada visual de terra: não modifica células, conectividade nem o save.
  function drawCollapse(i,t){
    const fill=clamp((t-.08)/.72,0,1),ease=fill*fill*(3-2*fill),height=.60-1.52*ease;
    const mound=()=>{ctx.beginPath();ctx.moveTo(-1.23,height+.16);for(let k=0;k<=12;k++){const x=-1.23+k*2.46/12,y=height+.085*Math.sin(k*1.7+i*.13)+.06*Math.cos(k*2.8+i);ctx.lineTo(x,y);}ctx.lineTo(1.23,.85);ctx.lineTo(-1.23,.85);ctx.closePath();};
    if(fill>0){
      const soil=ctx.createLinearGradient(0,height,0,.7);soil.addColorStop(0,'#ae7950');soil.addColorStop(.3,'#97613d');soil.addColorStop(1,'#69452e');
      mound();ctx.fillStyle=soil;ctx.fill();
      ctx.save();mound();ctx.clip();
      for(let k=0;k<25;k++){
        const x=(hash1(i*29+k*71)-.5)*2.5,y=height+hash1(i*37+k*23)*1.8;
        ctx.fillStyle=k%2?'rgba(220,168,111,.28)':'rgba(64,39,25,.28)';
        ctx.beginPath();ctx.ellipse(x,y,.03+hash1(k*43)*.055,.025+hash1(k*11)*.04,hash1(k*7)*TAU,0,TAU);ctx.fill();
      }ctx.restore();
    }
    // Pequenos torrões irregulares descem do teto e se incorporam à massa.
    for(let k=0;k<12;k++){
      const u=clamp((t-k*.025)/.54,0,1);if(u<=0||u>=1)continue;
      const x=(hash1(i*41+k*19)-.5)*1.9+(hash1(k*61)-.5)*.26*u,y=-.73+1.35*u*u,r=.065+hash1(i*13+k*29)*.12;
      if(y>height+.12)continue;
      ctx.save();ctx.translate(x,y);ctx.rotate(u*2.4*(k%2?1:-1));ctx.beginPath();
      for(let v=0;v<6;v++){const angle=v*TAU/6,rr=r*(.72+hash1(i+k*47+v*11)*.45);const xx=Math.cos(angle)*rr,yy=Math.sin(angle)*rr*.78;if(!v)ctx.moveTo(xx,yy);else ctx.lineTo(xx,yy);}
      ctx.closePath();ctx.fillStyle=k%3===0?'#b28256':k%3===1?'#96613c':'#785035';ctx.fill();ctx.restore();
    }
  }
  // A poeira permanece depois que a abertura se mistura ao solo original.
  // Desenha fora da máscara da galeria: bordas difusas, sem bolhas sólidas.
  function drawCollapseDust(i,t){
    if(t<=.16||t>=1)return;
    for(let k=0;k<8;k++){
      const u=clamp((t-.16-k*.038)/(.84-k*.038),0,1);
      if(u<=0||u>=1)continue;
      const rise=collapseSmooth(u),dir=k%2?1:-1;
      const x=(hash1(i*47+k*31)-.5)*CS*1.7+dir*CS*.86*rise;
      const y=CS*(.28+hash1(i*13+k*29)*.4-.88*rise);
      const radius=CS*(.26+hash1(k*53+i)*.23+rise*.48);
      const alpha=.23*Math.sin(Math.PI*u)**1.5;
      const dust=ctx.createRadialGradient(x,y,0,x,y,radius);
      dust.addColorStop(0,'rgba(184,139,95,'+alpha+')');
      dust.addColorStop(.5,'rgba(166,119,80,'+alpha*.54+')');
      dust.addColorStop(1,'rgba(166,119,80,0)');
      ctx.fillStyle=dust;ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
    }
    // Grãos menores acompanham a nuvem e desaparecem suavemente.
    for(let k=0;k<12;k++){
      const u=clamp((t-.23-k*.018)/.7,0,1);
      if(u<=0||u>=1)continue;
      const x=(hash1(i*71+k*17)-.5)*CS*(1.3+u*1.4);
      const y=CS*(.32-u*.85+u*u*.52+hash1(k*23+i)*.26);
      ctx.globalAlpha=.42*Math.sin(Math.PI*u);
      ctx.fillStyle=k%2?'#bd9169':'#886044';
      ctx.beginPath();ctx.ellipse(x,y,CS*.025,CS*.018,k,0,TAU);ctx.fill();
    }
  }
  function draw(V){
    if(closingOwner!==colony){closingOwner=colony;closingSites=[];}
    const now=performance.now(),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    for(const c of closingSites){
      if(c.start===null&&now>=c.at){
        const p=toScreen((cx(c.i)+.5)*CS,(cy(c.i)+.5)*CS),visible=p.x>=0&&p.x<=SW&&p.y>=0&&p.y<=SH;
        if(!c.completed||(!$('modal').hidden?false:visible)||now-c.at>2500)c.start=now;
      }
      if(c.start!==null&&c.completed&&!c.played){c.played=true;audioInit();sfx('journeyClose');}
    }
    closingSites=closingSites.filter(c=>c.start===null||now<c.start+(reduced?0:CLOSE_MS));
    const visual=[...markers(),...closingSites.map(c=>({item:{ref:[c.i]},x:(cx(c.i)+.5)*CS,y:(cy(c.i)+.5)*CS,collapse:c.start===null?0:clamp((now-c.start)/CLOSE_MS,0,1)}))];
    for(const m of visual){
      if(m.x<V.x0-CS*2||m.x>V.x1+CS*2||m.y<V.y0-CS*2||m.y>V.y1+CS*2)continue;
      const i=m.item.ref[0],x=m.x,y=m.y,flip=hash1(i*17+5)>.5?-1:1,excavated=world.cell[i]===DUG;
      const closing=typeof m.collapse==='number',t=m.collapse||0;
      // A galeria mantém seu tamanho enquanto a terra cobre a abertura.
      ctx.save();ctx.translate(x,y);ctx.save();if(closing)ctx.globalAlpha*=1-collapseSmooth((t-.56)/.36);
      drawEntranceSoil(i);
      // Silhueta de uma passagem escavada, com profundidade e bordas de terra irregulares.
      ctx.save();ctx.scale(flip*CS*1.12,CS*.85);
      const shape=()=>{ctx.beginPath();ctx.moveTo(-1.08,.37);ctx.bezierCurveTo(-1.15,.07,-.88,-.44,-.56,-.56);ctx.quadraticCurveTo(-.35,-.76,-.08,-.69);ctx.quadraticCurveTo(.17,-.84,.47,-.62);ctx.bezierCurveTo(.80,-.55,1.02,-.22,1.05,.10);ctx.quadraticCurveTo(1.14,.38,.88,.49);ctx.bezierCurveTo(.42,.61,-.34,.48,-.72,.54);ctx.quadraticCurveTo(-1.04,.57,-1.08,.37);ctx.closePath();};
      ctx.save();ctx.scale(1.1,1.1);shape();ctx.fillStyle='rgba(49,31,21,.23)';ctx.fill();ctx.restore();
      shape();ctx.fillStyle=excavated?'#775538':'#62432d';ctx.fill();
      ctx.save();ctx.scale(.91,.87);shape();const depth=ctx.createRadialGradient(.16,-.11,.08,.03,.12,1.03);
      depth.addColorStop(0,'#201710');depth.addColorStop(.56,'#302219');depth.addColorStop(.86,'#4b3423');depth.addColorStop(1,'#6a492f');ctx.fillStyle=depth;ctx.fill();
      ctx.clip();ctx.strokeStyle='rgba(155,111,70,.32)';ctx.lineWidth=.055;
      for(let k=0;k<3;k++){ctx.beginPath();ctx.moveTo(-.94+k*.14,.36);ctx.quadraticCurveTo(-.82+k*.18,-.53+k*.10,-.17+k*.19,-.56+k*.12);ctx.quadraticCurveTo(.52-k*.11,-.57+k*.12,.83-k*.16,.28);ctx.stroke();}
      ctx.fillStyle='rgba(121,86,52,.34)';ctx.beginPath();ctx.moveTo(-.88,.39);ctx.quadraticCurveTo(.06,.14,.86,.38);ctx.lineTo(.95,.56);ctx.lineTo(-.92,.56);ctx.fill();ctx.restore();
      ctx.strokeStyle='rgba(221,173,113,.33)';ctx.lineWidth=.08;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-.88,.45);ctx.quadraticCurveTo(-.32,.57,.11,.47);ctx.quadraticCurveTo(.53,.54,.91,.42);ctx.stroke();
      for(let k=0;k<6;k++){const px=-.84+k*.32,py=.49+hash1(i*23+k*11)*.09;ctx.fillStyle=k%2?'#927052':'#51351f';ctx.beginPath();ctx.ellipse(px,py,.09,.045,hash1(i+k),0,TAU);ctx.fill();}
      if(closing&&t>0){ctx.save();shape();ctx.clip();drawCollapse(i,clamp(t/.70,0,1));ctx.restore();}
      ctx.restore();ctx.restore();
      if(closing&&t>0){ctx.save();drawCollapseDust(i,t);ctx.restore();}
      ctx.restore();
    }
  }
  function drawAttention(now){
    const focus=S.eventFocus,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    ctx.save();ctx.setTransform(DPR,0,0,DPR,0,0);
    for(const m of markers()){
      const p=toScreen(m.x,m.y-CS*.86);if(p.x<-30||p.x>SW+30||p.y<-30||p.y>SH+30)continue;
      if(boardOf(m.item.ref)?.[6]>colony.time){ctx.save();ctx.fillStyle='#a8bfd6';ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.globalAlpha=.87;for(let k=0;k<3;k++){const size=9+k*2;ctx.font='bold '+size+'px sans-serif';ctx.fillText('z',p.x-8+k*8,p.y-3-k*6+(reduced?0:Math.sin(now/450+k)*1.5));}ctx.restore();continue;}
      const selected=focus?.item===m.item&&focus.start?now-focus.start:Infinity,ready=readySignal?.owner===colony&&readySignal.row===m.item.ref?now-readySignal.at:Infinity,age=Math.min(selected,ready);
      if(age<0||age>=5000)continue;
      ctx.save();ctx.globalAlpha=Math.min(1,age/120,(5000-age)/600);ctx.fillStyle='#ffcb35';
      for(const [dx,dy,k,rot] of [[-13,3,.56,-.23],[0,-4,1,0],[13,2,.76,.26]]){ctx.save();ctx.translate(p.x+dx,p.y-13+dy+(reduced?0:Math.sin(age/155+dx)*2));ctx.rotate(rot);ctx.scale(k,k);ctx.beginPath();ctx.moveTo(-2.5,-10);ctx.lineTo(2.5,-10);ctx.lineTo(1.65,3);ctx.lineTo(-1.65,3);ctx.closePath();ctx.fill();ctx.beginPath();ctx.arc(0,7.5,2.25,0,TAU);ctx.fill();ctx.restore();}ctx.restore();
    }
    ctx.restore();
  }
  GOALS.push({id:'journey_first',title:'Exploradora subterrânea',category:'Exploração',text:'Encontre todas as sementes de uma <b>expedição subterrânea</b>.',check:()=>roundNumber()>=1,prog:()=>Math.min(1,roundNumber())+'/1 jornada',bonus:false},
    {id:'journey_three',title:'Conhecedora do solo',category:'Exploração',text:'Conclua <b>três expedições subterrâneas</b>.',check:()=>roundNumber()>=3,prog:()=>Math.min(3,roundNumber())+'/3 jornadas',bonus:false});
  GOALS.push({id:'journey_seeds20',title:'Caçadora de sementes',category:'Exploração',text:'Encontre 20 sementes raras.',check:()=>Number(colony.stats?.journeySeeds||0)>=20,prog:()=>Math.min(20,Number(colony.stats?.journeySeeds||0))+'/20 sementes',bonus:false},{id:'journey_board9',title:'Mestre da exploração',category:'Exploração',text:'Complete um tabuleiro 9 × 9.',check:()=>Number(colony.stats?.journeyBoard9||0)>=1,prog:()=>Math.min(1,Number(colony.stats?.journeyBoard9||0))+'/1 tabuleiro',bonus:false});
  let nextScan=0;const oldHUD=updateHUD;updateHUD=function(){const now=performance.now();if(now>=nextScan){nextScan=now+1000;tick();}return oldHUD();};
  const oldTrail=drawTrail;drawTrail=function(V){oldTrail(V);draw(V);};
  // Usa os próprios elementos do HUD e do menu, sem duplicar indicadores.
  const journeyVisible=()=>!$('modal').hidden&&!$('modal').classList.contains('cozy-closing')&&!!$('sheet').querySelector('.journey-spotlight');
  let suspended=null;
  const baseOpen=openModal,baseClose=closeModal,baseGoMenu=goMenu;
  function preserveJourney(){clearTimeout(noticeTimer);cancelAnimationFrame(raf);raf=0;busy=walking=false;saveGame();}
  openModal=function(html,onReady){
    if(journeyVisible()&&!html.includes('journey-spotlight')){
      preserveJourney();suspended={item:{journeyEvent:true,ref:activeEntrance},state:owner};closeQuickMenu();
    }
    return baseOpen(html,onReady);
  };
  closeModal=function(){
    if(S.restoreBusy||$('mClose')?.disabled)return baseClose();
    if(suspended){const old=suspended;suspended=null;
      if(S.mode==='play'&&boardRow(old.state)===old.item.ref&&old.state[6]<=colony.time&&open(old.item,true))return;
    }
    if(journeyVisible()){preserveJourney();closeQuickMenu();closeHudStat(false);}
    return baseClose();
  };
  goMenu=async function(){
    const was=journeyVisible()||!!suspended;
    if(was){preserveJourney();closeQuickMenu();closeHudStat(false);}
    await baseGoMenu();
    if(was&&S.mode==='menu'){suspended=null;S.modalPaused=false;baseClose();}
  };
  $('btnPause').addEventListener('click',e=>{
    if(journeyVisible()){e.preventDefault();e.stopImmediatePropagation();audioInit();sfx('uiDrop');status('A colônia aguarda enquanto você explora.');}
  },true);
  return {open,build,discovered,marker,markers,tap,bonus,collection,drawAttention};
})();
