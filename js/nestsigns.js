'use strict';
// Sinais do ninho: a própria colônia sugere obras quando as condições reais pedem.
// Sem missões nem avisos constantes: no máximo um sinal ativo, cada tipo no máximo
// uma vez por dia, e o sinal desaparece sozinho quando a condição se resolve.
const COLONY_SIGNS=(()=>{
  let scanAt=0,event=null,crowd=new Map();
  const TYPES={
    trash:{tool:'room',room:ROOM_TRASH,icon:'trash',label:'Lixeira quase cheia',project:'trash',
      text:'<b>A lixeira está quase cheia</b>Uma nova câmara de descarte, longe do jardim, evita que o lixo volte aos túneis.'},
    garden:{tool:'room',room:ROOM_GARDEN,icon:'fungus',label:'Jardim lotado',project:'garden',
      text:'<b>O jardim de fungos está lotado</b>Ampliar o jardim dá espaço para o fungo crescer e alimentar mais operárias.'},
    nursery:{tool:'room',room:ROOM_NURSERY,icon:'egg',label:'Berçário apertado',project:'nursery',
      text:'<b>O berçário está apertado</b>Há mais ovos, larvas e pupas do que espaço. Um berçário maior facilita o cuidado.'},
    space:{tool:'dig',icon:'dig',label:'Falta espaço',
      text:'<b>A colônia cresceu</b>As operárias estão sem espaço nos túneis. Novas galerias dão lugar para todas.'},
    route:{tool:'dig',icon:'dig',label:'Túnel congestionado',
      text:'<b>Trânsito intenso neste túnel</b>Muitas operárias disputam a mesma passagem. Uma rota alternativa alivia o fluxo.'}
  };
  function state(){
    if(!colony.nestSigns||typeof colony.nestSigns!=='object'||Array.isArray(colony.nestSigns))colony.nestSigns={};
    const s=colony.nestSign;
    if(s&&(!TYPES[s.type]||!Number.isInteger(s.i)||s.i<0||s.i>=NCELL))colony.nestSign=null;
  }
  const workers=()=>ants.reduce((n,a)=>n+Number(!a.dead&&a.caste!=='queen'),0);
  const pick=cells=>{const ok=cells.filter(i=>world.fields.out[i]!==UNREACH);return ok.length?ok[(ok.length*.5)|0]:-1;};
  // Cada verificação devolve a célula onde o sinal aparece, ou -1 quando não há necessidade.
  // `keep` relaxa o limite para o sinal não piscar perto da fronteira.
  function check(type,keep){
    const st=world.stats,pop=workers();
    if(type==='trash'){
      if(st.trashCells.length<3)return -1;
      let junk=0;for(const i of st.trashCells)junk+=world.junk[i];
      return junk/(st.trashCells.length*4)>=(keep?.75:.85)?pick(st.trashCells):-1;
    }
    if(type==='garden'){
      if(st.gardenCells.length<4||pop<15)return -1;
      return fungusTotal()/st.gardenCells.length>(keep?.78:.88)?pick(st.gardenCells):-1;
    }
    if(type==='nursery'){
      if(!st.nurseryCells.length)return -1;
      const alive=brood.reduce((n,b)=>n+Number(!b.dead),0);
      return alive>=8&&alive>st.nurseryCells.length*(keep?1:1.15)?pick(st.nurseryCells):-1;
    }
    if(type==='space'){
      if(pop<30)return -1;
      if(st.dug/Math.max(1,pop*.65)>=(keep?.92:.8))return -1;
      // A ponta mais funda de um túnel comum é o lugar natural para continuar cavando.
      let best=-1,depth=-1;for(const i of st.dugCells||[])if(!world.room[i]&&world.fields.out[i]!==UNREACH&&cy(i)>depth&&world.water[i]<.3){depth=cy(i);best=i;}
      return best;
    }
    if(type==='route'){
      const c=event?.type==='route'&&keep?event.i:hotspot();
      if(c<0)return -1;
      return (crowd.get(c)||0)>=(keep?2:3)?c:-1;
    }
    return -1;
  }
  // Congestionamento: muitas operárias paradas ou passando na mesma célula de corredor.
  function hotspot(){
    const count=new Map();
    for(const a of ants){
      if(a.dead||a.caste==='queen')continue;
      const i=cellAt(a.x,a.y);if(i<0||i>=NCELL||world.cell[i]!==DUG||world.room[i]||cy(i)<=SURF+2)continue;
      const k=idx(Math.floor(cx(i)/2)*2,Math.floor(cy(i)/2)*2);count.set(k,(count.get(k)||0)+1);
    }
    let best=-1,n=0;for(const [k,v] of count)if(v>n){n=v;best=k;}
    const next=new Map();
    if(best>=0&&n>=7){
      // Ancora o sinal numa célula aberta do bloco 2×2.
      let anchor=-1;for(const j of [best,best+1,best+GW,best+GW+1])if(world.cell[j]===DUG&&!world.room[j]){anchor=j;break;}
      if(anchor>=0){next.set(anchor,(crowd.get(anchor)||0)+1);crowd=next;return anchor;}
    }
    crowd=next;return -1;
  }
  function blocked(){
    return colony.founding||colony.time<DAY*2||S.paused||colony.royalRisk||colony.raid||(colony.fieldRescue||[]).some(r=>world.cell[r[0]]===SOIL);
  }
  function marker(item){
    const s=colony.nestSign;if(!item||item.fieldEvent!=='sign'||!s||item.type!==s.type)return null;
    const t=TYPES[s.type],i=s.i;
    return {item,x:cx(i)*CS+CS/2,y:cy(i)*CS+CS/2,icon:t.icon,label:t.label,priority:.5,sign:true};
  }
  function markers(){
    if(isObservationMode())return [];
    state();const s=colony.nestSign;if(!s)return [];
    if(!event||event.type!==s.type)event={fieldEvent:'sign',type:s.type,i:s.i};
    event.i=s.i;const m=marker(event);return m?[m]:[];
  }
  function activate(item){
    if(isObservationMode())return false;
    const s=colony.nestSign;if(!s||item.type!==s.type)return false;
    const t=TYPES[s.type],m=marker(item);if(!m)return false;
    closeModal();closeHudStat(false);hideInspect();S.follow=null;S.waterFollow=null;
    if(t.room)S.roomType=t.room;
    selectTool(t.tool);
    S.eventCamera={x:m.x,y:m.y,z:Math.max(cam.z,2.4)};
    // Integra com "Projetos coletivos": a sugestão vira obra em andamento.
    const p=t.project&&(colony.historyProjects||[]).find(r=>Array.isArray(r)&&r[0]===t.project);
    if(p&&p[1]===0)p[1]=1;
    s.seen=true;saveSoon();
    toast(t.tool==='room'?'Cave um espaço conectado perto daqui e marque a câmara com a ferramenta Câmara.':'Cave novos túneis a partir daqui. As escavadeiras seguem o seu traçado.','',5,null,t.icon);
    return true;
  }
  function tick(){
    if(isObservationMode())return;
    if(S.mode!=='play'||S.restoreBusy||!S.loaded)return;
    const now=performance.now();if(now<scanAt)return;scanAt=now+3000;
    state();
    const s=colony.nestSign;
    if(s){
      // O sinal some quando a necessidade foi atendida (ou após um dia, sem insistência).
      const i=check(s.type,true);
      if(i<0||colony.time-s.at>DAY){colony.nestSign=null;event=null;saveSoon();}
      else if(i!==s.i&&s.type!=='route'){s.i=i;}
      return;
    }
    if(blocked()||!$('modal').hidden)return;
    if(colony.time-(Number(colony.nestSignAt)||-1e9)<DAY*.35)return;
    for(const type of Object.keys(TYPES)){
      if(colony.time-(Number(colony.nestSigns[type])||-1e9)<DAY)continue;
      const i=check(type,false);if(i<0)continue;
      colony.nestSign={type,i,at:colony.time};colony.nestSigns[type]=colony.time;colony.nestSignAt=colony.time;
      event={fieldEvent:'sign',type,i};saveSoon();
      toast(TYPES[type].text,'',10,event,TYPES[type].icon);
      return;
    }
  }
  function draw(){
    const s=colony.nestSign;if(isObservationMode()||!s||S.mode!=='play')return;
    // Marca discreta: um anel pontilhado que respira, sem cobrir o cenário.
    const x=cx(s.i)*CS+CS/2,y=cy(s.i)*CS+CS/2,t=performance.now()/1000,p=.5+.5*Math.sin(t*2.2);
    ctx.save();ctx.strokeStyle='rgba(255,236,190,'+(.35+.3*p)+')';ctx.lineWidth=.9;ctx.setLineDash([2.2,2.6]);
    ctx.beginPath();ctx.arc(x,y,CS*(1.6+.25*p),0,Math.PI*2);ctx.stroke();ctx.restore();
  }
  const origHUD=updateHUD;updateHUD=function(){tick();return origHUD();};
  const origTrail=drawTrail;drawTrail=function(V){origTrail(V);draw(V);};
  return {marker,markers,activate,tick,draw,check};
})();
