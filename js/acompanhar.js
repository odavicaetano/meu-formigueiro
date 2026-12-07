// Formigas acompanhadas: o jogador marca até 6 formigas, vê a rotina de cada uma
// (o que estavam fazendo e quando) e pode pedir para a câmera segui-las.
// Tudo fica no save da colônia como listas (colony.marcadas e colony.rotinas).
(function () {
  'use strict';

  const MAX = 6, MAX_ROTINA = 24;
  let barra = null, ultimoSeguido = null;

  function estado() {
    if (!Array.isArray(colony.marcadas)) colony.marcadas = [];
    if (!Array.isArray(colony.rotinas)) colony.rotinas = [];
  }
  const vivas = () => ants.filter(a => !a.dead);
  function formigaPorNome(nome) { return vivas().find(a => a.name === nome) || reproductives.find(a => !a.dead && a.name === nome) || null; }
  function marcado(a) { estado(); return !!a && !!a.name && colony.marcadas.includes(a.name); }
  function rotinaDe(nome) { estado(); let r = colony.rotinas.find(x => x[0] === nome); if (!r) { r = [nome, [], 0]; colony.rotinas.push(r); } return r; }

  function horaDoJogo(t) {
    const dia = Math.floor(t / DAY) + 1, h = Math.floor((t % DAY) / DAY * 24);
    return `Dia ${dia}, ${String(h).padStart(2, '0')}h`;
  }
  function registrar(nome, texto) {
    const r = rotinaDe(nome), lista = r[1], ult = lista[lista.length - 1];
    if (ult && ult[1] === texto) return;
    lista.push([Math.round(colony.time), texto]); if (lista.length > MAX_ROTINA) lista.splice(0, lista.length - MAX_ROTINA);
  }

  function alternar(a) {
    if (!a || !a.name) return false; estado();
    if (marcado(a)) {
      colony.marcadas = colony.marcadas.filter(n => n !== a.name);
      colony.rotinas = colony.rotinas.filter(r => r[0] !== a.name);
      try { audioInit(); sfx('uiPaper'); } catch (_) {}
    } else {
      if (colony.marcadas.length >= MAX) { toast(`Você já acompanha ${MAX} formigas. Deixe de acompanhar uma para marcar outra.`, '', 5); return false; }
      colony.marcadas.push(a.name); const r = rotinaDe(a.name); r[1] = []; r[2] = 0;
      registrar(a.name, antVerb(a));
      try { audioInit(); sfx('uiDrop'); } catch (_) {}
    }
    saveSoon(); atualizarMenu(); return true;
  }

  // Câmera segue a formiga; arrastar a tela ou tocar fora solta, como no resto do jogo.
  function seguir(a) {
    if (!a || a.dead || S.mode !== 'play') return;
    closeModal(); hideInspect(); clearEventFocus(); S.waterFollow = null; S.eventCamera = null;
    S.follow = a; S.acompLeve = a; // segue com a barrinha, sem abrir a ficha por cima
    if (cam.z < 2) zoomTo(Math.min(2.4, Math.max(2, cam.z)), SW / 2, SH / 2);
    try { audioInit(); sfx('antWhistle'); } catch (_) {}
  }
  function parar() { S.follow = null; S.acompLeve = null; atualizarBarra(); try { sfx('uiPaper'); } catch (_) {} }

  // ---------- registro da rotina ----------
  function tick() {
    if (S.mode !== 'play' || !S.loaded || S.restoreBusy) return;
    estado(); if (!colony.marcadas.length) { atualizarBarra(); return; }
    for (const nome of colony.marcadas) {
      const a = formigaPorNome(nome), r = rotinaDe(nome);
      if (!a) { if (!r[2]) { r[2] = 1; registrar(nome, 'Chegou ao fim do seu ciclo'); toast(`<b>${esc(nome)}</b>A formiga que você acompanhava chegou ao fim do seu ciclo. A rotina dela fica guardada.`, '', 7); saveSoon(); } continue; }
      if (!S.paused) registrar(nome, antVerb(a));
    }
    atualizarBarra();
  }
  setInterval(tick, 800);

  // ---------- barra "Seguindo" ----------
  function atualizarBarra() {
    const a = S.follow, ativo = S.mode === 'play' && a && !a.dead && marcado(a) && $('inspect').hidden && $('modal').hidden && !document.body.classList.contains('foto-modo');
    if (!barra) {
      barra = document.createElement('div'); barra.id = 'acompBarra'; barra.hidden = true; barra.setAttribute('role', 'status');
      barra.innerHTML = '<span class="acomp-estrela" aria-hidden="true"></span><span class="acomp-txt"><b></b><small></small></span><button type="button" class="acomp-ver">Ficha</button><button type="button" class="acomp-parar" aria-label="Parar de seguir">Parar</button>';
      barra.querySelector('.acomp-estrela').innerHTML = estrelaSVG(true);
      document.body.appendChild(barra);
      barra.querySelector('.acomp-parar').onclick = parar;
      barra.querySelector('.acomp-ver').onclick = () => { const f = S.follow; if (f) { S.acompLeve = null; showInspect(f); } };
    }
    if (!ativo) { if (!barra.hidden) { barra.classList.add('saindo'); setTimeout(() => { if (barra.classList.contains('saindo')) { barra.hidden = true; barra.classList.remove('saindo'); } }, 220); } ultimoSeguido = null; return; }
    barra.classList.remove('saindo');
    // Logo abaixo dos indicadores do topo (que mudam no Modo Observação).
    const ref = document.querySelector(isObservationMode() ? '#observationStats' : '#hud .stats');
    const r = ref && ref.getBoundingClientRect(); if (r && r.height) barra.style.top = Math.round(r.bottom + 10) + 'px';
    if (barra.hidden) { barra.hidden = false; barra.classList.remove('entrando'); void barra.offsetWidth; barra.classList.add('entrando'); }
    const b = barra.querySelector('b'), s = barra.querySelector('small'), v = antVerb(a);
    if (ultimoSeguido !== a) { b.textContent = 'Seguindo ' + a.name; ultimoSeguido = a; }
    if (s.textContent !== v) s.textContent = v;
  }

  function estrelaSVG(cheia) {
    return `<svg viewBox="0 0 24 24" fill="${cheia ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="m12 3.6 2.5 5.2 5.7.8-4.1 4 1 5.6-5.1-2.7-5.1 2.7 1-5.6-4.1-4 5.7-.8z"/></svg>`;
  }

  // ---------- marquinha sobre as formigas acompanhadas ----------
  function desenhar() {
    estado(); if (!colony.marcadas.length || S.mode !== 'play') return;
    const sc = scale(), seguida = S.follow;
    ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    for (const nome of colony.marcadas) {
      const a = formigaPorNome(nome); if (!a) continue;
      const p = toScreen(a.x, a.y); if (p.x < -20 || p.x > SW + 20 || p.y < -30 || p.y > SH + 20) continue;
      const r = Math.max(5.5, Math.min(9, 4 * sc)), y = p.y - Math.max(12, 9 * sc) - Math.sin(S.t * 2.4 + a.id) * 1.2;
      ctx.globalAlpha = .95;
      ctx.fillStyle = a === seguida ? '#ffcf4a' : '#ffe08a'; ctx.strokeStyle = 'rgba(92,56,20,.85)'; ctx.lineWidth = 1.3; ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let k = 0; k < 10; k++) { const ang = -Math.PI / 2 + k * Math.PI / 5, rr2 = k % 2 ? r * .45 : r; ctx.lineTo(p.x + Math.cos(ang) * rr2, y + Math.sin(ang) * rr2); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- lista no menu ----------
  function atualizarMenu() {
    const el = document.getElementById('qmAcomp'); if (!el) return; estado();
    const n = colony.marcadas.length; el.textContent = n ? `${n} de ${MAX} acompanhadas` : 'Marque formigas para ver a rotina';
  }
  function cartao(nome) {
    const a = formigaPorNome(nome), r = rotinaDe(nome), viva = !!a;
    const papel = a ? (a.caste === 'queen' ? 'Rainha' : a.caste === 'sol' ? 'Soldado' : a.caste === 'bitu' ? 'Bitu' : a.caste === 'ica' ? 'Içá' : (JOBS[a.job] || JOBS.idle).name) : 'Memória';
    const itens = r[1].slice(-6).reverse().map((e, i) => `<li${i === 0 && viva ? ' class="agora"' : ''}><time>${horaDoJogo(e[0])}</time><span>${esc(e[1])}</span></li>`).join('');
    return `<article class="acomp-card${viva ? '' : ' acomp-memoria'}" data-nome="${esc(nome)}">
      <div class="acomp-topo"><canvas width="96" height="96" aria-hidden="true"></canvas>
        <div><b>${esc(nome)}</b><small>${esc(papel)}${a ? ' · ' + (a.age / DAY).toFixed(1).replace('.', ',') + ' dias' : ''}</small>
        <span class="acomp-agora">${viva ? esc(antVerb(a)) : 'Chegou ao fim do seu ciclo'}</span></div></div>
      <ol class="acomp-rotina" aria-label="Rotina recente">${itens || '<li><span>Ainda sem registros.</span></li>'}</ol>
      <div class="acomp-acoes">${viva ? '<button type="button" class="primary" data-a="seguir">' + svg('eye') + 'Seguir</button>' : ''}<button type="button" data-a="remover">${viva ? 'Deixar de acompanhar' : 'Remover da lista'}</button></div>
    </article>`;
  }
  function abrirLista() {
    estado();
    const nomes = colony.marcadas.slice();
    openModal(`<h2>Formigas acompanhadas</h2>
      <p class="small-note">Toque numa formiga, abra a ficha e use <b>Acompanhar</b>. Aqui aparece a rotina recente de cada uma, no horário do jogo, e você pode pedir para a câmera seguir.</p>
      <div class="acomp-lista">${nomes.length ? nomes.map(cartao).join('') : '<div class="acomp-vazio">' + estrelaSVG(false) + '<p>Nenhuma formiga acompanhada ainda.<br>Você pode acompanhar até ' + MAX + '.</p></div>'}</div>
      <div class="actions"><button class="primary" id="mClose">Fechar</button></div>`, () => {
      $('sheet').querySelectorAll('.acomp-card').forEach(c => {
        const nome = c.dataset.nome, a = formigaPorNome(nome), cv = c.querySelector('canvas');
        if (a && cv) try { antThumb(cv, a); } catch (_) {}
        c.querySelector('[data-a="seguir"]')?.addEventListener('click', () => { const f = formigaPorNome(nome); if (f) seguir(f); });
        c.querySelector('[data-a="remover"]').addEventListener('click', () => {
          colony.marcadas = colony.marcadas.filter(n => n !== nome); colony.rotinas = colony.rotinas.filter(r => r[0] !== nome);
          saveSoon(); c.classList.add('saindo'); setTimeout(() => abrirLista(), 220);
        });
      });
    });
  }

  // Botão da ficha da formiga (☆ Acompanhar / ★ Acompanhando).
  function botaoFicha(el, a) {
    let b = el.querySelector('.inspect-follow');
    if (!a || a.dead || !a.name) { b?.remove(); return; }
    if (!b) {
      b = document.createElement('button'); b.type = 'button'; b.className = 'inspect-follow';
      el.querySelector('.inspect-title')?.after(b);
      b.onclick = () => { const f = ants.find(x => String(x.id) === el.dataset.id) || reproductives.find(x => String(x.id) === el.dataset.id) || a; alternar(f); botaoFicha(el, f); };
    }
    const on = marcado(a), txt = on ? 'Acompanhando' : 'Acompanhar';
    if (b.dataset.on !== String(on)) { b.innerHTML = estrelaSVG(on) + '<span>' + txt + '</span>'; b.dataset.on = String(on); b.setAttribute('aria-pressed', String(on)); b.title = on ? 'Deixar de acompanhar' : 'Acompanhar a rotina desta formiga'; }
  }

  window.MF_ACOMP = { marcado, alternar, seguir, parar, abrirLista, desenhar, botaoFicha, atualizarMenu, tick };
})();
