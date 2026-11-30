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
  // grava um save completo num espaço (importação de arquivo)
  async function put(s, name, str) {
    const o = owner(), t = Date.now();
    name = String(name || '').trim().slice(0, 24) || `Formigueiro ${s}`;
    writeLocal(o, s, { name, t, ...metaOf(str), data: str, dirty: o !== GUEST });
    if (CLOUD.enabled && CLOUD.loggedIn) {
      try { const m = metaOf(str); await CLOUD.saveSlot(s, name, str, m, t); const r = readLocal(o, s); if (r) { r.dirty = false; writeLocal(o, s, r); } cloudMeta[s] = { slot: s, name, ...m, t }; } catch (e) { setStatus('offline'); }
    }
  }
  migrateLegacy();
  return {
    put,
    N, list, refresh, load, peek, begin, save, pushNow, rename, remove, adoptGuest, flushDirty, nameOf,
    get current() { return current; }, set current(v) { current = v; },
    get status() { return status; }, onStatus(f) { listeners.push(f); },
    get hasPending() { return pending || pushing; },
  };
})();
