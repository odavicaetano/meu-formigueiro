'use strict';
// ============================================================
//  MODO OBSERVAÇÃO: A COLÔNIA VIVE ENQUANTO VOCÊ ESTÁ FORA
//  Ao voltar (jogo reaberto ou aba de novo visível), o tempo em que a
//  pessoa esteve fora é vivido de verdade pela simulação, num timelapse
//  rápido (até 3 dias de jogo). Nada é inventado: nascimentos, túneis,
//  visitas, tesouros e perdas acontecem pelas mesmas regras do jogo.
// ============================================================
const MF_AUSENCIA = (() => {
  const CAP = DAY * 3;        // no máximo 3 dias de jogo por volta
  const MIN = 45;             // ausências curtas não precisam de timelapse
  const PASSO = 0.1;          // mesmo passo usado nos testes longos da simulação
  const ORCAMENTO = 18;       // ms de simulação por quadro: a tela continua fluida
  const LIMITE_MS = 45000;    // tempo real máximo do timelapse
  let pendente = 0, alvo = 0, feito = 0, inicio = 0, escondidoEm = 0, ativo = false, el = null, antes = null, terminado = false;

  const nf = n => Math.round(n || 0).toLocaleString('pt-BR');
  const diasTxt = s => { const d = s / DAY; return d < .95 ? Math.max(1, Math.round(d * 24)) + ' horas da colônia' : (Math.round(d * 10) / 10).toLocaleString('pt-BR') + (d >= 1.95 ? ' dias' : ' dia'); };
  const obs = () => colony.observationMode === true && !colony.founding;

  function pedir(seg) {
    if (!Number.isFinite(seg) || seg < MIN || !obs()) return;
    pendente = Math.min(CAP, pendente + seg);
  }
  function escondeu() { escondidoEm = Date.now(); }
  function voltou() {
    if (!escondidoEm) return; const seg = (Date.now() - escondidoEm) / 1000; escondidoEm = 0;
    if (S.mode === 'play' && !ativo) pedir(seg);
  }
  function retrato() {
    return { ants: ants.filter(a => !a.dead).length, born: colony.born || 0, deaths: colony.deaths || 0, col: new Set((colony.colecao || []).map(r => r[0])).size, notas: (colony.diario || []).length, revoadas: colony.revoadas || 0, cavado: world.stats.dugCells.length, dia: Math.floor(colony.time / DAY) + 1, vistos: (colony.vistos || []).length };
  }
  function montarUI() {
    el?.remove(); el = document.createElement('div'); el.className = 'ausencia'; el.setAttribute('role', 'status');
    el.innerHTML = `<div class="ausencia-card"><span class="ausencia-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9"/></svg></span>
      <div class="ausencia-txt"><small>Enquanto você esteve fora…</small><b class="ausencia-titulo">A colônia está vivendo o tempo que passou</b><span class="ausencia-linha"></span></div>
      <div class="ausencia-barra"><i></i></div>
      <div class="ausencia-acoes"><button type="button" class="ausencia-btn">Ver agora</button></div></div>`;
    document.body.append(el);
    el.querySelector('.ausencia-btn').onclick = () => { try { audioInit(); sfx('click'); } catch (_) { } if (terminado) fechar(); else terminar(true); };
    requestAnimationFrame(() => el?.classList.add('on'));
  }
  function fechar() { if (!el) return; el.classList.remove('on'); const e = el; el = null; setTimeout(() => e.remove(), 350); terminado = false; }
  function comecar() {
    alvo = pendente; pendente = 0; feito = 0; inicio = performance.now(); ativo = true; terminado = false; antes = retrato();
    S.timelapse = true; S.eventCamera = null; montarUI(); atualizarUI();
  }
  function atualizarUI() {
    if (!el) return; const agora = retrato(), d = agora.ants - antes.ants;
    el.querySelector('.ausencia-barra i').style.width = Math.min(100, feito / Math.max(1, alvo) * 100) + '%';
    el.querySelector('.ausencia-linha').textContent = `Dia ${agora.dia} · ${nf(agora.ants)} formigas (${d >= 0 ? '+' : ''}${nf(d)})`;
  }
  function terminar(cedo) {
    ativo = false; S.timelapse = false; terminado = true;
    const depois = retrato(), dF = depois.ants - antes.ants;
    const pl = (n, um, varios) => nf(n) + ' ' + (Math.abs(n) === 1 ? um : varios);
    const itens = [
      (dF >= 0 ? '+' : '') + pl(dF, 'formiga', 'formigas'), pl(depois.born - antes.born, 'nascimento', 'nascimentos'), pl(depois.deaths - antes.deaths, 'despedida', 'despedidas'),
      ...(depois.col > antes.col ? [pl(depois.col - antes.col, 'tesouro novo', 'tesouros novos')] : []),
      ...(depois.revoadas > antes.revoadas ? [pl(depois.revoadas - antes.revoadas, 'revoada', 'revoadas')] : []),
      ...(depois.cavado > antes.cavado ? ['+' + pl(depois.cavado - antes.cavado, 'célula de túnel', 'células de túnel')] : []),
      ...(depois.vistos > antes.vistos ? [pl(depois.vistos - antes.vistos, 'visitante novo', 'visitantes novos')] : [])
    ];
    const tempo = diasTxt(feito);
    try { window.MF_TESOUROS?.anotar('marco', 'sol', 'Enquanto você esteve fora', `A colônia viveu ${tempo} sozinha: ${dF >= 0 ? '+' : ''}${nf(dF)} formigas, ${nf(depois.born - antes.born)} nascimentos.`); } catch (_) { }
    try { ECO.log(`a colônia viveu ${tempo} enquanto você esteve fora`); } catch (_) { }
    if (el) {
      el.classList.add('fim');
      el.querySelector('.ausencia-titulo').textContent = `A colônia viveu ${tempo} sem você`;
      el.querySelector('.ausencia-linha').innerHTML = `<span class="ausencia-pilulas">${itens.map(t => { const [n, ...r] = t.split(' '); return `<span><b>${esc(n)}</b> ${esc(r.join(' '))}</span>`; }).join('')}</span>`;
      el.querySelector('.ausencia-barra i').style.width = '100%';
      el.querySelector('.ausencia-btn').textContent = 'Continuar';
    }
    try { audioInit(); sfx('goal'); } catch (_) { }
    try { saveGame(); } catch (_) { }
  }
  // Chamado a cada quadro pelo laço principal, antes da simulação normal.
  function quadro() {
    if (S.mode !== 'play') { if (el && !ativo) fechar(); return; }
    if (!ativo) {
      if (pendente && !S.paused && !S.restoreBusy && !document.hidden && S.loaded && obs() && $('modal').hidden) comecar();
      return;
    }
    if (!obs()) { terminar(true); return; }
    if (S.paused || document.hidden || S.restoreBusy) return;
    const t0 = performance.now();
    while (feito < alvo && performance.now() - t0 < ORCAMENTO) {
      if (queen && (queen.state === 'landing' || queen.state === 'shed')) { feito = alvo; break; }
      simStep(PASSO); feito += PASSO;
    }
    atualizarUI();
    if (feito >= alvo || performance.now() - inicio > LIMITE_MS) terminar(false);
  }
  return { pedir, escondeu, voltou, quadro, ativo: () => ativo, CAP };
})();
