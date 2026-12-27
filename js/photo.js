// Foto Polaroid do formigueiro: enquadra o ninho inteiro (câmera afastada) e monta
// uma Polaroid com nome, dia e população na faixa larga de baixo.
(function () {
  'use strict';

  const SAIDA = 1080;          // lado da foto quadrada, em pixels
  const MARGEM = 56;           // borda fina da Polaroid
  const FAIXA = 330;           // faixa larga de baixo, com as informações
  let aberta = null;
  // Stories (9:16): a Polaroid inteira vira 1080×1920. Os textos ficam dentro da área segura do
  // Instagram (≈250 px livres no topo, 340 px embaixo e 65 px nas laterais); embaixo sobra só papel.
  const STORY = { H: 1920, BAIXO: 340, FAIXA: 310, LADO: 80 };
  const STORY_ASPECTO = (SAIDA - MARGEM * 2) / (STORY.H - STORY.BAIXO - STORY.FAIXA - MARGEM);

  function diaAtual() { return Math.floor(colony.time / DAY) + 1; }
  function populacao() { return ants.reduce((n, a) => n + (a.dead ? 0 : 1), 0); }
  function nomeColonia() { try { const n = SLOTS.current ? SLOTS.nameOf() : ''; return n && !/\bnull\b/.test(n) ? n : 'Meu formigueiro'; } catch (e) { return 'Meu formigueiro'; } }

  // Retângulo do mundo que mostra todo o ninho, o monte e um pouco de céu, em formato quadrado.
  // Retângulo do mundo com todo o ninho, os montes e um pouco de céu. A proporção vai de quadrada
  // a paisagem (até 16:10) para formigueiros largos caberem inteiros sem sobrar terra embaixo.
  const ASPECTO_MAX = 1.6;
  function enquadramento(Af) {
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
    const l = x0 * CS, r = (x1 + 1) * CS, t = (topo - 16) * CS, b = Math.min(GH - 2, y1 + 7) * CS;
    const altMax = (WH - 2 * CS) - (-240);
    let A = Af || clamp((r - l) / Math.max(1, b - t), 1, ASPECTO_MAX);
    let w = Math.max(r - l, (b - t) * A), h = w / A;
    if (h > altMax) { h = altMax; w = Af ? h * A : Math.min(WW - 2 * CS, Math.max(r - l, h)); A = w / h; }
    if (w > WW - 2 * CS) { w = WW - 2 * CS; h = w / A; }
    const cx = (l + r) / 2, cy = (t + b) / 2;
    const qx = clamp(cx - w / 2, CS, Math.max(CS, WW - CS - w));
    const qy = clamp(cy - h / 2, -240, Math.max(-240, WH - 2 * CS - h));
    return { x: qx + w / 2, y: qy + h / 2, w, h, A: w / h };
  }

  // Renderiza o mundo uma vez, fora da tela, com a câmera afastada, e devolve a imagem quadrada.
  function fotografar(alvo) {
    const q = alvo || enquadramento(), dpr = 1.5, css = SAIDA / dpr, altPx = Math.round(SAIDA * q.h / q.w);
    const salvo = { SW, SH, DPR, w: canvas.width, h: canvas.height, x: cam.x, y: cam.y, z: cam.z, ev: S.eventCamera, zt: S.zoomTarget };
    let foto = null;
    try {
      SW = css; SH = altPx / dpr; DPR = dpr; canvas.width = SAIDA; canvas.height = altPx; S.vignette = null;
      S.eventCamera = null; S.zoomTarget = 0;
      cam.x = q.x; cam.y = q.y; cam.z = (css / q.w) / baseScale();
      render(0,true); // mesma extensão visual do visor, sem mudar o mundo
      foto = makeCanvas(SAIDA, altPx); foto.getContext('2d').drawImage(canvas, 0, 0);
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

  function montarPolaroid(foto, story) {
    const lado = SAIDA - MARGEM * 2, W = SAIDA;
    const altF = story ? STORY.H - STORY.BAIXO - STORY.FAIXA - MARGEM : foto ? Math.round(lado * foto.height / foto.width) : lado;
    const H = story ? STORY.H : MARGEM + altF + FAIXA;
    const c = makeCanvas(W, H), g = c.getContext('2d');
    // Papel da Polaroid com textura leve.
    const papel = g.createLinearGradient(0, 0, 0, H); papel.addColorStop(0, '#fdfaf2'); papel.addColorStop(1, '#f5efe0');
    g.fillStyle = papel; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) { const r = hash1(i * 7.13), s = hash1(i * 3.71); g.fillStyle = `rgba(120,96,60,${.018 + s * .03})`; g.fillRect(hash1(i * 1.37) * W, r * H, 1.4, 1.4); }
    // Foto com sombra interna discreta.
    if (foto) g.drawImage(foto, MARGEM, MARGEM, lado, altF);
    else { g.fillStyle = '#5a3b26'; g.fillRect(MARGEM, MARGEM, lado, altF); }
    const sombra = g.createLinearGradient(0, MARGEM, 0, MARGEM + 26); sombra.addColorStop(0, 'rgba(40,24,10,.22)'); sombra.addColorStop(1, 'rgba(40,24,10,0)');
    g.fillStyle = sombra; g.fillRect(MARGEM, MARGEM, lado, 26);
    g.strokeStyle = 'rgba(60,40,20,.16)'; g.lineWidth = 2; g.strokeRect(MARGEM + 1, MARGEM + 1, lado - 2, altF - 2);
    c._foto = { x: MARGEM / W, y: MARGEM / H, w: lado / W, h: altF / H };
    // Faixa larga com as informações de recordação.
    const x = story ? STORY.LADO : MARGEM + 6, base = MARGEM + altF, dir = story ? W - STORY.LADO : MARGEM + lado - 6, larg = dir - x;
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
    g.fillText('Criado por Davi Caetano', dir, story ? H - STORY.BAIXO - 18 : H - 30);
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
  // Som do obturador: o arquivo de câmera escolhido pelo Davi, tocado pelo volume geral do jogo.
  let somBuf = null, somCarregando = null;
  function carregarSom() {
    if (somBuf || somCarregando) return somCarregando;
    try { audioInit(); } catch (_) {}
    if (!SND.ctx) return null;
    somCarregando = fetch('assets/sons/obturador.mp3').then(r => r.arrayBuffer()).then(b => new Promise((ok, err) => SND.ctx.decodeAudioData(b, ok, err)))
      .then(buf => (somBuf = buf)).catch(e => { somCarregando = null; console.warn('Som da foto', e); });
    return somCarregando;
  }
  function somObturador() {
    try {
      audioInit(); const c = SND.ctx, out = SND.master; if (!c || !out) return;
      if (c.state === 'suspended') c.resume();
      const tocar = () => { const s = c.createBufferSource(); s.buffer = somBuf; const g = c.createGain(); g.gain.value = 1.6; s.connect(g); g.connect(out); s.start(); };
      if (somBuf) tocar(); else { const p = carregarSom(); if (p) p.then(() => somBuf && tocar()); }
    } catch (e) { try { sfx('click'); } catch (_) {} }
  }

  function nomeArquivo() {
    const base = nomeColonia().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'formigueiro';
    return `meu-formigueiro-${base}-dia-${diaAtual()}.jpg`;
  }

  function blobDe(c) { return new Promise(r => c.toBlob(b => r(b), 'image/jpeg', .92)); }

  function fechar(outra) {
    if (!aberta) return;
    if (ampliada) { ampliada.remove(); ampliada = null; }
    const el = aberta; aberta = null;
    if (!outra) { retomar(); if (visor0) { S.eventCamera = { ...visor0 }; visor0 = null; } }
    el.classList.add('saindo');
    try { audioInit(); sfx('menuWood'); } catch (e) {}
    setTimeout(() => el.remove(), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260);
    removeEventListener('keydown', teclas, true);
  }
  function teclas(e) {
    if (e.key !== 'Escape' || !aberta) return; e.preventDefault(); e.stopPropagation();
    if (ampliada) reduzir(); else fechar();
  }
  // Tocar na Polaroid abre em tela cheia; tocar de novo (ou fora) volta.
  let ampliada = null;
  function ampliar(pol) {
    if (ampliada) return;
    const el = document.createElement('div'); el.className = 'foto-ampliada'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Foto em tela cheia');
    const img = new Image(); img.alt = pol.getAttribute('aria-label') || 'Foto do formigueiro'; img.src = pol.toDataURL('image/jpeg', .92);
    el.appendChild(img); document.body.appendChild(el); ampliada = el;
    el.addEventListener('click', reduzir);
    try { sfx('click'); } catch (_) {}
  }
  function reduzir() {
    if (!ampliada) return; const el = ampliada; ampliada = null;
    el.classList.add('saindo'); setTimeout(() => el.remove(), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 200);
  }

  // ---------- Visor: a pessoa enquadra e decide quando fotografar ----------
  let visor = null, pausaAnterior = null, formato = 'auto';
  // Formatos que a pessoa pode escolher; "Auto" ajusta ao formigueiro (quadrado até 16:10).
  const FORMATOS = [['auto', 'Auto', 0], ['1:1', '1:1', 1], ['4:5', '4:5', .8], ['9:16', '9:16', STORY_ASPECTO], ['4:3', '4:3', 4 / 3], ['16:9', '16:9', 16 / 9]];
  function aspectoForcado() { const f = FORMATOS.find(f => f[0] === formato); return f && f[2] ? f[2] : 0; }
  function escolherFormato(id) {
    if (!visor || id === formato && visor.el.querySelector('.visor-formatos .on')) return;
    formato = id; const Af = aspectoForcado(); visor.A = Af || enquadramento().A;
    visor.el.querySelectorAll('.visor-formatos button').forEach(b => { const on = b.dataset.fmt === id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    posicionarJanela(); enquadrarNinho(true);
  }
  // Enquanto a câmera está aberta (visor e Polaroid), a simulação para e o som ambiente se cala.
  function pausar() { if (pausaAnterior === null) pausaAnterior = !!S.paused; S.paused = true; S.fotoSilencio = true; }
  function retomar() { if (pausaAnterior !== null && S.mode === 'play') S.paused = pausaAnterior; pausaAnterior = null; S.fotoSilencio = false; }
  function geometriaVisor() {
    const A = (visor && visor.A) || 1;
    let w = Math.min(SW * (A > 1.05 ? .94 : .86), 640 * A), h = w / A;
    const hMax = Math.max(160, SH - 360); if (h > hMax) { h = hMax; w = h * A; }
    w = Math.round(w); h = Math.round(h);
    return { w, h, lado: w, x: Math.round((SW - w) / 2), y: Math.round(Math.max(104, (SH - h) / 2 - 50)) };
  }
  function posicionarJanela() {
    if (!visor) return; const G = geometriaVisor(), j = visor.el.querySelector('.visor-janela');
    j.style.left = G.x + 'px'; j.style.top = G.y + 'px'; j.style.width = G.w + 'px'; j.style.height = G.h + 'px'; visor.G = G;
    S.visorRect = { cx: G.x + G.w / 2, cy: G.y + G.h / 2, w: G.w, h: G.h };
  }
  // Abre já mostrando o formigueiro inteiro; com "suave", desliza até lá (botão de reenquadrar).
  function enquadrarNinho(suave) {
    const q = enquadramento(aspectoForcado()), G = geometriaVisor(), sc = G.w / q.w, z = sc / baseScale();
    const cxs = G.x + G.w / 2, cys = G.y + G.h / 2;
    S.eventFocus = null; S.follow = null; S.zoomTarget = 0; S.waterFollow = null;
    const alvo = { x: q.x - (cxs - SW / 2) / sc, y: q.y - (cys - SH / 2) / sc, z };
    if (suave) { S.eventCamera = alvo; return; }
    S.eventCamera = null; cam.x = alvo.x; cam.y = alvo.y; cam.z = alvo.z; clampCam();
  }
  // Zoom do visor: escala logarítmica, ancorada no centro da janela.
  // Rodinha de zoom (estilo câmera de celular): arrasta de lado e o disco gira sob o marcador.
  // u = log2(zoom relativo ao formigueiro inteiro); 1× = tudo enquadrado.
  function faixaZoom() { const a = camZMin(), b = Math.max(a * 1.01, 4); return { a, b }; }
  function zEnquadra() { const q = enquadramento(aspectoForcado()), G = (visor && visor.G) || geometriaVisor(); return (G.w / q.w) / baseScale(); }
  function zoomVisor(z, imediato) {
    if (!visor) return; const G = visor.G || geometriaVisor(), f = faixaZoom(); z = clamp(z, f.a, f.b);
    S.eventCamera = null; zoomTo(z, G.x + G.w / 2, G.y + G.h / 2);
    if (imediato) { cam.z = lerp(cam.z, z, .55); }
  }
  function passoZoom(k) { zoomVisor((S.zoomTarget || cam.z) * k); tique(true); }
  let ultimoTique = 0;
  function tique(forte) {
    const agora = performance.now(); if (agora - ultimoTique < 28) return; ultimoTique = agora;
    try { navigator.vibrate && navigator.vibrate(forte ? 9 : 3); } catch (_) {}
    try {
      const c = SND.ctx, out = SND.master; if (!c || !out) return; const t = c.currentTime + .005;
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(forte ? 1500 : 2100, t);
      const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(forte ? .035 : .018, t + .002); g.gain.exponentialRampToValueAtTime(.0003, t + .02);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + .03);
    } catch (_) {}
  }
  const PASSO_U = .1, PX_U = 150; // uma marquinha a cada 0,1 de log2; 150 px de dedo dobram o zoom
  function desenharRoda() {
    if (!visor) return;
    const cv = visor.roda, dpr = Math.min(3, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const zf = zEnquadra(), f = faixaZoom(), uMin = Math.log2(f.a / zf), uMax = Math.log2(f.b / zf);
    const u = visor.arrasto ? visor.u : Math.log2((S.zoomTarget || cam.z) / zf);
    if (!visor.arrasto) visor.u = u;
    // marquinha atravessada → tique
    const idx = Math.round(u / PASSO_U); if (visor.idx !== undefined && idx !== visor.idx && visor.arrasto) tique(Math.abs(idx * PASSO_U - Math.round(idx * PASSO_U)) < 1e-6);
    visor.idx = idx;
    const cx = w / 2, R = w * .95, topo = 34;
    const k0 = Math.ceil((u - w / PX_U) / PASSO_U), k1 = Math.floor((u + w / PX_U) / PASSO_U);
    g.lineCap = 'round'; g.textAlign = 'center'; g.font = '700 11px "Trebuchet MS",system-ui,sans-serif';
    for (let k = k0; k <= k1; k++) {
      const uk = k * PASSO_U; if (uk < uMin - 1e-6 || uk > uMax + 1e-6) continue;
      const ang = ((uk - u) * PX_U) / R; if (Math.abs(ang) > 1.25) continue;
      const x = cx + R * Math.sin(ang), y = topo + R * (1 - Math.cos(ang));
      const a = Math.max(0, Math.cos(ang * 1.25)) ** 1.6, inteiro = Math.abs(uk - Math.round(uk)) < 1e-6;
      const meio = !inteiro && Math.abs(uk * 2 - Math.round(uk * 2)) < 1e-6, L = inteiro ? 15 : meio ? 10 : 6;
      g.save(); g.translate(x, y); g.rotate(ang); g.strokeStyle = `rgba(255,248,232,${(inteiro ? .95 : .55) * a})`; g.lineWidth = inteiro ? 2.4 : 1.4;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, L); g.stroke();
      if (inteiro) { g.fillStyle = `rgba(255,248,232,${.85 * a})`; g.fillText(Math.round(Math.pow(2, uk) * 10) / 10 + '×', 0, L + 13); }
      g.restore();
    }
    // marcador fixo no centro
    g.fillStyle = '#ffd36b'; g.beginPath(); g.moveTo(cx - 6, topo - 9); g.lineTo(cx + 6, topo - 9); g.lineTo(cx, topo - 2); g.closePath(); g.fill();
    g.strokeStyle = '#ffd36b'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(cx, topo - 1); g.lineTo(cx, topo + 18); g.stroke();
    const x = Math.pow(2, u);
    visor.rotulo.textContent = (x < 9.95 ? (Math.round(x * 10) / 10).toFixed(1).replace(/\.0$/, '') : Math.round(x)).toString().replace('.', ',') + '×';
  }
  function sincronizarZoom() { if (!visor) return; desenharRoda(); visor.raf = requestAnimationFrame(sincronizarZoom); }
  function ligarRoda(cv) {
    let px = 0, id = null, vel = 0, tAnt = 0;
    const aplicar = () => { const zf = zEnquadra(), f = faixaZoom(); visor.u = clamp(visor.u, Math.log2(f.a / zf), Math.log2(f.b / zf)); zoomVisor(zf * Math.pow(2, visor.u), true); };
    cv.addEventListener('pointerdown', e => {
      if (!visor) return; e.preventDefault(); id = e.pointerId; cv.setPointerCapture(id); px = e.clientX; tAnt = performance.now(); vel = 0;
      visor.arrasto = true; cancelAnimationFrame(visor.inercia);
    });
    cv.addEventListener('pointermove', e => {
      if (!visor || e.pointerId !== id) return; const dx = e.clientX - px, agora = performance.now(); px = e.clientX;
      visor.u -= dx / PX_U; vel = -dx / PX_U / Math.max(8, agora - tAnt) * 16; tAnt = agora; aplicar();
    });
    const soltar = e => {
      if (!visor || e.pointerId !== id) return; id = null;
      const deslizar = () => { if (!visor) return; vel *= .9; if (Math.abs(vel) < .002) { visor.arrasto = false; return; } visor.u += vel; aplicar(); visor.inercia = requestAnimationFrame(deslizar); };
      if (Math.abs(vel) > .01 && !matchMedia('(prefers-reduced-motion: reduce)').matches) deslizar(); else visor.arrasto = false;
    };
    cv.addEventListener('pointerup', soltar); cv.addEventListener('pointercancel', soltar);
    cv.addEventListener('dblclick', () => { visor.arrasto = false; enquadrarNinho(true); tique(true); });
    cv.addEventListener('wheel', e => { e.preventDefault(); passoZoom(e.deltaY < 0 ? 1.12 : 1 / 1.12); }, { passive: false });
  }
  function sairVisor(restaurar) {
    if (!visor) return; const v = visor; visor = null; cancelAnimationFrame(v.raf); cancelAnimationFrame(v.inercia); S.visorRect = null;
    if (v.tool && S.tool === 'hand') S.tool = v.tool;
    document.body.classList.remove('foto-modo'); removeEventListener('keydown', teclasVisor, true); removeEventListener('resize', posicionarJanela);
    v.el.classList.add('saindo'); setTimeout(() => v.el.remove(), 240);
    if (restaurar) { S.eventCamera = { x: v.cam.x, y: v.cam.y, z: v.cam.z }; visor0 = null; retomar(); }
  }
  function teclasVisor(e) {
    if (!visor) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); sairVisor(true); try { sfx('menuWood'); } catch (_) {} }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); disparar(); }
    else if (e.key === '+' || e.key === '=') { e.preventDefault(); passoZoom(1.25); }
    else if (e.key === '-' || e.key === '_') { e.preventDefault(); passoZoom(.8); }
  }
  function disparar() {
    if (!visor) return;
    const G = visor.G || geometriaVisor(), sc = scale();
    const alvo = { x: cam.x + (G.x + G.w / 2 - SW / 2) / sc, y: cam.y + (G.y + G.h / 2 - SH / 2) / sc, w: G.w / sc, h: G.h / sc };
    somObturador();
    const flash = document.createElement('div'); flash.className = 'foto-flash'; document.body.appendChild(flash); setTimeout(() => flash.remove(), 700);
    visor0 = visor.cam; sairVisor(false);
    const story = formato === '9:16', momentos = momentosAgora();
    requestAnimationFrame(() => mostrarPolaroid(montarPolaroid(fotografar(alvo), story), momentos));
  }
  let visor0 = null; // câmera de antes da primeira foto, para voltar a ela depois de "Outra foto"
  function abrir() {
    if (aberta || visor || S.mode !== 'play') return;
    try { audioInit(); sfx('uiDrop'); } catch (e) {}
    const el = document.createElement('div'); el.className = 'foto-visor';
    el.innerHTML = '<div class="visor-janela"><i></i><i></i><i></i><i></i></div>'
      + '<p class="visor-dica">Arraste para mover. Use a roda do mouse para dar zoom.</p>'
      + '<div class="visor-formatos" role="group" aria-label="Formato da foto">' + FORMATOS.map(f => '<button type="button" data-fmt="' + f[0] + '" aria-pressed="false"' + (f[0] === '9:16' ? ' title="9:16, bom para os Stories: os textos ficam fora da área coberta pelo Instagram"' : '') + '><i style="--a:' + (f[0] === '9:16' ? .5625 : f[2] || 1.3) + '"></i>' + f[1] + '</button>').join('') + '</div>'
      + '<div class="visor-zoom"><span class="visor-x" aria-live="polite">1×</span><canvas class="visor-roda" role="slider" aria-label="Rodinha de zoom: arraste para os lados" tabindex="-1"></canvas></div>'
      + '<div class="visor-barra"><button type="button" class="visor-cancelar" aria-label="Cancelar foto" title="Cancelar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>'
      + '<button type="button" class="visor-disparo" aria-label="Tirar a foto" title="Tirar a foto"><span></span></button>'
      + '<button type="button" class="visor-reenquadrar" aria-label="Enquadrar o formigueiro inteiro" title="Enquadrar tudo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button></div>';
    document.body.appendChild(el); document.body.classList.add('foto-modo');
    // No visor, arrastar só move a câmera: nada de cavar ou aterrar sem querer.
    pausar(); carregarSom();
    visor = { el, cam: visor0 || { x: cam.x, y: cam.y, z: cam.z }, G: null, tool: S.tool, A: aspectoForcado() || enquadramento().A };
    el.querySelectorAll('.visor-formatos button').forEach(b => { const on = b.dataset.fmt === formato; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
      b.onclick = () => { escolherFormato(b.dataset.fmt); try { sfx('click'); } catch (_) {} }; });
    if (S.tool !== 'hand') S.tool = 'hand';
    posicionarJanela(); enquadrarNinho();
    el.querySelector('.visor-disparo').onclick = disparar;
    el.querySelector('.visor-cancelar').onclick = () => { sairVisor(true); try { sfx('menuWood'); } catch (_) {} };
    el.querySelector('.visor-reenquadrar').onclick = () => { enquadrarNinho(true); try { sfx('click'); } catch (_) {} };
    visor.roda = el.querySelector('.visor-roda'); visor.rotulo = el.querySelector('.visor-x'); ligarRoda(visor.roda);
    visor.raf = requestAnimationFrame(sincronizarZoom);
    addEventListener('keydown', teclasVisor, true); addEventListener('resize', posicionarJanela);
    el.querySelector('.visor-disparo').focus({ preventScroll: true });
  }

  function mostrarPolaroid(pol, momentos) {
    {
      const el = document.createElement('div'); el.className = 'foto-camada'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Foto do formigueiro');
      el.innerHTML = '<div class="foto-cartao"></div><div class="foto-acoes">'
        + '<button type="button" data-f="share"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="m8.4 10.7 7.2-4.2M8.4 13.3l7.2 4.2"/></svg>Compartilhar</button>'
        + '<button type="button" data-f="save"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19h14"/></svg>Baixar</button>'
        + '<button type="button" data-f="again" class="foto-fechar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.4 6.4 9.5 4.8c.3-.5.8-.8 1.4-.8h2.2c.6 0 1.1.3 1.4.8l1.1 1.6"/><rect x="3" y="6.4" width="18" height="13.4" rx="3.6"/><path d="M14.6 11.6a2.9 2.9 0 1 0 .3 2.6"/><path d="M15 9.6v2.2h-2.2"/></svg>Outra foto</button>'
        + '</div>'
        + '<button type="button" data-f="close" class="foto-x" aria-label="Fechar" title="Fechar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7.5 7.5 9 9M16.5 7.5l-9 9"/></svg></button>';
      pol.setAttribute('aria-label', `Polaroid de ${nomeColonia()}, dia ${diaAtual()}, ${populacao()} formigas`);
      el.querySelector('.foto-cartao').appendChild(pol);
      el.querySelector('.foto-cartao').style.width = `min(86vw, 460px, calc(62vh * ${(pol.width / pol.height).toFixed(3)}))`;
      document.body.appendChild(el); aberta = el;
      addEventListener('keydown', teclas, true);
      // Fora da foto e dos botões, qualquer toque fecha.
      el.addEventListener('click', e => { if (!e.target.closest('.foto-cartao,.foto-acoes button,.foto-x')) fechar(); });
      el.querySelector('.foto-cartao').addEventListener('click', () => ampliar(pol));
      // Revelação: a foto sai branquinha e a imagem aparece aos poucos.
      if (pol._foto) { const r = document.createElement('div'); r.className = 'foto-revelar'; const f = pol._foto;
        r.style.left = f.x * 100 + '%'; r.style.top = f.y * 100 + '%'; r.style.width = f.w * 100 + '%'; r.style.height = f.h * 100 + '%';
        el.querySelector('.foto-cartao').appendChild(r); r.addEventListener('animationend', () => r.remove()); }
      // Toda foto vai para o álbum da colônia; momentos especiais ganham um selinho.
      const aviso = document.createElement('p'); aviso.className = 'foto-guardada'; aviso.setAttribute('role', 'status'); el.appendChild(aviso);
      guardarNoAlbum(pol, momentos || []).then(res => {
        if (!res || !aviso.isConnected) return;
        const novos = res.novos.map(id => MOMENTOS.find(m => m[0] === id)?.[1]).filter(Boolean);
        aviso.innerHTML = '<span class="foto-ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.2 4L19 7"/></svg>Guardada no álbum</span>'
          + (res.novos.length ? '<span class="foto-momento">' + res.novos.map(id => { const m = MOMENTOS.find(x => x[0] === id); return m ? ic(m[4], 2) + esc(m[1]) : ''; }).join(' · ') + '</span>' : '');
        aviso.classList.add('on'); if (novos.length) { try { sfx('careReward'); } catch (_) {} }
      });
      el.querySelector('[data-f="close"]').onclick = () => fechar();
      el.querySelector('[data-f="again"]').onclick = () => { try { sfx('uiDrop'); } catch (_) {} fechar(true); setTimeout(abrir, 280); };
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


  // ================= Álbum de fotos =================
  // As fotos ficam no aparelho (IndexedDB), separadas por colônia. Momentos especiais são
  // cenas que só se completam quando fotografadas no instante certo.
  // [id, nome, dica, condição, ícone]
  const IC = {
    camera: '<path d="M8.4 6.4 9.5 4.8c.3-.5.8-.8 1.4-.8h2.2c.6 0 1.1.3 1.4.8l1.1 1.6"/><rect x="3" y="6.4" width="18" height="13.4" rx="3.6"/><circle cx="12" cy="13.1" r="3.5"/>',
    formiga: '<ellipse cx="12" cy="7" rx="2.2" ry="2"/><ellipse cx="12" cy="12" rx="1.8" ry="2.2"/><ellipse cx="12" cy="17.6" rx="2.8" ry="3.4"/><path d="M10 11 6 9M14 11l4-2M10 13l-4 2M14 13l4 2M11 5.4 9.5 3M13 5.4 14.5 3"/>',
    formigas: '<circle cx="8" cy="8" r="2"/><circle cx="16" cy="8" r="2"/><ellipse cx="8" cy="15" rx="2.6" ry="3.2"/><ellipse cx="16" cy="15" rx="2.6" ry="3.2"/>',
    coroa: '<path d="M4 17.5 3 7l5 4 4-6 4 6 5-4-1 10.5z"/><path d="M4.5 20h15"/>',
    chuva: '<path d="M7 15a4.5 4.5 0 1 1 1.3-8.8A5.5 5.5 0 0 1 18.5 8 3.6 3.6 0 0 1 17.5 15z"/><path d="m8 18-1 2.5M12.5 18l-1 2.5M17 18l-1 2.5"/>',
    lua: '<path d="M19.5 14.5A8 8 0 1 1 9.5 4.5a6.5 6.5 0 0 0 10 10z"/>',
    arco: '<path d="M3 18a9 9 0 0 1 18 0"/><path d="M6.5 18a5.5 5.5 0 0 1 11 0"/><path d="M10 18a2 2 0 0 1 4 0"/>',
    neve: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/><path d="m9.5 4.5 2.5 2 2.5-2M9.5 19.5l2.5-2 2.5 2"/>',
    asas: '<path d="M12 9c-2-4-7-5.5-9-4 0 4 3.5 7 9 7M12 9c2-4 7-5.5 9-4 0 4-3.5 7-9 7"/><path d="M12 8v11"/>',
    bolo: '<path d="M4 20h16v-7H4z"/><path d="M4 15.5c2 1.5 4 1.5 5.3 0 1.4 1.5 4 1.5 5.4 0 1.3 1.5 3.3 1.5 5.3 0M12 13V9"/><path d="M12 6.8c-.9-.9-.6-2.2 0-3 .6.8.9 2.1 0 3z"/>',
  };
  const T_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12l3 6-9 12L3 9Z"/><path d="M3 9h18M9 3l3 6 3-6M12 21 9 9m3 12 3-12"/></svg>';
  const ic = (k, sw) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (sw || 1.8) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[k] + '</svg>';
  const MOMENTOS = [
    ['primeira', 'Primeira foto', 'Tire a primeira foto', () => true, 'camera'],
    ['cem', '100 formigas', 'Fotografe com 100 formigas', s => s.pop >= 100, 'formiga'],
    ['quinhentas', '500 formigas', 'Fotografe com 500 formigas', s => s.pop >= 500, 'formigas'],
    ['mil', '1.000 formigas', 'Fotografe com 1.000 formigas', s => s.pop >= 1000, 'coroa'],
    ['chuva', 'Chuva', 'Fotografe enquanto chove', s => s.chuva > .25, 'chuva'],
    ['noite', 'Noite', 'Fotografe à noite', s => s.luz < .35, 'lua'],
    ['arcoiris', 'Arco-íris', 'Fotografe um arco-íris', s => s.arco, 'arco'],
    ['inverno', 'Inverno', 'Fotografe no inverno', s => s.estacao === 'inverno', 'neve'],
    ['revoada', 'Revoada', 'Fotografe a revoada', s => s.revoada, 'asas'],
    ['aniversario', '1 ano', 'Fotografe no 2º ano', s => s.ano >= 2, 'bolo'],
  ];
  function momentosAgora() {
    let snap = null; try { snap = ECO.snapshot(); } catch (e) {}
    const st = { pop: populacao(), chuva: colony.rain || 0, luz: (() => { try { return dayFactor(); } catch (e) { return 1; } })(),
      arco: (colony.rainbowT || 0) > 0, estacao: snap && snap.season ? snap.season.id : '', ano: snap && snap.year ? snap.year : 1,
      revoada: (typeof reproductives !== 'undefined') && reproductives.some(r => !r.dead && !['emerging', 'maturing', 'ready'].includes(r.state)) };
    return MOMENTOS.filter(m => { try { return m[3](st); } catch (e) { return false; } }).map(m => m[0]);
  }
  let dbP = null;
  function db() {
    if (dbP) return dbP;
    dbP = new Promise((ok, err) => {
      if (!('indexedDB' in window)) return err(new Error('sem IndexedDB'));
      const r = indexedDB.open('meu-formigueiro-album', 1);
      r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('fotos')) d.createObjectStore('fotos', { keyPath: 'id' }); };
      r.onsuccess = () => ok(r.result); r.onerror = () => err(r.error);
    }).catch(e => { dbP = null; throw e; });
    return dbP;
  }
  function tx(modo, fn) { return db().then(d => new Promise((ok, err) => { const t = d.transaction('fotos', modo), st = t.objectStore('fotos'); const res = fn(st); t.oncomplete = () => ok(res && res.result !== undefined ? res.result : res); t.onerror = () => err(t.error); })); }
  const slotAtual = () => { try { return String(SLOTS.current || 'sem-slot'); } catch (e) { return 'sem-slot'; } };
  function miniatura(pol) { const w = 360, h = Math.round(w * pol.height / pol.width), c = makeCanvas(w, h); c.getContext('2d').drawImage(pol, 0, 0, w, h); return new Promise(r => c.toBlob(b => r(b), 'image/jpeg', .8)); }
  async function guardarNoAlbum(pol, momentos) {
    try {
      if (!Array.isArray(colony.albumMomentos)) colony.albumMomentos = [];
      const id = Date.now(), blob = await new Promise(r => pol.toBlob(b => r(b), 'image/jpeg', .86)), mini = await miniatura(pol);
      const ja = new Set(colony.albumMomentos.map(m => m[0])), novos = momentos.filter(m => !ja.has(m));
      await tx('readwrite', st => st.put({ id, slot: slotAtual(), nome: nomeColonia(), dia: diaAtual(), pop: populacao(), momentos: novos, criado: new Date().toISOString(), blob, mini }));
      for (const m of novos) colony.albumMomentos.push([m, id]);
      colony.albumFotos = (colony.albumFotos || 0) + 1; try { saveSoon(); } catch (e) {}
      return { id, novos };
    } catch (e) { console.warn('Álbum', e); return null; }
  }
  function fotosDaColonia() { const slot = slotAtual(); return tx('readonly', st => st.getAll()).then(l => (l || []).filter(f => f.slot === slot).sort((a, b) => b.id - a.id)).catch(() => []); }
  let urlsAlbum = [];
  function liberarUrls() { urlsAlbum.forEach(u => URL.revokeObjectURL(u)); urlsAlbum = []; }
  const url = b => { const u = URL.createObjectURL(b); urlsAlbum.push(u); return u; };
  // Álbum em forma de livro: a mesma animação de virar página da História da colônia.
  const chev = d => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
  const IC_ACAO = {
    share: '<circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="m8.4 10.7 7.2-4.2M8.4 13.3l7.2 4.2"/>',
    save: '<path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19h14"/>',
    del: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>',
    zoom: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5M11 8.5v5M8.5 11h5"/>',
  };
  const icA = k => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC_ACAO[k] + '</svg>';
  let paiAlbum = null;
  async function abrirAlbum() {
    // O álbum abre depois de ler as fotos (assíncrono): guarda o menu de origem para o botão Voltar.
    if (typeof pendingModalParent !== 'undefined' && pendingModalParent) paiAlbum = pendingModalParent;
    else if (!(typeof modalParent !== 'undefined' && modalParent && !$('modal').hidden)) paiAlbum = null;
    const origem = $('sheet').firstElementChild, atual = colony;
    const fotos = (await fotosDaColonia()).reverse(), porId = new Map(fotos.map(f => [f.id, f]));
    // Uma troca rápida de aba, Voltar ou Fechar pode acontecer durante a leitura.
    if (S.mode !== 'play' || atual !== colony || origem !== $('sheet').firstElementChild ||
        $('sheet').inert || $('quickMenu').classList.contains('open') || ativo()) return;
    liberarUrls();
    const feitos = new Map((colony.albumMomentos || []).map(m => [m[0], m[1]]));
    const nM = MOMENTOS.filter(m => feitos.has(m[0])).length;
    const T = window.MF_TESOUROS, res = T ? T.resumo() : null, temAlgo = fotos.length || (res && (res.notas || res.tesouros));
    const capa = '<div class="hbook-cover album-capa"><span class="album-medalha"><img src="assets/album-medalha.webp" alt="" width="132" height="132" decoding="async" draggable="false"></span><strong class="album-ouro">Álbum</strong><span class="album-nome album-ouro">' + esc(nomeColonia()) + '</span>'
      + '<small class="album-capa-info">' + (temAlgo ? ic('camera') + ' ' + fotos.length + ' · ✦ ' + nM + '/' + MOMENTOS.length + (res ? ' · ◆ ' + res.tesouros + '/' + res.total : '') : 'Fotos, diário e tesouros aparecem aqui') + '</small>' + (temAlgo ? '<em>Deslize ou toque para abrir</em>' : '') + '</div>';
    const paginasFoto = fotos.map(f => ({ dia: f.dia || 0, foto: 1, html: (() => {
      const ms = (f.momentos || []).map(id => MOMENTOS.find(m => m[0] === id)).filter(Boolean);
      return '<article class="album-folha" data-foto="' + f.id + '"><img alt="Foto do dia ' + f.dia + '" src="' + url(f.mini || f.blob) + '">'
        + '<div class="album-legenda"><b>Dia ' + f.dia + '</b><span>' + ic('formiga') + (f.pop || 0).toLocaleString('pt-BR') + '</span>' + ms.map(m => '<i class="album-chip" title="' + esc(m[1]) + '">' + ic(m[4], 2) + '</i>').join('') + '</div>'
        + '<div class="album-folha-acoes"><button type="button" data-pa="zoom" aria-label="Ver em tela cheia" title="Ver">' + icA('zoom') + '</button><button type="button" data-pa="share" aria-label="Compartilhar" title="Compartilhar">' + icA('share') + '</button><button type="button" data-pa="save" aria-label="Baixar" title="Baixar">' + icA('save') + '</button><button type="button" data-pa="del" aria-label="Excluir" title="Excluir">' + icA('del') + '</button></div></article>';
    })() }));
    // Fotos e notas do diário em ordem: da mais recente para a mais antiga.
    const linha = paginasFoto.concat(T ? T.paginasDiario() : []).sort((a, b) => (b.dia - a.dia) || ((b.foto || 0) - (a.foto || 0)));
    const colecao = T ? T.paginasColecao() : [];
    const paginas = [capa, ...linha.map(p => p.html), ...colecao];
    const iColecao = 1 + linha.length;
    const abas = T ? '<div class="album-abas" role="group" aria-label="Ir para uma seção do álbum"><button type="button" data-ir="' + (linha.length ? 1 : 0) + '">' + ic('camera') + '<span>Fotos e notas</span><small>' + linha.length + '</small></button><button type="button" data-ir="' + iColecao + '">' + T_IC + '<span>Tesouros</span><small>' + res.tesouros + '/' + res.total + '</small></button></div>' : '';
    const momentos = MOMENTOS.map(m => '<button type="button" class="album-m' + (feitos.has(m[0]) ? ' feito' : '') + '" data-m="' + m[0] + '" aria-label="' + esc(m[1] + (feitos.has(m[0]) ? ': registrado' : ': ' + m[2])) + '">' + ic(m[4]) + '<small>' + esc(m[1]) + '</small></button>').join('');
    const livro = '<section class="hbook album-livro" aria-label="Álbum de fotos"><div class="hbook-stage" tabindex="0"></div><div class="hbook-nav"><button type="button" class="hbook-btn" data-dir="-1" aria-label="Página anterior">' + chev('M15 5l-7 7 7 7') + '</button><span class="hbook-count" aria-live="polite"></span><button type="button" class="hbook-btn" data-dir="1" aria-label="Próxima página">' + chev('M9 5l7 7-7 7') + '</button></div></section>';
    if (paiAlbum && typeof pendingModalParent !== 'undefined') pendingModalParent = paiAlbum;
    openModal('<div class="achievement-heading"><span class="achievement-badge">' + svg('album') + '</span><div><h2>Álbum e diário</h2><p class="small-note">' + ic('camera') + ' ' + fotos.length + ' · ✦ ' + nM + '/' + MOMENTOS.length + (res ? ' · ◆ ' + res.tesouros + '/' + res.total + ' tesouros' : ' momentos') + '</p></div></div>'
      + abas + livro + '<div class="album-ms" aria-label="Momentos especiais">' + momentos + '</div><p class="album-m-dica small-note" aria-live="polite"></p>'
      + '<div class="actions album-acoes3"><button type="button" id="albumFoto">' + ic('camera') + 'Tirar foto</button>' + (window.MF_PDF ? MF_PDF.botao('albumPdf') : '') + '<button class="primary" id="mClose">Fechar</button></div>', () => {
      installQuickTabs('journal', 'album');
      const sh = $('sheet'), stage = sh.querySelector('.hbook-stage');
      try { COLONY_HISTORY.openBook(paginas); } catch (e) { console.warn('Álbum', e); }
      sh.querySelectorAll('[data-ir]').forEach(b => b.onclick = () => { const k = +b.dataset.ir; if (k >= paginas.length) return; stage.irPara?.(k); });
      // Toque num tesouro ou visitante da coleção mostra a ficha abaixo do livro.
      stage.addEventListener('pointerdown', e => { if (e.target.closest('[data-tz],[data-fa]')) e.stopPropagation(); }, true);
      stage.addEventListener('pointerup', e => { if (e.target.closest('[data-tz],[data-fa]')) e.stopPropagation(); }, true);
      stage.addEventListener('click', e => {
        const b = e.target.closest('[data-tz],[data-fa]'); if (!b || !T) return; e.stopPropagation();
        const d = sh.querySelector('.album-m-dica'); stage.querySelectorAll('.tz-slot.sel').forEach(x => x.classList.remove('sel')); b.classList.add('sel');
        d.innerHTML = T.dica(b); try { sfx('uiPaper'); } catch (_) {}
      });
      // Botões dentro da folha não viram a página.
      stage.addEventListener('pointerdown', e => { if (e.target.closest('[data-pa]')) e.stopPropagation(); }, true);
      stage.addEventListener('click', e => {
        const b = e.target.closest('[data-pa]'); if (!b) return; e.stopPropagation();
        const f = porId.get(Number(b.closest('[data-foto]').dataset.foto)); if (!f) return;
        acaoFoto(f, b.dataset.pa, b);
      });
      sh.querySelectorAll('.album-m').forEach(b => b.onclick = () => {
        const m = MOMENTOS.find(x => x[0] === b.dataset.m), d = sh.querySelector('.album-m-dica');
        sh.querySelectorAll('.album-m').forEach(x => x.classList.toggle('sel', x === b));
        d.innerHTML = ic(m[4]) + '<b>' + esc(m[1]) + '</b> · ' + (feitos.has(m[0]) ? 'registrado ✦' : esc(m[2]));
        try { sfx('uiPaper'); } catch (_) {}
      });
      sh.querySelector('#albumFoto').onclick = () => { closeModal(); setTimeout(abrir, 360); };
      const bPdf = sh.querySelector('#albumPdf'); if (bPdf) bPdf.onclick = () => { try { sfx('uiDrop'); } catch (_) {} window.MF_PDF?.abrir('album', () => abrirAlbum()); };
    });
  }
  function nomeArquivoDe(f) { return `meu-formigueiro-${String(f.nome || 'formigueiro').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-dia-${f.dia}.jpg`; }
  async function acaoFoto(f, acao, b) {
    if (acao === 'zoom') return verFoto(f);
    if (acao === 'save') { const a = document.createElement('a'); a.href = url(f.blob); a.download = nomeArquivoDe(f); document.body.appendChild(a); a.click(); a.remove(); try { sfx('click'); } catch (_) {} return; }
    if (acao === 'share') {
      try { sfx('click'); } catch (_) {}
      const file = new File([f.blob], nomeArquivoDe(f), { type: 'image/jpeg' });
      try { if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: 'Meu Formigueiro' }); else acaoFoto(f, 'save'); } catch (e) {}
      return;
    }
    if (acao === 'del') {
      if (!b.classList.contains('confirmar')) { b.classList.add('confirmar'); b.title = 'Toque de novo para excluir'; try { sfx('uiPaper'); } catch (_) {} setTimeout(() => b.classList.remove('confirmar'), 2600); return; }
      try { await tx('readwrite', st => st.delete(f.id)); } catch (e) {}
      colony.albumMomentos = (colony.albumMomentos || []).map(m => m[1] === f.id ? [m[0], 0] : m); try { saveSoon(); sfx('menuWood'); } catch (e) {}
      abrirAlbum();
    }
  }
  function verFoto(f) {
    if (ampliada) return;
    const el = document.createElement('div'); el.className = 'foto-ampliada'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Foto do álbum');
    const img = new Image(); img.alt = `Foto do dia ${f.dia}`; img.src = url(f.blob);
    el.appendChild(img); document.body.appendChild(el); ampliada = el;
    el.addEventListener('click', reduzir);
    try { sfx('click'); } catch (_) {}
  }

  // A câmera está na tela (visor ou Polaroid)?
  function ativo() { return !!(visor || aberta || ampliada); }
  // Fecha a câmera de vez: botão voltar do celular, ida ao menu principal ou troca de tela.
  function encerrar() {
    if (visor) sairVisor(true);
    if (ampliada) { ampliada.remove(); ampliada = null; }
    if (aberta) fechar();
    document.querySelectorAll('.foto-visor,.foto-camada,.foto-flash,.foto-ampliada').forEach(e => e.remove());
    document.body.classList.remove('foto-modo'); S.visorRect = null;
  }
  // Botão voltar: primeiro sai da tela cheia, depois fecha a câmera.
  function voltar() { if (ampliada) reduzir(); else encerrar(); }
  // A capa do álbum usa uma versão leve do ícone (≈20 KB em vez de 1 MB), pré-carregada com o jogo ocioso.
  (window.requestIdleCallback || (f => setTimeout(f, 2500)))(() => { const i = new Image(); i.decoding = 'async'; i.src = 'assets/album-medalha.webp'; });
  window.MF_FOTO = { guardarNoAlbum, fotosDaColonia, MOMENTOS, abrirAlbum, momentosAgora, abrir, fechar, disparar, montarPolaroid, fotografar, ativo, encerrar, voltar };
})();
