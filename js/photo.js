// Foto Polaroid do formigueiro: enquadra o ninho inteiro (câmera afastada) e monta
// uma Polaroid com nome, dia e população na faixa larga de baixo.
(function () {
  'use strict';

  const SAIDA = 1080;          // lado da foto quadrada, em pixels
  const MARGEM = 56;           // borda fina da Polaroid
  const FAIXA = 330;           // faixa larga de baixo, com as informações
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
    // Faixa larga com as informações de recordação.
    const x = MARGEM + 6, base = MARGEM + lado, dir = MARGEM + lado - 6, larg = lado - 12;
    let snap = null; try { snap = ECO.snapshot(); } catch (e) {}
    g.textBaseline = 'alphabetic';
    // Marca: "Meu," em cima e "Formigueiro" embaixo, alinhados à esquerda (como no título).
    g.textAlign = 'left'; g.fillStyle = '#9a7445'; g.font = '700 25px Georgia, "Noto Serif", serif';
    g.fillText('Meu,', x, base + 46); g.fillText('Formigueiro', x, base + 74);
    // Data real da foto, à direita da marca.
    g.textAlign = 'right'; g.fillStyle = '#a08a6c'; g.font = '400 24px "Trebuchet MS", system-ui, sans-serif';
    g.fillText(new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }), dir, base + 60);
    // Nome da colônia.
    g.textAlign = 'left'; g.fillStyle = '#35210f'; g.font = '700 56px Georgia, "Noto Serif", serif';
    g.fillText(cortarTexto(g, nomeColonia(), larg), x, base + 146);
    const n = populacao(), dia = diaAtual(), ano = snap && snap.year ? snap.year : Math.floor((dia - 1) / 24) + 1;
    g.fillStyle = '#6b5136'; g.font = '600 31px "Trebuchet MS", system-ui, sans-serif';
    g.fillText(`Dia ${dia} · ${ano}º ano · ${n.toLocaleString('pt-BR')} ${n === 1 ? 'formiga' : 'formigas'}`, x, base + 194);
    // Selos da estação e do tempo no momento da foto.
    let cx = x;
    if (snap && snap.season) cx = selo(g, cx, base + 222, 'season:' + snap.season.id, snap.season.name, SELO_COR[snap.season.id] || '#8a7a5a') + 12;
    if (snap) selo(g, cx, base + 222, 'weather:' + snap.weather, `${snap.weather} · ${Math.round(snap.temp)} °C`, '#7a8a96');
    g.textAlign = 'right'; g.fillStyle = '#a08a6c'; g.font = '400 23px "Trebuchet MS", system-ui, sans-serif';
    g.fillText('Criado por Davi Caetano', dir, H - 30);
    return c;
  }

  const SELO_COR = { primavera: '#7da452', verao: '#d39a2c', outono: '#c06a35', inverno: '#6f98b5' };
  // Pílula com ícone desenhado à mão (estação ou tempo) e texto; devolve a borda direita.
  function selo(g, x, y, icone, texto, cor) {
    g.font = '600 25px "Trebuchet MS", system-ui, sans-serif';
    const tw = g.measureText(texto).width, h = 44, w = tw + 70;
    g.fillStyle = 'rgba(120,96,60,.09)'; g.strokeStyle = 'rgba(120,96,60,.22)'; g.lineWidth = 1.5;
    g.beginPath(); g.roundRect(x, y, w, h, 22); g.fill(); g.stroke();
    icon(g, icone, x + 25, y + h / 2, cor);
    g.fillStyle = '#5b452e'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(texto, x + 48, y + h / 2 + 1); g.textBaseline = 'alphabetic';
    return x + w;
  }
  function icon(g, id, x, y, cor) {
    g.save(); g.translate(x, y); g.strokeStyle = cor; g.fillStyle = cor; g.lineWidth = 2.6; g.lineCap = 'round'; g.lineJoin = 'round';
    const raios = (n, r0, r1) => { g.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); } g.stroke(); };
    if (id === 'season:primavera') { for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 - Math.PI / 2; g.beginPath(); g.ellipse(Math.cos(a) * 6.5, Math.sin(a) * 6.5, 5.2, 3.6, a, 0, Math.PI * 2); g.fill(); } g.fillStyle = '#f2d16a'; g.beginPath(); g.arc(0, 0, 3.6, 0, Math.PI * 2); g.fill(); }
    else if (id === 'season:verao' || id === 'weather:Tempo firme' || id === 'weather:Seca') { g.beginPath(); g.arc(0, 0, 6, 0, Math.PI * 2); g.fill(); raios(8, 9, 13); }
    else if (id === 'season:outono') { g.beginPath(); g.moveTo(-11, 9); g.quadraticCurveTo(-11, -10, 11, -11); g.quadraticCurveTo(10, 9, -11, 9); g.fill(); g.strokeStyle = 'rgba(255,248,230,.75)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-9, 7); g.lineTo(7, -7); g.stroke(); }
    else if (id === 'season:inverno') { raios(6, 0, 12); g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, px = Math.cos(a) * 8, py = Math.sin(a) * 8; g.moveTo(px, py); g.lineTo(px + Math.cos(a + 2.2) * 4, py + Math.sin(a + 2.2) * 4); g.moveTo(px, py); g.lineTo(px + Math.cos(a - 2.2) * 4, py + Math.sin(a - 2.2) * 4); } g.stroke(); }
    else if (id === 'weather:Noite calma') { g.beginPath(); g.arc(0, 0, 10, 0, Math.PI * 2); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(5, -4, 9, 0, Math.PI * 2); g.fill(); }
    else if (id === 'weather:Ventania') { g.beginPath(); g.moveTo(-12, -5); g.lineTo(5, -5); g.arc(5, -9, 4, Math.PI / 2, -Math.PI * .6, true); g.moveTo(-12, 1); g.lineTo(9, 1); g.moveTo(-12, 7); g.lineTo(3, 7); g.arc(3, 11, 4, -Math.PI / 2, Math.PI * .6); g.stroke(); }
    else { g.beginPath(); g.arc(-5, -1, 6, Math.PI * .5, Math.PI * 1.5); g.arc(2, -4, 7, Math.PI, 0); g.arc(8, 0, 5, -Math.PI / 2, Math.PI / 2); g.closePath(); g.fill(); g.beginPath(); for (let i = -1; i <= 1; i++) { g.moveTo(i * 6 + 1, 8); g.lineTo(i * 6 - 1, 13); } g.stroke(); }
    g.restore();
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
          if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], title: nomeColonia(), text: `${nomeColonia()} · dia ${diaAtual()} · Meu, Formigueiro` });
          else el.querySelector('[data-f="save"]').click();
        } catch (e) { /* compartilhamento cancelado */ }
      };
      el.querySelector('[data-f="save"]').focus({ preventScroll: true });
    });
  }

  window.MF_FOTO = { abrir, fechar, montarPolaroid, fotografar };
})();
