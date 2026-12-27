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

  // Quem já descansou continua com foto: o tipo dela fica guardado em r[3].
  const FIM = ['Descansou', 'Partiu', 'Chegou ao fim do seu ciclo'];
  const castaDe = nome => rotinaDe(nome)[3] || (colony.historyMemorial || []).find(m => m[0] === nome)?.[3] || 'min';
  const despedida = nome => ['ica', 'bitu'].includes(castaDe(nome)) ? 'Partiu' : 'Descansou'; // içás e bitus podem ter ido na revoada

  function alternar(a) {
    if (!a || !a.name) return false; estado();
    if (marcado(a)) {
      colony.marcadas = colony.marcadas.filter(n => n !== a.name);
      colony.rotinas = colony.rotinas.filter(r => r[0] !== a.name);
      try { audioInit(); sfx('uiPaper'); } catch (_) {}
    } else {
      if (colony.marcadas.length >= MAX) { toast(`Você já acompanha ${MAX} formigas. Deixe de acompanhar uma para marcar outra.`, '', 5); return false; }
      colony.marcadas.push(a.name); const r = rotinaDe(a.name); r[1] = []; r[2] = 0; r[3] = a.caste;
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
      if (!a) { if (!r[2]) { r[2] = 1; const fim = despedida(nome); registrar(nome, fim); toast(`<b>${esc(nome)}</b>${fim}. As lembranças dela ficaram guardadas.`, '', 7); saveSoon(); } continue; }
      r[3] = a.caste;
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
      barra.innerHTML = '<span class="acomp-estrela" aria-hidden="true"></span><span class="acomp-txt"><b></b><small></small></span><button type="button" class="acomp-ver" aria-label="Abrir ficha" title="Ficha">' + icA('ficha') + '</button><button type="button" class="acomp-parar" aria-label="Parar de seguir" title="Parar">' + icA('parar') + '</button>';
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
    if (ultimoSeguido !== a) { b.textContent = a.name; ultimoSeguido = a; }
    if (s.textContent !== v) s.textContent = v;
  }

  const ICA = {
    ficha: '<rect x="4" y="3.5" width="16" height="17" rx="2.5"/><circle cx="12" cy="9" r="2.6"/><path d="M8 15.5h8M9.5 18h5"/>',
    parar: '<path d="m7.5 7.5 9 9M16.5 7.5l-9 9"/>',
    seguir: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.6"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/>',
    remover: '<path d="m12 3.6 2.5 5.2 5.7.8-4.1 4 1 5.6-5.1-2.7-5.1 2.7 1-5.6-4.1-4 5.7-.8z"/><path d="M4 4l16 16"/>',
    lua: '<path d="M18.5 15A7.5 7.5 0 0 1 9 5.5a7.5 7.5 0 1 0 9.5 9.5z" fill="currentColor" fill-opacity=".3"/><path d="M15.5 4.5h4l-4 4.5h4"/>',
  };
  const icA = k => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICA[k] + '</svg>';
  function estrelaSVG(cheia) {
    return `<svg viewBox="0 0 24 24" fill="${cheia ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="m12 3.6 2.5 5.2 5.7.8-4.1 4 1 5.6-5.1-2.7-5.1 2.7 1-5.6-4.1-4 5.7-.8z"/></svg>`;
  }

  // ---------- marquinha sobre as formigas acompanhadas ----------
  // Marca discreta: uma estrelinha amarela pequena sobre as acompanhadas (some de longe).
  function desenhar() {
    estado(); if (!colony.marcadas.length || S.mode !== 'play') return;
    const sc = scale(); if (sc < .9) return;
    ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    for (const nome of colony.marcadas) {
      const a = formigaPorNome(nome); if (!a) continue;
      const p = toScreen(a.x, a.y); if (p.x < -10 || p.x > SW + 10 || p.y < -20 || p.y > SH + 10) continue;
      const r = Math.max(4, Math.min(6.2, 2.8 * sc)), y = p.y - Math.max(9, 7 * sc);
      ctx.fillStyle = S.follow === a ? '#ffc21f' : '#ffd451'; ctx.strokeStyle = 'rgba(92,56,14,.8)'; ctx.lineWidth = 1.1; ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let k = 0; k < 10; k++) { const ang = -Math.PI / 2 + k * Math.PI / 5, rr2 = k % 2 ? r * .46 : r; ctx.lineTo(p.x + Math.cos(ang) * rr2, y + Math.sin(ang) * rr2); }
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
    const papel = a ? (a.caste === 'queen' ? 'Rainha' : a.caste === 'sol' ? 'Soldado' : a.caste === 'bitu' ? 'Bitu' : a.caste === 'ica' ? 'Içá' : (JOBS[a.job] || JOBS.idle).name) : 'Na lembrança';
    // A despedida já aparece na faixa, com o dia; a lista mostra o que ela fazia.
    const ult = r[1][r[1].length - 1], fim = !viva && ult && FIM.includes(ult[1]) ? ult : null;
    const itens = r[1].slice(viva || fim ? -5 : -4, viva || fim ? -1 : undefined).reverse().map(e => `<li><time>${horaDoJogo(e[0])}</time><span>${esc(e[1])}</span></li>`).join('');
    return `<article class="acomp-card${viva ? '' : ' acomp-memoria'}" data-nome="${esc(nome)}">
      <div class="acomp-topo"><canvas width="96" height="96" aria-hidden="true"></canvas>
        <div class="acomp-id"><b>${esc(nome)}</b><small>${esc(papel)}${a ? ' · ' + (a.age / DAY).toFixed(1).replace('.', ',') + ' d' : ''}</small></div>
        ${viva ? '<button type="button" class="acomp-ic primary" data-a="seguir" aria-label="Seguir ' + esc(nome) + '" title="Seguir">' + icA('seguir') + '</button>' : ''}
        <button type="button" class="acomp-ic" data-a="remover" aria-label="${viva ? 'Deixar de acompanhar' : 'Remover da lista'}" title="${viva ? 'Deixar de acompanhar' : 'Remover'}">${icA('remover')}</button></div>
      <p class="acomp-agora">${viva ? estrelaSVG(true) + esc(antVerb(a)) : icA('lua') + despedida(nome) + (fim ? ' no dia ' + (Math.floor(fim[0] / DAY) + 1) : '')}</p>
      ${itens ? '<ol class="acomp-rotina" aria-label="Rotina recente">' + itens + '</ol>' : ''}
    </article>`;
  }
  function abrirLista() {
    estado();
    const nomes = colony.marcadas.slice();
    openModal(`<h2>${curto('Formigas acompanhadas','Acompanhadas')}</h2>
      <p class="small-note">Toque na estrela ${estrelaSVG(false)} da ficha. Acompanhe até ${MAX} formigas.</p>
      <div class="acomp-lista">${nomes.length ? nomes.map(cartao).join('') : '<div class="acomp-vazio">' + estrelaSVG(false) + '<p>Nenhuma formiga acompanhada ainda.</p></div>'}</div>
      <div class="actions"><button class="primary" id="mClose">Fechar</button></div>`, () => {
      $('sheet').querySelectorAll('.acomp-card').forEach(c => {
        const nome = c.dataset.nome, a = formigaPorNome(nome), cv = c.querySelector('canvas');
        if (cv) try { antThumb(cv, a || { caste: castaDe(nome) }, !a); } catch (_) {}
        c.querySelector('[data-a="seguir"]')?.addEventListener('click', () => { const f = formigaPorNome(nome); if (f) seguir(f); });
        c.querySelector('[data-a="remover"]').addEventListener('click', () => {
          colony.marcadas = colony.marcadas.filter(n => n !== nome); colony.rotinas = colony.rotinas.filter(r => r[0] !== nome);
          saveSoon(); atualizarMenu(); try { sfx('uiPaper'); } catch (_) {}
          c.classList.add('saindo');
          const parent = modalParent;
          setTimeout(() => {
            if (c.isConnected && !$('modal').hidden && !$('sheet').inert) openSubmenu(abrirLista, parent);
          }, 220);
        });
      });
    });
  }

  // Botão da ficha da formiga (☆ Acompanhar / ★ Acompanhando).
  // Estrela na ficha da formiga: toque para acompanhar (só o ícone, ao lado do nome).
  function botaoFicha(el, a) {
    let b = el.querySelector('.inspect-follow');
    if (!a || a.dead || !a.name) { b?.remove(); return; }
    if (!b) {
      b = document.createElement('button'); b.type = 'button'; b.className = 'inspect-follow';
      const t = el.querySelector('.inspect-title'); if (t) t.appendChild(b); else return;
      b.onclick = () => { const f = ants.find(x => String(x.id) === el.dataset.id) || reproductives.find(x => String(x.id) === el.dataset.id) || a; if (alternar(f)) { b.classList.remove('pulso'); void b.offsetWidth; b.classList.add('pulso'); } botaoFicha(el, f); };
    }
    const on = marcado(a);
    if (b.dataset.on !== String(on)) { b.innerHTML = '<span class="if-estrela">' + estrelaSVG(on) + '</span><span class="if-txt">' + (on ? 'Acompanhando' : 'Acompanhar') + '</span>'; b.dataset.on = String(on); b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', on ? 'Deixar de acompanhar' : 'Acompanhar a rotina'); b.title = on ? 'Acompanhando · toque para deixar' : 'Acompanhar a rotina'; }
  }

  window.MF_ACOMP = { marcado, alternar, seguir, parar, abrirLista, desenhar, botaoFicha, atualizarMenu, tick };
})();
