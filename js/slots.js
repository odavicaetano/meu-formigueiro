'use strict';
// ============================================================
//  ESPAÇOS DE FORMIGUEIRO (3 por jogador)
//  Sempre grava no aparelho na hora; com conta, envia para a nuvem
//  logo em seguida (poucos segundos depois de cada ação).
// ============================================================
const SLOTS = (() => {
  const N = 3, GUEST = 'convidado';
  const owner = () => (CLOUD.enabled && CLOUD.loggedIn ? CLOUD.userId : GUEST);
  const key = (o, s) => `mf-espaco-${o}-${s}`;
  let current = null;       // espaço em jogo
  let cloudMeta = {}, metaOwner = null;       // slot -> {name, day, ants, t}
  let pushTimer = null, pushing = false, pending = false, lastPushT = 0, status = 'ok';
  const listeners = [];

  // Saves estruturados no IndexedDB, cache em memória e fallback compatível.
  const records=new Map(),writes=new Map(),failed=new Set(),legacy=new Set();
  let db=null,readyDone=false;
  function legacyRead(k){try{return JSON.parse(localStorage.getItem(k));}catch{return null;}}
  const marker=k=>'mf-idb-meta-'+k;
  function mark(k,v){try{localStorage.setItem(marker(k),JSON.stringify({name:v.name,t:v.t,day:v.day,ants:v.ants,observationMode:observationFlag(v)}));}catch{}}
  function legacyWrite(k,v){localStorage.setItem(k,JSON.stringify(v));legacy.add(k);}
  function openDB(){return new Promise(resolve=>{
    if(typeof indexedDB==='undefined'){resolve(null);return;}
    let done=false;const finish=v=>{if(done){v?.close();return;}done=true;clearTimeout(timer);resolve(v);};
    const timer=setTimeout(()=>finish(null),2500);
    try{const q=indexedDB.open('meu-formigueiro-saves',1);
      q.onupgradeneeded=()=>{if(!q.result.objectStoreNames.contains('slots'))q.result.createObjectStore('slots');};
      q.onsuccess=()=>finish(q.result);q.onerror=q.onblocked=()=>finish(null);
    }catch{finish(null);}
  });}
  function tx(mode,fn){return new Promise((resolve,reject)=>{
    if(!db){reject(Error('IndexedDB indisponível'));return;}
    try{const t=db.transaction('slots',mode),q=fn(t.objectStore('slots'));t.oncomplete=()=>resolve(q?.result);t.onerror=t.onabort=()=>reject(t.error||Error('Falha na gravação'));}catch(e){reject(e);}
  });}
  function readLocal(o,s){
    const k=key(o,s);if(!records.has(k)){const v=legacyRead(k);if(v)legacy.add(k);const m=!db?legacyRead(marker(k)):null;records.set(k,m&&(!v||m.t>v.t)?{...m,unavailable:true}:v);}return records.get(k)||null;
  }
  function writeLocal(o,s,rec){
    const k=key(o,s),v={...rec};records.set(k,v);
    const work=(async()=>{
      try{await tx('readwrite',store=>store.put(v,k));
        if(records.get(k)===v)mark(k,v);
        if(records.get(k)===v&&legacy.has(k)){try{localStorage.removeItem(k);legacy.delete(k);}catch{}}
      }catch{
        if(records.get(k)!==v)return true;
        try{legacyWrite(k,v);}catch{failed.add(k);return false;}
      }
      if(records.get(k)===v)failed.delete(k);return true;
    })();
    writes.set(k,work);work.finally(()=>{if(writes.get(k)===work)writes.delete(k);});return work;
  }
  async function flushLocal(o=owner()){
    await Promise.all([...writes].filter(([k])=>k.startsWith('mf-espaco-'+o+'-')).map(([,p])=>p));
    if([...failed].some(k=>k.startsWith('mf-espaco-'+o+'-')))throw Error('Não foi possível salvar aqui. Exporte uma cópia antes de sair.');
  }
  function emergencyLocal(){for(const [k,v] of records)if(v?.data&&(writes.has(k)||failed.has(k)))try{legacyWrite(k,v);failed.delete(k);}catch{}}
  async function hydrate(){
    db=await openDB();
    if(db){db.onversionchange=()=>{db?.close();db=null;};
      try{const entries=await new Promise((resolve,reject)=>{
        const t=db.transaction('slots','readonly'),q=t.objectStore('slots').openCursor(),out=[];
        q.onsuccess=()=>{const c=q.result;if(c){out.push([c.key,c.value]);c.continue();}};
        t.oncomplete=()=>resolve(out);t.onerror=t.onabort=()=>reject(t.error);
      });
      for(const [k,v] of entries){
        const old=legacyRead(k);
        if(old&&(old.t||0)>=(v?.t||0)){records.set(k,old);legacy.add(k);}
        else{records.set(k,v);mark(k,v);if(old)try{localStorage.removeItem(k);}catch{}}
      }}catch{db?.close();db=null;}
    }
    try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(!/^mf-espaco-.+-[1-3]$/.test(k||'')||records.has(k))continue;const v=legacyRead(k);if(v){const m=!db?legacyRead(marker(k)):null;records.set(k,m&&m.t>v.t?{...m,unavailable:true}:v);legacy.add(k);}}}catch{}
    await migrateLegacy();
    if(db){const tasks=[];for(const k of legacy){const m=/^mf-espaco-(.+)-([1-3])$/.exec(k),v=records.get(k);if(m&&v)tasks.push(writeLocal(m[1],+m[2],v));}await Promise.all(tasks);}
    readyDone=true;
  }
  // Em uma visita, os saves deste aparelho nem são abertos. Só acordam se o convite falhar e o menu aparecer.
  let acordar;
  const ready=new Promise(resolve=>{let feito=false;acordar=()=>{if(feito)return;feito=true;resolve(hydrate().catch(()=>{readyDone=true;}));};});
  if(!new URLSearchParams(location.search).has('visitar'))acordar();
  const renameKey=(o,s)=>key(o,s)+'-pending-name';
  function pendingName(o,s){try{return JSON.parse(localStorage.getItem(renameKey(o,s)));}catch{return null;}}
  function metadata(o=owner()){if(metaOwner!==o){cloudMeta={};metaOwner=o;}return cloudMeta;}
  function resolvedName(o,s,L,C){return pendingName(o,s)?.name||C?.name||L?.name||'Formigueiro '+s;}
  function updateLocalName(o,s,name){
    const L=readLocal(o,s);if(L&&!L.unavailable&&L.name!==name){writeLocal(o,s,{...L,name});}
  }
  const nameRequests=new Map();
  async function syncName(o,s){
    if(o===GUEST||o!==owner())return false;
    const k=renameKey(o,s);
    if(nameRequests.has(k))return nameRequests.get(k);
    const work=(async()=>{
      while(o===owner()){
        const p=pendingName(o,s);if(!p)return true;
        try{
          if(!await CLOUD.renameSlot(s,p.name)){setStatus('offline');return false;}
          if(o!==owner())return false;
          const latest=pendingName(o,s);
          if(latest?.id!==p.id)continue;
          localStorage.removeItem(k);
          const C=metadata(o)[s];if(C)C.name=p.name;
          updateLocalName(o,s,p.name);
        }catch(e){if(o===owner())setStatus('offline');return false;}
      }
      return false;
    })();
    nameRequests.set(k,work);
    try{return await work;}finally{nameRequests.delete(k);}
  }
  async function dropLocal(o,s){
    const k=key(o,s);await writes.get(k);
    if(db)await tx('readwrite',store=>store.delete(k));
    else if(legacyRead(marker(k)))throw Error('Os jogos salvos não estão disponíveis. Tente de novo antes de excluir.');
    else if(typeof indexedDB!=='undefined'&&!legacy.has(k)&&records.get(k))throw Error('Os jogos salvos não estão disponíveis. Tente de novo.');
    localStorage.removeItem(k);localStorage.removeItem(marker(k));localStorage.removeItem(renameKey(o,s));records.delete(k);legacy.delete(k);failed.delete(k);
  }
  async function purgeOwner(o){await ready;for(let s=1;s<=N;s++)await dropLocal(o,s);}
  function setStatus(st) { status = st; listeners.forEach(f => f(st)); }
  function observationFlag(rec){
    if(typeof rec?.observationMode==='boolean')return rec.observationMode;
    if(!rec?.data)return undefined;
    try{return JSON.parse(rec.data).colony?.observationMode===true;}catch{return undefined;}
  }
  function metaOf(str) {
    try { const p = JSON.parse(str); return { day: Math.floor((p.colony.time || 0) / 180) + 1, ants: p.ants.length, observationMode:p.colony?.observationMode===true }; } catch (e) { return { day: 1, ants: 0, observationMode:false }; }
  }

  // save antigo (um só) vira o espaço 1 de quem estiver neste aparelho
  async function migrateLegacy() {
    const old = localStorage.getItem('meu-formigueiro-v4');
    if (!old) return;
    const o = owner();
    if(!readLocal(o,1)){if(!await writeLocal(o,1,{name:'Meu formigueiro',t:JSON.parse(old).t||Date.now(),...metaOf(old),data:old,dirty:o!==GUEST}))return;}
    localStorage.removeItem('meu-formigueiro-v4');
    localStorage.removeItem('meu-formigueiro-dono');
  }

  async function refresh() {
    await ready;
    const o=owner();metadata(o);
    if(o===GUEST)return;
    try {
      const rows=await CLOUD.listSlots();if(o!==owner())return;
      cloudMeta={};for(const m of rows){cloudMeta[m.slot]=m;updateLocalName(o,m.slot,resolvedName(o,m.slot,readLocal(o,m.slot),m));}
      setStatus('ok');
    }catch(e){if(o===owner())setStatus('offline');}
  }
  function list() {
    const o = owner(), out = [];metadata(o);
    for (let s = 1; s <= N; s++) {
      const L = readLocal(o, s), C = cloudMeta[s];
      const best = C && (!L || C.t > L.t) ? C : L;
      out.push(best ? { slot: s, name: resolvedName(o,s,L,C), day: best.day, ants: best.ants, t: best.t, cloud: !!C, observationMode:observationFlag(best) } : { slot: s, empty: true });
    }
    return out;
  }
  async function load(s) {
    await ready;
    const o = owner(); let L = readLocal(o, s); const C = metadata(o)[s];
    if (C && (!L || (L.unavailable&&C.t>=L.t) || C.t > L.t) && CLOUD.loggedIn) {
      const r = await CLOUD.loadSlot(s);
      if(o!==owner())throw Error('A conta mudou.');if (r) { if(C)C.name=r.name;L = { name: resolvedName(o,s,L,{name:r.name}), t: r.t, ...metaOf(r.str), data: r.str }; if(C&&C.t===L.t)C.observationMode=L.observationMode;writeLocal(o, s, L); }
    }
    if(L?.unavailable)throw Error('Seus jogos estão indisponíveis. Reabra o jogo para recuperar o progresso.');
    if(L)updateLocalName(o,s,resolvedName(o,s,L,metadata(o)[s]));
    current = s;
    return L ? L.data : null;
  }
  async function peek(s) {
    await ready;
    const o = owner(); let L = readLocal(o, s); const C = metadata(o)[s];
    if (C && (!L || (L.unavailable&&C.t>=L.t) || C.t > L.t) && CLOUD.loggedIn) {
      try { const r = await CLOUD.loadSlot(s); if(o!==owner())return null;if (r) { if(C)C.name=r.name;L = { name: resolvedName(o,s,L,{name:r.name}), t: r.t, ...metaOf(r.str), data: r.str }; if(C&&C.t===L.t)C.observationMode=L.observationMode;writeLocal(o, s, L); } } catch (e) { }
    }
    return L && L.data ? { str: L.data, t: L.t } : null;
  }
  function begin(s, name) { const o = owner(); const L = readLocal(o, s) || {};if(L.unavailable)throw Error('Espaço ocupado. Reabra o jogo para recuperar seu progresso.');current=s; writeLocal(o, s, { ...L, name: name || L.name || `Formigueiro ${s}`, t: Date.now() }); }
  function nameOf(s = current) { const o=owner();return resolvedName(o,s,readLocal(o,s),metadata(o)[s]); }

  // grava agora no aparelho e agenda o envio para a nuvem
  function save(str,meta) {
    if (!current) return;
    const o = owner(), L = readLocal(o, current) || {};
    writeLocal(o,current,{name:resolvedName(o,current,L,metadata(o)[current]),t:Math.max(Date.now(),(L.t||0)+1),...(meta||metaOf(str)),data:str,dirty:true}).then(ok=>{if(!ok&&o===owner())setStatus('storage-error');});
    schedulePush();
  }
  function schedulePush(delay = 1500) {
    if (!(CLOUD.enabled && CLOUD.loggedIn)) return;
    pending = true;
    clearTimeout(pushTimer);
    const wait = Math.max(delay, 3000 - (Date.now() - lastPushT));
    pushTimer = setTimeout(() => pushNow().catch(()=>setStatus('storage-error')), wait);
  }
  async function pushNow(keepalive = false) {
    if(!keepalive)await flushLocal();
    if (!(CLOUD.enabled && CLOUD.loggedIn) || !current || pushing) return;
    const o = owner(), slot=current,L = readLocal(o, slot);metadata(o);
    if (!L || !L.data || !L.dirty) { pending = false; if(pendingName(o,slot))await syncName(o,slot);return; }
    pushing = true; pending = false; lastPushT = Date.now(); setStatus('saving');
    try {
      const remoteName=await CLOUD.saveSlot(slot,resolvedName(o,slot,L,cloudMeta[slot]),L.data,{day:L.day,ants:L.ants},L.t,keepalive);
      if(o===owner()){
        const now=readLocal(o,slot),name=remoteName??L.name;
        cloudMeta[slot]={slot,name,day:L.day,ants:L.ants,t:L.t,observationMode:observationFlag(L)};
        if(now&&now.t===L.t){now.dirty=false;now.name=resolvedName(o,slot,now,cloudMeta[slot]);writeLocal(o,slot,now);}
        setStatus('ok');if(pendingName(o,slot)&&!await syncName(o,slot))pending=true;
      }
    } catch (e) { setStatus('offline'); pending = true; }
    pushing = false;
    if (pending) schedulePush(5000);
  }
  async function rename(s, name) {
    name = String(name || '').trim().slice(0, 24) || `Formigueiro ${s}`;
    const o=owner(),L=readLocal(o,s);metadata(o);
    if(o!==GUEST)localStorage.setItem(renameKey(o,s),JSON.stringify({name,id:Date.now()+'-'+Math.random()}));
    if(L?.unavailable)throw Error('Armazenamento indisponível. Reabra o jogo antes de renomear.');
    if(L&&!await writeLocal(o,s,{...L,name}))throw Error('Não foi possível salvar o nome.');
    if(o===GUEST)return true;
    const ok=await syncName(o,s);
    if(!ok)scheduleNameRetry();
    return ok;
  }
  async function remove(s) {
    await ready;metadata();await dropLocal(owner(),s);
    if (cloudMeta[s]) { await CLOUD.deleteSlot(s); delete cloudMeta[s]; }
    if (current === s) current = null;
  }
  // ao criar conta: leva os formigueiros jogados sem conta
  async function adoptGuest() {
    await ready;const o = owner(); if (o === GUEST) return 0;
    await flushLocal(GUEST);
    let n = 0;
    for (let s = 1; s <= N; s++) {
      const G = readLocal(GUEST, s); if (!G || !G.data || readLocal(o, s)) continue;
      if(!await writeLocal(o,s,{...G,dirty:true}))continue;
      await dropLocal(GUEST,s);
      try { await CLOUD.saveSlot(s, G.name, G.data, { day: G.day, ants: G.ants }, G.t); const r = readLocal(o,s);if(r&&r.t===G.t)writeLocal(o,s,{...r,dirty:false}); } catch (e) { }
      n++;
    }
    return n;
  }
  // envia espaços que ficaram pendentes (ex.: jogou sem internet)
  async function flushDirty() {
    if (!(CLOUD.enabled && CLOUD.loggedIn)) return;
    const o=owner();metadata(o);
    for(let slot=1;slot<=N;slot++){
      if(o!==owner())return;
      const L=readLocal(o,slot),C=cloudMeta[slot];
      if(L?.dirty&&L.data&&(!C||C.t<=L.t)){
        try{
          const name=await CLOUD.saveSlot(slot,resolvedName(o,slot,L,C),L.data,{day:L.day,ants:L.ants},L.t);
          if(o!==owner())return;
          cloudMeta[slot]={slot,name:name??L.name,day:L.day,ants:L.ants,t:L.t,observationMode:observationFlag(L)};
          const now=readLocal(o,slot);
          if(now&&now.t===L.t){now.dirty=false;now.name=resolvedName(o,slot,now,cloudMeta[slot]);writeLocal(o,slot,now);}
        }catch(e){setStatus('offline');}
      }
      if(pendingName(o,slot))await syncName(o,slot);
    }
    if(Array.from({length:N},(_,i)=>pendingName(o,i+1)).some(Boolean))scheduleNameRetry();
  }
  let nameRetry=null;
  function scheduleNameRetry(){
    clearTimeout(nameRetry);
    if(owner()===GUEST)return;
    nameRetry=setTimeout(async()=>{
      const o=owner();if(o===GUEST)return;
      await refresh();
      if(o!==owner())return;
      for(let slot=1;slot<=N;slot++)if(pendingName(o,slot))await syncName(o,slot);
      if(Array.from({length:N},(_,i)=>pendingName(o,i+1)).some(Boolean))scheduleNameRetry();
    },15000);
  }
  if(typeof addEventListener==='function')addEventListener('online',()=>{refresh().then(flushDirty).catch(()=>setStatus('storage-error'));});
  // Backups portáteis: somente dados do jogo, sem credenciais da conta.
  async function exportBackup(s, fresh) {
    const o = owner();
    if (CLOUD.enabled && CLOUD.loggedIn) await refresh();
    if (o !== owner()) throw Error('A conta mudou. Abra o menu novamente.');
    const info = list().find(x => x.slot === s);
    if (!info || info.empty) throw Error('Não há formigueiro nesse espaço.');
    const rec = fresh ? {str:fresh,t:Date.now()} : await peek(s);
    if (o !== owner()) throw Error('A conta mudou. Abra o menu novamente.');
    if (!rec || (!fresh && rec.t < info.t)) throw Error('Não foi possível baixar a última partida. Confira a conexão e tente de novo.');
    return {format:'meu-formigueiro-save',version:1,name:info.name,exportedAt:new Date().toISOString(),data:JSON.parse(rec.str)};
  }
  // dados do ecossistema: o que não tiver o formato esperado é descartado (nunca inventado)
  function sanitizeEco(p, w, n) {
    const num = x => typeof x === 'number' && Number.isFinite(x), c = p.colony;
    const plain = o => o && typeof o === 'object' && !Array.isArray(o);
    if (c.stats != null) {
      if (!plain(c.stats)) delete c.stats;
      else {
        const s = {}, keys = ['repelled','raids','plantsPlanted','events','obstacles','recoveries','rescued','generations','sprouts','broodLost','peakPop','genBase','since','leafDelivered','petalDelivered','morselDelivered','farDelivered','edgeLeft','edgeRight','larvaFeeds','broodRescued','wasteDelivered','infectionRecovered','droughtSurvived','gardenStable','gardenStableBest','aphidsEaten','aphidControlled','ladyPeak','hopperRepelled','hopperFalls','hopperDefeated','fragmentDelivered','seedDelivered','ladyAttractions','butterflyColors','butterflyCycles','butterflyHatches','butterflyPupae','butterflyBorn','butterflyPollination','royalEggs','royalCareVisits','royalRescues','leafHitchhikes','sentinelVisits','sapDrinks','leafProcessed','restVisits','offlineAttackLosses','offlineAttacks'];
        for (const k of keys) if (num(c.stats[k]) && c.stats[k] >= 0) s[k] = c.stats[k];
        s.deathsBy = {};
        if (plain(c.stats.deathsBy)) for (const [k, v] of Object.entries(c.stats.deathsBy)) if (/^[a-zà-ú-]{1,20}$/i.test(k) && num(v) && v >= 0) s.deathsBy[k] = v;
        c.stats = s;
      }
    }
    if (c.cd != null) { if (!plain(c.cd)) delete c.cd; else { const cd = {}; for (const [k, v] of Object.entries(c.cd)) if (/^[a-z]{1,20}$/.test(k) && num(v)) cd[k] = v; c.cd = cd; } }
    if (c.popHist != null && !(Array.isArray(c.popHist) && c.popHist.length <= 400 && c.popHist.every(r => Array.isArray(r) && r.length <= 3 && r.every(num)))) delete c.popHist;
    if (c.log != null && !(Array.isArray(c.log) && c.log.length <= 100 && c.log.every(r => Array.isArray(r) && num(r[0]) && typeof r[1] === 'string' && r[1].length <= 200))) delete c.log;
    if (c.isolated != null && !(Array.isArray(c.isolated) && c.isolated.length <= 400 && c.isolated.every(num))) delete c.isolated;
    if (c.sprouts != null && !(Array.isArray(c.sprouts) && c.sprouts.length <= 40 && c.sprouts.every(s => plain(s) && num(s.x) && num(s.at)))) delete c.sprouts;
    if (p.eco == null) return;
    const e = p.eco, rows = (k, max, ok) => !(k in e) || (Array.isArray(e[k]) && e[k].length <= max && e[k].every(r => Array.isArray(r) && ok(r)));
    const cellsOk = a => Array.isArray(a) && a.length <= 80 && a.every(i => Number.isInteger(i) && i >= 0 && i < n);
    const valid = plain(e)
      && rows('worms', 4, r => (r.length===6||r.length===8) && num(r[0]) && num(r[1]) && num(r[2]) && num(r[3]) && ['roam', 'leave'].includes(r[4]) && r.slice(5).every(num))
      && rows('hoppers', 6, r => ['grilo', 'gafanhoto'].includes(r[0]) && num(r[1]) && num(r[2]))
      && rows('spiders', 2, r => r.every(num))
      && rows('branches', 4, r => num(r[0]) && num(r[1]) && num(r[2]) && num(r[3]) && cellsOk(r[4]) && r.slice(5).every(num))
      && rows('pits', 2, r => r.every(num))
      && rows('swarms', 2, r => r.every(num));
    // Novos dados opcionais: remove apenas o bloco inválido, não o ecossistema inteiro.
    if(plain(e)){
      if(!rows('plantEcology',40,r=>r.length===9&&Number.isInteger(r[0])&&r[0]>=0&&r[0]<w&&Array.isArray(r[1])&&r[1].length<=500&&r[1].every(v=>Number.isInteger(v)&&v>=0&&v<=5)&&r.slice(2).every(num)))delete e.plantEcology;
      if(!rows('butterflies',4,r=>(r.length===6||r.length===8)&&r.every(num)&&r[0]>=0&&r[0]<=w*8&&r[2]>0&&Number.isInteger(r[3])&&r[3]>=0&&r[3]<6&&r[4]>=.88&&r[4]<=1.12))delete e.butterflies;
      if(!rows('butterflyBrood',6,r=>r.length===7&&Number.isInteger(r[0])&&r[0]>=0&&r[0]<w&&Number.isInteger(r[1])&&r[1]>=0&&['egg','larva','pupa'].includes(r[2])&&r.slice(3).every(num)))delete e.butterflyBrood;
      if(!rows('spiderTraps',4,r=>r.length===4&&Number.isInteger(r[0])&&r[0]>=0&&r[0]<w&&typeof r[1]==='string'&&r[1].length<=120&&num(r[2])&&r[2]>=0&&r[2]<=13&&num(r[3])&&r[3]>=0&&r[3]<=6))delete e.spiderTraps;
      if(!rows('ladybugs',3,r=>r.length===3&&r.every(num)&&Number.isInteger(r[0])&&r[0]>=0&&r[0]<w&&Number.isInteger(r[1])&&r[1]>=0&&r[2]>=0))delete e.ladybugs;
    }
    if (!valid) delete p.eco;
  }
  function parseBackup(raw) {
    let obj; try { obj = JSON.parse(raw); } catch { throw Error('Não foi possível ler a partida.'); }
    const wrapped = obj && obj.format === 'meu-formigueiro-save';
    if (wrapped && obj.version !== 1) throw Error('Esta versão do arquivo é incompatível.');
    const p = wrapped ? obj.data : obj;
    const fail = () => { throw Error('O arquivo é incompatível ou está danificado.'); };
    if (!p || p.v !== 4 || !Number.isFinite(p.seed) || !p.colony || !Number.isFinite(p.colony.time) || p.colony.time < 0) fail();
    const w = p.gw ?? 220, h = p.gh ?? 132, n = w*h;
    if (!((w===360 && h===180)||(w===220 && h===132))) fail();
    if(p.fungusScale!=null&&p.fungusScale!==20&&p.fungusScale!==255)fail();
    for (const [k,max] of [['cell',4],['room',4],['plan',1],['fungus',p.fungusScale===255?255:20],['junk',4]]) {
      if (k==='junk' && p[k]==null) continue;
      if (typeof p[k] !== 'string' || p[k].length > n*8) fail();
      let total=0;
      for (const run of p[k].split(',')) {
        if (!/^\d+(x[1-9]\d*)?$/.test(run)) fail();
        const [v,count='1']=run.split('x');
        if (+v>max || !Number.isSafeInteger(+count)) fail();
        total+=+count; if(total>n) fail();
      }
      if(total!==n) fail();
    }
    const validCell = i => Number.isInteger(i) && i>=0 && i<n;
    const finite = x => typeof x==='number' && Number.isFinite(x);
    if (!Array.isArray(p.ants)||p.ants.length>MAX_ANTS||!p.ants.every(a=>Array.isArray(a)&&['min','med','sol','queen'].includes(a[0])&&['forage','dig','garden','nurse','guard','queen','idle'].includes(a[1])&&finite(a[2])&&finite(a[3])&&typeof a[4]==='string'&&validCell(a[5]))) fail();
    if (!Array.isArray(p.brood)||p.brood.length>MAX_ANTS||!p.brood.every(b=>Array.isArray(b)&&['egg','larva','pupa'].includes(b[0])&&validCell(b[1])&&finite(b[2])&&finite(b[3]))) fail();
    if (!Array.isArray(p.plants)||p.plants.length>100||!p.plants.every(a=>Array.isArray(a)&&Number.isInteger(a[0])&&a[0]>=0&&a[0]<w&&['arbusto','flor','capim','muda'].includes(a[1])&&finite(a[2])&&finite(a[3])&&Array.isArray(a[4])&&a[4].every(finite))) fail();
    if (p.treasure!=null && (!Array.isArray(p.treasure)||!p.treasure.every(validCell))) fail();
    if (p.piles!=null && (!Array.isArray(p.piles)||!p.piles.every(a=>Array.isArray(a)&&Number.isInteger(a[0])&&a[0]>=0&&a[0]<w&&finite(a[1])))) fail();
    if (p.carc!=null && (!Array.isArray(p.carc)||!p.carc.every(a=>Array.isArray(a)&&Number.isInteger(a[0])&&a[0]>=0&&a[0]<w&&['gafanhoto','borboleta','grilo'].includes(a[1])&&finite(a[2])&&finite(a[3])&&a[3]>0))) fail();
    if (p.infect!=null) {
      if (typeof p.infect !== 'string' || p.infect.length > n*8) fail();
      let total=0;
      for (const run of p.infect.split(',')) { if (!/^\d+(x[1-9]\d*)?$/.test(run)) fail(); const [v,count='1']=run.split('x'); if (+v>255 || !Number.isSafeInteger(+count)) fail(); total+=+count; if(total>n) fail(); }
      if (total!==n) fail();
    }
    sanitizeEco(p, w, n);
    p.colony.observationMode=p.colony.observationMode===true;
    for(const k of ['found','goalsDone']) if(p.colony[k]!=null&&(!Array.isArray(p.colony[k])||!p.colony[k].every(x=>typeof x==='string'))) fail();
    if(p.colony.weights && !['forage','dig','garden','nurse'].every(k=>finite(p.colony.weights[k])&&p.colony.weights[k]>=0&&p.colony.weights[k]<=4)) fail();
    // Nunca importar campos que possam alterar o protótipo ou inserir credenciais.
    delete p.colony.__proto__; delete p.colony.constructor; delete p.colony.prototype;
    if(p.reproductives!=null&&(!Array.isArray(p.reproductives)||p.reproductives.length>18||!p.reproductives.every(r=>Array.isArray(r)&&['M','F'].includes(r[0])&&typeof r[1]==='string'&&r[1].length<=120&&validCell(r[2])&&finite(r[3])&&finite(r[4])&&['pupa','emerging','maturing','ready','departing','flying'].includes(r[5])&&finite(r[6]))))delete p.reproductives;
    p.colony.raid=null;
    if(!finite(p.offlineSince))delete p.offlineSince;else p.offlineSince=Date.now(); // restauração manual não pune o tempo de armazenamento do backup
    if(!p.raidState||!['total','toSpawn','side'].every(k=>finite(p.raidState[k])))delete p.raidState;
    if(!Array.isArray(p.invaders)||p.invaders.length>200||!p.invaders.every(r=>Array.isArray(r)&&validCell(r[0])&&finite(r[1])&&['in','flee'].includes(r[2])))delete p.invaders;
    const name=String(wrapped ? obj.name || 'Formigueiro importado' : 'Formigueiro importado').trim().slice(0,24)||'Formigueiro importado';
    return {name,str:JSON.stringify(p),...metaOf(JSON.stringify(p))};
  }
  async function importBackup(s, raw, replaceExpected = null, active = false) {
    const rec=parseBackup(raw), o=owner();
    if (!Number.isInteger(s)||s<1||s>N) throw Error('Escolha um espaço válido.');
    if (CLOUD.enabled && CLOUD.loggedIn) {
      await refresh();
      if(status==='offline') throw Error('Conecte-se à internet para conferir a cópia na nuvem antes de importar.');
    }
    if(o!==owner()) throw Error('A conta mudou. Abra o menu novamente.');
    if(typeof S!=='undefined'&&S.mode==='play' && !(active && s===current && S.restoreBusy && replaceExpected!==null)) throw Error('Não foi possível restaurar a partida atual.');
    if(pushing) throw Error('Sincronização em andamento. Tente de novo em instantes.');
    const info=list().find(x=>x.slot===s), occupied=!!info&&!info.empty;
    if(replaceExpected!==null) {
      if(!occupied || info.t!==replaceExpected) throw Error('A partida mudou. Feche e abra a importação para conferir.');
    } else if(occupied) throw Error('Espaço ocupado. Escolha um espaço vazio.');
    // Uma restauração mantém o nome do formigueiro de destino e atualiza sua data.
    const record={name:occupied?info.name:rec.name,t:Math.max(Date.now(),(info?.t||0)+1),day:rec.day,ants:rec.ants,observationMode:rec.observationMode===true,data:rec.str,dirty:o!==GUEST};
    // Não usar writeLocal aqui: é necessário informar caso falhe por falta de espaço.
    const previous=readLocal(o,s);
    if(previous?.unavailable)throw Error('Armazenamento indisponível. Reabra o jogo antes de restaurar.');
    if(!await writeLocal(o,s,record)){records.set(key(o,s),previous);failed.delete(key(o,s));throw Error('Não foi possível salvar a cópia neste aparelho.');}
    if(active) { clearTimeout(pushTimer); pending=false; }
    if (o!==GUEST) {
      try {
        const remoteName=await CLOUD.saveSlot(s,record.name,record.data,{day:record.day,ants:record.ants},record.t);
        record.name=remoteName??record.name;
        record.dirty=false; writeLocal(o,s,record); cloudMeta[s]={slot:s,name:record.name,day:record.day,ants:record.ants,t:record.t,observationMode:record.observationMode};
      } catch { setStatus('offline'); }
    }
    return {name:record.name,pending:record.dirty,str:record.data};
  }
  return {
    N, ready, acordar, get readyDone(){return readyDone;}, flushLocal, emergencyLocal, purgeOwner, list, refresh, load, peek, begin, save, pushNow, rename, remove, adoptGuest, flushDirty, nameOf, exportBackup, parseBackup, parseBackup, importBackup,
    get current() { return current; }, set current(v) { current = v; },
    get status() { return status; }, onStatus(f) { listeners.push(f); },
    get hasPending() { return writes.size>0 || pending || pushing || Array.from({length:N},(_,i)=>pendingName(owner(),i+1)).some(Boolean); },
  };
})();
