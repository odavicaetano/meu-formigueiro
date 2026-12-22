'use strict';
// História pessoal da colônia. Dados em arrays/primitivos: compatíveis com saves v4.
const COLONY_HISTORY=(()=>{
  const phases=['Fundação','Primeiros passos','Estabelecimento','Expansão','Maturidade'];
  const limits=[0,1,20,60,120];
  const memories={
    start:['O começo de tudo','A história desta colônia começou.','antHead'],
    egg:['A primeira cria','A colônia iniciou o desenvolvimento de sua cria.','egg'],
    worker:['As primeiras operárias','As operárias estão presentes na colônia.','antHead'],
    garden:['Um jardim vivo','O jardim de fungos sustenta a colônia.','fungus'],
    winter:['O primeiro inverno','A colônia chegou à estação mais fria.','snow'],
    defense:['Uma defesa bem-sucedida','A colônia resistiu a uma invasão.','achievement'],
    flight:['A primeira revoada','Uma geração de reprodutivos partiu.','flight'],
    care:['Um carinho para a rainha','O jogador ajudou nos cuidados reais.','royalHand'],
    trail:['Um caminho para as operárias','O jogador desenhou uma trilha de feromônios.','leaf'],
    journey:['A primeira expedição subterrânea','A exploradora concluiu uma jornada e trouxe descobertas para a colônia.','journey'],
    journey20:['Caçadora de sementes','Vinte sementes raras foram descobertas.','achievement'],
    journey9:['Mestre da exploração','Um tabuleiro 9 × 9 foi concluído.','achievement'],
    journey3:['Conhecendo o subsolo','A colônia concluiu três expedições.','achievement'],
    rescue:['Uma passagem reaberta','O jogador ajudou a remover terra de um túnel obstruído.','recover'],
    phase1:['Primeiros passos','A primeira geração de operárias está presente.','antHead'],
    phase2:['Estabelecimento','A população alcançou 20 formigas.','antHead'],
    phase3:['Expansão','A população alcançou 60 formigas.','antHead'],
    phase4:['Maturidade','A população alcançou 120 formigas.','achievement']
  };
  const EPITAFIO={pioneer:'A primeira de todas. Tudo começou com ela.',forage:'Trouxe incontáveis folhas para o jardim.',dig:'Abriu túneis que ainda guiam a colônia.',garden:'Cuidou do jardim de fungos com paciência.',nurse:'Protegeu ovos, larvas e pupas como ninguém.',guard:'Defendeu o ninho nos dias difíceis.',winter:'Atravessou o inverno ao lado das irmãs.',acompanhada:'Você acompanhou cada passo da rotina dela.'};
  const ESTRELA='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.8 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.6l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" fill="currentColor"/></svg>';
  const castaViva=new Map();
  const titles={pioneer:'Pioneira',forage:'Grande coletora',dig:'Escavadeira experiente',garden:'Jardineira veterana',nurse:'Guardiã do berçário',guard:'Sentinela veterana',winter:'Veterana do inverno'};
  const projects=[
    {id:'nursery',title:'Ampliar o berçário',hint:'Mais espaço para cuidar de ovos, larvas e pupas.',room:ROOM_NURSERY,icon:'egg',min:12,measure:()=>reachable(world.stats.nurseryCells),need:(n,v)=>v<Math.max(8,n*.4),gain:8},
    {id:'garden',title:'Expandir o jardim de fungos',hint:'Mais área para sustentar a população.',room:ROOM_GARDEN,icon:'fungus',min:20,measure:()=>reachable(world.stats.gardenCells),need:(n,v)=>v<n*.55,gain:12},
    {id:'rest',title:'Espaço de descanso',hint:'Crie um trecho subterrâneo seco, sem função de câmara.',icon:'antHead',min:25,measure:()=>world.stats.dugCells.filter(i=>restCenter(i)&&world.fields.out[i]!==UNREACH&&!world.room[i]&&world.water[i]<.2).length,need:(n,v)=>v<Math.max(6,n*.15),gain:8},
    {id:'exit',title:'Uma segunda saída',hint:'Abra outra passagem conectada até a superfície.',icon:'objectives',min:35,measure:()=>world.stats.olheiros,need:(n,v)=>v<2,gain:1},
    {id:'trash',title:'Organizar os resíduos',hint:'Amplie a área reservada para resíduos longe do jardim.',room:ROOM_TRASH,icon:'room',min:20,measure:()=>reachable(world.stats.trashCells),need:(n,v)=>v<Math.max(4,n*.12),gain:6}
  ];
  const reachable=cells=>(cells||[]).reduce((n,i)=>n+Number(world.fields.out[i]!==UNREACH&&world.walk[i]&&world.water[i]<.3),0);
  const day=()=>Math.floor(colony.time/DAY)+1;
  let nextScan=0, cachedRows=null, names=new Map(), currentPhase=0;
  function init(){
    const first=colony.historyVersion!==1;
    if(first||cachedRows!==colony.historyAnts){
      colony.historyMemories=(Array.isArray(colony.historyMemories)?colony.historyMemories:[]).filter(r=>Array.isArray(r)&&Number.isFinite(r[1])&&r[1]>=1&&(Object.hasOwn(memories,r[0])||projects.some(p=>'project:'+p.id===r[0]))).slice(0,32);
      colony.historyAnts=(Array.isArray(colony.historyAnts)?colony.historyAnts:[]).filter(r=>Array.isArray(r)&&typeof r[0]==='string'&&r[0].length<=160&&Object.hasOwn(titles,r[1])&&Number.isFinite(r[2])).slice(0,20);
      colony.historyProjects=(Array.isArray(colony.historyProjects)?colony.historyProjects:[]).filter(r=>Array.isArray(r)&&projects.some(p=>p.id===r[0])&&[0,1,2].includes(r[1])&&Number.isFinite(r[2])&&Number.isFinite(r[3])&&r[3]>r[2]).slice(0,5);
      cachedRows=colony.historyAnts;names=new Map();
      for(const r of cachedRows){if(!names.has(r[0]))names.set(r[0],[]);names.get(r[0]).push(r[1]);}
      nextScan=0;
    }
    colony.historyVersion=1;
    if(!Number.isFinite(colony.historyUnread))colony.historyUnread=0;
    if(!Number.isInteger(colony.historyPhase)||colony.historyPhase<0||colony.historyPhase>4)colony.historyPhase=0;
    return first;
  }
  function remember(id,retro=false){
    if(colony.historyMemories.some(r=>r[0]===id))return false;
    colony.historyMemories.push([id,day(),retro?1:0]);colony.historyUnread++;return true;
  }
  function award(a,id){
    if(!a||!a.name||colony.historyAnts.some(r=>r[1]===id))return false;
    const name=String(a.name).slice(0,160);
    colony.historyAnts.push([name,id,day()]);if(!names.has(name))names.set(name,[]);
    names.get(name).push(id);colony.historyUnread++;return true;
  }
  function scan(force=false){
    if(S.mode!=='play'||S.restoreBusy||!S.loaded||!ants.length)return;
    const first=init(), now=performance.now();
    if(!force&&now<nextScan)return;
    nextScan=now+2000;
    const workers=ants.filter(a=>!a.dead&&a.caste!=='queen'), n=workers.length, peak=Math.max(n,Math.max(0,(colony.stats?.peakPop||0)-1));
    if(first)colony.historyPioneerEligible=n===0&&colony.born===0;
    let changed=remember('start',first&&(day()>1||n>0));
    const mark=(id,yes)=>{if(yes&&remember(id,first))changed=true;};
    mark('egg',brood.some(b=>!b.dead)||colony.born>0);
    mark('worker',n>0||colony.born>0);
    mark('garden',fungusTotal()>=1);
    mark('winter',ECO.seasonInfo().season.id==='inverno');
    mark('defense',colony.raidsWon>0);mark('flight',colony.revoadas>0);mark('care',colony.stats?.manualRoyalCare>0);
    mark('trail',colony.stats?.manualTrailStrokes>0);mark('rescue',colony.stats?.manualRescueSessions>0);mark('journey',colony.journeyCompleted>=1);mark('journey3',colony.journeyCompleted>=3);mark('journey20',(colony.stats?.journeySeeds||0)>=20);mark('journey9',(colony.stats?.journeyBoard9||0)>=1);
    currentPhase=colony.historyPhase;
    for(let i=1;i<limits.length;i++)if((i===1?peak:peak+1)>=limits[i]){
      currentPhase=Math.max(currentPhase,i);mark('phase'+i,true);
    }
    if(currentPhase!==colony.historyPhase){colony.historyPhase=currentPhase;changed=true;}
    if(n>0){
      // No save antigo não inventamos a identidade da primeira operária.
      if(colony.historyPioneerEligible&&colony.born>0){
        if(colony.born===1&&n===1)changed=award(workers[0],'pioneer')||changed;
        colony.historyPioneerEligible=false;changed=true;
      }
      for(const job of ['forage','dig','garden','nurse']){
        if(colony.historyAnts.some(r=>r[1]===job))continue;
        let best=null,score=59;
        for(const a of workers){const v=jobExperience(a,job);if(v>score){best=a;score=v;}}
        changed=award(best,job)||changed;
      }
      if(!colony.historyAnts.some(r=>r[1]==='guard')){
        const a=workers.find(a=>a.caste==='sol'&&a.age>=DAY*5&&colony.raidsWon>0);
        changed=award(a,'guard')||changed;
      }
      if(!colony.historyAnts.some(r=>r[1]==='winter')&&ECO.seasonInfo().season.id==='inverno'){
        const a=workers.find(a=>a.age>=DAY*4);changed=award(a,'winter')||changed;
      }
    }
    // Projetos opcionais: não modificam o terreno ao aparecer.
    if(!colony.founding)for(const p of projects){
      const r=colony.historyProjects.find(r=>r[0]===p.id);
      if(r&&r[1]===2)continue;
      if(!r&&n<p.min)continue;
      const value=p.measure();
      if(!r&&p.need(n,value)){
        colony.historyProjects.push([p.id,0,value,p.id==='exit'?2:value+p.gain]);colony.historyUnread++;changed=true;
      }else if(r&&(r[1]===1||isObservationMode())&&value>=r[3]){
        r[1]=2;remember('project:'+p.id);changed=true;
      }else if(r&&r[1]===0&&isObservationMode()&&value>r[2]){
        r[1]=1;changed=true;
      }
    }
    changed=registrarMemoriais()||changed;
    changed=reequilibrarDias()||changed;
    if(changed){refreshMenuNotices();saveSoon();}
  }
  // Formigas de destaque (títulos) e acompanhadas ganham uma página no livro quando partem.
  function registrarMemoriais(){
    if(!Array.isArray(colony.historyMemorial))colony.historyMemorial=[];
    const vivas=new Map();for(const a of ants)if(!a.dead&&a.name)vivas.set(a.name,a);
    if(typeof reproductives!=='undefined')for(const a of reproductives)if(!a.dead&&a.name)vivas.set(a.name,a);
    const alvo=new Map();
    for(const r of colony.historyAnts){if(!alvo.has(r[0]))alvo.set(r[0],[]);alvo.get(r[0]).push(r[1]);}
    for(const n of [...(colony.marcadas||[]),...(colony.rotinas||[]).map(r=>r[0])]){if(!alvo.has(n))alvo.set(n,[]);if(!alvo.get(n).includes('acompanhada'))alvo.get(n).push('acompanhada');}
    let mudou=false;
    for(const [nome,tipos] of alvo){
      const a=vivas.get(nome);
      if(a){castaViva.set(nome,a.caste||'min');continue;}
      const m=colony.historyMemorial.find(r=>r[0]===nome);
      if(m){for(const t of tipos)if(!m[2].includes(t)){m[2].push(t);mudou=true;}continue;}
      colony.historyMemorial.push([String(nome).slice(0,160),day(),tipos.slice(),castaViva.get(nome)||'min',castaViva.has(nome)?0:1]);colony.historyUnread++;mudou=true;
    }
    if(colony.historyMemorial.length>60)colony.historyMemorial.splice(0,colony.historyMemorial.length-60);
    return mudou;
  }
  // Saves antigos: registros criados depois caíram todos no mesmo dia. Uma única vez,
  // esses blocos são espalhados entre o Dia 1 e o dia do bloco, na ordem em que uma colônia cresce.
  // [ordem, parte do caminho até o dia do bloco, dia máximo]
  const RITMO={start:[0,0,1],egg:[1,.02,2],garden:[2,.03,4],worker:[3,.04,5],phase1:[4,.05,6],trail:[5,.08,12],care:[6,.11,16],phase2:[7,.14,22],
    'project:nursery':[8,.2],winter:[9,.24],defense:[10,.29],'project:garden':[11,.34],journey:[12,.39],phase3:[13,.45],rescue:[14,.5],'project:trash':[15,.55],
    journey3:[16,.6],flight:[17,.65],'project:rest':[18,.7],phase4:[19,.75],'project:exit':[20,.8],journey20:[21,.86],journey9:[22,.92]};
  const CORRENTES=[['start','egg','worker','phase1','phase2','phase3','phase4'],['start','garden'],['worker','trail'],['worker','care'],['worker','defense'],['phase1','flight'],['worker','journey','journey3','journey20'],['journey','journey9'],['worker','rescue']];
  const RITMO_FORMIGA={pioneer:.03,forage:.3,dig:.4,garden:.5,nurse:.6,guard:.7,winter:.78};
  function reequilibrarDias(){
    if(colony.diarioReequilibradoV1===true)return false;
    colony.diarioReequilibradoV1=true;
    // Entradas idênticas: fica a primeira.
    const vistos=new Set();colony.historyMemories=colony.historyMemories.filter(r=>!vistos.has(r[0])&&vistos.add(r[0]));
    const linhas=new Set();if(Array.isArray(colony.log))colony.log=colony.log.filter(r=>{const k=r[0]+'|'+r[1];return !linhas.has(k)&&linhas.add(k);});
    const hoje=day();if(hoje<=10)return true;
    const usados=new Map(),usar=(d,n=1)=>usados.set(d,(usados.get(d)||0)+n);
    // Bloco: três ou mais registros no mesmo dia, ou dois que já nasceram como "de antes". Os primeiros dias são cheios de verdade.
    const blocos=(lista,dia,antigo)=>{
      const porDia=new Map();for(const r of lista){const d=dia(r);if(!porDia.has(d))porDia.set(d,[]);porDia.get(d).push(r);}
      const sai=new Set();for(const [d,rs] of porDia)if(d>3&&(rs.length>=3||rs.filter(antigo).length>=2))for(const r of rs)sai.add(r);
      return sai;
    };
    // Dia livre mais perto do alvo; sem dia livre, o menos cheio.
    const vaga=(alvo,de,ate)=>{
      de=Math.max(1,Math.ceil(de));ate=Math.max(de,Math.floor(ate));alvo=clamp(Math.round(alvo),de,ate);
      let melhor=alvo,nota=Infinity;
      for(let d=de;d<=ate;d++){const n=(usados.get(d)||0)*1e6+Math.abs(d-alvo);if(n<nota){nota=n;melhor=d;}}
      return melhor;
    };
    const mem=colony.historyMemories,mover=blocos(mem,r=>r[1],r=>r[2]===1),dias=new Map();
    for(const r of mem)if(!mover.has(r)){dias.set(r[0],r[1]);usar(r[1]);}
    const antes=id=>CORRENTES.flatMap(c=>c.includes(id)?c.slice(0,c.indexOf(id)):[]),depois=id=>CORRENTES.flatMap(c=>c.includes(id)?c.slice(c.indexOf(id)+1):[]);
    const ordem=id=>(RITMO[id]||[18,.7])[0];
    let inverno=1;while(inverno<hoje&&ECO.seasonInfo((inverno-1)*DAY).season.id!=='inverno')inverno++;
    for(const r of [...mover].sort((a,b)=>ordem(a[0])-ordem(b[0]))){
      const [id,original]=r,[,parte,teto=Infinity]=RITMO[id]||[18,.7];
      let de=Math.max(1,...antes(id).map(k=>dias.has(k)?dias.get(k)+1:1));
      let ate=Math.min(original,...depois(id).map(k=>dias.has(k)?dias.get(k)-1:Infinity));
      if(id==='winter')de=Math.max(de,Math.min(inverno,original));
      if(id==='start')de=ate=1;
      const alvo=id==='winter'?de:Math.min(teto,1+(original-1)*parte);
      const novo=vaga(alvo,Math.min(de,original),Math.max(1,ate));
      dias.set(id,novo);usar(novo);
      // O quarto campo guarda o dia que estava no save.
      if(novo!==original){r[1]=novo;r[2]=0;r[3]=original;}
    }
    mem.sort((a,b)=>a[1]-b[1]||ordem(a[0])-ordem(b[0]));
    // Formigas de destaque: nunca antes de a própria formiga nascer.
    const nasceu=new Map(ants.filter(a=>!a.dead&&a.name).map(a=>[a.name,Math.max(1,hoje-Math.floor((a.age||0)/DAY))])),destaque=new Map();
    const titulos=blocos(colony.historyAnts,r=>r[2],()=>false);
    for(const r of colony.historyAnts){
      if(titulos.has(r)){
        const original=r[2],de=Math.max(nasceu.get(r[0])||1,(dias.get('worker')||0)+1,r[1]==='guard'?dias.get('defense')||1:1,r[1]==='winter'?inverno:1);
        const novo=vaga(1+(original-1)*(RITMO_FORMIGA[r[1]]||.6),Math.min(de,original),original);
        if(novo!==original){r[2]=novo;r[3]=original;}
        usar(r[2]);
      }
      destaque.set(r[0],Math.max(destaque.get(r[0])||1,r[2]));
    }
    // Páginas "Em memória": entre o destaque da formiga e o dia do bloco.
    const lem=colony.historyMemorial||[],partidas=[...blocos(lem,r=>r[1],r=>r[4]===1)];
    for(const r of lem)if(!partidas.includes(r))usar(r[1]);
    partidas.forEach((r,k)=>{
      const original=r[1],de=Math.min(original,(destaque.get(r[0])||(dias.get('worker')||1))+1);
      const novo=vaga(de+(original-de)*(k+1)/(partidas.length+1),de,original);
      usar(novo);if(novo!==original){r[1]=novo;r[5]=original;}
    });
    lem.sort((a,b)=>a[1]-b[1]);
    return true;
  }
  function pilulas(tipos){
    return tipos.map(t=>'<span class="memorial-pilula'+(t==='acompanhada'?' acomp':'')+'">'+ESTRELA+(t==='acompanhada'?'Acompanhada':esc(titles[t]||'Destaque'))+'</span>').join('');
  }
  function paginaMemorial(r){
    const [nome,dia,tipos,casta,retro]=r,rot=(colony.rotinas||[]).find(x=>x[0]===nome),ult=rot?(rot[1]||[]).slice(-2).map(x=>x[1]).filter(Boolean):[];
    const epi=tipos.map(t=>EPITAFIO[t]).filter(Boolean).slice(0,2).join(' ');
    return '<article class="history-page memorial-page"><div class="memorial-retrato"><canvas data-memorial="'+esc(casta||'min')+'" aria-hidden="true"></canvas><span class="memorial-estrela">'+ESTRELA+'</span></div><span class="history-stamp" aria-label="Dia '+dia+'"><small>Dia</small>'+dia+'</span><div class="history-page-copy"><small class="memorial-kicker">Em memória</small><b>'+esc(nome)+'</b><span class="memorial-pilulas">'+pilulas(tipos)+'</span><span>'+esc(epi)+'</span>'+(ult.length?'<small class="memorial-rotina">Últimos registros: '+esc(ult.join(' · '))+'</small>':'')+(retro?'<small>Memória preservada</small>':'')+'</div></article>';
  }
  // Retrato da formiga para a página de memória: perfil com folhas em volta, como uma medalha.
  function pintarRetrato(c,casta){
    const dpr=Math.min(2,devicePixelRatio||1),w=c.clientWidth||132,h=c.clientHeight||132;c.width=w*dpr;c.height=h*dpr;
    const g=c.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);
    const q=g.createRadialGradient(w/2,h*.42,4,w/2,h/2,w*.62);q.addColorStop(0,'#fff6dd');q.addColorStop(1,'#e8cf9e');g.fillStyle=q;g.beginPath();g.arc(w/2,h/2,w/2-3,0,6.3);g.fill();
    g.strokeStyle='#c99a2e';g.lineWidth=3;g.stroke();
    for(let k=0;k<14;k++){const a=Math.PI*.15+k/13*Math.PI*.7;for(const sx of [-1,1]){g.save();g.translate(w/2+Math.cos(a+Math.PI/2)*sx*(w/2-12)*-1,h/2+Math.sin(a+Math.PI/2)*(h/2-12));g.rotate((a+Math.PI/2)*sx*-1+(sx<0?Math.PI:0));g.fillStyle=k%2?'#7f9a4c':'#9bb65f';g.beginPath();g.ellipse(0,0,6,2.6,0,0,6.3);g.fill();g.restore();}}
    try{drawAnt(g,w/2,h*.55,0,casta==='sol'?4.2:casta==='med'?4.6:5.2,1.2,false,null,casta||'min',0,{pitch:1.25});}catch(e){}
  }
  function openProject(id){
    if(isObservationMode())return;
    const p=projects.find(p=>p.id===id),r=colony.historyProjects.find(r=>r[0]===id);
    if(!p||!r||r[1]===2)return;
    const starting=r[1]===0;r[1]=1;saveSoon();closeModal();audioInit();
    if(starting&&p.room&&world.stats.plan<40&&colony.weights.dig>0&&planChamber(p.room)){
      selectTool('hand');toast('Projeto planejado! As escavadeiras vão trabalhar na nova câmara.','good',5);
    }else{
      selectTool('dig');toast(p.room?'Cave um espaço conectado e marque a câmara com a ferramenta Câmara.':p.hint,'',5);
    }
  }
  function open(){
    scan(true);init();colony.historyUnread=0;refreshMenuNotices();saveSoon();
    const phase=colony.historyPhase,visit=recentVisit();
    // Livro de memórias: capa e uma página por memória, em ordem cronológica.
    const bookPages=colony.historyMemories.map(r=>{
      const p=projects.find(p=>'project:'+p.id===r[0]), m=memories[r[0]]||(p?['Projeto concluído: '+p.title,p.hint,p.icon]:null);
      if(!m)return '';
      // Cada memória é uma página ilustrada: vinheta com os modelos do jogo, papel e carimbo do dia.
      return '<article class="history-page"><canvas class="history-vignette" data-vignette="'+esc(r[0])+'" data-seed="'+(Number(r[1])||1)+'" aria-hidden="true"></canvas><span class="history-stamp" aria-label="Dia '+r[1]+'"><small>Dia</small>'+r[1]+'</span><div class="history-page-copy"><b><span class="history-page-icon">'+svg(m[2])+'</span>'+esc(m[0])+'</b><span>'+esc(m[1])+'</span>'+(r[2]?'<small>Já presente ao abrir o álbum</small>':'')+'</div></article>';
    });
    {
      // Páginas "Em memória" entram na ordem dos dias, junto das outras memórias.
      const mem=(colony.historyMemorial||[]).slice().sort((a,b)=>a[1]-b[1]),dias=colony.historyMemories.map(r=>r[1]),saida=[];let j=0;
      bookPages.forEach((p,i)=>{while(j<mem.length&&mem[j][1]<(dias[i]??Infinity))saida.push(paginaMemorial(mem[j++]));saida.push(p);});
      while(j<mem.length)saida.push(paginaMemorial(mem[j++]));
      bookPages.length=0;bookPages.push(...saida.filter(Boolean));
    }
    let colonyName='sua colônia';try{colonyName=SLOTS.nameOf()||colonyName;}catch{}
    const cover='<div class="hbook-cover"><span class="hbook-emblem">'+svg('diary')+'</span><small>Memórias de</small><strong>'+esc(colonyName)+'</strong><span>'+(bookPages.length?bookPages.length+(bookPages.length>1?' memórias':' memória')+' · '+esc(phases[phase])+', dia '+day():'As primeiras memórias aparecerão aqui.')+'</span>'+(bookPages.length?'<em>Deslize ou toque para abrir</em>':'')+'</div>';
    bookPages.unshift(cover);
    const chevron=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>';
    const book='<section class="hbook" aria-label="Livro de memórias da colônia"><div class="hbook-stage" tabindex="0"></div><div class="hbook-nav"><button type="button" class="hbook-btn" data-dir="-1" aria-label="Página anterior">'+chevron('M15 5l-7 7 7 7')+'</button><span class="hbook-count" aria-live="polite"></span><button type="button" class="hbook-btn" data-dir="1" aria-label="Próxima página">'+chevron('M9 5l7 7-7 7')+'</button></div></section>';
    const alive=new Set(ants.filter(a=>!a.dead).map(a=>a.name));
    // Destaques (títulos) e acompanhadas juntos; quem já partiu ganha a estrelinha no ícone.
    const grupo=new Map();
    for(const r of colony.historyAnts){if(!grupo.has(r[0]))grupo.set(r[0],{dia:r[2],tipos:[]});grupo.get(r[0]).tipos.push(r[1]);}
    for(const n of new Set([...(colony.marcadas||[]),...(colony.rotinas||[]).map(r=>r[0])])){if(!grupo.has(n))grupo.set(n,{dia:null,tipos:[]});grupo.get(n).tipos.push('acompanhada');}
    for(const r of (colony.historyMemorial||[]))if(grupo.has(r[0]))grupo.get(r[0]).morta=r[1];
    const antCards=[...grupo].map(([nome,g])=>'<div class="achievement-entry unlocked memorial-card'+(g.morta?' partiu':'')+'"><span class="achievement-badge">'+svg('antHead')+(g.morta?'<i class="memorial-badge-estrela">'+ESTRELA+'</i>':'')+'</span><div class="achievement-copy"><small>'+(g.morta?'Em memória · partiu no dia '+g.morta:alive.has(nome)?'Na colônia'+(g.dia?' · destaque desde o dia '+g.dia:''):'Memória preservada')+'</small><b>'+esc(nome)+'</b><span class="memorial-pilulas">'+pilulas(g.tipos)+'</span></div></div>').join('');
    const projectCards=colony.historyProjects.map(r=>{
      const p=projects.find(p=>p.id===r[0]),v=r[1]===2?r[3]:p.measure(), total=Math.max(1,r[3]-r[2]), done=Math.max(0,Math.min(total,v-r[2]));
      return '<div class="achievement-entry '+(r[1]===2?'unlocked':'')+'"><span class="achievement-badge">'+svg(p.icon)+'</span><div class="achievement-copy"><small>'+['Sugestão da colônia','Em andamento','Concluído'][r[1]]+'</small><b>'+esc(p.title)+'</b><span>'+esc(p.hint)+'</span>'+(r[1]===2?'':'<progress class="achievement-progress" aria-label="Progresso do projeto" value="'+done+'" max="'+total+'"></progress><small>'+done+'/'+total+(p.id==='exit'?' novas saídas':' novas células acessíveis')+'</small><div class="actions"><button data-history-project="'+p.id+'">'+(r[1]===0?'Iniciar projeto':'Continuar projeto')+'</button></div>')+'</div></div>';
    }).join('');
    openModal('<div class="achievement-heading"><span class="achievement-badge">'+svg('diary')+'</span><div><h2>História da colônia</h2><p class="small-note">'+esc(phases[phase])+' · Dia '+day()+'</p></div></div><progress class="achievement-progress" aria-label="Fase da colônia" value="'+phase+'" max="4"></progress><p class="small-note">'+(phase<4?'Próxima fase: '+phases[phase+1]+(phase===0?' · primeira operária':' · '+limits[phase+1]+' formigas'):'Última fase alcançada. A colônia continua evoluindo.')+'</p>'+(visit?'<p class="small-note history-last-visit">Última saída: '+esc(visitDate(visit[0]))+'</p>':'')+'<div class="achievement-gallery">'+book+'<div class="hist-lado"><h3>Projetos coletivos</h3>'+(projectCards||'<p class="small-note">Novas sugestões surgirão conforme a colônia crescer.</p>')+'<h3>Alimentos raros</h3>'+ (typeof COLONY_JOURNEY!=='undefined'?COLONY_JOURNEY.collection().map(r=>'<div class="achievement-entry '+(r.level?'unlocked':'')+'"><span class="achievement-badge">'+statSvg('leaf')+'</span><div class="achievement-copy"><b>'+esc(r.name)+'</b><span>'+esc(r.desc)+'</span><small>Nível '+r.level+'/3</small></div></div>').join(''):'')+'<h3>Formigas de destaque</h3>'+(antCards||'<p class="small-note">As operárias ganham títulos com a experiência. Use a estrela para acompanhá-las.</p>')+'</div></div><div class="actions"><button class="primary" id="mClose">Fechar</button></div>',()=>{
      installQuickTabs('journal', 'history');
      openBook(bookPages);
      for(const b of $('sheet').querySelectorAll('[data-history-project]'))b.onclick=()=>openProject(b.dataset.historyProject);
    });
  }
  // Curva contínua da dobra: o original permanece no DOM, sem mosaicos ou clones.
  function paperCurlGeometry(p,w,h){
    p=Math.max(0,Math.min(1,p));
    const wave=Math.sin(Math.PI*p),base=w*(1-p),bend=w*.145*wave;
    const clamp=x=>Math.max(0,Math.min(w,x));
    const top=clamp(base+bend*.72),bottom=clamp(base-bend*.72);
    const c1=clamp(base+bend*.45),c2=clamp(base-bend*1.15);
    const lift=Math.min(w*.29,base*.91)*wave;
    const edgeTop=top-lift*.68,edgeBottom=bottom-lift*1.05;
    const edgeC1=c1-lift*.88,edgeC2=c2-lift*1.16;
    const up=Math.min(h*.07,lift*.18),down=Math.min(h*.06,lift*.12);
    const f=x=>Number(x.toFixed(3));
    const fold='M '+f(top)+' 0 C '+f(c1)+' '+f(h*.28)+' '+f(c2)+' '+f(h*.72)+' '+f(bottom)+' '+f(h);
    const front='M 0 0 L '+f(top)+' 0 C '+f(c1)+' '+f(h*.28)+' '+f(c2)+' '+f(h*.72)+' '+f(bottom)+' '+f(h)+' L 0 '+f(h)+' Z';
    const back=fold+' Q '+f(bottom-lift*.45)+' '+f(h-down*.12)+' '+f(edgeBottom)+' '+f(h-down)+' C '+f(edgeC2)+' '+f(h*.72-down)+' '+f(edgeC1)+' '+f(h*.28+up)+' '+f(edgeTop)+' '+f(up)+' Q '+f(top-lift*.34)+' '+f(up*.2)+' '+f(top)+' 0 Z';
    const shade='M '+f(top)+' 0 C '+f(c1)+' '+f(h*.28)+' '+f(c2)+' '+f(h*.72)+' '+f(bottom)+' '+f(h)+' L '+f(bottom+w*.12*wave)+' '+f(h)+' C '+f(c2+w*.12*wave)+' '+f(h*.72)+' '+f(c1+w*.12*wave)+' '+f(h*.28)+' '+f(top+w*.12*wave)+' 0 Z';
    return {front,back,fold,shade,wave,base,lift};
  }
  // Um único SVG com contorno liso, verso iluminado e sombra projetada.
  function paperCurlLayer(w,h){
    const layer=document.createElement('div');layer.className='hbook-paper-layer';layer.setAttribute('aria-hidden','true');layer.inert=true;
    layer.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="none"><defs><linearGradient id="hbook-paper-back" x1="0" x2="1" y1="0" y2=".14"><stop offset="0" stop-color="#e5d2af"/><stop offset=".26" stop-color="#fff5de"/><stop offset=".55" stop-color="#f5e7ca"/><stop offset=".85" stop-color="#d9c099"/><stop offset="1" stop-color="#bda17b"/></linearGradient><linearGradient id="hbook-paper-shadow" x1="0" x2="1"><stop offset="0" stop-color="#49301b" stop-opacity=".36"/><stop offset=".64" stop-color="#49301b" stop-opacity=".08"/><stop offset="1" stop-color="#49301b" stop-opacity="0"/></linearGradient></defs><path data-paper-shadow fill="url(#hbook-paper-shadow)"/><path data-paper-back fill="url(#hbook-paper-back)" stroke="#bfa77f" stroke-width=".65" stroke-linejoin="round"/><path data-paper-fold fill="none" stroke="#fff8e6" stroke-width="1.1" stroke-linecap="round" opacity=".7"/></svg>';
    return {layer,back:layer.querySelector('[data-paper-back]'),fold:layer.querySelector('[data-paper-fold]'),shadow:layer.querySelector('[data-paper-shadow]')};
  }
  function openBook(pages){
    const stage=$('sheet').querySelector('.hbook-stage');if(!stage)return;
    try{carregarSomArquivo('assets/sons/pagina.mp3');}catch(_){}
    const count=$('sheet').querySelector('.hbook-count'),btns=[...$('sheet').querySelectorAll('.hbook-btn')];
    const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
    let idx=0,busy=false,cur=null;
    const build=k=>{const d=document.createElement('div');d.className='hbook-sheet'+(k===0?' is-cover':'');d.innerHTML=pages[k];
      for(const c of d.querySelectorAll('canvas[data-vignette]'))if(typeof COLONY_VIGNETTE!=='undefined')COLONY_VIGNETTE.paint(c,c.dataset.vignette,+c.dataset.seed||1);for(const c of d.querySelectorAll('canvas[data-memorial]'))requestAnimationFrame(()=>pintarRetrato(c,c.dataset.memorial));if(k>0)d.insertAdjacentHTML('beforeend','<span class="hbook-folio" aria-hidden="true">— '+k+' —</span>');return d;};
    const sync=()=>{count.textContent=idx===0?'Capa':idx+' / '+(pages.length-1);btns[0].disabled=idx===0;btns[1].disabled=idx>=pages.length-1;};
    cur=build(0);stage.append(cur);sync();
    function go(dir){
      const k=idx+dir;if(busy||k<0||k>=pages.length)return;
      const next=build(k);idx=k;sync();audioInit();somPagina();
      if(calm){cur.replaceWith(next);cur=next;return;}
      busy=true;btns.forEach(b=>b.disabled=true);
      const turning=dir>0?cur:next;
      stage.append(next);
      const w=turning.offsetWidth,ht=turning.offsetHeight;
      const done=()=>{turning.classList.remove('hbook-paper-turn');turning.style.clipPath='';cur.remove();cur=next;busy=false;sync();};
      if(w<10||ht<10||!CSS.supports('clip-path','path("M 0 0 L 1 0 L 1 1 Z")')){done();return;}
      const {layer,back,fold,shadow}=paperCurlLayer(w,ht);
      turning.classList.add('hbook-paper-turn');
      stage.append(layer);
      const started=performance.now(),duration=760;
      function frame(now){
        if(!stage.isConnected||$('modal').hidden||stage.offsetWidth!==w||turning.offsetHeight!==ht){layer.remove();done();return;}
        const elapsed=Math.min(1,Math.max(0,(now-started)/duration));
        const eased=elapsed*elapsed*(3-2*elapsed),p=dir>0?eased:1-eased;
        const g=paperCurlGeometry(p,w,ht);
        turning.style.clipPath='path("'+g.front+'")';
        back.setAttribute('d',g.back);fold.setAttribute('d',g.fold);shadow.setAttribute('d',g.shade);
        // Sem linhas residuais nos extremos; o papel repousa sem degraus.
        const opacity=Math.min(1,g.lift/4);
        back.setAttribute('opacity',opacity);fold.setAttribute('opacity',opacity*.68);shadow.setAttribute('opacity',g.wave);
        if(elapsed<1)requestAnimationFrame(frame);
        else{layer.remove();done();}
      }
      frame(started);
    }
    for(const b of btns)b.onclick=()=>go(+b.dataset.dir);
    // Salto direto para uma página (abas do álbum).
    stage.irPara=k=>{if(busy||k===idx||k<0||k>=pages.length)return;const next=build(k);cur.replaceWith(next);cur=next;idx=k;sync();audioInit();somPagina();};
    stage.onkeydown=e=>{if(e.key==='ArrowRight'){go(1);e.preventDefault();}else if(e.key==='ArrowLeft'){go(-1);e.preventDefault();}};
    let sx=null,sy=0;
    stage.onpointerdown=e=>{sx=e.clientX;sy=e.clientY;};
    stage.onpointerup=e=>{if(sx===null)return;const dx=e.clientX-sx,dy=e.clientY-sy;sx=null;
      if(Math.abs(dx)>36&&Math.abs(dx)>Math.abs(dy))go(dx<0?1:-1);else if(Math.abs(dx)<8&&Math.abs(dy)<8){const r=stage.getBoundingClientRect();go(e.clientX<r.left+r.width*.33?-1:1);}};
    stage.onpointercancel=()=>{sx=null;};
  }
  function inspect(a){
    const parent=$('inspect').querySelector('.inspect-main');if(!parent)return;
    let label=parent.querySelector('[data-history-title]');const list=names.get(a.name)||[];
    if(!list.length){label?.remove();return;}
    if(!label){label=document.createElement('div');label.className='inspect-line';label.dataset.historyTitle='1';label.style.color='inherit';label.innerHTML=svg('achievement')+'<span></span>';parent.querySelector('.inspect-role').after(label);}
    const value=list.map(k=>titles[k]).join(' · '),span=label.querySelector('span');if(span.textContent!==value)span.textContent=value;
  }
  const originalHUD=updateHUD;updateHUD=function(){scan();originalHUD();};
  const originalInspect=showInspect;showInspect=function(a){originalInspect(a);inspect(a);};
  return {scan,open,openBook};
})();
