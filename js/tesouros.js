'use strict';
// ============================================================
//  TESOUROS, VISITANTES RAROS E DIÁRIO DA COLÔNIA
//  - Tesouros escondidos na terra virgem: brilham quando um túnel
//    chega perto e são achados quando a escavação os expõe.
//  - Visitantes raros aparecem de vez em quando na superfície.
//  - Tudo vira nota "pregada" no álbum (diário) e entra na coleção.
//  Dados só em arrays/primitivos dentro de colony (compatível com saves v4).
// ============================================================
(() => {
  const RAR = {
    comum: { n: 'Comum', c: '#b98b5a', luz: '#ffe3b8', peso: 50, prof: [3, 40] },
    incomum: { n: 'Incomum', c: '#4f9e5c', luz: '#c9ffd2', peso: 30, prof: [10, 70] },
    raro: { n: 'Raro', c: '#3f7fd6', luz: '#cfe2ff', peso: 15, prof: [24, 110] },
    lendario: { n: 'Lendário', c: '#e0a21c', luz: '#fff0b0', peso: 5, prof: [45, 140] }
  };
  const CAT = { fossil: 'Fósseis', natureza: 'Natureza', mineral: 'Minerais', perdido: 'Objetos perdidos', vida: 'Vida do solo' };
  // [id, nome, categoria, raridade, curiosidade, recompensa]
  const ITENS = [
    ['ossinho', 'Ossinho de passarinho', 'fossil', 'comum', 'Ossos de aves são ocos e leves: ajudam no voo.', null],
    ['caramujo', 'Casca de caramujo', 'fossil', 'comum', 'A casca cresce em espiral junto com o caramujo durante toda a vida.', null],
    ['folhafossil', 'Folha fossilizada', 'fossil', 'incomum', 'Lama fina pode guardar o desenho de uma folha por milhões de anos.', null],
    ['amonite', 'Amonite', 'fossil', 'raro', 'Parente marinho das lulas, com concha em espiral. Viveu na época dos dinossauros.', null],
    ['trilobita', 'Trilobita', 'fossil', 'raro', 'Um dos primeiros animais com olhos complexos. Sumiu há 250 milhões de anos.', null],
    ['dente', 'Dente de tubarão fóssil', 'fossil', 'raro', 'Tubarões trocam de dente a vida toda, por isso seus fósseis são tão comuns no mundo.', null],
    ['garra', 'Garra de dinossauro', 'fossil', 'lendario', 'Uma garra curva de um pequeno dinossauro caçador. As formigas já existiam nessa época!', null],
    ['ambarformiga', 'Formiga presa no âmbar', 'fossil', 'lendario', 'Uma ancestral das cortadeiras guardada em resina por milhões de anos.', null],
    ['bolota', 'Bolota', 'natureza', 'comum', 'Fruto de carvalho cheio de reserva. Vira alimento para o jardim de fungos.', 'folhas'],
    ['raiz', 'Raiz gordinha', 'natureza', 'comum', 'Algumas raízes guardam amido para a planta brotar de novo depois da seca.', 'folhas'],
    ['ipe', 'Semente de ipê', 'natureza', 'incomum', 'A semente do ipê tem uma asinha que voa com o vento. Vai virar uma muda!', 'semente'],
    ['pinhao', 'Pinhão', 'natureza', 'incomum', 'Semente da araucária, muito querida pelas gralhas-azuis, que ajudam a plantá-la.', 'semente'],
    ['pequi', 'Caroço de pequi', 'natureza', 'incomum', 'Fruto típico do Cerrado mineiro. Cuidado com os espinhos do caroço!', 'semente'],
    ['jatoba', 'Semente de jatobá', 'natureza', 'raro', 'O jatobá pode viver centenas de anos. Sua semente é dura como pedra.', 'semente'],
    ['cogumelo', 'Cogumelo dourado', 'natureza', 'raro', 'Um fungo raro e muito nutritivo. As jardineiras vão aproveitá-lo.', 'folhas'],
    ['pedrinha', 'Pedrinha lisa de rio', 'mineral', 'comum', 'A água corrente arredonda as pedras devagar, ao longo de muitos anos.', null],
    ['quartzo', 'Cristal de quartzo', 'mineral', 'incomum', 'O mineral mais comum da areia. Em Minas Gerais aparece em cristais enormes.', null],
    ['pirita', 'Pirita', 'mineral', 'incomum', 'Chamada de "ouro de tolo": brilha como ouro, mas é feita de ferro e enxofre.', null],
    ['ametista', 'Ametista', 'mineral', 'raro', 'Um quartzo roxinho. A cor vem de traços de ferro no cristal.', null],
    ['turmalina', 'Turmalina melancia', 'mineral', 'raro', 'Rosa por dentro e verde por fora, igual a uma melancia. Minas Gerais é famosa por ela.', null],
    ['geodo', 'Geodo', 'mineral', 'raro', 'Por fora, uma pedra comum. Por dentro, uma caverna de cristais.', null],
    ['pepita', 'Pepita de ouro', 'mineral', 'lendario', 'Ouro puro, mole e que nunca enferruja. Foi ele que deu nome às Minas Gerais.', null],
    ['topazio', 'Topázio imperial', 'mineral', 'lendario', 'Uma gema alaranjada encontrada quase só na região de Ouro Preto (MG).', null],
    ['tampinha', 'Tampinha de garrafa', 'perdido', 'comum', 'Lixo pode durar séculos no solo. Ainda bem que as formigas acharam!', null],
    ['botao', 'Botão perdido', 'perdido', 'comum', 'Caiu de alguma roupa, um dia. Agora faz parte da história do formigueiro.', null],
    ['gude', 'Bolinha de gude', 'perdido', 'incomum', 'Alguém perdeu a melhor bolinha da coleção bem aqui.', null],
    ['chave', 'Chave enferrujada', 'perdido', 'incomum', 'O ferro enferruja quando encontra água e ar. Que porta será que ela abria?', null],
    ['dado', 'Dado de brinquedo', 'perdido', 'incomum', 'Os lados opostos de um dado sempre somam sete.', null],
    ['piao', 'Pião de madeira', 'perdido', 'incomum', 'Um brinquedo antigo que gira equilibrado na pontinha.', null],
    ['dino', 'Dinossauro de brinquedo', 'perdido', 'incomum', 'Não é fóssil, é de plástico. Mas a colônia ficou orgulhosa mesmo assim.', null],
    ['moeda', 'Moeda de mil réis', 'perdido', 'raro', 'O réis foi o dinheiro do Brasil até 1942.', null],
    ['anel', 'Anel antigo', 'perdido', 'raro', 'Um anel com uma pedrinha vermelha. Alguém procurou muito por ele.', null],
    ['tatuzinho', 'Tatuzinho-de-jardim', 'vida', 'comum', 'Não é inseto: é um crustáceo, parente dos camarões! Ele foi devolvido ao solo.', null],
    ['larva', 'Larva de besouro', 'vida', 'comum', 'Vive anos debaixo da terra antes de virar besouro. Foi deixada em paz.', null],
    ['casulo', 'Casulo de mariposa', 'vida', 'incomum', 'Dentro dele uma lagarta vira mariposa. As formigas o deixaram quietinho.', null],
    ['cigarra', 'Ninfa de cigarra', 'vida', 'raro', 'Cigarras passam anos enterradas sugando raízes antes de subir e cantar.', null]
  ];
  const ITEM = new Map(ITENS.map(r => [r[0], { id: r[0], nome: r[1], cat: r[2], rar: r[3], txt: r[4], rec: r[5] }]));

  // Visitantes (fauna) para o bestiário: [chave, nome, glifo do jogo ou null, raro?]
  const FAUNA = [
    ['borboleta', 'Borboleta', 'borboleta'], ['lagarta', 'Lagarta', 'insect'], ['joaninha', 'Joaninha', 'ladybug'],
    ['sabia', 'Sabiá', 'bird'], ['bemtevi', 'Bem-te-vi', 'bird'], ['minhoca', 'Minhoca', 'worm'], ['aranha', 'Aranha', 'spider'],
    ['gafanhoto', 'Gafanhoto', 'gafanhoto'], ['grilo', 'Grilo', 'grilo'], ['formigaleao', 'Formiga-leão', 'pit'],
    ['moscas', 'Moscas parasitoides', 'fly'], ['correicao', 'Formigas-de-correição', 'invader'],
    ['vagalume', 'Vaga-lumes', null, 1], ['louva', 'Louva-a-deus', null, 1], ['besouro', 'Besouro-rinoceronte', null, 1], ['morfo', 'Borboleta-morfo', null, 1]
  ];

  // ---------------- desenho dos itens (caixa ~ -10..10) ----------------
  const TAU2 = Math.PI * 2;
  function E(g, x, y, rx, ry, rot, f, s, w) { g.beginPath(); g.ellipse(x, y, Math.max(.05, rx), Math.max(.05, ry), rot || 0, 0, TAU2); if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = w || 1; g.stroke(); } }
  function P(g, pts, f, s, w) { g.beginPath(); pts.forEach((p, k) => k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = w || 1; g.lineJoin = 'round'; g.stroke(); } }
  function L(g, pts, s, w) { g.beginPath(); pts.forEach((p, k) => k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.strokeStyle = s; g.lineWidth = w || 1; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); }
  function espiral(g, voltas, r, s, w) { g.beginPath(); for (let a = 0; a < voltas * TAU2; a += .2) { const k = r * a / (voltas * TAU2); g.lineTo(Math.cos(a) * k, Math.sin(a) * k); } g.strokeStyle = s; g.lineWidth = w; g.lineCap = 'round'; g.stroke(); }
  function brilho(g, x, y, r) { g.save(); g.globalAlpha *= .85; L(g, [[x - r, y], [x + r, y]], '#fff', .7); L(g, [[x, y - r], [x, y + r]], '#fff', .7); g.restore(); }
  // ---------- volume 2,5D: luz do alto à esquerda, lateral visível e sombra no chão ----------
  function rgbDe(c) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function tom(c, k) { const [r, g2, b] = rgbDe(c), f = v => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))); return `rgb(${f(r)},${f(g2)},${f(b)})`; }
  function tomA(c, k, a) { return tom(c, k).replace('rgb', 'rgba').replace(')', ',' + a + ')'); }
  // Sólido extrudado: a forma vira uma peça com espessura (lado escuro embaixo).
  function solido(g, forma, cor, o = {}) {
    const esp = o.esp ?? 2, bb = o.bb || [-9, -9, 9, 9], eo = o.eo ? 'evenodd' : 'nonzero';
    if (o.sombra !== false) { g.save(); g.translate(.9, esp + 1.2); g.scale(1, .96); forma(g); g.fillStyle = 'rgba(38,20,8,.26)'; g.fill(eo); g.restore(); }
    for (let k = esp; k > 0; k -= .45) { g.save(); g.translate(0, k); forma(g); g.fillStyle = tom(cor, -.32 - .14 * (k / Math.max(.1, esp))); g.fill(eo); g.restore(); }
    const [x0, y0, x1, y1] = bb, w = x1 - x0, h = y1 - y0;
    forma(g); const gr = g.createRadialGradient(x0 + w * .3, y0 + h * .26, 0, x0 + w * .42, y0 + h * .42, Math.max(w, h) * .78);
    gr.addColorStop(0, tom(cor, .38)); gr.addColorStop(.5, cor); gr.addColorStop(1, tom(cor, -.2));
    g.fillStyle = gr; g.fill(eo);
    g.lineJoin = 'round'; g.strokeStyle = tomA(cor, -.55, .7); g.lineWidth = .55; g.stroke();
    const lg = g.createLinearGradient(x0, y0, x0 + w * .6, y0 + h * .6); lg.addColorStop(0, 'rgba(255,255,255,.6)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
    g.save(); g.translate(.25, .25); forma(g); g.restore(); g.strokeStyle = lg; g.lineWidth = .7; g.stroke();
  }
  // Elipsoide sombreado (corpo de inseto, bolinha, semente).
  function bola(g, x, y, rx, ry, cor, rot = 0, o = {}) {
    g.save(); g.translate(x, y); g.rotate(rot);
    if (o.sombra !== false) { g.save(); g.rotate(-rot); E(g, .8, Math.max(rx, ry) * .55 + 1.1, rx * .95, Math.max(.8, ry * .35), 0, 'rgba(38,20,8,.22)'); g.restore(); }
    const gr = g.createRadialGradient(-rx * .38, -ry * .45, 0, -rx * .1, -ry * .1, Math.max(rx, ry) * 1.15);
    gr.addColorStop(0, tom(cor, .42)); gr.addColorStop(.45, cor); gr.addColorStop(1, tom(cor, -.42));
    E(g, 0, 0, rx, ry, 0, gr, tomA(cor, -.6, .55), .5);
    if (o.brilho !== false) { E(g, -rx * .36, -ry * .48, rx * .3, ry * .17, -.3, 'rgba(255,255,255,' + (o.gloss || .5) + ')'); }
    g.restore();
  }
  // Prisma de cristal com duas faces laterais visíveis e ponta facetada.
  function prisma(g, x, y, h, w, rot, cor) {
    g.save(); g.translate(x, y); g.rotate(rot);
    P(g, [[-w, 0], [-w, -h + w * 1.3], [0, -h], [0, 0]], tom(cor, .32), tomA(cor, -.5, .6), .5);
    P(g, [[0, 0], [0, -h], [w, -h + w * 1.3], [w, 0]], tom(cor, -.18), tomA(cor, -.5, .6), .5);
    P(g, [[-w, -h + w * 1.3], [0, -h], [0, -h + w * 2]], tom(cor, .6));
    L(g, [[-w * .55, -1], [-w * .55, -h + w * 1.8]], 'rgba(255,255,255,.5)', .45);
    g.restore();
  }
  const formaElipse = (rx, ry, rot = 0) => g => { g.beginPath(); g.ellipse(0, 0, rx, ry, rot, 0, TAU2); };
  const formaPts = pts => g => { g.beginPath(); pts.forEach((p, k) => k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); };
  const D = {
    ossinho: g => { g.rotate(.35); solido(g, g => { g.beginPath(); g.rect(-6, -1.5, 12, 3); for (const s of [-1, 1]) for (const v of [-1, 1]) { g.moveTo(s * 6.2 + 2.1, v * 1.6); g.arc(s * 6.2, v * 1.6, 2.1, 0, TAU2); } }, '#e7dcc2', { esp: 1.8, bb: [-8.5, -4, 8.5, 4] }); },
    caramujo: g => { solido(g, formaElipse(7.6, 7), '#c9a57a', { esp: 2.4 }); espiral(g, 2.6, 7, 'rgba(110,72,38,.85)', 1.1); espiral(g, 2.6, 6.4, 'rgba(255,235,200,.35)', .5); },
    folhafossil: g => { solido(g, formaElipse(9, 7.4, .2), '#a0988b', { esp: 2.8 }); g.save(); g.rotate(-.5); const f = formaPts([[-6, 0], [-2, -3.4], [4, -2.6], [7, 0], [4, 2.6], [-2, 3.4]]); g.save(); g.translate(.4, .5); f(g); g.fillStyle = 'rgba(255,250,235,.35)'; g.fill(); g.restore(); f(g); g.fillStyle = '#6d685d'; g.fill(); L(g, [[-6, 0], [7, 0]], '#a39b8e', .7); for (let k = -3; k <= 4; k += 2.2) { L(g, [[k, 0], [k + 1.6, -2.4]], '#a39b8e', .5); L(g, [[k, 0], [k + 1.6, 2.4]], '#a39b8e', .5); } g.restore(); },
    amonite: g => { solido(g, formaElipse(8.6, 8.6), '#d8bf93', { esp: 2.6 }); for (let a = 0; a < TAU2; a += .42) L(g, [[Math.cos(a) * 4.4, Math.sin(a) * 4.4], [Math.cos(a) * 8.2, Math.sin(a) * 8.2]], 'rgba(130,98,56,.5)', .6); espiral(g, 2.8, 8, '#7e5f35', 1.3); espiral(g, 2.8, 7.4, 'rgba(255,240,210,.45)', .5); },
    trilobita: g => { solido(g, formaElipse(6.6, 8.6), '#8d7b66', { esp: 2.2, bb: [-7, -9, 7, 9] }); g.save(); g.translate(0, -5.4); solido(g, formaElipse(6.8, 3.6), '#a08b73', { esp: 1.2, sombra: false }); g.restore(); bola(g, 0, 2, 1.8, 7, '#a8957e', 0, { sombra: false, gloss: .3 }); for (let y = -1.6; y < 9; y += 1.6) { L(g, [[-6, y], [-2, y]], 'rgba(60,48,36,.55)', .55); L(g, [[2, y], [6, y]], 'rgba(60,48,36,.55)', .55); } bola(g, -2.7, -6, 1, .8, '#2d241b', 0, { sombra: false }); bola(g, 2.7, -6, 1, .8, '#2d241b', 0, { sombra: false }); },
    dente: g => { solido(g, formaPts([[-6.2, -2], [6.2, -2], [0, 9]]), '#525a66', { esp: 1.8, bb: [-6, -2, 6, 9] }); solido(g, formaPts([[-6.6, -2], [6.6, -2], [5, -6.4], [-5, -6.4]]), '#bfae8f', { esp: 1.6, sombra: false, bb: [-7, -7, 7, -2] }); for (let k = 0; k < 6; k++) { const t = k / 6; L(g, [[-6.2 + 6.2 * t, -2 + 11 * t], [-5.6 + 6.2 * t, -1.6 + 11 * t]], 'rgba(255,255,255,.35)', .4); } },
    garra: g => solido(g, g => { g.beginPath(); g.moveTo(-6, 7); g.quadraticCurveTo(-7, -4, 4, -9); g.quadraticCurveTo(-1, -2, 1.2, 7); g.closePath(); }, '#eadcb8', { esp: 2.4, bb: [-7, -9, 4, 7] }),
    ambarformiga: g => { solido(g, formaElipse(9, 7.5, .3), '#e08a18', { esp: 2.6 }); g.save(); g.globalAlpha = .82; g.rotate(.3); for (const [x, rx, ry] of [[-3.6, 1.6, 1.3], [-.6, 1.4, 1], [3, 2.4, 1.7]]) E(g, x, 0, rx, ry, 0, '#3b1d08'); for (const s of [-1, 1]) for (const x of [-1.6, -.4, .8]) L(g, [[x, 0], [x - .8, s * 3.2]], '#3b1d08', .45); L(g, [[-4.8, -.6], [-6.6, -2.4]], '#3b1d08', .45); g.restore(); E(g, -3.4, -3.2, 3.2, 1.3, .3, 'rgba(255,240,180,.7)'); E(g, 4, 3, 1.4, .6, .3, 'rgba(255,230,160,.4)'); },
    bolota: g => { bola(g, 0, 2.2, 6, 7, '#a86b33'); solido(g, formaPts([[-6.9, -2.4], [6.9, -2.4], [5.2, -7], [-5.2, -7]]), '#7a5730', { esp: 1.6, sombra: false, bb: [-7, -7, 7, -2] }); for (let x = -5; x <= 5; x += 2) L(g, [[x, -6.6], [x + 1, -2.8]], 'rgba(60,40,20,.45)', .5); L(g, [[0, -7], [.6, -10]], '#4d351b', 1.4); },
    raiz: g => { solido(g, g => { g.beginPath(); g.moveTo(-8, -4); g.quadraticCurveTo(0, -8, 7, -2); g.quadraticCurveTo(2, 9, -4, 6); g.closePath(); }, '#c58f57', { esp: 2.6 }); L(g, [[-4, 6], [-6, 9.5]], '#7d5530', .8); L(g, [[6, -2], [9, 0]], '#7d5530', .7); L(g, [[-3, -2], [2, -1.4]], 'rgba(90,60,30,.5)', .6); },
    ipe: g => { g.save(); g.globalAlpha = .9; solido(g, formaElipse(9.6, 4.6, -.2), '#e2cda0', { esp: .7 }); g.restore(); L(g, [[-7, 1.2], [7, -1.8]], 'rgba(166,140,92,.5)', .5); bola(g, 0, 0, 3.3, 2.6, '#7a5630', -.2, { sombra: false }); },
    pinhao: g => solido(g, g => { g.beginPath(); g.moveTo(0, -9); g.quadraticCurveTo(5.6, -1, 3.6, 7); g.quadraticCurveTo(0, 9.5, -3.6, 7); g.quadraticCurveTo(-5.6, -1, 0, -9); }, '#a2522c', { esp: 2.4, bb: [-5, -9, 5, 9] }),
    pequi: g => { bola(g, 0, 0, 7.6, 6.6, '#e3b22a'); for (let k = 0; k < 12; k++) { const a = k / 12 * TAU2; L(g, [[Math.cos(a) * 4.5, Math.sin(a) * 3.9], [Math.cos(a) * 6.6, Math.sin(a) * 5.7]], 'rgba(120,80,10,.4)', .45); } },
    jatoba: g => { g.rotate(-.35); solido(g, formaElipse(9.6, 4.7), '#5c3319', { esp: 2.4, bb: [-10, -5, 10, 5] }); L(g, [[9.2, 0], [11, .2]], '#2e170a', 1.2); },
    cogumelo: g => { solido(g, formaPts([[-2, 0], [2, 0], [2.7, 8], [-2.7, 8]]), '#efe3c8', { esp: 1, bb: [-3, 0, 3, 8] }); solido(g, g => { g.beginPath(); g.moveTo(-8.6, 1); g.quadraticCurveTo(-7, -8, 0, -8.6); g.quadraticCurveTo(7, -8, 8.6, 1); g.quadraticCurveTo(0, 2.6, -8.6, 1); }, '#f0b62f', { esp: 2.2, sombra: false, bb: [-9, -9, 9, 2] }); for (const [x, y, r] of [[-4, -3, 1.3], [1, -5.6, 1.1], [4.6, -2, 1]]) bola(g, x, y, r, r * .8, '#fff4cf', 0, { sombra: false }); },
    pedrinha: g => bola(g, 0, 1, 8.6, 6, '#8e9196', .15),
    quartzo: g => { bola(g, 0, 7, 8, 2.6, '#a69a8c', 0, { brilho: false }); prisma(g, -3.8, 7.5, 11, 2.4, -.28, '#e4eef8'); prisma(g, 4.8, 7.5, 9.5, 2.3, .32, '#dce8f4'); prisma(g, .6, 8, 15, 2.6, -.04, '#eef5fc'); brilho(g, -.6, -5, 2.2); },
    pirita: g => { const c = (x, y, s) => { P(g, [[x, y], [x + s, y - s * .5], [x + s * 2, y], [x + s, y + s * .5]], '#f0db86', '#7a6620', .5); P(g, [[x, y], [x + s, y + s * .5], [x + s, y + s * 1.6], [x, y + s * 1.1]], '#a88d33', '#7a6620', .5); P(g, [[x + s, y + s * .5], [x + s * 2, y], [x + s * 2, y + s * 1.1], [x + s, y + s * 1.6]], '#c9ad4c', '#7a6620', .5); }; E(g, 0, 8, 8, 1.5, 0, 'rgba(38,20,8,.22)'); c(-8, 0, 4.2); c(-1, -4, 4.5); c(0, 3, 3.6); brilho(g, 3.2, -4.2, 1.8); },
    ametista: g => { bola(g, 0, 6.2, 9, 3.4, '#7d6a5c', 0, { brilho: false }); prisma(g, -1.6, 6.4, 7.5, 2.1, -.62, '#a066cc'); prisma(g, -4.6, 6.6, 9.5, 2.2, -.34, '#9a5bc8'); prisma(g, 4.6, 6.6, 10, 2.2, .32, '#8e4fbd'); prisma(g, .2, 6.8, 13, 2.4, -.05, '#a56fd2'); },
    turmalina: g => { g.rotate(.5); P(g, [[-3.8, -8.4], [-3.8, 9], [0, 9.6], [0, -7.8]], '#56b06e', '#1f5a33', .5); P(g, [[0, -7.8], [0, 9.6], [3.8, 9], [3.8, -8.4]], '#2f7c46', '#1f5a33', .5); E(g, 0, -8.4, 3.8, 1.5, 0, '#3f9a5a', '#1f5a33', .5); E(g, 0, -8.4, 2.4, .95, 0, '#ea7aa0'); E(g, 0, -8.4, 1.1, .45, 0, '#f6b7cc'); L(g, [[-2.6, -6.5], [-2.6, 8]], 'rgba(255,255,255,.35)', .7); },
    geodo: g => { solido(g, formaElipse(9, 8), '#8a7a68', { esp: 3 }); E(g, .5, .3, 6.8, 6, 0, '#5a3f6e'); for (let k = 0; k < 18; k++) { const a = k / 18 * TAU2; P(g, [[Math.cos(a) * 6.5 + .5, Math.sin(a) * 5.7 + .3], [Math.cos(a + .19) * 6.5 + .5, Math.sin(a + .19) * 5.7 + .3], [Math.cos(a + .1) * 3 + .5, Math.sin(a + .1) * 2.6 + .3]], Math.cos(a + 2.4) > 0 ? '#d7b3ef' : '#9a62c4'); } E(g, .5, .3, 2.6, 2.2, 0, '#c99be6'); brilho(g, -2, -2, 2); },
    pepita: g => { solido(g, formaPts([[-8, 2], [-6, -4], [-1, -6.5], [4, -5], [8, -1], [6.5, 4.5], [1, 6.5], [-5, 6]]), '#f0bd28', { esp: 2.6 }); E(g, 3, 2, 1.4, 1, 0, 'rgba(150,95,10,.45)'); E(g, -3.5, 2.5, 1, .7, 0, 'rgba(150,95,10,.4)'); brilho(g, -3, -3.2, 2.6); },
    topazio: g => { E(g, .8, 10.2, 6, 1.4, 0, 'rgba(38,20,8,.22)'); P(g, [[-7, -2], [7, -2], [0, 9.5]], '#d9731d', '#94440d', .6); P(g, [[-7, -2], [-2.4, -2], [0, 9.5]], '#f59a45'); P(g, [[2.4, -2], [7, -2], [0, 9.5]], '#b85810'); P(g, [[-7, -2], [-4, -7], [4, -7], [7, -2]], '#f6a24d', '#94440d', .6); P(g, [[-4, -7], [-2, -2], [-7, -2]], '#ffd9a8'); P(g, [[4, -7], [2, -2], [7, -2]], '#e07a22'); P(g, [[-4, -7], [4, -7], [2, -2], [-2, -2]], '#ffb866'); brilho(g, -2.6, -4.8, 2.4); },
    tampinha: g => { solido(g, formaElipse(8, 7.4), '#c43a33', { esp: 3 }); for (let k = 0; k < 22; k++) { const a = k / 22 * Math.PI; L(g, [[Math.cos(a) * 8, Math.sin(a) * 7.4 + .2], [Math.cos(a) * 8, Math.sin(a) * 7.4 + 2.8]], 'rgba(90,20,18,.5)', .5); } E(g, 0, 0, 5.4, 5, 0, null, 'rgba(120,25,22,.5)', .8); E(g, -.4, -.4, 5, 4.6, 0, null, 'rgba(255,200,190,.3)', .5); },
    botao: g => { solido(g, formaElipse(8, 7.6), '#3e7cc0', { esp: 1.7 }); E(g, 0, 0, 5.6, 5.3, 0, null, 'rgba(20,50,90,.45)', .8); E(g, -.4, -.4, 5.6, 5.3, 0, null, 'rgba(255,255,255,.3)', .5); for (const [x, y] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.5], [1.6, 1.5]]) { E(g, x, y, 1, .95, 0, '#163556'); E(g, x + .2, y + .4, .6, .35, 0, 'rgba(140,190,240,.5)'); } },
    gude: g => { bola(g, 0, 0, 8, 8, '#5fb0c9', 0, { gloss: .85 }); g.save(); g.beginPath(); g.arc(0, 0, 7.6, 0, TAU2); g.clip(); g.beginPath(); g.moveTo(-7, 3); g.bezierCurveTo(-2, -4, 2, 5, 7, -2); g.strokeStyle = 'rgba(225,65,55,.85)'; g.lineWidth = 2.2; g.stroke(); g.restore(); E(g, -3, -3.6, 2.2, 1.3, -.6, 'rgba(255,255,255,.85)'); },
    chave: g => { g.rotate(-.5); solido(g, g => { g.beginPath(); g.arc(-5.5, 0, 4.2, 0, TAU2); g.moveTo(-3.8, 0); g.arc(-5.5, 0, 1.9, 0, TAU2, true); g.rect(-1.6, -1.1, 11, 2.2); g.rect(5.8, 1, 1.6, 2.6); g.rect(8.2, 1, 1.4, 2); }, '#9a6438', { esp: 1.3, eo: false, bb: [-10, -5, 10, 5] }); E(g, -6.6, -2.2, 1.4, .6, -.6, 'rgba(255,210,170,.35)'); },
    dado: g => { const s = 6.4; E(g, 1, s * 1.15 + 1, s * 1.1, 1.6, 0, 'rgba(38,20,8,.24)'); P(g, [[0, -s * .55], [s, -s * 1.05], [0, -s * 1.55], [-s, -s * 1.05]].map(p => [p[0], p[1] + s * .5]), '#ffffff', '#8a8070', .6); P(g, [[-s, -s * .55], [0, -s * .05], [0, s * 1.05], [-s, s * .55]], '#e8e1d2', '#8a8070', .6); P(g, [[0, -s * .05], [s, -s * .55], [s, s * .55], [0, s * 1.05]], '#cfc6b3', '#8a8070', .6); E(g, 0, -s * .55, 1.1, .55, 0, '#2a2a2a'); for (const [x, y] of [[-s * .7, -s * .1], [-s * .3, s * .5]]) E(g, x, y, .55, .95, .5, '#2a2a2a'); for (const [x, y] of [[s * .25, -s * .1], [s * .5, s * .25], [s * .75, s * .6]]) E(g, x, y, .55, .95, -.5, '#2a2a2a'); },
    piao: g => { E(g, 1, 9.8, 4, 1.1, 0, 'rgba(38,20,8,.25)'); const f = g => { g.beginPath(); g.moveTo(-7.5, -2); g.quadraticCurveTo(0, -8, 7.5, -2); g.lineTo(0, 9); g.closePath(); }; f(g); const lg = g.createLinearGradient(-7.5, 0, 7.5, 0); lg.addColorStop(0, '#e2a060'); lg.addColorStop(.35, '#c07d40'); lg.addColorStop(1, '#6e4018'); g.fillStyle = lg; g.fill(); g.strokeStyle = 'rgba(80,45,15,.7)'; g.lineWidth = .5; g.stroke(); E(g, 0, -2.4, 7.3, 1.6, 0, null, '#d84b3b', 1.4); E(g, 0, .6, 5.2, 1.2, 0, null, '#3a76c4', 1.1); L(g, [[0, -6.6], [0, -10]], '#6b3f18', 1.6); E(g, -.4, -10, .7, .5, 0, '#a86a34'); },
    dino: g => { solido(g, g => { g.beginPath(); g.moveTo(-9, 4); g.quadraticCurveTo(-4, -2, 1, -1); g.quadraticCurveTo(3, -8, 7, -7); g.quadraticCurveTo(9.5, -6.5, 8, -4.5); g.quadraticCurveTo(5, -4, 5, 0); g.quadraticCurveTo(6, 4, 3, 5); g.lineTo(-9, 5); g.closePath(); g.rect(-5.2, 4, 2.4, 3.8); g.rect(-.2, 4, 2.4, 3.8); }, '#5fb04f', { esp: 2.2, bb: [-9, -8, 9, 8] }); bola(g, 6.6, -5.6, .75, .75, '#1b2a15', 0, { sombra: false }); for (const x of [-5, -2.5, 0]) P(g, [[x - 1, -.5 + (x + 5) * .1], [x, -3 + (x + 5) * .15], [x + 1, -.3 + (x + 5) * .1]], '#e7c23b', '#a6861c', .4); },
    moeda: g => { solido(g, formaElipse(8.6, 8), '#c09443', { esp: 1.7 }); E(g, 0, 0, 6.6, 6.1, 0, null, 'rgba(110,79,26,.6)', .7); g.font = 'bold 6px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,240,200,.6)'; g.fillText('1000', -.3, .1); g.fillStyle = '#6e4f1a'; g.fillText('1000', 0, .4); },
    anel: g => { E(g, .8, 8.4, 7, 1.6, 0, 'rgba(38,20,8,.24)'); g.lineCap = 'butt'; g.beginPath(); g.ellipse(0, 3, 7, 4.6, 0, Math.PI, TAU2); g.strokeStyle = '#a57812'; g.lineWidth = 2.4; g.stroke(); g.beginPath(); g.ellipse(0, 3, 7, 4.6, 0, 0, Math.PI); const lg = g.createLinearGradient(-7, 0, 7, 0); lg.addColorStop(0, '#f8dc78'); lg.addColorStop(.4, '#e0ac22'); lg.addColorStop(1, '#9a6c0c'); g.strokeStyle = lg; g.lineWidth = 2.6; g.stroke(); g.beginPath(); g.ellipse(0, 3, 7, 4.6, 0, .3, 1.6); g.strokeStyle = 'rgba(255,250,210,.7)'; g.lineWidth = .6; g.stroke(); P(g, [[-2.8, -1.6], [0, -5], [0, .2]], '#ef4a5c', '#7a0f1c', .4); P(g, [[0, -5], [2.8, -1.6], [0, .2]], '#b51a2e', '#7a0f1c', .4); brilho(g, -1, -3, 1.4); },
    tatuzinho: g => { bola(g, -.6, 0, 7.8, 5.8, '#6f737c', 0, { gloss: .35 }); for (let x = -5; x <= 4; x += 1.8) { g.beginPath(); g.ellipse(x, 0, 1.1, 5.6 * Math.sqrt(Math.max(.1, 1 - (x / 8) ** 2)), 0, -Math.PI / 2, Math.PI / 2); g.strokeStyle = 'rgba(35,37,42,.5)'; g.lineWidth = .55; g.stroke(); } bola(g, 7, .2, 1.8, 2.6, '#585b62', 0, { sombra: false }); L(g, [[8.4, -1.4], [10, -3.4]], '#3c3f45', .6); L(g, [[8.4, 1.6], [10, 3.6]], '#3c3f45', .6); },
    larva: g => { E(g, .6, 8.4, 7, 1.4, 0, 'rgba(38,20,8,.22)'); for (let a = 5.5; a >= .5; a -= .42) { const k = .75 + .25 * Math.sin((a - .5) / 5 * Math.PI); bola(g, Math.cos(a) * 6, Math.sin(a) * 6, 3 * k, 3 * k, '#efe2c2', a, { sombra: false, gloss: .3 }); } bola(g, Math.cos(5.6) * 6 + .5, Math.sin(5.6) * 6 - .6, 2.4, 2.2, '#c47a2c', 0, { sombra: false }); },
    casulo: g => { bola(g, 0, 0, 5, 9, '#d3c39b', .2, { gloss: .3 }); g.save(); g.rotate(.2); for (let y = -7; y <= 7; y += 1.8) { g.beginPath(); g.ellipse(0, y, 4.9 * Math.sqrt(Math.max(.05, 1 - (y / 9) ** 2)), 1, 0, 0, Math.PI); g.strokeStyle = 'rgba(127,110,72,.4)'; g.lineWidth = .5; g.stroke(); } g.restore(); L(g, [[1.6, -8.6], [2.8, -11]], '#7f6e48', .8); },
    cigarra: g => { for (const s of [-1, 1]) { L(g, [[s * 3.6, -3], [s * 8, -5], [s * 8.6, -8]], '#5e4019', 1.3); L(g, [[s * 4, 1], [s * 8, 2.2]], '#5e4019', 1.1); L(g, [[s * 3.6, 5], [s * 7, 8]], '#5e4019', 1.1); } bola(g, 0, 1.4, 5, 7.6, '#a87a3c', 0, { gloss: .35 }); for (let y = 1; y < 8; y += 1.8) { g.beginPath(); g.ellipse(0, y, 4.7 * Math.sqrt(Math.max(.05, 1 - ((y - 1.4) / 7.6) ** 2)), 1, 0, 0, Math.PI); g.strokeStyle = 'rgba(94,64,25,.45)'; g.lineWidth = .5; g.stroke(); } bola(g, 0, -6.4, 4.6, 3, '#b88b49', 0, { sombra: false }); bola(g, -2.7, -7, 1.1, .9, '#2b1c0a', 0, { sombra: false }); bola(g, 2.7, -7, 1.1, .9, '#2b1c0a', 0, { sombra: false }); },
    // visitantes raros
    vagalume: g => { const gr = g.createRadialGradient(0, 3, 0, 0, 3, 9.5); gr.addColorStop(0, 'rgba(230,255,120,.95)'); gr.addColorStop(1, 'rgba(230,255,120,0)'); g.fillStyle = gr; g.fillRect(-10, -7, 20, 20); E(g, -3.8, -2, 3.6, 1.6, -.5, 'rgba(220,230,255,.55)'); E(g, 3.8, -2, 3.6, 1.6, .5, 'rgba(220,230,255,.55)'); bola(g, 0, -2, 2.6, 4.4, '#3a2b20', 0, { sombra: false }); bola(g, 0, 3.2, 2.4, 2.8, '#eaff7a', 0, { sombra: false, gloss: .8 }); bola(g, 0, -6.6, 1.9, 1.6, '#c4462b', 0, { sombra: false }); },
    louva: g => louvaDeus(g, 0),
    besouro: g => besouroRino(g, 0),
    morfo: g => morfoAzul(g, .2)
  };
  // Louva-a-deus de perfil em 2,5D (cabeça à direita).
  function louvaDeus(g, t) {
    const verde = '#6cbf3a', s = Math.sin(t * 3) * .3;
    E(g, -2, 7.4, 10, 1.2, 0, 'rgba(38,20,8,.2)');
    for (const [a, b] of [[[-2, 1], [-4.2, 7]], [[-6, 1], [-9.4, 6.6]], [[1, .8], [2.2, 7]]]) L(g, [a, [b[0] + .6, (a[1] + b[1]) / 2 - .8], b], '#4a8a2a', .9);
    bola(g, -6.4, -.2, 6.2, 2, verde, -.08, { sombra: false, gloss: .35 });
    E(g, -6, -1.6, 5.4, 1.1, -.1, 'rgba(210,255,180,.45)');
    g.save(); g.lineCap = 'round'; const lg = g.createLinearGradient(0, -4, 0, 0); lg.addColorStop(0, tom(verde, .3)); lg.addColorStop(1, tom(verde, -.25)); L(g, [[-.4, -.4], [5.6, -4]], lg, 2.2); g.restore();
    L(g, [[4.4, -3.2], [6.6, -.4 + s], [5, 1.6 + s]], '#5aa52f', 1.4); L(g, [[6.6, -.4 + s], [5.2, -1.4 + s]], '#89d75a', .5);
    bola(g, 6.6, -4.8, 2, 1.5, '#7ed049', -.3, { sombra: false });
    bola(g, 7.6, -5.4, .8, .8, '#2a3e14', 0, { sombra: false, gloss: .8 });
    L(g, [[7.6, -6.1], [11, -9.2]], '#4f8c2e', .45); L(g, [[7.2, -6.1], [9.6, -10]], '#4f8c2e', .45);
  }
  // Besouro-rinoceronte de perfil: élitros brilhantes e chifre.
  function besouroRino(g, t) {
    const k = Math.sin(t * 9);
    E(g, .5, 6.8, 9, 1.3, 0, 'rgba(38,20,8,.26)');
    for (const [x, d] of [[-3.5, 1], [0, -1], [3.5, 1]]) L(g, [[x, 2], [x + d * k * 1.2 - 1.2, 4.6], [x + d * k * 1.6 - 2, 6.6]], '#24160c', 1);
    bola(g, -1.2, -.8, 7, 4.6, '#5e3318', 0, { sombra: false, gloss: .6 });
    L(g, [[-8, -1], [5.2, -1.2]], 'rgba(20,10,4,.5)', .5);
    bola(g, 6.1, -.4, 3, 2.7, '#4a2914', 0, { sombra: false, gloss: .5 });
    solido(g, g => { g.beginPath(); g.moveTo(7.4, -1.6); g.quadraticCurveTo(11, -3, 10.6, -8.2); g.quadraticCurveTo(9.4, -4, 6.4, -2.8); g.closePath(); }, '#3a2010', { esp: .6, sombra: false, bb: [6, -8, 11, -1] });
  }
  // Morfo azul: asas iridescentes com borda escura, batendo em perspectiva.
  function morfoAzul(g, t) {
    const bate = Math.sin(t * 9), a = .2 + .8 * Math.abs(bate);
    for (const s of [-1, 1]) {
      g.save(); g.scale(1, a);
      const gr = g.createRadialGradient(s * 3, -3, 0, s * 5, -4, 9); gr.addColorStop(0, '#7af0ff'); gr.addColorStop(.45, '#1ea3f0'); gr.addColorStop(.85, '#1446b8'); gr.addColorStop(1, '#0b1f4d');
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 4, -11, s * 10.4, -7.2); g.quadraticCurveTo(s * 9.4, -1, 0, 0); g.fillStyle = gr; g.fill(); g.strokeStyle = '#0a1636'; g.lineWidth = 1; g.stroke();
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 7.2, 1, s * 7.2, 6.2); g.quadraticCurveTo(s * 2.5, 6.2, 0, 0); const gr2 = g.createRadialGradient(s * 3, 2, 0, s * 4, 3, 6); gr2.addColorStop(0, '#45c8ff'); gr2.addColorStop(1, '#123c9e'); g.fillStyle = gr2; g.fill(); g.stroke();
      E(g, s * 8.6, -6.4, .7, .6, 0, '#e8f6ff'); E(g, s * 6, 4.6, .5, .5, 0, '#e8f6ff');
      g.restore();
    }
    bola(g, 0, .4, 1.1, 4.4, '#2a1f18', 0, { sombra: false }); bola(g, 0, -4.2, 1, 1, '#2a1f18', 0, { sombra: false });
    L(g, [[0, -4.6], [-1.8, -8]], '#1b1410', .4); L(g, [[0, -4.6], [1.8, -8]], '#1b1410', .4);
  }

  // Ícone pronto (data URL) para o álbum e a coleção.
  const urls = new Map();
  function icone(id, px = 72) {
    const k = id + '@' + px; if (urls.has(k)) return urls.get(k);
    const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d');
    g.translate(px / 2, px / 2); g.scale(px / 24, px / 24); try { (D[id] || D.pedrinha)(g); } catch (e) { }
    const u = c.toDataURL('image/png'); urls.set(k, u); return u;
  }

  // ---------------- dados ----------------
  const dia = () => Math.floor((colony.time || 0) / DAY) + 1;
  function estado() {
    if (!Array.isArray(colony.tesouros)) colony.tesouros = [];
    if (!Array.isArray(colony.colecao)) colony.colecao = [];
    if (!Array.isArray(colony.diario)) colony.diario = [];
    if (!Array.isArray(colony.diarioUlt)) colony.diarioUlt = [];
    if (!Array.isArray(colony.vistos)) colony.vistos = [];
    if (!Array.isArray(colony.diarioMarcos)) colony.diarioMarcos = [];
  }
  function anotar(tipo, icone, titulo, texto) {
    estado();
    colony.diario.push([dia(), tipo, icone, String(titulo).slice(0, 80), String(texto || '').slice(0, 220)]);
    if (colony.diario.length > 320) {
      // Tesouros e marcos ficam; o resto (clima, visitas comuns) sai primeiro.
      const k = colony.diario.findIndex(r => r[1] !== 'tesouro' && r[1] !== 'marco');
      colony.diario.splice(k >= 0 ? k : 0, 1);
    }
    try { saveSoon(); } catch (e) { }
  }
  function ultimo(k) { const r = colony.diarioUlt.find(r => r[0] === k); return r ? r[1] : -1; }
  function marcarUlt(k) { const r = colony.diarioUlt.find(r => r[0] === k); if (r) r[1] = dia(); else colony.diarioUlt.push([k, dia()]); }
  function ver(k) { estado(); if (!colony.vistos.includes(k)) { colony.vistos.push(k); return true; } return false; }

  // ---------------- posicionamento ----------------
  const aberta = c => c === DUG || c === AIR;
  function livreAoRedor(i, r) {
    const x0 = cx(i), y0 = cy(i);
    for (let y = y0 - r; y <= y0 + r; y++) for (let x = x0 - r; x <= x0 + r; x++) {
      if (x < 0 || x >= GW || y < 0 || y >= GH) continue;
      if (aberta(world.cell[y * GW + x])) return false;
    }
    return true;
  }
  function sortearRaridade(bonusFundo) {
    let tot = 0; const pesos = Object.entries(RAR).map(([k, r]) => { const w = r.peso * (k === 'comum' ? 1 : 1 + bonusFundo); tot += w; return [k, w]; });
    let v = Math.random() * tot; for (const [k, w] of pesos) { if ((v -= w) <= 0) return k; } return 'comum';
  }
  function sortearItem(rar) {
    const achados = new Set(colony.colecao.map(r => r[0])), escondidos = new Set(colony.tesouros.map(r => r[0]));
    // Só repete um item quando a coleção inteira já foi achada.
    const completa = ITENS.every(r => achados.has(r[0]));
    const lista = ITENS.filter(r => r[3] === rar && !escondidos.has(r[0]) && (completa || !achados.has(r[0])));
    return lista.length ? lista[Math.floor(Math.random() * lista.length)][0] : null;
  }
  const podeEsconder = i => world.cell[i] === SOIL && !world.room[i] && !world.plan[i] && !world.block?.[i] && !world.treasure.has(i) && livreAoRedor(i, 2)
    && !colony.tesouros.some(t => Math.abs(cx(t[1]) - cx(i)) + Math.abs(cy(t[1]) - cy(i)) < 8);
  function colocar(n) {
    estado(); let feitos = 0;
    const bonus = Math.min(1.2, dia() / 40);
    for (let k = 0, tent = 0; k < n && tent < n * 60; tent++) {
      const rar = sortearRaridade(bonus), id = sortearItem(rar); if (!id) continue;
      const r = RAR[rar], fundoMax = GH - SURF - 6;
      const prof = Math.round(Math.min(fundoMax, r.prof[0] + Math.random() * (Math.min(fundoMax, r.prof[1]) - r.prof[0])));
      const x = 3 + Math.floor(Math.random() * (GW - 6)), y = SURF + prof, i = y * GW + x;
      if (y >= GH - 3 || !podeEsconder(i)) continue;
      colony.tesouros.push([id, i]); k++; feitos++;
    }
    return feitos;
  }
  // Mantém alguns tesouros na terra ao lado das galerias por onde as operárias passam.
  // Longe do ninho ninguém chega: sem isto, eles ocupavam todas as vagas e nada era achado.
  function colocarPerto(alvo) {
    estado();
    const cavadas = world.stats?.dugCells || []; if (!cavadas.length) return 0;
    let perto = colony.tesouros.filter(t => proximidade(t[1]) > 0).length, feitos = 0;
    for (let tent = 0; perto < alvo && tent < 240; tent++) {
      const g = cavadas[Math.floor(Math.random() * cavadas.length)];
      if (world.fields.out[g] === UNREACH) continue;
      const lado = () => Math.round((Math.random() * 2 - 1) * 5), x = cx(g) + lado(), y = cy(g) + lado(), i = y * GW + x;
      if (x < 3 || x > GW - 4 || y > GH - 4 || !podeEsconder(i)) continue;
      const prof = y - SURF, fundo = Object.keys(RAR).filter(k => prof >= RAR[k].prof[0]);
      if (!fundo.length) continue;
      const rar = sortearRaridade(Math.min(1.2, dia() / 40)), id = fundo.includes(rar) && sortearItem(rar); if (!id) continue;
      if (colony.tesouros.length >= 14) {
        const longe = colony.tesouros.findIndex(t => proximidade(t[1]) <= 0); if (longe < 0) break;
        colony.tesouros.splice(longe, 1);
      }
      colony.tesouros.push([id, i]); perto++; feitos++;
    }
    return feitos;
  }
  // Uma vez por formigueiro: quem já cavou muito e não tinha nada recebe o que teria achado no caminho.
  function reequilibrar() {
    if (colony.tesourosReequilibradosV1) return;
    colony.tesourosReequilibradosV1 = true;
    const d = dia(), cavado = world.stats?.dugCells?.length || 0;
    if (colony.colecao.length || colony.founding || d < 10 || cavado < 120) return;
    const n = Math.max(2, Math.min(10, Math.round(d / 15))), raros = d >= 120 ? 1 : 0, incomuns = Math.floor(n * .3);
    const sorteia = (rar, q) => { const l = ITENS.filter(r => r[3] === rar), out = []; while (q-- > 0 && l.length) out.push(l.splice(Math.floor(Math.random() * l.length), 1)[0][0]); return out; };
    const ids = [...sorteia('comum', n - incomuns - raros), ...sorteia('incomum', incomuns), ...sorteia('raro', raros)];
    // Os dias vão do mais antigo ao mais recente, dos comuns aos raros.
    ids.forEach((id, k) => colony.colecao.push([id, Math.max(1, Math.round(d * (k + 1) / (ids.length + 1))), 1]));
    colony.tesouros = colony.tesouros.filter(t => !ids.includes(t[0]));
    colony.treasures = (colony.treasures || 0) + ids.length;
    for (const m of [1, 5, 10]) if (ids.length >= m && !colony.diarioMarcos.includes('col' + m)) colony.diarioMarcos.push('col' + m);
    anotar('tesouro', ids[0], 'Tesouros do caminho', `As formigas acharam ${ids.length} tesouros enquanto cavavam. Eles já estão no álbum.`);
    try { toast(`<b>${ids.length} tesouros no álbum!</b>As formigas acharam enquanto cavavam.`, 'good', 6); } catch (e) { }
  }
  function validar() {
    estado();
    colony.tesouros = colony.tesouros.filter(t => Array.isArray(t) && ITEM.has(t[0]) && Number.isInteger(t[1]) && t[1] > 0 && t[1] < NCELL && world.cell[t[1]] === SOIL).slice(0, 16);
    colony.colecao = colony.colecao.filter(r => Array.isArray(r) && ITEM.has(r[0]));
    colony.diario = colony.diario.filter(r => Array.isArray(r) && Number.isFinite(r[0]) && typeof r[3] === 'string');
  }

  // ---------------- descoberta ----------------
  const pops = []; // animações de achado (transitórias)
  const prox = new Map(); // índice da célula -> 0..1 (quão perto um túnel chegou)
  function exposto(i) {
    if (world.cell[i] !== SOIL) return true;
    for (const d of [-1, 1, -GW, GW, -GW - 1, -GW + 1, GW - 1, GW + 1]) if (aberta(world.cell[i + d])) return true;
    return false;
  }
  function proximidade(i) {
    const x0 = cx(i), y0 = cy(i); let best = 99;
    for (let y = y0 - 6; y <= y0 + 6; y++) for (let x = x0 - 6; x <= x0 + 6; x++) {
      if (x < 0 || x >= GW || y < 0 || y >= GH) continue;
      if (aberta(world.cell[y * GW + x])) { const d = Math.max(Math.abs(x - x0), Math.abs(y - y0)); if (d < best) best = d; }
    }
    return best > 6 ? 0 : 1 - (best - 1) / 6;
  }
  function quemAchou(i) {
    const x = cx(i) * CS + CS / 2, y = cy(i) * CS + CS / 2; let best = null, bd = CS * 10;
    for (const a of ants) { if (a.dead || a.caste === 'queen' || !a.name) continue; const d = Math.hypot(a.x - x, a.y - y); if (d < bd) { bd = d; best = a; } }
    return best;
  }
  function descobrir(t) {
    const it = ITEM.get(t[0]), i = t[1]; if (!it) return;
    colony.tesouros = colony.tesouros.filter(q => q !== t);
    const novo = !colony.colecao.some(r => r[0] === it.id);
    const reg = colony.colecao.find(r => r[0] === it.id); if (reg) reg[2] = (reg[2] || 1) + 1; else colony.colecao.push([it.id, dia(), 1]);
    colony.treasures = (colony.treasures || 0) + 1;
    const a = quemAchou(i), quem = a ? a.name : 'As escavadeiras';
    const prof = Math.max(1, cy(i) - (world.naturalTop?.[cx(i)] || SURF));
    let bonus = '';
    if (it.rec === 'folhas') { const n = it.rar === 'raro' ? 6 : 3; colony.leaves = (colony.leaves || 0) + n; bonus = ' A colônia ganhou reserva para o jardim.'; }
    if (it.rec === 'semente') { if (plantarSemente(cx(i))) bonus = ' Ela foi levada à superfície e vai brotar.'; }
    const R = RAR[it.rar];
    anotar('tesouro', it.id, it.nome, `${quem} ${a ? 'encontrou' : 'encontraram'} ${novo ? '' : 'outro exemplar '}a ${prof} cm de profundidade.${bonus} ${it.txt}`);
    pops.push({ x: cx(i) * CS + CS / 2, y: cy(i) * CS + CS / 2, id: it.id, rar: it.rar, t0: performance.now() });
    try { sfx('find'); if (it.rar === 'raro' || it.rar === 'lendario') setTimeout(() => { try { sfx('sprout'); } catch (e) { } }, 260); } catch (e) { }
    try { toast(`<b>${it.rar === 'lendario' ? 'Tesouro lendário!' : it.rar === 'raro' ? 'Tesouro raro!' : 'Algo enterrado!'}</b>${esc(quem)} encontrou: ${esc(it.nome)}${novo ? ' (novo no álbum)' : ''}.`, 'good', 5); } catch (e) { }
    if (a) { try { a.alarmT = 0; } catch (e) { } }
    marcosColecao();
    try { saveSoon(); } catch (e) { }
  }
  function plantarSemente(x0) {
    if (!Array.isArray(colony.sprouts)) colony.sprouts = [];
    for (let k = 0; k < 30; k++) {
      const x = Math.max(4, Math.min(GW - 5, x0 + Math.round((Math.random() - .5) * (8 + k * 3))));
      if (plants.some(p => Math.abs(p.x - x) < 3) || colony.sprouts.some(s => Math.abs(s.x - x) < 3)) continue;
      if (typeof validPlantGround === 'function' && !validPlantGround(x)) continue;
      colony.sprouts.push({ x, at: colony.time + 25 + Math.random() * 25, readyAt: colony.time + 6, src: 'tesouro' });
      return true;
    }
    return false;
  }
  function marcosColecao() {
    const n = new Set(colony.colecao.map(r => r[0])).size;
    for (const m of [1, 5, 10, 20, 30, ITENS.length]) {
      const k = 'col' + m; if (n >= m && !colony.diarioMarcos.includes(k)) {
        colony.diarioMarcos.push(k);
        anotar('marco', 'estrela', m === ITENS.length ? 'Coleção completa!' : m === 1 ? 'O primeiro tesouro' : `${m} tesouros na coleção`, m === ITENS.length ? 'Todos os tesouros do subsolo foram encontrados. Que colônia exploradora!' : m === 1 ? 'Procure pontos de luz perto dos túneis para descobrir o que há na terra.' : `A coleção já tem ${m} de ${ITENS.length} tesouros diferentes.`);
      }
    }
    for (const c of Object.keys(CAT)) {
      const todos = ITENS.filter(r => r[2] === c).map(r => r[0]), k = 'cat-' + c;
      if (!colony.diarioMarcos.includes(k) && todos.every(id => colony.colecao.some(r => r[0] === id))) { colony.diarioMarcos.push(k); anotar('marco', 'estrela', `Seção completa: ${CAT[c]}`, `Todos os itens de "${CAT[c]}" estão no álbum.`); }
    }
  }

  // Curiosidades antigas do mapa (âmbar, osso...) também viram nota.
  const ANTIGAS = { ambar: ['Âmbar antigo', 'ambarformiga'], semente: ['Semente antiga', 'jatoba'], osso: ['Ossinho antigo', 'ossinho'], concha: ['Concha', 'caramujo'], fossil: ['Fóssil misterioso', 'amonite'] };
  if (typeof terrainHooks !== 'undefined') {
    const orig = terrainHooks.treasure;
    terrainHooks.treasure = (id, i) => { orig && orig(id, i); const a = ANTIGAS[id]; if (a) { const q = quemAchou(i); anotar('curiosidade', a[1], a[0], `${q ? q.name : 'As escavadeiras'} encontrou uma curiosidade enterrada. Toque em Curiosidades no menu para ler mais.`); } };
  }

  // ---------------- visitantes raros ----------------
  let vis = null, proxVisita = -1, ultimaColonia = null;
  const NOMES_VIS = { vagalume: 'Noite de vaga-lumes', louva: 'Um louva-a-deus', besouro: 'Besouro-rinoceronte', morfo: 'Borboleta-morfo azul' };
  const TXT_VIS = {
    vagalume: 'Vaga-lumes apareceram no jardim. Esses besouros usam luz para se comunicar.',
    louva: 'O louva-a-deus esperou sobre uma folha. Ele caça insetos com as patas da frente.',
    besouro: 'Um besouro com chifre atravessou o terreno. Ele é um dos insetos mais fortes do mundo.',
    morfo: 'Uma borboleta morfo passou pelo ninho. O azul das asas vem do reflexo da luz.'
  };
  function centroNinho() { const e = world.entrances && world.entrances[0]; const x = Number.isInteger(e) ? cx(e) : (GW / 2) | 0; return x; }
  function topoY(col) { col = Math.max(0, Math.min(GW - 1, col | 0)); return (world.top[col] || SURF) * CS; }
  function tentarVisita() {
    const d = dayFactor(), chuva = (colony.rain || 0) > .2, est = ECO.seasonInfo().season.id, inv = est === 'inverno';
    const op = [];
    if (d < .22 && !chuva && !inv && plants.length) op.push('vagalume');
    if (d > .5 && !chuva && !inv && plants.some(p => p.grow > .6 && p.kind !== 'capim' && p.leaves.some(l => l.hp > .4))) op.push('louva');
    if (d > .45 && !chuva) op.push('besouro');
    if (d > .55 && !chuva && !inv) op.push('morfo');
    if (!op.length) return false;
    const k = op[Math.floor(Math.random() * op.length)], c = centroNinho() + Math.round((Math.random() - .5) * 50);
    vis = { k, t0: colony.time, fim: colony.time + DAY * (k === 'vagalume' ? .35 : k === 'louva' ? .5 : k === 'besouro' ? .4 : .14), dir: Math.random() < .5 ? -1 : 1, x0: c * CS };
    if (k === 'louva') {
      const ps = plants.filter(p => p.grow > .6 && p.kind !== 'capim' && p.leaves.some(l => l.hp > .4));
      const p = ps[Math.floor(Math.random() * ps.length)], Ls = p.leaves.filter(l => l.hp > .4);
      vis.p = p; vis.L = Ls[Math.floor(Math.random() * Ls.length)];
    }
    if (k === 'vagalume') { vis.luzes = []; const base = plants.length ? plants : [{ x: centroNinho() }]; for (let n = 0; n < 16; n++) { const p = base[n % base.length]; vis.luzes.push({ x: p.x * CS + (Math.random() - .5) * 90, y: Math.random() * 50 + 8, f: Math.random() * 6, v: .5 + Math.random() }); } }
    const novo = ver(k);
    if (novo || dia() - ultimo('vis-' + k) >= 3) { marcarUlt('vis-' + k); anotar('visita', k, (novo ? 'Visitante raro: ' : '') + NOMES_VIS[k], TXT_VIS[k]); }
    try { toast(`<b>Visitante raro!</b>${{ vagalume: 'Vaga-lumes estão piscando sobre o jardim.', louva: 'Um louva-a-deus pousou numa planta.', besouro: 'Um besouro-rinoceronte está atravessando o terreno.', morfo: 'Uma borboleta-morfo azul está passando!' }[k]}`, 'good', 5); } catch (e) { }
    try { sfx('find'); } catch (e) { }
    return true;
  }
  function atualizarVisita() {
    if (proxVisita < 0 || colony.time < proxVisita - DAY * 3) proxVisita = colony.time + DAY * (.4 + Math.random() * .8);
    if (vis) {
      const acabou = colony.time > vis.fim || (vis.k === 'vagalume' && dayFactor() > .35) || ((colony.rain || 0) > .4 && vis.k !== 'besouro') || (vis.k === 'louva' && (!plants.includes(vis.p) || !(vis.L.hp > .2)));
      if (acabou) vis = null;
      return;
    }
    if (colony.time >= proxVisita && !colony.founding) {
      const ok = Math.random() < .55 && tentarVisita();
      proxVisita = colony.time + DAY * (ok ? .9 + Math.random() * 1.1 : .15 + Math.random() * .2);
    }
  }
  function desenharVisita(sc) {
    if (!vis) return;
    const tt = S.t, idade = colony.time - vis.t0, resta = vis.fim - colony.time, alfa = Math.max(0, Math.min(1, idade / 2, resta / 2));
    ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.globalAlpha = alfa;
    const em = (x, y, s, fn, flip) => { const p = toScreen(x, y); if (p.x < -60 || p.x > SW + 60 || p.y < -60 || p.y > SH + 60) return; ctx.save(); ctx.translate(p.x, p.y); ctx.scale(s * sc * (flip ? -1 : 1), s * sc); fn(ctx); ctx.restore(); };
    if (vis.k === 'vagalume') {
      for (const l of vis.luzes) {
        const x = l.x + Math.sin(tt * .5 * l.v + l.f) * 22, col = Math.max(0, Math.min(GW - 1, Math.round(x / CS))), y = topoY(col) - l.y - Math.sin(tt * .7 + l.f) * 8;
        const pisca = Math.pow(Math.max(0, Math.sin(tt * 1.6 * l.v + l.f)), 3);
        const p = toScreen(x, y); if (p.x < -20 || p.x > SW + 20 || p.y < -20 || p.y > SH + 20) continue;
        const r = Math.max(3, 3.2 * sc) * (1 + pisca);
        const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.4); gr.addColorStop(0, `rgba(235,255,140,${.25 + .7 * pisca})`); gr.addColorStop(1, 'rgba(235,255,140,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.4, 0, TAU2); ctx.fill();
        ctx.fillStyle = `rgba(250,255,200,${.4 + .6 * pisca})`; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1, sc * .7), 0, TAU2); ctx.fill();
      }
    } else if (vis.k === 'louva') {
      const p = vis.p, q = leafWorld(p, vis.L), m = plantLeafMotion(p, vis.L, q.x, q.y - 2);
      em(q.x + m.dx, q.y - 2 + m.dy, .55, g => louvaDeus(g, tt), q.x < plantBase(p).x);
    } else if (vis.k === 'besouro') {
      const x = vis.x0 + vis.dir * 4 * idade, col = Math.round(x / CS); if (col > 1 && col < GW - 2) em(x, topoY(col) - 2.6, .42, g => besouroRino(g, tt), vis.dir < 0);
    } else if (vis.k === 'morfo') {
      const x = vis.x0 + vis.dir * 26 * idade, col = Math.round(x / CS); if (col > 1 && col < GW - 2) em(x, topoY(col) - 55 - Math.sin(tt * 1.3) * 14, .6, g => morfoAzul(g, tt), vis.dir < 0);
    }
    ctx.restore();
  }

  // ---------------- marcos da colônia ----------------
  const POP = [10, 25, 50, 100, 250, 500, 1000, 2000, 5000];
  const DIAS = [7, 30, 60, 100, 200, 365];
  function marcos() {
    const n = ants.filter(a => !a.dead).length;
    for (const m of POP) { const k = 'pop' + m; if (n >= m && !colony.diarioMarcos.includes(k)) { colony.diarioMarcos.push(k); anotar('marco', 'formiga', `${m.toLocaleString('pt-BR')} formigas!`, `A colônia chegou a ${m.toLocaleString('pt-BR')} formigas vivas. ${m >= 1000 ? 'Um formigueiro gigante!' : m >= 100 ? 'O formigueiro está ficando grande.' : 'A família está crescendo.'}`); } }
    const d = dia();
    for (const m of DIAS) { const k = 'dia' + m; if (d >= m && !colony.diarioMarcos.includes(k)) { colony.diarioMarcos.push(k); anotar('marco', 'sol', `${m} dias de história`, `Já se passaram ${m} dias desde a fundação.`); } }
    for (const [c, k, t, x] of [['sol', 'casta-sol', 'O primeiro soldado', 'Grande e de cabeça forte, ele protege as companheiras.'], ['ica', 'casta-ica', 'A primeira içá', 'Uma futura rainha, com asas. Um dia ela vai voar para fundar um ninho novo.'], ['bitu', 'casta-bitu', 'O primeiro bitu', 'Os machos alados só aparecem quando a colônia está madura.']]) {
      if (!colony.diarioMarcos.includes(k) && (ants.some(a => !a.dead && a.caste === c) || (typeof reproductives !== 'undefined' && reproductives.some(a => !a.dead && a.caste === c)))) { colony.diarioMarcos.push(k); anotar('marco', 'formiga', t, x); }
    }
  }

  // ---------------- notas a partir dos avisos do jogo ----------------
  // [chave, regex, ícone, título, texto, fauna para o bestiário, dias entre notas]
  const REGRAS = [
    ['chuva', /Começou a chover/i, 'chuva', 'Dia de chuva', 'As cortadeiras se recolheram e a terra ficou úmida.', null, 3],
    ['tempestade', /Tempestade!/i, 'chuva', 'Tempestade', 'Chuva forte e vento. A água tentou entrar pelos olheiros.', null, 2],
    ['granizo', /Granizo!/i, 'granizo', 'Chuva de granizo', 'Pedrinhas de gelo caíram do céu e todas se abrigaram.', null, 2],
    ['arco', /arco-íris/i, 'arco', 'Um arco-íris!', 'Depois da chuva, as cores apareceram no céu.', null, 2],
    ['seca', /período de seca/i, 'sol', 'Começou a seca', 'O solo está secando rápido. Água vale ouro.', null, 4],
    ['ventania', /Ventania!/i, 'vento', 'Ventania', 'As plantas balançaram muito e carregar folhas ficou difícil.', null, 3],
    ['primavera', /<b>Primavera<\/b>|começou a primavera/i, 'flor', 'Chegou a primavera', 'As plantas rebrotaram e a coleta recomeçou.', null, 1],
    ['verao', /começou o verão/i, 'sol', 'Chegou o verão', 'Dias longos e quentes: muito trabalho lá fora.', null, 1],
    ['outono', /começou o outono/i, 'folha', 'Chegou o outono', 'As folhas mudaram de cor. Hora de encher o estoque.', null, 1],
    ['inverno', /<b>Inverno<\/b>|começou o inverno/i, 'neve', 'Chegou o inverno', 'A colônia desacelerou e se aqueceu lá dentro.', null, 1],
    ['floracao', /Floração abundante/i, 'flor', 'Floração!', 'As plantas se encheram de flores e folhas novas.', null, 3],
    ['borboleta', /nova borboleta nasceu/i, 'borboleta', 'Nasceu uma borboleta', 'A lagarta virou borboleta aqui mesmo no terreno.', 'borboleta', 3],
    ['lagarta', /pequena lagarta nasceu|metamorfose/i, 'borboleta', 'Uma lagarta no jardim', 'Ela come folhas até virar casulo.', 'lagarta', 4],
    ['joaninha', /joaninha encontrou|joaninhas controlaram/i, 'joaninha', 'Joaninhas ajudaram', 'Elas comem pulgões e protegem as plantas.', 'joaninha', 4],
    ['sabia', /sabiá/i, 'passaro', 'Visita do sabiá', 'Ele come frutos e espalha sementes pelo terreno.', 'sabia', 4],
    ['bemtevi', /bem-te-vi/i, 'passaro', 'Um bem-te-vi apareceu', 'Um pássaro caçador rondou a trilha. Todas ficaram atentas.', 'bemtevi', 4],
    ['minhoca', /minhoca apareceu|minhoca está abrindo|minhoca entrou/i, 'minhoca', 'Uma minhoca por perto', 'Minhocas afofam o solo e abrem caminhos.', 'minhoca', 4],
    ['aranha', /aranha|teia/i, 'aranha', 'Uma aranha no caminho', 'Ela armou a teia perto da trilha.', 'aranha', 4],
    ['gafanhoto', /Um gafanhoto/i, 'inseto', 'Gafanhoto nas folhas', 'Ele disputou folhas com a colônia.', 'gafanhoto', 4],
    ['grilo', /Um grilo/i, 'inseto', 'Um grilo nas folhas', 'Ele disputou folhas com a colônia.', 'grilo', 4],
    ['formigaleao', /formiga-leão/i, 'inseto', 'A armadilha da formiga-leão', 'Um funil de areia escondia um caçador.', 'formigaleao', 5],
    ['moscas', /Moscas parasitoides/i, 'inseto', 'Moscas na trilha', 'Moscas parasitoides rondaram as cortadeiras.', 'moscas', 5],
    ['correicao', /correição/i, 'escudo', 'Ataque de correição', 'Formigas-de-correição invadiram! Os soldados defenderam o ninho.', 'correicao', 3],
    ['vitoria', /resistiu ao ataque/i, 'escudo', 'Vitória!', 'A colônia resistiu ao ataque.', null, 2],
    ['desmoronamento', /túnel cedeu/i, 'terra', 'Um túnel desmoronou', 'Um trecho cedeu e as escavadeiras foram reabrir.', null, 3],
    ['revoada', /revoada/i, 'asas', 'Preparando a revoada', 'Içás e bitus se preparam para voar e fundar novas colônias.', null, 5],
    ['muda', /germinou/i, 'broto', 'Uma muda nova', 'Uma semente germinou no terreno.', null, 3],
    ['operaria1', /primeira operária/i, 'formiga', 'A primeira operária', 'Ela nasceu! A colônia começou de verdade.', null, 999],
    ['sol1', /primeiro soldado/i, 'formiga', 'O primeiro soldado', 'Grande e de cabeça forte, ele protege as companheiras.', null, 999]
  ];
  function deToast(html) {
    if (!S.loaded || S.restoreBusy) return;
    const s = String(html || '').replace(/<b>(Primavera|Inverno)<\/b>/, m => m).replace(/\s+/g, ' ');
    estado();
    for (const [k, re, ic, tit, txt, fauna, gap] of REGRAS) {
      if (!re.test(s)) continue;
      if (k === 'sol1' && colony.diarioMarcos.includes('casta-sol')) return;
      if (k === 'sol1') colony.diarioMarcos.push('casta-sol');
      let novo = false; if (fauna) novo = ver(fauna);
      const u = ultimo(k);
      if (!novo && u >= 0 && dia() - u < gap) return;
      marcarUlt(k); anotar(fauna ? 'visita' : 'evento', ic, (novo ? 'Primeira vez: ' : '') + tit, txt);
      return;
    }
  }
  if (typeof toast === 'function') {
    const orig = toast;
    toast = function (html) { try { deToast(html); } catch (e) { } return orig.apply(this, arguments); };
  }

  // ---------------- ciclo ----------------
  let proxCheck = 0, ultimoSpawn = -1;
  function iniciarMundo() {
    estado(); validar();
    if (colony.tesMundo !== world.seed) {
      colony.tesMundo = world.seed; colony.tesouros = []; colocar(6);
      colony.tesProx = colony.time + DAY * (.6 + Math.random() * .6);
    }
    if (!colony.tesouros.length && !Number.isFinite(colony.tesProx)) colocar(6);
    reequilibrar(); colocarPerto(3);
    vis = null; proxVisita = -1; prox.clear();
  }
  // Prepara os ícones aos poucos, quando o aparelho está ocioso: o álbum abre sem engasgar.
  let aquecido = false;
  function aquecerIcones() {
    if (aquecido) return; aquecido = true;
    const fila = ITENS.map(r => [r[0], 72]).concat(ITENS.map(r => [r[0], 64]), ['vagalume', 'louva', 'besouro', 'morfo'].map(k => [k, 64]));
    // Pré-aquecimento opcional: não força trabalho durante quadros ocupados nem em aba oculta.
    if (typeof window.requestIdleCallback !== 'function') return;
    const agendar = () => window.requestIdleCallback(passo);
    const passo = d => {
      if (!document.hidden && d.timeRemaining() > 8 && fila.length) { const [id, px] = fila.shift(); icone(id, px); }
      if (fila.length) setTimeout(agendar, 200);
    };
    setTimeout(agendar, 6000);
  }
  function checar() {
    aquecerIcones();
    if (S.naturalizing) return; // durante a obra o mapa ainda pode ser desfeito
    if (ultimaColonia !== colony || colony.tesMundo !== world.seed || !colony.tesourosReequilibradosV1) { ultimaColonia = colony; iniciarMundo(); }
    for (const t of colony.tesouros.slice()) { if (exposto(t[1])) descobrir(t); }
    for (const t of colony.tesouros) prox.set(t[1], proximidade(t[1]));
    if (!Number.isFinite(colony.tesProx)) colony.tesProx = colony.time + DAY;
    if (colony.time >= colony.tesProx) {
      if (!colocarPerto(3) && colony.tesouros.length < 12) colocar(1);
      colony.tesProx = colony.time + DAY * (.7 + Math.random() * .9);
    }
    // De tempos em tempos, uma operária que passa ao lado desenterra o tesouro mais próximo.
    if (!Number.isFinite(colony.tesFaro)) colony.tesFaro = colony.time + DAY * (.5 + Math.random());
    if (colony.time >= colony.tesFaro) {
      const t = colony.tesouros.filter(t => prox.get(t[1]) > 0 && quemAchou(t[1])).sort((a, b) => prox.get(b[1]) - prox.get(a[1]))[0];
      if (t) descobrir(t);
      colony.tesFaro = colony.time + (t ? DAY * (2 + Math.random() * 2) : 15);
    }
    atualizarVisita();
    marcos();
  }
  function estrela(x, y, r, cor, a) {
    ctx.globalAlpha = a; ctx.fillStyle = cor; ctx.beginPath();
    for (let k = 0; k < 8; k++) { const ang = k * Math.PI / 4, rr2 = k % 2 ? r * .22 : r; ctx.lineTo(x + Math.cos(ang) * rr2, y + Math.sin(ang) * rr2); }
    ctx.closePath(); ctx.fill();
  }
  // Luz fraca dentro da terra: mostra onde há algo enterrado perto da galeria.
  function luzNaTerra(t, p0, cor, fase, sc) {
    const p = toScreen(cx(t[1]) * CS + CS / 2, cy(t[1]) * CS + CS / 2), r = Math.max(9, CS * 2.1 * sc);
    if (p.x < -r || p.x > SW + r || p.y < -r || p.y > SH + r) return;
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); g.addColorStop(0, cor); g.addColorStop(1, tomA(cor, 0, 0));
    ctx.globalAlpha = (.16 + .16 * p0) * (.75 + .25 * Math.sin(S.t * 1.3 + fase));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU2); ctx.fill();
  }
  function desenhar() {
    if (S.mode !== 'play' || !S.loaded || !ants.length) return;
    const now = performance.now();
    if (now >= proxCheck) { proxCheck = now + 400; try { checar(); } catch (e) { console.warn('tesouros', e); } }
    const sc = scale();
    // Brilhos de aviso: só aparecem quando um túnel chega perto.
    ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    for (const t of colony.tesouros) {
      const p0 = prox.get(t[1]) || 0; if (p0 <= 0) continue;
      const it = ITEM.get(t[0]); if (!it) continue;
      const fase = (t[1] * .37) % 6.28;
      luzNaTerra(t, p0, RAR[it.rar].luz, fase, sc);
      const s = Math.pow(Math.max(0, Math.sin(S.t * 2.1 + fase)), 6) * (.4 + .6 * p0) + (p0 > .5 ? (p0 - .5) * .3 : 0);
      if (s < .03) continue;
      const p = toScreen(cx(t[1]) * CS + CS / 2, cy(t[1]) * CS + CS / 2); if (p.x < -10 || p.x > SW + 10 || p.y < -10 || p.y > SH + 10) continue;
      const r = Math.max(4, Math.min(11, 2.4 * sc)) * (.7 + .5 * p0);
      estrela(p.x, p.y, r, RAR[it.rar].luz, s); estrela(p.x, p.y, r * .45, '#fff', s);
    }
    ctx.globalAlpha = 1;
    // Animação do achado: o item sobe com um halo da cor da raridade.
    for (let k = pops.length - 1; k >= 0; k--) {
      const f = pops[k], u = (now - f.t0) / 2600; if (u >= 1) { pops.splice(k, 1); continue; }
      const p = toScreen(f.x, f.y), sobe = Math.min(1, u * 3), y = p.y - 26 * (1 - Math.pow(1 - sobe, 3)), a = u < .8 ? 1 : (1 - u) / .2;
      const tam = Math.max(22, Math.min(44, 3.2 * sc * 6)) * (u < .12 ? .5 + u / .24 : 1);
      ctx.globalAlpha = a * .8; const gr = ctx.createRadialGradient(p.x, y, 0, p.x, y, tam); gr.addColorStop(0, RAR[f.rar].luz); gr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p.x, y, tam, 0, TAU2); ctx.fill();
      ctx.save(); ctx.translate(p.x, y); ctx.rotate(Math.sin(u * 12) * .08); ctx.globalAlpha = a; ctx.scale(tam / 22, tam / 22); try { D[f.id](ctx); } catch (e) { } ctx.restore();
      for (let j = 0; j < 4; j++) { const ang = u * 5 + j * 1.57; estrela(p.x + Math.cos(ang) * tam * .9, y + Math.sin(ang) * tam * .9, 4, '#fff', a * .9); }
    }
    ctx.globalAlpha = 1; ctx.restore();
    desenharVisita(sc);
  }

  // ---------------- páginas do álbum ----------------
  const IC_NOTA = {
    chuva: '<path d="M7 14h10a4 4 0 0 0 .5-8 5.5 5.5 0 0 0-10.6 1.2A3.5 3.5 0 0 0 7 14Z"/><path d="M9 17l-1 3m5-3-1 3m5-3-1 3"/>',
    granizo: '<path d="M7 13h10a4 4 0 0 0 .5-8 5.5 5.5 0 0 0-10.6 1.2A3.5 3.5 0 0 0 7 13Z"/><circle cx="9" cy="18" r="1"/><circle cx="13" cy="20" r="1"/><circle cx="16" cy="17" r="1"/>',
    arco: '<path d="M3 18a9 9 0 0 1 18 0"/><path d="M6.5 18a5.5 5.5 0 0 1 11 0"/><path d="M10 18a2 2 0 0 1 4 0"/>',
    sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
    vento: '<path d="M3 8h13a3 3 0 1 0-3-3M3 12h17M3 16h10a3 3 0 1 1-3 3"/>',
    flor: '<circle cx="12" cy="10" r="2.5"/><path d="M12 7.5a3 3 0 1 1 3 2.5M12 7.5a3 3 0 1 0-3 2.5M9 10a3 3 0 1 0 1.5 3.6M15 10a3 3 0 1 1-1.5 3.6M12 13v8m0-3c-2-2-4-1.5-5-1"/>',
    folha: '<path d="M5 19C5 10 10 5 20 4c0 9-5 15-13 15Z"/><path d="M5 19 13 11"/>',
    neve: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 2 3-2M9 20l3-2 3 2"/>',
    borboleta: '<path d="M12 7v12"/><path d="M12 9C9-1 2 4 5 10c1 2 4 2 7 1M12 9c3-10 10-5 7 1-1 2-4 2-7 1M12 12c-4 0-7 3-5 6 2 2 4 0 5-3M12 12c4 0 7 3 5 6-2 2-4 0-5-3"/>',
    joaninha: '<circle cx="12" cy="13" r="7"/><path d="M12 6v14M9 4l1.5 2M15 4l-1.5 2"/><circle cx="9" cy="11" r="1"/><circle cx="15" cy="15" r="1"/>',
    passaro: '<path d="M3 13c4 0 6-6 11-6a4 4 0 0 1 4 3l3 1-3 1c-1 4-5 6-10 6l-3 3v-4c-1-1-2-2-2-4Z"/><circle cx="15" cy="9.5" r=".6"/>',
    minhoca: '<path d="M3 15c2-4 4 2 6-2s4 2 6-2 4 2 6-2"/>',
    aranha: '<circle cx="12" cy="13" r="3"/><circle cx="12" cy="8.5" r="1.8"/><path d="M9 12 4 9V5m5 9-5 1-1 4m12-7 5-3V5m-5 9 5 1 1 4"/>',
    inseto: '<ellipse cx="12" cy="14" rx="4" ry="6"/><circle cx="12" cy="6.5" r="2"/><path d="M8 12H4m4 4H4m12-4h4m-4 4h4M10 5 8 2m6 3 2-3"/>',
    escudo: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6Z"/>',
    terra: '<path d="M3 20h18M5 20l3-7 3 3 3-6 5 10"/>',
    asas: '<path d="M12 6v14"/><path d="M12 9C8 3 3 4 3 8s5 4 9 3m0-2c4-6 9-5 9-1s-5 4-9 3"/>',
    broto: '<path d="M12 21v-9"/><path d="M12 12C12 7 8 5 4 5c0 5 4 7 8 7Zm0 0c0-4 3-7 8-7 0 5-4 7-8 7Z"/>',
    formiga: '<circle cx="12" cy="6" r="2.2"/><ellipse cx="12" cy="11" rx="2" ry="2.4"/><ellipse cx="12" cy="17.5" rx="3" ry="3.6"/><path d="M10 10 6 8m4 4-4 1m4 1-3 3m7-7 4-2m-4 4 4 1m-4 1 3 3M11 4 9 2m4 2 2-2"/>',
    estrela: '<path d="m12 3 2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7Z"/>'
  };
  const icNota = k => IC_NOTA[k] ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC_NOTA[k] + '</svg>' : '';
  function glifo(k) {
    if (D[k]) return '<img src="' + icone(k, 64) + '" alt="" width="32" height="32" decoding="async">';
    const g = typeof EVENT_GLYPHS !== 'undefined' && EVENT_GLYPHS[k];
    if (g) return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + g + '</svg>';
    return icNota('inseto');
  }
  function nota(r, n) {
    const [d, tipo, ic, tit, txt] = r, it = tipo === 'tesouro' || tipo === 'curiosidade' ? ITEM.get(ic) : null;
    const rar = it && tipo === 'tesouro' ? it.rar : '';
    const img = D[ic] ? '<img src="' + icone(ic, 72) + '" alt="" width="40" height="40" decoding="async">' : icNota(ic) || glifo(ic);
    return '<div class="dn dn-' + tipo + (rar ? ' dn-' + rar : '') + '" style="--rot:' + ((n * 37 % 7) - 3) * .55 + 'deg"><i class="dn-fita" aria-hidden="true"></i>'
      + '<span class="dn-ic">' + img + '</span><div class="dn-txt"><small>Dia ' + d + (rar ? ' · ' + RAR[rar].n : tipo === 'visita' ? ' · Visitante' : tipo === 'marco' ? ' · Marco' : '') + '</small><b>' + esc(tit) + '</b><p>' + esc(txt) + '</p></div></div>';
  }
  // Notas em páginas de até 3, da mais nova para a mais antiga. Cada página leva o dia mais recente.
  function paginasDiario() {
    estado(); const lista = colony.diario.slice().reverse(), out = [];
    for (let k = 0; k < lista.length; k += 3) {
      const grupo = lista.slice(k, k + 3), d1 = grupo[0][0], d2 = grupo[grupo.length - 1][0];
      out.push({ dia: d1, html: '<article class="diario-folha"><header class="diario-cab">' + icNota('folha') + '<span>Diário · ' + (d1 === d2 ? 'Dia ' + d1 : 'Dias ' + d2 + '–' + d1) + '</span></header>' + grupo.map((r, j) => nota(r, k + j)).join('') + '</article>' });
    }
    return out;
  }
  function slot(id) {
    const it = ITEM.get(id), r = colony.colecao.find(q => q[0] === id);
    return '<button type="button" class="tz-slot tz-' + it.rar + (r ? '' : ' tz-oculto') + '" data-tz="' + id + '" aria-label="' + esc(r ? it.nome : 'Tesouro desconhecido') + '"><img src="' + icone(id, 72) + '" alt="" width="36" height="36" decoding="async" draggable="false">' + (r && r[2] > 1 ? '<i>×' + r[2] + '</i>' : '') + '</button>';
  }
  function paginasColecao() {
    estado();
    const sec = c => '<h4 class="tz-sec">' + CAT[c] + ' <small>' + ITENS.filter(r => r[2] === c && colony.colecao.some(q => q[0] === r[0])).length + '/' + ITENS.filter(r => r[2] === c).length + '</small></h4><div class="tz-grade">' + ITENS.filter(r => r[2] === c).map(r => slot(r[0])).join('') + '</div>';
    const n = new Set(colony.colecao.map(r => r[0])).size;
    const cab = t => '<header class="tz-cab">' + icNota('estrela') + '<span>' + t + '</span><b>' + n + '/' + ITENS.length + '</b></header>';
    const vistos = FAUNA.filter(f => colony.vistos.includes(f[0])).length;
    const bichos = '<h4 class="tz-sec">Visitantes <small>' + vistos + '/' + FAUNA.length + '</small></h4><div class="tz-grade tz-fauna">' + FAUNA.map(f => { const v = colony.vistos.includes(f[0]); return '<button type="button" class="tz-slot ' + (f[3] ? 'tz-raro' : 'tz-comum') + (v ? '' : ' tz-oculto') + '" data-fa="' + f[0] + '" aria-label="' + esc(v ? f[1] : 'Visitante desconhecido') + '">' + glifo(f[3] ? f[0] : f[2]) + '</button>'; }).join('') + '</div>';
    return [
      '<article class="tz-folha">' + cab('Coleção do subsolo') + sec('fossil') + sec('natureza') + '</article>',
      '<article class="tz-folha">' + cab('Coleção do subsolo') + sec('mineral') + sec('perdido') + '</article>',
      '<article class="tz-folha">' + cab('Coleção do subsolo') + sec('vida') + bichos + '</article>'
    ];
  }
  function dica(el) {
    if (el.dataset.tz) {
      const it = ITEM.get(el.dataset.tz), r = colony.colecao.find(q => q[0] === it.id), R = RAR[it.rar];
      if (!r) return '<b>???</b> · ' + R.n + ' · ' + (it.rar === 'lendario' ? 'Escondido bem fundo. Cave muito longe da superfície.' : it.rar === 'raro' ? 'Procure nas camadas fundas.' : 'Cave túneis novos e procure brilhos na terra.');
      return '<b>' + esc(it.nome) + '</b> · ' + R.n + ' · dia ' + r[1] + (r[2] > 1 ? ' · ×' + r[2] : '') + '<br>' + esc(it.txt);
    }
    const f = FAUNA.find(q => q[0] === el.dataset.fa); if (!f) return '';
    if (!colony.vistos.includes(f[0])) return '<b>???</b> · ' + (f[3] ? 'Visitante raro. Aparece de vez em quando, em certos horários.' : 'Ainda não apareceu no seu terreno.');
    return '<b>' + esc(f[1]) + '</b>' + (f[3] ? ' · Visitante raro · ' + esc(TXT_VIS[f[0]] || '') : ' · já visitou o terreno');
  }
  function resumo() { estado(); return { tesouros: new Set(colony.colecao.map(r => r[0])).size, total: ITENS.length, notas: colony.diario.length, vistos: FAUNA.filter(f => colony.vistos.includes(f[0])).length, fauna: FAUNA.length }; }

  // Para testes: força um visitante específico.
  function visitaTeste(k) { for (let n = 0; n < 40; n++) { vis = null; if (tentarVisita() && vis.k === k) return true; } vis = null; return false; }
  // Para o PDF: desenha um item/visitante direto num canvas (caixa ~ -10..10).
  function desenharItem(g, id) { try { (D[id] || D.pedrinha)(g); } catch (e) { } }
  window.MF_TESOUROS = { desenharItem, RAR, CAT, FAUNA, TXT_VIS, IC_NOTA, desenhar, paginasDiario, paginasColecao, dica, resumo, anotar, icone, ITENS, colocar, colocarPerto, checar: () => checar(), visitaTeste, visitaAtual: () => vis };
})();
