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
  let cloudMeta = {};       // slot -> {name, day, ants, t}
  let pushTimer = null, pushing = false, pending = false, lastPushT = 0, status = 'ok';
  const listeners = [];

  function readLocal(o, s) { try { return JSON.parse(localStorage.getItem(key(o, s))); } catch (e) { return null; } }
  function writeLocal(o, s, rec) { try { localStorage.setItem(key(o, s), JSON.stringify(rec)); } catch (e) { } }
  function dropLocal(o, s) { localStorage.removeItem(key(o, s)); }
  function setStatus(st) { status = st; listeners.forEach(f => f(st)); }
  function metaOf(str) {
    try { const p = JSON.parse(str); return { day: Math.floor((p.colony.time || 0) / 180) + 1, ants: p.ants.length }; } catch (e) { return { day: 1, ants: 0 }; }
  }

  // save antigo (um só) vira o espaço 1 de quem estiver neste aparelho
  function migrateLegacy() {
    const old = localStorage.getItem('meu-formigueiro-v4');
    if (!old) return;
    const o = owner();
    if (!readLocal(o, 1)) writeLocal(o, 1, { name: 'Meu formigueiro', t: (JSON.parse(old).t || Date.now()), ...metaOf(old), data: old, dirty: o !== GUEST });
    localStorage.removeItem('meu-formigueiro-v4');
    localStorage.removeItem('meu-formigueiro-dono');
  }

  async function refresh() {
    cloudMeta = {};
    if (!(CLOUD.enabled && CLOUD.loggedIn)) return;
    try { for (const m of await CLOUD.listSlots()) cloudMeta[m.slot] = m; setStatus('ok'); }
    catch (e) { setStatus('offline'); }
  }
  function list() {
    const o = owner(), out = [];
    for (let s = 1; s <= N; s++) {
      const L = readLocal(o, s), C = cloudMeta[s];
      const best = C && (!L || C.t > L.t) ? C : L;
      out.push(best ? { slot: s, name: best.name, day: best.day, ants: best.ants, t: best.t, cloud: !!C } : { slot: s, empty: true });
    }
    return out;
  }
  async function load(s) {
    const o = owner(); let L = readLocal(o, s); const C = cloudMeta[s];
    if (C && (!L || C.t > L.t) && CLOUD.loggedIn) {
      const r = await CLOUD.loadSlot(s);
      if (r) { L = { name: r.name, t: r.t, ...metaOf(r.str), data: r.str }; writeLocal(o, s, L); }
    }
    current = s;
    return L ? L.data : null;
  }
  async function peek(s) {
    const o = owner(); let L = readLocal(o, s); const C = cloudMeta[s];
    if (C && (!L || C.t > L.t) && CLOUD.loggedIn) {
      try { const r = await CLOUD.loadSlot(s); if (r) { L = { name: r.name, t: r.t, ...metaOf(r.str), data: r.str }; writeLocal(o, s, L); } } catch (e) { }
    }
    return L && L.data ? { str: L.data, t: L.t } : null;
  }
  function begin(s, name) { current = s; const o = owner(); const L = readLocal(o, s) || {}; writeLocal(o, s, { ...L, name: name || L.name || `Formigueiro ${s}`, t: Date.now() }); }
  function nameOf(s = current) { const L = readLocal(owner(), s); return (L && L.name) || (cloudMeta[s] && cloudMeta[s].name) || `Formigueiro ${s}`; }

  // grava agora no aparelho e agenda o envio para a nuvem
  function save(str) {
    if (!current) return;
    const o = owner(), L = readLocal(o, current) || {};
    writeLocal(o, current, { name: L.name || `Formigueiro ${current}`, t: Date.now(), ...metaOf(str), data: str, dirty: true });
    schedulePush();
  }
  function schedulePush(delay = 1500) {
    if (!(CLOUD.enabled && CLOUD.loggedIn)) return;
    pending = true;
    clearTimeout(pushTimer);
    const wait = Math.max(delay, 3000 - (Date.now() - lastPushT));
    pushTimer = setTimeout(() => pushNow(), wait);
  }
  async function pushNow(keepalive = false) {
    if (!(CLOUD.enabled && CLOUD.loggedIn) || !current || pushing) return;
    const o = owner(), L = readLocal(o, current);
    if (!L || !L.data || !L.dirty) { pending = false; return; }
    pushing = true; pending = false; lastPushT = Date.now(); setStatus('saving');
    try {
      await CLOUD.saveSlot(current, L.name, L.data, { day: L.day, ants: L.ants }, L.t, keepalive);
      const now = readLocal(o, current);
      if (now && now.t === L.t) { now.dirty = false; writeLocal(o, current, now); }
      cloudMeta[current] = { slot: current, name: L.name, day: L.day, ants: L.ants, t: L.t };
      setStatus('ok');
    } catch (e) { setStatus('offline'); pending = true; }
    pushing = false;
    if (pending) schedulePush(5000);
  }
  async function rename(s, name) {
    name = String(name || '').trim().slice(0, 24) || `Formigueiro ${s}`;
    const o = owner(), L = readLocal(o, s);
    if (L) { L.name = name; writeLocal(o, s, L); }
    if (cloudMeta[s]) { cloudMeta[s].name = name; await CLOUD.renameSlot(s, name); }
  }
  async function remove(s) {
    dropLocal(owner(), s);
    if (cloudMeta[s]) { await CLOUD.deleteSlot(s); delete cloudMeta[s]; }
    if (current === s) current = null;
  }
  // ao criar conta: leva os formigueiros jogados sem conta
  async function adoptGuest() {
    const o = owner(); if (o === GUEST) return 0;
    let n = 0;
    for (let s = 1; s <= N; s++) {
      const G = readLocal(GUEST, s); if (!G || !G.data || readLocal(o, s)) continue;
      writeLocal(o, s, { ...G, dirty: true }); dropLocal(GUEST, s);
      try { await CLOUD.saveSlot(s, G.name, G.data, { day: G.day, ants: G.ants }, G.t); const r = readLocal(o, s); r.dirty = false; writeLocal(o, s, r); } catch (e) { }
      n++;
    }
    return n;
  }
  // envia espaços que ficaram pendentes (ex.: jogou sem internet)
  async function flushDirty() {
    if (!(CLOUD.enabled && CLOUD.loggedIn)) return;
    const o = owner();
    for (let s = 1; s <= N; s++) {
      const L = readLocal(o, s); if (!L || !L.dirty || !L.data) continue;
      const C = cloudMeta[s]; if (C && C.t > L.t) continue;
      try { await CLOUD.saveSlot(s, L.name, L.data, { day: L.day, ants: L.ants }, L.t); L.dirty = false; writeLocal(o, s, L); cloudMeta[s] = { slot: s, name: L.name, day: L.day, ants: L.ants, t: L.t }; } catch (e) { }
    }
  }
  // Backups portáteis: somente dados do jogo, sem credenciais da conta.
  async function exportBackup(s, fresh) {
    const o = owner();
    if (CLOUD.enabled && CLOUD.loggedIn) await refresh();
    if (o !== owner()) throw Error('A conta mudou. Abra o menu novamente.');
    const info = list().find(x => x.slot === s);
    if (!info || info.empty) throw Error('Não há formigueiro nesse espaço.');
    const rec = fresh ? {str:fresh,t:Date.now()} : await peek(s);
    if (o !== owner()) throw Error('A conta mudou. Abra o menu novamente.');
    if (!rec || (!fresh && rec.t < info.t)) throw Error('Não foi possível baixar o save mais recente. Tente novamente com internet.');
    return {format:'meu-formigueiro-save',version:1,name:info.name,exportedAt:new Date().toISOString(),data:JSON.parse(rec.str)};
  }
  // dados do ecossistema: o que não tiver o formato esperado é descartado (nunca inventado)
  function sanitizeEco(p, w, n) {
    const num = x => typeof x === 'number' && Number.isFinite(x), c = p.colony;
    const plain = o => o && typeof o === 'object' && !Array.isArray(o);
    if (c.stats != null) {
      if (!plain(c.stats)) delete c.stats;
      else {
        const s = {}, keys = ['repelled','raids','plantsPlanted','events','obstacles','recoveries','rescued','generations','sprouts','broodLost','peakPop','genBase','since'];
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
      && rows('worms', 4, r => r.length === 6 && num(r[0]) && num(r[1]) && num(r[2]) && num(r[3]) && ['roam', 'leave'].includes(r[4]) && num(r[5]))
      && rows('hoppers', 6, r => ['grilo', 'gafanhoto'].includes(r[0]) && num(r[1]) && num(r[2]))
      && rows('spiders', 2, r => r.every(num))
      && rows('branches', 4, r => num(r[0]) && num(r[1]) && num(r[2]) && num(r[3]) && cellsOk(r[4]) && r.slice(5).every(num))
      && rows('pits', 2, r => r.every(num))
      && rows('swarms', 2, r => r.every(num));
    if (!valid) delete p.eco;
  }
  function parseBackup(raw) {
    let obj; try { obj = JSON.parse(raw); } catch { throw Error('Não foi possível ler esse arquivo de save.'); }
    const wrapped = obj && obj.format === 'meu-formigueiro-save';
    if (wrapped && obj.version !== 1) throw Error('Versão de backup incompatível.');
    const p = wrapped ? obj.data : obj;
    const fail = () => { throw Error('Arquivo incompatível ou save danificado.'); };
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
    for(const k of ['found','goalsDone']) if(p.colony[k]!=null&&(!Array.isArray(p.colony[k])||!p.colony[k].every(x=>typeof x==='string'))) fail();
    if(p.colony.weights && !['forage','dig','garden','nurse'].every(k=>finite(p.colony.weights[k])&&p.colony.weights[k]>=0&&p.colony.weights[k]<=4)) fail();
    // Nunca importar campos que possam alterar o protótipo ou inserir credenciais.
    delete p.colony.__proto__; delete p.colony.constructor; delete p.colony.prototype;
    p.colony.raid=null;
    const name=String(wrapped ? obj.name || 'Formigueiro importado' : 'Formigueiro importado').trim().slice(0,24)||'Formigueiro importado';
    return {name,str:JSON.stringify(p),...metaOf(JSON.stringify(p))};
  }
  async function importBackup(s, raw, replaceExpected = null, active = false) {
    const rec=parseBackup(raw), o=owner();
    if (!Number.isInteger(s)||s<1||s>N) throw Error('Escolha um espaço válido.');
    if (CLOUD.enabled && CLOUD.loggedIn) {
      await refresh();
      if(status==='offline') throw Error('Conecte-se à internet para verificar o save na nuvem antes de importar.');
    }
    if(o!==owner()) throw Error('A conta mudou. Abra o menu novamente.');
    if(typeof S!=='undefined'&&S.mode==='play' && !(active && s===current && S.restoreBusy && replaceExpected!==null)) throw Error('Não foi possível restaurar a partida atual.');
    if(pushing) throw Error('A sincronização está em andamento. Tente novamente em instantes.');
    const info=list().find(x=>x.slot===s), occupied=!!info&&!info.empty;
    if(replaceExpected!==null) {
      if(!occupied || info.t!==replaceExpected) throw Error('O save atual mudou. Feche e abra a importação para conferir novamente.');
    } else if(occupied) throw Error('Esse espaço já está ocupado. Escolha um espaço vazio.');
    // Uma restauração mantém o nome do formigueiro de destino e atualiza sua data.
    const record={name:occupied?info.name:rec.name,t:Math.max(Date.now(),(info?.t||0)+1),day:rec.day,ants:rec.ants,data:rec.str,dirty:o!==GUEST};
    // Não usar writeLocal aqui: é necessário informar caso falhe por falta de espaço.
    try { localStorage.setItem(key(o,s),JSON.stringify(record)); } catch { throw Error('Não foi possível salvar o backup neste aparelho.'); }
    if(active) { clearTimeout(pushTimer); pending=false; }
    if (o!==GUEST) {
      try {
        await CLOUD.saveSlot(s,record.name,record.data,{day:record.day,ants:record.ants},record.t);
        record.dirty=false; writeLocal(o,s,record); cloudMeta[s]={slot:s,name:record.name,day:record.day,ants:record.ants,t:record.t};
      } catch { setStatus('offline'); }
    }
    return {name:record.name,pending:record.dirty,str:record.data};
  }
  migrateLegacy();
  return {
    N, list, refresh, load, peek, begin, save, pushNow, rename, remove, adoptGuest, flushDirty, nameOf, exportBackup, parseBackup, importBackup,
    get current() { return current; }, set current(v) { current = v; },
    get status() { return status; }, onStatus(f) { listeners.push(f); },
    get hasPending() { return pending || pushing; },
  };
})();
