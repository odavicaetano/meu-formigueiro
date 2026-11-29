'use strict';
// ============================================================
//  MENU PRINCIPAL (estilo videogame): jogador + 3 formigueiros
// ============================================================
const MENU = (() => {
  const el = () => $('mainMenu');
  let busyNow = false;

  function timeAgo(t) {
    if (!t) return '';
    const s = Math.max(0, (Date.now() - t) / 1000);
    if (s < 60) return 'agora mesmo';
    if (s < 3600) return `há ${Math.floor(s / 60)} min`;
    if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
    const d = Math.floor(s / 86400); return d === 1 ? 'ontem' : `há ${d} dias`;
  }
  const escH = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function whoHTML() {
    if (!CLOUD.enabled) return '<span class="who-name">Jogando neste aparelho</span>';
    if (CLOUD.loggedIn) return `<span class="who-badge">🐜</span><span class="who-name">@${escH(CLOUD.user)}</span>
      <button class="link" data-act="account">Minha conta</button><span class="dot-sep">·</span><button class="link" data-act="switch">Entrar em outra conta</button>`;
    return `<span class="who-name">Jogando sem conta</span><button class="chip" data-act="login">☁ Entrar ou criar conta</button>`;
  }
  function slotHTML(s) {
    if (s.empty) return `<div class="slot empty" data-slot="${s.slot}">
      <button class="slot-main" data-act="new"><span class="slot-num">${s.slot}</span><span class="slot-plus">+</span><span class="slot-name">Novo formigueiro</span><span class="slot-meta">espaço vazio</span></button></div>`;
    return `<div class="slot" data-slot="${s.slot}">
      <button class="slot-main" data-act="play" title="Jogar"><span class="slot-num">${s.slot}</span>
        <span class="slot-name">${escH(s.name)}</span>
        <span class="slot-meta">Dia ${s.day || 1} · ${s.ants || 0} formigas</span>
        <span class="slot-time">${s.cloud ? '☁ ' : ''}${timeAgo(s.t)}</span></button>
      <div class="slot-tools"><button class="mini-ic" data-act="rename" title="Renomear" aria-label="Renomear">✎</button><button class="mini-ic" data-act="delete" title="Apagar" aria-label="Apagar">🗑</button></div></div>`;
  }
  function render() {
    const m = el(); if (!m) return;
    m.querySelector('.who').innerHTML = whoHTML();
    m.querySelector('.slots').innerHTML = SLOTS.list().map(slotHTML).join('');
  }
  async function show() {
    render();
    $('menu').classList.add('menu-on');
    if (CLOUD.enabled && CLOUD.loggedIn) {
      m_loading(true);
      await SLOTS.refresh(); await SLOTS.flushDirty();
      m_loading(false); render();
    }
  }
  function m_loading(on) { const s = el().querySelector('.slots'); if (s) s.classList.toggle('loading', on); }
  function hide() { $('menu').classList.remove('menu-on'); }

  function card(slot) { return el().querySelector(`.slot[data-slot="${slot}"]`); }
  function newForm(slot) {
    const c = card(slot);
    c.classList.add('editing');
    c.innerHTML = `<div class="slot-form"><span class="slot-num">${slot}</span>
      <input class="slot-input" maxlength="24" value="Formigueiro ${slot}" aria-label="Nome do formigueiro">
      <div class="slot-choices"><button class="primary" data-act="start-found">👑 Começar com uma rainha</button>
      <button data-act="start-ready">🏡 Colônia já formada</button></div>
      <button class="link" data-act="cancel">cancelar</button></div>`;
    const i = c.querySelector('input'); i.focus(); i.select();
  }
  function renameForm(slot) {
    const c = card(slot), name = SLOTS.list()[slot - 1].name;
    c.classList.add('editing');
    c.innerHTML = `<div class="slot-form"><span class="slot-num">${slot}</span>
      <input class="slot-input" maxlength="24" value="${escH(name)}" aria-label="Novo nome">
      <div class="slot-choices"><button class="primary" data-act="save-name">Salvar nome</button><button data-act="cancel">Cancelar</button></div></div>`;
    const i = c.querySelector('input'); i.focus(); i.select();
    i.onkeydown = e => { if (e.key === 'Enter') c.querySelector('[data-act="save-name"]').click(); if (e.key === 'Escape') render(); };
  }
  function deleteForm(slot) {
    const c = card(slot), name = SLOTS.list()[slot - 1].name;
    c.classList.add('editing', 'danger');
    c.innerHTML = `<div class="slot-form"><span class="slot-num">${slot}</span>
      <p>Apagar <b>${escH(name)}</b>? As formigas não voltam.</p>
      <div class="slot-choices"><button class="danger-btn" data-act="confirm-delete">Apagar para sempre</button><button data-act="cancel">Cancelar</button></div></div>`;
  }

  async function onClick(e) {
    const b = e.target.closest('[data-act]'); if (!b || busyNow) return;
    const act = b.dataset.act, c = b.closest('.slot'), slot = c ? +c.dataset.slot : 0;
    audioInit(); sfx('click');
    if (act === 'login' || act === 'switch') return openAccount('login');
    if (act === 'account') return openAccount();
    if (act === 'how') return openHow();
    if (act === 'cfg') return openSettings();
    if (act === 'new') return newForm(slot);
    if (act === 'cancel') return render();
    if (act === 'rename') return renameForm(slot);
    if (act === 'delete') return deleteForm(slot);
    busyNow = true;
    try {
      if (act === 'save-name') { await SLOTS.rename(slot, c.querySelector('input').value); render(); }
      else if (act === 'confirm-delete') { await SLOTS.remove(slot); render(); toast('Formigueiro apagado.'); }
      else if (act === 'start-found' || act === 'start-ready') {
        const name = c.querySelector('input').value.trim() || `Formigueiro ${slot}`;
        SLOTS.begin(slot, name);
        startColony(act === 'start-found' ? 'found' : 'ready');
      } else if (act === 'play') {
        c.classList.add('chosen');
        const str = await SLOTS.load(slot);
        if (!str || !loadGame(str)) { toast('Não foi possível abrir esse formigueiro.', 'alert'); render(); }
        else resumeColony();
      }
    } catch (err) { toast(err.message || String(err), 'alert'); render(); }
    busyNow = false;
  }
  function init() {
    el().addEventListener('click', onClick);
    el().addEventListener('keydown', e => {
      if (e.key !== 'Enter' || !e.target.classList.contains('slot-input')) return;
      const c = e.target.closest('.slot'); const go = c.querySelector('[data-act="start-found"],[data-act="save-name"]'); if (go) go.click();
    });
    setInterval(() => { if ($('menu').classList.contains('menu-on') && !el().querySelector('.editing')) render(); }, 30000);
  }
  return { init, show, hide, render };
})();
