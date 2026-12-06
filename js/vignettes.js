'use strict';
// Vinhetas do livro da história: pequenas cenas desenhadas com os mesmos modelos
// de canvas do jogo (formigas, câmaras, cria). Renderizadas uma vez e reaproveitadas.
const COLONY_VIGNETTE=(()=>{
  const W=600,H=220,cache=new Map();
  const R=(k,seed)=>hash1(k*7.31+seed*13.7);
  function soil(g,seed,top=0){
    const grd=g.createLinearGradient(0,top,0,H);grd.addColorStop(0,'#9a6a42');grd.addColorStop(1,'#6e4529');
    g.fillStyle=grd;g.fillRect(0,top,W,H-top);
    for(let k=0;k<90;k++){g.fillStyle=k%3?'rgba(70,40,20,.18)':'rgba(200,150,100,.16)';g.beginPath();g.ellipse(R(k,seed)*W,top+R(k+99,seed)*(H-top),1.5+R(k+7,seed)*3.5,1+R(k+5,seed)*2.4,R(k+3,seed)*3,0,TAU);g.fill();}
    for(let k=0;k<5;k++){g.fillStyle='rgba(150,140,120,.55)';g.beginPath();g.ellipse(R(k+40,seed)*W,top+20+R(k+60,seed)*(H-top-30),4+R(k,seed)*5,3+R(k+1,seed)*3,R(k+2,seed)*3,0,TAU);g.fill();}
  }
  function sky(g,h,season){
    const grd=g.createLinearGradient(0,0,0,h);
    if(season==='winter'){grd.addColorStop(0,'#c9d3d8');grd.addColorStop(1,'#e7e3d7');}
    else if(season==='dusk'){grd.addColorStop(0,'#f1b77c');grd.addColorStop(1,'#f7dcaa');}
    else{grd.addColorStop(0,'#a9d3e6');grd.addColorStop(1,'#e4efdc');}
    g.fillStyle=grd;g.fillRect(0,0,W,h);
  }
  function ground(g,y,season,seed){
    g.fillStyle=season==='winter'?'#b9b39d':'#6f9a3c';
    g.beginPath();g.moveTo(0,y);for(let x=0;x<=W;x+=20)g.lineTo(x,y-2-R(x,seed)*4);g.lineTo(W,y+8);g.lineTo(0,y+8);g.fill();
    g.strokeStyle=season==='winter'?'#a5a089':'#557d2b';g.lineWidth=2;
    for(let k=0;k<40;k++){const x=R(k+200,seed)*W;g.beginPath();g.moveTo(x,y);g.lineTo(x+(R(k,seed)-.5)*6,y-6-R(k+3,seed)*9);g.stroke();}
  }
  function tunnel(g,pts,w=26){w*=1.55;
    g.save();g.lineCap='round';g.lineJoin='round';
    g.strokeStyle='#3f2617';g.lineWidth=w;g.beginPath();pts.forEach((p,k)=>k?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.stroke();
    g.strokeStyle='#56341f';g.lineWidth=w*.55;g.translate(0,w*.18);g.beginPath();pts.forEach((p,k)=>k?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.stroke();
    g.restore();
  }
  function chamber(g,x,y,kind,s=1.25){s*=1.75;g.save();g.translate(x,y);g.scale(s,s);
    // Recorta o cartão retangular da arte original: fica só a cavidade com um halo de terra batida.
    g.beginPath();g.ellipse(0,4,56,32,0,0,TAU);g.clip();drawChamberArt(g,kind,1.3);g.restore();}
  const ant=(g,x,y,h,s,type='worker',carry=null,opts={})=>drawAnt(g,x,y,h,s*2.5,1.1+x*.05,true,carry,type,1.2,opts);
  function mound(g,x,y,r=60){g.fillStyle='#8f6239';g.beginPath();g.ellipse(x,y,r,r*.36,0,Math.PI,TAU);g.fill();g.fillStyle='#3f2617';g.beginPath();g.ellipse(x,y-r*.3,r*.13,r*.07,0,0,TAU);g.fill();}
  const scenes={
    start(g,s){soil(g,s);chamber(g,300,120,'crown',1.5);},
    egg(g,s){soil(g,s);chamber(g,300,118,'egg',1.5);ant(g,505,184,Math.PI,2.2);},
    worker(g,s){soil(g,s);tunnel(g,[[40,160],[200,150],[330,120],[560,110]]);chamber(g,110,78,'crown',.6);ant(g,330,124,-.2,2.3);},
    garden(g,s){soil(g,s);chamber(g,320,115,'fungus',1.45);ant(g,95,180,-.1,2.2,'worker','leaf');},
    winter(g,s){sky(g,60,'winter');ground(g,60,'winter',s);soil(g,s,64);
      for(let k=0;k<26;k++){g.fillStyle='rgba(255,255,255,.85)';g.beginPath();g.arc(R(k,s)*W,R(k+9,s)*54,1.5+R(k+4,s)*1.6,0,TAU);g.fill();}
      chamber(g,300,150,'dig',1.1);ant(g,268,160,0,1.8,'worker',null,{sleep:true});ant(g,334,163,Math.PI,1.8,'worker',null,{sleep:true});},
    defense(g,s){soil(g,s);tunnel(g,[[20,140],[580,130]],34);ant(g,215,132,0,3.4,'soldier');ant(g,410,132,Math.PI,2.7,'army');
      g.strokeStyle='rgba(255,230,160,.8)';g.lineWidth=3;for(let k=0;k<5;k++){const a=-1.3+k*.45;g.beginPath();g.moveTo(312+Math.cos(a)*22,104+Math.sin(a)*22);g.lineTo(312+Math.cos(a)*36,104+Math.sin(a)*36);g.stroke();}},
    flight(g,s){sky(g,170,'dusk');ground(g,170,'',s);soil(g,s,176);mound(g,300,172,70);
      for(let k=0;k<6;k++)ant(g,110+k*78+R(k,s)*24,30+R(k+3,s)*95,-.5-R(k+6,s)*.5,1.35,'alate');},
    care(g,s){soil(g,s);chamber(g,300,120,'crown',1.45);ant(g,95,186,0,2.1);ant(g,505,186,Math.PI,2.1);},
    trail(g,s){sky(g,110,'');ground(g,110,'',s);soil(g,s,114);
      g.strokeStyle='rgba(240,145,197,.75)';g.lineWidth=4;g.setLineDash([10,7]);g.beginPath();g.moveTo(30,104);for(let x=30;x<=570;x+=30)g.lineTo(x,104-Math.sin(x*.02)*3);g.stroke();g.setLineDash([]);
      mound(g,46,112,44);for(let k=0;k<3;k++)ant(g,170+k*160,98,k%2?Math.PI:0,2.1,'worker',k%2?null:'leaf');},
    journey(g,s){g.fillStyle='#2c1a10';g.fillRect(0,0,W,H);soil(g,s);
      tunnel(g,[[30,190],[150,150],[260,160],[380,110],[500,90],[580,60]],30);
      const grd=g.createRadialGradient(380,110,6,380,110,150);grd.addColorStop(0,'rgba(255,226,160,.35)');grd.addColorStop(1,'rgba(20,10,5,.55)');g.fillStyle=grd;g.fillRect(0,0,W,H);
      faunaOval(g,'#c99a4a',480,92,11,8,.4);faunaOval(g,'#e6c07a',476,88,4,2.6,.4);ant(g,370,114,-.4,2.4);},
    rescue(g,s){soil(g,s);tunnel(g,[[20,140],[580,130]],32);
      for(let k=0;k<16;k++){g.fillStyle=k%2?'#8d6138':'#a77b52';g.beginPath();g.ellipse(330+(R(k,s)-.5)*60,132+(R(k+3,s)-.5)*22,7+R(k+1,s)*6,5+R(k+2,s)*4,R(k+4,s)*3,0,TAU);g.fill();}
      ant(g,250,134,0,2.4);ant(g,150,138,0,2.2);
      g.fillStyle='rgba(210,170,120,.8)';for(let k=0;k<8;k++){g.beginPath();g.arc(285+R(k+20,s)*20,112+R(k+30,s)*14,2,0,TAU);g.fill();}},
    phase(g,s,n){soil(g,s);tunnel(g,[[30,170],[170,140],[300,150],[430,110],[570,100]]);chamber(g,90,80,'crown',.6);
      const pts=[[170,140],[300,150],[430,110],[520,104],[240,145],[370,130],[480,106],[110,160],[560,100],[200,142]];
      const sz=n>6?1.6:n>3?1.9:2.2;for(let k=0;k<Math.min(n,pts.length);k++)ant(g,pts[k][0],pts[k][1]-2,R(k,s)<.5?-.1:Math.PI+.1,sz);},
    project(g,s,kind){if(kind==='exit'){sky(g,90,'');ground(g,90,'',s);soil(g,s,94);mound(g,170,92,50);mound(g,440,92,50);tunnel(g,[[170,96],[240,150],[370,150],[440,96]],22);ant(g,300,146,0,2.1);return;}
      soil(g,s);chamber(g,300,118,{nursery:'egg',garden:'fungus',trash:'junk',rest:'dig'}[kind]||'dig',1.45);
      if(kind==='rest')ant(g,300,128,0,2.4,'worker',null,{sleep:true});else ant(g,515,186,Math.PI,2.1);}
  };
  function draw(g,key,seed){
    const p=key.startsWith('project:')?['project',key.slice(8)]:key.startsWith('phase')?['phase',[1,3,6,10][+key.slice(5)-1]||1]:key.startsWith('journey')?['journey']:[key];
    const fn=scenes[p[0]];if(!fn)return false;
    g.save();fn(g,seed,p[1]);g.restore();
    // Grão e vinheta suave para parecer impresso em papel.
    g.globalCompositeOperation='multiply';const v=g.createRadialGradient(W/2,H/2,H*.3,W/2,H/2,W*.62);v.addColorStop(0,'rgba(255,248,230,0)');v.addColorStop(1,'rgba(160,120,70,.45)');g.fillStyle=v;g.fillRect(0,0,W,H);
    g.globalCompositeOperation='source-over';return true;
  }
  function render(key,seed=1){
    const id=key+':'+seed;if(cache.has(id))return cache.get(id);
    const c=makeCanvas(W,H),g=c.getContext('2d');let ok=false;
    try{ok=draw(g,key,seed);}catch(e){console.warn('vinheta',key,e);}
    const out=ok?c:null;cache.set(id,out);return out;
  }
  function paint(canvas,key,seed){
    const src=render(key,seed);if(!src){canvas.hidden=true;return;}
    canvas.width=W;canvas.height=H;canvas.getContext('2d').drawImage(src,0,0);
  }
  return {paint,render};
})();
