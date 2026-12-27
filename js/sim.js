'use strict';
// ============================================================
//  SIMULAÇÃO: colônia, formigas, cria, fungo, eventos
// ============================================================
const DAY = 180; // segundos de jogo por dia
function plantCapacity(){return Math.min(48,24+Math.floor(Math.sqrt(ants.length)*.25));}
const MAX_ANTS = 10000; // limite técnico de adultas, não de adultas + crias
// Observação privilegia estabilidade e desempenho; colônias existentes não são cortadas.
const OBS_POP_MAX=500,OBS_POP_MIN=200;
function observationPopulationLimit(){
  const device=Number.isFinite(S.tetoFormigas)?S.tetoFormigas:OBS_POP_MAX;
  return Math.max(OBS_POP_MIN,Math.min(OBS_POP_MAX,Math.floor(device)));
}
function observationPopulationPlan(pop,limit,capacity,winter){
  const target=Math.min(limit,Math.max(1,capacity));
  const deficit=Math.max(0,target-pop);
  // Reposição por expectativa de vida (~22 dias); crescimento adicional pequeno.
  const renewal=pop/22, growth=Math.min(deficit*.025,pop*.035+1);
  const birthsPerDay=Math.min(18,Math.max(4,renewal+growth))*(winter?.8:1);
  const interval=DAY/birthsPerDay;
  const nurseryReserve=Math.max(3,Math.ceil(Math.min(pop,target)*.045));
  return {target,interval,nurseryReserve};
}
const NAMES = ['Ana', 'Bia', 'Cacau', 'Duda', 'Iara', 'Jaci', 'Lua', 'Mel', 'Nina', 'Pipoca', 'Rosa', 'Tainá', 'Uiara', 'Zuzu', 'Açaí', 'Jabuticaba',
  'Pitanga', 'Caju', 'Amora', 'Juçara', 'Ipê', 'Jandaia', 'Moema', 'Potira', 'Araci', 'Yara', 'Jurema', 'Iracema', 'Cecília', 'Clarice', 'Rita', 'Gal',
  'Elis', 'Marisa', 'Bebel', 'Dalva', 'Guta', 'Lia', 'Nanda', 'Teca', 'Cora', 'Dora', 'Fafá', 'Kika', 'Lili', 'Maju', 'Nara', 'Quitéria', 'Sol', 'Vivi'];

// Identidade persistente por colônia. O contador nunca retrocede quando uma operária morre.
const ANT_NAME_SUFFIX=['Aurora','Brisa','Canela','Serena','Estrela','Flor','Luz','Coral','Jade','Âmbar','Pérola','Safira','Íris','Acácia','Magnólia','Dália','Violeta','Azaleia','Camélia','Mimosa','Lavanda','Verbena','Alecrim','Hortelã','Sálvia','Erva-doce','Baunilha','Avelã','Castanha','Pimenta','Cereja','Ameixa','Framboesa','Romã','Manga','Graviola','Maracujá','Goiaba','Tamarindo','Carambola','Araçá','Ingá','Pequi','Buriti','Bromélia','Orquídea','Jasmim','Marfim','Neblina','Chuva','Orvalho','Primavera','Alvorada','Cascata','Maré','Serra','Vereda','Cerrado','Mata','Lagoa','Nuvem','Céu','Terra','Areia'];
const MALE_NAMES=['Bento','Caio','Davi','Elias','Felipe','Gael','Hugo','Ícaro','João','Léo','Miguel','Nicolas','Otávio','Pedro','Ravi','Samuel','Tomás','Vicente','Yuri','Zeca','Arthur','Bruno','Ciro','Daniel','Enzo','Heitor','Jorge','Lucas','Mateus','Noah','Raul','Theo'];
const usedAntNames=new Set();
const antNameKey=v=>String(v||'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').replace(/\s+/g,' ');
function nextAntName(male=false){
  let name,key;
  do{
    const serial=male?'maleNameSerial':'nameSerial',pool=male?MALE_NAMES:NAMES;
    const n=Number.isSafeInteger(colony[serial])&&colony[serial]>=0?colony[serial]:0;
    colony[serial]=n+1;
    const first=pool[n%pool.length];
    const group=Math.floor(n/pool.length);
    name=group===0?first:first+' '+ANT_NAME_SUFFIX[(group-1)%ANT_NAME_SUFFIX.length];
    const generation=Math.floor(Math.max(0,group-1)/ANT_NAME_SUFFIX.length);
    if(generation>0)name+=' '+ANT_NAME_SUFFIX[(generation-1)%ANT_NAME_SUFFIX.length];
    if(generation>ANT_NAME_SUFFIX.length)name+=' '+Math.floor((generation-1)/ANT_NAME_SUFFIX.length+1);
    key=antNameKey(name);
  }while(usedAntNames.has(key));
  usedAntNames.add(key);return name;
}
function restoreAntNames(legacy){
  usedAntNames.clear();
  // Preserva a primeira ocorrência de cada nome, sem roubar nomes de outras operárias.
  for(const a of ants){const k=antNameKey(a.name);if(k)usedAntNames.add(k);}
  if(legacy)colony.nameSerial=NAMES.length; // não reutiliza os nomes simples dos saves antigos
  const seen=new Set();
  for(const a of ants){const k=antNameKey(a.name);if(!k||seen.has(k))a.name=nextAntName();seen.add(antNameKey(a.name));}
}
const JOBS = {
  forage: { name: 'Cortadeira', verb: 'Coletando folhas' },
  dig: { name: 'Escavadeira', verb: 'Cavando túneis' },
  garden: { name: 'Jardineira', verb: 'Cuidando do fungo' },
  nurse: { name: 'Babá', verb: 'Cuidando da cria' },
  guard: { name: 'Soldado', verb: 'Vigiando a entrada' },
  idle: { name: 'Generalista', verb: 'Explorando o formigueiro' },
  queen: { name: 'Rainha', verb: 'Pondo ovos' },
};

const colony = {};
let ants = [], brood = [], invaders = [], plants = [], piles = [], fx = [], birds = [], carcasses = [];
let queen = null, nextId = 1, ecoFoes = [], reproductives=[];
const nestTraffic = new Uint16Array(NCELL);
// Índice espacial de quatro vagas por célula, atualizado em intervalos curtos.
const SLOT_W=GW*2,SLOT_H=GH*2,SLOT_N=SLOT_W*SLOT_H,SLOT_SIZE=CS/2;
const slotCount=new Uint16Array(SLOT_N),slotReserved=new Uint16Array(SLOT_N);
const slotX=new Float32Array(SLOT_N),slotY=new Float32Array(SLOT_N);
let slotTouched=[],reserveTouched=[],crowdAt=0,foodSlots=new WeakMap();
function positionSlot(x,y){
  const sx=Math.floor(x/SLOT_SIZE),sy=Math.floor(y/SLOT_SIZE);
  return sx>=0&&sx<SLOT_W&&sy>=0&&sy<SLOT_H?sy*SLOT_W+sx:-1;
}
function resetCrowding(){
  slotCount.fill(0);slotReserved.fill(0);slotX.fill(0);slotY.fill(0);
  slotTouched=[];reserveTouched=[];crowdAt=0;foodSlots=new WeakMap();
}
function reservePosition(x,y){
  const k=positionSlot(x,y);if(k<0)return;
  if(!slotReserved[k])reserveTouched.push(k);
  slotReserved[k]++;
}
function refreshCrowding(){
  if(colony.time<crowdAt)return;
  crowdAt=colony.time+.10;
  for(const k of slotTouched){slotCount[k]=0;slotX[k]=0;slotY[k]=0;}
  for(const k of reserveTouched)slotReserved[k]=0;
  slotTouched.length=0;reserveTouched.length=0;
  for(const a of ants){
    a.crowdSlot=-1;
    const st=a.state;if(a.dead||a.reserveHidden||a.wings||st==='landing'||st==='climb'||st==='down'||st==='cut')continue;
    const k=positionSlot(a.x,a.y);if(k<0)continue;
    a.crowdSlot=k;a.crowdX=a.x;a.crowdY=a.y;
    if(!slotCount[k])slotTouched.push(k);
    slotCount[k]++;slotX[k]+=a.x;slotY[k]+=a.y;
    if(a.wp)reservePosition(a.wx,a.wy);
  }
}
function chooseLocalSlot(a,j,spread){
  const x=cx(j)*CS+CS/2,y=cy(j)*CS+CS/2;
  const start=(a.id+j)&3;let best=Infinity,px=x,py=y;
  for(let n=0;n<4;n++){
    const q=(start+n)&3,xx=x+(q&1?spread:-spread),yy=y+(q&2?spread:-spread);
    const k=positionSlot(xx,yy);if(k<0)continue;
    const score=slotCount[k]*2+slotReserved[k]*1.4+Math.hypot(xx-a.x,yy-a.y)*.025+n*.12;
    if(score<best){best=score;px=xx;py=yy;}
  }
  reservePosition(px,py);a.wx=px;a.wy=py;
}
function localSeparation(a,dt){
  if(a.socialActivity||a.dead||a.webTrap||a.reserveHidden||a.caste==='queen'||a.hitchHost||a.royalVisit||a.restVisit?.arrived||a.brain?.microRestUntil>colony.time||a.alarmT>0||a.playerCall||a.chore||a.state==='dig'||a.state==='fetch'||a.state==='feed'||a.wings)return;
  const ci=cellAt(a.x,a.y);
  if(ci<0||ci>=NCELL||!world.walk[ci]||a.state==='climb'||a.state==='down'||a.state==='cut')return;
  // Amostra nove subcélulas; nunca compara toda a população entre si.
  if(colony.time>=(a.sepAt||0)){
    a.sepAt=colony.time+.10+(a.id%5)*.012;
    const k=positionSlot(a.x,a.y);if(k<0)return;
    const sx=k%SLOT_W,sy=Math.floor(k/SLOT_W);let fx=0,fy=0;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      const xx=sx+dx,yy=sy+dy;if(xx<0||xx>=SLOT_W||yy<0||yy>=SLOT_H)continue;
      const q=yy*SLOT_W+xx,self=q===a.crowdSlot,n=slotCount[q]-Number(self);if(n<=0)continue;
      const cell=Math.floor(yy/2)*GW+Math.floor(xx/2);
      if(world.cell[cell]!==world.cell[ci]||!world.walk[cell])continue;
      if(cell!==ci&&cx(cell)!==cx(ci)&&cy(cell)!==cy(ci)&&isSolidT(world.cell[cy(ci)*GW+cx(cell)])&&isSolidT(world.cell[cy(cell)*GW+cx(ci)]))continue;
      let vx=a.x-(slotX[q]-(self?a.crowdX:0))/n,vy=a.y-(slotY[q]-(self?a.crowdY:0))/n,d=Math.hypot(vx,vy);
      if(d<.15){const angle=(a.id*2.399963)%TAU;vx=Math.cos(angle);vy=Math.sin(angle);d=1;}
      const radius=4.5+a.s*1.3;if(d>=radius)continue;
      // Etiqueta de tráfego: quem carrega tem preferência; formigas sem carga dão passagem.
      const strength=(1-d/radius)*Math.min(3,n)*(a.carry?.55:1.3);fx+=vx/d*strength;fy+=vy/d*strength;
    }
    if(a.moving&&a.wp){const dx=a.wx-a.x,dy=a.wy-a.y,d=Math.hypot(dx,dy);
      if(d>.2){const ux=dx/d,uy=dy/d,dot=fx*ux+fy*uy;fx-=dot*ux*.85;fy-=dot*uy*.85;}}
    const mag=Math.hypot(fx,fy),limit=mag>0?Math.min(1,1.6/mag):0;
    a.sepX=fx*limit;a.sepY=fy*limit;
  }
  const cx0=cx(ci)*CS,cy0=cy(ci)*CS,x=a.x+(a.sepX||0)*dt*2.4,y=a.y+(a.sepY||0)*dt*2.4;
  // Deslocamento sempre limitado à célula física, sem atravessar paredes.
  if(x>cx0+.5&&x<cx0+CS-.5)a.x=x;
  if(y>cy0+.5&&y<cy0+CS-.5)a.y=y;
}
function interiorScore(i,type=null){
  if(i<0||i>=NCELL||world.cell[i]!==DUG||!world.walk[i])return 0;
  const x=cx(i),y=cy(i);if(x<1||x>=GW-1||y<1||y>=GH-1)return 0;
  let n=0;
  for(const d of [-1,1,-GW,GW])if(world.cell[i+d]===DUG&&world.walk[i+d]&&(type===null||world.room[i+d]===type))n++;
  return n;
}
let roomWorkCache=null;
function roomWorkTargets(c){
  if(!roomWorkCache||roomWorkCache.owner!==colony||roomWorkCache.ver!==world.fieldsVer)roomWorkCache={owner:colony,ver:world.fieldsVer,rooms:new WeakMap()};
  if(roomWorkCache.rooms.has(c))return roomWorkCache.rooms.get(c);
  const sectors=new Map();
  for(const i of c.cells){
    if(world.cell[i]!==DUG||!world.walk[i]||world.water[i]>.25)continue;
    const depth=interiorScore(i,c.type);if(depth<3)continue;
    const x=cx(i),y=cy(i),key=Math.floor(x/5)+GW*Math.floor(y/5);
    const score=depth*10-Math.abs(x%5-2)-Math.abs(y%5-2);
    const old=sectors.get(key);if(!old||score>old.score)sectors.set(key,{i,score});
  }
  const all=[...sectors.values()].map(p=>p.i);
  const targets=all.length<=20?all:Array.from({length:20},(_,k)=>all[Math.round(k*(all.length-1)/19)]);
  roomWorkCache.rooms.set(c,targets);return targets;
}
// A viagem longa usa o mapa da câmara. Só depois de entrar é preciso
// localizar uma vaga. Este mapa de trabalho dura uma chamada a follow e
// toca apenas as células da sala, mesmo com milhares de operárias.
const localDistance=new Uint16Array(NCELL).fill(UNREACH), localQueue=new Int32Array(NCELL);
let localCount=0;
function roomDistance(c,target) {
  for(let k=0;k<localCount;k++) localDistance[localQueue[k]]=UNREACH;
  localCount=0;
  if(world.chamberAt[target]!==c.id || !world.walk[target])return localDistance;
  localQueue[localCount++]=target;
  localDistance[target]=0;
  for(let head=0;head<localCount;head++){
    const i=localQueue[head],next=localDistance[i]+1;
    let mask=navMask(i);
    while(mask){
      const bit=mask&-mask,j=i+navOffsets[31-Math.clz32(bit)];mask^=bit;
      if(world.chamberAt[j]!==c.id || localDistance[j]!==UNREACH)continue;
      localQueue[localCount++]=j;localDistance[j]=next;
    }
  }
  return localDistance;
}
function spreadRoomWork(a,dt,type){
  const i=a.ci,c=world.chambers[world.chamberAt[i]];
  if(world.cell[i]!==DUG||world.room[i]!==type||!c){a.workSpread=null;return true;}
  const key=a.job+':'+a.state+':'+type;
  let w=a.workSpread;
  if(w&&w.key===key&&w.chamber===c&&w.until>colony.time&&world.walk[w.target]&&world.water[w.target]<=.25&&world.chamberAt[w.target]===c.id){
    if(i===w.target){a.workSpread=null;return true;}
    const f=roomDistance(c,w.target),r=follow(a,dt,f,.88);
    if(r===0)return false;
    a.workSpread=null;return true;
  }
  // Expired routes fall back to productive work instead of endlessly relocating.
  if(w&&w.key===key){a.workSpread=null;return true;}
  a.workSpread=null;
  const count=nestTraffic[i]||0,depth=interiorScore(i,type);
  if(depth===4&&count<=1)return true;
  const load=populationIndex().workLoad;
  let best=-1,bestScore=Infinity;
  for(const j of roomWorkTargets(c)){
    if(j===i||!world.walk[j]||world.water[j]>.25)continue;
    const d=Math.abs(cx(j)-cx(i))+Math.abs(cy(j)-cy(i));if(d>24)continue;
    const k=2*cy(j)*SLOT_W+2*cx(j);
    const reserved=slotReserved[k]+slotReserved[k+1]+slotReserved[k+SLOT_W]+slotReserved[k+SLOT_W+1];
    const score=(nestTraffic[j]||0)*4+(load.get(j)||0)*3+Math.min(8,reserved)*.6+d*.19+(4-interiorScore(j,type))*2+Math.random()*1.5;
    if(score<bestScore){bestScore=score;best=j;}
  }
  if(best<0||(depth>=3&&bestScore>count*4+(4-depth)*3+2))return true;
  const f=roomDistance(c,best);if(f[i]===UNREACH||f[i]>32)return true;
  load.set(best,(load.get(best)||0)+1);
  a.workSpread={key,chamber:c,target:best,until:colony.time+Math.max(12,f[i]*CS/Math.max(5,a.spd)*2+5)};
  a.wp=false;a.pause=0;const r=follow(a,dt,f,.88);if(r!==0){a.workSpread=null;return true;}return false;
}
function followRoomWork(a,dt,c,f,type){
  if(!validChamber(c)||c.type!==type||f!==c.field)return follow(a,dt,f);
  if(world.chamberAt[a.ci]!==c.id){
    if(a.workSpread){a.workSpread=null;a.wp=false;}
    const result=follow(a,dt,f);
    if(result!==1 || world.chamberAt[a.ci]!==c.id)return result;
  }
  return spreadRoomWork(a,dt,type)?1:0;
}
// Vagas por recurso, com liberação automática quando o alvo muda ou a coleta termina.
function foodSlot(a,item,limit){
  let slots=foodSlots.get(item);if(!slots){slots=[];foodSlots.set(item,slots);}
  const owns=b=>b&&!b.dead&&b.job==='forage'&&((b.leaf===item&&['walk','climb','cut','down'].includes(b.state))||(b.carc===item&&['walk','nibble','carcShelter'].includes(b.state))||(b.pile===item&&b.state==='walk'));
  for(let k=0;k<slots.length;k++)if(!owns(slots[k]))slots[k]=null;
  const existing=slots.indexOf(a);if(existing>=0&&existing<limit)return existing;
  for(let k=0;k<limit;k++)if(!slots[k]){slots[k]=a;return k;}
  return -1;
}
function approachFoodSlot(a,item,limit,dt){
  const k=foodSlot(a,item,limit);if(k<0){a.moving=false;return false;}
  if(a.foodApproach===item)return true;
  a.foodApproach=item;
  const j=a.ci,center=cx(j)*CS+CS/2;
  a.nci=j;a.wp=true;a.wx=center+(k-(limit-1)/2)*Math.min(2.5,5/Math.max(1,limit-1));
  a.wy=antFloorY(j);stepMove(a,dt*.2);return false;
}
const occ = new Int32Array(NCELL);  // id da última formiga em cada célula (encontros)
const trail = new Float32Array(GW);  // feromônio de trilha na superfície

// Cognição individual leve: cada operária tem traços, memória e necessidades.
const SWARM_JOBS=['forage','dig','garden','nurse','idle'];
const swarmFood=new Int16Array(NCELL),swarmFoodUntil=new Float32Array(NCELL),swarmDangerUntil=new Float32Array(NCELL);
const swarmVisits=new Float32Array(Math.ceil(GW/12)*Math.ceil(GH/9));
function resetSwarm(){swarmFood.fill(-1);swarmFoodUntil.fill(0);swarmDangerUntil.fill(0);swarmVisits.fill(0);swarmAssignCursor=0;}
let swarmAssignCursor=0;
function brainTrait(seed,salt){let v=Math.imul(seed^salt,0x45d9f3b);v=Math.imul(v^(v>>>16),0x45d9f3b);return ((v^(v>>>16))>>>0)/4294967296;}
function makeBrain(seed=Math.floor(Math.random()*2147483647)){
  return {seed,curiosity:brainTrait(seed,31),caution:brainTrait(seed,73),diligence:brainTrait(seed,151),sociability:brainTrait(seed,251),
    energy:1,hunger:0,hydration:.85,hygiene:.9,food:-1,foodUntil:0,foodOwn:false,last1:-1,last2:-1,danger:-1,dangerUntil:0,next:colony.time+rr(.1,2.4),last:colony.time,switchAt:0,experience:[0,0,0,0]};
}
function brainOf(a){return a.brain||(a.brain=makeBrain());}
function packBrain(a){const b=brainOf(a);return [b.seed,Math.round(b.energy*100),Math.round(b.hunger*100),b.food,Math.max(0,Math.round(b.foodUntil-colony.time)),b.last1,b.last2,b.foodOwn?1:0,b.danger,Math.max(0,Math.round(b.dangerUntil-colony.time)),Math.round((b.hydration??.85)*100),Math.round((b.hygiene??.9)*100),...(b.experience||[0,0,0,0])];}
function restoreBrain(a,data,off=0,mapI=i=>i){
  if(!Array.isArray(data)||!Number.isInteger(data[0])||data[0]<0||data[0]>2147483647)return;
  const b=a.brain=makeBrain(data[0]);
  const unit=(v,fallback)=>Number.isFinite(v)?clamp(v/100,0,1):fallback;
  if(a.caste==='min'||a.caste==='med')a.s=({min:.95,med:1.25}[a.caste])*(.94+brainTrait(b.seed,417)*.12);
  b.experience=Array.from({length:4},(_,i)=>Number.isFinite(data[12+i])?clamp(Math.floor(data[12+i]),0,100):0);
  b.energy=unit(data[1],1);b.hunger=unit(data[2],0);b.hydration=unit(data[10],.85);b.hygiene=unit(data[11],.9);
  if(Number.isInteger(data[3])&&data[3]>=0&&data[3]+off>0&&data[3]+off<GW-1&&Number.isFinite(data[4])&&data[4]>0){b.food=data[3]+off;b.foodUntil=colony.time+clamp(data[4],0,DAY*2);b.foodOwn=data[7]===1;}
  const cell=v=>Number.isInteger(v)&&v>=0?mapI(v):-1;
  b.last1=cell(data[5]);b.last2=cell(data[6]);
  if(b.last1<0||b.last1>=NCELL)b.last1=-1;if(b.last2<0||b.last2>=NCELL)b.last2=-1;
  const danger=cell(data[8]);if(danger>=0&&danger<NCELL&&Number.isFinite(data[9])&&data[9]>0){b.danger=danger;b.dangerUntil=colony.time+clamp(data[9],0,90);}
}
const EXPERIENCE_JOBS=['forage','dig','garden','nurse'];
function gainExperience(a,job=a.job){
  const i=EXPERIENCE_JOBS.indexOf(job);if(i<0||a.dead||a.caste==='queen')return;
  const b=brainOf(a),old=b.experience[i]||0;
  b.experience[i]=Math.min(100,old+(typeof COLONY_JOURNEY!=='undefined'?COLONY_JOURNEY.bonus('xp'):1));
  if(old<20&&b.experience[i]>=20){recordEcoAchievement('experiencedWorkers');unlockFact('experiencia_individual',false);}
}
function jobExperience(a,job=a.job){const i=EXPERIENCE_JOBS.indexOf(job);return i<0?0:(brainOf(a).experience[i]||0);}
function brainProfile(a){
  if(a.caste==='queen')return 'Rainha';if(a.caste==='sol')return 'Defensora';
  const b=brainOf(a);
  const max=Math.max(b.curiosity,b.caution,b.diligence,b.sociability);return max===b.curiosity?'Exploradora':max===b.caution?'Cautelosa':max===b.sociability?'Comunicativa':'Dedicada';
}
function localSignals(a){
  const b=brainOf(a),i=a.ci,now=colony.time,x=cx(i),y=cy(i);
  if(i<0||i>=NCELL)return;
  // Um retorno bem-sucedido deixa informação apenas nas células atravessadas.
  if(a.job==='forage'&&['leaf','petal','morsel'].includes(a.carry)&&Number.isInteger(a.tx)&&a.tx>0&&a.tx<GW-1){
    b.food=a.tx;b.foodUntil=now+DAY*1.4;b.foodOwn=true;
    swarmFood[i]=b.food;swarmFoodUntil[i]=now+DAY*.55;
  }
  if(a.alarmT>0&&world.fields.inv[i]<10&&(invaders.length||ecoFoes.length))swarmDangerUntil[i]=now+18;
  // Leitura local, sem varrer o mundo ou atravessar terra sólida.
  let known=0,food=-1,risk=0;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    if(Math.abs(dx)+Math.abs(dy)>1||x+dx<0||x+dx>=GW||y+dy<0||y+dy>=GH)continue;
    const j=i+dy*GW+dx;if(!world.walk[j])continue;
    if(swarmFoodUntil[j]>now&&swarmFoodUntil[j]>known){known=swarmFoodUntil[j];food=swarmFood[j];}
    risk=Math.max(risk,swarmDangerUntil[j]-now);
  }
  if(food>=0&&(!b.foodOwn||b.foodUntil<now)&&known>b.foodUntil){b.food=food;b.foodUntil=known;b.foodOwn=false;}
  if(b.foodUntil<=now){b.food=-1;b.foodOwn=false;}
  b.risk=risk;
  if(risk>0||a.fearT>0){b.danger=i;b.dangerUntil=now+90;}
  else if(b.dangerUntil<=now)b.danger=-1;
}
// Escalona apenas escolhas caras, nunca deslocamento, metabolismo ou combate.
// Fases determinísticas por identidade evitam uma fila sincronizada depois de carregar o save.
function decisionReady(a,kind,period){
  const urgent=colony.founding||a.caste==='queen'||a.caste==='sol'||a.carry||a.alarmT>0||a.fearT>0||a.playerCall||a.chore||colony.alarm>0||colony.starveT>0||(kind==='nurse'&&world.wet)||(kind==='forage'&&priorityFood&&colony.time<priorityFoodUntil);
  if(urgent||ants.length<100){a.decisionKind=null;return true;}
  const now=colony.time;
  if(a.decisionKind!==kind||a.decisionJob!==a.job||!Number.isFinite(a.decisionAt)){
    // Uma janela de até 300 ms de tempo simulado; não acumula atrasos.
    const slots=Math.max(1,Math.round(period/.025)),phase=((Math.imul(a.id,37)>>>0)%slots);
    a.decisionKind=kind;a.decisionJob=a.job;
    a.decisionAt=now+phase*.025;
  }
  if(now+1e-7<a.decisionAt)return false;
  a.decisionKind=null;
  return true;
}
function thinkAnt(a){
  const b=brainOf(a),now=colony.time;if(now<b.next)return;
  const dt=clamp(now-b.last,0,6);b.last=now;b.next=now+rr(1.2,2.8);
  const rest=a.restVisit?.arrived||b.microRestUntil>now,work=a.moving||a.carry||a.chew;
  b.energy=clamp(b.energy+dt*(rest?.045:work?-(.0018+.001*b.diligence):.003),.15,1);
  // A fome é um estímulo de comportamento; o consumo coletivo permanece o original.
  const fed=world.room[a.ci]===ROOM_GARDEN&&world.fungus[a.ci]>.04;
  b.hunger=clamp(b.hunger+dt*(fed?-.07:.0025),0,1);
  if(a.caste!=='queen'){
    const sap=a.state==='cut'&&a.leaf?.hp>0,humid=!onSurface(a)&&colony.moist>55;
    b.hydration=clamp(b.hydration+dt*(sap?.045:fed?.025:humid?.006:-(.0015+(colony.moist<25?.002:0))),0,1);
    b.hygiene=clamp(b.hygiene+dt*(fed?.006:a.carry==='waste'?-.004:-.0007),0,1);
    if(sap&&b.hydration<.95&&now>(b.sapAt||0)){b.sapAt=now+20;recordEcoAchievement('sapDrinks');unlockFact('seiva_vegetal',false);}
  }
  localSignals(a);
  if(!a.socialActivity&&a.job==='idle'&&b.energy<.55&&!a.carry&&!a.playerCall&&!a.chore&&!a.task&&!a.restVisit&&!a.alarmT&&!a.fearT&&!colony.alarm&&!colony.starveT&&restCell(a.ci)&&restCenter(a.ci)&&(nestTraffic[a.ci]||0)<3&&now>(b.microRestAt||0)&&Math.random()<.25){b.microRestUntil=now+rr(3,7);b.microRestAt=now+rr(18,32);a.wp=false;}
}
function swarmJobScore(a,k,deficit){
  const b=brainOf(a),i=a.ci,fields=world.fields;
  const reachable=k==='dig'?fields.dig[i]!==UNREACH:k==='garden'?fields.r2[i]!==UNREACH:k==='nurse'?fields.r3[i]!==UNREACH||fields.r1[i]!==UNREACH:k==='forage'?fields.out[i]!==UNREACH:true;
  if(!reachable)return -Infinity;
  const small=a.caste==='min';
  const skill=k==='forage'?(small?.52:1)+b.curiosity*.65+b.hunger*.18:k==='dig'?(small?.48:1)+b.diligence*.55:k==='garden'?(small?1:.65)+b.diligence*.4+b.hunger*.30:k==='nurse'?(small?1:.65)+b.caution*.35+b.sociability*.35:k==='idle'?(.55+b.curiosity*.85+(1-b.energy)*.5):0;
  const distance=k==='dig'?fields.dig[i]:k==='garden'?fields.r2[i]:k==='nurse'?Math.min(fields.r1[i],fields.r3[i]):k==='forage'?fields.out[i]:0;
  const age=clamp(a.age/Math.max(1,a.life),0,1),bias=k==='nurse'||k==='garden'?(1-age)*.3:k==='forage'?age*.33:k==='dig'?.13:0;
  return skill+bias+jobExperience(a,k)*.004+Math.min(1,deficit)*.7-Math.min(100,distance)*.004+(k===a.job?.25:0)+Math.random()*.15;
}
function rememberPatrol(a,cell){const b=brainOf(a);if(b.last1!==cell){b.last2=b.last1;b.last1=cell;}swarmVisits[patrolSector(cell)]=colony.time;}
function patrolMemoryScore(a,p){
  const b=brainOf(a),last=swarmVisits[p.sector];
  const repeat=(b.last1>=0&&patrolSector(b.last1)===p.sector?16:0)+(b.last2>=0&&patrolSector(b.last2)===p.sector?9:0);
  return Math.min(18,Math.max(0,colony.time-last)/7)*(0.5+b.curiosity)-repeat-Math.max(0,swarmDangerUntil[p.i]-colony.time)*b.caution*.8;
}
function resetColony() {
  observePlanCache=null;winterForagers.clear();usedAntNames.clear();colonyBodies.length=0;newbornVisits.length=0;trailDebris.length=0;socialScanAt=0;socialCursor=0;
  for (const k of Object.keys(colony)) delete colony[k];   // nada de uma colônia vaza para outra
  Object.assign(colony, {
    lifeBalanceVersion:2,nameSerial:0,maleNameSerial:0,reproNext:0,reproFlight:false,
    time: DAY * 0.3, moist: 62, leaves: 0, leafCulture: [], waste: 0, trash: 0, reserve: 0,
    rain: 0, rainTarget: 0, rainLeft: 0, nextRain: DAY * 1.6, nextRaid: DAY * 4.2, nextBird: DAY * 1.2,
    raid: null, starveT: 0, born: 0, deaths: 0, lostBrood: 0, revoadas: 0, raidsWon: 0, birdsScared: 0,
    weights: { forage: 2, dig: 2, garden: 2, nurse: 2 },
    founding: false, foundStep: 0, layT: 0, assignT: 0, fieldT: 0, waterT: 0, invT: 0,
    found: [], goalsDone: [], treasures: 0, leafPileT: 0, plantT: 0, waterToolT: 0, alarm: 0,
    recoveryT: 0, recoveryCount: 0, nextDiaryT: 0,
  });
  ants = []; brood = []; invaders = []; piles = []; fx = []; birds = []; carcasses = []; queen = null; nextId = 1;reproductives=[];
  trail.fill(0); occ.fill(0); nestTraffic.fill(0); resetCrowding(); resetSwarm(); ecoFoes = []; patrolCache=null; exitCache=null; travelFields.clear(); travelVersion=-1;regionVersion=-1;popIndex=null;gardenIndex=null;fungusSnapshot=null;broodQueue=null; priorityFood=null;priorityFoodUntil=0;carcassDispatchAt=0;requestedPiles.clear();
  if (typeof ECO !== 'undefined') ECO.reset();
}

// ---------- criação ----------
function newAnt(caste, x, y, named=caste==='queen') {
  const s = { min: 0.95, med: 1.25, sol: 1.7, queen: 2.2 }[caste];
  const a = {
    id: nextId++, caste, s, job: caste === 'sol' ? 'guard' : caste === 'queen' ? 'queen' : 'idle',
    x, y, h: rr(-3, 3), ci: cellAt(x, y), nci: 0, wx: x, wy: y, wp: false,
    state: 'start', t: 0, carry: null, gait: rr(0, 6), moving: false, hp: { min: 2, med: 2.5, sol: 7, queen: 40 }[caste],
    age: 0, life: DAY * rr(18, 26) * (caste === 'sol' ? 1.4 : 1), name: named?nextAntName():'Correição '+(nextId-1),
    spd: ({ min: 17, med: 24, sol: 18, queen: 9 }[caste]) * rr(0.9, 1.12),
    pause: 0, target: -1, tx: 0, plant: null, leaf: null, leafCol: null, pt: 0, alarmT: 0,
    // Mesma disposição dos campos frequentes, independentemente da tarefa.
    brain:null, crowdSlot:-1, crowdX:0, crowdY:0, chew:false, turning:false, tap:false, headOffset:0,
    sepAt:0, sepX:0, sepY:0, lastStepAt:-Infinity, laneAt:0, escapeCheckAt:0, wdAt:0,
    decisionKind:null, decisionJob:null, decisionAt:0, wanderPrev:null, fearT:0,
    exitCol:null, dest:null, workSpread:null, foodApproach:null, carc:null, pile:null, lastFood:null,
    investigateTarget:null, investigateUntil:0, task:null, evacCheckAt:0, thermalCheckAt:0,
    patrolCell:null, patrolUntil:0, lastPatrolCell:null, patrolPauseUntil:0, bin:null, broodRoute:null,
    guardReserve:false, guardPath:null, reserveHidden:false, reserveCell:-1, postX:undefined,
    socialActivity:null, hitchHost:null, hitchRider:null, waterTrip:null, royalVisit:null,
    restVisit:null, playerCall:null, chore:null, rx:undefined, ry:undefined,
  };
  a.brain=makeBrain();
  if(caste==='min'||caste==='med')a.s*=.94+brainTrait(a.brain.seed,417)*.12;
  if (caste === 'queen') { a.life = DAY * 9999; }
  return a;
}
function spawnAntAtCell(caste, i, restoring=false) {
  const a = newAnt(caste, cx(i) * CS + CS / 2, cy(i) * CS + CS / 2,!restoring);
  a.ci = i; a.y = antFloorY(i); ants.push(a); return a;
}

// Reprodutivos não entram nas filas de trabalho nem na população de operárias.
function reproductiveAt(sex,i,name=null){
  const a=newAnt('med',cx(i)*CS+CS/2,antFloorY(i),false);
  a.caste=sex==='M'?'bitu':'ica';a.sex=sex;a.s=sex==='M'?1.35:2.05;
  a.name=name||nextAntName(sex==='M');a.job='reproductive';a.ci=i;a.y=antFloorY(i);
  a.spd=sex==='M'?18:12;a.life=DAY*8;a.state='maturing';a.readyAt=colony.time+rr(DAY*.22,DAY*.42);
  a.feedAt=colony.time+rr(5,15);a.h=rr(-Math.PI,Math.PI);a.wings=true;
  reproductives.push(a);return a;
}
function reproductiveHomes(){
  const safe=i=>world.cell[i]===DUG&&world.walk[i]&&world.water[i]<.3&&world.fields.out[i]!==UNREACH;
  const cells=(world.stats.nurseryCells||[]).filter(safe);
  return cells.length?cells:(world.stats.royalCells||[]).filter(safe);
}
function reproductiveSpot(home,placed){
  if(!home.length)return null;
  let best=null,bestScore=-Infinity;
  // Full scan only for small chambers, randomized bounded sample otherwise.
  const sample=home.length<=128?home:Array.from({length:128},()=>home[Math.floor(Math.random()*home.length)]);
  for(const i of sample){
    const depth=interiorScore(i,world.room[i]),x=cx(i)*CS+CS/2,y=cy(i)*CS+CS/2;
    let near=36;
    for(const a of placed)near=Math.min(near,Math.hypot(a.x-x,a.y-y));
    let ordinary=0;for(const b of brood){if(!b.dead&&!b.carried&&b.ci===i){ordinary++;if(ordinary>=3)break;}}
    const overlap=placed.some(a=>a.ci===i);
    const score=Math.min(near,27)*2.5+depth*5-ordinary*7-(overlap?80:0)-(nestTraffic[i]||0)*.4+Math.random()*9;
    if(score>bestScore){bestScore=score;best=i;}
  }
  return best;
}
function placeReproductivePupa(a,i){
  a.ci=i;a.x=cx(i)*CS+CS/2+rr(-1.8,1.8);a.y=cy(i)*CS+CS/2+rr(-1.8,1.8);a.wp=false;
  a.h=rr(-Math.PI,Math.PI);
}
function repairReproductiveLayout(){
  if(colony.reproOrganicV1)return;
  const home=reproductiveHomes();
  if(!home.length)return;
  const pupae=reproductives.filter(a=>a.state==='pupa');
  const placed=reproductives.filter(a=>a.state!=='pupa'&&a.state!=='flying');
  for(const a of pupae){
    const local=home.filter(i=>sameWalkRegion(a.ci,i));
    const i=reproductiveSpot(local,placed);
    if(i!==null)placeReproductivePupa(a,i);
    placed.push(a);
  }
  colony.reproOrganicV1=1;
}
function reproductiveReady(){return reproductives.length>0&&!colony.reproFlight&&reproductives.every(a=>a.state==='ready')&&reproductives.some(a=>a.sex==='M')&&reproductives.some(a=>a.sex==='F')&&exitOptions().length>0&&reproductives.every(a=>world.fields.out[a.ci]!==UNREACH);}
function reproductiveStep(dt){
  if(!colony.reproFlight&&!colony.founding&&ants.length>=120&&colony.goalsDone.includes('pop120')&&colony.time>=(colony.revoadaT||0)&&colony.time>=(colony.reproNext||0)&&!reproductives.length&&exitOptions().length){
    const home=reproductiveHomes();
    if(home.length&&fungusTotal()>2&&colony.starveT<=0){
      const n=Math.min(18,Math.max(4,Math.floor(ants.length/100)));
      for(let i=0;i<n;i++){const spot=reproductiveSpot(home,reproductives);const a=reproductiveAt(i%3===0?'F':'M',spot);placeReproductivePupa(a,spot);a.state='pupa';a.pupaAt=colony.time;a.hatchAt=colony.time+rr(20,35)+i*3;a.readyAt=a.hatchAt+rr(DAY*.22,DAY*.42);a.wings=false;}
      colony.reproOrganicV1=1;colony.reproNext=colony.time+DAY;ECO.log('Uma geração de içás e bitus começou a se preparar para a revoada.');
      toast('Içás e bitus estão se preparando para a próxima revoada.','good',5);saveSoon();
    }else colony.reproNext=colony.time+20;
  }
  for(const a of reproductives){
    a.age+=dt;a.moving=false;a.turning=false;
    if(a.state==='flying'){
      a.flightT+=dt;a.y-=dt*48;a.x+=Math.sin(a.flightT*3+a.id)*dt*26;
      a.h=-Math.PI/2+Math.sin(a.flightT*3+a.id)*.25;
      if(a.flightT>=6){a.departed=true;a.gone=true;}continue;
    }
    if(a.age>a.life){a.gone=true;a.cause='velhice';continue;}
    ensureWalkable(a);if(a.wp&&!world.walk[a.nci])a.wp=false;
    if(a.state==='pupa'){a.age=0;a.wp=false;if(colony.time>=a.hatchAt){a.state='emerging';a.emergeAt=colony.time;a.wings=true;sfx('birth');}continue;}
    if(a.state==='emerging'){a.wp=false;if(colony.time-a.emergeAt>=3){a.state='maturing';a.age=0;}continue;}
    const b=brainOf(a);
    if(colony.time>=a.feedAt){
      a.feedAt=colony.time+rr(14,22);
      const fed=colony.starveT<=0&&takeFungus(.012,a.ci);
      b.hunger=clamp(b.hunger+(fed?-.15:.12),0,1);
      b.hydration=clamp((b.hydration??.85)+(colony.moist>35?.04:-.07),0,1);
      b.energy=clamp(b.energy+(fed?.04:-.05),0,1);
    }
    if(a.state==='maturing'&&colony.time>=a.readyAt)a.state='ready';
    if(a.restVisit?.manual&&['maturing','ready'].includes(a.state)){thinkAnt(a);if(restAI(a,dt))continue;}
    if(a.state==='departing'){
      if(reachExit(a,dt)===1){a.wp=false;a.state='flying';a.flightT=0;}
      continue;
    }
    // Permanecem em câmaras; não recebem ordens de coleta, escavação ou combate.
    if(a.wp||colony.time>=(a.strollAt||0)){
      if(!a.wp){a.strollAt=colony.time+rr(2.5,6);a.pause=0;}
      const room=world.room[a.ci];
      if(world.cell[a.ci]===DUG&&room)wander(a,dt,room);
    }
    if(a.age>a.life){a.gone=true;a.cause='velhice';}
  }
  if(reproductives.some(a=>a.gone)){
    reproductives=reproductives.filter(a=>!a.gone);
    if(!reproductives.length&&colony.reproFlight){colony.reproFlight=false;saveSoon();}
  }
}
function releaseReproductives(){
  if(!reproductiveReady())return false;
  colony.reproFlight=true;
  for(const a of reproductives){if(a.restVisit)endRest(a);a.state='departing';a.wp=false;a.exitCol=null;a.pause=0;}
  return true;
}
function saveReproductives(){
  return reproductives.map(a=>[a.sex,a.name,a.ci,a.age,a.readyAt,a.state,a.h,packBrain(a),a.x,a.y,a.flightT||0,a.hatchAt||0,a.emergeAt||0,a.pupaAt||0,a.careAt||0,a.manualPupaCare?1:0]);
}
function loadReproductives(rows,mapI,off){
  if(!Array.isArray(rows))return;
  for(const row of rows.slice(0,18)){
    if(!Array.isArray(row)||!['M','F'].includes(row[0])||!Number.isInteger(row[2]))continue;
    const i=mapI(row[2]);if(i<0||i>=NCELL||!world.walk[i])continue;
    const key=typeof row[1]==='string'&&row[1].length<=120?antNameKey(row[1]):'',name=key&&!usedAntNames.has(key)?row[1]:nextAntName(row[0]==='M');
    usedAntNames.add(antNameKey(name));const a=reproductiveAt(row[0],i,name);
    a.age=clamp(Number(row[3])||0,0,DAY*8);a.readyAt=Number.isFinite(row[4])?row[4]:colony.time+DAY*.25;
    a.state=['pupa','emerging','maturing','ready','departing','flying'].includes(row[5])?row[5]:'maturing';a.hatchAt=Number.isFinite(row[11])?row[11]:colony.time+25;a.emergeAt=Number.isFinite(row[12])?row[12]:colony.time;a.pupaAt=Number.isFinite(row[13])?row[13]:Math.min(colony.time,a.hatchAt-35);a.careAt=Number.isFinite(row[14])?row[14]:0;a.manualPupaCare=row[15]===1;a.wings=a.state!=='pupa';if(Number.isFinite(row[6]))a.h=row[6];restoreBrain(a,row[7],off,mapI);
    if(a.state==='flying'){a.x=clamp((Number(row[8])||a.x)+off*CS,0,WW);a.y=clamp(Number(row[9])||a.y,-600,WH);a.flightT=clamp(Number(row[10])||0,0,6);}
    else if(['pupa','emerging'].includes(a.state)&&Number.isFinite(row[8])&&Number.isFinite(row[9])){const px=row[8]+off*CS,py=row[9];if(cellAt(px,py)===a.ci){a.x=px;a.y=py;}}
  }
  colony.reproFlight=reproductives.some(a=>a.state==='departing'||a.state==='flying');
}
// ---------- movimento ----------
function antFloorY(i) {
  const y = cy(i), c = world.cell[i];
  if (c === AIR) return y * CS + CS - 2.5;
  const b = world.cell[i + GW];
  return y * CS + CS / 2 + (b !== DUG && b !== AIR ? 1.8 : 0);
}
let observePlanCache=null;
const winterForagers=new Set();
function winterCrewLimit(pop){return Math.min(12,Math.max(1,Math.ceil(pop*.02)));}
function observationPolicy(input){
  const {pop,food,stock,broodCount,winter,season,frac,rain,cold,daylight,space,garden}=input;
  const shelter=winter||season==='inverno';
  const reserve=food+stock*1.5,critical=reserve<Math.max(2,pop*.22),low=reserve<Math.max(4,pop*.65);
  // Emergência pelo consumo real de inverno, não pela porcentagem de ocupação do jardim.
  const winterNeed=Math.max(1,pop*.0015*DAY*(pop>400?Math.max(.5,Math.sqrt(400/pop)):1)*.52*1.15);
  const winterReserve=reserve+Math.max(0,Number(input.nutritive)||0)/2;
  const winterEmergency=winterReserve<winterNeed*1.2;
  const winterSafe=rain<.30&&cold<.4&&daylight>.55&&!input.hail;
  const safe=rain<.35&&cold<.72;
  // Jardim cheio (fungo por célula) e estoque de folhas sobrando: menos coleta e menos jardineiras ociosas.
  const fill=food/Math.max(1,garden),saturated=fill>.88&&!low,surplus=stock>Math.max(12,pop*.15);
  const forage=shelter?(winterEmergency&&winterSafe?1:0):!safe?0:critical?4:saturated&&surplus?1:low||season==='outono'||season==='verao'&&frac>.7?3:2;
  // Berçário proporcional à cria: antes havia 3–4 vezes mais babás que larvas, a maioria parada.
  const broodRatio=broodCount/Math.max(1,pop);
  const nurse=broodCount<=0?1:broodRatio>.28?3:broodRatio>.12?2:1;
  const gardenW=low||winter?4:saturated?(surplus?2:1):stock>3?3:2;
  return {forage,dig:shelter?0:space<pop*.8||garden<pop*.55?3:1,garden:gardenW,nurse,winterShelter:shelter};
}
function observationTaskPlan(){
  if(observePlanCache&&observePlanCache.time===colony.time&&observePlanCache.ants===ants)return observePlanCache.weights;
  const si=ECO.seasonInfo(),weights=observationPolicy({pop:ants.length,food:fungusTotal(),stock:(colony.leaves||0)+(colony.leafCulture||[]).reduce((n,b)=>n+(Number(b[1])||0)/2.4,0),broodCount:brood.length,nutritive:colony.reserve,hail:colony.hailT,winter:si.mix('winter')>.6,season:si.season.id,frac:si.frac,rain:colony.rain||0,cold:colony.coldOut||0,daylight:dayFactor(),space:world.stats.dug,garden:world.stats.gardenCells.length});
  observePlanCache={time:colony.time,ants,weights};return weights;
}
function observationForagePriority(){return observationTaskPlan().forage;}
function effectiveTaskWeights(){return colony.observationMode===true?observationTaskPlan():colony.weights;}
// Consultada por formiga e por passo: guarda o resultado enquanto o tempo da colônia não muda.
let extClosedCache={t:-1,obs:null,w:null,v:false};
function exteriorClosed(){const obs=colony.observationMode===true,w=colony.weights?.forage,c=extClosedCache;if(c.t===colony.time&&c.obs===obs&&c.w===w&&c.col===colony)return c.v;const v=obs?observationForagePriority()===0:Number(w)===0;extClosedCache={t:colony.time,obs,w,v,col:colony};return v;}
let shelterCache={t:-1,obs:null,col:null,v:false};
function winterShelterActive(){
  if(colony.observationMode!==true||colony.founding)return false;
  const c=shelterCache;if(c.t===colony.time&&c.col===colony)return c.v;
  const v=observationTaskPlan().winterShelter;shelterCache={t:colony.time,col:colony,v};return v;
}
// Frio que fere: vale nos dois modos. Fora do ninho só fica a pequena equipe de emergência, se faltar alimento.
function coldShut(){return (colony.coldOut||0)>.4;}
function coldEmergency(){return (colony.coldOut||0)<=.75&&fungusTotal()<=Math.max(1,ants.length*.02);}
const HP_CHEIO={min:2,med:2.5,sol:7};
// Fim do inverno: a coleta recomeça com poucas e cresce ao longo de um dia e meio. Com fome, sai quem puder.
function springCrewLimit(n){
  if(colony.time<DAY*12||fungusTotal()<dailyFungusNeed()*2)return Infinity;
  const si=ECO.seasonInfo(),id=si.season.id;
  if(id==='inverno'&&si.frac>.5&&!ECO.winterActive())return Math.ceil(n*.08);
  return id==='primavera'&&si.frac<.25?Math.ceil(n*(.08+si.frac*1.3)):Infinity;
}
function fracaNoFrio(a){return a.hp<(HP_CHEIO[a.caste]||2)*.6;}
// Defesa só dentro do ninho: abrigo, coleta parada ou frio que fere.
function defendInside(){return exteriorClosed()||winterShelterActive()||coldShut();}
function exteriorClosedFor(a){
  if(a.chore&&a.chore.out)return false; // equipe escalada para tirar um obstáculo
  if(winterShelterActive())return observationForagePriority()===0||a.job!=='forage'||!winterForagers.has(a);
  if(exteriorClosed())return true;
  return coldShut()&&!(a.job==='forage'&&winterForagers.has(a)&&coldEmergency());
}
function exteriorEdgeAllowed(a,j){
  // As células primeiro: quase todo passo é de túnel para túnel e nem precisa consultar o clima.
  return world.cell[j]===DUG||world.cell[a.ci]!==DUG||a.caste==='army'||a.caste==='queen'||!exteriorClosedFor(a)||(!winterShelterActive()&&a.attackRouting===true);
}
let shelterField=null,shelterGraph=-1,shelterOwner=null;
function nestShelterField(){
  if(!shelterField||shelterGraph!==world.graphVer||shelterOwner!==world.cell){
    shelterField=new Uint16Array(NCELL);bfs(shelterField,i=>world.cell[i]===DUG);
    shelterGraph=world.graphVer;shelterOwner=world.cell;
  }return shelterField;
}
function returnInside(a,dt){
  const f=nestShelterField();if(f[a.ci]===UNREACH){a.wp=false;a.moving=false;a.turning=false;return false;}
  if(a.wp&&(!world.walk[a.nci]||f[a.nci]>=f[a.ci]))a.wp=false;
  a.pause=0;a.moving=false;a.turning=false;
  const r=follow(a,dt,f,1.12);if(r===1&&world.cell[a.ci]===DUG){a.wp=false;a.exitCol=null;a.state=a.carry?'home':'start';}return r!==2;
}
function setWp(a, j) {
  a.nci = j; a.wp = true;
  let side = 0;
  if (world.cell[j] === AIR && j + GW < NCELL && world.cell[j + GW] === AIR) side = isSolidT(world.cell[j - 1]) ? -2.5 : isSolidT(world.cell[j + 1]) ? 2.5 : 0;
  const inside=world.cell[j]===DUG, wide=inside&&world.cell[j-1]===DUG&&world.cell[j+1]===DUG&&world.cell[j-GW]===DUG&&world.cell[j+GW]===DUG;
  const spread=wide?CS*.31:inside?CS*.17:2;
  if(inside&&a.caste!=='queen'&&a.caste!=='army'){chooseLocalSlot(a,j,wide?CS*.30:CS*.18);return;}
  a.wx = cx(j) * CS + CS / 2 + (side || rr(-spread,spread));
  a.wy = antFloorY(j) + rr(-spread*.85,spread*.85);
  if(inside){a.wx=clamp(a.wx,cx(j)*CS+1,cx(j)*CS+CS-1);a.wy=clamp(a.wy,cy(j)*CS+1,cy(j)*CS+CS-1);}
}
function waterSlow(i) { const w = world.water[i]; return w > 0.25 ? 0.45 : 1; }
function canAntStep(i,j){const dx=cx(j)-cx(i),dy=cy(j)-cy(i);return i===j||Math.abs(dx)<=1&&Math.abs(dy)<=1&&!(dx&&dy&&isSolidT(world.cell[i+dx])&&isSolidT(world.cell[i+dy*GW]));}
// A troca de modo só muda a divisão do trabalho. A velocidade escolhida
// já está no tempo da simulação, tanto nas trilhas quanto nas subidas.
function stepMove(a, dt, mul = 1) {
  if(!world.walk[a.nci]||!exteriorEdgeAllowed(a,a.nci)||!canAntStep(a.ci,a.nci)){a.wp=false;a.moving=false;return false;}
  const dx = a.wx - a.x, dy = a.wy - a.y, d = Math.hypot(dx, dy);
  let v = a.spd * mul * waterSlow(a.ci) * ecoSpeed(a) * dt * ((a.caste==='min'||a.caste==='med')&&typeof COLONY_JOURNEY!=='undefined'?COLONY_JOURNEY.bonus('speed'):1);
  a.moving = d>.01;if(!a.moving)a.headOffset=0;
  if(d>.01){
    const want=Math.atan2(dy,dx),err=angDiff(a.h,want);
    a.headOffset=clamp(err,-.45,.45);
    const turn=clamp(err,-dt*(a.caste==='queen'?3.2:8),dt*(a.caste==='queen'?3.2:8));
    a.h+=turn;
    if(Math.abs(err)>1.05){a.moving=false;a.turning=true;a.gait+=Math.abs(turn)*2.2;return false;}
    v*=.72+.28*Math.max(0,Math.cos(err));
  }
  if (d <= v) { a.x = a.wx; a.y = a.wy; a.ci = a.nci; a.gait += d * 0.55 / a.s; a.wp = false; return true; }
  a.x += dx / d * v; a.y += dy / d * v; a.gait += v * 0.55 / a.s;
  return false;
}
// segue um campo de distância; 0 = andando, 1 = chegou, 2 = inalcançável
function follow(a, dt, field, mul = 1) {
  if(a.wp&&!exteriorEdgeAllowed(a,a.nci))a.wp=false;
  if(a.wp&&(!world.walk[a.nci]||field[a.nci]>field[a.ci]||!canAntStep(a.ci,a.nci)))a.wp=false;
  if (a.wp) { if (!stepMove(a, dt, mul)) return 0; onCellEnter(a); }
  const here = field[a.ci];
  if (here === 0) return 1;
  if (here === UNREACH) return 2;
  let best = Infinity, pickJ = -1;
  const i = a.ci, x = i % GW, walk = world.walk;
  for (let k = 0; k < 8; k++) {
    const dx = NB[k][0], dy = NB[k][1], nx = x + dx;
    if (nx < 0 || nx >= GW) continue;
    const j = i + dy * GW + dx; if (j < 0 || j >= NCELL || !walk[j]||!exteriorEdgeAllowed(a,j)) continue;
    if (dx && dy && isSolidT(world.cell[i + dx]) && isSolidT(world.cell[i + dy * GW])) continue;
    const v = field[j];
    if(v>=here)continue;
    // Mantém progresso garantido; em caminhos equivalentes prefere continuidade,
    // pequenas variações individuais e células menos congestionadas.
    const inside=world.cell[j]===DUG&&a.caste!=='army';
    const turn=inside?Math.abs(angDiff(a.h,Math.atan2(dy,dx)))*.12:0;
    const risk=inside&&!a.alarmT&&!a.carry&&swarmDangerUntil[j]>colony.time?brainOf(a).caution*.75:0;
    const score=v+turn+risk+(inside?Math.min(8,nestTraffic[j])*.36+Math.random()*.65:Math.random()*.25);
    if(score<best){best=score;pickJ=j;}
  }
  if (pickJ < 0) return 2;
  // Trânsito: se o próximo passo está lotado, a formiga troca de "faixa" para uma célula vizinha
  // à mesma distância e mais livre (túneis largos), em vez de empurrar a fila. Com pausa entre trocas.
  if(world.cell[pickJ]===DUG&&(nestTraffic[pickJ]||0)>=4&&a.caste!=='army'&&!a.alarmT&&colony.time>=(a.laneAt||0)){
    let lane=-1,laneT=nestTraffic[pickJ]-1;
    for(let k=0;k<8;k++){const dx=NB[k][0],dy=NB[k][1],nx=x+dx;if(nx<0||nx>=GW)continue;const j=i+dy*GW+dx;
      if(j<0||j>=NCELL||!walk[j]||world.cell[j]!==DUG||field[j]!==here||!exteriorEdgeAllowed(a,j))continue;
      if(dx&&dy&&isSolidT(world.cell[i+dx])&&isSolidT(world.cell[i+dy*GW]))continue;
      const tj=nestTraffic[j]||0;if(tj<laneT){laneT=tj;lane=j;}}
    if(lane>=0){a.laneAt=colony.time+rr(1.2,2.2);pickJ=lane;}
  }
  setWp(a,pickJ);if(stepMove(a,dt*.2,mul)){onCellEnter(a);return field[a.ci]===0?1:0;}
  return 0;
}
function surfRow(x) { let r = world.top[x] - 1; while (r > 1 && world.block[r * GW + x]) r--; return r; }
function surfCell(x) { x = clamp(x, 1, GW - 2); return surfRow(x) * GW + x; }
function walkSurface(a, dt, tx, mul = 1) {
  if (a.wp) { if (!stepMove(a, dt, mul)) return false; onCellEnter(a); }
  tx=clamp(Math.round(Number.isFinite(tx)?tx:cx(a.ci)),1,GW-2);
  const x = a.ci % GW, y = cy(a.ci);
  if(x<1||x>GW-2){placeOnSurface(a);return false;}
  const g = surfRow(x);
  const nx = x === tx ? x : x + (tx > x ? 1 : -1), t2 = surfRow(nx);
  let next;
  if (x === tx) { if (y >= g) return true; next = idx(x, y + 1); }
  else if (t2 < y - 1) next = idx(x, y - 1);                 // sobe a parede
  else if (t2 <= y + 1) next = idx(nx, t2);                  // passo normal
  else next = y < g ? idx(x, y + 1) : idx(nx, y + 1);        // desce a borda
  if (!world.walk[next]){
    // Nunca salta várias células para alcançar um topo que acabou de mudar.
    const options=NB.map(([dx,dy])=>[x+dx,y+dy]).filter(([xx,yy])=>xx>=1&&xx<GW-1&&yy>=1&&yy<GH)
      .map(([xx,yy])=>idx(xx,yy)).filter(j=>world.walk[j]&&world.cell[j]===AIR);
    if(!options.length)return false;
    options.sort((a,b)=>Math.abs(cx(a)-nx)*2+Math.abs(cy(a)-t2)-Math.abs(cx(b)-nx)*2-Math.abs(cy(b)-t2));
    next=options[0];
  }
  setWp(a, next);
  if (world.cell[a.ci] === AIR && trail) trail[x] = Math.min(10, trail[x] + (a.carry === 'leaf' || a.carry === 'petal' ? 0.6 : 0.12));
  return false;
}
// Rotas compartilhadas por destino; nunca recalculadas por formiga a cada quadro.
const travelFields=new Map();
let travelVersion=-1;
let regionVersion=-1,walkRegion=new Int32Array(NCELL),regionQueue=new Int32Array(NCELL);
function sameWalkRegion(a,b){
  if(a<0||b<0||a>=NCELL||b>=NCELL||!world.walk[a]||!world.walk[b])return false;
  if(regionVersion!==world.graphVer){
    walkRegion.fill(0);let label=0;
    for(let i=0;i<NCELL;i++)if(world.walk[i]&&!walkRegion[i]){
      let h=0,t=0;walkRegion[i]=++label;regionQueue[t++]=i;
      while(h<t){
        const j=regionQueue[h++];let mask=navMask(j);
        while(mask){const bit=mask&-mask,k=j+navOffsets[31-Math.clz32(bit)];mask^=bit;if(walkRegion[k])continue;walkRegion[k]=label;regionQueue[t++]=k;}
      }
    }
    regionVersion=world.graphVer;
  }
  return walkRegion[a]===walkRegion[b];
}
function travelField(i){
  if(i<0||i>=NCELL||!world.walk[i])return null;
  const ver=world.graphVer;
  let entry=travelFields.get(i);
  if(entry){
    if(entry.ver!==ver){
      if(navDelta.kind==='add'&&entry.ver===navDelta.from)relaxNavigation(entry.field,[],navDelta.nodes);
      else bfsSources(entry.field,[i]);
      entry.ver=ver;
    }
    travelFields.delete(i);travelFields.set(i,entry);return entry.field;
  }
  const field=new Uint16Array(NCELL);bfsSources(field,[i]);
  const limit=ants.length>=700?192:ants.length>=350?144:96;
  if(travelFields.size>=limit)travelFields.delete(travelFields.keys().next().value);
  travelFields.set(i,{field,ver});
  return field;
}
let exitCache=null;
function exitOptions(){
  if(exitCache&&exitCache.ver===world.fieldsVer&&exitCache.time===colony.time)return exitCache.options;
  const options=world.entrances.map(x=>({x,i:idx(x,world.top[x]-1)}))
    .filter(e=>world.walk[e.i]&&world.cell[e.i]===AIR&&world.cell[e.i+GW]===DUG&&world.walk[e.i+GW]);
  exitCache={ver:world.fieldsVer,time:colony.time,options};return options;
}
function forageRole(a){const b=brainOf(a);return b.curiosity>.78&&b.energy>.3?'scout':b.curiosity>.56?'alternate':'collect';}
// Índices compartilhados por passo: evitam percorrer todas as formigas para cada operária.
let popIndex=null;
function populationIndex(){
  if(popIndex&&popIndex.time===colony.time)return popIndex;
  const exits=new Map(),food=new Map(),crias=new Map(),patrolLoad=new Map(),workLoad=new Map(),chamberWork=new Map();let sol=0,mins=0,workers=0;
  for(const a of ants)if(!a.dead){
    if(world.cell[a.ci]===DUG){const key=patrolSector(a.ci);patrolLoad.set(key,(patrolLoad.get(key)||0)+1);}
    if(a.patrolCell!=null&&a.patrolUntil>colony.time&&world.walk[a.patrolCell]&&patrolSector(a.ci)!==patrolSector(a.patrolCell)){const key=patrolSector(a.patrolCell);patrolLoad.set(key,(patrolLoad.get(key)||0)+1);}
    if(a.workSpread?.until>colony.time&&Number.isInteger(a.workSpread.target)&&a.workSpread.target!==a.ci){const j=a.workSpread.target;workLoad.set(j,(workLoad.get(j)||0)+1);}
    const dest=a.job==='garden'&&a.state==='trash'?a.bin:a.job==='nurse'&&a.state==='bring'?a.task?.dest:(a.job==='garden'&&['go','tend','start'].includes(a.state)||a.job==='forage'&&a.state==='home')?a.dest:null;
    if(validChamber(dest))chamberWork.set(dest.id,(chamberWork.get(dest.id)||0)+1);
    if(a.caste!=='queen')workers++;if(a.caste==='sol')sol++;if(a.caste==='min')mins++;
    if(a.exitCol!=null&&['out','start','go','watch'].includes(a.state))exits.set(a.exitCol,(exits.get(a.exitCol)||0)+1);
    const item=a.pile||a.carc||a.plant;
    if(item&&a.job==='forage'&&['walk','climb','cut','nibble','carcShelter'].includes(a.state))food.set(item,(food.get(item)||0)+1);
  }
  for(const b of brood)if(!b.dead){const id=world.chamberAt[b.ci];crias.set(id,(crias.get(id)||0)+1);}
  return popIndex={time:colony.time,exits,food,crias,patrolLoad,workLoad,chamberWork,sol,mins,workers};
}
function pickExit(a){
  const role=forageRole(a), exits=exitOptions();
  let best=null,score=Infinity;
  // Amostra até seis saídas: próximas e distribuídas pelas extremidades.
  const sample=exits.length<=6?exits:Array.from({length:6},(_,k)=>exits[Math.round(k*(exits.length-1)/5)]);
  for(const e of sample){
    const f=travelField(e.i);if(!f||f[a.ci]===UNREACH)continue;
    const crowd=Math.max(0,(populationIndex().exits.get(e.x)||0)-Number(a.exitCol===e.x));
    const preferred=role==='scout'||role==='alternate'?Math.abs(e.x-(a.id%2?GW*.22:GW*.78))*.35:0;
    const cost=f[a.ci]+crowd*9+preferred+Math.random()*4;
    if(cost<score){score=cost;best=e;}
  }
  if(best){const m=populationIndex().exits;m.set(best.x,(m.get(best.x)||0)+1);}
  return best;
}
function reachExit(a,dt){
  if(exteriorClosedFor(a)&&a.caste!=='army'&&a.caste!=='queen'&&!(a.attackRouting&&!winterShelterActive()))return 2;
  if(onSurface(a)){a.exitCol=null;return 1;}
  let e=exitOptions().find(e=>e.x===a.exitCol);
  let f=e&&travelField(e.i);
  if(!f||f[a.ci]===UNREACH){e=pickExit(a);a.exitCol=e?e.x:null;f=e&&travelField(e.i);}
  return follow(a,dt,f||world.fields.out);
}
function travelToSurface(a,dt,tx){
  const i=surfCell(tx),f=travelField(i);
  if(!f||f[a.ci]===UNREACH)return 2;
  return follow(a,dt,f);
}
// Um destino de coleta é um ponto do mundo, nunca uma coordenada da câmera.
// Se houver um obstáculo sobre o ponto exato, aproxima por uma célula vizinha.
function carcassField(c,ci){
  const x=clamp(Math.round(c.x),1,GW-2);
  for(const col of [x,x-1,x+1]){
    if(col<1||col>GW-2)continue;
    const i=surfCell(col),f=travelField(i);
    if(f&&f[ci]!==UNREACH)return f;
  }
  return null;
}
// Pontos compartilhados por setor: incluem túneis e áreas escavadas sem função.
let patrolCache=null;
const patrolSector=i=>Math.floor(cx(i)/12)+Math.ceil(GW/12)*Math.floor(cy(i)/9);
function patrolTargets(a){
  if(!sameWalkRegion(a.ci,a.ci))return [];
  if(!patrolCache||patrolCache.version!==world.fieldsVer){
    const sectors=new Map();
    for(const i of world.stats.dugCells){
      if(world.cell[i]!==DUG||!world.walk[i]||world.water[i]>=.25)continue;
      const region=walkRegion[i];if(!region)continue;
      const sector=patrolSector(i),key=region+':'+sector;
      let p=sectors.get(key);if(!p){p={region,sector,capacity:0,guard:null,room:null};sectors.set(key,p);}
      const room=world.room[i],depth=interiorScore(i);
      const dist=Math.abs(cx(i)%12-6)+Math.abs(cy(i)%9-4);
      const guardScore=(room===ROOM_NONE?0:room===ROOM_NURSERY?20:9)+dist;
      if(!p.guard||guardScore<p.guard.score)p.guard={i,score:guardScore,region,sector};
      if(depth>=3&&room!==ROOM_ROYAL&&room!==ROOM_TRASH&&!world.plan[i]){
        p.capacity+=depth===4?1:.5;
        const roomScore=(4-depth)*12+(room===ROOM_NONE?0:room===ROOM_GARDEN?5:12)+dist+(world.fungus[i]>.6?4:0);
        if(!p.room||roomScore<p.room.score)p.room={i,score:roomScore,region,sector};
      }
    }
    const groups=new Map(),rooms=new Map();
    for(const p of sectors.values()){
      if(!groups.has(p.region))groups.set(p.region,[]);groups.get(p.region).push(p.guard);
      if(p.room){p.room.capacity=Math.max(1,p.capacity);if(!rooms.has(p.region))rooms.set(p.region,[]);rooms.get(p.region).push(p.room);}
    }
    for(const m of [groups,rooms])for(const [k,arr] of m)if(arr.length>36)m.set(k,Array.from({length:36},(_,j)=>arr[Math.round(j*(arr.length-1)/35)]));
    patrolCache={version:world.fieldsVer,groups,rooms};
  }
  const region=walkRegion[a.ci],wide=patrolCache.rooms.get(region);
  return a.caste!=='sol'&&['idle','nurse'].includes(a.job)&&wide?.length?wide:(patrolCache.groups.get(region)||[]);
}
function patrolNest(a,dt){
  if(a.patrolPauseUntil>colony.time&&(nestTraffic[a.ci]||0)<3){a.moving=false;return;}
  let dest=a.patrolCell;
  const roomy=a.caste!=='sol'&&['idle','nurse'].includes(a.job);
  if(dest!=null&&roomy&&interiorScore(dest)<3){const options=patrolTargets(a);if(options.some(p=>p.capacity)){dest=null;a.patrolCell=null;a.wp=false;}}
  if(dest==null||world.cell[dest]!==DUG||!world.walk[dest]||world.water[dest]>=.25||!sameWalkRegion(a.ci,dest)||a.patrolUntil<=colony.time){
    if(!decisionReady(a,'patrol',.30)){wander(a,dt);return;}
    const options=patrolTargets(a);
    if(!options.length){wander(a,dt);return;}
    const load=populationIndex().patrolLoad;
    const x=cx(a.ci),y=cy(a.ci);
    let best=null,bestScore=-Infinity;
    for(const p of options){
      if(p.i===a.ci)continue;
      const d=Math.abs(cx(p.i)-x)+Math.abs(cy(p.i)-y);
      const score=roomy&&p.capacity?18-Math.max(0,d-8)*.24-Math.min(36,(load.get(p.sector)||0)/p.capacity*12)-(nestTraffic[p.i]||0)*2+(world.room[p.i]===ROOM_NONE?8:world.room[p.i]===ROOM_GARDEN?3:-4)-(p.i===a.lastPatrolCell?7:0)+Math.random()*7:
        Math.min(d,65)*.30-Math.max(0,d-85)*.12+(world.room[p.i]===ROOM_NONE?12:world.room[p.i]===ROOM_NURSERY?-12:world.room[p.i]===ROOM_ROYAL?-40:0)-(load.get(p.sector)||0)*5-(p.sector===patrolSector(a.ci)?14:0)-(p.i===a.lastPatrolCell?25:0)+patrolMemoryScore(a,p)+Math.random()*9;
      if(score>bestScore){bestScore=score;best=p;}
    }
    if(!best){wander(a,dt);return;}
    dest=a.patrolCell=best.i;a.patrolUntil=colony.time+120;a.lastPatrolCell=dest;
    load.set(best.sector,(load.get(best.sector)||0)+1);
    a.wp=false;a.pause=0;
  }
  const f=travelField(dest);
  const r=f?follow(a,dt,f,.9):2;
  if(r!==0){if(r===1)rememberPatrol(a,dest);a.patrolCell=null;a.patrolUntil=0;a.patrolPauseUntil=colony.time+(r===1&&roomy&&interiorScore(a.ci)>=3&&(nestTraffic[a.ci]||0)<3?rr(2,5):rr(.4,1.6));a.wp=false;}
}

function wander(a, dt, roomId) {
  if (a.wp) { if (stepMove(a, dt, 0.45)) onCellEnter(a); return; }
  if (a.pause > 0) { a.pause -= dt; a.moving = false; return; }
  if (Math.random() < 0.14 && (nestTraffic[a.ci]||0) < 3 && (world.cell[a.ci]!==DUG||interiorScore(a.ci)>=3)) { a.pause = rr(0.3, 1.1); return; }
  const i = a.ci, x = i % GW, opts = [];
  for (let k = 0; k < 8; k++) {
    const nx = x + NB[k][0]; if (nx < 1 || nx >= GW - 1) continue;
    const j = i + NB[k][1] * GW + NB[k][0];
    if (j < 0 || j >= NCELL || !world.walk[j]||!exteriorEdgeAllowed(a,j)) continue;
    if (NB[k][0]&&NB[k][1]&&isSolidT(world.cell[i+NB[k][0]])&&isSolidT(world.cell[i+NB[k][1]*GW]))continue;
    if (roomId && world.room[j] !== roomId && world.room[i] === roomId) continue;
    if (world.cell[j] === AIR && world.cell[i] !== AIR) continue;
    opts.push(j);
  }
  if(opts.length){
    let best=-Infinity,dest=opts[0];
    for(const j of opts){const angle=Math.atan2(cy(j)-cy(i),cx(j)-cx(i));const score=Math.random()*1.8-Math.abs(angDiff(a.h,angle))*.36-Math.min(6,nestTraffic[j])*.85-(j===a.wanderPrev?1.8:0)+(world.cell[j]===DUG&&(roomId||a.job==='idle')?interiorScore(j,roomId||null)*.42:0);if(score>best){best=score;dest=j;}}
    a.wanderPrev=i;setWp(a,dest);
  }
}
function onCellEnter(a) {
  const prev = occ[a.ci];
  occ[a.ci] = a.id;
  if(a.job==='forage'&&a.carry&&world.cell[a.ci]===AIR)trail[cx(a.ci)]=Math.min(10,trail[cx(a.ci)]+.6);
  if(a.caste!=='army'&&a.job==='forage'&&['leaf','petal','morsel'].includes(a.carry)&&Number.isInteger(a.tx)&&a.tx>0&&a.tx<GW-1){const b=brainOf(a);b.food=a.tx;b.foodUntil=colony.time+DAY*1.4;b.foodOwn=true;swarmFood[a.ci]=a.tx;swarmFoodUntil[a.ci]=colony.time+DAY*.55;}
  if (prev && prev !== a.id && nestTraffic[a.ci]>1 && a.pause <= 0 && Math.random() < .025+(a.brain?.sociability||0)*.06) { a.pause = rr(0.3, 0.7); a.tap = true;if(a.caste!=='army')localSignals(a); }
}
function ensureWalkable(a) {
  if (world.walk[a.ci]) {const actual=cellAt(a.x,a.y);if(!a.wp&&!a.hitchHost&&!a.hopperGrip&&!['climb','cut','down','landing'].includes(a.state)&&isSolidT(world.cell[actual])){a.x=cx(a.ci)*CS+CS/2;a.y=antFloorY(a.ci);a.moving=false;}return;}
  // A terra depositada pode invalidar a célula durante o movimento.
  if(world.cell[a.ci]!==DUG&&a.y<(world.naturalTop[cx(a.ci)]||SURF)*CS+CS){const j=surfCell(cx(a.ci));if(world.walk[j]){a.ci=j;a.x=cx(j)*CS+CS/2;a.y=antFloorY(j);a.wp=false;return;}}
  // empurra para a célula livre mais próxima
  const x0 = cx(a.ci), y0 = cy(a.ci);
  for (let r = 1; r < 8; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= GW || y >= GH) continue;
    const j = idx(x, y); if (world.walk[j]) { a.ci = j; a.x = cx(j) * CS + CS / 2; a.y = antFloorY(j); a.wp = false; return; }
  }
}
function onSurface(a) { return world.cell[a.ci] === AIR; }
function fieldFor(name) { return world.fields[name]; }

// ---------- tarefas ----------
function jobDemand() {
  const st = world.stats;
  const nest = st.dug > 0;
  const d = jobDemandBase(st, nest);
  // Sinais da própria colônia: pouca comida por formiga puxa coleta e jardinagem; folhas
  // acumuladas sem processar puxam jardineiras (e seguram a coleta); resíduos chamam limpeza.
  const pop=Math.max(1,ants.length),porFormiga=fungusTotal()/pop,estoque=colony.leaves||0;
  if(porFormiga<.02&&colony.rain<=.3){d.forage*=1.3;d.garden*=1.2;}
  else if(porFormiga>.09){d.forage*=.85;}
  if(st.gardenCells.length&&estoque>Math.max(8,pop*.05)){d.garden*=1.3;d.forage*=.8;}
  if((colony.waste||0)>3&&st.gardenCells.length)d.garden+=.35;
  // Saciedade: folha cortada só vale o que as jardineiras conseguem processar antes de apodrecer.
  // Com o estoque passando da metade desse limite a coleta vai diminuindo, até quase parar quando
  // encheria além do que dura. Um jardim muito farto também segura a coleta (sem zerar).
  const fresh=14+pop*.08;
  if(estoque>fresh*.55)d.forage*=clamp(1-(estoque-fresh*.55)/(fresh*.5),.08,1);
  // Jardins cheios: não há onde plantar folha nova; fica só a turma da manutenção e da limpeza.
  if(st.gardenCells.length&&fungusTotal()/st.gardenCells.length>.9)d.garden=Math.min(d.garden,.35+((colony.waste||0)>1?.3:0));
  if(fungusTotal()>dailyFungusNeed()*3)d.forage*=.5;
  if(porFormiga>.5)d.forage*=clamp(1.25-porFormiga*.75,.25,1);
  return d;
}
function jobDemandBase(st, nest) {
  return {
    forage: colony.rain > 0.3 ? .12 : (1+Math.min(1.1,plants.length/35)+(colony.leaves<3?.6:0))*(ECO.winterActive()&&fungusTotal()>Math.max(.8,ants.length*.035)?.55:1)*autumnReserveDrive(),
    // Escavação (que leva terra para fora) pausa enquanto o frio fere quem sai.
    dig: st.plan > 0 && world.fields.dig && (colony.coldOut || 0) <= .4 ? Math.min(1.4, 0.25 + st.plan / 25) : 0,
    garden: st.gardenCells.length ? (0.45 * autumnReserveDrive() + Math.min(1.4, (colony.leaves+(colony.leafCulture?.length||0)) / 5) + (fungusTotal() < Math.max(1, st.gardenCells.length * .12) ? .6 : 0) + (colony.waste > 1 ? 0.2 : 0)) : 0,
    nurse: nest ? Math.min(2.2, .12 + brood.length / 10 + brood.filter(b=>!b.dead&&b.type==='larva'&&b.hunger>.55).length*.065) : 0,
  };
}
// Antes do inverno, uma reserva baixa para o tamanho da colônia aumenta a coleta (e a jardinagem
// que transforma folhas em fungo). Formigas reais intensificam o forrageamento nas estações favoráveis.
function colonyCarryingCapacity(){
  let k=140;
  for(const p of plants){
    if(!(p.grow>.5)||p.kind==='capim')continue;
    let live=0;for(const L of p.leaves)if(L.hp>.2)live++;
    const leafy=p.leaves.length?live/p.leaves.length:1; // planta pelada (inverno, granizo) sustenta menos
    k+=(p.kind==='arvore'?45:p.kind==='arbusto'?32:22)*(.4+.6*leafy);
  }
  return Math.max(140,k);
}
function autumnReserveDrive(){
  const s=ECO.seasonInfo(),id=s.season.id;
  if(id!=='outono'&&!(id==='verao'&&s.frac>.7))return 1;
  const reserve=fungusTotal()+(colony.leaves||0)*.5,goal=Math.max(6,ants.length*.9);
  return reserve<goal?1.6:1.15;
}
function stagedDigAvailable(workers){return world.stats.plan>0&&workers.some(a=>world.fields.dig[a.ci]!==UNREACH);}
function assignJobs() {
  const workers = ants.filter(a => !a.dead && a.caste !== 'queen' && a.caste !== 'sol');
  if (!workers.length) return;
  const dem = jobDemand(), w = effectiveTaskWeights();
  const want = {}; let tot = 0;
  for (const k of ['forage', 'dig', 'garden', 'nurse']) { want[k] = dem[k] * Math.max(0,Number(w[k])||0); tot += want[k]; }
  const cnt = { forage: 0, dig: 0, garden: 0, nurse: 0, idle: 0 };
  for (const a of workers) cnt[a.job] = (cnt[a.job] || 0) + 1;
  const n = workers.length;
  // Reserva pequena para circulação; funções essenciais mantêm prioridade.
  const reserve = !colony.founding&&world.stats.dug>0&&n>=8 ? Math.max(1,Math.floor(n*.12)) : 0;
  const working=n-reserve;
  const target = {idle:tot>0?reserve:n};
  // Maior resto: evita vagas perdidas por arredondamento e garante as funções essenciais.
  const ranks=Object.keys(want).map(k=>({k,exact:tot>0?working*want[k]/tot:0}));
  for(const {k,exact} of ranks)target[k]=Math.floor(exact);
  if(tot>0){
    let left=n-Object.values(target).reduce((a,b)=>a+b,0);
    ranks.sort((a,b)=>(b.exact-Math.floor(b.exact))-(a.exact-Math.floor(a.exact)));
    for(const {k} of ranks)if(left>0&&want[k]>0){target[k]++;left--;}
    if(n>=2)for(const k of ['forage','garden',...(brood.length&&n>=3?['nurse']:[]),...(n>=4&&stagedDigAvailable(workers)?['dig']:[])]){
      if(!dem[k]||!(w[k]>0)||target[k]>0)continue;
      const donor=Object.keys(want).filter(j=>j!==k&&target[j]>1).sort((a,b)=>target[b]-target[a])[0];
      if(donor){target[donor]--;target[k]++;}
    }
    if(!earlyBroodCare()&&brood.some(b=>!b.dead&&b.type==='larva')&&w.nurse>0&&dem.nurse>0&&n<=6&&target.nurse===0){
      const donor=['forage','garden','dig','idle'].filter(k=>target[k]>0).sort((a,b)=>target[b]-target[a])[0];if(donor){target[donor]--;target.nurse++;}
    }
    if(brood.length&&w.nurse>0&&dem.nurse>0&&n>=4){
      const minimum=Math.min(Math.ceil(working*.36),Math.max(1,Math.ceil(brood.length/4)));
      while(target.nurse<minimum){
        const donor=['forage','garden','dig'].filter(k=>target[k]>(want[k]>0?1:0)).sort((a,b)=>target[b]-target[a])[0];
        if(!donor)break;target[donor]--;target.nurse++;
      }
    }
  }
  // Babás além do que a cria precisa só ficariam paradas no berçário: o excedente vai para funções com demanda real.
  // Observação: ~1 por cria (+2). Modo normal: margem maior (1,6 por cria +3), para a prioridade do jogador continuar valendo.
  if(tot>0){
    const live=brood.reduce((n,b)=>n+(b.dead?0:1),0),obs=colony.observationMode===true,cap=obs?Math.max(2,Math.ceil(live*1.05)+2):Math.max(3,Math.ceil(live*1.6)+3);
    let extra=(target.nurse||0)-cap;
    if(extra>0){
      target.nurse=cap;
      const others=['garden','forage','dig'].filter(k=>want[k]>0);
      const sum=others.reduce((n,k)=>n+want[k],0);
      if(!others.length)target.idle=(target.idle||0)+extra;
      else{for(const k of others){const add=Math.floor(extra*want[k]/sum);target[k]=(target[k]||0)+add;}let left=extra-others.reduce((n,k)=>n+Math.floor(extra*want[k]/sum),0);for(let i=0;left>0;i++,left--)target[others[i%others.length]]++;}
    }
  }
  // Teto de trabalho real: um jardim só ocupa as jardineiras que tem o que fazer (cuidar das células,
  // plantar as folhas que chegaram, limpar). O excedente fica livre e circula pelo ninho, em vez de
  // centenas de formigas paradas no mesmo jardim. Com o estoque cheio, a coleta vira só exploração.
  if(tot>0&&!colony.founding){
    const stc=world.stats,carga=(colony.leaves||0)+(colony.leafCulture?.length||0);
    const cheio=stc.gardenCells.length&&fungusTotal()/stc.gardenCells.length>.9;
    const capG=Math.ceil(6+stc.gardenCells.length*.22+(cheio?0:carga*1.2)+Math.min(12,colony.waste||0)*2);
    if((target.garden||0)>capG){target.idle=(target.idle||0)+target.garden-capG;target.garden=capG;}
    const fresh=14+ants.length*.08;
    if((colony.leaves||0)>fresh){const capF=Math.ceil(2+n*.05);if((target.forage||0)>capF){target.idle=(target.idle||0)+target.forage-capF;target.forage=capF;}}
  }
  const recolhimento=winterShelterActive();
  if(recolhimento){
    const cap=w.forage>0?winterCrewLimit(ants.length):0;
    const extra=Math.max(0,(target.forage||0)-cap)+(target.dig||0);
    target.forage=Math.min(target.forage||0,cap);target.dig=0;target.idle+=extra;
  }else{
    // Frio que fere: só a equipe de emergência. Na primavera, a coleta volta aos poucos.
    const cap=coldShut()?(coldEmergency()?winterCrewLimit(ants.length):0):springCrewLimit(n);
    if((target.forage||0)>cap){target.idle=(target.idle||0)+target.forage-cap;target.forage=cap;}
  }
  // Cada operária avalia as vagas da colônia segundo seus próprios estímulos.
  // Metas coletivas, pesos do jogador e tarefas já assumidas continuam soberanos.
  let changes = Math.max(2, (n * 0.12) | 0);
  const start=swarmAssignCursor%workers.length;swarmAssignCursor=(start+Math.max(1,Math.ceil(n*.17)))%workers.length;
  for(let j=0;j<workers.length;j++){
    const a=workers[(start+j)%workers.length],brain=brainOf(a);
    if (changes <= 0 && a.job !== 'idle') continue;
    if ((exteriorClosedFor(a)&&onSurface(a)) || a.waterTrip || a.socialActivity || a.hitchHost || a.royalVisit || a.restVisit || a.playerCall || a.carry || a.chore || (a.job==='nurse'&&a.task&&['fetch','getFood','feed','bring'].includes(a.state)) || (a.job==='forage'&&a.carc&&carcasses.includes(a.carc)&&a.carc.amount>0&&['walk','carcShelter','nibble'].includes(a.state)) || (a.job==='forage'&&a.state==='walk'&&((a.carc&&carcasses.includes(a.carc)&&a.carc.amount>0)||(a.pile&&piles.includes(a.pile)&&a.pile.n>0)||(a.plant&&plants.includes(a.plant)&&a.leaf&&a.leaf.hp>.05))) || (a.job==='forage'&&a.state==='explore'&&a.investigateUntil>colony.time) || a.state === 'climb' || a.state === 'cut' || a.state === 'down' || a.state === 'nibble') continue;
    const over = (cnt[a.job] || 0) > (target[a.job] || 0);
    if (!over) continue;
    if(brain.switchAt>colony.time&&a.job!=='idle'&&target[a.job]>0)continue;
    let best=-Infinity,chosen=null;
    for(const k of SWARM_JOBS){const gap=(target[k]||0)-(cnt[k]||0);if(gap<=0)continue;const score=swarmJobScore(a,k,gap/Math.max(1,target[k]));if(score>best){best=score;chosen=k;}}
    if(chosen){if(a.job!=='idle')changes--;cnt[a.job]--;cnt[chosen]++;releaseClaim(a);clearTask(a);a.exitCol=null;a.wp=false;a.patrolCell=null;a.patrolUntil=0;a.patrolPauseUntil=0;a.job=chosen;a.state='start';brain.switchAt=colony.time+rr(5,12);}
  }
  // A autorização é individual e estável entre atribuições. Prioriza quem já está voltando com carga.
  const invernoLivre=!recolhimento&&ECO.winterActive(); // fora do Modo Observação, a prioridade do jogador define o tamanho da equipe
  if((recolhimento||invernoLivre)&&w.forage>0){
    const frio=(colony.coldOut||0)>.05,crew=workers.filter(a=>a.job==='forage'&&!a.dead&&!(frio&&fracaNoFrio(a)));
    crew.sort((a,b)=>Number(!!b.carry)-Number(!!a.carry)||Number(winterForagers.has(b))-Number(winterForagers.has(a))||Number(onSurface(b))-Number(onSurface(a))||a.id-b.id);
    winterForagers.clear();for(const a of crew.slice(0,invernoLivre?Math.ceil(ants.length*.06*w.forage):winterCrewLimit(ants.length)))winterForagers.add(a);
  }else winterForagers.clear();
}

// ---------- atualização das formigas ----------
// Chamado temporário do jogador: segue as rotas reais, sem cavar nem atravessar paredes.
function callAntsAt(wx,wy,preferred=null){
  if(world.fieldsDirty)rebuildFields();
  const col=clamp(Math.floor(wx/CS),1,GW-2),surface=wy<world.top[col]*CS;
  let i=surface?surfCell(col):cellAt(wx,wy);
  if(i<0||i>=NCELL||!world.walk[i]){
    let best=-1,dist=Infinity;
    for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
      const x=col+dx,y=Math.floor(wy/CS)+dy;
      if(x<1||x>=GW-1||y<1||y>=GH-1)continue;
      const j=idx(x,y),d=Math.hypot(dx,dy);
      if(world.walk[j]&&d<dist){best=j;dist=d;}
    }
    i=best;
  }
  const field=travelField(i);if(!field)return null;
  const eligible=a=>!a.dead&&a.caste!=='queen'&&a.caste!=='sol'&&!a.carry&&!a.chore&&!a.task&&!a.leaf&&!a.carc&&!a.pile&&!(a.alarmT>0)&&!(a.fearT>0)&&!['climb','cut','down','nibble','dig'].includes(a.state)&&field[a.ci]!==UNREACH;
  const options=ants.filter(eligible).sort((a,b)=>Number(b===preferred)-Number(a===preferred)||Number(!!b.playerCall)-Number(!!a.playerCall)||field[a.ci]-field[b.ci]);
  if(!options.length)return null;
  const count=Math.min(3,Math.max(1,Math.floor((ants.length-1)/12)),options.length);
  for(const a of ants)if(a.playerCall)a.playerCall=null;
  for(const a of options.slice(0,count)){
    a.playerCall={cell:i,until:colony.time+Math.max(12,field[a.ci]*CS/Math.max(9,a.spd)*2+8),stay:rr(1.2,2.4)};
    a.wp=false;a.pause=0;
  }
  return {x:cx(i)*CS+CS/2,y:antFloorY(i),count};
}
function updatePlayerCall(a,dt){
  const c=a.playerCall;
  if(!c)return false;
  if(a.carry||a.chore||a.task||a.alarmT>0||a.fearT>0||colony.time>c.until){a.playerCall=null;a.wp=false;return false;}
  const f=travelField(c.cell);
  if(!f||f[a.ci]===UNREACH){a.playerCall=null;a.wp=false;return false;}
  const result=follow(a,dt,f,1.25);
  if(result===2){a.playerCall=null;a.wp=false;return false;}
  if(result===1){a.moving=false;a.tap=true;c.stay-=dt;if(c.stay<=0){a.playerCall=null;a.wp=false;}}
  return true;
}
// Descanso opcional em áreas comuns, sem alterar a função da câmara nem criar uma nova necessidade.
function restCell(i){
  if(i<0||i>=NCELL||world.cell[i]!==DUG||world.room[i]!==ROOM_NONE||!world.walk[i]||world.water[i]>.18||world.plan[i]||world.fungus[i]>.02||world.junk[i])return false;
  return true;
}
function restCenter(i){
  if(!restCell(i)||cx(i)<2||cx(i)>GW-3||cy(i)<2||cy(i)>GH-3)return false;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(!restCell(i+dy*GW+dx))return false;
  return true;
}
function restEligible(a){
  return !a.socialActivity&&!a.dead&&!a.hitchHost&&a.caste!=='queen'&&a.caste!=='sol'&&!a.carry&&!a.chore&&!a.task&&!a.playerCall&&!a.leaf&&!a.pile&&!a.carc&&!a.investigateTarget&&!(a.alarmT>0)&&!(a.fearT>0)&&!onSurface(a)&&
    (a.job==='idle'||a.job==='forage'&&['start','out','loiter'].includes(a.state)||a.job==='garden'&&a.state==='go');
}
function endRest(a){a.restVisit=null;a.wp=false;a.pause=0;}
function canQueueAntSleep(a){return !!a&&!a.dead&&!a.gone&&['min','med','sol'].includes(a.caste)&&['leaf','petal'].includes(a.carry)&&!a.sleepAfterWork&&!a.restVisit&&!a.webTrap&&!a.hopperGrip&&!a.alarmT&&!a.fearT&&!colony.alarm&&!colony.starveT;}
function manualSleepEligible(a,queued=false){
  if(!queued&&canQueueAntSleep(a))return true;
  if(!a||a.dead||a.gone||!['min','med','sol','queen','ica','bitu'].includes(a.caste)||(!queued&&a.sleepAfterWork)||(!queued&&brainOf(a).energy>=.48)||a.restVisit||a.brain?.microRestUntil>colony.time||a.reserveHidden||a.webTrap||a.hitchHost||a.hopperGrip||a.carry||a.task||a.chore||a.playerCall||a.royalVisit||a.socialActivity||a.waterTrip||a.alarmT||a.fearT||colony.alarm||colony.starveT)return false;
  if(['ica','bitu'].includes(a.caste))return ['maturing','ready'].includes(a.state)&&!colony.reproFlight;
  if(a.caste==='queen')return !colony.founding&&!a.wings&&a.royalEscape==null&&world.cell[a.ci]===DUG&&world.room[a.ci]===ROOM_ROYAL&&world.water[a.ci]<.18;
  return !a.wings&&!['climb','cut','down','landing'].includes(a.state);
}
function manualRestCell(a,i){if(a.caste==='queen')return i===a.ci&&world.cell[i]===DUG&&world.room[i]===ROOM_ROYAL&&world.water[i]<.18;if(['ica','bitu'].includes(a.caste))return restCell(i)||world.cell[i]===DUG&&world.walk[i]&&world.water[i]<.18&&[ROOM_NURSERY,ROOM_ROYAL].includes(world.room[i]);return restCell(i);}
function requestAntSleep(a,queued=false){if(!queued&&canQueueAntSleep(a)){a.sleepAfterWork=true;a.sleepRetryAt=0;return true;}if(!manualSleepEligible(a,queued))return false;
  const taken=new Set([...ants,...reproductives].filter(o=>o!==a&&o.restVisit).map(o=>o.restVisit.cell));let best=-1,score=Infinity;
  if(a.caste==='queen')best=a.ci;else for(const i of world.stats.dugCells){if(!manualRestCell(a,i)||taken.has(i)||!sameWalkRegion(a.ci,i))continue;const d=Math.abs(cx(i)-cx(a.ci))+Math.abs(cy(i)-cy(a.ci)),cost=d+(restCenter(i)?0:18)+(nestTraffic[i]||0)*5;if(cost<score){best=i;score=cost;}}
  if(best<0)return false;const f=travelField(best);if(!f||f[a.ci]===UNREACH)return false;
  if(!['queen','ica','bitu'].includes(a.caste)){releaseClaim(a);dropCarc(a);a.pile=null;a.plant=null;a.investigateTarget=null;a.guardReserve=false;a.reserveHidden=false;a.exitCol=null;a.state='start';}
  a.wp=false;a.pause=0;a.sleepAfterWork=false;a.restVisit={manual:true,center:best,cell:best,arrived:false,until:colony.time+Math.max(35,f[a.ci]*CS/a.spd*3+20)};return true;
}
function restAI(a,dt){
  const v=a.restVisit;if(!v)return false;
  if((v.manual?(a.dead||a.carry||a.webTrap||a.hopperGrip||a.playerCall||a.alarmT>0||a.fearT>0):!restEligible(a)||!restCenter(v.center))||colony.alarm>0||colony.starveT>0||!(v.manual?manualRestCell(a,v.cell):restCell(v.cell))||colony.time>v.until){endRest(a);return false;}
  if(!v.arrived){
    const f=travelField(v.cell);if(!f){endRest(a);return false;}
    const r=follow(a,dt,f,.8);if(r===2){endRest(a);return false;}
    if(r===1){v.arrived=true;v.until=colony.time+(v.manual?rr(18,25):ECO.winterActive()?rr(12,23):rr(9,19));a.wp=false;a.moving=false;a.turning=false;a.tap=false;a.chew=false;a.headOffset=0;recordEcoAchievement('restVisits');
      if(colony.time>=(colony.restNoticeAt||0)){
        toast('Algumas formigas encontraram um cantinho tranquilo para descansar.','',5,a,'rest');
        colony.restNoticeAt=colony.time+DAY*2;
      }
    }
  }else{a.wp=false;a.moving=false;a.turning=false;a.tap=false;a.chew=false;a.headOffset=0;}
  return true;
}
function updateRestVisits(){
  if(colony.founding||ants.length<12||colony.time<(colony.restCheckAt||0)||colony.alarm>0||colony.starveT>0)return;
  colony.restCheckAt=colony.time+(ECO.winterActive()?rr(10,18):rr(14,23));
  if(fungusTotal()<Math.max(.6,ants.length*.025))return;
  const active=ants.filter(a=>a.restVisit&&!a.dead);
  const winter=ECO.winterActive(),limit=Math.min(8,Math.max(2,Math.floor(ants.length*(winter?.045:.025))));
  if(active.length>=limit)return;
  const free=ants.filter(a=>!a.restVisit&&restEligible(a));
  if(!free.length)return;
  const occupied=new Set(brood.filter(b=>!b.dead&&!b.carried).map(b=>b.ci));
  const usable=i=>restCenter(i)&&![-GW-1,-GW,-GW+1,-1,0,1,GW-1,GW,GW+1].some(d=>occupied.has(i+d));
  let center=active.length?active[0].restVisit.center:-1;
  if(active.length&&!usable(center))return;
  if(center<0||!usable(center)){
    // Procura somente a cada visita, no máximo uma área; túneis estreitos não servem.
    center=-1;let best=Infinity;
    const origin=free[Math.floor(Math.random()*free.length)];
    for(let y=2;y<GH-2;y++)for(let x=2;x<GW-2;x++){
      const i=y*GW+x;if(!usable(i)||!sameWalkRegion(i,origin.ci))continue;
      const d=Math.abs(x-cx(origin.ci))+Math.abs(y-cy(origin.ci))+(nestTraffic[i]||0)*8+(winter?(1-ECO.thermalComfort(i))*40:0);
      if(d<best){best=d;center=i;}
    }
  }
  if(center<0){
    if(ants.length>=24&&colony.time>=(colony.restHintAt||0)){
      toast('Deixe uma câmara escavada sem função para as formigas fazerem pequenas pausas.','',6,null,'rest');
      colony.restHintAt=colony.time+DAY*3;
    }
    return;
  }
  const field=travelField(center);if(!field)return;
  const taken=new Set(active.map(a=>a.restVisit.cell));
  const cells=[center,center-1,center+1,center-GW,center+GW,center-GW-1,center-GW+1,center+GW-1,center+GW+1].filter(i=>restCell(i)&&!occupied.has(i)&&!taken.has(i));
  free.sort((a,b)=>((brainOf(a).energy-brainOf(b).energy)*35)+field[a.ci]-field[b.ci]+(Number(b.job==='idle')-Number(a.job==='idle'))*6);
  let count=active.length;
  for(const a of free){
    if(count>=limit||!cells.length)break;
    if(field[a.ci]===UNREACH||field[a.ci]>45)continue;
    const cell=cells.shift();
    a.restVisit={center,cell,arrived:false,until:colony.time+Math.max(18,field[a.ci]*CS/a.spd*2+12)};a.wp=false;a.pause=0;a.exitCol=null;
    count++;
  }
}
// Caronas raras: usa operárias reais, sem criar população nem gravar referências no save.
function detachHitch(a){
  const h=a.hitchHost;if(!h)return;
  if(h.hitchRider===a)h.hitchRider=null;a.hitchHost=null;
  a.x=h.x;a.y=h.y;a.ci=h.ci;a.wp=false;a.state='start';a.hitchCooldown=colony.time+DAY;
  ensureWalkable(a);
}
function hitchEligible(a){return !a.socialActivity&&a.caste==='min'&&!a.dead&&!a.hitchHost&&!a.royalVisit&&!a.restVisit&&!a.task&&!a.carry&&!a.chore&&!a.playerCall&&!a.leaf&&!a.carc&&!a.pile&&!a.hopperGrip&&!a.alarmT&&!a.fearT&&(['idle','nurse','garden'].includes(a.job)||a.job==='forage'&&['start','out','loiter'].includes(a.state));}
function socialCastesStep(){
  if(colony.founding||ants.length<10||colony.time<(colony.casteSocialAt||0))return;
  colony.casteSocialAt=colony.time+rr(3,5);
  if(colony.alarm>0||colony.rain>.35||colony.starveT>0)return;
  const hosts=ants.filter(a=>!a.dead&&a.caste==='med'&&a.carry==='leaf'&&a.state==='home'&&onSurface(a)&&!a.hitchRider&&colony.time>=(a.hitchAt||0));
  if(!hosts.length)return;
  const riders=ants.filter(a=>hitchEligible(a)&&onSurface(a)&&colony.time>=(a.hitchCooldown||0));
  if(!riders.length)return;
  const limit=Math.min(3,Math.max(1,Math.floor(ants.length/70)));
  let active=ants.filter(a=>a.hitchHost&&!a.dead).length;
  for(const h of hosts.slice(0,12)){
    if(active>=limit)break;
    const a=riders.find(a=>!a.hitchHost&&Math.hypot(a.x-h.x,a.y-h.y)<CS*2);
    if(!a)continue;
    a.hitchHost=h;h.hitchRider=a;h.hitchAt=colony.time+DAY;a.wp=false;active++;
    recordEcoAchievement('leafHitchhikes');unlockFact('carona_folha',false);
  }
}
// ---------- vida social e tarefas espontâneas ----------
const colonyBodies=[],newbornVisits=[],trailDebris=[];
let socialScanAt=0,socialCursor=0;
const SOCIAL_LABELS={groom:'Limpando as antenas',mutual:'Cuidando de outra formiga',share:'Compartilhando alimento',signal:'Trocando informações',birth:'Ajudando uma recém-nascida',newborn:'Recebendo cuidados',relay:'Repassando um fragmento de folha',inspect:'Inspecionando o fungo',body:'Transportando uma formiga morta',debris:'Limpando a trilha'};
function socialLabel(a){const q=a.socialActivity;return q?(q.kind==='birth'&&q.partner===a?SOCIAL_LABELS.newborn:SOCIAL_LABELS[q.kind]||'Interagindo'):'';}
function socialSafe(a){
  return !!a&&!a.dead&&a.caste!=='queen'&&a.caste!=='sol'&&a.caste!=='army'&&!a.wings&&!a.reserveHidden&&!a.webTrap&&!a.hitchHost&&!a.hitchRider&&!a.hopperGrip&&!a.playerCall&&!a.chore&&!a.royalVisit&&!a.restVisit&&!(a.brain?.microRestUntil>colony.time)&&!(a.alarmT>0)&&!(a.fearT>0)&&world.walk[a.ci]&&world.water[a.ci]<.25&&!['climb','down','cut','dig','nibble','fetch','bring','feed','getFood','haul','trash','dumpWaste'].includes(a.state);
}
function socialAvailable(a){
  return socialSafe(a)&&!a.socialActivity&&!a.task&&!a.carry&&!a.leaf&&!a.carc&&!a.pile&&!a.investigateTarget&&colony.time>=(a.socialAt||0)&&
    (a.job==='idle'||a.job==='nurse'&&['rest','decide'].includes(a.state)||a.job==='garden'&&['go','tend'].includes(a.state)||a.job==='forage'&&['start','out','loiter'].includes(a.state));
}
function socialNearby(a,b){
  if(!a||!b||a===b||Math.hypot(a.x-b.x,a.y-b.y)>CS*1.8||!sameWalkRegion(a.ci,b.ci))return false;
  const dx=Math.abs(cx(a.ci)-cx(b.ci)),dy=Math.abs(cy(a.ci)-cy(b.ci));
  return dx+dy<=1;
}
function startSocial(kind,a,partner=null,target=null){
  const duration=kind==='body'||kind==='debris'?60:rr(1.5,3.1);
  const q={kind,leader:a,partner,target,until:colony.time+duration,phase:'approach'};
  a.socialActivity=q;a.wp=false;a.pause=0;
  if(partner){partner.socialActivity=q;partner.wp=false;partner.pause=0;}
  if(target&&(kind==='body'||kind==='debris'))target.claim=q;
  return q;
}
function finishSocial(q,completed=false){
  for(const a of [q.leader,q.partner])if(a&&a.socialActivity===q){a.socialActivity=null;a.socialAt=colony.time+rr(18,38);a.wp=false;a.pause=0;}
  if(q.target?.claim===q)q.target.claim=null;
  if(q.kind==='body'&&!completed&&q.target&&q.phase==='carry'){q.target.ci=q.leader.ci;q.target.x=q.leader.x;q.target.y=q.leader.y;}
}
function socialFact(key,fact){recordEcoAchievement(key);unlockFact(fact,false);}
function shareMemory(a,b){
  const x=brainOf(a),y=brainOf(b);
  if(x.foodUntil>y.foodUntil&&x.food>=0){y.food=x.food;y.foodUntil=x.foodUntil;y.foodOwn=false;}
  else if(y.foodUntil>x.foodUntil&&y.food>=0){x.food=y.food;x.foodUntil=y.foodUntil;x.foodOwn=false;}
  if(x.dangerUntil>y.dangerUntil){y.danger=x.danger;y.dangerUntil=x.dangerUntil;}
  else if(y.dangerUntil>x.dangerUntil){x.danger=y.danger;x.dangerUntil=y.dangerUntil;}
}
function completeSocial(q){
  const a=q.leader,b=q.partner,x=brainOf(a),y=b?brainOf(b):null;
  switch(q.kind){
    case 'groom':x.hygiene=clamp(x.hygiene+.12,0,1);socialFact('selfGrooming','autolimpeza');break;
    case 'mutual':x.hygiene=clamp(x.hygiene+.12,0,1);y.hygiene=clamp(y.hygiene+.16,0,1);socialFact('mutualGrooming','higiene_coletiva');break;
    case 'share':{
      // Só redistribui nutrição/hidratação individual, não cria fungo nem elimina a fome coletiva.
      const transfer=key=>{const v=(x[key]-y[key])*.25;x[key]-=v;y[key]+=v;};
      transfer('hunger');transfer('hydration');socialFact('foodSharing','trofalaxia');break;}
    case 'signal':shareMemory(a,b);socialFact('antennaMeetings','comunicacao_antenas');break;
    case 'birth':y.hygiene=clamp(y.hygiene+.12,0,1);gainExperience(a,'nurse');socialFact('assistedBirths','cuidados_nascimento');break;
    case 'relay':{
      if(a.carry!=='leaf'||b.carry)break;
      b.carry=a.carry;b.leafCol=a.leafCol;b.tx=a.tx;b.lastFood=a.lastFood;b.job='forage';b.state='home';b.dest=null;
      a.carry=null;a.state='out';a.dest=null;socialFact('leafRelays','transporte_cooperativo');break;}
    case 'inspect':gainExperience(a,'garden');socialFact('gardenInspections','inspecao_fungo');break;
  }
  finishSocial(q,true);
}
function rememberBody(a){
  if(a.caste==='queen'||a.gone||!world.walk[a.ci]||!Number.isFinite(a.x)||!Number.isFinite(a.y)||['climb','cut','down'].includes(a.state))return;
  if(colonyBodies.length>=32)return;
  colonyBodies.push({ci:a.ci,x:a.x,y:a.y,h:a.h,s:a.s,caste:a.caste,until:colony.time+DAY*.7,claim:null});markCollectionAttention(colonyBodies[colonyBodies.length-1],true);
}
function socialStep(){
  if(colony.time<socialScanAt)return;socialScanAt=colony.time+rr(2.8,4.5);
  for(let i=newbornVisits.length-1;i>=0;i--)if(newbornVisits[i].claim||newbornVisits[i].ant.dead||newbornVisits[i].until<colony.time)newbornVisits.splice(i,1);
  for(const list of [colonyBodies,trailDebris])for(let i=list.length-1;i>=0;i--)if(list[i].until<colony.time&&!list[i].claim)list.splice(i,1);
  if(colony.founding||colony.alarm>0||colony.starveT>0||ants.length<8)return;
  const max=Math.min(8,Math.max(1,Math.floor(ants.length/(ECO.winterActive()?35:45))));
  let count=0;for(const a of ants)if(a.socialActivity?.leader===a)count++;
  if(count>=max)return;
  // Amostra rotativa limitada; procura parceiros apenas em células próximas.
  const pool=[],buckets=new Map(),carriers=new Map(),n=ants.length,start=socialCursor%n;
  for(const w of ants)if(w.caste==='med'&&w.job==='forage'&&w.state==='home'&&w.carry==='leaf'&&socialSafe(w)&&!w.socialActivity&&colony.time>=(w.socialAt||0)){let list=carriers.get(w.ci);if(!list)carriers.set(w.ci,list=[]);list.push(w);}
  socialCursor=(start+Math.min(n,160))%n;
  for(let k=0;k<Math.min(n,160);k++){
    const a=ants[(start+k)%n];if(!socialAvailable(a))continue;pool.push(a);let list=buckets.get(a.ci);if(!list)buckets.set(a.ci,list=[]);list.push(a);
  }
  const partnerOf=(a,pred=()=>true)=>{
    for(const i of [a.ci,a.ci-1,a.ci+1,a.ci-GW,a.ci+GW])for(const b of buckets.get(i)||[])if(socialAvailable(b)&&pred(b)&&socialNearby(a,b))return b;
    return null;
  };
  // Limpeza de cadáveres apenas quando existe destino sanitário alcançável.
  if(world.stats.trashCells.length&&colonyBodies.length){
    for(const body of colonyBodies){if(body.claim||!world.walk[body.ci]||world.fields.r4[body.ci]===UNREACH)continue;
      const a=pool.find(a=>a.job==='idle'&&sameWalkRegion(a.ci,body.ci));if(a){startSocial('body',a,null,body);count++;break;}}
  }
  if(count>=max)return;
  for(const v of newbornVisits){
    if(v.claim||v.ant.dead||v.ant.socialActivity||!socialAvailable(v.ant))continue;
    const a=pool.find(a=>a.job==='nurse'&&socialNearby(a,v.ant));if(a){v.claim=true;startSocial('birth',a,v.ant);count++;break;}
  }
  if(count>=max)return;
  // Pequenos resíduos decorativos na trilha, sem criar barreiras físicas ou penalidades.
  if(!trailDebris.length&&colony.rain<.25&&Math.random()<.25){
    const a=pool.find(a=>onSurface(a)&&trail[cx(a.ci)]>.3);
    if(a)trailDebris.push({ci:a.ci,x:a.x+2,y:a.y+1,until:colony.time+45,claim:null});
  }
  for(const o of trailDebris){if(o.claim||!world.walk[o.ci])continue;const a=pool.find(a=>onSurface(a)&&socialNearby(a,{ci:o.ci,x:o.x,y:o.y}));if(a){startSocial('debris',a,null,o);count++;break;}}
  if(count>=max)return;
  for(const a of pool){
    if(count>=max)break;if(!socialAvailable(a))continue;
    const x=brainOf(a),b=partnerOf(a),r=Math.random();
    if(!onSurface(a)&&b&&r<.27){startSocial(x.hygiene<.85||brainOf(b).hygiene<.85?'mutual':'signal',a,b);count++;}
    else if(!onSurface(a)&&b&&r<.42&&Math.abs(x.hunger-brainOf(b).hunger)>.18){startSocial('share',a,b);count++;}
    else if(b&&r<.55){startSocial('signal',a,b);count++;}
    else if(x.hygiene<.86&&r<.72){startSocial('groom',a);count++;}
    else if(a.job==='garden'&&world.room[a.ci]===ROOM_GARDEN&&world.fungus[a.ci]>.04&&r<.82){startSocial('inspect',a);count++;}
    else if(r<.9&&a.caste==='min'&&a.job==='forage'&&!exteriorClosed()){
      // Uma cortadeira média entrega sua carga real à mínima, sem duplicar o alimento.
      let carrier=null;for(const i of [a.ci,a.ci-1,a.ci+1,a.ci-GW,a.ci+GW]){carrier=(carriers.get(i)||[]).find(w=>!w.socialActivity&&socialSafe(w)&&socialNearby(w,a));if(carrier)break;}
      if(carrier&&a.caste==='min'&&a.job==='forage'&&!exteriorClosed()){startSocial('relay',carrier,a);count++;}
    }
  }
}
function socialAI(a,dt){
  const q=a.socialActivity;if(!q)return false;
  const b=q.partner,kind=q.kind;
  if(!socialSafe(q.leader)||b&&!socialSafe(b)||colony.alarm>0||colony.starveT>0||((onSurface(a)||b&&onSurface(b))&&colony.rain>.35)){
    finishSocial(q);return false;
  }
  if(kind==='body'||kind==='debris'){
    const o=q.target,list=kind==='body'?colonyBodies:trailDebris;
    if(!list.includes(o)||colony.time>=q.until){finishSocial(q);return false;}
    if(q.phase==='approach'){
      const f=travelField(o.ci),r=f?follow(a,dt,f,.9):2;
      if(r===2){finishSocial(q);return false;}
      if(r===1){a.wp=false;q.phase='carry';q.pickAt=colony.time;q.dropCol=clamp(cx(a.ci)+(cx(a.ci)<GW/2?-2:2),1,GW-2);}
    }else if(kind==='body'){
      const f=world.fields.r4,r=follow(a,dt,f,.85);
      if(r===2){finishSocial(q);return false;}
      if(r===1&&world.room[a.ci]===ROOM_TRASH){list.splice(list.indexOf(o),1);socialFact('bodiesRemoved','necroforese');finishSocial(q,true);}
    }else{
      const r=travelToSurface(a,dt,q.dropCol);
      if(r===2){finishSocial(q);return false;}
      if(r===1){list.splice(list.indexOf(o),1);socialFact('trailCleanups','manutencao_trilhas');finishSocial(q,true);}
    }
    return true;
  }
  if(b&&!socialNearby(q.leader,b)){finishSocial(q);return false;}
  if(colony.time>=q.until){if(a===q.leader)completeSocial(q);return true;}
  a.wp=false;a.moving=false;a.tap=true;a.chew=kind==='groom'||kind==='mutual'||kind==='birth'||kind==='inspect';
  const other=a===q.leader?b:q.leader;
  if(other){const err=angDiff(a.h,Math.atan2(other.y-a.y,other.x-a.x));a.h+=clamp(err,-dt*7,dt*7);}
  return true;
}
// ---------- Formiga presa cava a própria saída ----------
// Se uma formiga fica num bolsão sem ligação com o ninho (desabamento, túnel fechado),
// ela procura a terra mais fina até o túnel mais próximo e cava sozinha.
function presa(a){
  if(a.caste==='queen'||a.dead||a.webTrap||a.hopperGrip||a.hitchHost||a.restVisit?.manual)return false;
  if(!world.walk[a.ci]||world.cell[a.ci]!==DUG)return false;
  return !ligadaAoNinho(a.ci);
}
// Usa os mapas de distância que o jogo já mantém (saída e câmara real): nada de rotular o mundo inteiro.
function ligadaAoNinho(i){
  const f=world.fields;if(!f)return true;
  if(f.out&&f.out[i]!==UNREACH&&!exteriorClosed())return true;
  if(f.r1&&f.r1[i]!==UNREACH)return true;
  if(world.stats.royalCells.length)return false;
  return !!(f.out&&f.out[i]!==UNREACH);
}
function rotaDeFuga(a){
  const alvo=i=>world.walk[i]&&ligadaAoNinho(i);
  const x0=cx(a.ci),y0=cy(a.ci),R=34,dist=new Map(),prev=new Map(),dq=[a.ci];dist.set(a.ci,0);
  while(dq.length){
    const i=dq.shift(),d=dist.get(i);
    if(i!==a.ci&&alvo(i)){const path=[];for(let k=i;k!==a.ci;k=prev.get(k))path.push(k);return path.reverse();}
    const x=cx(i),y=cy(i);
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const nx=x+dx,ny=y+dy;if(nx<1||nx>=GW-1||ny<1||ny>=GH-1||Math.abs(nx-x0)>R||Math.abs(ny-y0)>R)continue;
      const j=ny*GW+nx;const aberto=world.walk[j]&&world.cell[j]===DUG;if(!aberto&&!diggable(j))continue;
      const nd=d+(aberto?0:1);if(nd<(dist.has(j)?dist.get(j):Infinity)){dist.set(j,nd);prev.set(j,i);if(aberto)dq.unshift(j);else dq.push(j);}
    }
  }
  return null;
}
function fugaAI(a,dt){
  const e=a.escape;if(!e)return false;
  if(!presa(a)){a.escape=null;a.state='start';a.wp=false;a.chew=false;colony.selfEscapes=(colony.selfEscapes||0)+1;return false;}
  if(e.k>=e.path.length){a.escape=null;a.escapeCheckAt=colony.time+3;return false;}
  const t=e.path[e.k];
  if(world.cell[t]===DUG&&world.walk[t]){
    a.chew=false;
    if(a.ci===t){e.k++;return true;}
    if(!a.wp||a.nci!==t)setWp(a,t);
    if(stepMove(a,dt,.9))onCellEnter(a);
    else if(!a.wp){e.stuck=(e.stuck||0)+dt;if(e.stuck>3){a.escape=null;a.escapeCheckAt=colony.time+4;}}
    return true;
  }
  if(!diggable(t)){a.escape=null;a.escapeCheckAt=colony.time+4;return false;}
  // cava a próxima célula da rota, virada para ela
  const tx=cx(t)*CS+CS/2,ty=cy(t)*CS+CS/2;a.moving=false;
  a.h+=angDiff(a.h,Math.atan2(ty-a.y,tx-a.x))*Math.min(1,dt*8);a.chew=true;
  world.prog[t]+=dt*digPower(a)*(colony.moist>30?1:.75);
  if(Math.random()<dt*5)sfxAt('dig',a.x,a.y);
  if(Math.random()<dt*8)addFx('dust',tx+rr(-3,3),ty+rr(-3,3));
  if(world.prog[t]>=hardness(t)){digCell(t);a.chew=false;}
  return true;
}
function updateAnt(a, dt) {
  // Não interrompe a entrega nem abandona a carga. A solicitação aguarda um momento seguro.
  if(a.sleepAfterWork&&!a.carry&&colony.time>=(a.sleepRetryAt||0)){a.sleepRetryAt=colony.time+3;if(requestAntSleep(a,true))saveSoon();}
  if(a.restVisit?.manual&&a.caste==='queen'){if(a.royalEscape!=null||!manualRestCell(a,a.ci)||colony.alarm||colony.starveT)endRest(a);else{thinkAnt(a);a.age+=dt;a.moving=false;a.turning=false;a.tap=false;queenAI(a,dt);if(a.moving||a.wp||a.royalEscape!=null)endRest(a);else restAI(a,dt);return;}}
  if(a.restVisit?.manual){ensureWalkable(a);thinkAnt(a);a.age+=dt;a.moving=false;a.turning=false;a.tap=false;if(restAI(a,dt))return;a.age-=dt;}
  if(exteriorClosedFor(a)&&a.caste!=='queen'){
    if(!a.webTrap&&!a.hopperGrip&&!a.hitchHost&&!['climb','down','cut','landing'].includes(a.state))ensureWalkable(a);
    // Attacks explicitly ordered by the player are the sole exception.
    if(!a.carry&&!a.webTrap&&(invaders.length||ecoFoes.length)&&(a.caste==='sol'||a.alarmT>0||world.cell[a.ci]===DUG&&insideDefenseField&&insideDefenseField[a.ci]<12)){
      if(combatMove(a,dt)){a.guardReserve=false;a.reserveHidden=false;a.age+=dt;a.alarmT=Math.max(0,(a.alarmT||0)-dt);return;}
    }
    if(a.wp&&!exteriorEdgeAllowed(a,a.nci))a.wp=false;
    if(a.waterTrip?.phase==='fetch'){a.waterTrip=null;a.wp=false;a.state='start';}
    if(a.waterTrip?.phase==='carry'&&world.walk[a.ci]&&world.cell[a.ci]===AIR){a.age+=dt;a.moving=false;a.turning=false;if(waterCarrierAI(a,dt))return;a.age-=dt;}
    if(a.playerCall&&world.cell[a.playerCall.cell]!==DUG){a.playerCall=null;a.wp=false;}
    if(a.job==='forage'&&!a.carry&&['climb','cut'].includes(a.state)){a.state='down';a.wp=false;}
    if(a.job==='forage'&&!a.carry&&!['climb','down','cut','landing'].includes(a.state)){
      releaseClaim(a);dropCarc(a);a.pile=null;a.plant=null;a.investigateTarget=null;a.investigateUntil=0;a.exitCol=null;a.job='idle';a.state='start';a.wp=false;colony.assignT=0;
    }
    if(a.carry==='soil'&&world.cell[a.ci]===DUG){a.carry=null;a.state='go';a.wp=false;}
    if(winterShelterActive()&&a.job==='dig'&&world.cell[a.ci]===DUG){a.job='idle';a.state='start';a.wp=false;colony.assignT=0;}
    if(world.cell[a.ci]===AIR&&!a.webTrap&&!a.hopperGrip&&!a.hitchHost&&!['climb','down','cut','landing'].includes(a.state)){
      a.guardReserve=false;a.reserveHidden=false;a.age+=dt;
      if(a.socialActivity)finishSocial(a.socialActivity);
      if(a.restVisit)endRest(a);
      if(returnInside(a,dt)){a.shelterRetryAt=0;return;}
      // Procura outra entrada realmente acessível, sem atravessar terra.
      if(colony.time>=(a.shelterRetryAt||0)){a.shelterRetryAt=colony.time+2;a.shelterExit=null;let cost=Infinity;for(const ex of exitOptions()){const f=travelField(ex.i);if(f&&f[a.ci]<cost&&f[a.ci]!==UNREACH){cost=f[a.ci];a.shelterExit=ex.i;}}}
      if(a.shelterExit!=null){const f=travelField(a.shelterExit);if(f&&f[a.ci]!==UNREACH)follow(a,dt,f);}
      return;
    }
  }
  if(a.socialActivity&&(!socialSafe(a)||colony.alarm>0||colony.starveT>0))finishSocial(a.socialActivity);
  if(a.webTrap){a.age+=dt;a.wp=false;a.moving=false;a.turning=false;a.tap=false;a.chew=false;a.lastStepAt=-Infinity;return;}
  if(!a.escape&&colony.time>=(a.escapeCheckAt||0)){a.escapeCheckAt=colony.time+rr(2.5,4.5);if(presa(a)){const path=rotaDeFuga(a);if(path&&path.length){a.escape={path,k:0};releaseClaim(a);dropCarc(a);clearTask(a);a.wp=false;}else a.escapeCheckAt=colony.time+20;}}
  if(a.escape&&!a.dead){a.age+=dt;if(fugaAI(a,dt))return;a.age-=dt;}
  if(a.hitchHost){
    const h=a.hitchHost;
    if(h.dead||h.carry!=='leaf'||h.state!=='home'||!onSurface(h)||colony.alarm>0||a.alarmT>0||a.playerCall||a.chore){detachHitch(a);}
    else{a.age+=dt;a.x=h.x;a.y=h.y;a.ci=h.ci;a.h=h.h;a.moving=false;a.tap=true;return;}
  }
  if(a.caste==='sol'&&a.guardReserve){ensureWalkable(a);a.age+=dt;if(soldierReserveAI(a,dt)){if(a.reserveHidden){const b=brainOf(a);b.energy=Math.min(1,b.energy+dt*.025);}return;}a.age-=dt;}
  thinkAnt(a);
  a.age += dt; a.moving = false; a.turning=false; a.tap = false;a.headOffset=(a.headOffset||0)*Math.exp(-dt*8);
  if(a.hopperGrip&&ECO.hopperAntAI(a,dt))return;
  if(!['climb','cut','down','landing'].includes(a.state)&&!a.wings&&!a.hopperGrip){
    if(!Number.isFinite(a.x)||!Number.isFinite(a.y)){a.x=cx(a.ci)*CS+CS/2;a.y=antFloorY(a.ci);a.wp=false;}
    if(a.x<CS||a.x>WW-CS||onSurface(a)&&Math.abs(a.y-antFloorY(a.ci))>CS*2){placeOnSurface(a);}
    if(a.wp&&(!world.walk[a.nci]||!Number.isFinite(a.wx)||!Number.isFinite(a.wy)))a.wp=false;
  }
  ensureWalkable(a);
  if(a.waterTrip&&waterCarrierAI(a,dt))return;
  if(a.restVisit&&!restEligible(a))endRest(a);
  if (a.alarmT > 0) { a.alarmT -= dt; if ((invaders.length || ecoFoes.length) && a.caste !== 'queen' && !a.carry) { if (combatMove(a, dt)) return; } }
  if (a.fearT > 0) a.fearT -= dt;
  if (a.chore && choreAI(a, dt)) return;
  if(a.socialActivity&&(a.playerCall||a.chore||a.alarmT>0||a.fearT>0))finishSocial(a.socialActivity);
  if(updatePlayerCall(a,dt))return;
  if(socialAI(a,dt))return;
  if(restAI(a,dt))return;
  if(royalWorkerAI(a,dt))return;
  const b=brainOf(a);
  if(b.microRestUntil>colony.time){if(a.job==='idle'&&!a.carry&&!a.playerCall&&!a.chore&&!a.task&&!a.alarmT&&!a.fearT&&!colony.alarm&&!colony.starveT&&restCell(a.ci)){a.wp=false;a.moving=false;a.turning=false;a.tap=false;a.chew=false;a.headOffset=0;return;}b.microRestUntil=0;}
  switch (a.job) {
    case 'queen': return queenAI(a, dt);
    case 'forage': return forageAI(a, dt);
    case 'dig': return digAI(a, dt);
    case 'garden': return gardenAI(a, dt);
    case 'nurse': return nurseAI(a, dt);
    case 'guard': return guardAI(a, dt);
    default: return idleAI(a, dt);
  }
}
// Transporte manual: as mesmas operárias atravessam a entrada e os túneis.
function waterCarrierEligible(a){
  return !a.dead&&['min','med'].includes(a.caste)&&!a.waterTrip&&!a.carry&&!a.chore&&!a.task&&!a.playerCall&&!a.restVisit&&!a.royalVisit&&!a.socialActivity&&!a.hitchHost&&!a.hopperGrip&&!a.webTrap&&!a.leaf&&!a.plant&&!a.pile&&!a.carc&&!(a.alarmT>0)&&!(a.fearT>0)&&!['climb','cut','down','nibble','landing'].includes(a.state);
}
function waterCarrierPlan(target){
  if(exteriorClosed())return null;
  const opts=exitOptions().filter(e=>sameWalkRegion(e.i,target));
  if(!opts.length)return null;
  opts.sort((a,b)=>Math.abs(cx(target)-a.x)-Math.abs(cx(target)-b.x));
  const source=opts[0].i,field=travelField(source);if(!field)return null;
  const workers=ants.filter(a=>waterCarrierEligible(a)&&field[a.ci]!==UNREACH).sort((a,b)=>(onSurface(a)?0:10000)+field[a.ci]-(onSurface(b)?0:10000)-field[b.ci]).slice(0,5);
  if(!workers.length)return null;
  const rooms=[target,...world.stats.gardenCells,...world.stats.nurseryCells,...world.stats.royalCells].filter(i=>world.cell[i]===DUG&&world.walk[i]&&world.water[i]<.03&&field[i]!==UNREACH);
  const unique=[],seen=new Set();for(const i of rooms){const key=world.chamberAt[i]>=0?world.chamberAt[i]:i+NCELL;if(seen.has(key))continue;seen.add(key);unique.push(i);if(unique.length===workers.length)break;}
  return {source,workers,targets:workers.map((_,k)=>unique[k%Math.max(1,unique.length)]??target)};
}
function dispatchWaterCarrier(a,source,target,volume=1){
  if(exteriorClosed())return false;
  if(!waterCarrierEligible(a)||!world.walk[source]||world.cell[source]!==AIR||world.cell[target]!==DUG||!sameWalkRegion(source,target)||!sameWalkRegion(a.ci,source))return false;
  const loaded=a.ci===source;a.waterTrip={source,target,phase:loaded?'carry':'fetch',until:colony.time+DAY*2,volume:clamp(Number.isFinite(volume)?volume:1,.38,1)};if(loaded)a.carry='water';a.wp=false;a.state=loaded?'waterCarry':'waterFetch';a.patrolCell=null;a.chew=false;return true;
}
function waterCarrierAI(a,dt){
  const trip=a.waterTrip;if(!trip)return false;
  const finish=()=>{a.waterTrip=null;if(a.carry==='water')a.carry=null;a.wp=false;a.state='start';saveSoon();};
  if(colony.time>trip.until||colony.alarm>0||a.alarmT>0||a.fearT>0||!world.walk[trip.source]||world.cell[trip.source]!==AIR||world.cell[trip.target]!==DUG||!world.walk[trip.target]){finish();return false;}
  const target=trip.phase==='carry'?trip.target:trip.source,field=travelField(target);
  if(!field||field[a.ci]===UNREACH){finish();return false;}
  const result=follow(a,dt,field,trip.phase==='carry'?.88:1);
  if(result===2){finish();return false;}
  if(result!==1)return true;
  if(trip.phase==='fetch'){trip.phase='carry';a.carry='water';a.state='waterCarry';a.wp=false;saveSoon();return true;}
  const volume=clamp(Number.isFinite(trip.volume)?trip.volume:1,.38,1);colony.moist=Math.max(colony.moist,Math.min(48,colony.moist+3*volume));brainOf(a).hydration=Math.min(1,(brainOf(a).hydration||0)+.12*volume);
  for(let k=0;k<7;k++)addFx('sparkle',a.x+rr(-5,5),a.y+rr(-4,3),rr(.6,1.1));
  finish();sfx('careWater');return true;
}
function goHomeIdle(a, dt) {
  const f = world.fields.r1;
  if (f[a.ci] !== UNREACH && f[a.ci] > 3) { follow(a, dt, f); return; }
  wander(a, dt);
}
function idleAI(a, dt) {
  if (a.carry) return dropCarry(a, dt);
  if(world.stats.dug>0)patrolNest(a,dt);else wander(a,dt);
}
function dropCarry(a, dt) {
  // carga sem destino: leva para o jardim/real ou larga
  const f = ['leaf','petal','seed','fruit','morsel'].includes(a.carry) ? world.fields.r2 : world.fields.r1;
  const r = follow(a, dt, f);
  if (r === 1 || r === 2) { if (['leaf','petal','seed','fruit','morsel'].includes(a.carry)) depositLeafCulture(r===1?a.ci:null,false,a); a.carry = null; }
}

function broodCapacity(){
  const dry=world.stats.nurseryCells.reduce((n,i)=>n+Number(!!world.walk[i]&&world.water[i]<.3&&(!queen||sameWalkRegion(i,queen.ci))),0);
  const nurses=ants.filter(a=>!a.dead&&a.job==='nurse').length;
  const space=Math.floor(6+dry*1.5+world.stats.royalCells.length*.25),care=Math.floor(6+nurses*3+ants.length*.30);
  return {dry,nurses,space,care,cap:Math.max(3,Math.min(space,care))};
}
// Cuidados reais: dados escalares opcionais, compatíveis com saves v2.
function royalCareInit(){
  if(colony.royalCareVersion===1)return;
  colony.royalCareVersion=1;colony.royalNutrition=85;colony.royalHygiene=90;
  colony.royalCareAt=0;colony.royalRestAt=colony.time+rr(15,30);
  colony.royalComfortTime=0;colony.royalFedTime=0;
}
// Fechar estas células separaria a rainha da saída, do jardim ou do berçário?
function wouldIsolateQueen(cells){
  if(!queen||queen.dead||colony.founding||world.cell[queen.ci]!==DUG)return false;
  const shut=new Set(cells),flood=skip=>{
    const seen=new Uint8Array(NCELL),list=[queen.ci];seen[queen.ci]=1;let out=false,rooms=0;
    for(let k=0;k<list.length;k++){
      const i=list[k];if(world.room[i]===ROOM_GARDEN||world.room[i]===ROOM_NURSERY)rooms++;
      for(const j of [i-1,i+1,i-GW,i+GW]){
        if(world.cell[j]===AIR&&world.walk[j])out=true;
        if(seen[j]||world.cell[j]!==DUG||world.block[j]||skip&&shut.has(j))continue;
        seen[j]=1;list.push(j);
      }
    }
    return {out,rooms};
  };
  const before=flood(false),after=flood(true);
  return before.out&&!after.out||after.rooms<before.rooms;
}
// Se a rainha ficar separada, as operárias reabrem o caminho mais curto até ela.
let queenCut=null;
function keepQueenLinked(){
  if(world.fieldsDirty||!queen||queen.dead||colony.founding||world.cell[queen.ci]!==DUG||!world.walk[queen.ci]){return;}
  const rooms=[...world.stats.gardenCells,...world.stats.nurseryCells].filter(i=>world.walk[i]);
  const home=i=>world.fields.out[i]!==UNREACH;
  if(home(queen.ci)&&(!rooms.length||rooms.some(i=>sameWalkRegion(i,queen.ci)))){queenCut=null;return;}
  if(!queenCut||queenCut.colony!==colony)queenCut={colony,at:colony.time,path:null};
  if(colony.time-queenCut.at<6)return;
  if(!queenCut.path?.some(i=>world.cell[i]===SOIL)){
    const goal=new Set(rooms.filter(i=>home(i)&&!sameWalkRegion(i,queen.ci))),any=!goal.size;
    const ok=i=>any?home(i):[...goal].some(g=>sameWalkRegion(g,i));
    const prev=new Int32Array(NCELL).fill(-1),list=[];
    for(const i of world.stats.dugCells)if(sameWalkRegion(i,queen.ci)){prev[i]=i;list.push(i);}
    let end=-1;
    for(let k=0;k<list.length&&end<0;k++){
      const i=list[k];
      for(const j of [i-1,i+1,i-GW,i+GW]){
        if(cx(j)<1||cx(j)>GW-2||cy(j)>GH-3||prev[j]!==-1||world.block[j]||journeyReserved(j)||world.treasure.has(j))continue;
        if(world.cell[j]===DUG&&world.walk[j]&&ok(j)){end=i;break;}
        if(world.cell[j]===DUG||world.cell[j]===SOIL&&cy(j)>world.top[cx(j)]+2){prev[j]=i;list.push(j);}
      }
    }
    queenCut.path=[];
    for(let i=end;i>=0&&prev[i]!==i;i=prev[i])if(world.cell[i]===SOIL)queenCut.path.push(i);
    for(const i of queenCut.path)if(!world.plan[i]){world.plan[i]=1;world.planDirty=true;}
    if(!queenCut.path.length){queenCut.at=colony.time;return;}
    ECO.log('as operárias abriram caminho até a rainha');
  }
  // Se ninguém conseguir chegar à obra, o caminho abre aos poucos assim mesmo.
  if(colony.time-queenCut.at>DAY*.2){const i=queenCut.path.find(i=>world.cell[i]===SOIL);if(i!=null)digCell(i);}
}
// Lugares livres ao lado da rainha, dentro da câmara, para quem faz companhia.
function courtSpot(a){
  const taken=new Set(ants.filter(o=>o!==a&&o.royalVisit?.spot!=null).map(o=>o.royalVisit.spot));
  const spots=world.stats.royalCells.filter(i=>{const d=Math.abs(cx(i)-cx(queen.ci))+Math.abs(cy(i)-cy(queen.ci));return d>=2&&d<=5&&world.walk[i]&&world.water[i]<.2&&!taken.has(i)&&sameWalkRegion(i,queen.ci);});
  return spots.length?pick(spots):null;
}
function royalEligible(a){
  return !a.socialActivity&&!a.dead&&!a.hitchHost&&a.caste!=='queen'&&a.caste!=='sol'&&['idle','nurse','garden'].includes(a.job)&&!a.carry&&!a.task&&!a.chore&&!a.playerCall&&!a.restVisit&&!a.hopperGrip&&!(a.alarmT>0)&&!(a.fearT>0);
}
function royalCareStep(dt){
  royalCareInit();
  if(!queen||queen.dead||colony.founding)return;
  colony.royalNutrition=clamp(colony.royalNutrition-dt*.045,0,100);
  // A higiene é bem-estar, não requisito para postura. Autolimpeza mantém um piso natural.
  const hygiene=Number.isFinite(colony.royalHygiene)?colony.royalHygiene:90;
  colony.royalHygiene=clamp(hygiene+dt*(hygiene<68?.055:-.018),0,100);
  if(world.cell[queen.ci]===DUG&&world.water[queen.ci]<.2&&colony.moist>=22&&colony.moist<=95)colony.royalComfortTime+=dt;
  else colony.royalComfortTime=0;
  if(colony.royalNutrition>=70)colony.royalFedTime+=dt;else colony.royalFedTime=0;
  if(colony.time<colony.royalCareAt)return;
  colony.royalCareAt=colony.time+2;
  // Pilha que não diminui por um bom tempo (ninho com caminho ruim, por exemplo): acomoda direto.
  if(royalPile()>24){colony.royalPileSince=colony.royalPileSince||colony.time;if(colony.time-colony.royalPileSince>DAY*.2){settleRoyalBrood(royalPile()-12);colony.royalPileSince=0;}}
  else colony.royalPileSince=0;
  COLONY_CARE.royalOpportunityStep();
  keepQueenLinked();
  const n=ants.length-1,limit=n<6?0:Math.min(6,Math.max(n>=12?2:1,Math.floor(n*.08)));
  const active=ants.filter(a=>a.royalVisit&&a.royalVisit.phase!=='court'&&royalEligible(a)&&a.royalVisit.until>colony.time);
  if(active.length>=limit||colony.alarm>0||colony.starveT>0)return;
  const f=travelField(queen.ci);if(!f)return;
  const free=ants.filter(a=>royalEligible(a)&&!a.royalVisit&&f[a.ci]!==UNREACH&&colony.time>=(a.royalCooldown||0));
  free.sort((a,b)=>f[a.ci]-f[b.ci]+(a.caste==='min'?-3:0)-(b.caste==='min'?-3:0));
  for(const a of free.slice(0,limit-active.length)){
    const feed=colony.royalNutrition<82&&fungusTotal()>.5&&!active.some(v=>v.royalVisit.feed);
    a.royalVisit={feed,phase:feed?'food':'approach',until:colony.time+35+f[a.ci]*.7,care:0};a.wp=false;
    active.push(a);
  }
}
const naturalFeedSoundAt={larva:-Infinity,queen:-Infinity};
function naturalFeedingSound(a){
  if(S.mode!=='play'||S.paused||!a||!Number.isFinite(a.x)||!Number.isFinite(a.y))return;
  const now=performance.now(),kind=a.type==='larva'?'larva':'queen';if(now-naturalFeedSoundAt[kind]<1600)return;
  const p=toScreen(a.x,a.y);if(p.x<0||p.y<0||p.x>SW||p.y>SH)return;
  if(!SND.ctx||SND.ctx.state!=='running'||!audioForeground())return;naturalFeedSoundAt[kind]=now;sfx(kind==='larva'?'larvaEat':'careEat');
}
function royalWorkerAI(a,dt){
  const v=a.royalVisit;if(!v)return false;
  const finish=()=>{a.royalVisit=null;a.royalCooldown=colony.time+rr(12,25);a.wp=false;a.state='start';};
  if(!queen||queen.dead||colony.founding||v.until<=colony.time||!royalEligible(a)||colony.alarm>0||colony.starveT>0){finish();return false;}
  if(v.phase==='food'){
    const r=follow(a,dt,world.fields.r2);
    if(r===2){finish();return false;}
    if(r===1){if(!takeFungus(.025,a.ci)){finish();return false;}v.phase='approach';a.wp=false;}
    return true;
  }
  if(v.phase==='court'){
    // Corte: depois do cuidado, algumas ficam um pouco ao lado dela.
    const route=travelField(v.spot);if(!route||route[a.ci]===UNREACH||world.water[v.spot]>.25){finish();return false;}
    if(route[a.ci]>0){follow(a,dt,route,.7);return true;}
    a.wp=false;a.moving=false;a.tap=colony.time%6<1.5;
    a.h+=angDiff(a.h,Math.atan2(queen.y-a.y,queen.x-a.x))*Math.min(1,dt*3);
    return true;
  }
  const f=travelField(queen.ci);if(!f||f[a.ci]===UNREACH){finish();return false;}
  if(f[a.ci]>0){follow(a,dt,f,.85);return true;}
  a.wp=false;a.moving=false;a.tap=true;
  a.h+=angDiff(a.h,Math.atan2(queen.y-a.y,queen.x-a.x))*Math.min(1,dt*3);
  queen.tap=true;v.care+=dt;
  if(v.care>=2.5){
    if(v.feed){colony.royalNutrition=clamp(colony.royalNutrition+12,0,100);queen.royalActivity='Alimentando-se';queen.royalActivityUntil=colony.time+3;naturalFeedingSound(queen);}
    else{colony.royalHygiene=clamp(colony.royalHygiene+8,0,100);queen.royalActivity='Recebendo higiene';queen.royalActivityUntil=colony.time+3;}
    recordEcoAchievement('royalCareVisits');unlockFact('corte_real',false);
    const court=ants.filter(o=>o.royalVisit?.phase==='court').length,spot=court<Math.min(5,Math.max(1,Math.floor(ants.length*.06)))?courtSpot(a):null;
    if(spot!=null){v.phase='court';v.spot=spot;v.until=colony.time+rr(14,28);a.wp=false;}else finish();
  }
  return true;
}
function queenAI(a, dt) {
  const f=world.fields.r1;
  if(colony.founding){foundingFungus(a,dt);if(colony.foundStep<2)return foundingQueen(a,dt);}
  royalCareInit();
  if(colony.founding){a.royalActivity='Cuidando da primeira cria';}
  else if(colony.time>=(a.royalActivityUntil||0))a.royalActivity='Em repouso';
  colony.layT-=dt;
  // Migração somente em risco de inundação; não altera a câmara de saves saudáveis.
  if(!colony.founding&&(world.water[a.ci]>.4||a.royalEscape!=null)){
    if(a.royalEscape==null||!world.walk[a.royalEscape]||world.water[a.royalEscape]>.2){
      const opts=[...world.stats.royalCells,...world.stats.gardenCells,...world.stats.nurseryCells].filter(i=>world.walk[i]&&world.water[i]<.15&&sameWalkRegion(i,a.ci));
      opts.sort((i,j)=>Math.abs(cx(i)-cx(a.ci))+Math.abs(cy(i)-cy(a.ci))-Math.abs(cx(j)-cx(a.ci))-Math.abs(cy(j)-cy(a.ci)));
      a.royalEscape=opts[0]??null;
      if(a.royalEscape!=null)toast('A rainha procura abrigo em uma câmara seca.','alert',5,a);
    }
    if(a.royalEscape!=null){
      const route=travelField(a.royalEscape);a.royalActivity='Procurando abrigo';
      if(route&&route[a.ci]!==UNREACH){
        if(follow(a,dt,route,.65)===1){a.royalEscape=null;a.royalShelterUntil=colony.time+DAY;recordEcoAchievement('royalRescues');unlockFact('rainha_abrigo',false);}
        return;
      }a.royalEscape=null;
    }
  }
  const sheltered=a.royalShelterUntil>colony.time&&world.water[a.ci]<.2;
  if(sheltered)a.wp=false;
  if(!sheltered&&f[a.ci]!==UNREACH&&f[a.ci]>0){follow(a,dt,f,1);return;}
  // Centro seguro da câmara real: evita a rainha ficar nas bordas/entrada.
  if(!sheltered&&world.room[a.ci]===ROOM_ROYAL){
    if(a.royalCenter==null||!world.walk[a.royalCenter]||world.room[a.royalCenter]!==ROOM_ROYAL||world.chamberAt[a.royalCenter]!==world.chamberAt[a.ci]||world.water[a.royalCenter]>.3){
      a.royalVer=world.fieldsVer;
      const room=world.chambers[world.chamberAt[a.ci]], cells=room?.cells||world.stats.royalCells;
      let sx=0,sy=0,n=0;for(const i of cells){sx+=cx(i);sy+=cy(i);n++;}
      let best=a.ci,cost=Infinity;
      for(const i of cells){if(!world.walk[i]||world.water[i]>.3)continue;let walls=0;for(const d of [-1,1,-GW,GW])if(world.room[i+d]!==ROOM_ROYAL||world.cell[i+d]!==DUG)walls++;
        const c=(cx(i)-sx/Math.max(1,n))**2+(cy(i)-sy/Math.max(1,n))**2+walls*12;
        if(c<cost){best=i;cost=c;}}
      a.royalCenter=best;a.wp=false;
    }
    const center=a.royalCenter, distance=Math.abs(cx(center)-cx(a.ci))+Math.abs(cy(center)-cy(a.ci));
    if(distance>1){const route=travelField(center);if(route&&route[a.ci]!==UNREACH)follow(a,dt,route,.8);}
    else if(a.wp){if(!colony.founding){a.royalActivity='Ajustando posição';a.royalActivityUntil=colony.time+.4;}if(stepMove(a,dt,.35))onCellEnter(a);}
    else if(!colony.founding&&colony.time>=(a.royalMoveAt??(a.royalMoveAt=colony.time+rr(12,20)))&&a.royalActivity==='Em repouso'){
      a.royalMoveAt=colony.time+rr(18,32);
      const opts=[a.ci-1,a.ci+1,a.ci-GW,a.ci+GW].filter(i=>world.walk[i]&&world.room[i]===ROOM_ROYAL&&world.chamberAt[i]===world.chamberAt[a.ci]&&world.water[i]<.15&&Math.abs(cx(i)-cx(center))+Math.abs(cy(i)-cy(center))<=1);
      if(opts.length){setWp(a,pick(opts));a.royalActivity='Ajustando posição';a.royalActivityUntil=colony.time+.4;}
    }
    else if(colony.founding&&Math.random()<dt*.7){const opts=[a.ci-1,a.ci+1,a.ci-GW,a.ci+GW].filter(i=>world.walk[i]&&world.room[i]===ROOM_ROYAL&&world.water[i]<.25&&Math.abs(cx(i)-cx(center))+Math.abs(cy(i)-cy(center))<=1);if(opts.length)setWp(a,pick(opts));}
  }else if(colony.founding)wander(a,dt*.5,ROOM_ROYAL);
  if(colony.founding&&(!colony.seeded||world.cell[a.ci]!==DUG||world.room[a.ci]!==ROOM_ROYAL||world.water[a.ci]>.25))return;
  if(colony.layT>0||world.cell[a.ci]!==DUG||world.room[a.ci]!==ROOM_ROYAL)return;
  rainhaPoe(a);
}
// Uma postura e o intervalo até a próxima. Também usada no cálculo do tempo fora.
function rainhaPoe(a){
  const {cap}=broodCapacity(),food=fungusTotal(),pop=ants.length;
  const healthy=food>Math.max(2,pop*.065)&&colony.moist>=22&&colony.moist<=95;
  // Uma postura por vez em colônias pequenas e médias. Só colônias realmente grandes
  // ganham escala suficiente para repor as perdas naturais, sem nascer tudo de uma vez.
  const scale=Math.sqrt(1+pop/600);
  const rate=colony.founding?rr(12,18):healthy?rr(6,9.5)/scale:food>2?rr(8.5,13):rr(13,20);
  colony.layT=rate/(typeof COLONY_JOURNEY!=='undefined'&&!colony.founding?COLONY_JOURNEY.bonus('birth'):1);
  const spaceFactor=clamp(world.stats.dug/Math.max(1,pop*.65),.2,1);
  const gardenFactor=clamp(world.stats.gardenCells.length/Math.max(1,pop*.4),.2,1);
  const expected=(1+pop/2400)*Math.min(spaceFactor,gardenFactor);
  // Teto suave: o crescimento acompanha o tamanho do ninho e do jardim (sem limite fixo).
  const crowd=Math.min(spaceFactor,gardenFactor);if(!colony.founding&&crowd<1)colony.layT/=Math.max(.15,crowd*crowd);
  // Capacidade do entorno: a vegetação disponível sustenta um tamanho de colônia.
  // Perto do limite a rainha espaça as posturas (crescimento logístico); plantar amplia o limite.
  if(!colony.founding){
    // Teto do aparelho: a colônia não cresce além do que este celular/computador roda bem.
    const teto=Number.isFinite(S.tetoFormigas)?S.tetoFormigas:MAX_ANTS;
    const K=Math.min(colonyCarryingCapacity(),teto),room=1-pop/K;
    if(room<.5)colony.layT/=Math.max(.08,room*2);
    if(ECO.winterActive())colony.layT*=1.7;
    if(colony.observationMode===true){
      const limiteObs=observationPopulationLimit();
      const plano=observationPopulationPlan(pop,limiteObs,colonyCarryingCapacity(),ECO.winterActive());
      // Uma postura gradual, sem multiplicadores de velocidade ou lotes.
      // A reserva permite renovar a geração mesmo quando o limite foi alcançado.
      colony.layT=plano.interval*rr(.95,1.15);
      if(!healthy&&pop>4)colony.layT*=1.6;
      if(pop>=limiteObs*.95&&!colony.tetoAvisado){colony.tetoAvisado=1;ECO.log('a colônia chegou à maturidade: a rainha passa a repor as perdas');try{window.MF_TESOUROS?.anotar('marco','formiga','Uma colônia madura','A colônia atingiu seu tamanho de equilíbrio. A rainha repõe as perdas.');}catch(_){}}
      if(pop>limiteObs||brood.length>=Math.min(cap,Math.max(0,plano.target-pop)+plano.nurseryReserve))return;
    }
  }
  const naturalBatch=Math.max(1,Math.floor(expected)+Number(Math.random()<expected%1));
  const batch=colony.founding||!healthy||colony.observationMode===true?1:naturalBatch;
  const replacement=Math.max(8,Math.ceil(pop*.025));
  const foundingCap=colony.founding?Math.min(cap,Math.max(1,7-Math.min(6,colony.born))):cap;
  const limite=colony.observationMode===true&&!colony.founding?observationPopulationLimit():Math.min(MAX_ANTS,Number.isFinite(S.tetoFormigas)?Math.round(S.tetoFormigas*1.05):MAX_ANTS);
  const count=Math.min(batch,foundingCap-brood.length,Math.max(0,limite-pop+replacement-brood.length));
  if(pop>=limite&&brood.length>=replacement)return;
  for(let k=0;k<count&&(food>.25||colony.reserve>0);k++){
    if(colony.founding&&colony.reserve<1.2&&food<=.25)break;
    // Os ovos ficam num cantinho da câmara, a 2–3 passos dela, não embaixo da rainha.
    const qx=cx(a.ci),qy=cy(a.ci),ninhoOvos=[];
    for(const i of world.stats.royalCells){const d=Math.abs(cx(i)-qx)+Math.abs(cy(i)-qy);if(d>=2&&d<=3&&world.walk[i]&&world.water[i]<.25&&world.chamberAt[i]===world.chamberAt[a.ci])ninhoOvos.push(i);}
    const egg=newBrood('egg',ninhoOvos.length?pick(ninhoOvos):a.ci);brood.push(egg);
    a.royalActivity='Pondo ovos';a.royalActivityUntil=colony.time+3; a.tap=true;
    recordEcoAchievement('royalEggs');unlockFact('rainha_postura',false);
    if(colony.reserve>0)colony.reserve=Math.max(0,colony.reserve-(colony.founding?.5:1));
  }
}
function broodGrowthNotice(){
  if(colony.founding||ants.length<5||colony.time<(colony.broodNoticeT||0))return;
  const c=broodCapacity(),f=fungusTotal(),n=brood.length;
  let msg='',needsCare=false;
  if(ants.length>=MAX_ANTS)msg='A colônia tem 10 mil adultas. Novas formigas vão ocupar as vagas que surgirem.';
  else if(!c.dry)msg='Crie um berçário seco e ligado aos túneis.';
  else if(world.stats.dug<ants.length*.65)msg='Falta espaço no ninho. Amplie os túneis e as câmaras.';
  else if(world.stats.gardenCells.length<ants.length*.4)msg='A colônia cresceu. Amplie os jardins de fungos.';
  else if(n>=c.space*.82)msg='O berçário está quase cheio. Amplie ou crie outro.';
  else if(f<Math.max(.6,ants.length*.012))msg='Falta alimento para as crias. Plante mudas para abastecer o jardim.';
  else if(colony.weights.nurse<4&&(n>=c.care*.85||brood.filter(b=>b.type==='larva'&&b.hunger>1.1).length>Math.max(3,n*.25))){needsCare=true;msg='As babás estão ocupadas. Em Divisão de tarefas, dê prioridade às crias.';}
  if(msg){toast(msg,'',6,null,needsCare?'tasks':null,null,needsCare?'nurse':null);colony.broodNoticeT=colony.time+DAY*.85;}
  else colony.broodNoticeT=colony.time+15;
}
function repairFoundingPlan(a){
  if(!colony.founding||colony.foundStep>=2||!world.stats.plan||world.fields.dig[a.ci]!==UNREACH)return false;
  // Only reconnect a planned chamber when the queen has exhausted reachable digging.
  if(colony.time<(colony.foundingPlanRetry||0))return false;colony.foundingPlanRetry=colony.time+5;
  let best=-1,dist=Infinity;
  for(let i=0;i<NCELL;i++)if(world.plan[i]&&diggable(i)){
    const d=Math.abs(cx(i)-cx(a.ci))+Math.abs(cy(i)-cy(a.ci));if(d<dist){best=i;dist=d;}
  }
  if(best<0)return false;
  // Find a short corridor from any reachable free cell to the isolated blueprint.
  const queue=[best],prev=new Map([[best,-1]]);let end=-1;
  for(let k=0;k<queue.length&&queue.length<4000;k++){
    const i=queue[k];if(world.walk[i]&&sameWalkRegion(i,a.ci)){end=i;break;}
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const x=cx(i)+dx,y=cy(i)+dy;if(x<1||x>=GW-1||y<1||y>=GH-2)continue;const j=idx(x,y);
      if(prev.has(j)||(!world.walk[j]&&!diggable(j)))continue;prev.set(j,i);queue.push(j);
    }
  }
  if(end<0)return false;
  for(let i=end;i>=0;i=prev.get(i)){if(diggable(i)&&!world.plan[i])world.plan[i]=1;}
  world.fieldsDirty=world.planDirty=true;a.wp=false;a.state='start';rebuildFields();return true;
}
function foundingFungus(a,dt){
  if(!colony.founding)return;
  if(!colony.seeded){
    const cells=world.stats.gardenCells.filter(i=>world.walk[i]&&world.water[i]<.25&&sameWalkRegion(i,a.ci));
    if(!cells.length||colony.reserve<1)return;
    // Older founding saves may already contain a living culture; do not duplicate it.
    if(fungusTotal()<=.001){
      let remaining=.8;
      for(const i of cells.slice(0,2)){const amount=Math.min(remaining,1-world.fungus[i]);world.fungus[i]+=amount;fungusDelta(amount);remaining-=amount;}
      colony.reserve=Math.max(0,colony.reserve-.5);
    }
    colony.seeded=true;colony.foundFungusAt=colony.time;colony.layT=0;
    unlockFact('agricultoras',false);saveSoon();
  }
  if(fungusTotal()>.005&&fungusTotal()<2.2&&colony.reserve>1&&colony.moist>25&&colony.moist<95){
    const made=growFungus(Math.min(.025*dt,colony.reserve/2),a.ci);
    colony.reserve=Math.max(0,colony.reserve-made*2);
  }
}
function foundingFirstEgg(a){
  if(!colony.founding||!colony.seeded||colony.born>0||brood.some(b=>!b.dead)||colony.reserve<1.2)return false;
  if(world.cell[a.ci]!==DUG||world.room[a.ci]!==ROOM_ROYAL||world.water[a.ci]>.25)return false;
  const safe=world.stats.royalCells.filter(i=>world.walk[i]&&world.water[i]<.25&&sameWalkRegion(i,a.ci));
  if(safe.length<2)return false;
  const egg=newBrood('egg',a.ci);brood.push(egg);colony.reserve-=.5;colony.layT=12;
  a.royalActivity='Pondo ovos';a.royalActivityUntil=colony.time+2;a.tap=true;
  recordEcoAchievement('royalEggs');unlockFact('rainha_postura',false);unlockFact('tempo_simulador',false);saveSoon();return true;
}
function foundingQueen(a,dt){
  repairFoundingPlan(a);
  // Once the fungus is installed, return to a safe royal cell for the first laying.
  if(colony.seeded&&colony.born===0&&!brood.some(b=>!b.dead)&&colony.reserve>=1.2){
    if(!foundingFirstEgg(a)&&world.fields.r1[a.ci]!==UNREACH&&world.fields.r1[a.ci]>0&&world.stats.royalCells.length>=2){
      if(a.state!=='foundLay'){a.state='foundLay';a.wp=false;}
      follow(a,dt,world.fields.r1,1.25);return;
    }
    if(a.state==='foundLay'){a.state='go';a.wp=false;}
  }
  const r=digAI(a,dt,true);
  if(world.stats.plan===0&&!a.carry){
    colony.foundStep=2;colony.layT=Math.max(0,colony.layT||0);
    if(colony.born>=3)colony.founding=false;
    toast(brood.length?'O abrigo inicial está pronto. A rainha continua cuidando da cria.':'O abrigo inicial está pronto. A rainha vai iniciar a postura.','good');
  }
  return r;
}
const BROOD_TIMINGS=[{egg:24,larva:30,pupa:24},{egg:60,larva:53,pupa:24},{egg:34,larva:30,pupa:14}];
function broodDuration(b){return (BROOD_TIMINGS[b.timing]||BROOD_TIMINGS[0])[b.type]*(1+clamp((b.ox||0)/3,-1,1)*.16);}
function broodSpeed(b){
  const nursery=world.room[b.ci]===ROOM_NURSERY,royal=world.room[b.ci]===ROOM_ROYAL,early=earlyBroodCare();
  const comfort=(early?1:ECO.thermalComfort(b.ci))*MF_ORDEM.bonus();
  if(!b.timing)return (early&&royal?1.30:(nursery?1:.6)*(early?1.6:1))*comfort;
  return (nursery||b.timing===1&&royal||early&&royal?1:.65)*comfort;
}
// Distribuir do miolo para as bordas, sem empilhar quando existir
// uma vaga livre. A seleção já vem filtrada por umidade e temperatura.
function broodSpot(spots,load,fallback){
  let best=fallback,score=Infinity;
  for(const i of spots){
    const cost=(load.get(i)||0)*6+4-interiorScore(i,world.room[i])+Math.random();
    if(cost<score){best=i;score=cost;}
  }
  return best;
}
function placeBrood(b,i){b.ci=i;b.ox=rr(-3.3,3.3);b.oy=rr(-2.7,2.1);b.x=cx(i)*CS+CS/2+b.ox;b.y=antFloorY(i)+b.oy;}
function newBrood(type, ci) {
  const b = { type, ci, t: 0, fed: 0, hunger: 0, hp: 1, ox: rr(-3, 3), oy: rr(-1, 1), carried: false,timing:earlyBroodCare()?1:2 };
  placeBrood(b,ci);
  return b;
}

function forageAI(a, dt) {
  const st = a.state;
  // Preserva a expedição durante a chuva, em vez de esquecer a carcaça e voltar à planta mais próxima.
  if(a.carc&&['walk','carcShelter'].includes(st)){
    if(!carcasses.includes(a.carc)||a.carc.amount<=0){dropCarc(a);a.state='out';a.wp=false;return;}
    if(colony.rain>.35||a.fearT>0){
      if(st!=='carcShelter'){a.state='carcShelter';a.wp=false;}
      if(onSurface(a)){const f=world.fields.r1[a.ci]!==UNREACH?world.fields.r1:world.fields.r2;if(f[a.ci]!==UNREACH)follow(a,dt,f);}
      return;
    }
    if(st==='carcShelter'){a.state='walk';a.wp=false;return;}
  }
  // Chuva, moscas ou frio extremo (noites de inverno): as cortadeiras sem carga esperam no ninho.
  if ((colony.rain > 0.35 || a.fearT > 0 || (colony.coldOut || 0) > (fungusTotal() > Math.max(1, ants.length * .02) ? 0.4 : 0.75) || colony.hailT > 0 || ECO.winterActive() && !winterForagers.has(a) && ['start','out','loiter','explore'].includes(st)) && !a.carry && st !== 'climb' && st !== 'cut' && st !== 'down' && st !== 'nibble') {
    // Solta reservas quando o clima interrompe a expedição.
    if(st!=='start'&&st!=='out'){releaseClaim(a);dropCarc(a);a.pile=null;a.plant=null;a.investigateTarget=null;a.investigateUntil=0;a.exitCol=null;a.state='out';a.wp=false;}
    if (onSurface(a)) follow(a, dt, world.fields.r1) === 2 && follow(a, dt, world.fields.r2); else wander(a, dt);
    return;
  }
  if (st === 'start' || st === 'out') {
    if (a.carry) { a.state = 'home'; return; }
    const r = reachExit(a,dt);
    if (r === 1) { a.exitCol=null;if(!decisionReady(a,'forage',.25)){a.state='out';a.tap=true;return;}if (!chooseForage(a)) { startScoutWalk(a); } }
    else if (r === 2) wander(a, dt);
    else a.state = 'out';
  } else if (st === 'loiter') {
    a.t -= dt; wander(a, dt);
    if (a.t <= 0&&decisionReady(a,'forage',.25)) { if (!chooseForage(a)) startScoutWalk(a); }
  } else if(st==='explore'){
    const h=a.investigateTarget;
    const finish=()=>{a.investigateTarget=null;a.investigateUntil=0;a.investigateLookUntil=0;a.state='out';a.wp=false;};
    if(h){
      if(h.gone||colony.time>=a.investigateUntil){finish();return;}
      if(a.investigateLookUntil>0){
        if(colony.time>=a.investigateLookUntil){finish();return;}
        a.wp=false;a.moving=false;a.tap=true;
        a.h+=angDiff(a.h,Math.atan2(h.y-a.y,h.x-a.x))*Math.min(1,dt*5);
        return;
      }
      const tx=clamp(Math.round((h.x-CS/2)/CS),1,GW-2);
      if(onSurface(a)&&Math.abs(cx(a.ci)-tx)<=2){
        a.investigateLookUntil=colony.time+rr(1.4,2.5);a.wp=false;a.tap=true;return;
      }
      a.tx=tx;
    }
    const r=travelToSurface(a,dt,a.tx);
    if(r===1&&h){a.investigateLookUntil=colony.time+rr(1.4,2.5);a.wp=false;}
    else if(r!==0)finish();
  } else if (st === 'walk') {
    const valid=a.carc?carcasses.includes(a.carc)&&a.carc.amount>0:a.pile?piles.includes(a.pile)&&a.pile.n>0:a.plant&&plants.includes(a.plant)&&a.leaf&&a.leaf.hp>0.05&&!ECO.leafOccupancy(a.plant,a.leaf);
    const cf=valid&&a.carc?carcassField(a.carc,a.ci):null;
    const r=valid?(a.carc?(cf?follow(a,dt,cf):2):travelToSurface(a,dt,a.tx)):2;
    if(r===2){a.failedFood=a.pile||a.carc||a.plant;a.failedUntil=colony.time+4;releaseClaim(a);dropCarc(a);a.pile=null;a.plant=null;a.state='out';a.wp=false;return;}
    if (r===1) {
      const resource=a.carc||a.pile||a.leaf;
      if(resource&&!approachFoodSlot(a,resource,a.leaf&&!a.carc&&!a.pile?2:3,dt))return;
      if(typeof COLONY_FIELDWORK!=='undefined')COLONY_FIELDWORK.foundFood(a,a.carc||a.pile||a.plant);
      if (a.carc) {
        if (a.carc.amount > 0 && a.carc.state==='rest' && carcasses.includes(a.carc)) { a.state = 'nibble'; a.t = rr(1.4, 2.4); }
        else { dropCarc(a); a.state = 'out'; }
      } else if (a.pile) {
        if (a.pile.n > 0) { a.pile.n--; a.cargoAmount=a.pile.fragmented?.8:2.4; a.carry = a.pile.kind==='semente'?'seed':a.pile.kind==='fruta'?'fruit':a.pile.kind==='petala'?'petal':'leaf'; a.leafCol = a.pile.col || (a.pile.kind === 'semente' ? '#875b36' : a.pile.kind === 'fruta' ? pick(['#d9823b', '#c96a32', '#e0a040']) : a.pile.kind==='petala'?'#e98aa0':seasonalLeafColor(pick(LEAF_COLS),a.id)); a.pile=null;sfxAt('cut',a.x,a.y); a.state = 'home'; }
        else { a.pile = null; a.state = 'out'; }
      } else if (a.plant && a.leaf && a.leaf.hp > 0.05 && plants.includes(a.plant)) {
        a.state = 'climb'; a.pt = 0; a.base = { x: a.x, y: a.y };
      } else { a.state = 'out'; releaseClaim(a); }
    }
  } else if (st === 'climb' || st === 'down') {
    const L = a.leaf, p = a.plant;
    if (!p || !L || !plants.includes(p)) { a.state = 'home'; releaseClaim(a); placeOnSurface(a); return; }
    const route=plantClimbRoute(p,L),len=route.length;
    a.pt = clamp(a.pt + (st === 'climb' ? 1 : -1) * dt * a.spd * 0.8 / len, 0, 1);
    const q=plantClimbPoint(p,route,a.pt),lane=foodSlot(a,L,2),side=lane===1?1:-1;
    const px=q.x-Math.sin(q.h)*side*1.4,py=q.y+Math.cos(q.h)*side*1.4;
    const ang=q.h+(st==='down'?Math.PI:0);a.surfaceSide=side;a.supportTangent=q.h;
    a.h+=angDiff(a.h,ang)*Math.min(1,dt*14);
    a.gait += Math.hypot(px - a.x, py - a.y) * 0.55 / a.s;
    a.x = px; a.y = py; a.moving = true;
    if (st === 'climb' && a.pt >= 1) { a.state = 'cut'; a.t = rr(1.6, 3.2) * (colony.stormSoon ? 0.6 : 1); }
    if (st === 'down' && a.pt <= 0) { a.surfaceSide=null;a.state = 'home'; releaseClaim(a); placeOnSurface(a); }
  } else if (st === 'nibble') {
    a.t -= dt; a.chew = true;
    if (Math.random() < dt * 3) sfxAt('cut',a.x,a.y);
    if (a.t <= 0) {
      const c = a.carc;
      if (c && c.amount > 0 && carcasses.includes(c)) { a.cargoAmount=2.4;a.morselPart=carcassNextPiece(c);a.leafCol=carcassCargoColor(c);c.amount--; a.carry = 'morsel'; }
      dropCarc(a); a.state = a.carry ? 'home' : 'out';
    }
  } else if (st === 'cut') {
    a.t -= dt; a.chew = true;
    // Cortando, a formiga continua presa à folha: acompanha o balanço do vento.
    if(a.plant&&a.leaf&&plants.includes(a.plant)){const route=plantClimbRoute(a.plant,a.leaf),q=plantClimbPoint(a.plant,route,1),side=a.surfaceSide||1;
      a.x=q.x-Math.sin(q.h)*side*1.4;a.y=q.y+Math.cos(q.h)*side*1.4;a.h+=angDiff(a.h,q.h)*Math.min(1,dt*14);a.supportTangent=q.h;}
    if (Math.random() < dt * 4) sfxAt('cut',a.x,a.y);
    if (a.t <= 0) {
      const L = a.leaf;
      if (L && L.hp > 0.05&&!ECO.leafOccupancy(a.plant,L)) { L.regrow=rr(DAY*.25,DAY*.5);L.hp = Math.max(0, L.hp - 0.34); if (L.hp <= 0.05) { L.hp = 0; L.regrow = rr(DAY * 0.25, DAY * 0.5); } a.cargoAmount=2.4;a.carry = L.petal ? 'petal' : 'leaf'; a.leafCol = plantLeafDisplayColor(L); }
      a.state = 'down';
    }
  } else if (st === 'home') {
    if (!a.carry) { a.state = 'out'; return; }
    if (!validChamber(a.dest) || a.dest.type !== ROOM_GARDEN) a.dest = bestChamber(ROOM_GARDEN, a, gardenLoad, 0.6);
    let f = a.dest ? a.dest.field : world.fields.r2;
    if (f[a.ci] === UNREACH) f = world.fields.r1;
    if (f[a.ci] === UNREACH) f = world.fields.out;
    const r = followRoomWork(a,dt,a.dest,f,ROOM_GARDEN);
    if (r === 1 || r === 2) {
      if (r===1) {
        if(!validChamber(a.dest)&&world.room[a.ci]===ROOM_GARDEN&&!spreadRoomWork(a,dt,ROOM_GARDEN))return;
        // Toda carga vegetal passa pelo substrato visível antes de virar fungo.
        if(world.room[a.ci]===ROOM_GARDEN&&world.cell[a.ci]===DUG){
          gainExperience(a,'forage');
          if(a.carry==='leaf'||a.carry==='petal')recordEcoAchievement('leafDelivered');
          if(a.carry==='petal')recordEcoAchievement('petalDelivered');
          if(a.carry==='morsel'){recordEcoAchievement('morselDelivered');recordEcoAchievement('fragmentDelivered');unlockFact('reciclagem_fragmentos',false);}
          if(a.carry==='seed'){recordEcoAchievement('seedDelivered');unlockFact('sementes_sabia',false);}
          if(a.lastFood&&Number.isFinite(a.tx)){
            const x=a.tx, exits=world.entrances;
            if(exits.length&&exits.every(e=>Math.abs(e-x)>=60))recordEcoAchievement('farDelivered');
            if(x<GW*.15)recordEcoAchievement('edgeLeft');
            if(x>=GW*.85)recordEcoAchievement('edgeRight');
          }
        }
        depositLeafCulture(a.ci,false,a); a.carry = null; a.state = 'out'; a.dest = null;
      }
      else wander(a, dt);
    }
  }
}
function recordEcoAchievement(key,amount=1){
  if(!colony.stats)ECO.ensureStats();
  colony.stats[key]=(Number(colony.stats[key])||0)+amount;
}
function dropCarc(a) { if (a.carc) a.carc.claims = Math.max(0, a.carc.claims - 1); a.carc = null; a.foodApproach=null; }
// um inseto chega ao fim da vida perto do ninho (raro, de leve)
function spawnCarcass() {
  if(ECO.winterActive())return false;
  const e = world.entrances[0] ?? (GW >> 1);
  for (let k = 0; k < 30; k++) {
    const x = clamp(Math.round(e + (Math.random() < 0.5 ? -1 : 1) * rr(12, 55)), 4, GW - 5);
    if (holeNear(x) || world.cell[idx(x, world.top[x])] === MOUND || plants.some(p => Math.abs(p.x - x) < 3) || carcasses.some(c => Math.abs(c.x - x) < 8)) continue;
    const kind = 'gafanhoto'; // Borboletas caem apenas ao concluir o ciclo individual.
    const max = kind === 'gafanhoto' ? 10 : 7;
    carcasses.push({ x, kind, amount: max, max, claims: 0, col: kind === 'gafanhoto' ? '#8c9550' : '#c99a5c', state: 'falling', drop: kind === 'borboleta' ? rr(160, 220) : 26, t: 0, seed: Math.random() * 10 });
    markCollectionAttention(carcasses[carcasses.length-1],true);
    unlockFact('restos',false);
    toast(kind==='borboleta'?'Uma borboleta chegou ao fim da vida e caiu no terreno.':'Um gafanhoto caiu no terreno e pode servir de alimento.','',5,carcasses[carcasses.length-1]);
    return true;
  }
  return false;
}
function updateCarcasses(dt) {
  for (const c of carcasses) {
    c.t += dt;
    if (c.state === 'falling') { c.drop = Math.max(0, c.drop - dt * (c.kind === 'borboleta' ? 38 : 60)); if (c.drop <= 0) {c.state = 'rest';markCollectionAttention(c,true);} }
    if(c.state==='rest'){c.restAge=(c.restAge||0)+dt;if(c.restAge>DAY*2&&!(c.claims>0)){c.state='fading';c.fade=1;}}
    if(c.amount<=0&&c.state!=='gone'&&c.state!=='fading'){c.state='fading';c.fade=1;}
    if(c.state==='fading'){c.fade=Math.max(0,(c.fade??1)-dt/(c.amount>0?45:3));if(c.fade<=0){c.amount=0;c.state='gone';}}
  }
  carcasses = carcasses.filter(c => c.state !== 'gone');
}
function placeOnSurface(a) {
  const x = clamp(Math.round((a.x - CS / 2) / CS), 1, GW - 2);
  a.ci = surfCell(x); a.x=x*CS+CS/2; a.y = antFloorY(a.ci); a.wp = false;
}
function releaseClaim(a) { if (a.leaf) a.leaf.claim = Math.max(0, a.leaf.claim - 1); a.leaf = null; a.foodApproach=null; }
function startScoutWalk(a){
  const b=brainOf(a),x=a.ci%GW,dir=x<4?1:x>GW-5?-1:Math.random()<.5?1:-1;
  let tx=clamp(x+dir*Math.round(rr(20,45)+b.curiosity*35),1,GW-2);
  if(Math.abs(tx-x)<2)tx=clamp(x-dir*40,1,GW-2);
  // Destinos de passeio em marcos a cada 4 colunas: as batedoras dividem as mesmas rotas já calculadas.
  a.tx=clamp(Math.round(tx/4)*4,1,GW-2);a.state='explore';
}
let priorityFood=null,priorityFoodUntil=0,carcassDispatchAt=0;
const requestedPiles=new Set();
function carcassCrew(c){return ants.filter(a=>!a.dead&&a.job==='forage'&&a.carc===c&&['walk','nibble','carcShelter'].includes(a.state));}
function assignCarcass(a,c){
  releaseClaim(a);dropCarc(a);a.pile=null;a.plant=null;a.carc=c;c.claims=carcassCrew(c).length+1;
  a.tx=clamp(Math.round(c.x),1,GW-2);a.lastFood=c;a.state='walk';a.wp=false;a.exitCol=null;
  a.investigateTarget=null;a.investigateUntil=0;a.failedFood=null;
}
function dispatchCarcass(c,manual=false){
  if(exteriorClosed())return;
  if(!carcasses.includes(c)||c.state!=='rest'||c.amount<=0||colony.rain>.35)return;
  const foragers=ants.filter(a=>!a.dead&&a.job==='forage');
  // Deixa operárias para as folhas: até um terço da força coletora (ou três por inseto).
  const max=Math.min(c.amount,3,Math.max(1,Math.ceil(foragers.length/3)));
  let have=carcassCrew(c).length;
  if(have>=max)return;
  const candidates=[];
  for(const a of foragers){
    if(a.carry||a.carc||a.chore||a.task||a.alarmT>0||a.fearT>0||!['start','out','loiter','explore','walk'].includes(a.state))continue;
    if(a.failedFood===c&&colony.time<(a.failedUntil||0))continue;
    if(!manual&&a.investigateTarget&&a.investigateUntil>colony.time)continue;
    if(!manual&&a.pile&&requestedPiles.has(a.pile)&&a.pile.n>0)continue;
    const f=carcassField(c,a.ci);if(!f)continue;
    candidates.push({a,cost:f[a.ci]+(a.state==='walk'?40:0)});
  }
  candidates.sort((p,q)=>p.cost-q.cost);
  const overall=Math.max(1,Math.ceil(foragers.length/2));
  let total=foragers.filter(a=>a.carc&&carcasses.includes(a.carc)).length;
  for(const {a} of candidates){if(have>=max||total>=overall)break;assignCarcass(a,c);have++;total++;}
  c.claims=carcassCrew(c).length;
}
function dispatchCarcassCrews(){
  if(exteriorClosed())return;
  if(colony.time<carcassDispatchAt)return;
  carcassDispatchAt=colony.time+1.5;
  const active=carcasses.filter(c=>c.state==='rest'&&c.amount>0);
  const preferred=activePriorityFood();
  active.sort((a,b)=>Number(b===preferred)-Number(a===preferred)||(b.t||0)-(a.t||0));
  // Uma semente solicitada continua pendente mesmo depois de recarregar o save.
  for(const p of piles)if(p.kind==='semente'&&p.n>0)requestedPiles.add(p);
  for(const p of requestedPiles){if(!piles.includes(p)||p.n<=0)requestedPiles.delete(p);else dispatchRequestedPile(p);}
  for(const c of active){c.claims=carcassCrew(c).length;dispatchCarcass(c,c===preferred);}
}
function activePriorityFood(){
  if(!priorityFood||colony.time>=priorityFoodUntil||
    !(piles.includes(priorityFood)&&priorityFood.n>0||carcasses.includes(priorityFood)&&priorityFood.amount>0&&['falling','rest'].includes(priorityFood.state))){
    priorityFood=null;
  }
  return priorityFood;
}
function prioritizeFood(item){
  if(!(piles.includes(item)&&item.n>0||carcasses.includes(item)&&item.amount>0&&['falling','rest'].includes(item.state)))return false;
  priorityFood=item;priorityFoodUntil=colony.time+Math.max(75,Math.ceil(GW*CS/15)+30);
  if(carcasses.includes(item)){dispatchCarcass(item,true);return true;}
  requestedPiles.add(item);dispatchRequestedPile(item);return true;
}
function dispatchRequestedPile(item){
  if(exteriorClosed())return;
  if(!piles.includes(item)||item.n<=0||colony.rain>.35)return;
  const seed=item.kind==='semente',capacity=seed?1:Math.min(3,item.n);
  let assigned=ants.filter(a=>!a.dead&&a.job==='forage'&&a.pile===item&&a.state==='walk').length;
  if(assigned>=capacity)return;
  // A rota é reavaliada se o terreno mudou. Não abandona a solicitação por falta momentânea de coletoras.
  const f=travelField(surfCell(item.x));if(!f)return;
  const candidates=ants.filter(a=>!a.dead&&a.caste!=='queen'&&a.caste!=='sol'&&!a.playerCall&&!a.carry&&!a.chore&&!a.task&&!(a.alarmT>0)&&!(a.fearT>0)&&a.pile!==item&&!(a.pile&&requestedPiles.has(a.pile)&&a.pile.n>0)&&!a.carc&&f[a.ci]!==UNREACH&&
    (a.job==='forage'&&['start','out','loiter','explore','walk'].includes(a.state)&&!(a.investigateTarget&&a.investigateUntil>colony.time)||a.job==='idle'&&!a.leaf));
  candidates.sort((a,b)=>(seed?Number(b.caste==='med')-Number(a.caste==='med'):0)||Number(b.job==='forage')-Number(a.job==='forage')||(f[a.ci]+(a.state==='walk'?25:0))-(f[b.ci]+(b.state==='walk'?25:0)));
  for(const a of candidates){
    if(assigned>=capacity)break;
    if(a.job!=='forage'&&assigned>0)continue;
    if(chooseForage(a,item)){a.job='forage';a.wp=false;a.exitCol=null;assigned++;}
  }
}
// Observação de insetos vivos: uma exploradora visita a região, sem atacar.
function investigateSurface(x,target=null){
  if(winterShelterActive()||exteriorClosed())return false;
  const tx=clamp(Math.round(x),1,GW-2),f=travelField(surfCell(tx));if(!f)return false;
  if(target&&ants.some(a=>!a.dead&&a.job==='forage'&&a.state==='explore'&&a.investigateTarget===target&&a.investigateUntil>colony.time))return true;
  const candidates=ants.filter(a=>!a.dead&&a.job==='forage'&&!a.playerCall&&!a.carry&&!a.chore&&!a.task&&!a.leaf&&!a.pile&&!a.carc&&!(a.alarmT>0)&&!(a.fearT>0)&&['start','out','loiter','explore'].includes(a.state)&&!(a.investigateTarget&&a.investigateUntil>colony.time)&&f[a.ci]!==UNREACH);
  if(!candidates.length||colony.rain>.35)return false;
  candidates.sort((a,b)=>f[a.ci]-f[b.ci]);const a=candidates[0];
  a.tx=tx;a.state='explore';a.wp=false;a.exitCol=null;a.investigateTarget=target;a.investigateLookUntil=0;a.investigateUntil=colony.time+Math.max(60,f[a.ci]*CS/12+20);return true;
}
// Memória coletiva de perigo: onde uma formiga caiu numa teia ou armadilha, as outras evitam por um tempo.
function lembrarPerigo(x){if(!Number.isFinite(x))return;if(!Array.isArray(colony.perigos))colony.perigos=[];colony.perigos=colony.perigos.filter(p=>p[1]>colony.time&&Math.abs(p[0]-x)>3);colony.perigos.push([Math.round(x),colony.time+DAY*.6]);if(colony.perigos.length>12)colony.perigos.shift();}
function perigoLembrado(x){const l=colony.perigos;if(!Array.isArray(l)||!l.length)return false;for(const p of l)if(p[1]>colony.time&&Math.abs(p[0]-x)<7)return true;return false;}
function chooseForage(a,only=null) {
  const x=a.ci%GW,role=forageRole(a),candidates=[],preferred=activePriorityFood();
  // Reservas calculadas apenas na escolha, sem contadores órfãos em montes de folhas.
  const busy=populationIndex().food,oldItem=a.pile||a.carc||a.plant;
  const reserve=item=>{if(oldItem&&oldItem!==item)busy.set(oldItem,Math.max(0,(busy.get(oldItem)||0)-1));if(oldItem!==item||!['walk','climb','cut','nibble','carcShelter'].includes(a.state))busy.set(item,(busy.get(item)||0)+1);};
  const add=(item,kind,amount,capacity,bonus)=>{
    if(only&&item!==only)return;
    const n=Math.max(0,(busy.get(item)||0)-Number(oldItem===item));if(n>=capacity)return;
    const dist=Math.abs(item.x-x);
    const tr=(trail[item.x]||0);
    const penalty=ECO.trailPenalty(x,item.x);
    const distance=role==='scout'?1+dist/170:role==='alternate'?1+dist/95:1+dist/55;
    const exploration=role==='scout'?(0.55+Math.min(dist,110)/50):role==='alternate'?(1.6/(1+tr*.16)):1+tr*.12;
    const brain=brainOf(a),remembered=brain.foodUntil>colony.time&&Math.abs(item.x-brain.food)<=3;
    const continuity=(item===a.lastFood&&role==='collect'?1.1:1)*(remembered?(brain.foodOwn?1.65:1.35):1)*(remembered?1+jobExperience(a,'forage')*.004:1);
    const danger=(brain.danger>=0&&brain.dangerUntil>colony.time&&cy(brain.danger)<=SURF+3&&Math.abs(cx(brain.danger)-item.x)<7)||perigoLembrado(item.x);
    const caution=(danger?1-brain.caution*.65:1)/(1+Math.max(0,colony.coldOut||0)*dist/100*brain.caution);
    const w=(Math.sqrt(amount)+bonus)*exploration*continuity*penalty*caution/distance/(1+n*.9)*rr(.8,1.2)*(item===preferred?18:1)*(typeof COLONY_FIELDWORK!=='undefined'?COLONY_FIELDWORK.bias(item.x):1);
    candidates.push({item,kind,w});
  };
  for(const p of piles)if(p.n>0){
    // A fila de sementes escolhe primeiro uma operária média; evita que uma
    // mínima que passa perto roube sua reserva durante o caminho.
    if(p.kind==='semente'&&only!==p)continue;
    add(p,'pile',p.n,p.kind==='semente'?1:Math.max(1,Math.min(3,p.n)),1.2);
  }
  for(const c of carcasses)if(c.state==='rest'&&c.amount>0)add(c,'carc',c.amount,Math.min(3,c.amount),.8);
  for(const p of plants){
    if(p.grow<.5||p.departing)continue;
    const avail=p.leaves.filter(L=>L.hp>.05&&L.claim<2&&!ECO.leafOccupancy(p,L)).length;
    if(avail)add(p,'plant',avail,Math.max(1,Math.min(18,Math.ceil(avail/2*Math.max(1,Math.sqrt(ants.length/320))))),.8);
  }
  candidates.sort((p,q)=>q.w-p.w);
  for(const {item,kind} of candidates){
    if(!only&&item===a.failedFood&&colony.time<(a.failedUntil||0))continue;
    // Verifica alcançabilidade antes de reservar.
    const f=kind==='carc'?carcassField(item,a.ci):travelField(surfCell(item.x));if(!f||f[a.ci]===UNREACH)continue;
    if(kind==='carc'){reserve(item);assignCarcass(a,item);return true;}
    releaseClaim(a);dropCarc(a);a.pile=null;a.plant=null;
    if(kind==='pile')a.pile=item;
    else{const opts=item.leaves.filter(L=>L.hp>.05&&L.claim<2&&!ECO.leafOccupancy(item,L));if(!opts.length)continue;a.plant=item;a.leaf=pick(opts);a.leaf.claim++;}
    reserve(item);a.tx=clamp(Math.round(item.x),1,GW-2);a.lastFood=item;a.state='walk';a.wp=false;a.exitCol=null;a.investigateTarget=null;a.investigateUntil=0;return true;
  }
  return false;
}

function digPower(a) { return a.caste === 'queen' ? (colony.founding&&colony.foundStep<2&&colony.born===0?2.15:1.7) : a.caste === 'sol' ? 1.4 : a.caste === 'min' ? 0.7 : 1.1; }
function hardness(i) { return world.cell[i] === MOUND ? 0.6 : 1.1 + (cy(i) - SURF) * 0.012; }
function digAI(a, dt, isQueen) {
  const st = a.state;
  if (st === 'start' || st === 'go') {
    if (a.carry === 'soil') { a.state = 'haul'; return; }
    const r = follow(a, dt, world.fields.dig,isQueen&&colony.founding&&colony.born===0?1.25:1);
    a.state = 'go';
    if (r === 1) {
      if(!decisionReady(a,'dig',.20)){a.tap=true;return;}
      const t = findDigTarget(a.ci);
      if (t >= 0) { a.target = t; a.state = 'dig'; } else { a.pause = 0.3; }
    } else if (r === 2) { a.noDig = (a.noDig || 0) + dt; if (!isQueen && a.noDig > 3) { a.noDig = 0; a.job = 'idle'; a.state = 'start'; } else wander(a, dt); }
  } else if (st === 'dig') {
    const t = a.target;
    if (!world.plan[t] || !diggable(t)) { a.state = 'go'; return; }
    const tx = cx(t) * CS + CS / 2, ty = cy(t) * CS + CS / 2;
    a.h += angDiff(a.h, Math.atan2(ty - a.y, tx - a.x)) * Math.min(1, dt * 8);
    a.chew = true;
    world.prog[t] += dt * digPower(a) * (colony.moist > 30 ? 1 : 0.75) * (!isQueen&&typeof COLONY_JOURNEY!=='undefined'?COLONY_JOURNEY.bonus('dig'):1);
    if (Math.random() < dt * 5) sfxAt('dig',a.x,a.y);
    if (Math.random() < dt * 8) addFx('dust', tx + rr(-3, 3), ty + rr(-3, 3));
    if (world.prog[t] >= hardness(t)) {
      const opened=digCell(t);if(!isQueen){gainExperience(a,'dig');if(opened&&typeof COLONY_JOURNEY!=='undefined')COLONY_JOURNEY.discovered(t);}
      if (isQueen) { a.carry = null; a.state = 'go'; colony.layT = 2; }
      else { a.carry = 'soil'; a.state = 'haul'; }
    }
  } else if (st === 'haul') {
    const r = follow(a, dt, world.fields.out);
    if (r === 1) {
      // Terra recolhida longe do ninho vai para o cone, nunca de volta para o mesmo lugar.
      const at = a.ci % GW, near = nearestEntrance(at), x = near >= 0 && Math.abs(near - at) > CONE_REACH - 3 ? near : at, side = Math.random() < 0.5 ? -1 : 1;
      a.tx = clamp(x + side * Math.round(rr(3, 11)), 2, GW - 3);
      a.state = 'dump';
    } else if (r === 2) { a.carry = null; a.state = 'go'; }
  } else if (st === 'dump') {
    if (walkSurface(a, dt, a.tx)) {
      if (!depositSoil(a.tx)) depositSoil(a.tx + (Math.random() < 0.5 ? -4 : 4));
      sfxAt('soilDrop',a.x,a.y);
      a.carry = null; a.state = 'go';
    }
  }
}
function findDigTarget(i) {
  const opts = [];
  for (const d of [1, -1, GW, -GW]) {
    const j = i + d; if (j < 0 || j >= NCELL) continue;
    if (Math.abs((j % GW) - (i % GW)) > 1) continue;
    if (world.plan[j] && diggable(j)) opts.push(j);
  }
  if (!opts.length) return -1;
  // prefere cavar para baixo e para os lados (mais natural)
  opts.sort((p, q) => world.prog[q] - world.prog[p]);
  return opts[0];
}

// Lote: [momento de maturação, substrato restante, célula do depósito].
function depositLeafCulture(ci,fromStock=false,carrier=null){
  if(!Array.isArray(colony.leafCulture))colony.leafCulture=[];
  const q=colony.leafCulture;
  const kind=carrier?.carry||'leaf',col=carrier?.leafCol||'#6f9a3c',size=carrier?antDrawScale(carrier,'worker'):1.15;
  if(!Array.isArray(colony.leafStockArt))colony.leafStockArt=[];
  let art=[col,size,kind,Math.random(),carrier?.morselPart||null,carrier?.cargoAmount===.8?.8:2.4];
  if(carrier)carrier.cargoAmount=null;
  if(!Number.isInteger(ci)||world.room[ci]!==ROOM_GARDEN||world.cell[ci]!==DUG||q.length>=64){
    if(!fromStock){
      if(colony.leafStockArt.length<128){colony.leaves++;colony.leafStockArt.push(art);}
      else if(art[5]===.8){colony.fragmentReserve=(colony.fragmentReserve||0)+1;if(colony.fragmentReserve>=3){colony.fragmentReserve-=3;colony.leaves++;}}
      else colony.leaves++;
    }return false;
  }
  if(interiorScore(ci,ROOM_GARDEN)<3){
    const c=world.chambers[world.chamberAt[ci]];
    const inner=c?.type===ROOM_GARDEN?roomWorkTargets(c).filter(i=>world.water[i]<.25&&sameWalkRegion(ci,i)):[];
    if(inner.length)ci=pick(inner);
  }
  if(fromStock){if(!(colony.leaves>0))return false;colony.leaves--;art=colony.leafStockArt.shift()||art;}
  q.push([colony.time+rr(45,65),art[5]===.8?.8:2.4,ci,0,...art.slice(0,5),0,art[6]===1?1:0]);return true;
}
// Solicitações locais, temporárias e limitadas à colônia atual.
const gardenHelpRequests=new Map(),gardenHelpWorkers=new WeakMap();
let gardenHelpOwner=null;
function resetGardenHelp(){if(gardenHelpOwner!==colony){gardenHelpRequests.clear();gardenHelpOwner=colony;}}
function gardenHelpLive(b){return (colony.leafCulture||[]).includes(b)&&b[1]>.05&&Number.isInteger(b[2])&&world.cell[b[2]]===DUG&&world.room[b[2]]===ROOM_GARDEN&&world.water[b[2]]<.3;}
function gardenHelpPending(b){const r=gardenHelpOwner===colony&&gardenHelpRequests.get(b);return !!(r&&r.until>colony.time&&gardenHelpLive(b));}
function requestGardenHelp(o){
  resetGardenHelp();if(!o||!['leaf','stock'].includes(o.kind))return false;
  let b=o.ref;
  for(const [p,r] of gardenHelpRequests)if(r.until<=colony.time||!gardenHelpLive(p))gardenHelpRequests.delete(p);
  if(gardenHelpRequests.size>=12)return false;
  if(o.kind==='stock'){
    const k=o.ref,art=colony.leafStockArt?.[k]||['#6f9a3c',1.15,'leaf',Math.random(),null,2.4];
    if(!Number.isInteger(k)||k<0||k>=Math.floor(colony.leaves||0)||!['leaf','petal','fruit','seed'].includes(art[2]||'leaf')||world.cell[o.i]!==DUG||world.room[o.i]!==ROOM_GARDEN||!world.walk[o.i]||world.water[o.i]>=.3||(colony.leafCulture||[]).length>=64||!travelField(o.i))return false;
    colony.leaves--;if(k<(colony.leafStockArt||[]).length)colony.leafStockArt.splice(k,1);
    b=[colony.time+rr(45,65),art[5]===.8?.8:2.4,o.i,0,...art.slice(0,5),0,art[6]===1?1:0];
    (colony.leafCulture??=[]).push(b);saveSoon();
  }
  if(!gardenHelpLive(b)||!['leaf','petal','fruit','seed'].includes(b[6]||'leaf'))return false;
  if(gardenHelpPending(b))return true;
  const field=travelField(b[2]);if(!field)return false;
  const req={b,owner:colony,until:colony.time+Math.max(90,Math.ceil(GW*CS/10)),worker:null,work:0};
  gardenHelpRequests.set(b,req);
  let best=null,dist=Infinity;
  for(const a of ants)if(!a.dead&&a.job==='garden'&&!a.carry&&!a.playerCall&&!a.chore&&!a.task&&!a.alarmT&&!a.fearT&&(!gardenHelpWorkers.get(a)||!gardenHelpPending(gardenHelpWorkers.get(a).b))&&field[a.ci]!==UNREACH&&field[a.ci]<dist){best=a;dist=field[a.ci];}
  if(best){req.worker=best;gardenHelpWorkers.set(best,req);best.wp=false;}
  return true;
}
function gardenHelpAI(a,dt){
  if(a.carry||a.playerCall||a.alarmT||a.fearT)return false;
  resetGardenHelp();let req=gardenHelpWorkers.get(a);
  if(req&&(!gardenHelpPending(req.b)||req.worker!==a||req.owner!==colony)){if(req.worker===a)req.worker=null;gardenHelpWorkers.delete(a);req=null;}
  if(!req&&gardenHelpRequests.size){
    for(const [b,r] of gardenHelpRequests){
      if(!gardenHelpPending(b)){gardenHelpRequests.delete(b);continue;}
      if(r.worker&&(r.worker.dead||r.worker.job!=='garden')){gardenHelpWorkers.delete(r.worker);r.worker=null;}
      if(!r.worker&&sameWalkRegion(a.ci,b[2])){req=r;r.worker=a;gardenHelpWorkers.set(a,r);a.wp=false;break;}
    }
  }
  if(!req)return false;
  const b=req.b,f=travelField(b[2]);if(!f||f[a.ci]===UNREACH){req.worker=null;gardenHelpWorkers.delete(a);return false;}
  a.state='tend';const r=follow(a,dt,f);
  if(r===1){a.chew=true;a.moving=false;req.work+=dt;if(req.work>=2.2){
    b[10]=1;b[0]=Math.min(b[0],colony.time);b[3]=0;
    gardenHelpRequests.delete(b);gardenHelpWorkers.delete(a);a.state='tend';a.t=rr(2.5,4.5);gainExperience(a,'garden');saveSoon();
  }}
  return true;
}
function processLeafCulture(ci,amount){
  const q=colony.leafCulture||[];
  // Lote "esquecido" (destino isolado por desabamento, água ou túnel fechado) há mais de um
  // minuto pode ser tratado em qualquer jardim: a fila nunca trava com folhas paradas.
  const velho=b=>colony.time-b[0]>60;
  const i=q.findIndex(b=>!gardenHelpPending(b)&&b[0]<=colony.time&&(b[3]||0)<=colony.time&&(!Number.isInteger(b[2])||world.room[b[2]]!==ROOM_GARDEN||world.cell[b[2]]!==DUG||velho(b)||sameWalkRegion(ci,b[2])));
  if(i<0)return false;
  const b=q[i];const target=Number.isInteger(b[2])&&world.room[b[2]]===ROOM_GARDEN&&world.cell[b[2]]===DUG&&(!velho(b)||sameWalkRegion(ci,b[2]))?b[2]:ci;
  b[3]=colony.time+4; // um mesmo lote não pode ser consumido por dezenas de jardineiras no mesmo instante
  const made=growFungus(Math.min(amount,b[1]),target);
  if(made>.0001){b[1]-=made;if(b[1]<=.05){q.splice(i,1);colony.waste+=.18;recordEcoAchievement('leafProcessed');unlockFact('processamento_folhas',false);}}
  return true;
}
function gardenAI(a, dt) {
  const f2 = world.fields.r2;
  if (f2[a.ci] === UNREACH && !a.carry) { a.job = 'idle'; a.state='start'; return; }
  if(gardenHelpAI(a,dt))return;
  const st = a.state;
  if (st === 'start' || st === 'go') {
    if (a.carry === 'waste') { a.state = 'trash'; return; }
    if (!validChamber(a.dest) || a.dest.type !== ROOM_GARDEN) a.dest = bestChamber(ROOM_GARDEN, a, gardenLoad, 0.35);
    a.state = 'go';
    const r = followRoomWork(a,dt,a.dest,a.dest ? a.dest.field : f2,ROOM_GARDEN);
    if (r === 1) { if(!validChamber(a.dest)&&!spreadRoomWork(a,dt,ROOM_GARDEN))return; a.state = 'tend'; a.t = rr(2.5, 4.5); }
    else if (r === 2) a.dest = null;
  } else if (st === 'tend') {
    if(world.room[a.ci]!==ROOM_GARDEN||world.cell[a.ci]!==DUG){a.state='go';a.dest=null;return;}
    a.t -= dt; a.chew = Math.random() < 0.6;
    wander(a, dt * 0.6, ROOM_GARDEN);
    if (a.t <= 0) {
      if(!Array.isArray(colony.leafCulture))colony.leafCulture=[];
      const batches=colony.leafCulture;
      if(fungusTotal()>0||colony.leaves>0||batches.length)gainExperience(a,'garden');
      // Jardim quase vazio com muita folha guardada (depois de um inverno ou praga): as jardineiras
      // mastigam a reserva direto no jardim, sem esperar a fila de lotes. Evita fome com estoque cheio.
      if(colony.leaves>8&&fungusTotal()<Math.max(4,dailyFungusNeed())&&Math.random()<.55){const made=growFungus(1.1,a.ci);if(made>.01){colony.leaves--;colony.waste+=.08;if(Array.isArray(colony.leafStockArt)&&colony.leafStockArt.length>colony.leaves)colony.leafStockArt.shift();}}
      if(!processLeafCulture(a.ci,colony.observationMode===true?.65:.35)){if(colony.leaves>0&&batches.length<64)depositLeafCulture(a.ci,true);else if(fungusTotal()>0&&fungusTotal()<dailyFungusNeed()*.5){const boost=colony.time<(Number(colony.fungusCareUntil)||0)?clamp(Number(colony.fungusCareBoost)||0,0,.20):0;growFungus(.012*(1+boost),a.ci);}}
      if (colony.waste >= 1) { colony.waste -= 1; a.carry = 'waste'; a.state = 'trash'; }
      else { a.state = Math.random() < 0.25 ? 'go' : 'tend'; a.t = rr(2.5, 4.5); if (a.state === 'go') a.dest = null; }
    }
  } else if (st === 'trash') {
    if (!validChamber(a.bin) || junkLoad(a.bin) >= 1) a.bin = bestChamber(ROOM_TRASH, a, junkLoad, 0.1);
    if (a.bin && junkLoad(a.bin) >= 1) a.bin = null;
    const useRoom = !!a.bin;
    const f = useRoom ? a.bin.field : world.fields.out;
    const r = followRoomWork(a,dt,a.bin,f,ROOM_TRASH);
    if (r === 1) {
      if (useRoom) {
        const available=a.bin.cells.filter(i=>world.junk[i]<4 && world.walk[i] && world.water[i]<.3);
        const inner=available.filter(i=>interiorScore(i,ROOM_TRASH)>=3);
        const free=inner.length?inner:available;
        if (free.length) { const i = pick(free); world.junk[i]++; colony.trash++; recordEcoAchievement('wasteDelivered'); a.carry = null; a.state = 'go'; a.bin = null; }
        else { a.bin = null; }
      }
      else { a.tx = clamp((a.ci % GW) + (Math.random() < 0.5 ? -16 : 16), 2, GW - 3); a.state = 'dumpWaste'; }
    } else if (r === 2) { a.carry = null; a.state = 'go'; }
  } else if (st === 'dumpWaste') {
    if (walkSurface(a, dt, a.tx)) { addFx('wastepile', a.x, a.y, 60); a.carry = null; a.state = 'go'; }
  }
}

// Filas por região: cada babá não precisa pesquisar toda a cria a cada decisão.
let broodQueue=null;
function broodCandidate(a,kind){
  if(!sameWalkRegion(a.ci,a.ci))return null;
  if(!broodQueue||broodQueue.time!==colony.time||broodQueue.ver!==world.fieldsVer){
    const groups=new Map();
    const add=(b,k)=>{const key=walkRegion[b.ci]+':'+k;let q=groups.get(key);if(!q)groups.set(key,q={items:[],pos:0});q.items.push(b);};
    for(const b of brood)if(!b.dead&&!b.carried&&!b.claim&&!b.feedClaim&&world.walk[b.ci]){
      if(world.water[b.ci]>.3)add(b,'wet');
      if(world.room[b.ci]!==ROOM_NURSERY)add(b,'loose');
      if(b.type==='larva'){
        if(b.hunger>.85)add(b,'starving');
        if(b.hunger>.45||(b.fed<2&&b.t>16&&b.hunger>.18))add(b,'hungry');
      }
    }
    broodQueue={time:colony.time,ver:world.fieldsVer,groups};
  }
  const q=broodQueue.groups.get(walkRegion[a.ci]+':'+kind);
  if(!q)return null;
  while(q.pos<q.items.length){
    const b=q.items[q.pos];
    if(!b.dead&&!b.carried&&!b.claim&&!b.feedClaim)return b;
    q.pos++;
  }
  return null;
}
function evacuacaoCria(a){
  if(!(invaders.length||ecoFoes.length)||!colony.alarm)return null;
  const inv=world.fields.inv;if(!inv)return null;
  const ns=chambersOf(ROOM_NURSERY,a);if(ns.length<2)return null;
  const dist=c=>{let m=UNREACH;for(let k=0;k<c.cells.length;k+=3){const v=inv[c.cells[k]];if(v<m)m=v;}return m;};
  const info=ns.map(c=>({c,d:dist(c)}));
  const ameacado=info.filter(o=>o.d<14).sort((p,q)=>p.d-q.d)[0];if(!ameacado)return null;
  const seguro=info.filter(o=>o.c!==ameacado.c&&o.d>=24&&broodLoad(o.c)<.9).sort((p,q)=>q.d-p.d)[0];if(!seguro)return null;
  const b=brood.find(b=>!b.dead&&!b.carried&&!b.claim&&!b.feedClaim&&world.chamberAt[b.ci]===ameacado.c.id);
  return b?{b,dest:seguro.c}:null;
}
function thermalBroodMove(a){
  if(!ECO.winterActive())return null;
  const ns=chambersOf(ROOM_NURSERY,a).filter(c=>broodLoad(c)<.85);
  if(!ns.length)return null;
  const sample=c=>c.cells.find(i=>world.water[i]<.2&&world.walk[i]&&sameWalkRegion(a.ci,i));
  const candidates=ns.map(c=>({c,i:sample(c)})).filter(o=>o.i!=null).map(o=>({...o,comfort:ECO.thermalComfort(o.i)})).sort((p,q)=>q.comfort-p.comfort||broodLoad(p.c)-broodLoad(q.c));
  const best=candidates[0];if(!best)return null;
  const n=brood.length,start=(a.id+Math.floor(colony.time))%Math.max(1,n);
  for(let k=0;k<Math.min(n,96);k++){const b=brood[(start+k)%n];if(!b||b.dead||b.carried||b.claim||b.feedClaim||world.room[b.ci]!==ROOM_NURSERY||world.water[b.ci]>.25||(b.thermalMovedAt||0)>colony.time||!sameWalkRegion(a.ci,b.ci)||world.chamberAt[b.ci]===best.c.id)continue;
    if(best.comfort-ECO.thermalComfort(b.ci)>=.07)return {b,dest:best.c};
  }return null;
}
let royalFetchCache={t:-1,n:0};
function royalFetchers(){
  if(royalFetchCache.t===colony.time)return royalFetchCache.n;
  let n=0;for(const x of ants)if(!x.dead&&x.state==='fetch'&&x.task&&x.task.b&&(world.room[x.task.b.ci]===ROOM_ROYAL||pertoDaRainha(x.task.b.ci)))n++;
  royalFetchCache={t:colony.time,n};return n;
}
// Cria a poucos passos da rainha (dentro ou na borda da câmara real).
function pertoDaRainha(ci){return !!queen&&!queen.dead&&Math.abs(cx(ci)-cx(queen.ci))+Math.abs(cy(ci)-cy(queen.ci))<=5;}
// Mais cria acumulada ao lado da rainha = mais babás liberadas para tirá-la de lá (antes que vire pupa e nasça ali).
let royalPileCache={t:-1,n:0};
function royalPile(){if(royalPileCache.t===colony.time)return royalPileCache.n;let n=0;for(const b of brood)if(!b.dead&&!b.carried&&world.room[b.ci]!==ROOM_NURSERY&&(world.room[b.ci]===ROOM_ROYAL||pertoDaRainha(b.ci)))n++;royalPileCache={t:colony.time,n};return n;}
// Válvula de segurança: cria parada ao lado da rainha vai direto para o berçário.
// Usada ao carregar saves (pilhas de versões antigas) e se uma pilha ficar presa por muito tempo.
function settleRoyalBrood(max=Infinity){
  if(!queen||queen.dead||!brood.length)return 0;
  let ok=world.stats.nurseryCells.filter(i=>world.cell[i]===DUG&&world.walk[i]&&world.water[i]<.2);
  try{const same=ok.filter(i=>sameWalkRegion(i,queen.ci));if(same.length)ok=same;}catch(e){}
  if(!ok.length)return 0;
  const ordem={pupa:0,larva:1,egg:2};
  const pilha=brood.filter(b=>!b.dead&&!b.carried&&!b.claim&&!b.feedClaim&&world.room[b.ci]!==ROOM_NURSERY&&(world.room[b.ci]===ROOM_ROYAL||pertoDaRainha(b.ci))).sort((a,b)=>(ordem[a.type]??3)-(ordem[b.type]??3));
  if(!pilha.length)return 0;
  const load=new Map();for(const b of brood)if(!b.dead&&!b.carried)load.set(b.ci,(load.get(b.ci)||0)+1);
  let n=0;
  for(const b of pilha){if(n>=max)break;let best=ok[0],bl=Infinity;for(let k=0;k<12;k++){const i=ok[(Math.random()*ok.length)|0],l=(load.get(i)||0)*6+4-interiorScore(i,ROOM_NURSERY);if(l<bl){bl=l;best=i;}}
    load.set(b.ci,(load.get(b.ci)||1)-1);load.set(best,(load.get(best)||0)+1);placeBrood(b,best);n++;}
  royalPileCache.t=-1;return n;
}
function royalFetchCap(){return Math.min(20,4+Math.floor(ants.length/250)+Math.floor(royalPile()/3));}
function nurseAI(a, dt) {
  const f1 = world.fields.r1, f2 = world.fields.r2, f3 = world.fields.r3;
  const hasN = world.stats.nurseryCells.length > 0;
  const st = a.state;
  if (st === 'start' || st === 'decide') {
    if(!decisionReady(a,'nurse',.20)){a.tap=true;return;}
    a.task = null;
    // 1) alimentar larvas com fome
    const starving = broodCandidate(a,'starving');
    if (starving && f2[a.ci] !== UNREACH && fungusTotal() > 0.2) { starving.feedClaim = a.id; a.task = { b: starving }; a.state = 'getFood'; return; }
    // Invasão perto do berçário: leva a cria para o berçário mais longe das invasoras.
    if(hasN&&colony.time>=(a.evacCheckAt||0)){a.evacCheckAt=colony.time+rr(2.5,4.5);const ev=evacuacaoCria(a);if(ev){ev.b.claim=a.id;a.task={b:ev.b,dest:ev.dest,thermal:true,evac:true};a.state='fetch';return;}}
    // Resgate térmico: somente crias estabelecidas, destinos secos e alcançáveis.
    if(hasN&&!earlyBroodCare()&&colony.time>=(a.thermalCheckAt||0)){
      a.thermalCheckAt=colony.time+rr(12,20);
      const move=thermalBroodMove(a);if(move){move.b.claim=a.id;a.task={b:move.b,dest:move.dest,thermal:true};a.state='fetch';return;}
    }
    // 2) ovos fora do berçário -> levar
    if (hasN && f3[a.ci] !== UNREACH) {
      const loose = broodCandidate(a,'loose');
      // A câmara real não vira corredor: só algumas babás buscam ovos ao lado da rainha por vez.
      const lotado = loose && (world.room[loose.ci]===ROOM_ROYAL||pertoDaRainha(loose.ci));
      if (loose && (!lotado || royalFetchers()<royalFetchCap())) { if(lotado)royalFetchCache.n++; loose.claim = a.id; a.task = { b: loose }; a.state = 'fetch'; return; }
      // equilibra: tira cria do berçário mais cheio e leva para o mais vazio
      const ns = chambersOf(ROOM_NURSERY, a);
      if (ns.length > 1 && Math.random() < 0.25) {
        ns.sort((p, q) => broodLoad(q) - broodLoad(p));
        if (broodLoad(ns[0]) > broodLoad(ns[ns.length - 1]) * 1.6 + 0.2) {
          const mv = brood.find(b => !b.dead&&!b.carried&&!b.claim&&!b.feedClaim&&world.chamberAt[b.ci] === ns[0].id);
          if (mv) { mv.claim = a.id; a.task = { b: mv, dest: ns[ns.length - 1] }; a.state = 'fetch'; return; }
        }
      }
    }
    // 2) cria afogando
    const wet = broodCandidate(a,'wet');
    if (wet) { wet.claim = a.id; a.task = { b: wet, rescue: true }; a.state = 'fetch'; return; }
    // 3) alimentar larvas famintas
    const hungry = broodCandidate(a,'hungry');
    if (hungry && f2[a.ci] !== UNREACH && fungusTotal() > 0.2) { hungry.feedClaim = a.id; a.task = { b: hungry }; a.state = 'getFood'; return; }
    // Sem tarefa: descansa no berçário, não ao lado da rainha.
    if(hasN&&world.room[a.ci]===ROOM_ROYAL&&!a.royalVisit&&f3[a.ci]!==UNREACH){a.state='leaveRoyal';a.t=12;return;}
    a.state = 'rest'; a.t = rr(2.4, 5.2);
  } else if (st === 'leaveRoyal') {
    a.t-=dt;const r=follow(a,dt,f3);
    if(r===1||r===2||a.t<=0||(world.room[a.ci]!==ROOM_ROYAL&&world.room[a.ci]!==ROOM_NONE)){a.state='rest';a.t=rr(2.4,5.2);}
  } else if (st === 'fetch') {
    const b = a.task && a.task.b;
    if (!b || b.dead||b.carried||b.claim!==a.id) { clearTask(a);a.state = 'decide'; return; }
    const r = followBrood(a,dt,b,1.15);
    if (r === 1 || near(a, b.x, b.y, 10)) {
      a.task.fromUnassigned=world.room[b.ci]===ROOM_NONE;
      b.carried = true; a.carry = b.type; a.state = 'bring';
      // Como as cortadeiras de verdade, a babá leva um pacotinho de ovos de uma vez (menos idas até a rainha).
      if(b.type==='egg'&&!a.task.rescue&&!a.task.thermal){
        const extra=[];for(const o of brood){if(extra.length>=4)break;if(o===b||o.dead||o.carried||o.claim||o.feedClaim||o.type!=='egg')continue;if(Math.abs(cx(o.ci)-cx(b.ci))+Math.abs(cy(o.ci)-cy(b.ci))<=2){o.carried=true;o.claim=a.id;extra.push(o);}}
        if(extra.length)a.task.extra=extra;
      }
      if (!a.task.rescue && !validChamber(a.task.dest)) a.task.dest = bestChamber(ROOM_NURSERY, a, broodLoad);
    } else if (r === 2) { b.claim = 0; a.state = 'decide'; }
  } else if (st === 'bring') {
    const b = a.task.b;
    const dest = !a.task.rescue && validChamber(a.task.dest) ? a.task.dest : null;
    let f = a.task.rescue ? driestRoomField(b) : dest ? dest.field : f3;
    if (f[a.ci] === UNREACH) f = f1;
    if (f[a.ci] === UNREACH) {f=world.fields.r1;}
    const r = a.task.rescue||a.task.thermal?follow(a,dt,f):followRoomWork(a,dt,dest,f,ROOM_NURSERY);
    if (r === 1 || r === 2) {
      if(r===1&&!a.task.rescue&&!a.task.thermal&&!validChamber(dest)&&world.room[a.ci]===ROOM_NURSERY&&!spreadRoomWork(a,dt,ROOM_NURSERY))return;
      if (b&&!b.dead) {
        // espalha a cria pelas células secas da câmara de destino
        const home = world.chamberAt[a.ci] >= 0 ? world.chambers[world.chamberAt[a.ci]] : null;
        let spots = home&&[ROOM_NURSERY,ROOM_ROYAL].includes(home.type)?home.cells.filter(i=>world.cell[i]===DUG&&world.walk[i]&&world.water[i]<.2&&sameWalkRegion(a.ci,i)):[];
        if(!spots.length){const fallback=[...world.stats.nurseryCells,...world.stats.royalCells].filter(i=>world.cell[i]===DUG&&world.water[i]<.2&&sameWalkRegion(a.ci,i));if(fallback.length)spots=fallback;else if(world.cell[b.ci]===DUG)spots=[b.ci];}
        // Na câmara real, a cria fica fora do espaço da rainha.
        if(home&&home.type===ROOM_ROYAL&&queen&&!queen.dead&&spots.length){const longe=spots.filter(i=>Math.abs(cx(i)-cx(queen.ci))+Math.abs(cy(i)-cy(queen.ci))>3);if(longe.length)spots=longe;}
        if(a.task.thermal&&spots.length){let score=0;for(const i of spots)score=Math.max(score,ECO.thermalComfort(i));spots=spots.filter(i=>ECO.thermalComfort(i)>=score-.025);}
        const load=new Map();for(const b of brood)if(!b.dead&&!b.carried)load.set(b.ci,(load.get(b.ci)||0)+1);let ci=broodSpot(spots,load,b.ci);if(world.cell[ci]!==DUG&&world.cell[a.ci]===DUG)ci=a.ci;
        if(a.task.rescue&&r===1&&world.water[ci]<.2)recordEcoAchievement('broodRescued');
        placeBrood(b,ci);load.set(ci,(load.get(ci)||0)+1);b.carried = false; b.claim = 0;
        if(a.task.extra){for(const o of a.task.extra){if(o.dead)continue;const cj=broodSpot(spots,load,ci);load.set(cj,(load.get(cj)||0)+1);placeBrood(o,cj);o.carried=false;o.claim=0;}a.task.extra=null;}
        if(a.task.thermal){b.thermalMovedAt=colony.time+DAY;if(r===1&&home===dest){recordEcoAchievement('thermalBroodMoves');unlockFact('microclima_ninho',false);saveSoon();}}
        if(a.task.fromUnassigned&&world.room[ci]===ROOM_NURSERY){toast('As formigas transferiram crias preservadas para o berçário!','good',5);saveSoon();}
      }
      a.carry = null; a.state = 'decide';
    }
  } else if (st === 'getFood') {
    const r = follow(a, dt, f2,1.15);
    if (r === 1) { if(!spreadRoomWork(a,dt,ROOM_GARDEN))return; if (takeFungus(0.12, a.ci)) { a.carry = 'fungus'; a.state = 'feed'; } else { a.state = 'decide'; clearFeed(a); } }
    else if (r === 2) { a.state = 'decide'; clearFeed(a); }
  } else if (st === 'feed') {
    const b = a.task && a.task.b;
    if (!b || b.dead||b.type!=='larva'||b.carried) { clearFeed(a);a.carry = null; a.state = 'decide'; return; }
    const r = followBrood(a,dt,b,1.15);
    if (r === 1 || near(a, b.x, b.y, 10)) { b.hunger = 0; b.fed++; naturalFeedingSound(b);gainExperience(a,'nurse');recordEcoAchievement('larvaFeeds'); b.feedClaim = 0; a.carry = null; a.state = 'rest'; a.t = 1; }
    else if (r === 2) { a.carry = null; clearFeed(a); a.state = 'decide'; }
  } else if (st === 'rest') {
    a.t -= dt;
    // Babás sem tarefa não lotam o berçário: circulam e voltam a procurar crias em poucos segundos.
    if(a.task&&!a.carry)clearTask(a);
    if(a.id%5===0&&hasN&&f3[a.ci]!==UNREACH){
      if(f3[a.ci]>0)follow(a,dt,f3,.85);else wander(a,dt*.75,ROOM_NURSERY);
    }else patrolNest(a,dt);
    if (a.t <= 0) a.state = 'decide';
  }
}
// ---------- escolha de câmara pela lotação ----------
function chambersOf(type, a) {
  return world.chambers.filter(c => c.type === type && (!a || c.field[a.ci] !== UNREACH));
}
function broodLoad(c) { return (populationIndex().crias.get(c.id)||0)/Math.max(1,c.cells.length); }
function junkLoad(c) { let n = 0; for (const i of c.cells) n += world.junk[i]; return n / Math.max(1, c.cells.length * 4); }
let gardenLoadCacheTime=-1,gardenLoadCacheVer=-1,gardenLoadCache=new WeakMap();
function gardenLoad(c) {
  if(gardenLoadCacheTime!==colony.time||gardenLoadCacheVer!==world.fieldsVer){gardenLoadCacheTime=colony.time;gardenLoadCacheVer=world.fieldsVer;gardenLoadCache=new WeakMap();}
  if(gardenLoadCache.has(c))return gardenLoadCache.get(c);
  let n=0;for(const i of c.cells)n+=world.fungus[i];const load=n/Math.max(1,c.cells.length);gardenLoadCache.set(c,load);return load;
}
function bestChamber(type, a, load, jitter = 0.15) {
  let best = null, bv = Infinity;
  for (const c of chambersOf(type, a)) {
    const assigned=populationIndex().chamberWork.get(c.id)||0;
    const v = load(c) + assigned/Math.max(4,c.cells.length)*1.8 + Math.random() * jitter + c.field[a.ci] * 0.002;
    if (v < bv) { bv = v; best = c; }
  }
  if(best){const assigned=populationIndex().chamberWork;assigned.set(best.id,(assigned.get(best.id)||0)+1);}
  return best;
}
const validChamber = c => c && world.chambers[c.id] === c;
function followBrood(a,dt,b,mul=1){
  if(!b||b.dead||!world.walk[b.ci]||!sameWalkRegion(a.ci,b.ci)){a.broodRoute=null;return 2;}
  if(a.ci===b.ci&&!a.wp)return 1;
  let route=a.broodRoute;
  if(!route||route.target!==b.ci||route.ver!==world.graphVer||(!a.wp&&route.last!==a.ci)){
    const f=travelField(b.ci);if(!f||f[a.ci]===UNREACH)return 2;
    const cells=[];let i=a.ci;
    while(f[i]>0&&f[i]!==UNREACH){
      let best=-1,d=f[i],x=cx(i);
      for(const [dx,dy] of NB){const j=i+dy*GW+dx;if(x+dx<0||x+dx>=GW||j<0||j>=NCELL||!world.walk[j])continue;
        if(dx&&dy&&isSolidT(world.cell[i+dx])&&isSolidT(world.cell[i+dy*GW]))continue;
        if(f[j]<d){d=f[j];best=j;}}
      if(best<0)return 2;cells.push(best);i=best;
    }
    route=a.broodRoute={target:b.ci,ver:world.graphVer,cells,pos:0,last:a.ci};a.wp=false;
  }
  if(a.wp){if(!stepMove(a,dt,mul))return 0;onCellEnter(a);route.last=a.ci;}
  if(a.ci===b.ci)return 1;
  const next=route.cells[route.pos++];if(next==null||!world.walk[next]||!exteriorEdgeAllowed(a,next)){a.broodRoute=null;return 2;}
  setWp(a,next);if(stepMove(a,dt*.2,mul)){onCellEnter(a);route.last=a.ci;}
  return 0;
}
function fieldOfCell(ci) {
  const id = world.chamberAt[ci];
  return travelField(ci)||fieldToRoomOf(ci);
}
function clearTask(a) {
  if (a.task && a.task.b) { if (a.task.b.claim === a.id) a.task.b.claim = 0; if (a.task.b.feedClaim === a.id) a.task.b.feedClaim = 0; }
  a.task = null; a.broodRoute=null; a.pile = null; dropCarc(a);
}
function clearFeed(a) { if (a.task && a.task.b) a.task.b.feedClaim = 0; }
function near(a, x, y, r) { return Math.abs(a.x - x) < r && Math.abs(a.y - y) < r; }
function fieldToRoomOf(ci) {
  const r = world.room[ci];
  if (r && world.cell[ci] === DUG) return world.fields['r' + r];
  // sem câmara: usa o campo cuja fonte está mais perto
  let best = world.fields.r1, bv = UNREACH;
  for (let k = 1; k <= 4; k++) { const f = world.fields['r' + k]; if (f[ci] < bv) { bv = f[ci]; best = f; } }
  return best;
}
function driestRoomField(b) {
  for (const r of [3, 1, 2]) {
    const cells = r === 3 ? world.stats.nurseryCells : r === 1 ? world.stats.royalCells : world.stats.gardenCells;
    // Berçário com qualquer canto seco já serve: a câmara real é só o último refúgio.
    if (cells.some(i => world.water[i] < (r === 3 ? 0.2 : 0.1))) return world.fields['r' + r];
  }
  return world.fields.r1;
}

// Reservas em câmaras reais: somente a guarnição necessária circula.
function updateSoldierReserve(){
  if(colony.time<(colony.guardReserveAt||0))return;
  colony.guardReserveAt=colony.time+1.5;
  const soldiers=ants.filter(a=>a.caste==='sol'&&!a.dead);
  if(!soldiers.length)return;
  const threats=invaders.concat(ecoFoes).filter(v=>!v.dead&&!v.gone&&(!defendInside()||world.cell[v.ci]===DUG||(!winterShelterActive()&&(playerAttackOrders.get(v)||0)>colony.time)));
  const target=threats.find(v=>v.marked>0)||threats[0],raid=!!colony.raid;
  const quiet=Math.min(8,Math.max(2,world.entrances.length*2));
  const limit=raid?Math.min(32,Math.max(10,Math.ceil(soldiers.length*.35))):target?target.large?18:10:quiet;
  const ranked=soldiers.slice().sort((a,b)=>{
    const score=w=>(w.hopperGrip||w.chore||w.playerCall||w.carry?-1e6:0)+(target?Math.abs(w.x-target.x)+Math.abs(w.y-target.y):0)+(w.guardReserve?45:0);
    return score(a)-score(b)||a.id-b.id;
  });
  const active=new Set(ranked.slice(0,limit));
  const cells=[];for(const i of world.stats.dugCells){if(i<GW*(SURF+4)||i>=NCELL-GW||world.cell[i]!==DUG||world.room[i]||world.water[i]>.2||world.fields.out[i]===UNREACH||world.fungus[i]>.04||world.junk[i]||world.plan[i])continue;if(world.cell[i+GW]===DUG&&world.cell[i-GW]===DUG)continue;cells.push(i);}
  if(cells.length<soldiers.length){const qx=queen&&!queen.dead?cx(queen.ci):-99,qy=queen&&!queen.dead?cy(queen.ci):-99;for(const i of [...world.stats.gardenCells,...world.stats.nurseryCells,...world.stats.royalCells])if(world.walk[i]&&world.water[i]<.2&&world.fields.out[i]!==UNREACH&&Math.abs(cx(i)-qx)+Math.abs(cy(i)-qy)>4)cells.push(i);}
  // Cada soldado de reserva tem um posto fixo e só seu; o posto só muda se deixar de existir.
  const valid=new Set(cells),used=new Set();
  for(const a of soldiers)if(a.guardReserve&&valid.has(a.reserveCell))used.add(a.reserveCell);
  let cursor=cells.length?Math.floor(Math.random()*cells.length):0;const freeStation=()=>{for(let n=0;n<cells.length;n++){const i=cells[(cursor+n)%cells.length];if(!used.has(i)){cursor=(cursor+n+Math.max(1,Math.floor(cells.length/Math.max(1,soldiers.length))))%cells.length;used.add(i);return i;}}return -1;};
  for(const a of soldiers){
    const reserve=!a.restVisit?.manual&&!active.has(a)&&cells.length>0&&!a.webTrap&&!a.hopperGrip&&!a.chore&&!a.playerCall&&!a.carry;
    if(!reserve){if(a.guardReserve){a.guardReserve=false;a.reserveHidden=false;a.wp=false;a.state='start';used.delete(a.reserveCell);}if(target&&active.has(a))a.alarmT=Math.max(a.alarmT||0,4);continue;}
    if(!a.guardReserve){a.guardReserve=true;a.guardPath=null;a.reserveHidden=false;a.wp=false;a.state='reserve';a.reserveCell=-1;}
    if(!valid.has(a.reserveCell)){const i=freeStation();if(i<0){a.guardReserve=false;a.state='start';continue;}a.reserveCell=i;a.wp=false;a.reserveHidden=false;}
    a.alarmT=0;
  }
}
// Os postos são individuais. Guardar só os passos até o posto evita
// expulsar do cache as rotas comuns de coleta e patrulha. O caminho é
// conferido célula a célula para reagir a aterros e mudanças de acesso.
const guardPrev=new Int32Array(NCELL).fill(-1);
let guardRouteBudget=0;
function guardPath(a,target){
  const start=a.ci,closed=exteriorClosedFor(a);
  let head=0,tail=1;
  BFSQ[0]=start;guardPrev[start]=start;
  while(head<tail && guardPrev[target]===-1){
    const i=BFSQ[head++];let mask=navMask(i);
    while(mask){
      const bit=mask&-mask,j=i+navOffsets[31-Math.clz32(bit)];mask^=bit;
      if(guardPrev[j]!==-1 || (closed && world.cell[i]===DUG && world.cell[j]!==DUG))continue;
      guardPrev[j]=i;BFSQ[tail++]=j;
    }
  }
  const cells=[];
  if(guardPrev[target]!==-1)for(let j=target;j!==start;j=guardPrev[j])cells.push(j);
  for(let k=0;k<tail;k++)guardPrev[BFSQ[k]]=-1;
  return {target,at:start,cells};
}
function toGuardStation(a,dt){
  let path=a.guardPath;
  if(!path || path.target!==a.reserveCell || path.at!==a.ci){
    a.wp=false;
    if(!guardRouteBudget)return true;
    guardRouteBudget--;
    path=a.guardPath=guardPath(a,a.reserveCell);
  }
  const j=path.cells[path.cells.length-1];
  if(j==null){a.guardPath=null;return false;}
  if(!world.walk[j]||!canAntStep(a.ci,j)||!exteriorEdgeAllowed(a,j)){
    a.wp=false;a.guardPath=null;return true;
  }
  if(!a.wp||a.nci!==j)setWp(a,j);
  if(stepMove(a,dt,.8)){onCellEnter(a);path.at=a.ci;path.cells.pop();}
  return true;
}
function soldierReserveAI(a,dt){
  if(!a.guardReserve)return false;
  if(!world.walk[a.reserveCell]||!sameWalkRegion(a.ci,a.reserveCell)||world.water[a.reserveCell]>.3||a.hopperGrip||a.playerCall||a.chore||a.carry){a.guardReserve=false;a.reserveHidden=false;a.wp=false;a.state='start';return false;}
  a.alarmT=0;a.moving=false;a.turning=false;a.tap=false;
  if(a.ci===a.reserveCell){a.guardPath=null;a.wp=false;a.reserveHidden=true;a.chew=false;a.headOffset=0;a.lastStepAt=-Infinity;return true;}
  a.reserveHidden=false;
  if(!toGuardStation(a,dt)){a.guardReserve=false;a.wp=false;a.state='start';}
  return true;
}
function guardAI(a, dt) {
  if (invaders.length || ecoFoes.length) { if (combatMove(a, dt)) return; }
  // Frio que fere: sentinelas patrulham por dentro até o tempo melhorar.
  if(winterShelterActive()||exteriorClosed()||(colony.coldOut||0)>.4){a.exitCol=null;patrolNest(a,dt);return;}
  if(world.cell[a.ci]===DUG&&['watch','post','patrol'].includes(a.state)){a.state='go';a.wp=false;}
  const fo = world.fields.out;
  if (a.state === 'start' || a.state === 'go') {
    a.state = 'go';
    const r=reachExit(a,dt);
    if(r===2){patrolNest(a,dt);return;}
    if(r===1){a.exitCol=null;recordEcoAchievement('sentinelVisits');unlockFact('sentinelas',false);
      if(onSurface(a)){a.postX=pickGuardPost(a);a.state='post';a.t=16;a.postTries=0;}else{a.state='watch';a.t=rr(9,18);}}
  } else if (a.state === 'post') {
    a.t-=dt;
    const route=travelField(surfCell(a.postX));const arrived=route&&route[a.ci]!==UNREACH?follow(a,dt,route,.8)===1:false;
    if(!arrived&&a.t<=0&&a.postTries<2&&ants.some(o=>o!==a&&o.job==='guard'&&o.state==='watch'&&Math.abs(cx(o.ci)-cx(a.ci))<=1)){a.postTries++;a.postX=pickGuardPost(a);a.t=12;return;}
    if(!arrived&&a.t<=0){a.state='start';a.wp=false;a.patrolCell=null;a.patrolUntil=0;patrolNest(a,dt);return;}
    if(arrived){a.state='watch';a.t=rr(9,18);const e=nearestEntrance(cx(a.ci));a.h=cx(a.ci)<e?Math.PI:0;}
  } else if (a.state === 'watch') {
    a.t -= dt; a.wp=false;a.moving=false;a.tap=true;
    if (a.t <= 0) { a.state = Math.random() < 0.65 ? 'patrol' : 'go'; a.t = rr(8, 14); }
  } else if (a.state === 'patrol') {
    a.t -= dt;
    if(onSurface(a)){
      if(a.guardTrail==null||colony.time>(a.guardTrailAt||0)){const x=cx(a.ci),opts=[x-10,x+10,x-20,x+20].filter(i=>i>1&&i<GW-2);a.guardTrail=opts.sort((i,j)=>(trail[j]||0)-(trail[i]||0))[0]??x;a.guardTrailAt=colony.time+6;}
      walkSurface(a,dt,a.guardTrail,.75);
    }else patrolNest(a,dt);
    if(a.t<=0){a.state='go';a.exitCol=null;a.guardTrail=null;}
  }
}
function nearestEntrance(x){let best=world.entrances[0]??x;for(const e of world.entrances)if(Math.abs(e-x)<Math.abs(best-x))best=e;return best;}
// Postos de vigia: colunas livres de 2 a 8 células do olheiro, sem repetir as de outras sentinelas.
function pickGuardPost(a){
  const x=cx(a.ci),e=nearestEntrance(x),taken=new Set();
  for(const o of ants)if(o!==a&&o.job==='guard'&&(o.state==='post'||o.state==='watch'))taken.add(o.state==='post'?o.postX:cx(o.ci));
  for(const d of [3,-3,5,-5,2,-2,7,-7,4,-4,8,-8,6,-6]){const c=clamp(e+d,2,GW-3);if(!taken.has(c)&&!taken.has(c+1)&&!taken.has(c-1)&&world.cell[idx(c,world.top[c])]!==DUG)return c;}
  return clamp(e+(a.id%2?6:-6)+((a.id*7)%5)-2,2,GW-3);
}
// Formigas tentando andar sem sair do lugar por ~10 s são liberadas (desvio de impasses e quinas).
const WATCHDOG_SKIP=new Set(['tend','rest','watch','nibble','cut','climb','down','feed','dig','landing','pupa','emerging','web']);
// Runtime-only observation; no random relocation, resources, or accelerated growth.
const integrityObservations=new WeakMap();
function integrityCount(kind){
  if(!colony.stats)return;
  const stats=colony.stats;stats[kind]=(Number(stats[kind])||0)+1;
}
function antWatchdog(a){
  if(colony.time<(a.wdAt||0))return;a.wdAt=colony.time+2.5;
  const resting=a.dead||a.webTrap||a.hitchHost||a.hopperGrip||a.reserveHidden||a.restVisit?.arrived||a.royalVisit||a.socialActivity||a.wings||a.pause>0||a.fearT>0||a.alarmT>0||a.brain?.microRestUntil>colony.time||WATCHDOG_SKIP.has(a.state);
  if(resting||(!a.wp&&!a.moving&&!a.turning)){integrityObservations.delete(a);return;}
  const goal=[a.job,a.state,a.target??'',a.tx??'',a.dest?.id??'',a.patrolCell??'',a.waterTrip?.target??'',a.task?.b?.ci??''].join(':');
  let p=integrityObservations.get(a);
  if(!p||p.goal!==goal){integrityObservations.set(a,{goal,x:a.x,y:a.y,ci:a.ci,prev:-1,stalled:0,loops:0});return;}
  const moved=Math.hypot(a.x-p.x,a.y-p.y);
  p.stalled=moved<.55&&a.wp?p.stalled+1:0;
  p.loops=a.wp&&a.ci===p.prev&&a.ci!==p.ci?p.loops+1:Math.max(0,p.loops-1);
  p.prev=p.ci;p.ci=a.ci;p.x=a.x;p.y=a.y;
  if(p.stalled<5&&p.loops<5)return;
  // Do not clear legitimate waits, abandon cargo, or invent a route.
  if(a.caste==='queen'&&!colony.founding)return;
  a.wp=false;a.pause=0;a.broodRoute=null;a.exitCol=null;a.workSpread=null;
  if(!a.carry&&!a.task&&!a.chore&&!a.waterTrip&&a.caste!=='queen'){a.dest=null;a.patrolCell=null;a.patrolUntil=0;}
  if(a.caste==='queen'&&colony.foundStep<2){a.state='go';world.fieldsDirty=true;}
  p.stalled=p.loops=0;integrityCount('integrityRoutes');
}
// Folha "reservada" por quem morreu ou mudou de tarefa volta a ficar livre.
let vigiaFolhaAt=0;
function liberarFolhas(){
  if(colony.time<vigiaFolhaAt&&vigiaFolhaAt-colony.time<=20)return;
  vigiaFolhaAt=colony.time+20;
  const uso=new Map();for(const a of ants)if(!a.dead&&a.leaf)uso.set(a.leaf,(uso.get(a.leaf)||0)+1);
  for(const p of plants)for(const L of p.leaves)if((L.claim||0)>(uso.get(L)||0)){L.claim=uso.get(L)||0;integrityCount('integrityClaims');}
}
function simulationIntegrity(){
  if(colony.time<(colony.integrityNext||0))return;
  colony.integrityNext=colony.time+4;
  liberarFolhas();
  // Release only orphaned or contradictory claims; never feed or age brood here.
  const owners=new Map(ants.filter(a=>!a.dead).map(a=>[a.id,a]));
  for(const b of brood){
    if(b.dead)continue;
    const carrier=owners.get(b.claim);
    if(!b.carried&&world.cell[b.ci]!==DUG){const opts=[...world.stats.nurseryCells,...world.stats.royalCells].filter(i=>world.cell[i]===DUG&&world.water[i]<.3);if(opts.length){let j=opts[0];for(const i of opts)if(Math.abs(cx(i)-cx(b.ci))+Math.abs(cy(i)-cy(b.ci))<Math.abs(cx(j)-cx(b.ci))+Math.abs(cy(j)-cy(b.ci)))j=i;b.ci=j;b.x=cx(j)*CS+CS/2+(b.ox||0);b.y=antFloorY(j)+(b.oy||0);b.claim=0;b.feedClaim=0;}}
    if(b.carried&&(!carrier||(carrier.task?.b!==b&&!carrier.task?.extra?.includes(b))||carrier.carry!==b.type)){
      if(carrier?.task?.b===b){carrier.carry=null;carrier.task=null;carrier.wp=false;}
      b.carried=false;b.claim=0;integrityCount('integrityClaims');
    }else if(b.claim&&!carrier){b.claim=0;integrityCount('integrityClaims');}
    const feeder=owners.get(b.feedClaim);
    if(b.feedClaim&&(!feeder||feeder.task?.b!==b)){b.feedClaim=0;integrityCount('integrityClaims');}
  }
}
let insideDefenseField=null,orderedDefenseField=null;
const playerAttackOrders=new WeakMap();
function orderExteriorAttack(foe,duration){
  playerAttackOrders.set(foe,colony.time+duration);colony.invT=0;
}
function liveExteriorOrder(){
  return invaders.concat(ecoFoes).some(v=>!v.dead&&!v.gone&&(playerAttackOrders.get(v)||0)>colony.time);
}
function closedDefenseField(cells,inside){
  const out=new Uint16Array(NCELL).fill(UNREACH),queue=new Int32Array(NCELL);let h=0,t=0;
  for(const i of cells)if(Number.isInteger(i)&&i>=0&&i<NCELL&&world.walk[i]&&(!inside||world.cell[i]===DUG)&&out[i]!==0){out[i]=0;queue[t++]=i;}
  while(h<t){const i=queue[h++],x=cx(i),d=out[i]+1;
    for(const [dx,dy] of NB){const j=i+dy*GW+dx;if(x+dx<0||x+dx>=GW||j<0||j>=NCELL||!world.walk[j]||out[j]!==UNREACH||inside&&world.cell[j]!==DUG)continue;
      if(dx&&dy&&(isSolidT(world.cell[i+dx])&&isSolidT(world.cell[i+dy*GW])||inside&&world.cell[i+dx]!==DUG&&world.cell[i+dy*GW]!==DUG))continue;
      out[j]=d;queue[t++]=j;
    }
  }return out;
}
function combatMove(a, dt) {
  if(defendInside()){
    // Nem um chamado do jogador tira do ninho quem já está fraca de frio.
    const ordered=!winterShelterActive()&&liveExteriorOrder()&&!(coldShut()&&fracaNoFrio(a))&&(a.caste==='sol'||a.alarmT>0)&&orderedDefenseField&&orderedDefenseField[a.ci]!==UNREACH;
    const f=ordered?orderedDefenseField:insideDefenseField;
    if(!f||f[a.ci]===UNREACH||!ordered&&f[a.ci]>40)return false;
    if(a.wp&&f[a.nci]>=f[a.ci])a.wp=false;
    a.attackRouting=!!ordered;try{follow(a,dt,f,ordered?1.6:1.25);}finally{a.attackRouting=false;}
    return true;
  }
  const f = world.fields.inv, rally = colony.rallyT > 0;
  if (f[a.ci] === UNREACH || (!rally && f[a.ci] > 40)) return false;
  follow(a, dt, f, rally ? (a.caste === 'sol' ? 1.9 : 1.5) : 1.25);
  return true;
}
// o jogador aponta uma invasora: soldados (e operárias próximas) correm até ela
function rallyAt(wx, wy, r) {
  let hit = null, bd = r * r;
  for (const v of invaders) { if (v.dead || v.gone) continue; const d = (v.x - wx) ** 2 + (v.y - wy) ** 2; if (d < bd) { bd = d; hit = v; } }
  if (!hit) return false;
  hit.marked = 8;orderExteriorAttack(hit,8);
  colony.rallyT = 8; colony.invT = 0;colony.guardReserveAt=0;
  let helpers = 0;
  for (const a of ants) {
    if (a.caste === 'queen' || a.carry) continue;
    if (a.caste === 'sol') a.alarmT = 10;
    else if (helpers < 10 && Math.abs(a.x - hit.x) + Math.abs(a.y - hit.y) < 420) { a.alarmT = 8; helpers++; }
  }
  markThreat(hit,hit.x,hit.y-2);
  return true;
}

// ---------- invasores: formigas-de-correição ----------
function startRaid() {
  // A primeira correição é uma patrulha pequena: ensina a defesa sem dizimar a colônia jovem.
  const first = !(colony.stats && colony.stats.raids > 0) && !colony.raidsWon;
  const n = first ? clamp(Math.round(3 + ants.length * 0.08), 3, 7) : clamp(Math.round(6 + ants.length * 0.18 + colony.raidsWon * 3), 6, 40);
  const side = Math.random() < 0.5 ? 1 : GW - 2;
  colony.raid = { toSpawn: n, side, t: 0, total: n, stolen: 0, killed: 0 };
  ECO.log('formigas-de-correição atacaram o ninho');
  if(!MF_DEFESA.convite())toast('Formigas-de-correição atacam! Toque nelas para ajudar os soldados.', 'alert', 6,colony.raid,'invader');
  unlockFact('correicao');
  sfx('alarm');
}
// A cada 5 s: invasora parada sem lutar desiste; se nem fugir consegue, vai embora. No frio que fere, todas recuam.
let vigiaInvasoraAt=0;
function vigiarInvasoras(){
  if(colony.time<vigiaInvasoraAt&&vigiaInvasoraAt-colony.time<=5)return;
  vigiaInvasoraAt=colony.time+5;
  const frio=coldShut();
  for(const v of invaders){
    if(v.dead||v.gone)continue;
    if(frio&&v.state==='in'){v.state='flee';v.wp=false;}
    const longe=!Number.isFinite(v.vgX)||Math.hypot(v.x-v.vgX,v.y-v.vgY)>CS*2;
    if(longe||v.chew){v.vgX=v.x;v.vgY=v.y;v.vgN=0;continue;}
    v.vgN=(v.vgN||0)+1;
    if(v.vgN===4&&v.state==='in'){v.state='flee';v.wp=false;integrityCount('integrityRoutes');}
    else if(v.vgN>=10&&v.state==='flee'){v.dead=v.gone=true;integrityCount('integrityRoutes');}
  }
}
function updateRaid(dt) {
  const R = colony.raid; if (!R) return;
  R.t -= dt;
  vigiarInvasoras();
  if (R.toSpawn > 0 && R.t <= 0) {
    R.t = 0.35; R.toSpawn--;
    const i = surfCell(R.side);
    const a = newAnt('med', cx(i) * CS + CS / 2, antFloorY(i));
    a.caste = 'army'; a.s = 1.3; a.hp = 2.2; a.spd = 30; a.ci = i; a.state = 'in'; a.job = 'raid';
    invaders.push(a);
  }
  if (R.toSpawn <= 0 && invaders.length === 0) {
    colony.raid = null;colony.defesaAte=0;
    if(R.losses){ECO.log(`${R.losses} formigas morreram defendendo a colônia das correições`);toast(`${R.losses} formigas morreram durante a invasão.`,'alert',6);}
    ECO.ensureStats(); colony.stats.raids++; colony.stats.raidLosses = (colony.stats.raidLosses || 0) + (R.losses || 0);
    ECO.log(R.killed >= R.total * 0.5 ? 'a colônia resistiu a uma invasão' : 'as correições levaram parte da cria');
    if (R.killed >= R.total * 0.5) { colony.raidsWon++; toast(`A colônia resistiu ao ataque! ${R.killed} invasoras derrotadas.`, 'good', 5); }
    else toast(`As correições foram embora levando ${R.stolen} crias.`, 'alert', 5);
    colony.nextRaid = colony.time + DAY * rr(3, 5);
  }
}
function updateInvader(a, dt) {
  ensureWalkable(a);
  a.moving = false;
  const brf = world.stats.nurseryCells.length ? world.fields.r3 : world.fields.r1;
  if (a.state === 'in') {
    // O caminho até as crias já escolhe a entrada certa: mirar a mais próxima prendia o grupo quando ela não tinha saída.
    const r = follow(a, dt, brf);
    if (r === 1) {
      const b = brood.find(b => !b.carried && Math.abs(b.x - a.x) < 40 && Math.abs(b.y - a.y) < 30);
      if (b) { b.dead=true;brood.splice(brood.indexOf(b), 1); a.carry = b.type; colony.lostBrood++; if (colony.raid) colony.raid.stolen++; }
      a.state = 'flee';
    } else if (r === 2) { a.state = 'flee'; }
  } else if (a.state === 'flee') {
    // Um caminho só até a beirada do mapa, para não entrar e sair do mesmo buraco.
    const tx = colony.raid && colony.raid.side >= GW / 2 ? GW - 2 : 1, r = travelToSurface(a, dt, tx);
    if (r === 1) { a.dead = true; a.gone = true; }
    else if (r === 2) {
      if (!onSurface(a)) { if (follow(a, dt, world.fields.out) === 2) wander(a, dt); }
      else if (walkSurface(a, dt, tx)) { a.dead = true; a.gone = true; }
    }
  }
}
function resolveCombat(dt) {
  const foes = ecoFoes.length ? invaders.concat(ecoFoes) : invaders;
  if (!foes.length) {insideDefenseField=orderedDefenseField=null;return;}
  const cells = [], marked = foes.some(v => v.marked > 0), buckets=new Map(),grid=24;
  // Chave numérica (sem montar texto por formiga a cada passo).
  const key=(x,y)=>Math.floor(x/grid)*8192+Math.floor(y/grid);
  for(const a of ants)if(!a.dead&&!a.reserveHidden){const k=key(a.x,a.y);let list=buckets.get(k);if(!list)buckets.set(k,list=[]);list.push(a);}
  colony.rallyT = Math.max(0, (colony.rallyT || 0) - dt);
  for (const v of foes) {
    if (!marked || v.marked > 0) cells.push(v.ci);
    if (v.marked > 0 && !v.kind) v.marked -= dt;
    const nearby=[];for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const list=buckets.get((Math.floor(v.x/grid)+dx)*8192+Math.floor(v.y/grid)+dy);if(list)nearby.push(...list);}
    // Saltadores possuem uma janela de fuga própria em ECO.hopperDefense.
    // Aqui só anima as mordidas das defensoras que chegaram ao corpo.
    if(v.kind==='grilo'||v.kind==='gafanhoto'){
      if(v.engaged&&!v.air&&!v.perch&&!v.leaving&&!v.gone){
        const r=8+5*hopperDrawScale(v.kind);
        for(const a of nearby)if(!a.dead&&!a.carry&&a.caste!=='queen'&&onSurface(a)&&Math.hypot(a.x-v.x,a.y-v.y)<r){a.chew=true;v.chew=true;}
      }
      continue;
    }
    if(v.kind==='swarm')continue; // moscas voam fora do alcance das mandíbulas; dispersão em ECO
    if(v.kind==='spider'){
      const radius=v.large?21:13,limit=v.large?7:4;
      const contact=nearby.filter(a=>!a.dead&&!a.webTrap&&a.caste!=='queen'&&onSurface(a)&&!a.carry&&Math.hypot(a.x-v.x,a.y-v.y)<radius)
        .sort((a,b)=>Math.hypot(a.x-v.x,a.y-v.y)-Math.hypot(b.x-v.x,b.y-v.y)||a.id-b.id).slice(0,limit);
      for(const a of contact){
        v.hp-=(a.caste==='sol'?2.6:.7)*dt*(v.large?.46:.72)*(v.marked>0?1.18:1)*(typeof COLONY_JOURNEY!=='undefined'?COLONY_JOURNEY.bonus('defense'):1);
        a.chew=true;v.chew=true;a.alarmT=Math.max(a.alarmT||0,5);
      }
      v.counterT=Math.max(0,(v.counterT||0)-dt);
      if(contact.length&&v.hp>0&&v.counterT<=0){
        v.counterT=v.large?.85:1.65;
        const a=contact[0],damage=v.large?3.2:1;
        a.hp-=damage*(a.caste==='sol'?.8:1);a.lastAttackCause='aranha';
        addFx('alarm',a.x,a.y);colony.alarm=1.5;
        if(a.hp<=0){a.dead=true;a.cause='aranha';v.defenseLosses=(v.defenseLosses||0)+1;if(v.defenseLosses>=(v.large?4:2))v.hp=Math.min(v.hp,v.max*.2);}
      }
      continue;
    }
    for (const a of nearby) {
      if(a.dead)continue;
      if (a.caste === 'queen' && Math.abs(a.x - v.x) > 14) continue;
      const dx = a.x - v.x, dy = a.y - v.y;
      if (dx * dx + dy * dy < (v.large?256:81)) {
        const dmgToV = (a.caste === 'sol' ? 2.6 : a.caste === 'queen' ? 1.2 : 0.7) * (v.marked > 0 ? 1.8 : 1) * (typeof COLONY_JOURNEY!=='undefined'?COLONY_JOURNEY.bonus('defense'):1);
        v.hp = v.kind==='worm'?Math.max(1,v.hp-dmgToV*dt):v.hp-dmgToV*dt*(v.large?.55:1); a.hp -= (a.caste === 'sol' ? 0.25 : 0.9) * (v.dmg ?? 1) * dt * (v.caste==='army'?MF_DEFESA.escudo():1);a.lastAttackCause=v.kind==='spider'?'aranha':v.caste==='army'?'correicao':'ataque';
        if (a.caste === 'queen') a.hp = Math.max(1, a.hp);
        a.chew = true; v.chew = true;
        if (Math.random() < dt * 2) { addFx('alarm', a.x, a.y); colony.alarm = 1.5; }
        if (a.alarmT <= 0) a.alarmT = 6;
      }
    }
  }
  // alerta: formigas próximas entram em modo de defesa
  if (colony.alarm > 0) for (const a of ants) if (a.caste !== 'queen' && !a.carry && Math.random() < dt * 0.4 && world.fields.inv[a.ci] < 20) a.alarmT = 8;
  colony.invT -= dt;
  if (colony.invT <= 0) { rebuildInvField(cells);
    if(defendInside()){insideDefenseField=closedDefenseField(foes.filter(v=>!v.dead&&!v.gone&&world.cell[v.ci]===DUG).map(v=>v.ci),true);orderedDefenseField=closedDefenseField(foes.filter(v=>!v.dead&&!v.gone&&(playerAttackOrders.get(v)||0)>colony.time).map(v=>v.ci),false);}
    colony.invT = 0.4; }
}
function squishAt(wx, wy, r) {
  let hit = null, bd = r * r;
  for (const v of invaders) { const d = (v.x - wx) ** 2 + (v.y - wy) ** 2; if (d < bd) { bd = d; hit = v; } }
  if (hit) {
    hit.dead = true; if (colony.raid) colony.raid.killed++;
    addFx('splat', hit.x, hit.y, 4); sfx('squish');
    if (hit.carry) { brood.push(newBrood(hit.carry, hit.ci)); colony.lostBrood--; if (colony.raid) colony.raid.stolen--; }
    return true;
  }
  return false;
}

// ---------- pássaro ----------
function spawnBird() {
  if(ECO.winterActive())return;
  const foragers = ants.filter(a => onSurface(a));
  if (foragers.length < 3) return;
  const tgt = pick(foragers), dir = Math.random() < 0.5 ? 1 : -1;
  birds.push({ x: tgt.x - dir * 500, y: -120, dir, state: 'fly', tx: clamp(tgt.x-dir*birdBeakOffset({}),CS,WW-CS), t: 0, pecks: 0 });
  toast('O bem-te-vi caça formigas. Toque nele para afastá-lo.', 'alert', 5,birds[birds.length-1]);
  sfx('bird');
  unlockFact('passaro');
}
// Chão visto por quem anda por cima: olheiros estreitos não "puxam" o bicho para dentro do túnel.
function birdGroundY(x){const col=clamp(Math.round(x/CS),1,GW-2);let t=world.top[col];for(let d=1;d<=2;d++){const l=world.top[clamp(col-d,0,GW-1)],r=world.top[clamp(col+d,0,GW-1)];t=Math.min(t,Math.max(l,r));}return t*CS;}
function updateBirds(dt) {
  if(ECO.winterActive()){birds.length=0;return;}
  for (const b of birds) {
    b.t += dt;
    if(b.state==='seedRise'){
      b.x+=b.dir*110*dt;b.y-=130*dt;
      if(b.t>=1.1){b.state='pass';b.t=0;b.tx=b.sx*CS+CS/2;b.dir=b.tx>b.x?1:-1;}
      continue;
    }
    if (b.state === 'pass') {
      b.x += b.dir * 170 * dt; b.y += Math.sin(b.t * 3) * 12 * dt;
      if (!b.dropped && (b.x - b.tx) * b.dir >= 0) {
        b.dropped = true; sfx('bird');
        const f = addFx('dropping', b.x, b.y - 8*birdDrawScale(b), 12); f.gy = world.top[b.sx] * CS - 1; f.sx = b.sx; f.vy = 0;
      }
      if(b.dropped)b.alpha=clamp((1100-Math.abs(b.x-b.tx))/350,0,1);if (Math.abs(b.x - b.tx) > 1100 && b.dropped) b.gone = true;
      continue;
    }
    if (b.state === 'fly') {
      const gy = birdGroundY(b.tx);
      const dx = b.tx - b.x, dy = gy - b.y, d = Math.hypot(dx, dy);
      if (d < 4) { b.state = 'land'; b.t = 0; b.y = gy; sfx('bird'); } else { b.x += dx / d * Math.min(d, 260 * dt); b.y += dy / d * Math.min(d, 260 * dt); b.dir = dx >= 0 ? 1 : -1; }
    } else if (b.state === 'land' || b.state === 'peck') {
      // Pulinhos curtos entre bicadas, seguindo o chão com suavidade.
      let arc=0;
      if(b.hop){b.hop.t+=dt;const u=Math.min(1,b.hop.t/.42),q=u*u*(3-2*u);b.x=lerp(b.hop.x0,b.hop.x1,q);arc=Math.sin(Math.PI*u)*6;if(u>=1)b.hop=null;b.t=Math.min(b.t,.3);}
      const gy=birdGroundY(b.x);b.y=Math.abs(gy-b.y)<.6&&!arc?gy:b.y+(gy-arc-b.y)*Math.min(1,dt*14);
      if (b.state === 'land' && b.t > 1.2) { b.state = 'peck'; b.t = 0; }
      if (b.state === 'peck' && b.t > 0.9) {
        b.t = 0; b.pecks++;
        if(b.kind==='sabia'){
          const fruit=b.fruit;
          if(fruit&&piles.includes(fruit)&&fruit.n>0&&b.pecks<=2){fruit.n--;addFx('leafdrop',fruit.x*CS+CS/2,world.top[fruit.x]*CS-3,.6);if(b.pecks===1){toast('O sabiá come os frutos e espalha sementes.','',5,b);ECO.log('um sabiá se alimentou de frutos');}}
          if(b.pecks>=2||!fruit||fruit.n<=0){b.fruit=null;b.state='seedRise';b.t=0;b.dir=b.sx*CS>b.x?1:-1;}
          continue;
        }
        const beak = b.x + b.dir * birdBeakOffset(b);
        const prey = ants.find(a => a.caste !== 'queen' && onSurface(a) && Math.abs(a.x - beak) < 22);
        if (prey) { prey.dead = true; prey.cause = 'pássaro'; addFx('splat', prey.x, prey.y, 2);
          // Satisfeito: em colônias pequenas o pássaro vai embora mais cedo (2 presas; 4 nas maiores).
          b.kills = (b.kills || 0) + 1; if (b.kills >= (ants.length < 60 ? 2 : 4)) { leaveBird(b); continue; } }
        else { // anda até outra formiga
          const near2 = ants.filter(a => onSurface(a) && Math.abs(a.x - beak) < 160);
          if (near2.length) { const tg=pick(near2);b.dir=tg.x>b.x?1:-1;b.hop={x0:b.x,x1:clamp(b.x+clamp(tg.x-b.dir*birdBeakOffset(b)-b.x,-30,30),CS,WW-CS),t:0}; }
        }
        if (Math.random() < 0.25) sfx('bird');
        if (b.pecks > 6) leaveBird(b);
      }
    } else if (b.state === 'leave') {
      // Decolagem: ganha velocidade aos poucos em vez de sair disparado.
      b.leaveT=(b.leaveT||0)+dt;const kv=Math.min(1,.25+b.leaveT/.7);b.x += b.dir * 240 * kv * dt; b.y -= 200 * kv * dt;
      b.alpha=clamp((b.y+400)/220,0,1);if (b.y < -400) b.gone = true;
    }
  }
  birds = birds.filter(b => !b.gone);
}
function spawnSeedBird() {
  if(ECO.winterActive())return;
  const e = world.entrances[0] ?? (GW >> 1);
  let x = -1;
  for (let k = 0; k < 30; k++) {
    const c = clamp(Math.round(e + rr(-70, 70)), 4, GW - 5);
    if (Math.abs(c - e) < 6 || holeNear(c) || world.cell[idx(c, world.top[c])] === MOUND || plants.some(p => Math.abs(p.x - c) < 5)) continue;
    x = c; break;
  }
  if (x < 0 || plants.length >= plantCapacity()) return;
  const dir = Math.random() < 0.5 ? 1 : -1;
  const fruits=piles.filter(p=>p.kind==='fruta'&&p.n>=3);
  const fruit=fruits.length&&Math.random()<.85?pick(fruits):null;
  const tx=fruit?clamp(fruit.x*CS+CS/2-dir*birdBeakOffset({kind:'sabia'}),CS,WW-CS):x*CS+CS/2;
  const bird={kind:'sabia',x:tx-dir*600,y:SURF*CS-rr(150,220),dir,state:fruit?'fly':'pass',t:0,tx,dropped:false,sx:x,fruit,pecks:0};
  birds.push(bird);
  if(fruit)toast('Um sabiá veio visitar os frutos do terreno.','',5,bird);
}
function leaveBird(b) { b.state = 'leave'; b.t = 0; for (let k = 0; k < 6; k++) addFx('feather', b.x + rr(-8,8)*birdDrawScale(b), b.y + (-12+rr(-6,6))*birdDrawScale(b)); }

// ---------- fungo ----------
let fungusSnapshot=null;
function fungusTotal() {
  if(fungusSnapshot&&fungusSnapshot.time===colony.time&&fungusSnapshot.ver===world.fieldsVer)return fungusSnapshot.total;
  let s=0;for(const i of world.stats.gardenCells)s+=world.fungus[i];fungusSnapshot={time:colony.time,ver:world.fieldsVer,total:s};return s;
}
function fungusDelta(d){
  // Uma chuva pode afetar milhares de células de uma vez. Recalcular a
  // lotação só na próxima consulta, sem alocar um mapa por célula.
  if(!d)return;
  gardenLoadCacheVer=-1;
  if(fungusSnapshot&&fungusSnapshot.time===colony.time&&fungusSnapshot.ver===world.fieldsVer)
    fungusSnapshot.total=Math.max(0,fungusSnapshot.total+d);
}
let gardenIndex=null;
function gardenFreeCells(){
  if(gardenIndex&&gardenIndex.time===colony.time&&gardenIndex.ver===world.fieldsVer)return gardenIndex;
  const cells=world.stats.gardenCells.filter(i=>world.cell[i]===DUG&&world.room[i]===ROOM_GARDEN&&world.walk[i]&&world.water[i]<.35&&world.fungus[i]<.9999);
  // A varredura do terreno é por linhas. Alternar os lugares de crescimento
  // evita recriar faixas retas quando uma colheita ocupa várias células.
  for(let k=cells.length-1;k>0;k--) {
    const j=Math.floor(hash1(world.seed+k*337)*(k+1));
    const tmp=cells[k];cells[k]=cells[j];cells[j]=tmp;
  }
  const inner=[],edge=[];
  for(const i of cells)(interiorScore(i,ROOM_GARDEN)>=3?inner:edge).push(i);
  return gardenIndex={time:colony.time,ver:world.fieldsVer,inner,edge};
}
function growFungus(amount,near){
  if(!(amount>0))return 0;
  const m=clamp((colony.moist-12)/45,.15,1.2)*(colony.waste>4?.6:1);
  let left=amount*m,initial=left;
  const {inner,edge}=gardenFreeCells();
  const suitable=i=>world.cell[i]===DUG&&world.room[i]===ROOM_GARDEN&&world.walk[i]&&world.water[i]<.35&&world.fungus[i]<.9999&&(near==null||sameWalkRegion(near,i));
  const place=i=>{if(!suitable(i))return;const health=(1-.65*(world.infect[i]||0)/255)*ECO.fungusTemp(i);const add=Math.min(1-world.fungus[i],left*health);if(add>0){world.fungus[i]+=add;fungusDelta(add);left-=add/health;}};
  if(near!=null && interiorScore(near,ROOM_GARDEN)>=3)place(near);
  for(const cells of [inner,edge])if(cells.length&&left>.00001){
    const offset=Math.floor(Math.random()*cells.length);
    let k=0;
    while(k<cells.length&&left>.00001){const pos=(offset+k)%cells.length,i=cells[pos];
      place(i);
      if(world.fungus[i]>=.9999){cells[pos]=cells[cells.length-1];cells.pop();if(pos>=cells.length)k++;}else k++;
    }
  }
  return initial-left;
}
function takeFungus(amount, near) {
  const cells = world.stats.gardenCells; if (!cells.length) return false;
  let got = 0;
  const order = near != null && world.fungus[near] > 0 ? [near] : [];
  for (let k = 0; k < 14 && got < amount; k++) {
    const i = order.length ? order.pop() : pick(cells);
    const take = Math.min(world.fungus[i], amount - got);
    world.fungus[i] -= take;fungusDelta(-take);got += take;
  }
  return got >= amount * 0.5;
}
// Colônias grandes dividem melhor o alimento (trofalaxia, menos perda): o consumo por formiga cai
// com o tamanho, para os jardins crescerem mais devagar que a população e o ninho manter a forma.
// Cuidar do jardim sem folha nova não cria fungo do nada: antes cada jardineira "regando" somava fungo,
// e com centenas delas o estoque nunca baixava (nem no inverno, sem coleta). Só há um respiro pequeno
// quando a reserva está quase no fim, para a colônia não morrer de uma vez.
function fungusScale(){const pop=ants.length;return pop>400?Math.max(.5,Math.sqrt(400/pop)):1;}
function dailyFungusNeed(){return ants.length*.0015*DAY*fungusScale();}
function consumeFood(dt) {
  let need=0;
  const winter=ECO.winterActive();for(const a of ants)if(!a.dead)need+=(a.caste==='sol'?.0024:a.caste==='queen'?.004:.0015)*(winter&&a.restVisit?.arrived?.85:1);
  need*=dt*(winter?(colony.observationMode===true?.52:.7):1)*fungusScale();
  const cells=world.stats.gardenCells;
  let left=need;
  if(colony.founding&&colony.reserve>0){const take=Math.min(left,colony.reserve/2);colony.reserve-=take*2;left-=take;}
  if(cells.length&&left>0){
    const offset=(Math.random()*cells.length)|0;
    for(let k=0;k<cells.length&&left>1e-7;k++){
      const i=cells[(offset+k)%cells.length],take=Math.min(world.fungus[i],left);
      world.fungus[i]-=take;fungusDelta(-take);left-=take;
    }
  }
  if(left>1e-7&&colony.reserve>0){const take=Math.min(left,colony.reserve/2);colony.reserve-=take*2;left-=take;}
  if(left<=1e-7)colony.starveT=Math.max(0,colony.starveT-dt);
  else{
    colony.starveT+=dt;
    if(colony.starveT>20){
      colony.starveT=8;
      const victims=ants.filter(a=>!a.dead&&a.caste!=='queen').sort((p,q)=>(q.age/q.life)-(p.age/p.life));
      if(victims.length){victims[0].dead=true;victims[0].cause='fome';toast('Uma operária morreu de fome. Plante mudas para abastecer o jardim.','alert');}
    }
  }
  // fungo resseca ou apodrece
  const dry = colony.moist < 20 ? 0.0025 : 0;
  if(dry||world.wet)for(const i of cells){const old=world.fungus[i];world.fungus[i]=Math.max(0,old-(dry+(world.water[i]>.35?.02:0))*dt);fungusDelta(world.fungus[i]-old);}
  // Folhas cortadas não duram: o excedente além do que as jardineiras dão conta apodrece aos poucos
  // e vira lixo. Impede estoques gigantes sem punir a coleta normal.
  const fresh=14+ants.length*.08;
  if(colony.leaves>fresh&&Math.random()<dt*Math.min(.6,(colony.leaves-fresh)/60)){colony.leaves--;colony.waste+=.1;if(Array.isArray(colony.leafStockArt)&&colony.leafStockArt.length>colony.leaves)colony.leafStockArt.length=Math.max(0,colony.leaves);if(!colony.spoilTip&&colony.leaves>fresh+10){colony.spoilTip=1;toast('As folhas guardadas estão apodrecendo. Aumente a equipe de jardineiras ou amplie o jardim.','alert',6);}}
  // folhas sem jardineiras se decompõem devagar
  if(cells.length&&Math.random()<dt*.04){const ci=pick(cells);if(!processLeafCulture(ci,.25)&&colony.leaves>0)depositLeafCulture(ci,true);}
}

// ---------- cria ----------
function earlyBroodCare(){
  return !!colony.founding||!!colony.seeded&&colony.born<6&&ants.length<7&&colony.reserve>0||!!colony.recoveryBrood&&ants.length<4;
}
function firstBroodOpportunity(){
  if(!colony.founding&&colony.born>3||!brood.length)return;
  let mask=Number(colony.firstCareTips)||0;
  if(colony.firstEggTip)mask|=1;
  if(colony.time<(colony.firstCareNext||0))return;
  const stages=[['egg',1,'Os primeiros ovos! Ajude na higiene.'],['larva',2,'As larvas começaram a crescer. Ajude nos cuidados.'],['pupa',4,'Uma pupa está se formando. Ajude nos cuidados.']];
  for(const [type,bit,msg] of stages){
    if(mask&bit)continue;
    const target=brood.find(b=>!b.dead&&!b.carried&&b.type===type&&world.cell[b.ci]===DUG&&world.walk[b.ci]&&world.water[b.ci]<.25&&!(b.manualCare&bit));
    if(!target)continue;
    if(type==='larva'&&!(colony.reserve>=.6||fungusTotal()>=.12))continue;
    colony.firstCareTips=mask|bit;if(bit===1)colony.firstEggTip=1;
    colony.firstCareNext=colony.time+18;
    toast(msg+' O cuidado é opcional.','good',7,{broodCare:true,ref:target,stage:type,icon:'ant'});saveSoon();break;
  }
}
function updateBrood(dt) {
  const obs=colony.observationMode===true&&!colony.founding;
  const cap=obs?observationPopulationLimit():MAX_ANTS;
  // Variação individual e intervalo entre emergências: preserva inclusive pupas de saves antigos.
  const ready=colony.time>=(colony.nextEmergenceAt||0);let canEmerge=ready;
  for (const b of brood) {
    if (b.dead||b.carried) continue;
    const duration=broodDuration(b),speed=broodSpeed(b),early=earlyBroodCare();
    if (world.water[b.ci] > 0.4) { b.hp -= dt * 0.05; if (b.hp <= 0) { b.dead = true; colony.lostBrood++; ECO.ensureStats(); colony.stats.deathsBy['alagamento'] = (colony.stats.deathsBy['alagamento'] || 0) + 1; toast('Algumas crias se afogaram. Faça câmaras mais altas ou cave um poço.', 'alert'); continue; } }
    if (b.type === 'egg') { b.t += dt * speed; if (b.t > duration) { b.type = 'larva'; b.t = 0; b.hunger = 0.6; } }
    else if (b.type === 'larva') {
      b.hunger = Math.min(2, b.hunger + dt / 46);
      if (early && colony.reserve >= .6 && b.hunger > .5 && world.water[b.ci]<.35 && queen&&!queen.dead && sameWalkRegion(b.ci,queen.ci)) { b.hunger = 0; b.fed++; naturalFeedingSound(b);colony.reserve = Math.max(0,colony.reserve-.6); }
      if (b.hunger < 1.2) b.t += dt * speed;
      if (b.hunger >= 2) { b.hp -= dt * 0.02; if (b.hp <= 0) { b.dead = true; colony.lostBrood++; continue; } }
      if (b.t > duration && b.fed >= 2) { b.type = 'pupa'; b.t = 0; }
    } else {
      b.t+=dt*speed;
      if(b.t>duration&&ants.length<cap&&canEmerge){
        b.dead=true;emerge(b);canEmerge=false;
        const intervalo=obs?observationPopulationPlan(ants.length,cap,colonyCarryingCapacity(),ECO.winterActive()).interval*rr(.95,1.15):rr(2.8,4.8)/Math.max(1,ants.length/650);
        colony.nextEmergenceAt=colony.time+intervalo;
      }else if(obs&&b.t>duration)b.t=duration+.01; // pupa madura aguarda vaga, não é descartada
    }
  }
  if(brood.some(b=>b.dead))brood=brood.filter(b=>!b.dead);
}
function emerge(b) {
  const counts=populationIndex(),{workers,sol,mins}=counts;
  let caste = 'med';
  if(workers>=40&&sol<workers*.08)caste='sol';
  else if(mins<workers*.35||workers<3)caste='min';
  counts.workers++;if(caste==='sol')counts.sol++;if(caste==='min')counts.mins++;
  const a = spawnAntAtCell(caste, b.ci);
  a.x = b.x; a.y = b.y;
  if(newbornVisits.length<24)newbornVisits.push({ant:a,until:colony.time+18,claim:null});
  colony.born++;
  addFx('sparkle', a.x, a.y - 4);
  sfx('birth');
  if (caste === 'sol' && sol === 0) { toast('Nasceu o primeiro soldado da colônia!', 'good', 5); unlockFact('soldado'); }
  if (colony.born === 1) { toast('Nasceu a primeira operária! Agora você pode dar ordens.', 'good', 5); unlockFact('ciclo'); }
  if (colony.founding && colony.foundStep>=2&&colony.born >= 3) colony.founding = false;
  return a;
}

// ---------- efeitos ----------
function addFx(type, x, y, life) {
  if (fx.length > 260) fx.shift();
  const f = { type, x, y, t: 0, life: life || ({ dust: 0.8, splat: 3, alarm: 0.9, sparkle: 1, feather: 2.2, leafdrop: 1.5, water: 1, wastepile: 60, alate: 6, raincloud: 2.4, leaffall: 3, poof: 0.8, target: 1.2 }[type] || 1), vx: rr(-12, 12), vy: rr(-20, -5), r: rr(0, TAU) };
  fx.push(f);
  return f;
}
function updateFx(dt) {
  for (const f of fx) {
    f.t += dt;
    if (f.type === 'feather') { f.x += f.vx * dt; f.y += 18 * dt; f.r += dt * 2; }
    if (f.type === 'dust') { f.x += f.vx * dt * 0.3; f.y += f.vy * dt * 0.3; }
    if (f.type === 'alate') { f.y -= 50 * dt; f.x += Math.sin(f.t * 3 + f.r) * 40 * dt; }
    if (f.type === 'dropping' && !f.landed) {
      f.vy += 420 * dt; f.y += f.vy * dt; f.x += Math.sin(f.t * 9) * 6 * dt;
      if (f.y >= f.gy) {
        f.y = f.gy; f.landed = true; f.t = 0; f.life = 25; sfx('drop');
        f.x=f.sx*CS+CS/2;
        const seed={x:f.sx,at:colony.time+rr(35,55),readyAt:colony.time,src:'sabia'};
        (colony.sprouts=colony.sprouts||[]).push(seed);
        toast('O sabiá deixou uma semente. Toque nela para chamar uma operária ou deixe a semente brotar.','',5,seed);
      }
    }
  }
  fx = fx.filter(f => f.t < f.life);
}

// ---------- tempo, chuva, eventos ----------
function dayFactor() { // 1 = meio-dia, 0 = meia-noite
  const ph = (colony.time % DAY) / DAY;
  return clamp(0.5 - 0.5 * Math.cos(ph * TAU) * 1.25 + 0.1, 0, 1);
}
function updateWeather(dt) {
  if (colony.rainLeft > 0) {
    colony.rainLeft -= dt; colony.rainTarget = colony.rainLeft > 4 ? (colony.stormPow || 1) : 0;
    if (colony.rainLeft <= 0) {
      colony.nextRain = colony.time + DAY * rr(1.6, 2.6) * ECO.rainInterval();
      toast('A chuva passou. As cortadeiras voltam a marcar a trilha.', '');
      if (dayFactor() > 0.5 && Math.random() < 0.4) { colony.rainbowT = 60; ECO.log('um arco-íris apareceu depois da chuva'); setTimeout(() => toast('Um arco-íris apareceu depois da chuva.', 'good'), 2500); }
    }
  } else if (colony.time > colony.nextRain && !colony.founding && !ECO.droughtActive()) {
    colony.rainLeft = rr(30, 55); colony.stormPow = ECO.rainPower(); toast('Começou a chover! A água pode entrar pelos olheiros.', 'alert', 5); unlockFact('chuva');
  }
  colony.rain += (colony.rainTarget - colony.rain) * Math.min(1, dt * 0.5);
  if (colony.rain > 0.3) { for(let x=0;x<GW;x++)trail[x]*=Math.exp(-dt*colony.rain*.7); colony.moist = Math.min(100, colony.moist + dt * .26 * colony.rain * (1-colony.moist/100)); }
  // umidade cai devagar; câmaras fundas seguram melhor
  const g = world.stats.gardenCells;
  let depth = 0; for (const i of g) depth += cy(i) - SURF; depth = g.length ? depth / g.length : 0;
  const keep = clamp(depth / 50, 0, 0.7);
  const season=ECO.seasonInfo().season.id, drought=ECO.droughtActive();
  const equilibrium=drought?18:({primavera:48,verao:41,outono:37,inverno:31}[season]||40);
  // Solo muito úmido seca mais depressa; solo seco não perde água indefinidamente.
  const dryRate=.0042*ECO.dryMult()*(1-keep*.55)*(dayFactor()>.6?1.3:.85);
  colony.moist=clamp(colony.moist-dt*dryRate*Math.max(0,colony.moist-equilibrium),0,100);
  for (let x = 0; x < GW; x++) trail[x] *= Math.pow(0.97, dt);
  // água
  colony.waterT -= dt;
  if (colony.waterT <= 0) {
    colony.waterT = 1 / 15;
    const soaked = waterStep(colony.rain > 0.1 ? colony.rain : 0);
    // waterStep soma todas as células: normalizar para não premiar ninho grande com umidade infinita.
    const area=Math.max(12,world.stats.dug||0);
    colony.moist=clamp(colony.moist+Math.min(.12,soaked*12/area)*(1-colony.moist/100),0,100);
    ART.waterNeeds = true;
  }
}
function collectLandedSeed(seed){
  if(seed.done)return false;
  seed.collectRequested=true;
  if(colony.time<(seed.readyAt||0))return true;
  seed.done=true;
  fx=fx.filter(f=>!((f.type==='dropping'&&f.sx===seed.x)||(f.type==='seedfly'&&Math.round((f.tx-CS/2)/CS)===seed.x)));
  const p={x:seed.x,n:1,kind:'semente'};piles.push(p);
  const ok=prioritizeFood(p);if(ok)toast('Uma operária livre vai buscar a semente.','',4,p);saveSoon();return ok;
}
function updateEvents(dt) {
  if (colony.founding) return;
  // Correições não marcham no inverno: a próxima fica para depois do frio.
  if (!colony.raid && colony.time > colony.nextRaid && ECO.winterActive()) colony.nextRaid = colony.time + DAY * rr(.8, 1.6);
  if (!colony.raid && colony.time > colony.nextRaid && ants.length >= (colony.stats && colony.stats.raids > 0 ? 18 : 30) && world.entrances.length) startRaid();
  if (!ECO.winterActive() && colony.time > (colony.nextSeedBird || DAY * 0.8) && dayFactor() > 0.5 && colony.rain < 0.2) {
    spawnSeedBird(); colony.nextSeedBird = colony.time + DAY * rr(1.2, 2.2);
  }
  if (!ECO.winterActive() && colony.time > (colony.nextCarcass || DAY * 1.6) && carcasses.length < 2 && !colony.raid) {
    spawnCarcass(); colony.nextCarcass = colony.time + DAY * rr(2.2, 3.8);
  }
  updateCarcasses(dt);
  if (colony.sprouts && colony.sprouts.length) {
    for(const s of colony.sprouts)if(s.collectRequested&&!s.done&&colony.time>=(s.readyAt||0))collectLandedSeed(s);
    for (const s of colony.sprouts) if (!ECO.winterActive() && colony.time >= s.at && !s.done) {
      s.done = true;
      if (plants.length < plantCapacity() && validPlantGround(s.x) && !plants.some(p => Math.abs(p.x - s.x) < 3)) {
        plants.push(makePlant(s.x, 'muda', (Math.random() * 1e9) | 0));
        for (let k = 0; k < 8; k++) addFx('sparkle', s.x * CS + rr(-10, 10), world.top[s.x] * CS - rr(4, 20));
        sfx('sprout');
        ECO.ensureStats(); colony.stats.sprouts++;
        if (s.src === 'tesouro') { toast('A semente do subsolo brotou.', 'good',0,plants[plants.length-1]); ECO.log('uma semente do subsolo germinou'); }
        else if (s.src === 'vento') { toast('Uma semente trazida pelo vento brotou.', 'good',0,plants[plants.length-1]); unlockFact('dispersao'); ECO.log('nasceu uma muda espontânea'); }
        else { toast('A sementinha do sabiá germinou: nasceu uma muda nova!', 'good',0,plants[plants.length-1]); unlockFact('ornitocoria'); ECO.log('a sementinha do sabiá germinou'); }
      }
    }
    colony.sprouts = colony.sprouts.filter(s => !s.done);
  }
  if (!birds.some(b => b.kind !== 'sabia') && colony.time > colony.nextBird && dayFactor() > 0.55 && colony.rain < 0.2 && !ECO.winterActive()) {
    spawnBird(); colony.nextBird = colony.time + DAY * rr(1.2, 2.2);
  }
  crescerPlantas(dt);
  piles = piles.filter(p => p.n > 0);
}
// plantas rebrotam e mudas crescem
function crescerPlantas(dt){
  for (const p of plants) {
    if (colony.rain > 0.4) p.wetT = Math.max(p.wetT || 0, DAY * 0.3);
    const boost = ((p.wetT || 0) > 0 ? 1.6 : 1) * ECO.growthMult(p)*Math.min(1,plantCapacity()/Math.max(1,plants.length));
    if (p.bloomT > 0) p.bloomT -= dt;
    if (p.ladyT > 0) p.ladyT -= dt;
    if (p.wetT > 0) p.wetT -= dt;
    if (p.grow < 1) p.grow = Math.min(1, p.grow + dt * boost / (DAY * 0.6));
    for (const L of p.leaves) if (L.hp < 1 && L.regrow !== undefined) {
      const rg = ECO.regrowFactor(); // no inverno não rebrotam
      if(rg<=0)continue;
      if (L.hp <= 0) { L.regrow -= dt * boost * rg; if (L.regrow <= 0) L.hp = 0.06; }
      else L.hp = Math.min(1, L.hp + dt * boost * rg / (DAY * 0.35));
    }
  }
}

// A obra da colônia fica no save como [função, início da sala, ...túnel, ...sala].
// Enquanto houver terra para tirar, só existe uma frente de escavação.
// A cria e o cultivo não podem ocupar um pedaço do futuro berçário/jardim.
function activeBuild(){
  const b=colony.autoWork;
  return Array.isArray(b) && b.length>=5 && b.length<=240 && [ROOM_GARDEN,ROOM_NURSERY,ROOM_TRASH].includes(b[0]) &&
    Number.isInteger(b[1]) && b[1]>=3 && b[1]<b.length ? b:null;
}
function updateBuild(){
  const b=activeBuild();
  if(!b)return;
  let ready=true;
  for(let k=2;k<b.length;k++){
    const i=b[k];
    if(!Number.isInteger(i)||i<0||i>=NCELL||world.room[i]||(!world.plan[i] && world.cell[i]!==DUG)){
      // Uma edição manual tem prioridade sobre o restante da obra.
      for(let j=2;j<b.length;j++){
        const q=b[j];
        if(world.plan[q]&&!world.room[q]){world.plan[q]=0;world.prog[q]=0;}
      }
      colony.autoWork=null;world.roomsDirty=world.planDirty=world.fieldsDirty=true;
      return;
    }
    if(world.cell[i]!==DUG||!world.walk[i])ready=false;
  }
  if(!ready || world.fieldsDirty)return;
  for(let k=2;k<b.length;k++)if(world.fields.out[b[k]]===UNREACH && world.fields.r1[b[k]]===UNREACH)return;
  for(let k=b[1];k<b.length;k++)world.room[b[k]]=b[0];
  colony.autoWork=null;
  world.roomsDirty=world.planDirty=world.fieldsDirty=true;
  colony.fieldT=0;colony.planWatch=null;
  if(typeof finishGalleryArt==='function')finishGalleryArt(b);
}
function roomDemand(){
  const st=world.stats, pop=ants.length,need=[];
  // Contar espaço que as operárias realmente podem usar. A população
  // adulta por si só não exige outro berçário se ainda há vagas.
  const connected=i=>world.walk[i] && (!queen || sameWalkRegion(i,queen.ci));
  let garden=0,food=0,beds=0,bins=0,junk=0;
  for(const i of st.gardenCells)if(connected(i) && world.water[i]<.35){garden++;food+=world.fungus[i];}
  for(const i of st.nurseryCells)if(connected(i) && world.water[i]<.2)beds++;
  for(const i of st.trashCells)if(connected(i) && world.water[i]<.3){bins++;junk+=world.junk[i];}
  const days=food/Math.max(1,dailyFungusNeed());
  const waiting=(colony.leaves||0)+(colony.leafCulture?.length||0)>6;
  if(!garden || (food>=garden*.85 && days<2 && (waiting||days<.6)))need.push(ROOM_GARDEN);
  if(!beds || brood.length>=beds*.9)need.push(ROOM_NURSERY);
  if(bins ? junk>bins*4*.6:pop>=20)need.push(ROOM_TRASH);
  return need;
}
function autoPlan(dt) {
  if(winterShelterActive()||colony.founding||ants.length<14)return;
  const observe=colony.observationMode===true,pop=ants.length;
  if(colony.autoT===undefined)colony.autoT=DAY*.9;
  colony.autoT-=dt;
  if(colony.autoT>0 || world.fieldsDirty)return;
  // A limpeza de terra solta é curta: a próxima obra só espera ela acabar.
  if(colony.tidyPlan && world.stats.plan)return;
  colony.autoT=DAY*rr(.9,1.5)/Math.min(5,Math.max(1,Math.sqrt(pop/250)))*(observe ? .65 : 1);
  // Uma obra por vez. Não duplicar uma solicitação do jogador, nem usar
  // como ponto de partida uma galeria que ainda está em construção.
  if(activeBuild() || world.stats.plan || (!observe && !(colony.weights.dig>0)))return;
  if(pop>=90 && world.entrances.length<Math.min(6,1+Math.floor(pop/110)) &&
     colony.time-(colony.entrancePlannedAt??-1e9)>DAY*1.5 && planEntrance()){
    toast('As operárias começaram a abrir outra entrada.','good');
    return;
  }
  const need=roomDemand();
  if(!need.length || world.chambers.length>=MAX_CHAMBERS){colony.buildRequest=null;return;}
  const request=colony.buildRequest;
  const type=request && need.includes(request[0])?request[0]:need[0];
  const names={2:'um jardim de fungos',3:'um berçário',4:'uma lixeira'};
  if(!observe){
    if(!request||request[0]!==type){
      // Um terço de dia de jogo para o jogador escolher onde construir.
      colony.buildRequest=[type,colony.time+DAY/3];
      colony.autoT=DAY/3;
      toast('A colônia precisa de '+names[type]+'. Você pode construir agora ou esperar pelas operárias.','',6);
      colony.broodNoticeT=colony.time+DAY/3;
      return;
    }
    if(colony.time<request[1]){colony.autoT=request[1]-colony.time;return;}
  }
  if(planChamber(type)){
    colony.buildRequest=null;
    toast('As operárias começaram a cavar '+names[type]+'.','good');
  }
}
// Modo Observação: uma escavação planejada que ninguém consegue avançar (acesso bloqueado,
// desabamento, frente isolada) não pode travar o crescimento para sempre. Depois de mais de um
// dia sem progresso (fora do frio, que pausa a escavação), o plano é desfeito e outro é escolhido.
function obsPlanWatchdog(){
  if(colony.observationMode!==true||colony.founding)return;
  if(colony.time<(colony.planWatchAt||0))return;colony.planWatchAt=colony.time+10;
  const st=world.stats,n=st.dugCells.length,w=colony.planWatch;
  if(!st.plan||winterShelterActive()||(colony.coldOut||0)>.4){colony.planWatch=null;return;}
  if(!w||n>w.dug+2){colony.planWatch={dug:n,t:colony.time};return;}
  if(colony.time-w.t<DAY*1.2)return;
  // Não apagar a continuação de uma obra que ainda tem frente acessível.
  if(activeBuild() && (world.fieldsDirty || stagedDigAvailable(ants)))return;
  let n0=0;for(let i=0;i<NCELL;i++)if(world.plan[i]){world.plan[i]=0;n0++;if(world.cell[i]!==DUG&&world.room[i])world.room[i]=0;}
  world.planDirty=world.roomsDirty=world.fieldsDirty=true;colony.planWatch=null;colony.autoT=Math.min(colony.autoT||0,8);
  colony.stats&&(colony.stats.stalledPlans=(colony.stats.stalledPlans||0)+1);
  ECO.log('as escavadeiras deixaram uma obra bloqueada e vão abrir outra em outro lugar');
}
// Novo olheiro: um túnel de uma galeria rasa até a superfície, longe dos olheiros existentes.
function planEntrance() {
  const ents = world.entrances, far = x => ents.every(e => Math.abs(e - x) >= 14);
  const anchors = [];
  for (let i = 0; i < NCELL; i += 2) { const x = cx(i), y = cy(i); if (world.cell[i] === DUG && world.walk[i] && world.fields.r1[i]!==UNREACH && y > SURF + 3 && y < SURF + 26 && x > 8 && x < GW - 9) anchors.push(i); }
  for (let tries = 0; tries < 40 && anchors.length; tries++) {
    const a0 = pick(anchors), ax = cx(a0), ay = cy(a0), tx = clamp(ax + Math.round(rr(-6, 6)), 6, GW - 7);
    if (!far(tx) || plants.some(p => Math.abs(p.x - tx) < 3)) continue;
    const top = world.top[tx]; if (world.cell[idx(tx, top)] === DUG) continue;
    const path = lineCells(ax, ay, tx, top, 2);
    if (path.some(i => world.cell[i] === ROCK || world.room[i] || journeyReserved(i) || world.block[i] || world.plan[i] || world.treasure.has(i))) continue;
    let n = 0; for (const i of path) if (diggable(i)) { world.plan[i] = 1; n++; }
    if (!n) continue;
    world.planDirty = world.fieldsDirty = true; colony.entrancePlannedAt = colony.time;
    return true;
  }
  return false;
}
// Uma única boca numa galeria acessível, com terra livre dos dois lados.
// O desvio lateral também entra no traço, pois as escavadeiras só alcançam
// as quatro células vizinhas. A última célula toca a sala pelo meio.
const buildDirs=[1,GW,-1,-GW];
function planChamber(type){
  if(activeBuild() || world.chambers.length>=MAX_CHAMBERS)return false;
  const st=world.stats,starts=[];
  const clear=i=>world.cell[i]===SOIL && !world.block[i] && !world.plan[i] && !world.room[i] &&
    !world.water[i] && !world.treasure.has(i) && !journeyReserved(i);
  const center=list=>{
    let x=0,y=0;
    for(const i of list){x+=cx(i);y+=cy(i);}
    return list.length?[x/list.length,y/list.length]:[GW/2,SURF+16];
  };
  const [tx,ty]=center(type===ROOM_GARDEN && st.gardenCells.length?st.gardenCells:
    type===ROOM_TRASH && st.nurseryCells.length?st.nurseryCells:st.royalCells);
  for(const i of st.dugCells){
    if(!world.walk[i] || world.cell[i]!==DUG || world.water[i]>.2 || world.plan[i] ||
       (world.fields.r1[i]===UNREACH && world.fields.out[i]===UNREACH) ||
       (queen && !sameWalkRegion(i,queen.ci)) ||
       world.room[i]===ROOM_ROYAL || cy(i)<SURF+5 || cx(i)<2 || cx(i)>=GW-2)continue;
    for(const d of buildDirs){
      const j=i+d;
      if(!clear(j) || buildDirs.some(e=>e!==-d && world.cell[j+e]===DUG))continue;
      const distance=Math.hypot(cx(i)-tx,(cy(i)-ty)*1.2);
      const bias=type===ROOM_TRASH?-Math.min(50,distance):distance;
      const penalty=world.room[i]===ROOM_NONE?0:world.room[i]===type?14:36;
      starts.push({i,d,score:bias+penalty+Math.random()*16});
    }
  }
  starts.sort((a,b)=>a.score-b.score);
  if(!starts.length)return false;
  const fauna=ECO.surveyProtection(),safe=i=>!fauna((cx(i)+.5)*CS,(cy(i)+.5)*CS,CS*.6);
  const size=clamp(Math.sqrt(ants.length/250),1,1.4);
  const count=Math.min(128,starts.length);
  for(let k=0;k<count;k++){
    // Também experimentar a periferia quando o miolo estiver cheio.
    const pos=k<64?k:64+Math.floor((k-64)*(starts.length-64)/64);
    const {i,d}=starts[pos],perp=Math.abs(d)===1?GW:1;
    const rx=Math.round((type===ROOM_GARDEN?rr(3.4,4.5):rr(2.8,3.7))*size);
    const ry=Math.max(3,Math.round(rx*rr(.83,1))),radius=perp===GW?rx:ry;
    const len=Math.floor(rr(5,11)),shift=Math.round(rr(-.55,.55)*len),bend=Math.random()<.5?-1:1;
    const x=cx(i)+(perp===GW?d*(len+radius+1):shift);
    const y=cy(i)+(perp===GW?shift:Math.sign(d)*(len+radius+1));
    if(x-rx<3||x+rx>=GW-3||y-ry<SURF+5||y+ry>=GH-4)continue;
    const ring=ellipseCells(x,y,rx+2,ry+2);
    if(!ring.every(clear))continue;
    const room=ellipseCells(x,y,rx,ry),path=[];
    let offset=0;
    for(let n=1;n<=len;n++){
      const t=(n-1)/(len-1),next=Math.round(shift*t*t*(3-2*t)+bend*.85*Math.sin(t*Math.PI));
      const j=i+n*d;
      path.push(j+perp*offset);
      while(offset!==next){offset+=Math.sign(next-offset);path.push(j+perp*offset);}
    }
    if(path.some(j=>cx(j)<2||cx(j)>=GW-2||cy(j)<SURF+4||cy(j)>GH-4||!clear(j)||!safe(j)||
      buildDirs.some(e=>j+e!==i && (world.cell[j+e]===DUG || world.plan[j+e] || world.room[j+e]))))continue;
    if(!room.every(safe))continue;
    const job=[type,2+path.length,...path,...room];
    colony.autoWork=job;
    for(let q=2;q<job.length;q++)world.plan[job[q]]=1;
    world.planDirty=world.roomsDirty=world.fieldsDirty=true;
    colony.assignT=0;colony.planWatch=null;
    return true;
  }
  return false;
}
// Conecta uma escavação isolada ao ninho por um caminho curto, sem remover câmaras.
function planDigConnection(workers,maxLength=32){
  const starts=new Set(workers.filter(a=>!a.dead&&world.walk[a.ci]&&(world.fields.r1[a.ci]!==UNREACH||world.fields.out[a.ci]!==UNREACH)).map(a=>a.ci));
  if(!starts.size||[...starts].some(i=>world.fields.dig[i]!==UNREACH))return 0;
  const reach=new Uint16Array(NCELL);bfs(reach,i=>starts.has(i));
  const parent=new Int32Array(NCELL).fill(-2),depth=new Uint8Array(NCELL),queue=new Int32Array(NCELL);
  let h=0,t=0,goal=-1;
  for(let i=0;i<NCELL;i++)if(world.cell[i]===DUG&&world.walk[i]&&reach[i]!==UNREACH){parent[i]=-1;queue[t++]=i;}
  while(h<t&&goal<0){
    const i=queue[h++],x=cx(i),y=cy(i);
    if(depth[i]>=maxLength)continue;
    for(const [dx,dy] of [[0,1],[-1,0],[1,0],[0,-1]]){
      const nx=x+dx,ny=y+dy;if(nx<1||nx>=GW-1||ny<1||ny>=GH-2||ny<=world.top[nx])continue;
      const j=idx(nx,ny);
      if(parent[j]!==-2||world.block[j]||world.treasure.has(j)||(!diggable(j)&&world.cell[j]!==DUG))continue;
      if(world.plan[j] && world.room[j] && world.chambers.length>=MAX_CHAMBERS &&
        !buildDirs.some(d=>world.cell[j+d]===DUG && world.room[j+d]===world.room[j]))continue;
      parent[j]=i;depth[j]=depth[i]+1;queue[t++]=j;
      if(world.plan[j]&&diggable(j)){goal=j;break;}
    }
  }
  if(goal<0)return 0;
  let added=0;
  for(let i=parent[goal];i>=0&&parent[i]!==-1;i=parent[i]){
    if(diggable(i)&&!world.plan[i]){world.plan[i]=1;added++;}
  }
  if(added){world.planDirty=world.fieldsDirty=true;}
  return added;
}
function updateDigConnections(){
  if(colony.founding||!world.stats.plan||!(effectiveTaskWeights().dig>0)||world.fieldsDirty||colony.time<(colony.digConnectAt||0))return;
  colony.digConnectAt=colony.time+4;
  const workers=ants.filter(a=>a.caste!=='queen'&&a.caste!=='sol'&&!a.dead);
  if(planDigConnection(workers)){
    rebuildFields();colony.fieldT=.25;colony.assignT=0;
    if(colony.time>=(colony.digConnectNoticeAt||0)){
      toast('As escavadeiras abriram um caminho até a área marcada.','good',4);
      colony.digConnectNoticeAt=colony.time+DAY*.5;
    }
  }
}
// O que as operárias não conseguem recolher em um dia some sozinho, sem ninguém por perto.
const restosVistos={semente:null,ate:0,quando:new Map()};
function varrerRestos(){
  const r=restosVistos,vistos=r.quando;
  // Outra partida, ou a mesma voltando no tempo: a espera recomeça.
  if(r.semente!==world.seed||colony.time<r.ate)vistos.clear();
  r.semente=world.seed;r.ate=colony.time;
  const agora=new Set(),gente=[...ants,...reproductives,...invaders,...brood].filter(a=>!a.dead&&Number.isInteger(a.ci)&&cy(a.ci)<SURFACE_ROWS).map(a=>cx(a.ci));
  limparRestosDaSuperficie({
    protectedCells:new Set([...brood.map(b=>b.ci),...reproductives.map(a=>a.ci)]),
    maduro:k=>{agora.add(k);if(!vistos.has(k))vistos.set(k,colony.time);return colony.time-vistos.get(k)>=DAY;},
    livre:(a,b)=>!gente.some(x=>x>=a&&x<=b)
  });
  for(const k of vistos.keys())if(!agora.has(k))vistos.delete(k);
}
// Cuidado natural da superfície: recolhe montinhos soltos e alisa os cones aos poucos.
function tidySurface(dt){
  colony.tidyT=(Number.isFinite(colony.tidyT)?colony.tidyT:8)-dt;
  if(colony.tidyT>0||world.fieldsDirty)return;
  colony.tidyT=rr(6,10);
  if(!world.stats.plan)colony.tidyPlan=false;
  if(!colony.founding&&!colony.raid)varrerRestos();
  if(colony.founding||colony.raid||colony.alarm>0||winterShelterActive()||!world.entrances.length)return;
  if(!world.stats.plan&&!activeBuild()&&!(colony.autoT<4)&&ants.length>=8&&effectiveTaskWeights().dig>0){
    const tops=[];
    // Só restos pequenos: um morro grande, feito de propósito com Aterrar, fica onde está.
    for(let x=2,run=[],size=0;x<GW-1;x++){
      const i=idx(x,world.top[x]);
      if(x<GW-2&&looseDirt(i)){run.push(i);size+=Math.max(1,(world.naturalTop[x]||SURF)-world.top[x]);continue;}
      if(size<=30)for(const j of run)if(!world.block[j]&&!world.room[j]&&diggable(j))tops.push(j);
      run=[];size=0;
    }
    if(tops.length){
      const from=cx(pick(tops));
      tops.sort((p,q)=>Math.abs(cx(p)-from)-Math.abs(cx(q)-from)||p-q);
      for(const i of tops.slice(0,3))if(Math.abs(cx(i)-from)<=4)world.plan[i]=1;
      colony.tidyPlan=true;world.planDirty=world.fieldsDirty=true;return;
    }
  }
  smoothCone();
}
function simStep(dt) {
  colony.time += dt;
  if(surfaceTerrainDirty){
    const protectedCells=new Set([...brood.map(b=>b.ci),...reproductives.map(a=>a.ci)]);
    repairSurfaceTerrain(protectedCells);repairPlantGrounds();
  }
  if (world.fieldsDirty && (colony.fieldT -= dt) <= 0) { rebuildFields(); colony.fieldT = 0.25; }
  updateDigConnections();
  simulationIntegrity();
  colony.assignT -= dt;
  if (colony.assignT <= 0) { assignJobs(); colony.assignT = 1.5; }
  updateWeather(dt);
  updateEvents(dt);
  if(colony.time>=(colony.plantGroundAt||0)){colony.plantGroundAt=colony.time+8;repairPlantGrounds();}
  ECO.step(dt); ecoFoes = ECO.foes();
  dispatchCarcassCrews();
  if(colony.autoWork)updateBuild();
  autoPlan(dt);
  tidySurface(dt);
  obsPlanWatchdog();
  updateRaid(dt);
  guardRouteBudget=6;
  updateSoldierReserve();
  if(colony.spiderLossNotice>0&&colony.time>=(colony.spiderNoticeAt||0)){const n=colony.spiderLossNotice;colony.spiderLossNotice=0;colony.spiderNoticeAt=colony.time+8;ECO.log(`${n} formiga(s) morreram em ataques de aranha`);toast(`${n} formiga(s) perdidas em ataques de aranha. Consulte o relatório.`,'alert',5);}
  colony.alarm = Math.max(0, colony.alarm - dt);
  updateRestVisits();
  royalCareStep(dt);
  socialCastesStep();socialStep();
  nestTraffic.fill(0);for(const a of ants)if(!a.dead&&!a.reserveHidden&&world.cell[a.ci]===DUG)nestTraffic[a.ci]++;
  refreshCrowding();
  for (const a of ants) { if(a.dead)continue;a.chew = false; const ox=a.x,oy=a.y,oldGait=a.gait; updateAnt(a, dt); if(!a.hopperGrip)localSeparation(a,dt); antWatchdog(a);
    const moved=Math.hypot(a.x-ox,a.y-oy),resting=a.hitchHost||a.reserveHidden||a.restVisit?.arrived||a.brain?.microRestUntil>colony.time;
    if(!resting&&moved>.008&&moved<Math.max(2,a.spd*dt*3)){if(a.gait===oldGait)a.gait+=moved*.55/a.s;a.moving=true;}
    if(!resting&&(a.moving||a.turning)&&a.gait!==oldGait)a.lastStepAt=colony.time;else if(resting)a.lastStepAt=-Infinity; if (!a.dead && a.age > a.life && a.caste !== 'queen') { a.dead = true; a.cause = 'velhice'; } if (!a.dead && a.hp <= 0 && a.caste !== 'queen') { a.dead = true; a.cause = a.lastAttackCause||'luta'; } }
  for (const v of invaders) { v.chew = false; updateInvader(v, dt); if (v.hp <= 0) { v.dead = true; if (colony.raid) colony.raid.killed++; addFx('splat', v.x, v.y, 3); } }
  resolveCombat(dt);
  updateBirds(dt);
  updateBrood(dt);
  firstBroodOpportunity();
  reproductiveStep(dt);
  if(colony.observationMode===true&&reproductiveReady()&&!ECO.winterActive()&&colony.rain<.2&&(colony.coldOut||0)<.3&&dayFactor()>.5)revoada();
  consumeFood(dt);
  broodGrowthNotice();
  // Progresso em tempo de simulação; pausa e recarga não contam tempo real.
  const st=colony.stats,gc=world.stats.gardenCells;
  if(gc.length>=8&&fungusTotal()>=gc.length*.5){st.gardenStable=(st.gardenStable||0)+dt;st.gardenStableBest=Math.max(st.gardenStableBest||0,st.gardenStable);}
  else st.gardenStable=0;
  updateFx(dt);
  for(const a of ants)if(!a.dead&&a.hp<=0&&a.caste!=='queen'){a.dead=true;a.cause=a.lastAttackCause||'luta';}
  recolherMortas();
  invaders = invaders.filter(v => !v.dead);
  recoverColony(dt);
  // crias órfãs de carregadoras mortas
  if(brood.some(b=>b.carried)){const livingIds=new Set(ants.map(a=>a.id));for(const b of brood)if(b.carried&&!livingIds.has(b.claim)){b.carried=false;b.claim=0;}}
}
// Toda morte passa por aqui: conta, registra a causa e solta o que a formiga fazia.
function recolherMortas(corpos=true){
  let houve=false;
  for (const a of ants) if (a.dead) {
    houve=true;
    if(a.socialActivity)finishSocial(a.socialActivity);if(corpos)rememberBody(a);
    colony.deaths++; ECO.onDeath(a);if(a.cause==='aranha'){colony.spiderLossNotice=(colony.spiderLossNotice||0)+1;}if(a.cause==='correicao'&&colony.raid)colony.raid.losses=(colony.raid.losses||0)+1;
    if (a.carry && a.carry !== 'soil' && a.carry !== 'leaf' && a.carry !== 'petal' && a.carry !== 'fungus' && a.carry !== 'waste') {
      for (const b of brood) if (b.carried && b.claim === a.id) { b.carried = false; b.claim = 0; b.ci = a.ci; b.x = a.x; b.y = a.y; }
    }
    if (a.leaf) releaseClaim(a);
    if(a.hitchHost)detachHitch(a);if(a.hitchRider)detachHitch(a.hitchRider);
    clearTask(a);
    dropCarc(a);
    if (a === queen) onQueenDeath();
  }
  if (houve) ants = ants.filter(a => !a.dead);
}
function onQueenDeath() { queen = null; }
// Regra de modo contínuo: perdas são reais, mas nunca há extinção irreversível.
function recoverColony(dt){
  if(colony.founding&&queen&&ants.includes(queen)&&!queen.dead)return;
  colony.recoveryT=Math.max(0,(colony.recoveryT||0)-dt);
  if(!queen||!ants.includes(queen)){
    const home=world.stats.royalCells.find(i=>world.walk[i]&&world.water[i]<.25)??world.stats.gardenCells.find(i=>world.walk[i]&&world.water[i]<.25)??surfCell(world.entrances[0]??(GW>>1));
    queen=spawnAntAtCell('queen',home);colony.founding=false;colony.foundStep=2;colony.recoveryT=0;
    toast('Uma nova rainha chegou. Cuide das próximas crias.','good',5);
  }
  queen.hp=Math.min(40,Math.max(1,queen.hp)+(invaders.length?0:dt*.1));
  let workers=0;for(const a of ants)if(!a.dead&&a.caste!=='queen'&&++workers>=4)break;
  if(workers>=4){colony.recoveryBrood=false;return;}
  if(workers>0||colony.recoveryT>0)return;
  // No modo observação, uma tentativa perdida pode ser retomada depois de um dia.
  // Não acumula reservas nem cria operárias prontas enquanto há uma geração viável.
  if(colony.recoveryBrood&&(colony.observationMode!==true||brood.some(b=>!b.dead)&&colony.reserve>=1.2))return;
  // A single limited, explicit game-mode aid after total worker loss, not an integrity repair.
  colony.recoveryBrood=true;colony.recoveryT=DAY;colony.reserve=Math.max(colony.reserve,8);
  colony.recoveryCount=(colony.recoveryCount||0)+1;
  if(colony.observationMode===true)ECO.log('a colônia perdeu todas as operárias. A rainha inicia uma nova geração');
  const garden=world.stats.gardenCells.find(i=>world.walk[i]&&world.water[i]<.25&&sameWalkRegion(i,queen.ci));
  if(garden!==undefined&&fungusTotal()<.005){world.fungus[garden]=.35;fungusDelta(.35);}
  colony.layT=0;
  toast('A rainha recebeu uma reserva para recomeçar. As novas operárias precisam de tempo para crescer.','',7);
  saveSoon();
}
