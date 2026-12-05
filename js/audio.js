'use strict';
// Áudio procedural leve (WebAudio): vento, chuva, grilos, pássaros e efeitos
const SND = { ctx: null, master: null, vol: 0.5, last: {}, effectBus:null, ambientLevel:0, mix:{ambient:1,care:1,reward:1} };
// Mixagem relativa ao volume escolhido pelo jogador. O ambiente recua durante os cuidados.
const AUDIO_MIX=Object.freeze({ambient:.58,ambientCare:.20,care:2.15,reward:2.65});
function audioCareActive(){
  return (typeof COLONY_CARE!=='undefined'&&COLONY_CARE.isCleaning())||
    (typeof COLONY_FIELDWORK!=='undefined'&&COLONY_FIELDWORK.isActive())||
    (!!document.getElementById('pastimes')&&!document.getElementById('pastimes').hidden)||
    (!!document.getElementById('journeyView')&&!document.getElementById('modal')?.hidden);
}

// O áudio não depende do requestAnimationFrame: os loops de WebAudio continuam
// por conta própria quando o navegador deixa de desenhar a página.
let audioPageAway=false, audioFrozen=false, audioBlurred=false;
function audioForeground(){
  return !document.hidden&&!audioPageAway&&!audioFrozen&&!audioBlurred;
}
function audioSetGain(param,value,now){
  param.cancelScheduledValues(now);
  param.setValueAtTime(value,now);
}
function audioLifecycle(){
  const ctx=SND.ctx;if(!ctx||ctx.state==='closed')return;
  const now=ctx.currentTime,active=audioForeground();
  if(!active){
    // Silêncio imediato, inclusive se o navegador demorar a suspender o contexto.
    audioSetGain(SND.master.gain,0,now);
    audioSetGain(SND.ambientBus.gain,0,now);
    SND.ambientActive=false;SND.ambientLevel=0;
    if(ctx.state!=='suspended')ctx.suspend().then(()=>{if(audioForeground())audioLifecycle();}).catch(()=>{});
    return;
  }
  audioSetGain(SND.master.gain,SND.vol*.6,now);
  if(ctx.state!=='running')ctx.resume().catch(()=>{});
}
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden)audioBlurred=false;
  audioLifecycle();
});
window.addEventListener('blur',()=>{audioBlurred=true;audioLifecycle();});
window.addEventListener('focus',()=>{audioBlurred=false;audioLifecycle();});
window.addEventListener('pagehide',()=>{audioPageAway=true;audioLifecycle();});
window.addEventListener('pageshow',()=>{audioPageAway=false;audioFrozen=false;audioBlurred=false;audioLifecycle();});
document.addEventListener('freeze',()=>{audioFrozen=true;audioLifecycle();});
document.addEventListener('resume',()=>{audioFrozen=false;audioLifecycle();});

function audioInit() {
  if(!audioForeground())return;
  if (SND.ctx) { if (SND.ctx.state !== 'running') audioLifecycle(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  const ctx = new AC(); SND.ctx = ctx;
  SND.master = ctx.createGain(); SND.master.gain.value = SND.vol * 0.6; SND.master.connect(ctx.destination);
  // Barramento exclusivo para a paisagem sonora; os cliques do menu não passam aqui.
  SND.ambientBus = ctx.createGain(); SND.ambientBus.gain.value = 0; SND.ambientBus.connect(SND.master); SND.ambientActive = false; SND.ambientLevel=0;
  SND.careBus=ctx.createGain();SND.careBus.gain.value=AUDIO_MIX.care*SND.mix.care;SND.careBus.connect(SND.master);
  SND.rewardBus=ctx.createGain();SND.rewardBus.gain.value=AUDIO_MIX.reward*SND.mix.reward;SND.rewardBus.connect(SND.master);
  // ruído base
  const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  let b = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b = (b + 0.02 * w) / 1.02; d[i] = b * 3.5; }
  SND.noise = buf;
  const white = ctx.createBuffer(1, len, ctx.sampleRate), wd = white.getChannelData(0);
  for (let i = 0; i < len; i++) wd[i] = Math.random() * 2 - 1;
  SND.white = white;
  const loop = (buffer, type, freq, q) => {
    const src = ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const gn = ctx.createGain(); gn.gain.value = 0;
    src.connect(f); f.connect(gn); gn.connect(SND.ambientBus); src.start();
    return gn;
  };
  SND.wind = loop(buf, 'lowpass', 500, 0.5);
  SND.rain = loop(white, 'bandpass', 2400, 0.4);
  SND.under = loop(buf, 'lowpass', 180, 0.7);
  ctx.addEventListener('statechange',()=>{if(!audioForeground()&&ctx.state==='running')audioLifecycle();});
  if(ctx.state!=='running')audioLifecycle();
}
function audioUnit(v,fallback=1){return typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(1,v)):fallback;}
function audioVolume(v) { SND.vol=audioUnit(v,.5); if(SND.master)audioSetGain(SND.master.gain,audioForeground()?SND.vol*.6:0,SND.ctx.currentTime); }
function audioMixVolume(values){
  for(const k of ['ambient','care','reward'])SND.mix[k]=audioUnit(values?.[k]);
  if(!SND.ctx)return;
  const now=SND.ctx.currentTime;
  SND.careBus.gain.setTargetAtTime(AUDIO_MIX.care*SND.mix.care,now,.035);
  SND.rewardBus.gain.setTargetAtTime(AUDIO_MIX.reward*SND.mix.reward,now,.035);
  // O ambiente mantém o ducking normal e é atualizado pelo próximo quadro.
}
function audioAmbient(day, rain, underground, wind = 0, playing = true) {
  if (!SND.ctx||!audioForeground()||SND.ctx.state!=='running') return;
  const now = SND.ctx.currentTime;
  const level=playing?(audioCareActive()?AUDIO_MIX.ambientCare:AUDIO_MIX.ambient)*SND.mix.ambient:0;
  if (SND.ambientLevel !== level) {
    const previous=SND.ambientLevel;SND.ambientLevel=level;SND.ambientActive=playing;
    const gain = SND.ambientBus.gain;
    if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now);
    else { const value = gain.value; gain.cancelScheduledValues(now); gain.setValueAtTime(value, now); }
    gain.linearRampToValueAtTime(level,now+(level<previous?.20:previous===0?1.0:.70));
  }
  if (!playing) return;
  SND.wind.gain.setTargetAtTime(0.08 + rain * 0.05 + wind * 0.16 * (1 - underground * 0.7), now, 0.5);
  SND.rain.gain.setTargetAtTime(rain * 0.22, now, 0.8);
  SND.under.gain.setTargetAtTime(underground * 0.12, now, 0.8);
  if (Math.random() < 0.004 && day > 0.5 && rain < 0.2) chirp();
  if (Math.random() < 0.03 && day < 0.3) cricket();
}
function tone(freq, dur, type = 'sine', vol = 0.2, slide = 0, delay = 0, ambient = false) {
  if (!SND.ctx||!audioForeground()) return;
  const ctx = SND.ctx, t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  o.connect(g); g.connect(ambient ? SND.ambientBus : SND.effectBus||SND.master); o.start(t0); o.stop(t0 + dur + 0.05);
}
function noiseBurst(dur, freq, vol, type = 'bandpass', delay = 0) {
  if (!SND.ctx||!audioForeground()) return;
  const ctx = SND.ctx, t0 = ctx.currentTime + delay;
  const s = ctx.createBufferSource(); s.buffer = SND.white;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = 1.2;
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  s.connect(f); f.connect(g); g.connect(SND.effectBus||SND.master); s.start(t0, Math.random()); s.stop(t0 + dur + 0.05);
}
// Foley sintético de fibras vegetais: microfissuras irregulares, sem osciladores
// tonais ou ataques de impacto. Pequenas variantes são geradas uma vez por contexto.
const chewBuffers=new Map();
function chewTexture(ctx,kind,variant){
  const sr=ctx.sampleRate,larva=kind==='larvaEat',single=kind==='careChew';
  const duration=single?.145:larva?.54:.52;
  const buf=ctx.createBuffer(1,Math.ceil(sr*duration),sr),data=buf.getChannelData(0);
  const bites=single?[.005]:larva?[.008,.177,.367]:[.012,.215,.375];
  let seed=(variant+1)*17389+(larva?901:single?371:613);
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  // Cada mordida tem uma pequena dobra, três a cinco rupturas suaves e uma cauda de fibra.
  // Sem tons graves, impactos, estalos digitais ou ruídos de boca humana.
  function grain(at,dur,amp,lowHz,highHz,attack){
    const from=Math.floor(at*sr),len=Math.max(2,Math.floor(dur*sr));
    const lp=1-Math.exp(-2*Math.PI*highHz/sr),hp=1-Math.exp(-2*Math.PI*lowHz/sr);
    let low=0,base=0,smooth=0;
    for(let i=0;i<len&&from+i<data.length;i++){
      low+=lp*((rand()*2-1)-low);base+=hp*(low-base);
      smooth+=(low-base-smooth)*.67;
      const t=i/(len-1),env=Math.min(1,i/(sr*attack))**1.3*Math.sin(Math.PI*t)**1.65;
      data[from+i]+=smooth*amp*env;
    }
  }
  for(let b=0;b<bites.length;b++){
    const at=bites[b]+rand()*.012,level=(larva?1:.83)*(1-b*.10);
    grain(at,.046,.11*level,650,1950,.012);
    let off=.022;
    const count=3+Math.floor(rand()*3);
    for(let k=0;k<count;k++){
      const dur=.019+rand()*.014;
      grain(at+off,dur,(.15+rand()*.085)*level*(1-k*.09),850+rand()*300,2300+rand()*850,.0045);
      off+=.009+rand()*.009;
    }
    grain(at+.043,.075,.075*level,550,1600,.015);
  }
  let peak=0;for(let i=0;i<data.length;i++)peak=Math.max(peak,Math.abs(data[i]));
  const gain=(larva?.32:.26)/Math.max(.04,peak);
  for(let i=0;i<data.length;i++)data[i]*=gain*Math.max(0,Math.min(1,(data.length-1-i)/(sr*.014)));
  return buf;
}
function playChew(kind){
  const ctx=SND.ctx;if(!ctx||!audioForeground())return;
  const variant=Math.floor(Math.random()*4),key=kind+':'+variant;
  let buf=chewBuffers.get(key);
  if(!buf||buf.sampleRate!==ctx.sampleRate){buf=chewTexture(ctx,kind,variant);chewBuffers.set(key,buf);}
  const src=ctx.createBufferSource(),gain=ctx.createGain();src.buffer=buf;gain.gain.value=kind==='larvaEat'?.76:.63;
  src.connect(gain);gain.connect(SND.effectBus||SND.master);src.start();
}
function sfx(kind) {
  if (!SND.ctx||!audioForeground()) return;
  const now = performance.now();
  if(kind==='careDone'||kind==='leaf')kind='careReward';
  const gap = { dig: 90, cut: 140, step: 60, bird: 2200, scare: 600, ready: 300, rally: 800, antWhistle: 110, antWhistleClose: 150, menuWood: 120, uiDrop: 100, uiPaper: 100, cricketTap: 480, careWater:65, careWash:95, careChew:90, careEat:180,larvaEat:140, careMatch:45, careCombo:180, careReward:350, careNurture:80,journeyTap:100,journeyStep:95,journeySeed:350,journeyClose:450 }[kind] || 30;
  if (SND.last[kind] && now - SND.last[kind] < gap) return;
  SND.last[kind] = now;
  const priorBus=SND.effectBus;
  SND.effectBus=kind==='careReward'||kind==='journeyClose'?SND.rewardBus:(kind.startsWith('care')||kind==='larvaEat'||kind.startsWith('journey')||kind==='dig'&&audioCareActive())?SND.careBus:null;
  try{switch (kind) {
    case 'journeyTap': tone(430,.075,'sine',.045,180);tone(720,.055,'sine',.018,-110,.028);noiseBurst(.03,1350,.028,'bandpass');break;
    case 'journeyStep': noiseBurst(.065,rr(550,850),.065,'lowpass');noiseBurst(.033,rr(1400,2200),.032,'bandpass',.008);tone(rr(170,230),.064,'triangle',.022,-65);break;
    case 'journeyClose': // terra macia caindo, seguida de uma assinatura de conclusão.
      noiseBurst(.34,rr(480,720),.052,'lowpass');noiseBurst(.24,rr(750,1100),.032,'bandpass',.15);noiseBurst(.28,rr(380,610),.043,'lowpass',.32);
      tone(523.25,.16,'sine',.052,0,.68);tone(659.25,.18,'sine',.039,0,.77);tone(783.99,.25,'sine',.036,0,.87);tone(1046.5,.22,'sine',.014,0,.96);break;
    case 'journeySeed': tone(659.25,.13,'sine',.042,0);tone(987.77,.19,'sine',.03,0,.06);noiseBurst(.075,3100,.024,'highpass',.025);break;
    case 'careBrush': noiseBurst(.065,rr(1400,2100),.025);tone(rr(520,610),.075,'sine',.018,-100);break;
    case 'careCrumb': noiseBurst(.042,rr(2700,3900),.034,'highpass');tone(rr(310,400),.06,'triangle',.012,-55);break;
    case 'careDrop': tone(430,.10,'sine',.048,190);tone(760,.085,'sine',.018,-160,.04);break;
    case 'careWash': noiseBurst(.12,rr(460,760),.026,'lowpass');noiseBurst(.07,rr(1500,2200),.011,'bandpass',.035);tone(rr(190,280),.095,'sine',.036,420);tone(rr(480,640),.085,'sine',.018,-230,.035);tone(rr(330,440),.075,'sine',.012,280,.075);break;
    case 'careWater': tone(rr(260,350),.095,'sine',.075,460);tone(rr(820,1050),.045,'sine',.022,-430,.018);noiseBurst(.025,1600,.014);break;
    // Alimentação: dois pops arredondados, sem ruído de mastigação.
    // O recorte da folha mantém seu foley de fibras original.
    case 'larvaEat': case 'careEat': {
      const f=rr(355,395);
      tone(f,.105,'sine',.067,410);tone(f*2.1,.064,'sine',.020,-180,.025);
      tone(f*1.16,.100,'sine',.054,350,.135);tone(f*2.35,.055,'sine',.014,-180,.16);break;
    }
    case 'careChew': playChew(kind);break;
    case 'careMatch': tone(rr(540,610),.075,'sine',.045,240);tone(950,.045,'sine',.014,-180,.02);break;
    case 'careNurture': tone(rr(490,545),.10,'sine',.035,135);tone(880,.065,'sine',.012,-120,.038);break;
    case 'careCombo': tone(523.25,.16,'sine',.055,0);tone(659.25,.18,'sine',.045,0,.055);tone(783.99,.23,'sine',.039,0,.11);tone(1046.5,.23,'sine',.016,0,.17);break;
    case 'careDone':
    case 'careReward':
    case 'leaf': { // Uma conclusão tátil: o recorte original, com um brilho curto e suave.
      for(let k=0;k<5;k++)noiseBurst(.055,rr(2500,4500),.014,'highpass',k*.013);
      tone(520,.12,'sine',.064,180);tone(783.99,.17,'sine',.040,0,.09);tone(1046.5,.21,'sine',.022,0,.15);break;
    }
    case 'dig': noiseBurst(0.06, rr(700, 1300), 0.05); break;
    case 'cut': noiseBurst(0.04, rr(3500, 5000), 0.03, 'highpass'); break;
    case 'click': tone(660, 0.08, 'triangle', 0.08); break;
    // Bolha original, curta e suave, sem samples externos.
    case 'toolBubble':
      tone(390,.11,'sine',.065,490);tone(850,.09,'sine',.026,-210,.035);break;
    case 'uiDrop':
      tone(570,.095,'sine',.045,300); tone(900,.075,'sine',.017,-140,.045); break;
    case 'uiPaper':
      noiseBurst(.045,1800,.018); tone(430,.085,'sine',.032,95); break;
    // Toque seco de madeira macia: ataque curto e duas ressonâncias amortecidas.
    case 'menuWood':
      noiseBurst(.055, 1150, .065); tone(245,.085,'sine',.12,-65);
      tone(475,.10,'triangle',.045,-110,.012); tone(720,.065,'sine',.018,-120,.018);
      break;
    // Pequeno assovio original, com variação de altura a cada toque.
    case 'antWhistle': {
      const f=rr(720,850);
      tone(f,.15,'sine',.068,350);
      tone(f+330,.15,'sine',.040,-180,.10);
      tone((f+330)*2,.10,'sine',.008,-260,.10);
      break;
    }
    // Resposta descendente ao assovio de abertura, curta e delicada.
    case 'antWhistleClose': {
      const f=rr(970,1050);
      tone(f,.14,'sine',.047,-190);
      tone(f-210,.15,'sine',.032,-280,.075);
      break;
    }
    // Quatro assinaturas originais, curtas, com o volume global do jogo.
    case 'menuName':
      tone(580,.11,'sine',.10,240); tone(1040,.16,'triangle',.055,80,.075); break;
    case 'menuHow':
      tone(440,.10,'triangle',.08,65); tone(660,.15,'sine',.09,45,.075); break;
    case 'menuCfg':
      tone(380,.075,'triangle',.095,80); tone(520,.075,'triangle',.065,80,.06); tone(760,.10,'sine',.045,0,.12); break;
    case 'menuSaves':
      tone(740,.09,'sine',.085,-80); tone(523,.17,'triangle',.08,0,.075); break;

    // Sons originais de interface: um pequeno arco tonal acompanha o giro.
    case 'cardOpen':
      tone(420, .095, 'sine', .095, 220);
      tone(720, .12, 'triangle', .075, 120, .065);
      tone(1080, .11, 'sine', .035, 0, .14);
      break;
    case 'cardClose':
      tone(880, .10, 'triangle', .072, -130);
      tone(630, .12, 'sine', .085, -230, .065);
      break;
    case 'paint': noiseBurst(0.05, 900, 0.035); break;
    case 'squish': tone(160, 0.14, 'sine', 0.25, -90); noiseBurst(0.08, 500, 0.08); break;
    case 'drop': tone(300, 0.12, 'sine', 0.12, -120); break;
    case 'water': noiseBurst(0.5, 1800, 0.08); break;
    case 'goal': [523, 659, 784, 1046].forEach((f, k) => tone(f, 0.4, 'sine', 0.12, 0, k * 0.09)); break;
    // Pequena assinatura original, com timbre de sininho e resolução delicada.
    case 'achievement':
      tone(587.33,.18,'triangle',.075);
      tone(739.99,.20,'sine',.085,0,.075);
      tone(987.77,.28,'triangle',.065,0,.15);
      tone(1174.66,.30,'sine',.035,0,.24);
      break;
    case 'find': [784, 988, 1318].forEach((f, k) => tone(f, 0.5, 'triangle', 0.1, 0, k * 0.1)); break;
    case 'alarm': tone(880, 0.15, 'square', 0.04); tone(660, 0.15, 'square', 0.04, 0, 0.17); break;
    case 'birth': tone(990, 0.12, 'sine', 0.05, 200); break;
    case 'bird': bemtevi(); break;
    case 'scare': [0, 0.07, 0.14].forEach(d => tone(rr(3800, 4400), 0.06, 'triangle', 0.08, -900, d)); noiseBurst(0.25, 3000, 0.05); break;
    case 'ready': tone(1320, 0.09, 'sine', 0.06, 300); tone(1760, 0.14, 'sine', 0.05, 0, 0.08); break;
    case 'rally': [440, 554, 659, 880].forEach((f, k) => tone(f, 0.16, 'square', 0.035, 0, k * 0.07)); break;

    case 'rainpour': noiseBurst(1.6, 2200, 0.09); break;
    case 'cricket': cricket(); break;
    case 'cricketTap': cricket(false); break;
    case 'sprout': tone(330, 0.1, 'sine', 0.1, 400); tone(660, 0.18, 'triangle', 0.06, 300, 0.08); break;
  }}finally{SND.effectBus=priorBus;}
}
// canto do bem-te-vi: "bem" · "te" · "viiii" (a última sílaba longa, sobe e desce)
function bemtevi() {
  if (!SND.ctx||!audioForeground()) return;
  const ctx = SND.ctx, t0 = ctx.currentTime + 0.02;
  const syl = (at, dur, f0, f1, f2, vol) => {
    const t = t0 + at;
    for (const [mult, v, type] of [[1, vol, 'triangle'], [2, vol * 0.22, 'sine']]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0 * mult, t);
      o.frequency.linearRampToValueAtTime(f1 * mult, t + dur * 0.35);
      o.frequency.exponentialRampToValueAtTime(f2 * mult, t + dur);
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = 32; lg.gain.value = 70 * mult; lfo.connect(lg); lg.connect(o.frequency);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.012);
      g.gain.setValueAtTime(v, t + dur * 0.75); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      o.connect(g); g.connect(SND.ambientBus);
      o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
    }
  };
  syl(0, 0.11, 2300, 2950, 2700, 0.15);     // bem
  syl(0.18, 0.09, 2700, 3250, 3000, 0.13);  // te
  syl(0.33, 0.46, 3000, 3950, 2450, 0.19);  // viiii
}
function chirp() { const f = rr(2400, 3600); tone(f, 0.09, 'sine', 0.05, 900, 0, true); tone(f * 0.85, 0.12, 'sine', 0.05, -500, 0.12, true); }
function cricket(ambient=true) {
  const f=rr(4200,4800),groups=ambient?1:2;
  for(let n=0;n<groups;n++)for(let k=0;k<3;k++){
    const at=n*.22+k*.045;
    tone(f+rr(-60,60),.032,'sine',ambient?.018:.047,-80,at,ambient);
    if(!ambient)tone(f*.5,.025,'triangle',.008,0,at,false);
  }
}
