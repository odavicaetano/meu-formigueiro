'use strict';
const COLONY_CARE=(()=>{
  const bits={egg:1,larva:2,pupa:4};
  const safeBroodCell=i=>Number.isInteger(i)&&i>=0&&i<NCELL&&world.cell[i]===DUG&&world.water[i]<.3;
  const cell=i=>Number.isInteger(i)&&i>=0&&i<NCELL&&world.cell[i]===DUG&&world.walk[i];
  const leafPile=p=>piles.includes(p)&&p.n>0&&!p.prepared&&(!p.kind||p.kind==='petala'||p.kind==='fruta');
  const trash=i=>cell(i)?world.stats.trashCells.find(j=>j!==i&&cell(j)&&world.junk[j]<4&&world.water[j]<.3&&sameWalkRegion(i,j)):undefined;
  const food=i=>world.stats.gardenCells.find(j=>cell(j)&&world.fungus[j]>=.12&&sameWalkRegion(i,j));
  const foundingFood=i=>earlyBroodCare()&&colony.reserve>=.6&&queen&&!queen.dead&&sameWalkRegion(i,queen.ci);
  const liveBatch=b=>!!b&&(colony.leafCulture||[]).includes(b)&&b[1]>.05&&cell(b[2])&&world.room[b[2]]===ROOM_GARDEN&&world.water[b[2]]<.3;
  const validBatch=b=>liveBatch(b)&&!b[9];
  const gardenMaterial=k=>['leaf','petal','fruit','seed'].includes(k||'leaf');
  const gardenSite=i=>Number.isInteger(i)&&i>=0&&i<NCELL&&world.cell[i]===DUG&&world.room[i]===ROOM_GARDEN&&world.water[i]<.3;
  // Cuidado do fungo vivo, mesmo sem substrato vegetal pendente.
  // Um único intervalo por colônia evita repetir o bônus em cada célula.
  const fungusCareSite=i=>gardenSite(i)&&cell(i)&&world.fungus[i]>.04;
  function fungusCareAction(i){
    if(!gardenSite(i)||colony.time<(Number(colony.fungusCareUntil)||0))return null;
    const id=world.chamberAt[i],target=fungusCareSite(i)?i:world.stats.gardenCells.find(j=>id>=0&&world.chamberAt[j]===id&&fungusCareSite(j));
    return target==null?null:{kind:'fungusTend',label:'Cuidar do fungo',i:target};
  }
  const canCutGarden=a=>a?.kind==='gardenLeaf'&&(colony.leafCulture||[]).includes(a.ref)&&a.ref[1]>.05&&gardenSite(a.i)&&!a.ref[10]&&gardenMaterial(a.ref[6]);
  // Busca a água visualmente próxima, inclusive se o toque cair na borda da poça.
  function waterAt(w,tol=4){
    const x=Math.floor(w.x/CS),y=Math.floor(w.y/CS),r=Math.ceil(tol/CS)+1;let best=-1,bd=Infinity;
    for(let yy=Math.max(0,y-r);yy<=Math.min(GH-1,y+r);yy++)for(let xx=Math.max(0,x-r);xx<=Math.min(GW-1,x+r);xx++){
      const i=idx(xx,yy);if(world.cell[i]!==DUG||world.water[i]<.03)continue;
      const d=Math.hypot(Math.max(0,Math.abs(w.x-(xx+.5)*CS)-CS/2),Math.max(0,Math.abs(w.y-(yy+.5)*CS)-CS/2));
      if(d<=tol&&d<bd){best=i;bd=d;}
    }return best;
  }
  function wetPool(i){
    if(!Number.isInteger(i)||i<0||i>=NCELL||world.cell[i]!==DUG||world.water[i]<.03)return [];
    const queue=[i],seen=new Set(queue);
    for(let k=0;k<queue.length&&queue.length<24;k++){const j=queue[k],x=j%GW;for(const n of [x>0?j-1:-1,x<GW-1?j+1:-1,j-GW,j+GW]){
      if(queue.length>=24)break;if(n<0||n>=NCELL||seen.has(n)||world.cell[n]!==DUG||world.water[n]<.03)continue;
      seen.add(n);queue.push(n);
    }}return queue;
  }
  function drainPool(cells,amount){
    let left=Math.max(0,amount),removed=0;
    for(const i of cells){if(left<=1e-6)break;if(world.cell[i]!==DUG)continue;const v=Math.min(left,Math.max(0,world.water[i]));setWater(i,world.water[i]-v);left-=v;removed+=v;}
    if(removed>0){world.wet=world.water.some(v=>v>.003);colony.moist=Math.max(0,colony.moist-Math.min(3,removed*.7));paintWater();}
    return removed;
  }
  // Cuidado opcional. Sujeira corporal é visual; resíduos reais só mudam de lugar
  // quando existe destino sanitário. Não gera recursos nem modifica a postura.
  function royalSafe(a){return !!a&&a===queen&&!a.dead&&!colony.founding&&cell(a.ci)&&world.room[a.ci]===ROOM_ROYAL&&world.water[a.ci]<=.2&&a.royalEscape==null&&!a.wings&&!a.webTrap&&!(a.alarmT>0)&&!(colony.alarm>0)&&colony.time>=(colony.royalManualAt||0);}
  function royalOpportunity(a){return royalSafe(a)&&(colony.royalCareOfferUntil||0)>colony.time;}
  function royalOpportunityStep(){
    if(isObservationMode())return;
    if(!Number.isFinite(colony.royalCareOfferNext))colony.royalCareOfferNext=colony.time+rr(15,30);
    if(colony.time<colony.royalCareOfferNext||!royalSafe(queen)||S.mode!=='play'||S.paused||cleaning||!$('modal').hidden||colony.starveT>0)return;
    // Oportunidade de carinho, não sujeira real: nenhuma estatística é reduzida.
    colony.royalCareOfferUntil=colony.time+DAY;
    colony.royalCareOfferNext=colony.time+DAY*rr(1.7,2.8);
    toast('<b>Cuidados com a rainha</b>Você pode ajudar as operárias a cuidar dela.','',8,{royalCare:true,queenId:queen.id},'royalHand');
    saveSoon();
  }
  function royalSites(a){const i=a.ci,room=world.chambers[world.chamberAt[i]];return (room?.cells||[i]).filter(j=>cell(j)&&world.room[j]===ROOM_ROYAL&&world.water[j]<.2&&Math.abs(cx(j)-cx(i))<=4&&Math.abs(cy(j)-cy(i))<=3);}
  function royalCleanAction(a){
    if(!royalSafe(a))return null;
    const offer=royalOpportunity(a),sites=royalSites(a),dirty=sites.some(i=>world.junk[i]>0&&(trash(i)!==undefined||!exteriorClosed()&&surfaceReach(i)));
    if(!offer&&!dirty&&(colony.royalHygiene??90)>=94)return null;
    // Alterna os cuidados concluídos; cancelar não troca a atividade.
    const kind=offer?(colony.royalLastCare==='royalClean'?'royalGroom':'royalClean'):dirty?'royalClean':'royalGroom';
    return {kind,label:'Cuidar da rainha',ref:a,i:a.ci};
  }
  function royalCleanTargets(a){
    const q=a.ref,cells=royalSites(q),out=[],candidates=[];
    const clear=(x,y)=>Math.hypot(x-q.x,y-q.y)>9&&!brood.some(b=>!b.dead&&!b.carried&&Math.hypot(b.x-x,b.y-y)<5);
    // Mesma pilha de lixo do cuidado comum, sem sobrepor o corpo da rainha.
    for(const j of cells){
      const x=cx(j)*CS+CS/2,y=antFloorY(j)-2;
      if(!clear(x,y))continue;
      if(world.junk[j]>0&&(trash(j)!==undefined||!exteriorClosed()&&surfaceReach(j)))out.push({i:j,source:'junk',x,y});
      else candidates.push({i:j,source:'royalVisual',x,y,floor:world.cell[j+GW]!==DUG});
    }
    // Mantém os resíduos separados, preferindo pontos no chão da câmara.
    const chosen=[],pool=out.splice(0);
    while(chosen.length<4&&(pool.length||candidates.length)){
      const list=pool.length?pool:candidates;let best=-1,score=-Infinity;
      for(let k=0;k<list.length;k++){const p=list[k],gap=chosen.length?Math.min(...chosen.map(v=>Math.hypot(v.x-p.x,v.y-p.y))):Math.hypot(p.x-q.x,p.y-q.y);if(chosen.length&&gap<10)continue;const v=gap+(p.floor?5:0);if(v>score){best=k;score=v;}}
      if(best<0){if(pool.length){pool.length=0;continue;}break;}
      chosen.push(list.splice(best,1)[0]);
    }
    return chosen;
  }
  function finishRoyalClean(q){
    const a=q.action.ref;if(a!==queen||a.dead||q.owner!==colony||!cell(a.ci)||world.room[a.ci]!==ROOM_ROYAL)return false;
    colony.royalHygiene=clamp((colony.royalHygiene??90)+16,0,100);
    colony.royalLastCare=q.kind==='royalClean'?'royalClean':'royalGroom';colony.royalManualAt=colony.time+DAY*.5;colony.royalCareOfferUntil=0;colony.royalCareOfferNext=colony.time+DAY*rr(1.7,2.8);a.royalActivity='Recebendo higiene';a.royalActivityUntil=colony.time+3;
    recordEcoAchievement('manualCare');recordEcoAchievement('manualRoyalCare');unlockFact('cuidado_rainha',false);saveSoon();return true;
  }
  function action(o){
    if(isObservationMode()||!o)return null;
    if(o.kind==='ant'){const a=o.ref;if(a?.caste==='queen')return royalCleanAction(a);if((ants.includes(a)||reproductives.includes(a)&&['maturing','ready'].includes(a.state))&&!a.dead&&!a.gone&&a.caste!=='queen'&&(cell(a.ci)||world.walk[a.ci]&&world.cell[a.ci]===AIR)&&!['climb','cut','down','landing','departing','flying'].includes(a.state)&&!a.carry&&!a.webTrap&&!a.hopperGrip&&!a.hitchHost&&!a.socialActivity&&!a.chore&&!a.task&&!a.waterTrip&&!a.royalVisit&&brainOf(a).hygiene<.88&&colony.time>=(a.manualGroomAt||0))return {kind:'groom',label:'Ajudar na higiene',ref:a,i:a.ci};return null;}
    if(o.kind==='water'&&wetPool(o.i).length)return {kind:'water',label:'Ajudar a retirar água',i:o.i};
    // Materiais caídos são coletados, nunca abrem o minijogo.
    if(o.kind==='brood'){
      const b=o.ref;if(!brood.includes(b)||b.dead||b.carried||!bits[b.type]||!safeBroodCell(b.ci)||(b.careStage===b.type&&colony.time<(b.careAt||0)))return null;
      const feed=b.type==='larva'&&(b.hunger>.4||b.fed<2)&&(food(b.ci)!==undefined||foundingFood(b.ci));
      return {kind:'brood',label:b.type==='egg'?'Cuidar do ovo':b.type==='larva'?(feed?'Alimentar larva':'Limpar larva'):'Cuidar da pupa',ref:b,type:b.type,feed};
    }
    if(o.kind==='reproPupa'){const b=o.ref;if(reproductives.includes(b)&&b.state==='pupa'&&!b.gone&&safeBroodCell(b.ci)&&colony.time>=(b.careAt||0))return {kind:'reproPupa',label:b.sex==='M'?'Cuidar do futuro bitu':'Cuidar da futura içá',ref:b,type:'pupa',feed:false};return null;}
    if(['fungus','room'].includes(o.kind)&&gardenSite(o.i)){const id=world.chamberAt[o.i],i=world.infect[o.i]>0?o.i:world.stats.gardenCells.find(j=>id>=0&&world.chamberAt[j]===id&&gardenSite(j)&&world.infect[j]>0);if(i!=null)return {kind:'purify',label:'Purificar jardim',i};}
    if(['junk','room'].includes(o.kind)&&cleanTargets(o.i).length)return {kind:'clean',label:'Ajudar na limpeza',i:o.i};
    if(o.kind==='leaf'){
      const b=o.ref,a={kind:'gardenLeaf',label:b?.[6]==='seed'?'Cortar semente':b?.[6]==='fruit'?'Cortar fruto':b?.[6]==='petal'?'Recortar pétala':'Recortar folha',ref:b,i:o.i};
      return canCutGarden(a)?a:null;
    }
    if(o.kind==='stock'){
      const k=o.ref,art=colony.leafStockArt?.[k],kind=art?.[2]||'leaf';
      if(Number.isInteger(k)&&k>=0&&k<Math.floor(colony.leaves||0)&&gardenSite(o.i)&&gardenMaterial(kind)&&!art?.[6])
        return {kind:'stockCut',label:kind==='seed'?'Cortar semente':kind==='fruit'?'Cortar fruto':kind==='petal'?'Recortar pétala':'Recortar folha',ref:k,i:o.i,art};
    }
    if(o.kind==='fungus'||o.kind==='room'&&world.room[o.i]===ROOM_GARDEN){
      const b=(colony.leafCulture||[]).find(b=>b[2]===o.i&&validBatch(b))||(colony.leafCulture||[]).find(b=>validBatch(b)&&cell(o.i)&&world.chamberAt[o.i]>=0&&world.chamberAt[b[2]]===world.chamberAt[o.i]);
      if(b)return {kind:'garden',label:'Preparar substrato',ref:b,i:o.i};
      return fungusCareAction(o.i);
    }return null;
  }
  function colorBit(hex){
    if(!/^#[0-9a-f]{6}$/i.test(hex||''))return 0;
    const n=parseInt(hex.slice(1),16),r=n>>16,g=n>>8&255,b=n&255,max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;if(d<24)return 16;
    const h=((max===r?(g-b)/d:max===g?2+(b-r)/d:4+(r-g)/d)*60+360)%360;
    return h>=310||h<12?2:h<43?4:h<70?8:h<180?1:32;
  }
  function record(kind,color){
    recordEcoAchievement('manualCare');recordEcoAchievement({cut:'manualCuts',brood:'manualBrood',clean:'manualClean',garden:'manualGarden',water:'manualDrainSessions'}[kind]);
    const st=colony.stats;st.manualKinds=(st.manualKinds||0)|{cut:1,brood:2,clean:4,garden:8,water:16}[kind];
    if(kind==='cut')st.manualColors=(st.manualColors||0)|colorBit(color);
    unlockFact({cut:'cuidado_corte',brood:'cuidado_cria',clean:'cuidado_limpeza',garden:'cuidado_substrato',water:'cuidado_agua'}[kind],false);saveSoon();
  }
  function complete(a,fraction=1){
    const benefit=Number.isFinite(fraction)?clamp(fraction,0,1):1;
    if(a.kind==='reproPupa'){const b=a.ref;if(!action({kind:'reproPupa',ref:b}))return false;b.careAt=colony.time+DAY*.25;if(!b.manualPupaCare){b.hatchAt=Math.max(colony.time+1,b.hatchAt-Math.min(2,Math.max(0,b.hatchAt-colony.time)*.06));b.manualPupaCare=true;}record('brood');recordEcoAchievement('manualReproCare');saveSoon();return true;}
    if(a.kind==='brood'){
      const b=a.ref;if(!action({kind:'brood',ref:b})||b.type!==a.type)return false;
      if(a.feed&&b.type==='larva'&&(b.hunger>.4||b.fed<2)){const j=food(b.ci);if(j===undefined){if(!foundingFood(b.ci))return false;colony.reserve=Math.max(0,colony.reserve-.6);}else{world.fungus[j]-=.12;fungusDelta(-.12);}b.hunger=Math.max(0,b.hunger-.55);b.fed++;recordEcoAchievement('larvaFeeds');}
      const t=broodDuration(b);
      if(!((b.manualCare||0)&bits[b.type]))b.t=Math.min(t+.01,b.t+Math.min(2,t*.06));b.hp=Math.min(1,b.hp+.08);b.manualCare=(b.manualCare||0)|bits[b.type];b.careStage=b.type;b.careAt=colony.time+DAY*.25;
      if(b.t>=t){
        if(b.type==='egg'){b.type='larva';b.t=0;b.hunger=.6;}
        else if(b.type==='larva'&&b.fed>=2&&b.hunger<1.2){b.type='pupa';b.t=0;}
        else if(b.type==='pupa'&&ants.length<MAX_ANTS&&colony.time>=(colony.nextEmergenceAt||0)){
          b.dead=true;const newborn=emerge(b);brood=brood.filter(o=>!o.dead);
          colony.nextEmergenceAt=colony.time+rr(2.8,4.8)/Math.max(1,ants.length/650);
          if(cleaning&&cleaning.action===a){cleaning.newborn=newborn;cleaning.bornAt=performance.now();}
          toast('Você ajudou uma formiga a nascer!','good',5);
        }
      }
      record('brood');return true;
    }
    if(a.kind==='clean'){
      const i=a.i,j=trash(i);if(!action({kind:'room',i})||j===undefined)return false;
      if(world.junk[i]>0)world.junk[i]--;else{colony.waste-=1;colony.trash=(colony.trash||0)+1;}
      world.junk[j]++;recordEcoAchievement('wasteDelivered');record('clean');return true;
    }
    if(a.kind==='gardenLeaf'){
      if(!canCutGarden(a))return false;
      a.ref[2]=a.i;a.ref[10]=1;record('cut',a.ref[4]);return true;
    }
    if(a.kind==='stockCut'){
      const live=action({kind:'stock',ref:a.ref,i:a.i});if(!live||live.art!==a.art)return false;
      const art=a.art||['#6f9a3c',1.15,'leaf',Math.random(),null,2.4];
      // Cut stock in place even when the 64 active deposits are full.
      // Preserve its original mass, color and type; the normal gardener transfers it later.
      colony.leafStockArt??=[];
      while(colony.leafStockArt.length<=a.ref)colony.leafStockArt.push(['#6f9a3c',1.15,'leaf',Math.random(),null,2.4]);
      const stored=colony.leafStockArt[a.ref];stored[6]=1;
      record('cut',stored[0]);return true;
    }
    if(a.kind==='purify'){
      if(benefit<=0||!gardenSite(a.i)||!world.infect[a.i])return false;
      const cells=world.stats.gardenCells.filter(i=>world.infect[i]>0&&world.chamberAt[i]===world.chamberAt[a.i]&&Math.abs(cx(i)-cx(a.i))+Math.abs(cy(i)-cy(a.i))<=3);
      for(const i of cells){world.infect[i]=Math.max(0,world.infect[i]-Math.round(180*benefit));const loss=Math.min(world.fungus[i],.04*benefit);world.fungus[i]-=loss;fungusDelta(-loss);}
      recordEcoAchievement('manualCare');recordEcoAchievement('manualPurification');unlockFact('cuidado_purificacao',false);saveSoon();return true;
    }
    if(a.kind==='fungusTend'){
      if(benefit<=0||!fungusCareSite(a.i)||colony.time<(Number(colony.fungusCareUntil)||0))return false;
      // Apoia o crescimento natural executado pelas jardineiras, sem fabricar folhas.
      colony.fungusCareUntil=colony.time+DAY*.35;
      colony.fungusCareBoost=.20*benefit;
      recordEcoAchievement('manualFungusTend');record('garden');return true;
    }
    if(a.kind==='garden'){
      const b=a.ref;if(benefit<=0||!validBatch(b))return false;
      if(b[0]>colony.time)b[0]=Math.max(colony.time,b[0]-10*benefit);
      else{const made=growFungus(Math.min(.35*benefit,b[1]),b[2]);if(made<=.0001)return false;b[1]-=made;if(b[1]<=.05){colony.leafCulture.splice(colony.leafCulture.indexOf(b),1);colony.waste+=.18;recordEcoAchievement('leafProcessed');}}
      b[9]=1;record('garden');return true;
    }return false;
  }
  // Os cuidados contextuais usam o mesmo cenário e painel da faxina.
  const careNames={
    royalClean:['Limpar a câmara real','resíduos','Câmara real organizada!'],
    royalGroom:['Higiene da rainha','resíduos','Rainha bem cuidada!'],
    groom:['Higiene da formiga','resíduos','Formiga cuidada!'],
    clean:['Faxina subterrânea','resíduos','Câmara organizada!'],
    water:['Retirar água','gotas','Água retirada!'],
    dry:['Reduzir umidade','pontos','Solo menos úmido!'],
    hydrate:['Hidratar o solo','regiões','Solo hidratado!'],
    garden:['Pequena jardineira','combinações','Substrato preparado!'],
    gardenCut:['Recortar folha','corte','Folha recortada!'],
    pileCut:['Recortar folha avulsa','corte','Folha recortada!'],
    brood:['Pequena babá','cuidados','Cria cuidada!'],
    cut:['Recorte de folha','cortes','Folha recortada!']
  };
  function leafPose(p,L){
    const b=plantBase(p),grow=p.grow,sw=Math.sin(S.t*1.3+(p.sway||0))*(1.5+(S.plantWind||0)*4);
    return {x:b.x+(L.x-sw*L.y/80)*grow,y:b.y+L.y*grow,h:L.a+Math.sin(S.t*2+L.x)*.05*(1+(S.plantWind||0)*3),len:L.len*(.45+.55*L.hp)*grow,w:L.wid*(.45+.55*L.hp)*grow};
  }
  function cutTargets(a){
    let pose;
    if(a.kind==='pile'){
      const p=a.ref;if(!leafPile(p))return [];
      const k=p.n-1;
      pose={x:p.x*CS+CS/2+(hash1(k*13+p.x)-.5)*16,y:world.top[p.x]*CS-1-(k%3)*1.5,h:-.4+hash1(k*7)*.8+(k%2?Math.PI:0),len:11,w:4.5};
    }else{
      if(!ECO.cuttableLeaf(a.plant,a.ref))return [];
      pose=leafPose(a.plant,a.ref);
    }
    return [ .22,.50,.78 ].map(f=>({x:pose.x+Math.cos(pose.h)*pose.len*f,y:pose.y+Math.sin(pose.h)*pose.len*f,f}));
  }
  function open(a){
    if(isObservationMode()||!a)return false;
    if(['royalClean','royalGroom'].includes(a.kind)){const live=royalCleanAction(a.ref);if(!live)return false;if(live.kind==='royalClean'){const targets=royalCleanTargets(live);if(targets.length)return startCare('royalClean',live,targets);}const x=live.ref.x,y=live.ref.y;return startCare('royalGroom',{...live,kind:'royalGroom'},Array.from({length:6},()=>({x,y})));}
    if(a.kind==='groom'){if(!action({kind:'ant',ref:a.ref}))return false;const x=a.ref.x,y=a.ref.y;return startCare('groom',a,Array.from({length:6},()=>({x,y})));}
    if(a.kind==='clean')return startClean(a.i);
    if(a.kind==='water'){
      const targets=wetPool(a.i).filter(i=>world.water[i]>=.03).map(i=>({i,amount:world.water[i],x:(cx(i)+.5)*CS,y:(cy(i)+.5)*CS}));
      return startCare('water',a,targets);
    }
    if(a.kind==='dry'||a.kind==='hydrate'){
      const live=a.kind==='hydrate'?hydrationAction(a.i):humidityAction();if(!live||live.kind!==a.kind)return false;
      if(a.kind==='hydrate'){const i=live.i,x=cx(i)*CS+CS/2,y=cy(i)*CS+CS/2,layout=makeHydrationLayout(colony.moist);return startCare('hydrate',{...live,internal:true,layout},Array.from({length:layout.spots.length},()=>({i,x,y})));}
      const i=live.i,x=cx(i)*CS+CS/2,y=cy(i)*CS+CS/2;
      const targets=Array.from({length:5},(_,k)=>{const h=k*TAU/5-Math.PI/2;return {i,x:x+Math.cos(h)*9,y:y+Math.sin(h)*9};});
      return startCare(a.kind,live,targets);
    }
    if(a.kind==='pile')return false;
    if(a.kind==='plantLeaf')return startCare('cut',a,cutTargets(a));
    if(a.kind==='stockCut'){
      const item=gardenSubstrateLayout(true).find(p=>p.kind==='stock'&&p.ref===a.ref);if(!item)return false;
      return startCare('gardenCut',a,[substratePosition(item.i,item.seed)]);
    }
    if(canCutGarden(a)){
      const item=gardenSubstrateLayout(true).find(p=>p.kind==='leaf'&&p.ref===a.ref);if(!item)return false;
      return startCare('gardenCut',a,[substratePosition(item.i,item.seed)]);
    }
    if(a.kind==='purify'){if(!gardenSite(a.i)||!world.infect[a.i])return false;const x=cx(a.i)*CS+CS/2,y=cy(a.i)*CS+CS/2;return startCare('garden',a,[-4,0,4].map(dx=>({x:x+dx,y})));}
    if(a.kind==='fungusTend'){
      const live=fungusCareAction(a.i);if(!live)return false;
      const x=cx(live.i)*CS+CS/2,y=cy(live.i)*CS+CS/2;
      return startCare('garden',live,[-4,0,4].map(dx=>({x:x+dx,y})));
    }
    if(a.kind==='garden'){
      if(!validBatch(a.ref))return false;
      const i=cell(a.i)?a.i:a.ref[2],pos={x:cx(i)*CS+CS/2,y:cy(i)*CS+CS/2};
      return startCare('garden',a,[-4,0,4].map(dx=>({x:pos.x+dx,y:pos.y})));
    }
    if(a.kind==='brood'||a.kind==='reproPupa'){
      const b=a.ref,live=action({kind:a.kind,ref:b});if(!live)return false;a=live;
      const pts=a.type==='larva'?[.35,1,1.65].map(k=>({x:b.x+Math.cos(k*Math.PI)*2.25*1.15,y:b.y+Math.sin(k*Math.PI)*2.25*1.15})):a.type==='egg'?[[-1.65,-.4],[0,0],[1.65,.4]].map(([x,y])=>({x:b.x+x,y:b.y+y})):[[-3,0],[.5,-.35],[3,-.4]].map(([x,y])=>({x:b.x+x*1.15,y:b.y+y*1.15}));
      return startCare('brood',a,pts);
    }
    return false;
  }
  function applyContextCut(a,fraction){
    if(fraction<=0)return false;
    if(a.kind==='pile'){
      const pile=a.ref;if(!leafPile(pile))return false;
      const k=pile.n-1,color=pile.col||(pile.kind==='fruta'?['#d9823b','#c96a32','#e0a040'][k%3]:seasonalLeafColor(LEAF_COLS[k%LEAF_COLS.length],pile.x*13+k));
      pile.n--;const prepared={x:pile.x,n:3,col:color,prepared:true,fragmented:true,...(pile.kind?{kind:pile.kind}:{})};
      piles.push(prepared);if(colony.weights.forage>0)prioritizeFood(prepared);record('cut',color);return true;
    }
    const p=a.plant,L=a.ref;if(!ECO.cuttableLeaf(p,L))return false;
    const pose=leafPose(p,L);
    const x=clamp(Math.floor((pose.x+Math.cos(pose.h)*pose.len*.5)/CS),1,GW-2),col=[x,x-1,x+1,x-2,x+2].find(j=>j>0&&j<GW-1&&world.walk[surfCell(j)]);
    if(col===undefined)return false;
    const color=plantLeafDisplayColor(L);L.hp=0;L.regrow=rr(DAY*.25,DAY*.5);
    const pile={x:col,n:1,col:color,...(L.petal?{kind:'petala'}:{})};piles.push(pile);
    const fall=addFx('leaffall',pose.x,pose.y,1.65);fall.col=color;fall.gy=world.top[col]*CS-2;fall.tx=col*CS+CS/2;fall.r=pose.h;fall.len=pose.len;fall.wid=pose.w*.5;fall.petal=!!L.petal;record('cut',color);return true;
  }
  // Faxina contextual: o cenário real permanece visível, sem um segundo tabuleiro.
  let cleaning=null,panel=null,noticeAt=0,noticeOwner=null;
  const surfaceReach=i=>Number.isInteger(i)&&i>=0&&i<NCELL&&world.fields.out[i]!==UNREACH;
  const cleanEligible=i=>cell(i)&&world.water[i]<.3&&(surfaceReach(i)||trash(i)!==undefined);
  function cleanTargets(i){
    if(!cleanEligible(i))return [];
    const inTrash=world.room[i]===ROOM_TRASH,room=world.chambers[world.chamberAt[i]];
    const near=(room?.cells||[i]).filter(j=>cell(j)&&world.water[j]<.3&&Math.abs(cx(j)-cx(i))<=4&&Math.abs(cy(j)-cy(i))<=3);
    if(!near.includes(i))near.unshift(i);
    near.sort((a,b)=>Math.abs(cx(a)-cx(i))+Math.abs(cy(a)-cy(i))-Math.abs(cx(b)-cx(i))-Math.abs(cy(b)-cy(i)));
    const cap=surfaceReach(i)?6:Math.min(6,world.stats.trashCells.reduce((n,j)=>n+(cell(j)&&world.water[j]<.3&&world.junk[j]<4&&sameWalkRegion(i,j)?4-world.junk[j]:0),0)),out=[];
    const sites=near.filter(j=>!(world.room[j]===ROOM_TRASH&&!surfaceReach(j))&&world.junk[j]>0),ordered=[];
    while(sites.length){let best=0,score=-Infinity;for(let k=0;k<sites.length;k++){const j=sites[k],d=ordered.length?Math.min(...ordered.map(v=>Math.hypot(cx(j)-cx(v),cy(j)-cy(v)))):-Math.hypot(cx(j)-cx(i),cy(j)-cy(i));if(d>score){score=d;best=k;}}ordered.push(sites.splice(best,1)[0]);}
    for(let k=0;k<4&&out.length<cap;k++)for(const j of ordered){if(k>=world.junk[j]||out.length>=cap)continue;out.push({i:j,source:'junk',x:cx(j)*CS+CS/2+((k%2)*2-1)*2,y:antFloorY(j)-2-Math.floor(k/2)*3.2});}
    const pending=Math.min(Math.floor(colony.waste||0),cap-out.length);
    if(!inTrash&&pending>0&&(world.room[i]===ROOM_GARDEN||world.junk[i]>0)){
      const floor=near.filter(j=>world.cell[j+GW]!==DUG),sites=floor.length?floor:near;
      for(let k=0;k<pending;k++){const j=sites[k%sites.length];out.push({i:j,source:'pending',x:cx(j)*CS+CS/2+((k%2)*2-1)*2,y:antFloorY(j)-2-Math.floor(k/sites.length)*3.2});}
    }return out;
  }
  function cleanMarker(i){const p=cleanTargets(i)[0];return p?{x:p.x,y:p.y}:null;}
  // O convite de hidratação usa a mesma disponibilidade do cuidado manual.
  function hydrationAction(preferred=null){
    if(!world.stats||!Number.isFinite(colony.moist)||colony.moist>=48)return null;
    const dry=i=>Number.isInteger(i)&&i>=0&&i<NCELL&&cell(i)&&world.water[i]<.03;
    if(dry(preferred))return {kind:'hydrate',label:'Ajudar a levar água',i:preferred};
    const groups=[world.stats.gardenCells,world.stats.nurseryCells,world.stats.royalCells,world.stats.trashCells,world.stats.dugCells?.filter(i=>!world.room[i])];
    const available=groups.map((list,k)=>({k,cells:(list||[]).filter(dry)})).filter(g=>g.cells.length);
    if(!available.length)return null;
    const alternatives=available.filter(g=>g.k!==colony.waterNoticeLastGroup),group=pick(alternatives.length?alternatives:available);
    if(!group)return null;
    const previous=colony.waterNoticeLastCell,far=group.cells.filter(i=>!Number.isInteger(previous)||Math.abs(cx(i)-cx(previous))+Math.abs(cy(i)-cy(previous))>=4);
    return {kind:'hydrate',label:'Ajudar a levar água',i:pick(far.length?far:group.cells),group:group.k};
  }
  function humidityAction(){
    if(!world.stats)return null;
    let pool=-1,amount=0;
    if(world.wet)for(let y=0;y<GH;y++){if(!waterRowCount[y])continue;for(let x=0;x<GW;x++){const i=idx(x,y),v=world.water[i];if(world.cell[i]===DUG&&v>=.03&&v>amount){amount=v;pool=i;}}}
    if(pool>=0)return {kind:'water',label:'Ajudar a retirar água',i:pool};
    const candidates=[...(world.stats.gardenCells||[]),...(world.stats.nurseryCells||[]),...(world.stats.royalCells||[])];
    const i=candidates.find(j=>cell(j)&&world.water[j]<.03)??(typeof queen!=='undefined'&&queen&&cell(queen.ci)?queen.ci:undefined);
    if(colony.moist<=35)return hydrationAction();
    if(i===undefined)return null;
    if(colony.moist>=82)return {kind:'dry',label:'Ajudar a reduzir umidade',i};
    return null;
  }
  // Convites opcionais, espaçados por tempo simulado e persistidos no save.
  // Um alagamento novo pode ter prioridade sobre um convite de hidratação,
  // mas nenhuma categoria ignora seu próprio intervalo.
  function moistureNotice(){
    if(cleaning||S.paused||S.mode!=='play'||!$('modal').hidden||S.restoreBusy||!S.loaded)return;
    const a=humidityAction()||hydrationAction();if(!a)return;
    const key={hydrate:'waterNoticeHydrateAt',dry:'waterNoticeDryAt',water:'waterNoticeFloodAt'}[a.kind];
    if(!key)return;
    const now=colony.time;
    const deadline=k=>Number.isFinite(colony[k])&&colony[k]<=now+DAY*2?colony[k]:0;
    if(now<deadline(key)||(a.kind!=='water'&&now<deadline('waterNoticeAnyAt')))return;
    // Levar água/secar: entre 0,9 e 1,6 dias de jogo. Alagamento: 0,55 a 0,95.
    colony[key]=now+DAY*(a.kind==='water'?rr(.55,.95):rr(.9,1.6));
    colony.waterNoticeAnyAt=now+DAY*rr(.25,.45);
    const html=a.kind==='water'?'<b>Água acumulada</b>Ajude as operárias a tirar a água.':a.kind==='dry'?'<b>Umidade elevada</b>Você pode ajudar a secar o solo.':'<b>O solo precisa de água</b>Leve água até a terra seca.';
    if(a.kind==='hydrate'){colony.waterNoticeLastGroup=a.group;colony.waterNoticeLastCell=a.i;}
    toast(html,'water-care',15,{eventCell:a.i,icon:'ant',waterEvent:a.kind},'ant');
    saveSoon();
  }
  function waterEventAction(t){
    if(t.waterEvent==='water'){const a=action({kind:'water',i:t.eventCell})||humidityAction();return a?.kind==='water'?a:null;}
    const a=t.waterEvent==='hydrate'?hydrationAction(t.eventCell):humidityAction();return a?.kind===t.waterEvent?a:null;
  }
  function cleanNotice(){
    if(noticeOwner!==colony){noticeOwner=colony;noticeAt=colony.time+6;}
    if(cleaning||S.paused||colony.founding||colony.alarm>0||colony.time<noticeAt||!$('modal').hidden)return;
    noticeAt=colony.time+12;
    const loose=(world.stats.looseTrashCells||[]).filter(i=>world.junk[i]>0),bins=world.stats.trashCells.filter(i=>world.junk[i]>0),garden=colony.waste>=1?world.stats.gardenCells:[];
    const i=[...bins,...loose,...garden.slice(0,80)].find(j=>cleanTargets(j).length);
    if(i!==undefined){noticeAt=colony.time+DAY*.75;toast('<b>Limpeza do ninho</b>Ajude a retirar os resíduos.','',14,{eventCell:i,icon:'trash',cleanEvent:true},'trash');}
  }
  function startClean(i){
    const targets=cleanTargets(i);if(!targets.length){toast('Não há resíduos disponíveis para limpar nesta região.','',4);return false;}
    return startCare('clean',{kind:'clean',i},targets);
  }
  function startCare(kind,action,targets){
    if(isObservationMode()||cleaning||MF_ORDEM.ativo()||S.mode!=='play'||!$('modal').hidden||!Array.isArray(targets)||!targets.length)return false;
    if(targets.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))return false;
    try{return beginCare(kind,action,targets);}catch(error){recoverCare(error);return false;}
  }
  function criarPainel(){
    if(!panel){panel=document.createElement('section');panel.id='cleanCareHud';panel.innerHTML='<div><b id="cleanCareTitle"></b><small id="cleanCareText" role="status"></small><div class="care-progress"><span id="cleanCareProgress"></span></div></div><button type="button" class="cozy-close" aria-label="Encerrar cuidado">'+cozyCloseSVG+'</button>';document.body.appendChild(panel);panel.querySelector('button').onclick=()=>stopClean(false);}
  }
  // Cena de minijogo dentro do ninho: usa o mesmo painel e os mesmos bloqueios dos cuidados.
  function prepararCena(titulo){
    limparGestos();$('hud').inert=true;document.body.classList.add('cleaning-active');criarPainel();
    panel.classList.remove('water-care','royal-care','care-celebrate');panel.setAttribute('aria-label',titulo);$('cleanCareTitle').textContent=titulo;$('cleanCareText').textContent='';$('cleanCareProgress').style.width='0%';panel.hidden=false;audioInit();sfx('uiDrop');
  }
  function encerrarCena(){if(panel)panel.hidden=true;document.body.classList.remove('cleaning-active');$('hud').inert=false;}
  function limparGestos(){closeQuickMenu();closeHudStat(false);hideInspect();clearEventFocus();resetHandTaps();S.eventCamera=null;S.zoomTarget=0;S.follow=null;S.waterFollow=null;pointers.clear();gesture=null;S.lastPaint=null;S.hover=null;}
  function beginCare(kind,action,targets){
    limparGestos();
    const xs=targets.map(p=>p.x),ys=targets.map(p=>p.y),x=(Math.min(...xs)+Math.max(...xs))/2,y=(Math.min(...ys)+Math.max(...ys))/2;
    cleaning={kind,action,owner:colony,targets,x,y,spanX:Math.max(...xs)-Math.min(...xs)+CS*3,spanY:Math.max(...ys)-Math.min(...ys)+CS*3,previousPause:S.paused,previousCam:{x:cam.x,y:cam.y,z:cam.z},ready:false,at:performance.now(),pointer:null,last:null,particles:[],removed:0,finishAt:0,applied:false};
    if(kind==='groom'||kind==='royalGroom'){cleaning.soil=makeCareSoil(cleaning);const spots=kind==='royalGroom'?[[-.60,-.15],[-.43,.045],[-.26,-.15],[.065,-.085],[.28,-.15],[.37,-.035]]:[[-.48,-.12],[-.34,.06],[-.10,-.12],[.06,.08],[.33,-.09],[.45,.04]];cleaning.groom={spots:spots.map(([x,y])=>({x,y,done:false}))};}
    if(kind==='water')cleaning.wash=makeWash(targets);
    if(['garden','brood'].includes(kind))cleaning.soil=makeCareSoil(cleaning);
    if(kind==='hydrate'){cleaning.soil=makeCareSoil(cleaning);const {source,spots}=action.layout;for(const p of spots){p.dryArt=makeDryPatch(p,false);p.wetArt=makeDryPatch(p,true);}cleaning.transport={source,spots,x:source.x,y:source.y,tx:source.x,ty:source.y,yaw:Math.atan2(-source.y,-source.x),gait:0,walking:false,loaded:true,lastAt:performance.now(),reward:Math.min(15,Math.max(0,48-colony.moist))/spots.length,feedback:'Leve a água até a terra rachada.'};}
    if(kind==='garden'){const size=3,palette=matchPalette(action,size);cleaning.match={size,path:[],colors:matchBoard(palette.length,size),palette,cursor:null,entryAt:performance.now(),burst:[],roundPending:false};}
    if(kind==='brood'){const type=action.type;cleaning.nursery={type,feeding:!!action.feed,grime:action.feed?[]:makeNurseryGrime(type),food:[{x:-.55,y:.49},{x:-.13,y:.68},{x:.46,y:.58}],target:{x:.30,y:.18,r:.16},grab:null};}
    if(kind==='royalClean'){cleaning.x=action.ref.x;cleaning.y=action.ref.y;cleaning.spanX=Math.max(30,...targets.map(p=>Math.abs(p.x-cleaning.x)*2+CS*3));cleaning.spanY=Math.max(30,...targets.map(p=>Math.abs(p.y-cleaning.y)*2+CS*3));}
    if(kind==='clean'||kind==='royalClean')targets.forEach((p,i)=>{p.smellSeed=Math.random()*1000+i;p.artScale=kind==='royalClean'?rr(.135,.165):rr(.105,.145);});
    if(['cut','gardenCut','pileCut'].includes(kind)){
      const p=action.ref,k=kind==='pileCut'?p.n-1:0,art=action.kind==='stockCut'?action.art:null;
      const material=kind==='cut'?(p.petal?'petal':'leaf'):kind==='gardenCut'?(action.kind==='stockCut'?art?.[2]:p[6]):p.kind==='fruta'?'fruit':p.kind==='petala'?'petal':'leaf';
      const color=kind==='cut'?plantLeafDisplayColor(p):kind==='gardenCut'?(action.kind==='stockCut'?art?.[0]:p[4]):p.col||(material==='fruit'?['#d9823b','#c96a32','#e0a040'][k%3]:seasonalLeafColor(LEAF_COLS[k%LEAF_COLS.length],p.x*13+k));
      cleaning.lens=makeGardenLens(color,material==='petal',kind==='cut'?p:null,material==='fruit',material==='seed');
      if(kind==='cut'){cleaning.lens.stem=true;const pose=leafPose(action.plant,p);cleaning.x=pose.x;cleaning.y=pose.y;cleaning.spanX=CS*3;cleaning.spanY=CS*3;}
      if(kind==='gardenCut')cleaning.soil=makeCareSoil(cleaning);
    }
    S.paused=true;$('hud').inert=true;document.body.classList.add('cleaning-active');
    criarPainel();
    panel.classList.toggle('water-care', ['water','dry','hydrate'].includes(kind));panel.classList.toggle('royal-care',kind==='royalClean'||kind==='royalGroom');
    const title=action.kind==='fungusTend'?'Cuidar do fungo':action.kind==='purify'?'Purificar o jardim':action.internal?'Hidratar o solo interno':cleaning.lens?.stem?(cleaning.lens.petal?'Soltar pétala':'Soltar folha'):cleaning.lens?.seed?'Cortar semente':cleaning.lens?.fruit?'Cortar fruto':cleaning.lens?.petal?'Recortar pétala':kind==='brood'?({egg:'Limpar o ovo',larva:action.feed?'Alimentar a larva':'Limpar a larva',pupa:'Cuidar da pupa'}[action.type]||careNames[kind][0]):careNames[kind][0];
    panel.setAttribute('aria-label',title);$('cleanCareTitle').textContent=title;
    panel.hidden=false;panel.classList.remove('care-celebrate');updateCleanProgress();audioInit();sfx('uiDrop');return true;
  }
  // Música do fim: maior ao fechar um jogo inteiro, curta nos cuidados rápidos.
  const winSound=q=>q.partial?'gameEnd':q.match||q.newborn?'gameWin':'gameEnd';
  const pointSound=q=>sfx('gamePoint',q.removed-1);
  function updateCleanProgress(){
    const q=cleaning;if(!q)return;const n=q.removed,total=q.targets.length,names=careNames[q.kind];
    const finished=q.finishAt&&(q.applied||q.kind==='clean'||q.kind==='water');
    $('cleanCareText').textContent=q.partial&&q.applied?'Concluído parcialmente · '+Math.round(q.matchFraction*100)+'% do benefício esperado.':q.newborn?'Uma nova formiga nasceu!':finished?(q.lens?.stem?'Material solto!':q.lens?.fruit?'Fruto recortado!':q.lens?.seed?'Semente recortada!':q.lens?.petal?'Pétala recortada!':(q.action.kind==='fungusTend'?'Fungo cuidado!':q.action.kind==='purify'?'Jardim tratado!':q.action.internal?'Solo hidratado!':names[2])):q.finishAt?'Cuidado indisponível':q.lens?(q.lens.stem?'Deslize sobre o tracejado na base.':Math.round(leafCutProgress(q.lens)*100)+'% · Recorte livremente até preencher a barra.'):q.kind==='garden'?(q.match.size===4?'Inverno · ':'')+n+' '+(n===1?'combinação':'combinações')+' · Ligue 2 ou mais iguais.':q.groom?n+' de '+total+' · Deslize sobre as sujeiras.':q.kind==='cut'?'Ajude a remover a folha.':q.wash?Math.floor(100*q.wash.removed/q.wash.total)+'% · Passe o dedo para retirar a água.':q.kind==='dry'?'Seque os pontos úmidos.':q.kind==='hydrate'?n+' de '+total+' · '+(q.transport.feedback||'Leve a água até a terra rachada.'):q.nursery?(q.nursery.feeding?n+' de 3 · Aproxime o alimento da cabeça.':n+' de '+q.nursery.grime.length+' · Passe o dedo sobre os resíduos.'):n+' de '+total+' '+names[1]+(q.kind==='clean'||q.kind==='royalClean'?' · Deslize para limpar.':'');
    $('cleanCareProgress').style.width=(finished?(q.partial?100*q.matchFraction:100):q.lens?100*leafCutProgress(q.lens):q.wash?100*q.wash.removed/q.wash.total:q.match?Math.min(95,100*(1-q.match.colors.filter((c,i)=>c>=0&&!(q.match.roundPending&&q.match.path.includes(i))).length/(q.match.size**2))):100*n/(q.nursery?(q.nursery.feeding?3:q.nursery.grime.length):total))+'%';
    if(q.applied&&q.finishAt&&!q.celebrated){q.celebrated=true;q.celebrateAt=performance.now();carePlus(q,0,0,15);panel.classList.add('care-celebrate');if(q.match||q.nursery?.feeding){q.rewardAt=Math.max(q.celebrateAt+540,(q.nursery?.chewAt||0)+620);q.finishAt=Math.max(q.finishAt,q.rewardAt+220);}else if(q.lens?.stem)q.rewardAt=q.celebrateAt+150;else{audioInit();sfx(winSound(q));q.rewardPlayed=true;}}
  }
  function stopClean(done=false){
    if(MF_ORDEM.ativo()){MF_ORDEM.parar();return;}
    const q=cleaning;if(!q)return;cleaning=null;if(panel)panel.hidden=true;document.body.classList.remove('cleaning-active');$('hud').inert=false;
    if(q.pointer!==null){try{if(canvas.hasPointerCapture(q.pointer))canvas.releasePointerCapture(q.pointer);}catch{}}
    if(q.owner===colony&&S.mode==='play'){S.paused=q.previousPause;if(q.previousCam)S.eventCamera={...q.previousCam};if(q.transport?.plan?.workers&&q.removed){const carrier=q.transport.plan.workers.find(a=>a.waterTrip);if(carrier){S.eventCamera={x:carrier.x,y:carrier.y,z:Math.min(5,Math.max(camZMin(),q.previousCam.z,2.4))};S.waterFollow=carrier;}}if(q.applied||['clean','water','royalClean'].includes(q.kind)&&q.removed)saveSoon();if(done){if(!matchMedia('(prefers-reduced-motion: reduce)').matches)for(let i=0;i<9;i++)addFx('sparkle',q.x+rr(-6,6),q.y+rr(-6,4),rr(.65,1.2));audioInit();if(!q.rewardPlayed)sfx(winSound(q));toast(q.action.kind==='fungusTend'?'<b>'+(q.partial?'Fungo cuidado parcialmente':'Fungo cuidado!')+'</b> Crescimento natural até '+Math.round(20*(q.matchFraction??1))+'% mais rápido por um breve período.'+(q.partial?' As peças restantes não tinham combinações.':''):q.partial?'<b>Cuidado concluído parcialmente</b> '+Math.round(q.matchFraction*100)+'% do benefício esperado. As peças restantes não tinham combinações.':q.action.kind==='purify'?'Jardim tratado!':q.action.internal?'Solo hidratado!':careNames[q.kind][2],'good',q.partial||q.action.kind==='fungusTend'?8:4);}}
  }
  function recoverCare(error){
    console.error('[Meu Formigueiro] Falha durante cuidado:',error);
    const q=cleaning;try{stopClean(false);}catch(e){console.error('[Meu Formigueiro] Encerramento do cuidado:',e);if(q?.owner===colony&&S.mode==='play')S.paused=q.previousPause;}
    cleaning=null;
    if(panel)panel.hidden=true;document.body.classList.remove('cleaning-active');$('hud').inert=false;
    try{toast('O cuidado foi interrompido. Você pode tentar novamente.','',4);}catch{}
  }
  function cleanCamera(dt){
    if(MF_ORDEM.ativo())return MF_ORDEM.camera(dt);
    const q=cleaning;if(!q)return false;if(q.owner!==colony||S.mode!=='play'){stopClean(false);return false;}
    if(!Number.isFinite(q.x)||!Number.isFinite(q.y)||!Number.isFinite(q.spanX)||!Number.isFinite(q.spanY)||q.spanX<=0||q.spanY<=0){recoverCare(new Error('Alvo de cuidado inválido'));return false;}
    if(!Number.isFinite(cam.x)||!Number.isFinite(cam.y)||!Number.isFinite(cam.z)){cam.x=q.x;cam.y=q.y;cam.z=Math.max(1,camZMin());}
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const z=clamp(Math.min(SW,SH)*.72/Math.hypot(q.spanX,q.spanY)/baseScale(),camZMin(),Math.max(camZMin(),7)),k=reduced?1:1-Math.exp(-dt*10);
    cam.z=lerp(cam.z,z,k);cam.x=lerp(cam.x,q.x,k);cam.y=lerp(cam.y,q.y,k);clampCam();
    // Só libera o gesto quando o alvo estiver realmente visível. Se a animação
    // foi interrompida ou o aparelho ficou lento, aproxima diretamente do alvo.
    const now=performance.now(),p=toScreen(q.x,q.y),visible=Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=SW&&p.y>=0&&p.y<=SH;
    if(!visible&&now-q.at>650){cam.x=q.x;cam.y=q.y;cam.z=z;clampCam();}
    if(reduced||now-q.at>220){const v=toScreen(q.x,q.y);q.ready=Number.isFinite(v.x)&&Number.isFinite(v.y)&&v.x>=0&&v.x<=SW&&v.y>=0&&v.y<=SH;}
    if(!q.ready&&now-q.at>2200){recoverCare(new Error('Não foi possível enquadrar o cuidado'));return false;}
    if(q.rewardAt&&!q.rewardPlayed&&performance.now()>=q.rewardAt){q.rewardPlayed=true;audioInit();sfx(winSound(q));}
    if(q.transport&&!q.finishAt)advanceHydration(q,performance.now());
    if(q.match?.roundPending&&!q.finishAt&&q.pointer===null&&performance.now()>=q.match.flashUntil)advanceMatch(q);
    if(q.finishAt&&(q.pointer===null||q.wash||q.lens)&&performance.now()>=q.finishAt)stopClean(q.applied||q.kind==='clean'||q.kind==='water');
    return true;
  }
  const cleanBrush=()=>clamp(43/Math.max(.2,scale()),3.5,12);
  function cleanSweep(from,to){
    const q=cleaning;if(!q||q.finishAt||!q.ready)return;
    if(q.groom){const {center,radius}=careCircle(q),a=toScreen(from.x,from.y),b=toScreen(to.x,to.y),dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;for(const p of q.groom.spots){if(p.done)continue;const x=center.x+p.x*radius,y=center.y+p.y*radius,t=len?clamp(((x-a.x)*dx+(y-a.y)*dy)/len,0,1):0;if(Math.hypot(x-a.x-t*dx,y-a.y-t*dy)>radius*.12)continue;p.done=true;q.removed++;carePlus(q,p.x,p.y,3);audioInit();pointSound(q);sfx('careBrush');}if(q.removed===q.targets.length&&!q.finishAt){const ant=q.action.ref;if(q.kind==='royalGroom'){q.applied=finishRoyalClean(q);}else if(action({kind:'ant',ref:ant})){brainOf(ant).hygiene=Math.min(1,brainOf(ant).hygiene+.24);ant.manualGroomAt=colony.time+DAY*.5;recordEcoAchievement('manualCare');recordEcoAchievement('manualGroom');unlockFact('cuidado_higiene',false);q.applied=true;saveSoon();}q.finishAt=performance.now()+650;}updateCleanProgress();return;}
    if(q.lens){gardenStroke(q,from,to);return;}
    if(q.wash){washSweep(q,from,to);return;}
    if(q.kind==='garden'){matchSweep(q,from,to);return;}
    if(q.nursery){nurserySweep(q,from,to);return;}
    if(q.kind==='hydrate')return; // captura de gotas tem controle próprio
    if(q.kind==='cut'&&q.action.kind==='plantLeaf'){const live=cutTargets(q.action);if(!live.length){stopClean(false);return;}live.forEach((p,i)=>Object.assign(q.targets[i],p));}
    const r=q.kind==='clean'||q.kind==='royalClean'?cleanBrush():q.kind==='water'?clamp(30/Math.max(.2,scale()),5,18):q.kind==='brood'?Math.max(1.8,16/Math.max(.2,scale())):clamp(18/Math.max(.2,scale()),2.2,8),dx=to.x-from.x,dy=to.y-from.y,len=dx*dx+dy*dy;
    for(const p of q.targets){
      if(p.done)continue;const t=len?clamp(((p.x-from.x)*dx+(p.y-from.y)*dy)/len,0,1):0;
      if(Math.hypot(p.x-from.x-t*dx,p.y-from.y-t*dy)>r)continue;
      if(q.kind==='royalClean'){
        if(p.source==='junk'){
          if(!world.junk[p.i]){p.done=true;p.doneAt=performance.now();q.removed++;continue;}
          const j=trash(p.i);if(j===undefined&&(exteriorClosed()||!surfaceReach(p.i))){p.done=true;p.doneAt=performance.now();q.removed++;continue;}
          world.junk[p.i]--;if(j!==undefined){world.junk[j]++;recordEcoAchievement('wasteDelivered');}else colony.trash=Math.max(0,(colony.trash||0)-1);saveSoon();
        }
        p.done=true;p.doneAt=performance.now();q.removed++;
        if(!matchMedia('(prefers-reduced-motion: reduce)').matches)for(let k=0;k<5;k++)q.particles.push({x:p.x,y:p.y,vx:rr(-6,6),vy:rr(-12,-3),life:rr(.25,.5)});
        audioInit();sfx('careBrush');continue;
      }
      if(q.kind!=='clean'){
        if(q.kind==='dry'){
          const before=colony.moist;colony.moist=Math.max(65,before-3);q.applied=q.applied||colony.moist<before;saveSoon();
        }
        if(q.kind==='water'){
          const n=drainPool([p.i],p.amount);if(n>0){if(!q.applied){record('water');q.applied=true;}recordEcoAchievement('manualWaterVolume',n);saveSoon();}
        }
        p.done=true;p.doneAt=performance.now();q.removed++;
        if(!matchMedia('(prefers-reduced-motion: reduce)').matches)for(let k=0;k<6;k++)q.particles.push({x:p.x,y:p.y,vx:rr(-7,7),vy:rr(-13,-3),life:rr(.25,.55)});
        audioInit();sfx(['water','dry','hydrate'].includes(q.kind)?'careWater':q.kind==='cut'?'careChew':q.kind==='brood'?'careNurture':'careBrush');pointSound(q);
        continue;
      }
      // Transfer exactly the represented unit. Never consume a different source.
      const inTrash=world.room[p.i]===ROOM_TRASH,j=inTrash?undefined:trash(p.i);
      if(j===undefined&&!surfaceReach(p.i)){stopClean(false);return;}
      if(p.source==='junk'){if(!world.junk[p.i])continue;world.junk[p.i]--;if(j===undefined)colony.trash=Math.max(0,(colony.trash||0)-1);}
      else{if(colony.waste<1)continue;colony.waste-=1;if(j!==undefined)colony.trash=(colony.trash||0)+1;}
      if(j!==undefined){world.junk[j]++;recordEcoAchievement('wasteDelivered');}
      p.done=true;p.doneAt=performance.now();q.removed++;record('clean');
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)for(let k=0;k<7;k++)q.particles.push({x:p.x,y:p.y,vx:rr(-7,7),vy:rr(-13,-3),life:rr(.25,.55)});
      audioInit();sfx('careBrush');pointSound(q);
    }
    if(q.kind==='royalClean'&&q.removed===q.targets.length){q.applied=finishRoyalClean(q);q.finishAt=performance.now()+850;}
    if(q.removed===q.targets.length&&['clean','water','dry'].includes(q.kind)){q.applied=true;q.finishAt=performance.now()+650;}updateCleanProgress();
  }
  function cleanPointer(e,type){
    if(MF_ORDEM.ativo())return MF_ORDEM.toque(e,type);
    if(!cleaning)return false;
    try{return handleCarePointer(e,type);}catch(error){recoverCare(error);return true;}
  }
  function handleCarePointer(e,type){
    const q=cleaning;if(!q)return false;
    if(q.transport)return hydrationTap(q,e,type);
    if(q.ready&&!q.finishAt&&(q.lens||q.match||q.nursery||q.wash||q.groom)){const {center,radius}=careCircle(q),w=toWorld(e.clientX,e.clientY),p=toScreen(w.x,w.y);const outside=Math.hypot(p.x-center.x,p.y-center.y)>radius+18;
      if(type==='down'&&e.button===0&&q.pointer===null&&outside){q.outsideTap={id:e.pointerId,x:e.clientX,y:e.clientY};try{canvas.setPointerCapture(e.pointerId);}catch{}return true;}
      if(q.outsideTap?.id===e.pointerId){if(type==='move'&&Math.hypot(e.clientX-q.outsideTap.x,e.clientY-q.outsideTap.y)>10)q.outsideTap.moved=true;if(type==='up'||type==='cancel'){const close=type==='up'&&!q.outsideTap.moved&&outside;q.outsideTap=null;if(close)stopClean(false);}return true;}
    }
    if(type==='down'){if(e.button>0||q.pointer!==null||!q.ready||q.finishAt)return true;e.preventDefault();q.pointer=e.pointerId;q.hover=null;if(q.lens&&!q.lens.stem){q.lens.before=q.lens.g.getImageData(0,0,256,256);q.lens.beforeCoverage=q.lens.coverage.slice();q.lens.beforeCut=q.lens.cutPixels;q.lens.dirty=false;}try{canvas.setPointerCapture(e.pointerId);}catch{}q.last=toWorld(e.clientX,e.clientY);cleanSweep(q.last,q.last);}
    else if(q.pointer===e.pointerId){
      if(type==='move'||type==='up'){const p=toWorld(e.clientX,e.clientY);cleanSweep(q.last||p,p);q.last=p;}
      if(type!=='move'){
        q.pointer=null;q.last=null;q.hover=e.pointerType==='mouse'?toWorld(e.clientX,e.clientY):null;q.grab=null;if(q.nursery){q.nursery.grab=null;q.nursery.cursor=null;q.nursery.picked=false;}
        if(q.lens&&!q.finishAt){if(type==='up')finishFreeCut(q);else if(q.lens.before){q.lens.g.putImageData(q.lens.before,0,0);q.lens.coverage=q.lens.beforeCoverage;q.lens.cutPixels=q.lens.beforeCut;q.lens.dirty=false;updateCleanProgress();}q.lens.before=null;q.lens.beforeCoverage=null;}
        if(q.match){if(type==='up')finishMatch(q);else if(!q.match.roundPending)q.match.path=[];q.match.cursor=null;}
        if(type==='up'&&cleaning===q){
          if(q.nursery&&q.removed===(q.nursery.feeding?3:q.nursery.grime.length)&&!q.finishAt){q.applied=complete(q.action);q.finishAt=performance.now()+(q.newborn?1200:650);if(!q.applied)toast('Este cuidado não está mais disponível.','',4);}
          updateCleanProgress();
        }
      }
    }
    else if(type==='move'&&e.pointerType==='mouse'){q.hover=toWorld(e.clientX,e.clientY);}
    return true;
  }
  // A lente usa a textura subterrânea original, com bordas difusas, não um disco branco.
  function makeCareSoil(q){
    const cv=makeCanvas(320,320),g=cv.getContext('2d');g.fillStyle='#563220';g.fillRect(0,0,320,320);
    if(ART.inter)g.drawImage(ART.inter,0,0,256,256,0,0,320,320);
    // Pequenos grãos da terra, fixos por sessão: não piscam durante o gesto.
    for(let i=0;i<180;i++){const x=hash1(i*19+31)*320,y=hash1(i*37+73)*320;g.fillStyle=i%3?'rgba(196,137,85,.13)':'rgba(37,20,13,.13)';ellipse(g,x,y,1+hash1(i*11)*3,.7+hash1(i*7)*1.7,.4);g.fill();}
    g.globalCompositeOperation='destination-in';const mask=g.createRadialGradient(160,160,101,160,160,159);mask.addColorStop(0,'#fff');mask.addColorStop(.42,'rgba(255,255,255,.98)');mask.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=mask;g.fillRect(0,0,320,320);g.globalCompositeOperation='source-over';return cv;
  }
  function drawCareSoil(q,g,center,radius){if(q.soil)g.drawImage(q.soil,center.x-radius*1.12,center.y-radius*1.12,radius*2.24,radius*2.24);}
  // Cada célula selecionada vira 64 pequenas áreas de líquido. O pincel remove
  // exclusivamente as áreas tocadas e a fração correspondente da água real.
  // Mantém a água no mapa original. A máscara local só afeta a camada
  // de água já existente, na mesma posição mundial e atrás das formigas.
  const WASH_SUB=16,WASH_PIX=48;
  function makeWash(targets){
    const xs=targets.map(p=>cx(p.i)),ys=targets.map(p=>cy(p.i)),minX=Math.min(...xs),minY=Math.min(...ys),width=Math.max(...xs)-minX+1,height=Math.max(...ys)-minY+1;
    const parts=[],cells=new Map(),cv=makeCanvas(width*WASH_PIX,height*WASH_PIX),g=cv.getContext('2d'),mask=makeCanvas(cv.width,cv.height),mg=mask.getContext('2d'),surface=makeCanvas(cv.width,cv.height),sg=surface.getContext('2d'),soft=makeCanvas(cv.width,cv.height),softg=soft.getContext('2d');
    // Captura a própria camada original antes de qualquer remoção.
    paintWater();g.imageSmoothingEnabled=true;g.drawImage(ART.waterC,minX,minY,width,height,0,0,cv.width,cv.height);
    mg.fillStyle='#fff';
    for(const p of targets){
      const x=cx(p.i),y=cy(p.i),px=(x-minX)*WASH_PIX,py=(y-minY)*WASH_PIX;
      mg.fillRect(px,py,WASH_PIX,WASH_PIX);cells.set(p.i,{remaining:WASH_SUB**2});
      for(let row=0;row<WASH_SUB;row++)for(let col=0;col<WASH_SUB;col++)parts.push({i:p.i,x:(x+(col+.5)/WASH_SUB)*CS,y:(y+(row+.5)/WASH_SUB)*CS,px:px+col*WASH_PIX/WASH_SUB,py:py+row*WASH_PIX/WASH_SUB,amount:p.amount/(WASH_SUB**2),done:false});
    }
    return {parts,cells,total:parts.length,removed:0,cv,mask,mg,surface,sg,soft,softg,minX,minY,width,height,dirty:true,lastSound:-Infinity,ripples:[]};
  }
  function washBrush(){return clamp(27/Math.max(.2,scale()),CS*.24,CS*1.08);}
  function washSweep(q,from,to){
    const w=q.wash,dx=to.x-from.x,dy=to.y-from.y,len=dx*dx+dy*dy,brush=washBrush(),amounts=new Map();let count=0;
    for(const p of w.parts){
      if(p.done)continue;const t=len?clamp(((p.x-from.x)*dx+(p.y-from.y)*dy)/len,0,1):0;
      if(Math.hypot(p.x-from.x-t*dx,p.y-from.y-t*dy)>brush)continue;
      p.done=true;count++;w.cells.get(p.i).remaining--;w.mg.clearRect(p.px,p.py,WASH_PIX/WASH_SUB,WASH_PIX/WASH_SUB);amounts.set(p.i,(amounts.get(p.i)||0)+p.amount);
    }
    if(!count)return;w.removed+=count;w.dirty=true;
    // Finaliza pequenas ilhas de líquido automaticamente; não exige caçar pixels.
    const finishAll=w.removed>=w.total*.94;
    const tiny=new Set([...w.cells].filter(([i,c])=>c.remaining>0&&c.remaining<=Math.ceil(WASH_SUB**2*.035)).map(([i])=>i));
    if(finishAll||tiny.size){for(const p of w.parts){if(p.done||!finishAll&&!tiny.has(p.i))continue;p.done=true;w.removed++;w.cells.get(p.i).remaining--;w.mg.clearRect(p.px,p.py,WASH_PIX/WASH_SUB,WASH_PIX/WASH_SUB);amounts.set(p.i,(amounts.get(p.i)||0)+p.amount);}}
    let removed=0;
    for(const [i,amount] of amounts){if(world.cell[i]!==DUG)continue;const before=world.water[i],n=w.cells.get(i).remaining===0?before:Math.min(before,amount);setWater(i,Math.max(0,before-n));removed+=n;}
    if(removed>0){world.wet=world.water.some(v=>v>.003);colony.moist=Math.max(0,colony.moist-removed*.7);if(!q.applied){record('water');q.applied=true;}recordEcoAchievement('manualWaterVolume',removed);saveSoon();}
    const now=performance.now();if(now-w.lastSound>=95){w.lastSound=now;audioInit();sfx('careWash');w.ripples.push({x:to.x,y:to.y,at:now});if(w.ripples.length>8)w.ripples.shift();}
    if(w.removed===w.total){q.removed=q.targets.length;q.finishAt=now+650;}updateCleanProgress();
  }
  function paintWash(w){
    if(!w.dirty)return;w.dirty=false;const g=w.sg;
    g.clearRect(0,0,w.surface.width,w.surface.height);
    if(w.removed===w.total)return; // sem resíduos translúcidos ao concluir
    g.drawImage(w.cv,0,0);
    let mask=w.mask;
    if(w.removed>0){
      const b=w.softg;b.clearRect(0,0,w.soft.width,w.soft.height);b.save();
      // Suaviza somente a máscara de recorte; não desfoca a água nem a terra.
      // Nove amostras subpixel, sem leitura de pixels ou dependência de filtros CSS.
      b.globalCompositeOperation='lighter';b.imageSmoothingEnabled=true;
      const feather=WASH_PIX*.065,weights=[1,2,1];
      for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){
        b.globalAlpha=weights[x+1]*weights[y+1]/16;
        b.drawImage(w.mask,x*feather,y*feather);
      }
      b.restore();
      // Mantém a suavização dentro das células selecionadas, evitando duplicar
      // a água vizinha. Células totalmente limpas não voltam a ficar molhadas.
      b.save();b.globalCompositeOperation='destination-in';b.fillStyle='#fff';b.beginPath();
      for(const [i,c] of w.cells)if(c.remaining>0)b.rect((cx(i)-w.minX)*WASH_PIX,(cy(i)-w.minY)*WASH_PIX,WASH_PIX,WASH_PIX);
      b.fill();b.restore();mask=w.soft;
    }
    g.globalCompositeOperation='destination-in';g.drawImage(mask,0,0);g.globalCompositeOperation='source-over';
  }
  function drawWashWater(g,low){
    const w=cleaning?.wash;if(!w)return false;
    // Desenha normalmente toda a água fora da área selecionada.
    g.save();g.beginPath();g.rect(0,0,WW,WH);for(const i of w.cells.keys())g.rect(cx(i)*CS,cy(i)*CS,CS,CS);g.clip('evenodd');low(ART.waterC);g.restore();
    // Só os trechos ainda molhados permanecem na camada de água do cenário.
    paintWash(w);g.drawImage(w.surface,w.minX*CS,w.minY*CS,w.width*CS,w.height*CS);
    return true;
  }
  function drawWash(q,center,radius){
    const g=ctx,w=q.wash,now=performance.now(),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;g.save();g.setTransform(DPR,0,0,DPR,0,0);
    w.ripples=w.ripples.filter(p=>now-p.at<540);
    if(!reduced)for(const p of w.ripples){const v=toScreen(p.x,p.y),u=(now-p.at)/540,r=washBrush()*scale();g.strokeStyle='rgba(199,239,243,'+(.42*(1-u))+')';g.lineWidth=1.1;g.beginPath();g.ellipse(v.x,v.y,r*(.35+u),r*(.20+u*.55),0,0,TAU);g.stroke();}
    
    g.restore();
  }
  // Paleta extraída dos materiais reais da câmara; tons neutros só completam a variedade.
  function matchPalette(action,size=3){
    if(action.kind==='purify'||action.kind==='fungusTend')return ['#80a54e','#d98b43','#d7899e','#a77958'].slice(0,size);
    const at=world.chamberAt[action.ref[2]],families=new Map();
    const add=(hex,kind)=>{
      if(!/^#[0-9a-f]{6}$/i.test(hex||''))return;
      const n=parseInt(hex.slice(1),16),r=n>>16,g=n>>8&255,b=n&255;
      const family=kind==='morsel'?'brown':(r>g*1.14&&b>g*.9)?'pink':r>g*1.45&&g>b*1.2?'orange':r>g*1.13&&g>b*1.16?'ochre':g>r*1.04?'green':r+g+b<340?'brown':'neutral';
      const old=families.get(family);if(old)old.count++;else families.set(family,{col:hex,count:1});
    };
    add(action.ref[4],action.ref[6]);
    for(const b of colony.leafCulture||[])if(b!==action.ref&&b[1]>.05&&(at>=0?world.chamberAt[b[2]]===at:b[2]===action.ref[2]))add(b[4],b[6]);
    const colors=[...families.values()].sort((a,b)=>b.count-a.count).slice(0,4).map(x=>x.col);
    if(!colors.length)colors.push('#83a15e');
    // Complementa somente se houver poucos materiais, escolhendo cores distintas.
    const candidates=['#80a54e','#d98b43','#d7899e','#a77958'];
    const rgb3=c=>[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)];
    const distance=(a,b)=>Math.hypot(...rgb3(a).map((v,i)=>v-rgb3(b)[i]));
    while(colors.length<size){const choice=candidates.slice().sort((a,b)=>Math.min(...colors.map(c=>distance(b,c)))-Math.min(...colors.map(c=>distance(a,c))))[0];colors.push(choice);}
    return colors;
  }
  // Partições conectadas garantem que todas as peças sejam combináveis.
  function matchOrder(size){
    const count=size*size,seen=new Set(),path=[];
    const search=i=>{
      seen.add(i);path.push(i);if(path.length===count)return true;
      const next=Array.from({length:count},(_,j)=>j).filter(j=>!seen.has(j)&&matchNeighbor(i,j,size));
      for(let k=next.length-1;k>0;k--){const j=Math.floor(Math.random()*(k+1));[next[k],next[j]]=[next[j],next[k]];}
      next.sort((a,b)=>degree(a)-degree(b));
      for(const j of next)if(search(j))return true;
      path.pop();seen.delete(i);return false;
    };
    const degree=i=>Array.from({length:count},(_,j)=>j).filter(j=>!seen.has(j)&&matchNeighbor(i,j,size)).length;
    if(search(Math.floor(Math.random()*count)))return path;
    return Array.from({length:count},(_,k)=>Math.floor(k/size)*size+(Math.floor(k/size)%2?size-1-k%size:k%size));
  }
  function matchBoard(n=3,size=3){
    const colors=Array(size*size).fill(-1),order=matchOrder(size),palette=Array.from({length:n},(_,i)=>i);
    for(let k=palette.length-1;k>0;k--){const j=Math.floor(Math.random()*(k+1));[palette[k],palette[j]]=[palette[j],palette[k]];}
    const sizes=size===3?[2,3,4]:[2,4,4,6];
    for(let k=sizes.length-1;k>0;k--){const j=Math.floor(Math.random()*(k+1));[sizes[k],sizes[j]]=[sizes[j],sizes[k]];}
    let at=0;for(let k=0;k<sizes.length;k++)for(let j=0;j<sizes[k];j++)colors[order[at++]]=palette[k%n];return colors;
  }
  function matchPoints(center,radius,size=3){
    const gap=radius*1.05/(size-1);
    return Array.from({length:size*size},(_,i)=>({x:center.x+(i%size-(size-1)/2)*gap,y:center.y+(Math.floor(i/size)-(size-1)/2)*gap}));
  }
  function matchNeighbor(a,b,size=3){return a!==b&&Math.abs(a%size-b%size)<=1&&Math.abs(Math.floor(a/size)-Math.floor(b/size))<=1;}
  function matchSweep(q,from,to){
    const m=q.match;if(!m||m.roundPending||q.finishAt)return;
    const {center,radius}=careCircle(q),pts=matchPoints(center,radius,m.size),a=toScreen(from.x,from.y),b=toScreen(to.x,to.y);
    m.cursor=b;
    const dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy,hit=radius*(m.size===4?.17:.245);
    const hits=pts.map((p,i)=>{const t=len?clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/len,0,1):0;return {i,t,d:Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy)};}).filter(p=>p.d<=hit).sort((a,b)=>a.t-b.t||a.d-b.d);
    if(len===0&&hits.length&&m.path.length===1){const i=hits.slice().sort((a,b)=>a.d-b.d)[0].i,last=m.path[0];if(m.colors[i]>=0&&i!==last&&(!matchNeighbor(last,i,m.size)||m.colors[i]!==m.colors[last]))m.path=[];}
    for(const {i} of hits){
      const path=m.path,last=path.at(-1);
      if(last===i)continue;
      if(path.length>1&&path.at(-2)===i){path.pop();continue;}
      if(m.colors[i]<0||path.includes(i)||path.length&&(!matchNeighbor(last,i,m.size)||m.colors[i]!==m.colors[path[0]]))continue;
      path.push(i);audioInit();sfx('gamePoint',path.length-1);
    }
  }
  function finishMatch(q){
    const m=q.match;if(!m||m.roundPending||q.finishAt)return false;
    if(m.path.length<2){return false;}
    q.removed++;m.roundPending=true;m.flashUntil=performance.now()+520;
    m.burst=m.path.flatMap(i=>Array.from({length:5},(_,k)=>({i,a:k*TAU/5+rr(-.2,.2),d:rr(.16,.35),size:rr(.018,.035)})));
    audioInit();sfx('careCombo');
    // Mantém o tabuleiro e conclui apenas quando não houver mais cadeias disponíveis.
    const remaining=m.colors.map((c,i)=>m.path.includes(i)?-1:c);
    carePlus(q,0,-.12,8);
    const left=remaining.filter(c=>c>=0).length;
    if(!left||!hasMatch(remaining,m.size)){
      q.matchFraction=1-left/(m.size*m.size);q.partial=left>0;
      q.applied=complete(q.action,q.matchFraction);q.finishAt=performance.now()+(q.partial?1450:850);
    }
    updateCleanProgress();return true;
  }
  function hasMatch(colors,size=3){return colors.some((c,i)=>c>=0&&colors.some((d,j)=>d===c&&matchNeighbor(i,j,size)));}
  function advanceMatch(q){
    const m=q.match;for(const i of m.path)m.colors[i]=-1;m.path=[];m.burst=[];m.roundPending=false;
    // Nenhuma peça é criada ou rearranjada para forçar uma combinação.
  }
  const matchArt=new Map();
  function matchDisc(col,symbol,purify=false){
    const key=col+'|'+symbol+'|'+Number(purify);if(matchArt.has(key))return matchArt.get(key);
    const cv=makeCanvas(112,112),g=cv.getContext('2d');g.translate(56,56);
    // Fragmento vegetal com recorte arredondado irregular e nervuras reais.
    const points=12;g.beginPath();
    for(let i=0;i<points;i++){const a=i*TAU/points,r=43+hash1(symbol*31+i*17)*7,x=Math.cos(a)*r,y=Math.sin(a)*r*.92;if(i)g.lineTo(x,y);else g.moveTo(x,y);}g.closePath();g.fillStyle=col;g.fill();g.save();g.clip();
    for(let i=0;i<135;i++){g.fillStyle=i%2?'rgba(255,239,182,.18)':'rgba(57,67,21,.12)';g.beginPath();g.ellipse((hash1(i*13+2)-.5)*106,(hash1(i*27+4)-.5)*106,1+hash1(i*5)*4,.9,.7,0,TAU);g.fill();}
    if(purify){for(let i=0;i<25;i++){const a=hash1(i*41+symbol)*TAU,r=hash1(i*13+8)*36;g.beginPath();g.arc(Math.cos(a)*r,Math.sin(a)*r,3+hash1(i*83+3)*7,0,TAU);g.fillStyle=i%2?mixHex(col,'#efe4b6',.45):mixHex(col,'#354a32',.35);g.fill();}g.restore();}else{
    g.strokeStyle=mixHex(col,'#f8e9b3',.66);g.lineWidth=2.3;g.lineCap='round';g.beginPath();g.moveTo(-45,35);g.quadraticCurveTo(-5,3,45,-35);g.stroke();
    g.globalAlpha=.68;g.lineWidth=1.25;for(let i=-3;i<4;i++){const x=i*12;g.beginPath();g.moveTo(x,-x*.78);g.quadraticCurveTo(x-18,-x*.78-9,x-24,-x*.78-22);g.moveTo(x,-x*.78);g.quadraticCurveTo(x+18,-x*.78+9,x+24,-x*.78+22);g.stroke();}g.restore();}
    g.strokeStyle='rgba(255,248,218,.86)';g.lineWidth=2.7;g.lineJoin='round';g.beginPath();
    if(symbol===0){g.ellipse(0,0,11,17,.7,0,TAU);g.moveTo(-9,11);g.lineTo(9,-11);}
    else if(symbol===1){g.moveTo(-14,0);g.quadraticCurveTo(-3,-17,14,0);g.quadraticCurveTo(0,17,-14,0);}
    else if(symbol===2){g.arc(0,-2,13,Math.PI,TAU);g.lineTo(-13,-2);g.moveTo(-3,-2);g.lineTo(-3,12);g.lineTo(3,12);g.lineTo(3,-2);}
    else{g.ellipse(0,0,10,16,-.45,0,TAU);}
    g.stroke();if(matchArt.size>=32)matchArt.clear();matchArt.set(key,cv);return cv;
  }
  function drawMatch(q,center,radius){
    const m=q.match,pts=matchPoints(center,radius,m.size),r=radius*(m.size===4?.13:.183),g=ctx,now=performance.now(),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pop=m.roundPending?clamp(1-(m.flashUntil-now)/520,0,1):0;
    g.save();g.setTransform(DPR,0,0,DPR,0,0);
    drawCareSoil(q,g,center,radius);
    if(m.path.length){
      g.strokeStyle=m.palette[m.colors[m.path[0]]];g.globalAlpha=.78*(m.roundPending?1-pop:1);g.lineWidth=r*.72;g.lineCap='round';g.lineJoin='round';g.beginPath();
      m.path.forEach((i,k)=>k?g.lineTo(pts[i].x,pts[i].y):g.moveTo(pts[i].x,pts[i].y));
      if(!m.roundPending&&m.cursor)g.lineTo(m.cursor.x,m.cursor.y);g.stroke();g.globalAlpha=1;
    }
    pts.forEach((p,i)=>{
      if(m.colors[i]<0)return;
      const selected=m.path.includes(i),col=m.palette[m.colors[i]],u=reduced?1:clamp((now-m.entryAt-i*(m.size===4?22:35))/240,0,1);
      const enter=u<.7?.68+.40*Math.sin(u/.7*Math.PI/2):1+.08*(1-(u-.7)/.3);
      const k=(reduced?1:enter)*(selected?1.09:1)*(m.roundPending&&selected?(1+.16*Math.sin(pop*Math.PI))*(1-pop*.64):1);
      g.save();g.globalAlpha=u*(m.roundPending&&selected?1-pop:1);g.translate(p.x,p.y);g.scale(k,k);
      g.drawImage(matchDisc(col,m.colors[i],false),-r,-r,r*2,r*2);
      if(selected){g.globalAlpha*=.65;g.fillStyle='#fff1cb';g.beginPath();g.ellipse(0,0,r*.26,r*.17,-.5,0,TAU);g.fill();}g.restore();
    });
    if(m.roundPending&&!reduced)for(const b of m.burst){const p=pts[b.i];g.globalAlpha=1-pop;g.fillStyle=m.palette[m.colors[b.i]];g.beginPath();g.arc(p.x+Math.cos(b.a)*b.d*radius*pop,p.y+Math.sin(b.a)*b.d*radius*pop,b.size*radius*(1-pop*.5),0,TAU);g.fill();}
    g.restore();
  }
  function makeNurseryGrime(type){
    const count=5+Math.floor(Math.random()*4),out=[],rx=type==='egg'?.53:.59,ry=type==='egg'?.36:.29;
    for(let i=0;i<count;i++){
      let best=null,score=-Infinity;
      for(let j=0;j<45;j++){const a=Math.random()*TAU,d=Math.sqrt(Math.random())*.96,p={x:Math.cos(a)*rx*d,y:Math.sin(a)*ry*d};const gap=out.length?Math.min(...out.map(v=>Math.hypot(p.x-v.x,p.y-v.y))):1;
        if(gap>score){score=gap;best=p;}if(gap>.19)break;}
      out.push({...best,kind:i%4,size:rr(.70,1.30),rot:rr(-Math.PI,Math.PI),seed:Math.random()*10000,done:false});
    }
    // Varia também a ordem de tipos; não altera durante o minigame.
    for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i].kind,out[j].kind]=[out[j].kind,out[i].kind];}
    return out;
  }
  function nurserySweep(q,from,to){
    const n=q.nursery,{center,radius}=careCircle(q),a=toScreen(from.x,from.y),b=toScreen(to.x,to.y);
    const local=p=>({x:(p.x-center.x)/radius,y:(p.y-center.y)/radius}),u=local(a),v=local(b);
    const dx=v.x-u.x,dy=v.y-u.y,l=dx*dx+dy*dy;
    const near=(p,r)=>{const t=l?clamp(((p.x-u.x)*dx+(p.y-u.y)*dy)/l,0,1):0;return Math.hypot(p.x-u.x-t*dx,p.y-u.y-t*dy)<r;};
    if(n.feeding){
      if(!n.picked&&l<1e-9){n.picked=true;n.grab=n.food.find(p=>!p.done&&near(p,.16))||null;if(n.grab)audioInit();}
      n.cursor=v;
      // Testa a posição atual do alimento, não a extensão do segmento do dedo.
      if(n.grab&&Math.hypot(v.x-n.target.x,v.y-n.target.y)<=n.target.r){n.grab.done=true;n.grab.doneAt=performance.now();n.grab.delivered={x:v.x,y:v.y};n.grab=null;q.removed++;n.chewAt=performance.now();carePlus(q,n.target.x,n.target.y,5);audioInit();sfx('larvaEat');}
    }else for(const p of n.grime)if(!p.done&&near(p,.21+p.size*.035)){p.done=true;p.doneAt=performance.now();q.removed++;audioInit();pointSound(q);sfx('careNurture');}
    updateCleanProgress();
  }
  // Arte pré-renderizada em pequenas variantes: fungo cultivado, fibras e
  // fragmentos vegetais, sem contornos duros nem gradientes plásticos.
  const larvaFoodArt=new Map();
  function larvaFoodSprite(variant){
    if(larvaFoodArt.has(variant))return larvaFoodArt.get(variant);
    const cv=makeCanvas(144,144),g=cv.getContext('2d');g.translate(72,72);g.scale(52,52);
    const rnd=i=>hash1(i*19+variant*193+7);
    // Silhueta irregular da porção, compacta o suficiente para o alvo de entrega.
    const points=Array.from({length:18},(_,i)=>{const a=i*TAU/18,r=.78+rnd(i)*.15;return [Math.cos(a)*r,Math.sin(a)*r*.78];});
    const shape=()=>{g.beginPath();const last=points.at(-1),first=points[0];g.moveTo((last[0]+first[0])/2,(last[1]+first[1])/2);points.forEach((p,i)=>{const next=points[(i+1)%points.length];g.quadraticCurveTo(p[0],p[1],(p[0]+next[0])/2,(p[1]+next[1])/2);});g.closePath();};
    g.fillStyle='rgba(36,23,13,.20)';g.beginPath();g.ellipse(.02,.51,.76,.24,-.05,0,TAU);g.fill();
    shape();g.fillStyle='#9b956e';g.fill();g.save();g.clip();
    // Fragmentos de folhas entre os grumos do fungo.
    for(let i=0;i<9;i++){
      const a=rnd(i+20)*TAU,d=Math.sqrt(rnd(i+40))*.67,x=Math.cos(a)*d,y=Math.sin(a)*d*.76;
      g.save();g.translate(x,y);g.rotate(rnd(i+60)*TAU);const z=.24+rnd(i+80)*.24;g.scale(z,z);
      g.fillStyle=['#87944c','#b3ad67','#a2a66a','#baa170','#8e995c'][i%5];g.beginPath();g.moveTo(-.65,-.22);g.quadraticCurveTo(-.36,-.62,.08,-.50);g.lineTo(.70,-.12);g.quadraticCurveTo(.42,.45,-.18,.48);g.lineTo(-.72,.16);g.closePath();g.fill();
      g.strokeStyle='rgba(240,230,168,.65)';g.lineWidth=.065;g.lineCap='round';g.beginPath();g.moveTo(-.53,.06);g.quadraticCurveTo(.02,-.02,.53,-.13);g.moveTo(-.18,.01);g.lineTo(-.30,-.24);g.moveTo(.13,-.04);g.lineTo(.27,.19);g.stroke();g.restore();
    }
    // Pequenas colônias fúngicas: formas creme, agrupadas e levemente lobuladas.
    for(let i=0;i<14;i++){
      const a=rnd(i+100)*TAU,d=Math.sqrt(rnd(i+120))*.66,x=Math.cos(a)*d,y=Math.sin(a)*d*.70,r=.105+rnd(i+140)*.115;
      g.fillStyle=['#d0c39b','#ded4b0','#eee5c7','#c8bc91'][i%4];g.beginPath();
      g.ellipse(x,y,r,r*.72,a,0,TAU);g.ellipse(x+r*.48,y-r*.30,r*.68,r*.59,a,0,TAU);g.fill();
      g.fillStyle='rgba(255,247,217,.36)';g.beginPath();g.ellipse(x-r*.22,y-r*.25,r*.35,r*.20,a,0,TAU);g.fill();
    }
    // Fibras e granulação miúda, estáveis entre quadros.
    g.strokeStyle='rgba(249,239,204,.42)';g.lineWidth=.017;g.lineCap='round';
    for(let i=0;i<16;i++){const x=(rnd(i+160)-.5)*1.5,y=(rnd(i+180)-.5)*1.15;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+.055,y-.04,x+.095,y+.012);g.stroke();}
    for(let i=0;i<44;i++){const x=(rnd(i+200)-.5)*1.65,y=(rnd(i+260)-.5)*1.22,r=.010+rnd(i+320)*.018;g.fillStyle=i%3===0?'rgba(111,91,49,.28)':'rgba(255,244,204,.35)';g.beginPath();g.ellipse(x,y,r,r*.70,i,0,TAU);g.fill();}
    g.restore();larvaFoodArt.set(variant,cv);return cv;
  }
  function drawLarvaFood(g,variant){
    g.drawImage(larvaFoodSprite(variant),-1.38,-1.38,2.76,2.76);
  }
  function drawNursery(q,center,radius){
    const n=q.nursery,g=ctx,now=performance.now();g.save();g.setTransform(DPR,0,0,DPR,0,0);
    drawCareSoil(q,g,center,radius);g.translate(center.x,center.y);g.scale(radius,radius);
    // Mesmos modelos vetoriais do jogo, apenas ampliados.
    const larva=n.type==='larva',s=n.type==='egg'?.265:n.type==='pupa'?.14:.165;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,breath=n.type==='egg'||reduced?0:Math.sin(now/1000*TAU/2.8)*.035,chewing=larva&&!reduced&&n.chewAt?Math.max(0,1-(now-n.chewAt)/600):0;
    const approach=larva&&n.grab&&n.cursor?clamp(1-Math.hypot(n.cursor.x-n.target.x,n.cursor.y-n.target.y)/.44,0,1):0;
    g.save();g.translate(larva?-.04:0,larva?-.18:0);g.scale(1+breath*.55,1+breath+Math.sin(now*.037)*chewing*.025);drawBroodShape(g,n.type,0,0,s,now/1000,q.action.ref.hunger>1,{approach,chew:chewing,reduced});g.restore();
    if(n.feeding){
      // Renderiza a porção arrastada por último, acima das demais.
      const food=n.food.map((p,i)=>({p,i})).sort((a,b)=>Number(a.p===n.grab)-Number(b.p===n.grab));
      for(const {p,i} of food){
        const age=p.done?clamp((now-p.doneAt)/360,0,1):0;if(p.done&&age>=1)continue;
        const held=n.grab===p&&n.cursor,v=p.done?{x:lerp(p.delivered.x,n.target.x,Math.min(1,age*2.8)),y:lerp(p.delivered.y,n.target.y,Math.min(1,age*2.8))}:held?n.cursor:p;
        const k=.145*(held?1.04:1)*(1-age*.65);
        g.save();g.translate(v.x,v.y);g.globalAlpha=1-age;g.rotate(reduced?0:held?Math.sin(now*.007)*.035:(i-1)*.12);g.scale(k,k);drawLarvaFood(g,i);g.restore();
      }
    }else for(const p of n.grime){
      const u=p.done?clamp((now-p.doneAt)/300,0,1):0;if(u>=1)continue;
      g.save();g.translate(p.x,p.y);g.globalAlpha=1-u;g.rotate(p.rot);g.scale(p.size*(1-u*.5),p.size*(1-u*.5));
      const rnd=j=>hash1(p.seed+j*17);
      if(p.kind===0){ // poeira espalhada
        for(let j=0;j<18;j++){const a=rnd(j)*TAU,d=Math.sqrt(rnd(j+22))*.09;g.fillStyle=j%2?'rgba(127,85,50,.48)':'rgba(184,133,81,.56)';g.beginPath();g.ellipse(Math.cos(a)*d,Math.sin(a)*d*.65,.009+rnd(j+44)*.016,.008+rnd(j+65)*.010,a,0,TAU);g.fill();}
      }else if(p.kind===1){ // terra úmida, mancha irregular
        g.fillStyle='rgba(120,72,39,.60)';g.beginPath();for(let j=0;j<10;j++){const a=j*TAU/10,r=.06+rnd(j)*.035,x=Math.cos(a)*r,y=Math.sin(a)*r*.58;j?g.lineTo(x,y):g.moveTo(x,y);}g.closePath();g.fill();
        g.fillStyle='rgba(173,120,76,.62)';g.beginPath();g.ellipse(-.016,-.012,.044,.022,.3,0,TAU);g.fill();
      }else if(p.kind===2){ // fragmentos vegetais secos
        for(let j=0;j<3;j++){g.save();g.translate((rnd(j)-.5)*.10,(rnd(j+7)-.5)*.07);g.rotate(rnd(j+13)*TAU);g.scale(.022,.022);drawCutLeafPiece(g,['#8f824c','#a98550','#72653b'][j],j);g.restore();}
      }else{ // pequenos torrões
        for(let j=0;j<5;j++){const x=(rnd(j)-.5)*.16,y=(rnd(j+10)-.5)*.10,r=.019+rnd(j+20)*.020;g.fillStyle=['#795033','#a4774e','#c19a70'][j%3];g.beginPath();g.moveTo(x-r,y);g.lineTo(x-r*.2,y-r*.8);g.lineTo(x+r,y-r*.3);g.lineTo(x+r*.5,y+r*.75);g.lineTo(x-r*.5,y+r*.6);g.closePath();g.fill();}
      }
      g.restore();
    }
    for(const p of larva?[]:n.grime)if(p.done){const u=clamp((now-p.doneAt)/420,0,1),v=p.delivered||p;if(u<1){g.globalAlpha=1-u;g.strokeStyle='#c2d9a5';g.lineWidth=.012;g.beginPath();g.arc(v.x,v.y,.06+u*.13,0,TAU);g.stroke();g.globalAlpha=1;}}
    g.restore();
  }
  // Escolha uma composição por sessão, com distância suficiente para os dedos.
  function makeHydrationLayout(moist){
    const deficit=clamp((35-moist)/20,0,1),count=clamp(4+Math.floor(deficit*2+Math.random()*2),4,7);
    const rot=rr(-.28,.28),base=2.45+rot,source={x:Math.cos(base)*.64,y:Math.sin(base)*.64};
    const slots=Array.from({length:7},(_,k)=>k+1);
    for(let i=slots.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[slots[i],slots[j]]=[slots[j],slots[i]];}
    const useCenter=count>=6||Math.random()<.4,outer=count-Number(useCenter),spots=slots.slice(0,outer).map(k=>{const a=base+k*TAU/8+rr(-.035,.035),d=rr(.57,.65);return {x:Math.cos(a)*d,y:Math.sin(a)*d,r:rr(.135,.178),seed:Math.floor(rr(1,100000)),angle:rr(-Math.PI,Math.PI),aspect:rr(.76,1.12)};});
    if(useCenter)spots.push({x:rr(-.045,.045),y:rr(-.045,.045),r:rr(.17,.205),seed:Math.floor(rr(1,100000)),angle:rr(-Math.PI,Math.PI),aspect:rr(.72,1.08)});
    return {source,spots};
  }
  // Textura pré-renderizada: fissuras e grãos mudam entre sessões, nunca a cada quadro.
  function makeDryPatch(p,wet){
    const cv=makeCanvas(144,144),g=cv.getContext('2d');g.translate(72,72);g.scale(320,320);g.rotate(p.angle);g.scale(1,p.aspect);
    const rand=k=>hash1(p.seed+k*97);
    g.beginPath();for(let k=0;k<13;k++){const a=k*TAU/13,r=.177+rand(k)*.025,x=Math.cos(a)*r,y=Math.sin(a)*r;k?g.lineTo(x,y):g.moveTo(x,y);}g.closePath();g.clip();
    g.fillStyle=wet?'rgba(73,48,30,.38)':'rgba(224,175,112,.40)';g.fillRect(-.24,-.24,.48,.48);
    for(let j=0;j<38;j++){g.globalAlpha=wet?.20:.50;g.fillStyle=j%3?(wet?'#98724f':'#d9aa72'):'#946744';ellipse(g,(rand(j+20)-.5)*.45,(rand(j+80)-.5)*.45,.007+rand(j+140)*.012,.005);g.fill();}
    const seams=[[[-.21,-.09],[-.11,-.08],[-.065,-.015],[-.09,.055],[-.04,.21]],[[.14,-.21],[.08,-.075],[.11,.012],[.21,.06]],[[-.065,-.015],[.02,-.04],[.08,-.075]],[[.11,.012],[.025,.05],[-.01,.11]],[[.025,.05],[.12,.14]],[[-.09,.055],[-.21,.09]]];
    g.globalAlpha=wet?.15:.85;g.strokeStyle=wet?'#765135':'#986c46';g.lineWidth=.009;g.lineCap='round';g.lineJoin='round';
    for(const line of seams){g.beginPath();line.forEach(([x,y],j)=>{const xx=x+Math.sin(x*19+p.seed)*.012,yy=y+Math.sin(y*17+p.seed)*.012;j?g.lineTo(xx,yy):g.moveTo(xx,yy);});g.stroke();}
    return cv;
  }
  function hydrationTap(q,e,type){
    const t=q.transport,{center,radius}=careCircle(q),w=toWorld(e.clientX,e.clientY),p=toScreen(w.x,w.y);
    const x=(p.x-center.x)/radius,y=(p.y-center.y)/radius,inside=Math.hypot(x,y)<1;
    const target=()=>{const m=Math.max(1,Math.hypot(x,y)/.72);t.tx=x/m;t.ty=y/m;};
    if(type==='down'){if(e.button>0||q.pointer!==null||!q.ready||q.finishAt)return true;q.pointer=e.pointerId;t.outside=!inside;try{canvas.setPointerCapture(e.pointerId);}catch{}if(inside){e.preventDefault();target();}return true;}
    if(q.pointer!==e.pointerId)return true;
    if(type==='move'&&!t.outside)target();
    if(type==='up'||type==='cancel'){q.pointer=null;if(type==='up'&&t.outside&&!inside){stopClean(false);return true;}if(type==='up'&&!t.outside)target();}
    return true;
  }
  function advanceHydration(q,now){
    const t=q.transport,dt=clamp((now-t.lastAt)/1000,0,.05);t.lastAt=now;if(!q.ready)return;
    const dx=t.tx-t.x,dy=t.ty-t.y,d=Math.hypot(dx,dy),step=Math.min(d,dt*1.55);
    t.walking=step>.001;if(t.walking){t.x+=dx/d*step;t.y+=dy/d*step;t.yaw=Math.atan2(dy,dx);t.gait+=step*44;}
    if(!t.loaded&&Math.hypot(t.x-t.source.x,t.y-t.source.y)<.17){t.loaded=true;t.feedback='Leve a água até outra região seca.';audioInit();sfx('careWater');updateCleanProgress();}
    if(!t.loaded)return;
    const p=t.spots.find(p=>!p.done&&Math.hypot(t.x-p.x,t.y-p.y)<Math.max(.13,p.r*.86));if(!p)return;
    const item=q.targets[q.removed];if(!cell(item.i)){stopClean(false);return;}
    const before=colony.moist;colony.moist=Math.max(before,Math.min(48,before+t.reward));
    if(colony.moist>before){if(!q.applied){recordEcoAchievement('manualCare');recordEcoAchievement('manualHydration');unlockFact('cuidado_hidratacao',false);}recordEcoAchievement('manualHydrationDrops');q.applied=true;}
    p.done=true;p.wetAt=now;t.loaded=false;q.removed++;carePlus(q,p.x,p.y,5);audioInit();pointSound(q);sfx('careWater');saveSoon();
    t.feedback=q.removed===q.targets.length?'Solo hidratado!':'Volte à reserva de água.';if(q.removed===q.targets.length)q.finishAt=now+850;updateCleanProgress();
  }
  let hydrationBeadArt=null;
  function drawHydrationBead(g,x,y,r,squash=1){
    if(!hydrationBeadArt){hydrationBeadArt=makeCanvas(96,96);const b=hydrationBeadArt.getContext('2d');b.translate(48,48);const R=43,grad=b.createRadialGradient(-15,-19,2,0,0,R);grad.addColorStop(0,'#f7ffff');grad.addColorStop(.32,'#d0f3fc');grad.addColorStop(.68,'#78c7e2');grad.addColorStop(.91,'#439bbf');grad.addColorStop(1,'#347da1');b.fillStyle=grad;b.beginPath();b.arc(0,0,R,0,TAU);b.fill();b.strokeStyle='rgba(222,249,255,.62)';b.lineWidth=1.5;b.stroke();b.fillStyle='rgba(255,255,255,.96)';ellipse(b,-15,-18,12,6,-.48);b.fill();b.fillStyle='rgba(240,252,255,.7)';ellipse(b,17,20,9,4,-.4);b.fill();}
    g.save();g.translate(x,y);g.scale(1/squash,squash);const size=r*96/43;g.drawImage(hydrationBeadArt,-size/2,-size/2,size,size);g.restore();
  }
  let hydrationEarth=null;
  function hydrationBackdrop(g,center,radius){
    if(!hydrationEarth){
      const size=420,mid=size/2,floor=mid+mid*.52;
      hydrationEarth=makeCanvas(size,size);const p=hydrationEarth.getContext('2d');
      p.fillStyle='#62412d';p.fillRect(0,0,size,size);
      if(ART.inter){p.globalAlpha=.36;p.drawImage(ART.inter,0,0,size,size);p.globalAlpha=1;}
      const shade=p.createLinearGradient(0,0,0,size);shade.addColorStop(0,'rgba(40,24,16,.36)');shade.addColorStop(.55,'rgba(68,42,25,.05)');shade.addColorStop(1,'rgba(36,21,14,.40)');p.fillStyle=shade;p.fillRect(0,0,size,size);
      p.save();p.beginPath();p.rect(0,floor,size,size-floor);p.clip();p.fillStyle='#68432d';p.fillRect(0,floor,size,size-floor);
      if(ART.inter){p.globalAlpha=.46;p.drawImage(ART.inter,0,floor,size,size-floor);p.globalAlpha=1;}
      const soil=p.createLinearGradient(0,floor,0,size);soil.addColorStop(0,'rgba(193,136,83,.26)');soil.addColorStop(1,'rgba(38,24,18,.34)');p.fillStyle=soil;p.fillRect(0,floor,size,size-floor);p.restore();
      for(let k=0;k<650;k++){p.fillStyle=k%3?'rgba(211,160,107,.12)':'rgba(43,25,17,.14)';ellipse(p,hash1(k*17+3)*size,hash1(k*31+9)*size,.6+hash1(k*7)*2.3,.5+hash1(k*11));p.fill();}
      p.strokeStyle='rgba(211,157,103,.26)';p.lineWidth=1.2;p.beginPath();p.moveTo(0,floor);p.lineTo(size,floor);p.stroke();
      p.globalCompositeOperation='destination-in';const fade=p.createRadialGradient(mid,mid,mid*.76,mid,mid,mid);fade.addColorStop(0,'#fff');fade.addColorStop(.30,'rgba(255,255,255,.94)');fade.addColorStop(.72,'rgba(255,255,255,.38)');fade.addColorStop(1,'rgba(255,255,255,0)');p.fillStyle=fade;p.fillRect(0,0,size,size);p.globalCompositeOperation='source-over';
    }
    g.drawImage(hydrationEarth,center.x-radius,center.y-radius,radius*2,radius*2);
  }
  function drawTransport(q,center,radius){
    const t=q.transport,g=ctx,now=performance.now();
    g.save();g.setTransform(DPR,0,0,DPR,0,0);drawCareSoil(q,g,center,radius);g.translate(center.x,center.y);g.scale(radius,radius);
    for(const p of t.spots){const wet=p.done?clamp((now-p.wetAt)/500,0,1):0,size=p.r*2.4;g.save();g.globalAlpha=1-wet;g.drawImage(p.dryArt,p.x-size/2,p.y-size/2,size,size);if(wet>0){g.globalAlpha=wet;g.drawImage(p.wetArt,p.x-size/2,p.y-size/2,size,size);}g.restore();}
    const source=t.source;g.save();g.translate(source.x,source.y);g.fillStyle='rgba(87,156,182,.30)';ellipse(g,0,0,.17,.105);g.fill();for(let k=0;k<4;k++)drawHydrationBead(g,Math.cos(k*1.9)*.08,Math.sin(k*1.9)*.046,.045,.94);g.restore();
    g.save();g.translate(t.x,t.y);g.scale(.033,.033);antModel(g,'worker',t.yaw,t.gait,t.walking&&!q.finishAt,null,now/1000,{});g.restore();
    if(t.loaded)drawHydrationBead(g,t.x+Math.cos(t.yaw)*.23,t.y+Math.sin(t.yaw)*.23,.065,1);
    g.restore();
  }
  function careCircle(q){
    const center=toScreen(q.x,q.y),maxR=Math.min(SW,SH)*.42;
    // O talo é a referência do enquadramento, independentemente do tamanho da folha.
    if(q.lens?.stem)return {center:{x:SW/2,y:SH/2},radius:maxR};
    if(q.lens||q.match||q.nursery||q.transport||q.groom){center.x=clamp(center.x,maxR+4,SW-maxR-4);center.y=clamp(center.y,maxR+4,SH-maxR-4);}
    return {center,radius:q.lens||q.match||q.nursery||q.transport||q.groom?maxR:Math.min(maxR,Math.max(50,Math.hypot(q.spanX,q.spanY)*scale()*.54))};
  }
  // Duas curvas de borda a borda dividem a folha em três recortes reais.
  // O desenho é copiado uma vez e cada fragmento mantém suas nervuras.
  function makeLeafGuide(x,half,phase){
    const pts=[],top=128-half-8,bottom=128+half+8,amp=rr(7,13),bend=rr(-6,6);
    for(let i=0;i<=32;i++){const t=i/32;pts.push({x:x+Math.sin(t*Math.PI*2+phase)*amp+Math.sin(t*Math.PI)*bend,y:lerp(top,bottom,t)});}
    return pts;
  }
  function makeGardenLens(color,petal=false,leaf=null,fruit=false,seed=false){
    const cv=makeCanvas(256,256),g=cv.getContext('2d'),col=color||(seed?'#875b36':fruit?'#d9823b':petal?'#e98aa0':'#77944d'),width=leaf?clamp(208*leaf.wid/Math.max(1,leaf.len),62,104):91;
    g.save();g.translate(24,128);if(seed){g.beginPath();g.ellipse(104,0,88,56,-.3,0,TAU);}else if(fruit){g.beginPath();g.ellipse(104,0,90,83,0,0,TAU);}else if(petal){petalOutline(g,208,width);}else leafShape(g,208,width,0);
    const grad=g.createLinearGradient(0,-width,170,width*.72);grad.addColorStop(0,mixHex(col,'#f4e5b5',.34));grad.addColorStop(.52,col);grad.addColorStop(1,mixHex(col,'#343521',.35));g.fillStyle=grad;g.fill();g.clip();
    for(let i=0;i<650;i++){g.fillStyle=i%2?'rgba(255,247,201,.15)':'rgba(43,58,25,.13)';ellipse(g,hash1(i*7+3)*208,(hash1(i*17+7)-.5)*width*2,1+hash1(i*3)*3,.7);g.fill();}
    if(seed){g.strokeStyle='rgba(255,222,165,.5)';g.lineWidth=2.5;g.beginPath();g.moveTo(32,23);g.bezierCurveTo(74,-34,132,-36,177,-21);g.stroke();for(let i=0;i<18;i++){g.strokeStyle='rgba(75,42,24,.16)';g.lineWidth=.8;g.beginPath();g.moveTo(44+i*7,-27);g.quadraticCurveTo(72+i*6,-4,38+i*8,24);g.stroke();}}else if(fruit){g.fillStyle='rgba(255,239,184,.33)';g.beginPath();g.ellipse(68,-37,25,12,-.5,0,TAU);g.fill();}else if(petal){
      // Preserve the grain and gradient; delicate fan-shaped veins distinguish a petal.
      g.lineCap='round';g.strokeStyle='rgba(255,235,225,.35)';g.lineWidth=1.5;
      g.beginPath();g.moveTo(7,0);g.bezierCurveTo(63,-3,136,-8,195,-2);g.stroke();
      for(const dir of [-1,1])for(let i=0;i<6;i++){
        const t=(i+1)/7,ex=77+t*115,ey=dir*width*(.27+.48*Math.sin(t*Math.PI));
        g.strokeStyle='rgba(255,235,225,.19)';g.lineWidth=.85;g.beginPath();g.moveTo(10+i*5,dir*1.5);
        g.bezierCurveTo(54,dir*width*.13,ex-37,ey*.68,ex,ey);g.stroke();
      }
    }else{
    g.strokeStyle='rgba(246,239,185,.65)';g.lineWidth=2;g.beginPath();g.moveTo(2,0);g.quadraticCurveTo(102,-5,205,0);g.stroke();
    g.lineWidth=.9;for(let i=1;i<9;i++)for(const dir of [-1,1]){const x=i*21;g.beginPath();g.moveTo(x,0);g.quadraticCurveTo(x+14,dir*width*.24,x+32,dir*width*.8);g.stroke();}
    }
    g.restore();
    // Small coverage mask: only fresh material counts, not empty space or repeated cuts.
    const alpha=g.getImageData(0,0,256,256).data,coverage=new Uint8Array(128*128);let initial=0;
    for(let y=0;y<128;y++)for(let x=0;x<128;x++){if(alpha[((y*2+1)*256+x*2+1)*4+3]>=90){coverage[y*128+x]=1;initial++;}}
    return {cv,g,col,fruit,seed,petal,last:-Infinity,crumbs:[],pieces:null,cutAt:0,dirty:false,coverage,cutPixels:0,goal:Math.max(70,Math.round(initial*.08))};
  }
  function leafCutProgress(l){return l.stem?(l.detached?1:0):l.pieces?1:clamp(l.cutPixels/l.goal,0,1);}
  function markCutCoverage(l,a,b){
    // Sample the swept brush in its actual path. Each cell can count only once.
    const steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/1.5));let added=0;
    for(let k=0;k<=steps;k++){
      const x=(a.x+(b.x-a.x)*k/steps)/2-.5,y=(a.y+(b.y-a.y)*k/steps)/2-.5;
      for(let yy=Math.max(0,Math.ceil(y-1.25));yy<=Math.min(127,Math.floor(y+1.25));yy++)
        for(let xx=Math.max(0,Math.ceil(x-1.25));xx<=Math.min(127,Math.floor(x+1.25));xx++){
          const i=yy*128+xx;if(l.coverage[i]===1&&(xx-x)**2+(yy-y)**2<=1.25**2){l.coverage[i]=2;added++;}
        }
    }l.cutPixels+=added;return added;
  }
  // Freehand gesture erases the exact user path. Connected components are
  // inspected only on release, never on every frame or across the world.
  function gardenStroke(q,from,to){
    if(q.finishAt)return;
    const {center,radius}=careCircle(q),k=128/radius,l=q.lens;
    const local=w=>{const p=toScreen(w.x,w.y);return {x:(p.x-center.x)*k+128,y:(p.y-center.y)*k+128};};
    const a=local(from),b=local(to),d=Math.hypot(b.x-a.x,b.y-a.y);if(d<.5)return;
    if(l.stem){if(Math.abs(b.y-a.y)<.1)return;const t=(128-a.y)/(b.y-a.y);if(t>=0&&t<=1&&Math.abs(lerp(a.x,b.x,t)-128)<=23){l.detached=true;q.applied=applyContextCut(q.action,1);l.cutAt=performance.now();q.finishAt=l.cutAt+650;q.removed=1;audioInit();if(q.applied)sfx('careSnip');updateCleanProgress();}return;}
    const g=l.g;g.save();g.globalCompositeOperation='destination-out';g.lineWidth=4.8;g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();g.restore();
    const added=markCutCoverage(l,a,b);l.dirty=l.dirty||added>0;
    if(added){const now=performance.now();if(now-l.last>=75){l.last=now;audioInit();sfx('careChew');if(!matchMedia('(prefers-reduced-motion: reduce)').matches)for(let i=0;i<3;i++)l.crumbs.push({x:b.x+rr(-3,3),y:b.y+rr(-3,3),vx:rr(-18,18),vy:rr(-15,-3),life:rr(.25,.48),t:0});}}
    updateCleanProgress();
  }
  function finishFreeCut(q){
    const l=q.lens;if(l.stem||!l.dirty)return;l.dirty=false;
    // The player may draw freely until the bar is full, regardless of fragment count.
    if(leafCutProgress(l)<1){updateCleanProgress();return;}
    const n=256,N=n*n,im=l.g.getImageData(0,0,n,n),rgba=im.data,seen=new Uint8Array(N),queue=new Int32Array(N),parts=[];
    for(let i=0;i<N;i++){if(seen[i]||rgba[i*4+3]<90)continue;
      let head=0,tail=1,sx=0,sy=0;queue[0]=i;seen[i]=1;
      while(head<tail){const v=queue[head++],x=v%n,y=v/n|0;sx+=x;sy+=y;
        for(const j of [x>0?v-1:-1,x<n-1?v+1:-1,y>0?v-n:-1,y<n-1?v+n:-1])if(j>=0&&!seen[j]&&rgba[j*4+3]>=90){seen[j]=1;queue[tail++]=j;}
      }
      if(tail>20)parts.push({ids:queue.slice(0,tail),cx:sx/tail,cy:sy/tail});
    }
    const major=parts.sort((a,b)=>b.ids.length-a.ids.length).slice(0,16);
    q.applied=q.kind==='gardenCut'?complete(q.action):applyContextCut(q.action,1);
    l.pieces=major.map(p=>{
      const cv=makeCanvas(n,n),g=cv.getContext('2d'),img=g.createImageData(n,n);
      for(const i of p.ids){const j=i*4;img.data[j]=rgba[j];img.data[j+1]=rgba[j+1];img.data[j+2]=rgba[j+2];img.data[j+3]=rgba[j+3];}
      g.putImageData(img,0,0);return {cv,cx:p.cx,cy:p.cy,dx:(p.cx-128)*.48,dy:(p.cy-128)*.48+12,rot:(p.cx-128)*.004};
    });
    l.cutAt=performance.now();q.finishAt=l.cutAt+1050;q.removed=1;audioInit();sfx('careSnip');sfx('careCombo');carePlus(q,0,0,8);
    if(!q.applied)toast('Este alimento não está mais disponível para corte.','',4);updateCleanProgress();
  }
  function drawGardenLens(q,dt,center,radius){
    const l=q.lens,k=radius/128,now=performance.now(),u=clamp((now-q.at)/300,0,1),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    ctx.save();ctx.setTransform(DPR,0,0,DPR,0,0);ctx.globalAlpha=u;
    if(q.soil)drawCareSoil(q,ctx,center,radius);
    ctx.translate(center.x-radius,center.y-radius);ctx.scale(k,k);
    if(l.stem){
      // Desenho em escala natural: a lâmina pode ultrapassar o círculo iluminado.
      ctx.save();ctx.translate(128-17,0);
      const p=l.detached?clamp((now-l.cutAt)/650,0,1):0;
      if(!l.detached){ctx.strokeStyle='#76543b';ctx.lineWidth=9;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(3,128);ctx.lineTo(29,128);ctx.stroke();ctx.strokeStyle='#ad8854';ctx.lineWidth=3;ctx.stroke();}
      ctx.save();if(l.detached&&!reduced){ctx.translate(0,p*p*110);ctx.rotate(p*.14);}ctx.globalAlpha=u*(1-p);ctx.drawImage(l.cv,0,0);ctx.restore();
      ctx.restore();
      // A máscara é desenhada por cima da folha, não atrás dela.
      ctx.save();ctx.setTransform(DPR,0,0,DPR,0,0);ctx.globalAlpha=u;
      const stemShade=ctx.createRadialGradient(center.x,center.y,radius*.84,center.x,center.y,radius*1.06);
      stemShade.addColorStop(0,'rgba(27,20,13,0)');stemShade.addColorStop(1,'rgba(27,20,13,.72)');ctx.fillStyle=stemShade;ctx.fillRect(0,0,SW,SH);ctx.restore();
      if(!l.detached){ctx.save();ctx.strokeStyle='#ffe6a2';ctx.lineWidth=2.1;ctx.lineCap='round';ctx.setLineDash([4,4]);ctx.lineDashOffset=reduced?0:-((now-q.at)*.025%8);ctx.beginPath();ctx.moveTo(128,105);ctx.lineTo(128,151);ctx.stroke();ctx.restore();}
    }else if(l.pieces){
      const p=clamp((now-l.cutAt)/1050,0,1),e=reduced?0:1-Math.pow(1-p,2);
      for(const f of l.pieces){ctx.save();ctx.globalAlpha=u*(1-clamp((p-.74)/.26,0,1));ctx.translate(f.cx+f.dx*e,f.cy+f.dy*e+e*e*14);ctx.rotate(f.rot*e);ctx.translate(-f.cx,-f.cy);ctx.drawImage(f.cv,0,0);ctx.restore();}
    }else{
      ctx.drawImage(l.cv,0,0);

    }
    for(const c of l.crumbs){c.t+=dt;c.x+=c.vx*dt;c.y+=c.vy*dt;c.vy+=40*dt;ctx.save();ctx.globalAlpha=u*clamp(1-c.t/c.life,0,1);ctx.fillStyle=l.col;ctx.beginPath();ctx.ellipse(c.x,c.y,2.2,1.3,c.t*4,0,TAU);ctx.fill();ctx.restore();}
    l.crumbs=l.crumbs.filter(c=>c.t<c.life);ctx.restore();
  }
  function carePlus(q,x,y,count){
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    q.pluses??=[];const at=performance.now();for(let i=0;i<count;i++)q.pluses.push({x:x+rr(-.28,.28),y:y+rr(-.22,.22),vx:rr(-.14,.14),vy:rr(.28,.65),r:rr(.018,.035),at:at+rr(0,110),life:rr(550,950)});
  }
  function drawCarePlus(q){
    if(!q?.pluses?.length)return;const now=performance.now(),{center,radius}=careCircle(q),g=ctx;g.save();g.setTransform(DPR,0,0,DPR,0,0);
    for(const p of q.pluses){const u=(now-p.at)/p.life;if(u<0||u>=1)continue;const r=p.r*radius*(1-u*.4),x=center.x+(p.x+p.vx*u)*radius,y=center.y+(p.y-p.vy*u)*radius;g.globalAlpha=Math.min(1,u*7)*(1-u);g.fillStyle='#f8e6ad';g.fillRect(x-r,y-r*.19,r*2,r*.38);g.fillRect(x-r*.19,y-r,r*.38,r*2);}
    g.restore();q.pluses=q.pluses.filter(p=>now-p.at<p.life);
  }
  function drawClean(dt){MF_ORDEM.desenhar(dt);if(!cleaning)return;ctx.save();try{drawCleanBody(dt);drawCarePlus(cleaning);drawCareCursor(cleaning);}finally{ctx.restore();}}
  function drawCareCursor(q){
    if(!q||q.finishAt||!q.ready||!(q.kind==='clean'||q.kind==='royalClean'||q.nursery&&!q.nursery.feeding||q.wash))return;
    const w=q.pointer!==null?q.last:q.hover;if(!w)return;
    const p=toScreen(w.x,w.y),r=q.kind==='clean'||q.kind==='royalClean'?cleanBrush()*scale():q.wash?washBrush()*scale():careCircle(q).radius*.23;
    const g=ctx;g.save();g.setTransform(DPR,0,0,DPR,0,0);g.beginPath();g.arc(p.x,p.y,r,0,TAU);g.fillStyle='rgba(252,234,179,.075)';g.fill();g.strokeStyle='rgba(255,240,198,.9)';g.lineWidth=1.6;g.setLineDash([5,4]);g.stroke();g.restore();
  }
  let rotSmokeSprite=null;
  function rotSmokeArt(){
    if(rotSmokeSprite)return rotSmokeSprite;
    const cv=makeCanvas(72,72),g=cv.getContext('2d');
    // Nuvem de vapor sem linhas nem contorno, com bordas difusas.
    for(const [x,y,r] of [[36,36,25],[24,40,17],[46,29,18],[42,46,18],[29,24,14]]){
      const grad=g.createRadialGradient(x,y,1,x,y,r);grad.addColorStop(0,'rgba(148,182,84,.54)');grad.addColorStop(.48,'rgba(126,159,64,.30)');grad.addColorStop(1,'rgba(105,139,53,0)');g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);
    }rotSmokeSprite=cv;return cv;
  }
  function drawRotSmell(g,p,sc,now){
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,seed=p.smellSeed||0,k=clamp(30/sc,4,13),art=rotSmokeArt();
    g.save();g.translate(p.x,p.y);
    for(let j=0;j<5;j++){
      const u=reduced?(j+.5)/5:(now/1850+j/5+hash1(seed))%1;
      const x=Math.sin(u*3.8+seed+j*.8)*k*.23,y=-k*(.22+u*1.65),r=k*(.46+u*.56);
      g.globalAlpha=Math.sin(u*Math.PI)*.82;g.drawImage(art,x-r,y-r,r*2,r*2);
    }g.restore();
  }
  function drawCleanBody(dt){
    const q=cleaning;if(!q)return;
    if(q.kind==='cut'&&q.action.kind==='plantLeaf'&&!q.finishAt){const live=cutTargets(q.action);if(live.length)live.forEach((p,i)=>Object.assign(q.targets[i],p));}
    const sc=scale(),now=performance.now(),{center,radius}=careCircle(q);
    if(q.transport){drawTransport(q,center,radius);return;}
    if(q.groom){const g=ctx,a=q.action.ref,type=a.caste==='queen'?'queen':a.caste==='sol'?'soldier':a.caste==='ica'?'alate':a.caste==='bitu'?'bitu':'worker';g.save();g.setTransform(DPR,0,0,DPR,0,0);if(q.kind==='royalGroom'){const mask=g.createRadialGradient(center.x,center.y,radius*.62,center.x,center.y,radius*1.18);mask.addColorStop(0,'rgba(30,18,10,0)');mask.addColorStop(1,'rgba(30,18,10,.62)');g.fillStyle=mask;g.fillRect(0,0,SW,SH);}drawCareSoil(q,g,center,radius);g.translate(center.x,center.y);g.scale(radius,radius);g.save();const z=type==='queen'?.065:type==='alate'?.045:type==='bitu'?.055:type==='soldier'?.06:.075;g.scale(z,z);antModel(g,type,0,0,false,null,now/1000,{wings:a.wings,tap:true});g.restore();for(const p of q.groom.spots)if(!p.done){for(let k=0;k<8;k++){g.fillStyle=['#c9ab70','#ac8453','#e2c496'][k%3];g.beginPath();g.ellipse(p.x+(hash1(k*13+p.x*19)-.5)*.125,p.y+(hash1(k*17+p.x*29)-.5)*.10,.016+k*.002,.013+k*.001,k*.6,0,TAU);g.fill();}}g.restore();return;}
    ctx.save();ctx.setTransform(DPR,0,0,DPR,0,0);const shade=(q.lens?.stem?0:q.wash?.72:q.kind==='gardenCut'?.65:q.kind==='royalClean'?.40:.16)*clamp((now-q.at)/200,0,1),mask=ctx.createRadialGradient(center.x,center.y,radius*(q.wash?.76:.91),center.x,center.y,radius*1.07),tone=q.wash?'19,14,11':'62,45,29';mask.addColorStop(0,'rgba('+tone+',0)');mask.addColorStop(1,'rgba('+tone+','+shade+')');ctx.fillStyle=mask;ctx.fillRect(0,0,SW,SH);ctx.restore();
    if(q.wash){drawWash(q,center,radius);return;}
    if(q.lens){drawGardenLens(q,dt,center,radius);return;}
    if(q.match){drawMatch(q,center,radius);return;}
    if(q.nursery&&!q.newborn){drawNursery(q,center,radius);return;}
    ctx.save();ctx.setTransform(DPR*sc,0,0,DPR*sc,DPR*(SW/2-cam.x*sc),DPR*(SH/2-cam.y*sc));
    for(const p of q.targets){
      const fade=p.done?clamp(1-(now-p.doneAt)/380,0,1):1;if(!fade)continue;
      if(q.kind==='clean'||q.kind==='royalClean'){ctx.save();ctx.globalAlpha=fade;ctx.translate(p.x,p.y);const z=q.kind==='royalClean'?Math.max(p.artScale||.14,.43/Math.max(.2,sc)):p.artScale||.105;ctx.scale(z*fade,z*fade);drawJunkArt(ctx);ctx.restore();if(!p.done)drawRotSmell(ctx,p,sc,now);}
      else if(['water','dry','hydrate'].includes(q.kind)&&!p.done){const x=q.grab===p&&q.last?q.last.x:p.x,y=q.grab===p&&q.last?q.last.y:p.y;ctx.save();ctx.translate(x,y);ctx.fillStyle='#9bd4e3';const r=Math.max(1.8,8/sc);ctx.beginPath();ctx.moveTo(0,-r*1.7);ctx.bezierCurveTo(r*.4,-r*.65,r*1.1,0,r, r*.55);ctx.bezierCurveTo(r*.7,r*1.6,-r*.7,r*1.6,-r,r*.55);ctx.bezierCurveTo(-r*1.1,0,-r*.4,-r*.65,0,-r*1.7);ctx.fill();ctx.restore();}
      if(q.kind!=='clean'&&q.kind!=='royalClean'&&p.done&&fade>.05&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const u=1-fade;ctx.save();ctx.globalAlpha=fade*.75;ctx.strokeStyle=['water','dry','hydrate'].includes(q.kind)?'#a9dfec':'#e3c98e';ctx.lineWidth=1.5/sc;ctx.beginPath();ctx.arc(p.x,p.y,(9+u*16)/sc,0,TAU);ctx.stroke();ctx.restore();}
      if(q.kind!=='clean'&&q.kind!=='royalClean'&&!p.done&&q.grab!==p){
        const r=q.kind==='clean'?Math.max(4,14/sc):q.kind==='brood'?Math.max(1.4,10/sc):Math.max(1.7,12/sc);
        if(q.kind==='brood'||q.kind==='garden'||['water','dry','hydrate'].includes(q.kind)){
          ctx.save();ctx.beginPath();ctx.arc(p.x,p.y,r,0,TAU);ctx.strokeStyle=['water','dry','hydrate'].includes(q.kind)?'#69a9bc':'#c1965a';ctx.lineWidth=1.6/sc;ctx.setLineDash([4/sc,3/sc]);ctx.stroke();ctx.restore();
        }else drawSelectionRing(ctx,p.x,p.y,r,sc,.9);
      }
    }
    for(const p of q.particles){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=28*dt;ctx.save();ctx.globalAlpha=clamp(p.life*2,0,1);ctx.fillStyle=q.kind==='water'?'#b7e9ec':q.kind==='cut'||q.kind==='garden'?'#b5cb79':'#e3c69c';ellipse(ctx,p.x,p.y,.6,.4);ctx.fill();ctx.restore();}
    q.particles=q.particles.filter(p=>p.life>0);
    if(q.newborn){const a=q.newborn,u=clamp((now-q.bornAt)/900,0,1);ctx.save();ctx.globalAlpha=1-u;drawBroodShape(ctx,'pupa',a.x,a.y,1.15,S.t,false);ctx.globalAlpha=u;drawAnt(ctx,a.x,a.y,a.h,antDrawScale(a,a.caste==='sol'?'soldier':'worker')*(.65+.35*u),S.t*12,true,null,a.caste==='sol'?'soldier':'worker',S.t,{});ctx.restore();}ctx.restore();
  }
  function tips(){
    MF_ORDEM.vigiar();
    if(isObservationMode())return;
    if(S.mode!=='play'||S.paused||!$('modal').hidden)return;
    moistureNotice();if(colony.alarm>0)return;cleanNotice();
    if(colony.starveT>0||colony.time<(colony.manualTipAt||0))return;
    if(!Array.isArray(colony.manualTips))colony.manualTips=[];
    const opts=[
      ['cut','<b>Corte de folhas</b>Toque em uma folha sem animais para ajudar a cortá-la.','leaf',()=>plants.some(p=>p.leaves.some(L=>ECO.cuttableLeaf(p,L)))],
      ['brood','<b>Cuidados no berçário</b>Toque em um ovo, uma larva ou uma pupa.','egg',()=>brood.some(b=>!b.dead&&!b.carried)],
      ['garden','<b>Cuidado com o jardim</b>Toque no fungo. Se houver folhas, você pode picá-las.','fungus',()=>colony.leafCulture?.some(validBatch)||world.stats.gardenCells.some(fungusCareSite)]
    ];
    const tip=opts.find(([id,,,test])=>!colony.manualTips.includes(id)&&test());
    if(tip){colony.manualTips.push(tip[0]);colony.manualTipAt=colony.time+DAY*.75;toast(tip[1],'',7,null,tip[2]);saveSoon();}
    else colony.manualTipAt=colony.time+DAY*.25;
  }
  return {action,open,record,tips,royalOpportunity,royalOpportunityStep,waterAt,humidityAction,hydrationAction,moistureNotice,waterEventAction,leafPile,colorBit,complete,canCutGarden,wetPool,drainPool,startClean,stopClean,recoverCare,cleanCamera,drawClean,drawWashWater,cleanPointer,cleanMarker,lensSource:()=>cleaning?.lens&&!cleaning.applied&&cleaning.action.kind!=='stockCut'?cleaning.action.ref:null,stockLensSource:()=>cleaning?.lens&&!cleaning.applied&&cleaning.action.kind==='stockCut'?cleaning.action.ref:null,isEmerging:a=>cleaning?.newborn===a,prepararCena,encerrarCena,isCleaning:()=>!!cleaning||MF_ORDEM.ativo()};
})();
