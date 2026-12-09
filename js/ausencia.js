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
    return { ants: ants.filter(a => !a.dead).length, born: colony.born || 0, deaths: colony.deaths || 0, col: new Set((colony.colecao || []).map(r => r[0])).size, notas: (colony.diario || []).length, revoadas: colony.revoadas || 0, cavado: world.stats.dugCells.length, dia: Math.floor(colony.time / DAY) + 1, vistos: (colony.vistos || []).length, raids: colony.stats?.raids || 0, raidsWon: colony.raidsWon || 0, raidLosses: colony.stats?.raidLosses || 0 };
  }
  function montarUI() {
    el?.remove(); el = document.createElement('div'); el.className = 'ausencia'; el.setAttribute('role', 'status');
    el.innerHTML = `<div class="ausencia-card"><span class="ausencia-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7.2 5.2h9.6c0 3.4-3.3 4.9-4.1 6.8.8 1.9 4.1 3.4 4.1 6.8H7.2c0-3.4 3.3-4.9 4.1-6.8-.8-1.9-4.1-3.4-4.1-6.8z" fill="rgba(225,240,250,.75)"/><path class="aus-areia-cima" d="M8.8 7.1h6.4c-.7 1.6-2.1 2.6-3.2 3.7-1.1-1.1-2.5-2.1-3.2-3.7z" fill="#e2a33a"/><path d="M12 12.1v4.4" stroke="#e2a33a" stroke-width=".9" class="aus-fio"/><path class="aus-areia-baixo" d="M8.3 18.8c.7-2 2.3-2.9 3.7-2.9s3 .9 3.7 2.9z" fill="#e2a33a"/><path d="M7.2 5.2h9.6c0 3.4-3.3 4.9-4.1 6.8.8 1.9 4.1 3.4 4.1 6.8H7.2c0-3.4 3.3-4.9 4.1-6.8-.8-1.9-4.1-3.4-4.1-6.8z" fill="none" stroke="#6d4220" stroke-width="1"/><path d="M8.7 6.4c.2 2 1.5 3.2 2.6 4.3" stroke="#fff" stroke-width=".8" fill="none" stroke-linecap="round"/><rect x="5.6" y="5" width="1.3" height="14" rx=".6" fill="#8a5a2e"/><rect x="17.1" y="5" width="1.3" height="14" rx=".6" fill="#8a5a2e"/><rect x="4.4" y="3.2" width="15.2" height="2.6" rx="1.2" fill="#9a6532"/><rect x="4.4" y="18.2" width="15.2" height="2.6" rx="1.2" fill="#7a4a22"/></svg></span>
      <div class="ausencia-txt"><small>Enquanto você esteve fora</small><b class="ausencia-titulo">A colônia está vivendo o tempo que passou</b><span class="ausencia-linha"></span></div>
      <button type="button" class="ausencia-x" aria-label="Fechar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      <ul class="ausencia-lista" hidden></ul>
      <div class="ausencia-barra"><i></i></div>
      <div class="ausencia-acoes"><button type="button" class="ausencia-btn">Ver agora</button></div></div>`;
    document.body.append(el);
    const acao = () => { try { audioInit(); sfx('click'); } catch (_) { } if (terminado) fechar(); else terminar(true); };
    el.querySelector('.ausencia-btn').onclick = acao; el.querySelector('.ausencia-x').onclick = acao;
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
    const nasc = depois.born - antes.born, mortes = depois.deaths - antes.deaths;
    const ataques = depois.raids - antes.raids, vencidos = depois.raidsWon - antes.raidsWon, baixasInv = Math.min(mortes, depois.raidLosses - antes.raidLosses);
    // Saldo, nascimentos e despedidas sempre batem: as baixas da invasão aparecem como parte das despedidas.
    const linhas = [
      ['Saldo', (dF > 0 ? '+' : '') + pl(dF, 'formiga', 'formigas'), dF < 0 ? 'neg' : dF > 0 ? 'pos' : ''],
      ['Nascimentos', nf(nasc), ''],
      ['Despedidas', nf(mortes) + (baixasInv > 0 ? ` (${nf(baixasInv)} na invasão)` : ''), ''],
      ...(ataques > 0 ? [['Invasões', vencidos >= ataques ? (ataques === 1 ? 'resistiu ao ataque' : `resistiu a ${nf(ataques)} ataques`) : `${nf(vencidos)} de ${nf(ataques)} contidas`, vencidos >= ataques ? 'pos' : 'neg']] : []),
      ...(depois.col > antes.col ? [['Tesouros', '+' + nf(depois.col - antes.col), 'pos']] : []),
      ...(depois.vistos > antes.vistos ? [['Visitantes novos', nf(depois.vistos - antes.vistos), '']] : []),
      ...(depois.revoadas > antes.revoadas ? [['Revoadas', nf(depois.revoadas - antes.revoadas), '']] : []),
      ...(depois.cavado > antes.cavado ? [['Túneis', '+' + pl(depois.cavado - antes.cavado, 'célula', 'células'), '']] : [])
    ];
    const tempo = diasTxt(feito);
    try { window.MF_TESOUROS?.anotar('marco', 'sol', 'Enquanto você esteve fora', `A colônia viveu ${tempo} sozinha: saldo de ${dF >= 0 ? '+' : ''}${nf(dF)} formigas, ${nf(nasc)} nascimentos e ${nf(mortes)} despedidas${baixasInv > 0 ? ` (${nf(baixasInv)} na invasão)` : ''}.`); } catch (_) { }
    try { ECO.log(`a colônia viveu ${tempo} enquanto você esteve fora`); } catch (_) { }
    if (el) {
      el.classList.add('fim');
      el.querySelector('.ausencia-titulo').textContent = `A colônia viveu ${tempo} sem você`;
      el.querySelector('.ausencia-linha').textContent = `Agora: dia ${depois.dia}, ${nf(depois.ants)} formigas.`;
      const ul = el.querySelector('.ausencia-lista'); ul.hidden = false;
      ul.innerHTML = linhas.map(([k, v, c]) => `<li class="${c}"><span>${esc(k)}</span><b>${esc(v)}</b></li>`).join('');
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
    // Uma invasão em andamento termina dentro do resumo (até meio dia a mais), para não chegar outro aviso depois contando outra história.
    if (feito >= alvo && colony.raid && feito < alvo + DAY * .5 && performance.now() - inicio < LIMITE_MS) { alvo = Math.min(feito + 5, alvo + DAY * .5); return; }
    if (feito >= alvo || performance.now() - inicio > LIMITE_MS) terminar(false);
  }
  return { pedir, escondeu, voltou, quadro, ativo: () => ativo, CAP };
})();
