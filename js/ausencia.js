'use strict';
// ============================================================
//  MODO OBSERVAÇÃO: A COLÔNIA VIVE ENQUANTO VOCÊ ESTÁ FORA
//  Ao voltar, o tempo fora é calculado em blocos, de uma vez, antes do
//  primeiro quadro: postura, cria, comida, idade, estação, obra e galhos
//  seguem as mesmas regras do jogo, sem mover cada formiga. Não há espera.
//  O resumo aparece sobre o jogo já aberto e só mostra o que aconteceu.
// ============================================================
const MF_AUSENCIA = (() => {
  // CAP: até seis dias da colônia. MIN: menos que isso não é ausência (s reais).
  // RESUMO: ausência curta não abre cartão, para não interromper à toa.
  const CAP=DAY*6,MIN=45,RESUMO=300,PASSO=2,BLOCO=15;
  // Ritmos por dia, medidos na simulação ao vivo.
  const FOLHAS=.28,CELULAS=25,UMIDADE={primavera:54,verao:44,outono:44,inverno:38};
  let escondidoEm=0,agendado=null,pronto=null,el=null;
  const obs=()=>colony.observationMode===true&&!colony.founding&&!!queen&&!queen.dead;
  const guardado=()=>Number.isFinite(colony.absenceRemaining)?Math.max(0,colony.absenceRemaining):0;
  function reset(){agendado=pronto=null;escondidoEm=0;fechar();}

  // Até três dias rápidos; depois, um dia da colônia a cada oito horas.
  function tempoDaColonia(seg){
    return Math.min(CAP,guardado()+Math.min(DAY*3,seg)+Math.max(0,seg-DAY*3)*DAY/(8*3600));
  }
  const vale=seg=>!S.visita&&!S.restoreBusy&&obs()&&Number.isFinite(seg)&&seg>=MIN;

  // Ao abrir a partida: calcula já, antes de o mapa ser pintado.
  function pedir(seg,origem){
    if(!vale(seg))return false;
    executar({seg,origem});
    return true;
  }
  function escondeu(){if(!escondidoEm)escondidoEm=Date.now();}
  // Ao voltar para a aba: calcula no próximo quadro livre (sem menu, pausa ou minijogo aberto).
  function voltou(origem){
    if(!escondidoEm)return !!agendado;
    const seg=(Date.now()-escondidoEm)/1000;escondidoEm=0;
    if(S.mode==='play'&&vale(seg))agendado={seg:seg+(agendado?.seg||0),origem:agendado?.origem||origem};
    return !!agendado;
  }
  function quadro(){
    if(!agendado||S.mode!=='play'||S.paused||S.restoreBusy||document.hidden)return;
    fechar(true); // um resumo antigo ainda aberto dá lugar ao novo
    if(telaOcupada())return;
    const q=agendado;agendado=null;
    if(!vale(q.seg))return;
    executar(q);mostrar();
  }
  function executar({seg,origem}){
    const total=tempoDaColonia(seg),antes=retrato();
    for(const k of ['absenceRemaining','absenceDone','absenceBefore','absenceOrigin','absenceRaidExtra'])delete colony[k];
    S.timelapse=true; // cala avisos: o resumo conta tudo
    try{viver(total);}
    catch(e){console.warn('Tempo fora:',e);}
    finally{S.timelapse=false;}
    pronto={seg,itens:novidades(antes,retrato())};
    if(Array.isArray(origem))finishVisit(origem);
    else colony.visitSummary=[];
  }

  // ---------- o tempo fora, em blocos ----------
  function viver(total){
    ECO.ensureStats();
    let resta=total,bloco=0,obra=0,folha=0,cavar=0,camas=[],vagas=new Map();
    const trabalhadoras=()=>ants.reduce((n,a)=>n+Number(!a.dead&&a.caste!=='queen'&&a.caste!=='sol'),0);
    if(total>DAY*.25)encerrarVisitas();
    if(world.room[queen.ci]!==ROOM_ROYAL){const c=world.stats.royalCells.find(i=>world.walk[i]&&world.water[i]<.2);if(c!==undefined)pousar(queen,c);}
    while(resta>1e-6){
      const dt=Math.min(PASSO,resta);resta-=dt;colony.time+=dt;
      if(bloco<=0){
        bloco=BLOCO;const n=trabalhadoras(),d=Math.min(BLOCO,resta+dt);
        camas=world.stats.nurseryCells.filter(i=>world.walk[i]&&world.water[i]<.2&&sameWalkRegion(i,queen.ci));
        vagas=new Map();for(const b of brood)if(!b.dead)vagas.set(b.ci,(vagas.get(b.ci)||0)+1);
        ECO.emLote(d,n);
        clima(d);
        crescerPlantas(d);
        folha=colher(folha+n*FOLHAS*d/DAY*(1-ECO.seasonInfo().mix('winter')));
        jardinar();
        cavar+=CELULAS*d/DAY*Math.min(1,n/150)*(ECO.winterActive()?.5:1);
      }
      bloco-=dt;obra+=dt;
      if(obra>=DAY/4){cavar=construir(cavar,obra);obra=0;}
      for(const a of ants){a.age+=dt;if(a.caste!=='queen'&&a.age>a.life){a.dead=true;a.cause='velhice';}}
      cuidar(camas,vagas);
      colony.layT-=dt;
      if(colony.layT<=0&&world.room[queen.ci]===ROOM_ROYAL)rainhaPoe(queen);
      updateBrood(dt);
      consumeFood(dt);
      if(ants.some(a=>a.dead))recolherMortas(false);
    }
    retomar(total);
  }
  function pousar(a,i){a.ci=i;a.x=cx(i)*CS+CS/2;a.y=antFloorY(i);a.wp=false;a.pause=0;}
  // Ataques e visitantes de passagem já foram embora; ninguém é ferido sem estar sendo visto.
  function encerrarVisitas(){
    ECO.dispensarVisitantes();
    if(colony.raid||invaders.length){colony.raid=null;invaders.length=0;colony.alarm=0;for(const a of ants)a.alarmT=0;}
  }
  function clima(dt){
    const alvo=UMIDADE[ECO.seasonInfo().season.id]||44;
    colony.moist+=(alvo-colony.moist)*(1-Math.exp(-dt/(DAY*2)));
    const w=world.water;for(let i=0;i<NCELL;i++)if(w[i]>0)setWater(i,Math.max(0,w[i]-dt*.02));
  }
  // Cada entrega sai de uma folha de verdade: sem planta, não há colheita.
  function colher(n){
    const fartura=14+ants.length*.08;
    if(n<1)return n;
    const folhas=[];for(const p of plants)if(p.grow>.5)for(const L of p.leaves)if(L.hp>.3&&!L.claim)folhas.push(L);
    while(n>=1){
      if(!folhas.length||colony.leaves>=fartura)return 0;
      n--;const k=Math.floor(Math.random()*folhas.length),L=folhas[k];
      L.hp-=.34;L.regrow=rr(DAY*.25,DAY*.5);if(L.hp<=.05)L.hp=0;
      if(L.hp<=.3){folhas[k]=folhas[folhas.length-1];folhas.pop();}
      colony.leaves++;recordEcoAchievement('leafDelivered');if(L.petal)recordEcoAchievement('petalDelivered');
    }
    return n;
  }
  function jardinar(){
    const canteiro=world.stats.gardenCells.filter(i=>world.walk[i]&&world.water[i]<.3);
    if(!canteiro.length)return;
    for(let k=0;k<64&&processLeafCulture(pick(canteiro),2.4);k++);
    while(colony.leaves>0){
      let falta=2.4;
      for(let k=0;k<8&&falta>.05;k++){const feito=growFungus(falta,pick(canteiro));if(feito<.01)break;falta-=feito;}
      if(falta>2.3)break; // jardim cheio: a folha fica guardada
      colony.leaves--;colony.waste+=.18;recordEcoAchievement('leafProcessed');
    }
    if(Array.isArray(colony.leafStockArt)&&colony.leafStockArt.length>colony.leaves)colony.leafStockArt.length=colony.leaves;
    while(colony.waste>=1){
      colony.waste--;const i=world.stats.trashCells.find(i=>world.junk[i]<4&&world.walk[i]);
      if(i!==undefined){world.junk[i]++;colony.trash++;recordEcoAchievement('wasteDelivered');}
    }
  }
  // Babás: levam ovos ao berçário e alimentam larvas com fungo do jardim.
  function cuidar(camas,vagas){
    if(ants.length<2)return;
    for(const b of brood){
      if(b.dead||b.carried)continue;
      if(camas.length&&(world.water[b.ci]>.2||world.room[b.ci]!==ROOM_NURSERY&&b.t>8)){
        const i=broodSpot(camas,vagas,camas[0]);vagas.set(i,(vagas.get(i)||0)+1);placeBrood(b,i);
      }
      if(b.type==='larva'&&b.hunger>.5&&takeFungus(.12)){b.hunger=0;b.fed++;recordEcoAchievement('larvaFeeds');}
    }
  }
  // Avança a obra planejada pela borda, sem tocar em tesouros (esses ficam para quem está olhando).
  function construir(n,dt){
    if(world.fieldsDirty)rebuildFields();
    if(world.stats.plan){
      const abre=i=>world.plan[i]&&diggable(i)&&!world.treasure.has(i)&&buildDirs.some(d=>world.cell[i+d]===DUG&&world.walk[i+d]||world.cell[i+d]===AIR);
      while(n>=1){
        let i=-1;for(let j=GW;j<NCELL-GW;j++)if(abre(j)){i=j;break;}
        if(i<0)break;
        while(n>=1&&i>=0){
          if(!digCell(i))return n;
          n--;const e=nearestEntrance(cx(i));
          if(e>=0)depositSoil(e+(Math.random()<.5?-1:1)*Math.round(rr(3,11)));
          i=[i+GW,i-1,i+1,i-GW].find(abre)??-1;
        }
      }
      if(world.fieldsDirty)rebuildFields();
    }
    updateBuild();if(world.fieldsDirty)rebuildFields();
    autoPlan(dt);
    return Math.min(n,CELULAS/4);
  }
  // Devolve a colônia ao vivo sem despejar de uma vez tudo o que estava marcado para o período.
  function retomar(total){
    for(const k of ['nextRain','nextRaid','nextBird','nextSeedBird','nextCarcass','ecoNext'])if(Number.isFinite(colony[k]))colony[k]+=total;
    if(total>DAY*.25){colony.rain=colony.rainTarget=colony.rainLeft=0;colony.starveT=Math.min(colony.starveT||0,8);}
    fx=fx.filter(f=>f.type!=='sparkle');newbornVisits.length=0;colony.assignT=0;
    if(world.fieldsDirty)rebuildFields();
    for(const a of ants)if(!world.walk[a.ci]&&!['climb','cut','down'].includes(a.state))ensureWalkable(a); // a terra nova não soterra ninguém
    if(!ECO.winterActive())return;
    // Chegou o inverno: quem estava na superfície já se abrigou.
    const abrigo=world.stats.dugCells.filter(i=>world.walk[i]&&world.water[i]<.2&&sameWalkRegion(i,queen.ci)&&cy(i)>SURF+6);
    if(abrigo.length)for(const a of ants)if(a!==queen&&(onSurface(a)||['climb','cut','down'].includes(a.state))){
      if(a.carry==='leaf'||a.carry==='petal')colony.leaves++;
      releaseClaim(a);dropCarc(a);clearTask(a);a.carry=null;a.pile=a.plant=a.chore=a.waterTrip=null;a.state='start';pousar(a,pick(abrigo));
    }
  }

  // ---------- resumo ----------
  function retrato(){
    const s=colony.stats||{},m=s.deathsBy||{};
    return {estacao:ECO.seasonInfo().season.id,nasceram:colony.born||0,folhas:s.leafDelivered||0,galhos:s.obstacles||0,ovos:s.royalEggs||0,velhice:m.velhice||0,fome:m.fome||0};
  }
  const ESTACOES={
    primavera:['A primavera chegou!','As formigas voltam ao trabalho.'],
    verao:['O verão chegou!','Dias quentes, com mais chuva.'],
    outono:['O outono chegou!','Hora de guardar alimento.'],
    inverno:['O inverno chegou!','As formigas descansam no ninho.']
  };
  function novidades(a,d){
    const linhas=[['formiga','Novas formigas',d.nasceram-a.nasceram,'+'],['folha','Alimentos coletados',d.folhas-a.folhas,'+'],['galho','Galhos removidos',d.galhos-a.galhos,''],['ovo','Novos ovos',d.ovos-a.ovos,''],['velhice','Morreram de velhice',d.velhice-a.velhice,''],['fome','Morreram de fome',d.fome-a.fome,'']].filter(l=>l[2]>0);
    return {estacao:d.estacao!==a.estacao?d.estacao:null,linhas};
  }
  const traco=(d,extra='')=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" ${extra}aria-hidden="true">${d}</svg>`;
  const DESENHOS={
    primavera:traco('<path d="M12 21v-9"/><path d="M12 14C11 8.5 7 7 3.5 7.5 4 12 7.5 14.5 12 14Z" fill="currentColor"/><path d="M12 12c0-5.5 3.5-8 8.5-8 .2 5-3.5 8.2-8.5 8Z" fill="currentColor"/>'),
    verao:traco('<circle cx="12" cy="12" r="4.2" fill="currentColor"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3 7 7M17 17l1.7 1.7M18.7 5.3 17 7M7 17l-1.7 1.7"/>'),
    outono:traco('<path d="M5 19c0-9 5-14 15-14 0 10-5 14-12 13" fill="currentColor" fill-opacity=".3"/><path d="M4 21c2-5 5-8 10-10"/>'),
    inverno:traco('<path d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2 3.8 16.8M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>'),
    formiga:traco('<ellipse cx="12" cy="5.5" rx="2.3" ry="2.2" fill="currentColor"/><ellipse cx="12" cy="10.7" rx="2" ry="2.3" fill="currentColor"/><ellipse cx="12" cy="17" rx="3" ry="3.9" fill="currentColor"/><path d="M10.7 3.7 8.5 1.8M13.3 3.7l2.2-1.9M10 9.5 5.5 7M14 9.5 18.5 7M10 11H4.5M14 11h5.5M10 12.3l-4.5 4M14 12.3l4.5 4"/>'),
    folha:traco('<path d="M5 18C2.5 9 9 4 20 4c.5 10-4.5 16.5-15 14Z" fill="currentColor" fill-opacity=".45"/><path d="M4 20 15 9"/>'),
    galho:traco('<path d="M4.5 19.5 19 5M11 13 5.5 9.5M15 9l.8-5.5" stroke-width="2.8"/>'),
    ovo:traco('<ellipse cx="8.8" cy="11" rx="4" ry="6.5" transform="rotate(-20 8.8 11)" fill="#fffdf5"/><ellipse cx="15.5" cy="14" rx="3.8" ry="6" transform="rotate(22 15.5 14)" fill="#fffdf5"/>'),
    velhice:traco('<path d="M19.5 14.5A8 8 0 1 1 10 4.6a6.3 6.3 0 0 0 9.5 9.9Z" fill="currentColor" fill-opacity=".3"/>'),
    fome:traco('<path d="M4 11.5h16a8 8 0 0 1-16 0ZM8.5 19.5h7M9 7.5V5M15 7.5V5"/>')
  };
  function mostrar(){
    if(!pronto)return;
    const {seg,itens}=pronto;pronto=null;saveSoon();
    try{refreshHudStat();}catch(_){}
    if(!itens.estacao&&(!itens.linhas.length||seg<RESUMO))return;
    fechar(true);
    const e=ESTACOES[itens.estacao];
    el=document.createElement('section');el.className='ausencia';
    el.setAttribute('role','dialog');el.setAttribute('aria-labelledby','ausenciaTitulo');
    el.innerHTML=`<header><div><h2 id="ausenciaTitulo">Que bom ter você de volta!</h2><p>Veja o que aconteceu enquanto você esteve fora.</p></div>
      <button type="button" class="ausencia-x" aria-label="Fechar resumo">${traco('<path d="M6 6l12 12M18 6L6 18"/>')}</button></header>
      <div class="ausencia-corpo">${e?`<div class="ausencia-estacao ${itens.estacao}"><i>${DESENHOS[itens.estacao]}</i><div><b>${e[0]}</b><span>${e[1]}</span></div></div>`:''}
      ${itens.linhas.length?`<ul>${itens.linhas.map(([id,nome,n,sinal])=>`<li class="${id}"><i>${DESENHOS[id]}</i><span>${nome}</span><b>${sinal}${n.toLocaleString('pt-BR')}</b></li>`).join('')}</ul>`:''}</div>`;
    const meu=el;
    el.querySelector('.ausencia-x').onclick=()=>{if(meu!==el)return;fechar();try{audioInit();sfx('click');}catch(_){}};
    document.body.append(el);
    requestAnimationFrame(()=>requestAnimationFrame(()=>meu.classList.add('on')));
  }
  function fechar(ja=false){
    if(!el)return;
    const e=el;el=null;e.classList.remove('on');e.inert=true;
    if(ja)e.remove();else setTimeout(()=>e.remove(),260);
  }
  return {pedir,escondeu,voltou,quadro,mostrar,reset,CAP};
})();
