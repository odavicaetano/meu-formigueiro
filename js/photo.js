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
  function fotografar(alvo) {
    const q = alvo || enquadramento(), dpr = 1.5, css = SAIDA / dpr;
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

  // Som de câmera de filme: clique da cortina, estalo do espelho e o motor avançando o filme.
  function somObturador() {
    try {
      audioInit(); const c = SND.ctx, out = SND.master; if (!c || !out || !SND.white) { sfx('click'); return; }
      // Obturador suave: um "tic" abafado com corpo de madeira e um "toc" mais baixo, sem chiado nem motor.
      const t0 = c.currentTime + .01;
      const ruido = (t, freq, vol, dur) => {
        const n = c.createBufferSource(); n.buffer = SND.white; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq; f.Q.value = .6;
        const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .003); g.gain.exponentialRampToValueAtTime(.0004, t + dur);
        n.connect(f); f.connect(g); g.connect(out); n.start(t, Math.random()); n.stop(t + dur + .02);
      };
      const corpo = (t, f0, f1, vol, dur) => {
        const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
        const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0004, t + dur);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .02);
      };
      ruido(t0, 2300, .13, .035); corpo(t0, 520, 210, .11, .06);
      ruido(t0 + .075, 1500, .08, .045); corpo(t0 + .075, 330, 140, .08, .08);
    } catch (e) { try { sfx('click'); } catch (_) {} }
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

  // ---------- Visor: a pessoa enquadra e decide quando fotografar ----------
  let visor = null;
  function geometriaVisor() {
    const lado = Math.round(Math.max(180, Math.min(SW * .86, SH - 330, 640)));
    return { lado, x: Math.round((SW - lado) / 2), y: Math.round(Math.max(62, (SH - lado) / 2 - 60)) };
  }
  function posicionarJanela() {
    if (!visor) return; const G = geometriaVisor(), j = visor.el.querySelector('.visor-janela');
    j.style.left = G.x + 'px'; j.style.top = G.y + 'px'; j.style.width = j.style.height = G.lado + 'px'; visor.G = G;
    S.visorRect = { cx: G.x + G.lado / 2, cy: G.y + G.lado / 2, w: G.lado, h: G.lado };
  }
  // Abre já mostrando o formigueiro inteiro; com "suave", desliza até lá (botão de reenquadrar).
  function enquadrarNinho(suave) {
    const q = enquadramento(), G = geometriaVisor(), sc = G.lado / q.lado, z = sc / baseScale();
    const cxs = G.x + G.lado / 2, cys = G.y + G.lado / 2;
    S.eventFocus = null; S.follow = null; S.zoomTarget = 0; S.waterFollow = null;
    const alvo = { x: q.x - (cxs - SW / 2) / sc, y: q.y - (cys - SH / 2) / sc, z };
    if (suave) { S.eventCamera = alvo; return; }
    S.eventCamera = null; cam.x = alvo.x; cam.y = alvo.y; cam.z = alvo.z; clampCam();
  }
  // Zoom do visor: escala logarítmica, ancorada no centro da janela.
  function faixaZoom() { const a = camZMin(), b = Math.max(a * 1.01, 4); return { a, b }; }
  function zoomVisor(z) {
    if (!visor) return; const G = visor.G || geometriaVisor(), f = faixaZoom();
    S.eventCamera = null; zoomTo(clamp(z, f.a, f.b), G.x + G.lado / 2, G.y + G.lado / 2);
  }
  function passoZoom(k) { const alvo = (S.zoomTarget || cam.z) * k; zoomVisor(alvo); try { sfx('click'); } catch (_) {} }
  function sincronizarZoom() {
    if (!visor) return;
    const f = faixaZoom(), z = S.zoomTarget || cam.z, t = clamp(Math.log(z / f.a) / Math.log(f.b / f.a), 0, 1);
    if (!visor.arrastandoZoom) visor.escala.value = String(Math.round(t * 1000));
    visor.escala.style.setProperty('--p', (t * 100).toFixed(1) + '%');
    const q = enquadramento(), G = visor.G || geometriaVisor(), base = (G.lado / q.lado) / baseScale(), x = cam.z / base;
    visor.rotulo.textContent = (x < 9.95 ? x.toFixed(1).replace('.0', '') : Math.round(x)) .toString().replace('.', ',') + '×';
    visor.raf = requestAnimationFrame(sincronizarZoom);
  }
  function sairVisor(restaurar) {
    if (!visor) return; const v = visor; visor = null; cancelAnimationFrame(v.raf); S.visorRect = null;
    if (v.tool && S.tool === 'hand') S.tool = v.tool;
    document.body.classList.remove('foto-modo'); removeEventListener('keydown', teclasVisor, true); removeEventListener('resize', posicionarJanela);
    v.el.classList.add('saindo'); setTimeout(() => v.el.remove(), 240);
    if (restaurar) S.eventCamera = { x: v.cam.x, y: v.cam.y, z: v.cam.z };
  }
  function teclasVisor(e) {
    if (!visor) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); sairVisor(true); try { sfx('menuWood'); } catch (_) {} }
    else if (e.key === 'Enter' || e.key === ' ') { if (e.target && e.target.classList && e.target.classList.contains('visor-escala') && e.key === ' ') return; e.preventDefault(); e.stopPropagation(); disparar(); }
    else if (e.key === '+' || e.key === '=') { e.preventDefault(); passoZoom(1.25); }
    else if (e.key === '-' || e.key === '_') { e.preventDefault(); passoZoom(.8); }
  }
  function disparar() {
    if (!visor) return;
    const G = visor.G || geometriaVisor(), sc = scale();
    const alvo = { x: cam.x + (G.x + G.lado / 2 - SW / 2) / sc, y: cam.y + (G.y + G.lado / 2 - SH / 2) / sc, lado: G.lado / sc };
    somObturador();
    const flash = document.createElement('div'); flash.className = 'foto-flash'; document.body.appendChild(flash); setTimeout(() => flash.remove(), 700);
    sairVisor(false);
    requestAnimationFrame(() => mostrarPolaroid(montarPolaroid(fotografar(alvo))));
  }
  function abrir() {
    if (aberta || visor || S.mode !== 'play') return;
    try { audioInit(); sfx('uiDrop'); } catch (e) {}
    const el = document.createElement('div'); el.className = 'foto-visor';
    el.innerHTML = '<div class="visor-janela"><i></i><i></i><i></i><i></i></div>'
      + '<p class="visor-dica">Arraste para mover · pinça ou barra para dar zoom</p>'
      + '<div class="visor-zoom"><button type="button" class="visor-menos" aria-label="Afastar" title="Afastar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 12h12"/></svg></button>'
      + '<input type="range" class="visor-escala" min="0" max="1000" step="1" aria-label="Zoom da câmera">'
      + '<button type="button" class="visor-mais" aria-label="Aproximar" title="Aproximar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 12h12M12 6v12"/></svg></button>'
      + '<span class="visor-x">1×</span></div>'
      + '<div class="visor-barra"><button type="button" class="visor-cancelar" aria-label="Cancelar foto" title="Cancelar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>'
      + '<button type="button" class="visor-disparo" aria-label="Tirar a foto" title="Tirar a foto"><span></span></button>'
      + '<button type="button" class="visor-reenquadrar" aria-label="Enquadrar o formigueiro inteiro" title="Enquadrar tudo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button></div>';
    document.body.appendChild(el); document.body.classList.add('foto-modo');
    // No visor, arrastar só move a câmera: nada de cavar ou aterrar sem querer.
    visor = { el, cam: { x: cam.x, y: cam.y, z: cam.z }, G: null, tool: S.tool };
    if (S.tool !== 'hand') S.tool = 'hand';
    posicionarJanela(); enquadrarNinho();
    el.querySelector('.visor-disparo').onclick = disparar;
    el.querySelector('.visor-cancelar').onclick = () => { sairVisor(true); try { sfx('menuWood'); } catch (_) {} };
    el.querySelector('.visor-reenquadrar').onclick = () => { enquadrarNinho(true); try { sfx('click'); } catch (_) {} };
    visor.escala = el.querySelector('.visor-escala'); visor.rotulo = el.querySelector('.visor-x');
    el.querySelector('.visor-mais').onclick = () => passoZoom(1.25);
    el.querySelector('.visor-menos').onclick = () => passoZoom(.8);
    visor.escala.addEventListener('pointerdown', () => { visor.arrastandoZoom = true; });
    visor.escala.addEventListener('input', () => { const f = faixaZoom(), t = +visor.escala.value / 1000; zoomVisor(f.a * Math.pow(f.b / f.a, t)); });
    const solta = () => { if (visor) visor.arrastandoZoom = false; };
    visor.escala.addEventListener('pointerup', solta); visor.escala.addEventListener('pointercancel', solta); visor.escala.addEventListener('change', solta);
    visor.raf = requestAnimationFrame(sincronizarZoom);
    addEventListener('keydown', teclasVisor, true); addEventListener('resize', posicionarJanela);
    el.querySelector('.visor-disparo').focus({ preventScroll: true });
  }

  function mostrarPolaroid(pol) {
    {
      const el = document.createElement('div'); el.className = 'foto-camada'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Foto do formigueiro');
      el.innerHTML = '<div class="foto-cartao"></div><div class="foto-acoes">'
        + '<button type="button" data-f="share"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="m8.4 10.7 7.2-4.2M8.4 13.3l7.2 4.2"/></svg>Compartilhar</button>'
        + '<button type="button" data-f="save"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19h14"/></svg>Baixar</button>'
        + '<button type="button" data-f="again" class="foto-fechar">Outra foto</button>'
        + '<button type="button" data-f="close" class="foto-fechar">Fechar</button></div>';
      pol.setAttribute('aria-label', `Polaroid de ${nomeColonia()}, dia ${diaAtual()}, ${populacao()} formigas`);
      el.querySelector('.foto-cartao').appendChild(pol);
      document.body.appendChild(el); aberta = el;
      addEventListener('keydown', teclas, true);
      el.addEventListener('click', e => { if (e.target === el) fechar(); });
      el.querySelector('[data-f="close"]').onclick = fechar;
      el.querySelector('[data-f="again"]').onclick = () => { fechar(); setTimeout(abrir, 280); };
      el.querySelector('[data-f="save"]').onclick = async () => {
        const b = await blobDe(pol); if (!b) return;
        const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nomeArquivo(); document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000); try { sfx('click'); } catch (e) {}
      };
      el.querySelector('[data-f="share"]').onclick = async () => {
        const b = await blobDe(pol); if (!b) return;
        const f = new File([b], nomeArquivo(), { type: 'image/jpeg' });
        try {
          if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], title: nomeColonia(), text: `${nomeColonia()} · dia ${diaAtual()} · Meu, Formigueiro` });
          else el.querySelector('[data-f="save"]').click();
        } catch (e) { /* compartilhamento cancelado */ }
      };
      el.querySelector('[data-f="save"]').focus({ preventScroll: true });
    }
  }

  window.MF_FOTO = { abrir, fechar, disparar, montarPolaroid, fotografar };
})();
