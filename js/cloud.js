'use strict';
// ============================================================
//  CONTAS E SAVE NA NUVEM (Supabase via fetch, sem bibliotecas)
//  Login só com usuário e senha; e-mail opcional para recuperar.
// ============================================================
const CLOUD = (() => {
  const cfg = window.CLOUD_CONFIG || {};
  const enabled = !!(cfg.url && cfg.anonKey);
  const SESSION_KEY = 'meu-formigueiro-sessao';
  const OWNER_KEY = 'meu-formigueiro-dono';
  const DOMAIN = 'jogadores.meuformigueiro.app'; // e-mail interno, nunca usado para envio
  let session = null, dirty = false, lastPush = 0, pushing = false, cloudSave = null, lastSync = 0;
  try { session = JSON.parse(localStorage.getItem(SESSION_KEY)); } catch (e) { session = null; }

  const normUser = u => String(u || '').trim().toLowerCase();
  const validUser = u => /^[a-z0-9_.-]{3,20}$/.test(u);
  const emailOf = u => `${u}@${DOMAIN}`;
  const saveSession = s => { session = s; if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s)); else localStorage.removeItem(SESSION_KEY); };

  async function req(path, { method = 'GET', body, auth = true, headers = {}, keepalive = false } = {}) {
    const h = { apikey: cfg.anonKey, 'Content-Type': 'application/json', ...headers };
    if (auth && session) h.Authorization = 'Bearer ' + session.access_token;
    const r = await fetch(cfg.url + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined, keepalive });
    const txt = await r.text();
    let data = null; try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = txt; }
    if (!r.ok) {
      const msg = (data && (data.msg || data.error_description || data.message || data.error)) || ('Erro ' + r.status);
      const err = new Error(msg); err.status = r.status; err.data = data; throw err;
    }
    return data;
  }
  function fromAuth(d, username) {
    return { access_token: d.access_token, refresh_token: d.refresh_token, expires_at: Date.now() + (d.expires_in || 3600) * 1000, user: d.user && d.user.id, username: username || (d.user && d.user.user_metadata && d.user.user_metadata.username) };
  }
  async function ensureFresh() {
    if (!session) throw new Error('Você não está conectado.');
    if (Date.now() < session.expires_at - 60000) return;
    try {
      const d = await req('/auth/v1/token?grant_type=refresh_token', { method: 'POST', auth: false, body: { refresh_token: session.refresh_token } });
      saveSession(fromAuth(d, session.username));
    } catch (e) { saveSession(null); throw new Error('Sua sessão expirou. Entre de novo.'); }
  }
  function traduz(e) {
    const m = String(e.message || e);
    if (/already registered|already exists|User already/i.test(m)) return 'Esse nome de usuário já existe. Escolha outro.';
    if (/Invalid login credentials/i.test(m)) return 'Usuário ou senha incorretos.';
    if (/Password should be|password.*characters/i.test(m)) return 'A senha precisa ter pelo menos 6 caracteres.';
    if (/Failed to fetch|NetworkError/i.test(m)) return 'Sem conexão com o servidor. Tente de novo.';
    if (/rate limit/i.test(m)) return 'Muitas tentativas. Espere um pouco.';
    return m;
  }

  // ---- compressão do save (gzip + base64) ----
  async function gz(str) {
    if (!window.CompressionStream) return 'J' + str;
    const s = new Blob([str]).stream().pipeThrough(new CompressionStream('gzip'));
    const buf = new Uint8Array(await new Response(s).arrayBuffer());
    let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return 'G' + btoa(bin);
  }
  async function gunzip(data) {
    if (!data) return null;
    if (data[0] === 'J') return data.slice(1);
    const bin = atob(data.slice(1)), buf = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    const s = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
    return await new Response(s).text();
  }

  // ---- contas ----
  async function signUp(username, password, recoveryEmail) {
    const u = normUser(username);
    if (!validUser(u)) throw new Error('Use de 3 a 20 letras minúsculas, números, ponto, hífen ou _.');
    if ((password || '').length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.');
    const email = (recoveryEmail || '').trim();
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Esse e-mail não parece válido.');
    try {
      await req('/functions/v1/criar-conta', { method: 'POST', auth: false, body: { username: u, password, recovery_email: email }, headers: { Authorization: 'Bearer ' + cfg.anonKey } });
    } catch (e) { throw new Error(traduz(e)); }
    await signIn(u, password);
  }
  async function signIn(username, password) {
    const u = normUser(username);
    try {
      const d = await req('/auth/v1/token?grant_type=password', { method: 'POST', auth: false, body: { email: emailOf(u), password } });
      saveSession(fromAuth(d, u));
    } catch (e) { throw new Error(traduz(e)); }
  }
  function signOut() {
    if (session) req('/auth/v1/logout', { method: 'POST' }).catch(() => { });
    saveSession(null); cloudSave = null;
    localStorage.removeItem(OWNER_KEY);
  }
  async function getProfile() {
    await ensureFresh();
    const r = await req(`/rest/v1/profiles?user_id=eq.${session.user}&select=username,recovery_email`);
    return r && r[0];
  }
  async function setRecoveryEmail(email) {
    email = (email || '').trim();
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Esse e-mail não parece válido.');
    await ensureFresh();
    await req(`/rest/v1/profiles?user_id=eq.${session.user}`, { method: 'PATCH', body: { recovery_email: email || null }, headers: { Prefer: 'return=minimal' } });
  }
  async function resetFn(body) {
    try { return await req('/functions/v1/recuperar-senha', { method: 'POST', auth: false, body, headers: { Authorization: 'Bearer ' + cfg.anonKey } }); }
    catch (e) { throw new Error(traduz(e)); }
  }
  const requestReset = username => resetFn({ action: 'send', username: normUser(username) });
  const confirmReset = (username, code, password) => resetFn({ action: 'reset', username: normUser(username), code: String(code || '').trim(), password });

  // ---- saves ----
  async function pull() {
    await ensureFresh();
    const r = await req(`/rest/v1/saves?user_id=eq.${session.user}&select=data,updated_at`);
    if (!r || !r[0]) return null;
    return { str: await gunzip(r[0].data), t: Date.parse(r[0].updated_at) };
  }
  async function push(str, keepalive = false) {
    if (!session || !str) return;
    await ensureFresh();
    const data = await gz(str);
    let meta = {}; try { const p = JSON.parse(str); meta = { game_day: Math.floor((p.colony.time || 0) / 180) + 1, ants: p.ants.length }; } catch (e) { }
    await req('/rest/v1/saves?on_conflict=user_id', {
      method: 'POST', keepalive, body: { user_id: session.user, data, ...meta, updated_at: new Date().toISOString() },
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    });
    localStorage.setItem(OWNER_KEY, session.user);
    lastSync = Date.now();
  }

  // Ao entrar: decide entre o save do aparelho e o da nuvem
  async function syncAfterLogin(isNewAccount) {
    const local = localStorage.getItem(SAVE_KEY);
    const owner = localStorage.getItem(OWNER_KEY);
    const remote = await pull();
    let localT = 0; try { localT = JSON.parse(local).t || 0; } catch (e) { }
    if (!remote) {                                   // conta sem save: leva o formigueiro atual
      if (local) await push(local);
      return 'enviado';
    }
    const localIsMine = owner === session.user || (!owner && isNewAccount);
    if (local && localIsMine && localT > remote.t) { await push(local); return 'enviado'; }
    cloudSave = remote.str;
    return 'baixado';
  }

  return {
    get enabled() { return enabled; },
    get user() { return session && session.username; },
    get loggedIn() { return !!session; },
    get lastSync() { return lastSync; },
    signUp, signIn, signOut, getProfile, setRecoveryEmail, requestReset, confirmReset,
    pull, push, syncAfterLogin,
    takeCloudSave() { const s = cloudSave; cloudSave = null; return s; },
    markDirty() { dirty = true; },
    async flush(force = false, keepalive = false) {
      if (!enabled || !session || pushing) return;
      if (!force && (!dirty || Date.now() - lastPush < 30000)) return;
      const str = localStorage.getItem(SAVE_KEY); if (!str) return;
      pushing = true; lastPush = Date.now(); dirty = false;
      try { await push(str, keepalive); } catch (e) { dirty = true; }
      pushing = false;
    },
  };
})();

// ganchos usados por ui.js
function cloudMarkDirty() { CLOUD.markDirty(); }
function cloudFlush(final) { CLOUD.flush(true, !!final); }
function cloudPreferredSave() { return CLOUD.takeCloudSave(); }
setInterval(() => CLOUD.flush(false), 10000);
