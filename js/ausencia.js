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
  const ORCAMENTO = 10;       // ms por quadro, compartilhando a CPU com a renderização
  const LIMITE_MS = 45000;    // tempo real máximo do timelapse
  let pendente = 0, alvo = 0, alvoOriginal = 0, feito = 0, inicio = 0, ultimaUI = 0, escondidoEm = 0, ativo = false, el = null, antes = null, terminado = false;

  const nf = n => Math.round(n || 0).toLocaleString('pt-BR');
  function diasTxt(s){const d=s/DAY;if(d<.95){const h=Math.max(1,Math.round(d*24));return h+(h===1?' hora':' horas');}const n=Math.round(d*10)/10;return n.toLocaleString('pt-BR')+(n===1?' dia':' dias');}
  function linhasResumo(antes,depois){
  const dF=depois.ants-antes.ants,nasc=depois.born-antes.born,mortes=depois.deaths-antes.deaths;
  const ataques=depois.raids-antes.raids,vencidos=depois.raidsWon-antes.raidsWon,baixasInv=Math.max(0,Math.min(mortes,depois.raidLosses-antes.raidLosses));
  const pl=(n,um,varios)=>nf(n)+' '+(Math.abs(n)===1?um:varios);
  return [
    ['saldo','Saldo',(dF>0?'+':'')+pl(dF,'formiga','formigas'),dF<0?'neg':dF>0?'pos':''],
    ['egg','Nascimentos',nf(nasc),''],
    ['loss','Baixas',nf(mortes)+(baixasInv>0?` (${nf(baixasInv)} na invasão)`:''),''],
    ...(ataques>0?[['shield','Invasões',vencidos>=ataques?(ataques===1?'1 contida':`${nf(ataques)} contidas`):`${nf(vencidos)} de ${nf(ataques)} contidas`,vencidos>=ataques?'pos':'neg']]:[]),
    ...(depois.col>antes.col?[['gem','Tesouros','+'+nf(depois.col-antes.col),'pos']]:[]),
    ...(depois.vistos>antes.vistos?[['bug','Visitantes novos',nf(depois.vistos-antes.vistos),'']]:[]),
    ...(depois.revoadas>antes.revoadas?[['wings','Revoadas',nf(depois.revoadas-antes.revoadas),'']]:[]),
    ...(depois.cavado>antes.cavado?[['dig','Escavações','+'+pl(depois.cavado-antes.cavado,'célula','células'),'']]:[])
  ];
}
  function renderLinhas(agora){
  if(!el)return;
  const icons={saldo:'<path d="m3 16 6-6 4 4 7-8m-5 0h5v5"/>',egg:'<path d="M12 3c4 0 7 7 7 12a7 7 0 0 1-14 0c0-5 3-12 7-12Z"/>',loss:'<path d="M20 8c0-5-6-6-8-2-2-4-8-3-8 2 0 5 8 11 8 11s8-6 8-11Z M12 8l-2 4h4l-2 4"/>',shield:'<path d="m12 3 8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6Z"/>',gem:'<path d="m3 9 4-5h10l4 5-9 11Z M3 9h18 M7 4l5 16 5-16"/>',bug:'<ellipse cx="12" cy="13" rx="5" ry="7"/><path d="M9 6 7 3m8 3 2-3M7 10 3 8m4 6H3m5 4-4 3m13-11 4-2m-4 6h4m-5 4 4 3M12 7v13"/>',wings:'<path d="M12 12C7 3 2 3 3 9c0 4 4 6 9 5m0-2c5-9 10-9 9-3 0 4-4 6-9 5m0-2v8"/>',dig:'<path d="m4 20 13-13m-5-3c4-1 8 2 9 6M4 20l3-3"/>'};
  const ul=el.querySelector('.ausencia-lista');ul.hidden=false;
  const markup=linhasResumo(antes,agora).map(([key,k,v,c])=>`<li class="${c}"><span class="ausencia-label"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[key]}</svg>${esc(k)}</span><b>${esc(v)}</b></li>`).join('');
  if(ul.innerHTML!==markup)ul.innerHTML=markup;
}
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
      <div class="ausencia-txt"><small>Enquanto você esteve fora</small><b class="ausencia-titulo">Atualizando sua colônia…</b><span class="ausencia-linha"></span></div>
      <button type="button" class="ausencia-x" aria-label="Fechar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      <ul class="ausencia-lista"></ul>
      <div class="ausencia-barra" aria-hidden="true"><i></i></div></div>`;
    document.body.append(el);
    el.querySelector('.ausencia-x').onclick = () => { try { audioInit(); sfx('click'); } catch (_) { } fechar(); };
    requestAnimationFrame(() => el?.classList.add('on'));
    // Tocar ou clicar fora do card fecha o aviso (a colônia segue normalmente).
    const meu = el, fora = e => { if (el !== meu) { document.removeEventListener('pointerdown', fora, true); return; } if (meu.contains(e.target)) return; document.removeEventListener('pointerdown', fora, true); fechar(); };
    setTimeout(() => { if (el === meu) document.addEventListener('pointerdown', fora, true); }, 400);
  }
  function fechar() { if (!el) return; el.classList.remove('on'); const e = el; el = null; setTimeout(() => e.remove(), 350); terminado = false; }
  function comecar() {
    alvo = pendente; alvoOriginal = alvo; pendente = 0; feito = 0; inicio = performance.now(); ultimaUI = inicio; ativo = true; terminado = false; antes = retrato();
    S.timelapse = true; S.eventCamera = null; montarUI(); atualizarUI();
  }
  function atualizarUI() {
    if (!el) return; const agora = retrato();
    el.querySelector('.ausencia-barra i').style.width = Math.min(100, feito / Math.max(1, alvo) * 100) + '%';
    el.querySelector('.ausencia-linha').textContent = `Dia ${agora.dia} · ${nf(agora.ants)} formigas`;
    renderLinhas(agora);
  }
  function terminar(cedo) {
    ativo = false; S.timelapse = false; terminado = true;
    const depois = retrato(), dF = depois.ants - antes.ants;
    const nasc = depois.born - antes.born, mortes = depois.deaths - antes.deaths;
    const baixasInv = Math.max(0, Math.min(mortes, depois.raidLosses - antes.raidLosses));
    const tempo = diasTxt(feito);
    try { window.MF_TESOUROS?.anotar('marco', 'sol', 'Enquanto você esteve fora', `A colônia viveu ${tempo} sozinha: saldo de ${dF >= 0 ? '+' : ''}${nf(dF)} formigas, ${nf(nasc)} nascimentos e ${nf(mortes)} baixas${baixasInv > 0 ? ` (${nf(baixasInv)} na invasão)` : ''}.`); } catch (_) { }
    try { ECO.log(`a colônia viveu ${tempo} enquanto você esteve fora`); } catch (_) { }
    if (el) {
      el.classList.add('fim');
      el.querySelector('.ausencia-titulo').textContent = `Sua colônia avançou ${tempo}`;
      el.querySelector('.ausencia-linha').textContent = `Dia ${depois.dia} · ${nf(depois.ants)} formigas`;
      renderLinhas(depois);
      el.querySelector('.ausencia-barra i').style.width = '100%';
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
    const budget = ants.length >= 1000 ? 6 : ORCAMENTO;
    while (feito < alvo && performance.now() - t0 < budget) {
      if (queen && (queen.state === 'landing' || queen.state === 'shed')) { feito = alvo; break; }
      simStep(PASSO); feito += PASSO;
    }
    if (performance.now() - ultimaUI >= 250) { ultimaUI = performance.now(); atualizarUI(); }
    // Uma invasão em andamento termina dentro do resumo (até meio dia a mais), para não chegar outro aviso depois contando outra história.
    if (feito >= alvo && colony.raid && feito < alvoOriginal + DAY * .5 && performance.now() - inicio < LIMITE_MS) { alvo = Math.min(feito + 5, alvoOriginal + DAY * .5); return; }
    if (feito >= alvo || performance.now() - inicio > LIMITE_MS) terminar(false);
  }
  return { pedir, escondeu, voltou, quadro, ativo: () => ativo, CAP };
})();
