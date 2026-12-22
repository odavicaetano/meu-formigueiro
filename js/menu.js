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
    const ant = '<canvas class="who-ant" width="96" height="64" aria-hidden="true"></canvas>';
    if (!CLOUD.enabled) return ant + '<span class="who-name">Jogando neste aparelho</span>';
    if (CLOUD.loggedIn) return `${ant}<span class="who-name">@${escH(CLOUD.user)}</span>
      <button class="link" data-act="account">Minha conta</button><button class="link" data-act="switch">Trocar de conta</button>`;
    return `${ant}<span class="who-name">Jogando sem conta</span><button class="chip" data-act="login">${mi('cloud')} Entrar ou criar conta</button>`;
  }
  function slotHTML(s) {
    if (s.empty) return `<div class="slot empty" data-slot="${s.slot}">
      <button class="slot-main" data-act="new"><span class="frame"><canvas class="thumb" width="240" height="120"></canvas><span class="slot-num">${s.slot}</span><span class="slot-plus">+</span></span>
        <span class="plate"><span class="slot-name">Novo formigueiro</span><span class="slot-meta">toque para começar</span></span></button></div>`;
    return `<div class="slot" data-slot="${s.slot}"><div class="slot-flip"><div class="slot-front">
      <button class="slot-main" data-act="play" title="Jogar"><span class="frame"><canvas class="thumb" width="240" height="120"></canvas><span class="slot-num">${s.slot}</span><span class="play-badge">${mi('play')} Jogar</span></span>
        <span class="plate"><span class="slot-name">${escH(s.name)}</span>
        <span class="slot-meta">Dia ${s.day || 1} · ${s.ants || 0} formigas</span>
        <span class="slot-time">${s.cloud ? mi('cloud', 'mi mi-xs') + ' ' : ''}${timeAgo(s.t)}</span></span></button>
      <div class="slot-tools"><button type="button" class="mini-ic slot-observation" data-act="observation-info" aria-label="Modo Observação ativo: detalhes" title="Modo Observação ativo" ${s.observationMode===true?'':'hidden'}>${mi('eye')}</button><button class="mini-ic slot-settings" data-act="slot-settings" title="Configurações do formigueiro" aria-label="Configurações do formigueiro" aria-expanded="false" aria-controls="slot-settings-${s.slot}">${svg('gear')}</button></div></div>
      <div class="slot-settings-panel" id="slot-settings-${s.slot}" aria-hidden="true" inert>
        <div class="slot-back-header"><span>Configurações</span><button class="mini-ic slot-back" data-act="slot-back" aria-label="Voltar ao formigueiro" title="Voltar">${mi('close')}</button></div>
        <div class="slot-back-actions"><button data-act="rename">${mi('pencil')} <span>Renomear</span></button><button data-act="import">${mi('import')} <span>Importar partida</span></button><button data-act="delete" class="slot-delete-action">${mi('trash')} <span>Excluir</span></button></div>
      </div></div></div>`;
  }
  function render() {
    const m = el(); if (!m) return;
    m.querySelector('.who').innerHTML = whoHTML();
    const list = SLOTS.list();
    m.querySelector('.slots').innerHTML = list.map(slotHTML).join('');
    for (const s of list) drawThumbFor(s);
  }
  // ---------- miniaturas pintadas de cada formigueiro ----------
  const thumbCache = new Map();
  async function drawThumbFor(s) {
    const cv = el().querySelector(`.slot[data-slot="${s.slot}"] canvas.thumb`); if (!cv) return;
    if (s.empty) { cv.getContext('2d').drawImage(emptyThumb(), 0, 0); return; }
    const owner=accountKey(),key = owner + ':' + s.slot + ':' + s.t;
    let img = thumbCache.get(key);
    if (!img) {
      cv.getContext('2d').drawImage(emptyThumb(), 0, 0);
      const d = await SLOTS.peek(s.slot);
      if (!d) return;
      if(accountKey()!==owner)return;
      // Saves remotos trazem o indicador no próprio conteúdo, sem alterar o esquema da nuvem.
      if(el().querySelector(`.slot[data-slot="${s.slot}"] canvas.thumb`)===cv){try{const flag=JSON.parse(d.str).colony?.observationMode===true;const badge=cv.closest('.slot').querySelector('.slot-observation');if(badge)badge.hidden=!flag;}catch{}}
      img = makeThumb(d.str); if (!img) return;
      thumbCache.set(key, img);
    }
    const live = el().querySelector(`.slot[data-slot="${s.slot}"] canvas.thumb`);
    if (live===cv&&accountKey()===owner) live.getContext('2d').drawImage(img, 0, 0);
  }
  let _empty = null;
  function emptyThumb() {
    if (_empty) return _empty;
    const c = makeCanvas(240, 120), g = c.getContext('2d');
    const sky = g.createLinearGradient(0, 0, 0, 40); sky.addColorStop(0, '#b9d6e3'); sky.addColorStop(1, '#f1e6c6');
    g.fillStyle = sky; g.fillRect(0, 0, 240, 40);
    for (let y = 36; y < 120; y += 2) { g.fillStyle = rgb(soilColorAt((y - 36) * 9)); g.fillRect(0, y, 240, 2); }
    g.fillStyle = '#7e9e45'; g.fillRect(0, 34, 240, 4);
    grain(g, 240, 120);
    return (_empty = c);
  }
  function grain(g, w, h) {
    if (!ART.paper) return;
    g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.25; g.fillStyle = g.createPattern(ART.paper, 'repeat'); g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  }
  function makeThumb(str) {
    let p; try { p = JSON.parse(str); } catch (e) { return null; }
    const gw = p.gw || 220, gh = p.gh || 132, n = gw * gh;
    const cell = new Uint8Array(n), room = new Uint8Array(n), fun = new Uint8Array(n);
    rleDecode(p.cell, cell); rleDecode(p.room, room); rleDecode(p.fungus, fun);
    // enquadra o ninho (ou o centro, se ainda não houver túneis)
    let x0 = gw, x1 = 0, y1 = 0, cnt = 0;
    for (let i = 0; i < n; i++) if (cell[i] === DUG) { const x = i % gw, y = (i / gw) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y > y1) y1 = y; cnt++; }
    if (!cnt) { x0 = gw / 2 - 20; x1 = gw / 2 + 20; y1 = SURF + 10; }
    const top = SURF - 12;
    let h = Math.max(30, y1 - top + 6), w = Math.max(60, x1 - x0 + 16, h * 2); h = Math.ceil(w / 2);
    let cx0 = Math.round((x0 + x1) / 2 - w / 2); cx0 = clamp(cx0, 0, Math.max(0, gw - w)); w = Math.min(w, gw);
    const im = new ImageData(w, h), d = im.data;
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      const x = cx0 + xx, y = top + yy, o = (yy * w + xx) * 4;
      if (y >= gh) { d[o] = 90; d[o + 1] = 80; d[o + 2] = 74; d[o + 3] = 255; continue; }
      const i = y * gw + x, c = cell[i];
      let col;
      if (c === AIR) { const k = clamp(yy / 14, 0, 1); col = mixRGB([170, 205, 222], [240, 230, 200], k); if (cell[i + gw] === SOIL && y < SURF + 2) col = [118, 152, 70]; }
      else if (c === SOIL) col = soilColorAt((y - SURF) * CS);
      else if (c === MOUND) col = MOUND_RGB;
      else if (c === ROCK) col = [132, 126, 118];
      else { // escavado
        col = [84, 48, 30];
        if (room[i] === ROOM_GARDEN && fun[i] > 4) col = [236, 233, 218];
        else if (room[i] === ROOM_NURSERY) col = [150, 96, 78];
        else if (room[i] === ROOM_ROYAL) col = [140, 92, 46];
        else if (room[i] === ROOM_TRASH) col = [110, 100, 80];
      }
      const nz = (hash1(x * 31 + y * 17) - 0.5) * 14;
      d[o] = col[0] + nz; d[o + 1] = col[1] + nz; d[o + 2] = col[2] + nz; d[o + 3] = 255;
    }
    const small = makeCanvas(w, h); small.getContext('2d').putImageData(im, 0, 0);
    const out = makeCanvas(240, 120), g = out.getContext('2d');
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(small, 0, 0, 240, 120);
    // formiguinhas nos túneis
    const dug = []; for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) { const i = (top + yy) * gw + cx0 + xx; if (top + yy < gh && cell[i] === DUG) dug.push([xx, yy]); }
    const nAnts = Math.min(40, (p.ants || []).length);
    g.fillStyle = 'rgba(40,16,6,0.85)';
    for (let k = 0; k < nAnts && dug.length; k++) { const [xx, yy] = dug[(hash1(k * 977) * dug.length) | 0]; const sx = (xx + 0.5) * 240 / w, sy = (yy + 0.5) * 120 / h; ellipse(g, sx, sy, 1.6, 0.9, hash1(k) * 3); g.fill(); }
    grain(g, 240, 120);
    return out;
  }
  // A abertura esconde somente a preparação, nunca erros ou ações do jogador.
  let warmPromise=null,warmOwner=null,warmAt=0;
  const accountKey=()=>CLOUD.loggedIn?CLOUD.userId:'guest';
  function warm(){
    const owner=accountKey();
    if(warmPromise&&warmOwner===owner)return warmPromise;
    if(warmOwner===owner&&Date.now()-warmAt<15000)return Promise.resolve();
    warmOwner=owner;
    const work=(async()=>{
      if(CLOUD.enabled&&CLOUD.loggedIn)await SLOTS.refresh();
      if(accountKey()!==owner||S.mode!=='menu'||busyNow||el().querySelector('.editing,.settings-open'))return;
      render();
      warmAt=Date.now();
    })().catch(()=>{});
    warmPromise=work;
    work.finally(()=>{if(warmPromise===work)warmPromise=null;});
    return work;
  }
  async function show() {
    if(warmOwner!==accountKey()||!warmAt)render();
    $('menu').classList.add('menu-on');
    if(CLOUD.enabled&&CLOUD.loggedIn){
      const owner=accountKey();
      await warm();
      if(accountKey()!==owner||S.mode!=='menu')return;
      await SLOTS.flushDirty();
      if(accountKey()===owner&&S.mode==='menu'&&!busyNow&&!el().querySelector('.editing,.settings-open'))render();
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
      <div class="slot-choices"><button class="primary" data-act="start-found">${mi('crown')} Começar com uma rainha</button>
      <button data-act="start-ready">${mi('ant')} Colônia já formada</button><button class="slot-import" data-act="import">${mi('import')} Importar partida</button></div>
      <button class="link" data-act="cancel">Cancelar</button></div>`;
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
      <p>Apagar <b>${escH(name)}</b>? Essa ação apaga a partida e não pode ser desfeita.</p>
      <div class="slot-choices"><button class="danger-btn" data-act="confirm-delete">Apagar para sempre</button><button data-act="cancel">Cancelar</button></div></div>`;
  }

  function setSlotSettings(c, opening, focus = false) {
    const panel = c.querySelector('.slot-settings-panel'), front = c.querySelector('.slot-front'), trigger = c.querySelector('.slot-settings');
    if (!panel || !front || !trigger) return;
    if (c.classList.contains('settings-open') === opening) return;
    sfx(opening ? 'cardOpen' : 'menuWood');
    c.classList.toggle('settings-open', opening);
    trigger.setAttribute('aria-expanded', String(opening));
    if (!opening) {
      front.inert = false;
      if (focus || panel.contains(document.activeElement)) trigger.focus({preventScroll:true});
    }
    panel.inert = !opening;
    panel.setAttribute('aria-hidden', String(!opening));
    if (opening) {
      cascata(panel,{atraso:120});
      panel.querySelector('.slot-back').focus({preventScroll:true});
      front.inert = true;
    }
  }
  function closeSlotSettings(except = null) {
    for (const c of el().querySelectorAll('.slot.settings-open')) {
      if (c !== except) setSlotSettings(c, false);
    }
  }
  async function onClick(e) {
    const b = e.target.closest('[data-act]'); if (!b || busyNow) return;
    const act = b.dataset.act, c = b.closest('.slot'), slot = c ? +c.dataset.slot : 0;
    audioInit(); if (act !== 'slot-settings' && act !== 'slot-back') sfx(({ how: 'menuHow', cfg: 'menuCfg', saves: 'menuSaves', account:'uiDrop', switch:'uiPaper', login:'uiDrop' })[act] || 'click');
    if(act==='observation-info'){
      openModal(`<div class="modal-heading slot-observation-heading"><span class="modal-heading-icon">${mi('eye')}</span><div><h2>Modo Observação</h2><p class="small-note">Acompanhe a colônia sem dar ordens.</p></div></div>
        <div class="observe-state is-active slot-observe-state"><span class="observe-dot on"></span><b>Observação ativa</b></div>
        <div class="observe-benefits slot-observe-benefits">
          <div><span class="observe-benefit-icon">${statSvg('ant')}</span><span><b>Cuidado automático</b><small>As formigas fazem as tarefas.</small></span></div>
          <div><span class="observe-benefit-icon">${mi('disk')}</span><span><b>Progresso salvo</b><small>Ao voltar, você continua neste modo.</small></span></div>
        </div>
        <div class="observe-safety">${settingsIcon('shield')}<span>Pode haver ataques e perdas. A colônia continua existindo.</span></div>
        <div class="slot-observe-return">${mi('back')}<span>Para jogar, abra o menu do ninho. Em <b>Modo Observação</b>, toque em <b>Retomar o controle</b>.</span></div>
        <details class="observe-more"><summary>O que acontece quando eu saio?</summary><p>Ao voltar, o mapa fica parado enquanto o jogo atualiza a colônia. Você pode esperar pelo resumo ou tocar em <b>Ver ao vivo</b>. O tempo restante fica salvo para a próxima volta. O limite é de 6 dias do jogo por ausência.</p></details>`);
      return;
    }
    if (act === 'slot-settings') {
      closeSlotSettings(c);
      setSlotSettings(c, true);
      return;
    }
    if (act === 'slot-back') { setSlotSettings(c, false, true); return; }
    closeSlotSettings();
    if (['account','switch','login'].includes(act)) {
      return act==='account'?openAccount():openAccount('login');
    }
    if (act === 'how') return openHow(0);
    if (act === 'cfg') return openSettings();
    if (act === 'saves') return openSaveTransfer();
    if (act === 'new') return newForm(slot);
    if (act === 'cancel') return render();
    if (act === 'import') { render(); return openSlotImport(slot,true); }
    if (act === 'rename') return renameForm(slot);
    if (act === 'delete') return deleteForm(slot);
    busyNow = true;
    try {
      if (act === 'save-name') { const synced=await SLOTS.rename(slot, c.querySelector('input').value); render(); if(!synced)toast('Nome salvo no aparelho. A sincronização volta com a conexão.','',5); }
      else if (act === 'confirm-delete') { await SLOTS.remove(slot); render(); toast('Formigueiro apagado.'); }
      else if (act === 'start-found' || act === 'start-ready') {
        const name = c.querySelector('input').value.trim() || `Formigueiro ${slot}`;
        SLOTS.begin(slot, name);
        showLoading('Preparando o terreno…'); await nextFrame();
        startColony(act === 'start-found' ? 'found' : 'ready');
        hideLoading();
      } else if (act === 'play') {
        c.classList.add('chosen');
        showLoading('Abrindo ' + SLOTS.nameOf(slot) + '…');
        const str = await SLOTS.load(slot);
        await nextFrame();
        const ok = !!str && loadGame(str);
        if (!ok) { hideLoading(0); toast('Não foi possível abrir esse formigueiro.', 'alert'); render(); }
        else { resumeColony(); hideLoading(); }
      }
    } catch (err) { hideLoading(0); toast(err.message || String(err), 'alert'); render(); }
    busyNow = false;
  }
  // a formiguinha com a folha "anda" sem sair do lugar
  function animateAnt() {
    const canvases=[];
    const main=el().querySelector('canvas.who-ant');
    if(main&&$('menu').classList.contains('menu-on'))canvases.push(main);
    if(!$('modal').hidden)canvases.push(...$('sheet').querySelectorAll('canvas.account-ant,canvas.account-user-ant'));
    for(const cv of canvases){
      const g = cv.getContext('2d'), now = performance.now() / 1000;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
      // A passada avança quando a pata está no ar e recua quando toca o chão.
      const plain=cv.classList.contains('account-user-ant')&&!cv.classList.contains('carries-leaf'),moving=!matchMedia('(prefers-reduced-motion: reduce)').matches;
      drawAnt(g, plain?48:44, plain?34:44, 0, 3.1, moving?-now*9:0, moving, plain?null:'leaf', 'worker', moving?now:0, { leafCol: '#6f9a3c' });
    }
    requestAnimationFrame(animateAnt);
  }
  function init() {
    requestAnimationFrame(animateAnt);
    el().addEventListener('click', onClick);
    document.addEventListener('pointerdown', e => {
      if (!e.target.closest('.slot-tools, .slot-settings-panel')) closeSlotSettings();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        const c = el().querySelector('.slot.settings-open');
        if (c) setSlotSettings(c, false, true);
      }
    });
    el().addEventListener('keydown', e => {
      if (e.key !== 'Enter' || !e.target.classList.contains('slot-input')) return;
      const c = e.target.closest('.slot'); const go = c.querySelector('[data-act="start-found"],[data-act="save-name"]'); if (go) go.click();
    });
    setInterval(() => { if ($('menu').classList.contains('menu-on') && !el().querySelector('.editing, .settings-open') && $('modal').hidden && !busyNow) render(); }, 30000);
  }
  return { init, show, hide, render, warm };
})();
