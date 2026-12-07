// Foto Polaroid do formigueiro: enquadra o ninho inteiro (câmera afastada) e monta
// uma Polaroid com nome, dia e população na faixa larga de baixo.
(function () {
  'use strict';

  const SAIDA = 1080;          // lado da foto quadrada, em pixels
  const MARGEM = 56;           // borda fina da Polaroid
  const FAIXA = 262;           // faixa larga de baixo, com as informações
  let aberta = null;

  function diaAtual() { return Math.floor(colony.time / DAY) + 1; }
  function populacao() { return ants.reduce((n, a) => n + (a.dead ? 0 : 1), 0); }
  function nomeColonia() { try { const n = SLOTS.current ? SLOTS.nameOf() : ''; return n && !/\bnull\b/.test(n) ? n : 'Meu formigueiro'; } catch (e) { return 'Meu formigueiro'; } }

  // Retângulo do mundo que mostra todo o ninho, o monte e um pouco de céu, em formato quadrado.
  function enquadramento() {
    let x0 = GW, x1 = -1, y1 = SURF;
    for (let i = 0; i < world.cell.length; i++) {
      if (world.cell[i] !== DUG) continue;
      const x = i % GW, y = (i / GW) | 0;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y > y1) y1 = y;
    }
    if (x1 < x0) { x0 = (GW >> 1) - 24; x1 = (GW >> 1) + 24; y1 = SURF + 12; }
    x0 = Math.max(1, x0 - 9); x1 = Math.min(GW - 2, x1 + 9);
    let topo = SURF;
    for (let x = x0; x <= x1; x++) topo = Math.min(topo, world.top[x]);
    const yTopo = (topo - 16) * CS, yBase = Math.min(GH - 2, y1 + 7) * CS;
    let l = x0 * CS, r = (x1 + 1) * CS, t = yTopo, b = yBase;
    const lado = Math.max(r - l, b - t), cx = (l + r) / 2, cy = (t + b) / 2;
    // Mantém o quadrado dentro do mundo visível sem cortar o ninho.
    let qx = clamp(cx - lado / 2, CS, Math.max(CS, WW - CS - lado));
    let qy = clamp(cy - lado / 2, -240, Math.max(-240, WH - 2 * CS - lado));
    return { x: qx + lado / 2, y: qy + lado / 2, lado };
  }

  // Renderiza o mundo uma vez, fora da tela, com a câmera afastada, e devolve a imagem quadrada.
  function fotografar() {
    const q = enquadramento(), dpr = 1.5, css = SAIDA / dpr;
    const salvo = { SW, SH, DPR, w: canvas.width, h: canvas.height, x: cam.x, y: cam.y, z: cam.z, ev: S.eventCamera, zt: S.zoomTarget };
    let foto = null;
    try {
      SW = css; SH = css; DPR = dpr; canvas.width = SAIDA; canvas.height = SAIDA; S.vignette = null;
      S.eventCamera = null; S.zoomTarget = 0;
      cam.x = q.x; cam.y = q.y; cam.z = (css / q.lado) / baseScale();
      render(0);
      foto = makeCanvas(SAIDA, SAIDA); foto.getContext('2d').drawImage(canvas, 0, 0);
    } catch (e) { console.warn('Foto do formigueiro', e); }
    finally {
      SW = salvo.SW; SH = salvo.SH; DPR = salvo.DPR; canvas.width = salvo.w; canvas.height = salvo.h;
      cam.x = salvo.x; cam.y = salvo.y; cam.z = salvo.z; S.eventCamera = salvo.ev; S.zoomTarget = salvo.zt;
      resize(); S.vignette = null;
    }
    return foto;
  }

  function cortarTexto(g, txt, max) {
    if (g.measureText(txt).width <= max) return txt;
    let s = txt; while (s.length > 1 && g.measureText(s + '…').width > max) s = s.slice(0, -1);
    return s.trimEnd() + '…';
  }

  function montarPolaroid(foto) {
    const lado = SAIDA - MARGEM * 2, W = SAIDA, H = MARGEM + lado + FAIXA;
    const c = makeCanvas(W, H), g = c.getContext('2d');
    // Papel da Polaroid com textura leve.
    const papel = g.createLinearGradient(0, 0, 0, H); papel.addColorStop(0, '#fdfaf2'); papel.addColorStop(1, '#f5efe0');
    g.fillStyle = papel; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) { const r = hash1(i * 7.13), s = hash1(i * 3.71); g.fillStyle = `rgba(120,96,60,${.018 + s * .03})`; g.fillRect(hash1(i * 1.37) * W, r * H, 1.4, 1.4); }
    // Foto com sombra interna discreta.
    if (foto) g.drawImage(foto, MARGEM, MARGEM, lado, lado);
    else { g.fillStyle = '#5a3b26'; g.fillRect(MARGEM, MARGEM, lado, lado); }
    const sombra = g.createLinearGradient(0, MARGEM, 0, MARGEM + 26); sombra.addColorStop(0, 'rgba(40,24,10,.22)'); sombra.addColorStop(1, 'rgba(40,24,10,0)');
    g.fillStyle = sombra; g.fillRect(MARGEM, MARGEM, lado, 26);
    g.strokeStyle = 'rgba(60,40,20,.16)'; g.lineWidth = 2; g.strokeRect(MARGEM + 1, MARGEM + 1, lado - 2, lado - 2);
    // Faixa larga com as informações.
    const x = MARGEM + 6, base = MARGEM + lado, larg = lado - 12;
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.fillStyle = '#9a7445'; g.font = '700 27px Georgia, "Noto Serif", serif';
    g.fillText('Meu Formigueiro', x, base + 58);
    g.fillStyle = '#35210f'; g.font = '700 58px Georgia, "Noto Serif", serif';
    g.fillText(cortarTexto(g, nomeColonia(), larg), x, base + 128);
    const n = populacao(), dia = diaAtual();
    g.fillStyle = '#6b5136'; g.font = '600 32px "Trebuchet MS", system-ui, sans-serif';
    g.fillText(`Dia ${dia} · ${n.toLocaleString('pt-BR')} ${n === 1 ? 'formiga' : 'formigas'}`, x, base + 180);
    g.fillStyle = '#a08a6c'; g.font = '400 23px "Trebuchet MS", system-ui, sans-serif'; g.textAlign = 'right';
    g.fillText('Criado por Davi Caetano', MARGEM + lado - 4, H - 34);
    return c;
  }

  function somObturador() {
    try { audioInit(); if (typeof noiseBurst === 'function') { noiseBurst(.05, 2600, .05, 'bandpass'); setTimeout(() => noiseBurst(.07, 1400, .035, 'bandpass'), 90); } else sfx('click'); } catch (e) {}
  }

  function nomeArquivo() {
    const base = nomeColonia().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'formigueiro';
    return `meu-formigueiro-${base}-dia-${diaAtual()}.jpg`;
  }

  function blobDe(c) { return new Promise(r => c.toBlob(b => r(b), 'image/jpeg', .92)); }

  function fechar() {
    if (!aberta) return;
    const el = aberta; aberta = null;
    el.classList.add('saindo');
    try { audioInit(); sfx('menuWood'); } catch (e) {}
    setTimeout(() => el.remove(), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260);
    removeEventListener('keydown', teclas, true);
  }
  function teclas(e) { if (e.key === 'Escape' && aberta) { e.preventDefault(); e.stopPropagation(); fechar(); } }

  function abrir() {
    if (aberta || S.mode !== 'play') return;
    somObturador();
    const flash = document.createElement('div'); flash.className = 'foto-flash'; document.body.appendChild(flash);
    setTimeout(() => flash.remove(), 700);
    // A foto é feita no próximo quadro, já com o flash cobrindo a tela.
    requestAnimationFrame(() => {
      const pol = montarPolaroid(fotografar());
      const el = document.createElement('div'); el.className = 'foto-camada'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Foto do formigueiro');
      el.innerHTML = '<div class="foto-cartao"></div><div class="foto-acoes">'
        + '<button type="button" data-f="share"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="m8.4 10.7 7.2-4.2M8.4 13.3l7.2 4.2"/></svg>Compartilhar</button>'
        + '<button type="button" data-f="save"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19h14"/></svg>Baixar</button>'
        + '<button type="button" data-f="close" class="foto-fechar">Fechar</button></div>';
      pol.setAttribute('aria-label', `Polaroid de ${nomeColonia()}, dia ${diaAtual()}, ${populacao()} formigas`);
      el.querySelector('.foto-cartao').appendChild(pol);
      document.body.appendChild(el); aberta = el;
      addEventListener('keydown', teclas, true);
      el.addEventListener('click', e => { if (e.target === el) fechar(); });
      el.querySelector('[data-f="close"]').onclick = fechar;
      el.querySelector('[data-f="save"]').onclick = async () => {
        const b = await blobDe(pol); if (!b) return;
        const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nomeArquivo(); document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000); try { sfx('click'); } catch (e) {}
      };
      const share = el.querySelector('[data-f="share"]');
      share.onclick = async () => {
        const b = await blobDe(pol); if (!b) return;
        const f = new File([b], nomeArquivo(), { type: 'image/jpeg' });
        try {
          if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], title: nomeColonia(), text: `${nomeColonia()} · dia ${diaAtual()} · Meu Formigueiro` });
          else el.querySelector('[data-f="save"]').click();
        } catch (e) { /* compartilhamento cancelado */ }
      };
      el.querySelector('[data-f="save"]').focus({ preventScroll: true });
    });
  }

  window.MF_FOTO = { abrir, fechar, montarPolaroid, fotografar };
})();
