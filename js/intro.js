'use strict';
// ============================================================
//  TELA DE ABERTURA: formiguinhas andando na tela amarela que,
//  ao apertar play, formam as palavras "Meu, Formigueiro".
// ============================================================
const TITLE_FONT = '400 100px "Archivo Black", "Arial Black", "Segoe UI Black", "Helvetica Neue", Arial, sans-serif';
// Letras levemente afastadas: o miolo de e, g, o fica aberto mesmo coberto de formigas.
const TITLE_TRACK = 0.045;
function titleSpacing(g,fs){if('letterSpacing' in g)g.letterSpacing=(fs*TITLE_TRACK).toFixed(2)+'px';}
const title = { ants: [], stage: 'wander', t: 0, exitT: 0, formT: 0, step: 6, s: 0.6, layout: null };

function titleLayout() {
  const el = $('titleSpace');
  const g = makeCanvas(8, 8).getContext('2d'); g.font = TITLE_FONT; titleSpacing(g,100);
  const m = s => g.measureText(s).width / 100;
  const maxW = Math.min(SW * 0.92, 1150);
  let lines, fs;
  const fOne = maxW / m('Formigueiro');
  fs = Math.min(fOne, SH * 0.22, 175); lines = [['Meu,', 0.72], ['Formigueiro', 1]];
  const lh = lines.map(([, k]) => fs * k * 0.98);
  const H = lh.reduce((a, b) => a + b, 0) + fs * 0.12;
  el.style.height = H + 'px';
  title.layout = { lines, fs, lh };
}

function titleTargets() {
  const L = title.layout, r = $('titleSpace').getBoundingClientRect();
  if (!L || r.height < 5 || SW < 50 || SH < 50) return [];
  const off = makeCanvas(SW, SH), g = off.getContext('2d');
  g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#000';
  // O bloco continua centralizado na tela, mas as duas linhas compartilham
  // a borda esquerda visível, sem depender da margem interna de cada glifo.
  const metrics=L.lines.map(([txt,k])=>{
    const font=TITLE_FONT.replace('100px',(L.fs*k).toFixed(1)+'px');g.font=font;titleSpacing(g,L.fs*k);
    const m=g.measureText(txt),left=Number.isFinite(m.actualBoundingBoxLeft)?m.actualBoundingBoxLeft:0,
      right=Number.isFinite(m.actualBoundingBoxRight)?m.actualBoundingBoxRight:m.width;
    return {font,left,width:left+right};
  });
  const blockW=Math.max(...metrics.map(m=>m.width)),x=r.left+(r.width-blockW)/2;
  let y = r.top;
  L.lines.forEach(([txt, k], i) => {
    const m=metrics[i];g.font=m.font;titleSpacing(g,L.fs*k);
    g.fillText(txt,x+m.left,y+L.fs*k*.8);
    // Na Archivo Black o "e" tem o olho pequeno e a abertura é só uma fresta: com as formigas por
    // cima, os dois somem e a letra vira um "⊖". Abre o olho e a boca do "e" antes de amostrar.
    const fsk=L.fs*k,base=y+fsk*.8;g.globalCompositeOperation='destination-out';
    for(let c=0;c<txt.length;c++){if(txt[c]!=='e')continue;
      const pre=g.measureText(txt.slice(0,c)).width,me=g.measureText('e'),ex=x+m.left+pre-me.actualBoundingBoxLeft,w=me.actualBoundingBoxLeft+me.actualBoundingBoxRight;
      g.fillRect(ex+w*.36,base-fsk*.25,w*.7,fsk*.085);
      g.beginPath();g.ellipse(ex+w*.51,base-fsk*.385,w*.17,fsk*.045,0,0,Math.PI*2);g.fill();}
    g.globalCompositeOperation='source-over';
    y+=L.lh[i];
  });
  const img = g.getImageData(0, 0, SW, SH).data;
  const y0 = Math.max(0, Math.floor(r.top - 10)), y1 = Math.min(SH - 1, Math.ceil(r.bottom + L.fs * 0.3));
  const sample = st => {
    const pts = []; let row = 0;
    for (let yy = y0; yy < y1; yy += st * 0.87, row++)
      for (let xx = (row % 2) * st / 2; xx < SW; xx += st) {
        const px = xx + (hash1((xx * 13 + yy * 7) | 0) - 0.5) * st * 0.25, py = yy + (hash1((xx * 3 + yy * 11) | 0) - 0.5) * st * 0.25;
        if (img[((py | 0) * SW + (px | 0)) * 4 + 3] > 120) pts.push([px, py]);
      }
    return pts;
  };
  const cap = SW < 700 ? 1400 : 1900;
  let step = clamp(L.fs / 17.5, 2.2, 7), pts = sample(step);
  while (pts.length > cap) { step *= Math.sqrt(pts.length / (cap * 0.92)); pts = sample(step); }
  // No celular o tamanho saía de ~0,3 e as formigas viravam pontinhos. Piso de tamanho (com o passo
  // acompanhando, para não embolar demais) e a mesma escala do começo ao fim, sem encolher ao formar.
  const minS=SW<700?.5:.55;
  if(step*1.6/13<minS){step=Math.max(step,minS*13/1.6*.82);pts=sample(step);while(pts.length>cap){step*=Math.sqrt(pts.length/(cap*.92));pts=sample(step);}}
  title.step = step; title.s = Math.max(minS, step * 1.6 / 13);
  // Direção do traço em cada ponto: nas hastes finas as formigas param alinhadas à letra.
  const rd = Math.max(3, step * 1.7), jstep = Math.max(1, Math.floor(rd / 5));
  for (const q of pts) {
    let sx=0,sy=0,sxx=0,syy=0,sxy=0,n=0;
    const x0=Math.max(0,Math.floor(q[0]-rd)),x1=Math.min(SW-1,Math.ceil(q[0]+rd)),ya=Math.max(0,Math.floor(q[1]-rd)),yb=Math.min(SH-1,Math.ceil(q[1]+rd));
    for(let yy=ya;yy<=yb;yy+=jstep)for(let xx=x0;xx<=x1;xx+=jstep){const dx=xx-q[0],dy=yy-q[1];if(dx*dx+dy*dy>rd*rd||img[(yy*SW+xx)*4+3]<=120)continue;sx+=dx;sy+=dy;sxx+=dx*dx;syy+=dy*dy;sxy+=dx*dy;n++;}
    if(n<4){q[2]=null;continue;}
    const mx=sx/n,my=sy/n,cxx=sxx/n-mx*mx,cyy=syy/n-my*my,cxy=sxy/n-mx*my,tr=cxx+cyy,an=tr>0?Math.sqrt((cxx-cyy)**2+4*cxy*cxy)/tr:0;
    q[2]=an>.28?.5*Math.atan2(2*cxy,cxx-cyy):null;q[3]=Math.min(1,(an-.28)/.45);
  }
  return pts;
}

function makeTitleAnt(x, y) {
  return { x, y, rest: rr(-0.55, 0.55) + (Math.random() < 0.5 ? 0 : Math.PI), h: rr(0, TAU), v: rr(35, 75), turn: 0, gait: rr(0, 6), wob: rr(0, 6), pause: 0, moving: true, state: 'wander', tx: 0, ty: 0, delay: 0, s: title.s * rr(0.92, 1.08) };
}
function edgeSpawn() {
  const side = (Math.random() * 4) | 0;
  return side === 0 ? [-10, rr(0, SH)] : side === 1 ? [SW + 10, rr(0, SH)] : side === 2 ? [rr(0, SW), -10] : [rr(0, SW), SH + 10];
}
// Velocidade proporcional ao tamanho da formiga: formiga pequena andando com a mesma velocidade em
// pixels parece correr demais. Referência: a formiga do PC (escala ~0,86).
function titleVel(){return clamp(title.s/.86,.5,1.1);}
function fitAntCount(n, fromEdges) {
  while (title.ants.length < n) { const [x, y] = fromEdges ? edgeSpawn() : [rr(0, SW), rr(0, SH)]; title.ants.push(makeTitleAnt(x, y)); }
  if (title.ants.length > n) title.ants.length = n;
  for (const a of title.ants) { a.ts = title.s * rr(0.92, 1.08); if (title.stage === 'wander' || fromEdges) a.s = a.ts; }
}

// o mesmo papel texturizado no fundo da página, para nenhuma borda lisa aparecer
function paperBackground() {
  if (!ART.paper) return;
  const c = makeCanvas(256, 256), g = c.getContext('2d');
  g.fillStyle = '#f3dea0'; g.fillRect(0, 0, 256, 256);
  g.globalAlpha = 0.22; g.globalCompositeOperation = 'multiply'; g.drawImage(ART.paper, 0, 0);
  const url = 'url(' + c.toDataURL() + ')';
  document.documentElement.style.background = url; document.body.style.background = url;
}
function titleInit() {
  title.skipFade=null;
  title.lastW = SW; title.lastH = SH;
  if (typeof MENU !== 'undefined') MENU.render();
  paperBackground();
  titleLayout();
  const pts = titleTargets();
  fitAntCount(Math.max(pts.length, 200), false);
  setTitleStage('wander');
}
function setTitleStage(st) {
  title.stage = st;
  const m = $('menu');
  m.classList.toggle('stage-wander', st === 'wander');
  m.classList.toggle('stage-ready', st === 'ready');
  if(st!=='ready')$('mainMenu').inert=true;
}
function titleForm(fromEdges = false) {
  if (typeof MENU !== 'undefined') MENU.render(); // layout final antes de calcular as posições
  titleLayout();
  const pts = titleTargets();
  if (!pts.length) { titleReady(); return; }
  fitAntCount(pts.length, fromEdges);
  // emparelha formigas e alvos pela posição, para os caminhos não se cruzarem demais
  const A = [...title.ants].sort((p, q) => p.x - q.x), P = [...pts].sort((p, q) => p[0] - q[0]);
  A.forEach((a,k)=>{
    a.tx=P[k][0];a.ty=P[k][1];a.tdir=P[k][2]??null;a.tforca=P[k][3]||0;a.pose=null;a.recoil=null;a.state='go';a.gone=false;
    const dx=a.tx-a.x,dy=a.ty-a.y,d=Math.hypot(dx,dy)||1;
    const k1=rr(.26,.68),side=rr(-1,1)*Math.min(75,d*.35);
    a.mx=clamp(a.x+dx*k1-dy/d*side,-8,SW+8);
    a.my=clamp(a.y+dy*k1+dx/d*side,-8,SH+8);
    a.formPhase=d>28?'detour':'final';a.formWait=rr(.03,.42);
    const kv=titleVel();a.goV=clamp(d/rr(3.2,5)+rr(10,26)*kv,34*kv,190*kv);
    a.currentV=0;a.delay=rr(0,.65);a.pause=0;a.formWob=rr(0,TAU);a.formRate=rr(3.2,6.4);
  });
  title.formT = 0; title.formT2=0; title.menuShown = false;
  setTitleStage('form');
  warmGameArt();
  if(typeof MENU!=='undefined')MENU.warm();
}
function titleSnap() {
  for (const a of title.ants) if (a.state === 'go') { a.x = a.tx; a.y = a.ty; a.s = a.ts; a.state = 'hold'; a.moving = false; }
}
// O título fica pronto antes de os cartões subirem. Nenhum toque da abertura entra no menu.
function titleReady(){
  title.formT2=0;title.readyT=0;title.menuShown=false;
  $('mainMenu').inert=true;
  setTitleStage('ready');
}
function titleSkip(){
  if(S.mode!=='menu'||title.stage!=='form')return false;
  if(title.skipFade)return true;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){titleSnap();titleReady();return true;}
  title.skipFade={phase:'out',elapsed:0,alpha:1};
  return true;
}
// Some apenas as formigas, mantendo o papel e a iluminação estáveis.
function titleSkipStep(dt){
  const f=title.skipFade;if(!f)return;
  f.elapsed+=dt;
  if(f.phase==='out'){
    const u=clamp(f.elapsed/.16,0,1);f.alpha=1-smooth(u);
    if(u>=1){titleSnap();titleReady();f.phase='in';f.elapsed=0;f.alpha=0;}
  }else{
    const u=clamp(f.elapsed/.30,0,1);f.alpha=smooth(u);
    if(u>=1)title.skipFade=null;
  }
}
function titleMenuStep(dt){
  if(title.stage!=='ready'||S.mode!=='menu')return;
  title.readyT=(title.readyT||0)+dt;
  if(!title.menuShown){
    if(title.readyT<.4)return;
    title.menuShown=true;title.readyT=0;MENU.show();
  }else if(title.readyT>=.7){
    // A transição CSS dura .6s; sobra uma margem antes de habilitar slots e teclado.
    $('mainMenu').inert=false;
  }
}
function titleTap(x, y) {
  if (title.stage === 'ready') { if($('mainMenu').inert)return; if(titleScatter(x,y)>0){audioInit();sfx('antWhistle');} return; }
  if (title.stage === 'form') { if(!title.skipFade){audioInit();sfx('uiDrop');titleSkip();}return; }
  if (title.stage === 'wander') { audioInit(); titleForm(); return; }
}
// Pequeno susto local; os destinos originais do título (tx, ty) nunca mudam.
function titleScatter(x,y) {
  if (title.stage !== 'ready') return 0;
  const radius = clamp(Math.min(SW, SH) * .115, 33, 74);
  let count = 0;
  for (const a of title.ants) {
    if (a.state !== 'hold' || a.recoil) continue;
    const dx=a.x-x, dy=a.y-y, d=Math.hypot(dx,dy);
    if (d >= radius) continue;
    const weight=1-d/radius, ang=(d<.5?rr(0,TAU):Math.atan2(dy,dx))+rr(-.48,.48);
    const dist=radius*(.22+.88*weight)*rr(.72,1.15);
    a.recoil={x:clamp(a.x+Math.cos(ang)*dist,2,SW-2),y:clamp(a.y+Math.sin(ang)*dist,2,SH-2),phase:'out',delay:d/radius*.12+rr(0,.065),wait:rr(.15,1.15),speed:rr(85,165),returnSpeed:rr(45,105),bend:rr(-1,1),wob:rr(0,TAU),time:0,hesitate:rr(.04,.45)};
    count++;
  }
  return count;
}
function titleStepRecoil(a,dt){
  const r=a.recoil;
  r.time+=dt;
  const idle=()=>{a.moving=false;a.gait+=dt*15.5;};
  if(r.delay>0){r.delay-=dt;idle();return;}
  if(r.phase==='wait'){
    r.wait-=dt;idle();
    if(r.wait<=0){
      // Cada formiga encontra um caminho próprio antes de recuperar seu ponto.
      const dx=a.tx-a.x,dy=a.ty-a.y,d=Math.hypot(dx,dy)||1,k=rr(.25,.7);
      const side=r.bend*Math.min(33,Math.max(8,d*.75));
      r.mx=clamp(a.x+dx*k-dy/d*side,2,SW-2);
      r.my=clamp(a.y+dy*k+dx/d*side,2,SH-2);
      r.phase='detour';
    }
    return;
  }
  if(r.phase==='hesitate'){r.hesitate-=dt;idle();if(r.hesitate<=0)r.phase='back';return;}
  const tx=r.phase==='out'?r.x:r.phase==='detour'?r.mx:a.tx;
  const ty=r.phase==='out'?r.y:r.phase==='detour'?r.my:a.ty;
  const dx=tx-a.x,dy=ty-a.y,d=Math.hypot(dx,dy);
  if(d<.75){
    a.x=tx;a.y=ty;idle();
    if(r.phase==='out')r.phase='wait';else if(r.phase==='detour')r.phase='hesitate';else{a.recoil=null;a.pose=null;}
    return;
  }
  const wig=Math.sin(r.time*(5+Math.abs(r.bend)*4)+r.wob)*.52*Math.min(1,d/15);
  const dir=Math.atan2(dy,dx)+wig;
  const speed=r.phase==='out'?r.speed:r.returnSpeed*(.82+.18*Math.sin(r.time*5+r.wob));
  const step=Math.min(d,speed*clamp(d/12,.30,1)*dt);
  a.h+=angDiff(a.h,dir)*Math.min(1,dt*9);
  a.x+=Math.cos(dir)*step;a.y+=Math.sin(dir)*step;a.gait+=dt*(r.phase==='out'?22:16+speed*.045);a.moving=true;
}
function titleExit() {
  title.skipFade=null;
  setTitleStage('exit'); title.stage = 'exit'; title.exitT = 1;
  const cxs = SW / 2, cys = SH / 2;
  for (const a of title.ants) { a.recoil = null; a.state = 'flee'; a.h = Math.atan2(a.y - cys, a.x - cxs) + rr(-0.5, 0.5); a.v = rr(160, 260); }
}
function titleReturn() {
  title.skipFade=null;
  title.exitT = 0;
  setTitleStage('wander');
  titleForm(true); // ao voltar do jogo, as formigas já escrevem o título e o menu aparece
}
function titleResize() {
  if (S.mode !== 'menu') return;
  if (title.lastW === SW && title.lastH === SH) return;
  title.lastW = SW; title.lastH = SH;
  if (title.stage === 'wander') { titleLayout(); const pts = titleTargets(); fitAntCount(Math.max(pts.length, 200), false); }
  else {
    const ready=title.stage==='ready',shown=title.menuShown,t=title.readyT,locked=$('mainMenu').inert;
    titleForm(false);
    if(ready){titleSnap();setTitleStage('ready');title.menuShown=shown;title.readyT=t;$('mainMenu').inert=locked;}
  }
}

function updateTitle(dt) {
  title.t += dt;
  const A = title.ants, M = 24;
  let pending = 0;
  for (const a of A) {
    if (a.state === 'hold' && a.recoil && title.stage === 'ready') { titleStepRecoil(a,dt); continue; }
    if (a.state === 'hold') {
      a.moving = false; a.gait += dt * 15.5; a.s+=(a.ts-a.s)*Math.min(1,dt*4);
      // Vira devagar para o sentido do traço (o mais próximo de onde já olha), com desvio próprio.
      if(a.tdir!=null){
        if(a.pose==null){let b=a.tdir;if(Math.abs(angDiff(a.h,b))>Math.PI/2)b+=Math.PI;a.pose=b+rr(-.35,.35)*(1-a.tforca*.6);a.poseV=rr(1.4,3);}
        a.h+=angDiff(a.h,a.pose+Math.sin(title.t*1.1+a.wob)*.06)*Math.min(1,dt*a.poseV);
      }
      continue;
    }
    if (a.state === 'flee') {
      a.v = Math.min(a.v * (1 + dt * 1.5), 420);
      a.x += Math.cos(a.h) * a.v * dt; a.y += Math.sin(a.h) * a.v * dt; a.gait += a.v * dt / (a.s * 2.4); a.moving = true;
      if (a.x < -40 || a.x > SW + 40 || a.y < -40 || a.y > SH + 40) a.gone = true;
      continue;
    }
    if(a.state==='go'){
      pending++;
      // Partidas, velocidades e pequenas hesitações individuais.
      a.s+=(a.ts-a.s)*Math.min(1,dt*1.8);
      if(a.delay>0){a.delay-=dt;a.moving=false;a.gait+=dt*15.5;continue;}
      if(a.formPhase==='pause'){
        a.formWait-=dt;a.moving=false;a.gait+=dt*15.5;
        if(a.formWait<=0)a.formPhase='final';
        continue;
      }
      const detour=a.formPhase==='detour',tx=detour?a.mx:a.tx,ty=detour?a.my:a.ty;
      const dx=tx-a.x,dy=ty-a.y,d=Math.hypot(dx,dy);
      if(d<.65){
        a.x=tx;a.y=ty;a.moving=false;a.gait+=dt*15.5;
        if(detour){a.formPhase='pause';a.currentV=0;}
        else{a.state='hold';a.s=a.ts;}
        continue;
      }
      const rate=a.goV*(.88+.12*Math.sin(title.t*a.formRate+a.formWob));
      const goalV=rate*clamp(d/22,.24,1);
      a.currentV+=(goalV-a.currentV)*(1-Math.exp(-dt*7));
      const step=Math.min(d,a.currentV*dt);
      const wig=(Math.sin(title.t*a.formRate+a.formWob)*.46+Math.sin(title.t*2.1+a.formWob)*.17)*Math.min(1,d/23);
      const dir=Math.atan2(dy,dx)+wig;
      a.x+=Math.cos(dir)*step;a.y+=Math.sin(dir)*step;
      a.h+=angDiff(a.h,dir)*Math.min(1,dt*8);
      a.gait+=dt*(15+Math.min(8,a.currentV*.045));a.moving=true;
      continue;
    }
    // vagando pela tela
    if (a.pause > 0) { a.pause -= dt; a.moving = false; a.gait += dt * 15.5; continue; }
    if (Math.random() < dt * 0.12) { a.pause = rr(0.3, 1.4); a.moving = false; a.gait += dt * 15.5; continue; }
    a.turn = clamp(a.turn + rr(-7, 7) * dt, -2.4, 2.4);
    a.h += a.turn * dt;
    // Sem parede invisível: quem sai além da borda reaparece, fora da vista, por outro lado.
    if (a.x < -26 || a.x > SW + 26 || a.y < -26 || a.y > SH + 26) { const [ex, ey] = edgeSpawn(); a.x = ex; a.y = ey; a.h = Math.atan2(SH * rr(.2, .8) - ey, SW * rr(.2, .8) - ex); a.turn = 0; }
    const v = a.v * titleVel();
    a.x += Math.cos(a.h) * v * dt; a.y += Math.sin(a.h) * v * dt;
    a.gait += dt * 19; a.moving = true;
  }
  if (title.stage === 'form'&&!title.skipFade) {
    title.formT += dt;
    if (!pending) { title.formT2 = (title.formT2 || 0) + dt; if (title.formT2 > 0.5) { titleReady(); } }
  }
  titleSkipStep(dt);
  titleMenuStep(dt);
  if (title.exitT > 0) title.exitT = Math.max(0, title.exitT - dt * 0.8);
  if (A.some(a => a.gone)) {
    title.ants = A.filter(a => !a.gone);
  }
}

// desenho vetorial de uma formiga vista de cima (usado só para gerar os sprites)
function tinyAntShape(g, gait, amp, w) {
  const hips = [1.0, 0.2, -0.6], feet = [[3.4, 3.0], [0.4, 3.9], [-3.2, 3.3]];
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = '#4a2615'; g.fillStyle = '#3a1b0d'; g.lineWidth = 0.76;
  g.beginPath();
  for (let i = 0; i < 3; i++) for (let sd = -1; sd <= 1; sd += 2) {
    const sw = Math.sin(gait + ((i + (sd > 0 ? 1 : 0)) % 2) * Math.PI) * amp;
    const fx = feet[i][0] + sw, fy = feet[i][1] * sd;
    g.moveTo(hips[i], 0); g.lineTo((hips[i] + fx) / 2 + (i === 0 ? 0.6 : i === 2 ? -0.6 : 0), fy * 0.72 + sd * 0.35); g.lineTo(fx, fy);
  }
  g.moveTo(3.7, -0.5); g.lineTo(4.9, -1.8); g.lineTo(6.4, -1.3 + w);
  g.moveTo(3.7, 0.5); g.lineTo(4.9, 1.8); g.lineTo(6.4, 1.3 - w);
  g.stroke();
  g.beginPath();
  g.moveTo(-0.5, 0); g.ellipse(-3.2, 0, 2.7, 1.95, 0, 0, TAU);
  g.moveTo(-0.6, 0); g.ellipse(-1.2, 0, 0.6, 0.55, 0, 0, TAU);
  g.moveTo(2.1, 0); g.ellipse(0.6, 0, 1.5, 0.95, 0, 0, TAU);
  g.moveTo(4.2, 0); g.ellipse(2.95, 0, 1.3, 1.25, 0, 0, TAU);
  g.fill();
}
// folha de sprites: 8 poses de caminhada + 8 poses paradas (pernas e antenas mexendo)
const WALK_FRAMES = 8, IDLE_FRAMES = 8;
const antSheet = { c: null, ppu: 0, fw: 0, fh: 0, ox: 0, oy: 0 };
function buildAntSheet() {
  const ppu = Math.ceil(1.3 * DPR * 2) + 1; // pixels por unidade, folgado para não borrar
  if (antSheet.c && antSheet.ppu === ppu) return;
  const fw = Math.ceil(15.5 * ppu), fh = Math.ceil(11 * ppu), ox = 6.8 * ppu, oy = 5.5 * ppu;
  const c = makeCanvas(fw * (WALK_FRAMES + IDLE_FRAMES), fh), g = c.getContext('2d');
  for (let f = 0; f < WALK_FRAMES + IDLE_FRAMES; f++) {
    g.setTransform(ppu, 0, 0, ppu, f * fw + ox, oy);
    if (f < WALK_FRAMES) tinyAntShape(g, f / WALK_FRAMES * TAU, 1.15, Math.sin(f) * 0.2);
    else tinyAntShape(g, (f - WALK_FRAMES) / IDLE_FRAMES * TAU, 0.9, Math.sin((f - WALK_FRAMES) / IDLE_FRAMES * TAU) * 0.35);
  }
  Object.assign(antSheet, { c, ppu, fw, fh, ox, oy });
}
function drawTinyAnts(g, list, t) {
  buildAntSheet();
  const { c, ppu, fw, fh, ox, oy } = antSheet;
  for (const a of list) {
    let f;
    if (a.moving) { f = Math.floor(a.gait / TAU * WALK_FRAMES) % WALK_FRAMES; if (f < 0) f += WALK_FRAMES; }
    else f = WALK_FRAMES + ((Math.floor(a.gait / TAU * IDLE_FRAMES) % IDLE_FRAMES + IDLE_FRAMES) % IDLE_FRAMES);
    const k = a.s * DPR / ppu, co = Math.cos(a.h) * k, si = Math.sin(a.h) * k;
    g.setTransform(co, si, -si, co, a.x * DPR, a.y * DPR);
    g.drawImage(c, f * fw, 0, fw, fh, -ox, -oy, fw, fh);
  }
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function drawCream(alpha) {
  const g = window.__bgTarget || ctx;
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.globalAlpha = alpha;
  const gr = g.createRadialGradient(SW / 2, SH * 0.45, 0, SW / 2, SH * 0.45, Math.hypot(SW, SH) * 0.6);
  gr.addColorStop(0, '#f8e7ae'); gr.addColorStop(1, '#ecd085');
  g.fillStyle = gr; g.fillRect(0, 0, SW, SH);
  if (ART.paper) {
    g.globalAlpha = alpha * 0.22; g.globalCompositeOperation = 'multiply';
    if (!S.paperPat) S.paperPat = g.createPattern(ART.paper, 'repeat');
    g.fillStyle = S.paperPat; g.fillRect(0, 0, SW, SH);
    g.globalCompositeOperation = 'source-over';
  }
  g.globalAlpha = 1;
}
function drawVignette(alpha) {
  if (!title.vig || title.vigW !== SW || title.vigH !== SH) {
    const v = ctx.createRadialGradient(SW / 2, SH / 2, Math.min(SW, SH) * 0.3, SW / 2, SH / 2, Math.hypot(SW, SH) * 0.62);
    v.addColorStop(0, 'rgba(120,70,20,0)'); v.addColorStop(0.7, 'rgba(120,70,20,0.10)'); v.addColorStop(1, 'rgba(95,52,14,0.38)');
    title.vig = v; title.vigW = SW; title.vigH = SH;
  }
  const g = window.__bgTarget || ctx;
  g.globalAlpha = alpha; g.fillStyle = title.vig; g.fillRect(0, 0, SW, SH); g.globalAlpha = 1;
}
const titleBg = { c: null, w: 0, h: 0 };
function titleBackground() {
  if (titleBg.c && titleBg.w === canvas.width && titleBg.h === canvas.height) return titleBg.c;
  const c = makeCanvas(canvas.width, canvas.height), g = c.getContext('2d');
  // reaproveita as funções de pintura apontando para o canvas de cache
  const draw = () => { drawCream(1); drawVignette(1); };
  window.__bgTarget = g; draw(); window.__bgTarget = null;
  Object.assign(titleBg, { c, w: canvas.width, h: canvas.height });
  return c;
}
function drawTitleScreen() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(titleBackground(), 0, 0);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.save();ctx.globalAlpha=title.skipFade?.alpha??1;
  drawTinyAnts(ctx, title.ants, S.t);
  ctx.restore();
}
function drawTitleExit() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const k = smooth(title.exitT);
  if (k > 0) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = k; ctx.drawImage(titleBackground(), 0, 0); ctx.globalAlpha = 1; ctx.setTransform(DPR, 0, 0, DPR, 0, 0); }
  drawTinyAnts(ctx, title.ants, S.t);
}
