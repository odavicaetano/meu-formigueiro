'use strict';
// ============================================================
//  CONTAS (Supabase via fetch, sem bibliotecas)
//  Login só com usuário e senha; e-mail opcional e criptografado no servidor.
// ============================================================
const CLOUD = (() => {
  const cfg = window.CLOUD_CONFIG || {};
  const enabled = !!(cfg.url && cfg.anonKey);
  const SESSION_KEY = 'meu-formigueiro-sessao';
  const DOMAIN = 'jogadores.meuformigueiro.app'; // e-mail interno, nunca recebe mensagens
  let session = null;
  try { session = JSON.parse(localStorage.getItem(SESSION_KEY)); } catch (e) { session = null; }

  const normUser = u => String(u || '').trim().toLowerCase();
  const validUser = u => /^[a-z0-9_.-]{3,20}$/.test(u);
  const emailOf = u => `${u}@${DOMAIN}`;
  const saveSession = s => { session = s; if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s)); else localStorage.removeItem(SESSION_KEY); };

  async function req(path, { method = 'GET', body, auth = true, headers = {}, keepalive = false } = {}) {
    const h = { apikey: cfg.anonKey, 'Content-Type': 'application/json', ...headers };
    if (auth && session) h.Authorization = 'Bearer ' + session.access_token;
    else if (!h.Authorization) h.Authorization = 'Bearer ' + cfg.anonKey;
    const r = await fetch(cfg.url + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined, keepalive });
    const txt = await r.text();
    let data = null; try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = txt; }
    if (!r.ok) {
      const msg = (data && (data.error_description || data.msg || data.error || data.message)) || ('Erro ' + r.status);
      const err = new Error(typeof msg === 'string' ? msg : 'Erro ' + r.status); err.status = r.status; throw err;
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
    } catch (e) {
      if (e.status === 400 || e.status === 401) { saveSession(null); throw new Error('Sua sessão expirou. Entre de novo.'); }
      throw e;
    }
  }
  function traduz(e) {
    const m = String(e.message || e);
    if (/Invalid login credentials/i.test(m)) return 'Usuário ou senha incorretos.';
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Sem conexão com o servidor. Tente de novo.';
    if (/rate limit/i.test(m)) return 'Muitas tentativas. Espere um pouco.';
    return m;
  }
  const fn = (name, body, withUser) => req('/functions/v1/' + name, { method: 'POST', auth: false, body, headers: withUser && session ? { 'x-user-token': session.access_token } : {} });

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
    if (/\s/.test(String(username).trim())) throw new Error('O usuário não pode ter espaços.');
    if (!validUser(u)) throw new Error('Use de 3 a 20 caracteres sem espaços. Vale letra minúscula, número, ponto, hífen e _.');
    if ((password || '').length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.');
    const email = (recoveryEmail || '').trim();
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Esse e-mail não parece válido.');
    try { await fn('criar-conta', { username: u, password, recovery_email: email }); }
    catch (e) { throw new Error(traduz(e)); }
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
    saveSession(null);
  }
  async function account(action, extra = {}) {
    await ensureFresh();
    try { return await fn('conta', { action, ...extra }, true); } catch (e) { throw new Error(traduz(e)); }
  }
  async function deleteAccount(confirm) { await account('delete', { confirm }); saveSession(null); }
  const resetFn = async body => { try { return await fn('recuperar-senha', body); } catch (e) { throw new Error(traduz(e)); } };

  // ---- formigueiros (até 3 por conta) ----
  async function listSlots() {
    await ensureFresh();
    const r = await req('/rest/v1/saves?select=slot,name,game_day,ants,updated_at&order=slot');
    return (r || []).map(x => ({ slot: x.slot, name: x.name, day: x.game_day, ants: x.ants, t: Date.parse(x.updated_at) }));
  }
  async function loadSlot(slot) {
    await ensureFresh();
    const r = await req(`/rest/v1/saves?slot=eq.${slot}&select=data,name,updated_at`);
    if (!r || !r[0]) return null;
    return { str: await gunzip(r[0].data), name: r[0].name, t: Date.parse(r[0].updated_at) };
  }
  // Progresso e nome têm ciclos independentes. Um save antigo nunca renomeia
  // uma colônia que já existe na nuvem.
  async function saveSlot(slot, name, str, meta, t, keepalive = false) {
    const user=session?.user;
    await ensureFresh();
    const data=await gz(str);
    if(!user||session?.user!==user)throw Error('A conta mudou durante a sincronização.');
    const base='/rest/v1/saves?user_id=eq.'+encodeURIComponent(user)+'&slot=eq.'+slot+'&select=name';
    const body={data,game_day:meta.day,ants:meta.ants,updated_at:new Date(t).toISOString()};
    const patch=()=>req(base,{method:'PATCH',keepalive,body,headers:{Prefer:'return=representation'}});
    let rows=await patch();
    if(rows?.length)return rows[0].name;
    if(session?.user!==user)throw Error('A conta mudou durante a sincronização.');
    // Primeiro save: cria o registro. Se outro aparelho o criou antes, não
    // substitui seu nome; atualiza apenas os dados da partida.
    rows=await req('/rest/v1/saves?on_conflict=user_id,slot&select=name',{
      method:'POST',keepalive,body:{user_id:user,slot,name,...body},
      headers:{Prefer:'resolution=ignore-duplicates,return=representation'}
    });
    if(rows?.length)return rows[0].name;
    if(session?.user!==user)throw Error('A conta mudou durante a sincronização.');
    rows=await patch();
    if(!rows?.length)throw Error('Não foi possível sincronizar este formigueiro.');
    return rows[0].name;
  }
  async function renameSlot(slot, name) {
    const user=session?.user;
    await ensureFresh();
    if(!user||session?.user!==user)throw Error('A conta mudou durante a sincronização.');
    const rows=await req('/rest/v1/saves?user_id=eq.'+encodeURIComponent(user)+'&slot=eq.'+slot+'&select=name',{
      method:'PATCH',body:{name},headers:{Prefer:'return=representation'}
    });
    // Não alterar updated_at: essa data pertence ao progresso, não ao nome.
    return !!rows?.length;
  }
  async function deleteSlot(slot) {
    await ensureFresh();
    await req(`/rest/v1/saves?slot=eq.${slot}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
  }

  // ---- convites de visita ----
  const prazo = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('Failed to fetch')), ms))]);
  async function invite(body, withUser) {
    if (!enabled) throw new Error('Os convites precisam de internet.');
    try { return await prazo(fn('convite', body, withUser), 25000); }
    catch (e) { const err = new Error(traduz(e)); err.status = e.status; throw err; }
  }
  async function createInvite(str, validade, chave) {
    if (session) await ensureFresh();
    return invite({ action: 'criar', data: await gz(str), validade, chave }, true);
  }
  const openInvite = (id, nova) => invite({ action: 'abrir', id: String(id || ''), nova: !!nova });
  async function invitePanel(chave) {
    if (session) await ensureFresh();
    return invite({ action: 'painel', chave }, true);
  }
  const dropInvite = (id, chave) => invite({ action: 'derrubar', id, chave });
  const likeInvite = id => invite({ action: 'curtir', id });
  // Sai mesmo com a aba fechando e nunca atrapalha a visita.
  const visitTime = (id, seg, primeira) => { if (enabled) req('/functions/v1/convite', { method: 'POST', auth: false, body: { action: 'tempo', id, seg, primeira }, keepalive: true }).catch(() => { }); };

  return {
    get enabled() { return enabled; },
    get user() { return session && session.username; },
    get userId() { return session && session.user; },
    get loggedIn() { return !!session; },
    signUp, signIn, signOut, deleteAccount,
    emailStatus: () => account('email'),
    setEmail: email => account('set-email', { email }),
    requestReset: username => resetFn({ action: 'send', username: normUser(username) }),
    confirmReset: (username, code, password) => resetFn({ action: 'reset', username: normUser(username), code: String(code || '').trim(), password }),
    listSlots, loadSlot, saveSlot, renameSlot, deleteSlot,
    createInvite, openInvite, invitePanel, dropInvite, likeInvite, visitTime, unpack: gunzip,
  };
})();
