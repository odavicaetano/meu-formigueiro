// Música do menu ("Miniature Forest Morning").
// No menu ela toca baixinho; ao entrar no formigueiro some num fade out, a menos que a pessoa
// tenha escolhido um volume de música para o jogo nas Configurações. As escolhas ficam salvas
// nas preferências (S.musicaMenu e S.musicaJogo) junto com os outros volumes.
(function () {
  'use strict';

  const AMENO = .24;          // volume do menu: baixinho, ameno
  const FADE_OUT = 2.6, FADE_IN = 2.2; // segundos
  let amostraAte = 0;
  let el = null, vol = 0, ultimo = performance.now(), tocando = false, liberado = false;

  function criar() {
    if (el) return el;
    el = new Audio('assets/sons/musica-menu.mp3');
    el.loop = true; el.preload = 'auto'; el.volume = 0;
    el.setAttribute('aria-hidden', 'true');
    return el;
  }
  function mestre() { const v = typeof S !== 'undefined' && Number.isFinite(S.volume) ? S.volume : .5; return Math.min(1, v * 1.6); }
  function alvo() {
    if (typeof S === 'undefined') return 0;
    const visivel = typeof audioForeground === 'function' ? audioForeground() : !document.hidden;
    if (!visivel) return 0;
    // Amostra pedida nas Configurações: toca alguns segundos no volume escolhido (ou num nível ameno).
    if (performance.now() < amostraAte) return Math.max(.05, Math.min(1, (Number.isFinite(S.musicaJogo) && S.musicaJogo > 0 ? S.musicaJogo : AMENO) * mestre()));
    const nivel = S.mode === 'play' ? (Number.isFinite(S.musicaJogo) ? S.musicaJogo : 0) : (S.musicaMenu === false ? 0 : AMENO);
    return Math.max(0, Math.min(1, nivel * mestre()));
  }
  function tentarTocar() {
    const a = criar(); if (!a.paused) return;
    const p = a.play(); if (p && p.then) p.then(() => { liberado = true; tocando = true; }).catch(() => {}); else { liberado = true; tocando = true; }
  }
  function passo() {
    const agora = performance.now(), dt = Math.min(.5, (agora - ultimo) / 1000); ultimo = agora;
    const t = alvo();
    if (t > 0.001) { if (!el || el.paused) tentarTocar(); }
    if (!el) return;
    const vel = t > vol ? 1 / FADE_IN : 1 / FADE_OUT;
    vol = t > vol ? Math.min(t, vol + vel * dt * Math.max(t, .2)) : Math.max(t, vol - vel * dt * Math.max(vol, .2));
    try { el.volume = Math.max(0, Math.min(1, vol)); } catch (_) {}
    if (vol <= 0.001 && t <= 0.001 && !el.paused) { el.pause(); tocando = false; }
  }
  setInterval(passo, 100);
  // Navegadores só deixam tocar depois de um toque: aproveita o primeiro gesto.
  const gesto = () => { if (alvo() > 0) tentarTocar(); };
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => window.addEventListener(ev, gesto, { passive: true, capture: true }));
  document.addEventListener('visibilitychange', passo);

  function amostra(seg = 6) { amostraAte = performance.now() + seg * 1000; vol = Math.max(vol, .02); tentarTocar(); passo(); }
  window.MF_MUSICA = { AMENO, amostra, atualizar: passo, estado: () => ({ tocando: !!el && !el.paused, volume: +vol.toFixed(3), alvo: +alvo().toFixed(3) }) };
})();
