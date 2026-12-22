'use strict';
// ============================================================
//  CONVITE E VISITA
//  O dono gera um link com uma cópia do formigueiro. Quem abre o link passeia
//  por essa cópia só em memória: nada do visitante é lido, salvo ou apagado.
// ============================================================
const VISITA=(()=>{
  const PARAM='visitar';
  const DURACOES=[['24h','24 horas'],['7d','7 dias'],['sem','Sem validade']];
  const links=new Map(); // último convite de cada formigueiro, enquanto a página está aberta
  const ate=exp=>exp?'Válido até '+new Date(exp).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).replace(', ',' às '):'Sem validade';
  const codigo=()=>new URLSearchParams(location.search).get(PARAM);

  // ---- cópia ----
  // Fica de fora o que é só do dono: resumo de ausência, visitas e textos do PDF.
  function limpar(p){
    for(const k of Object.keys(p.colony))if(/^(absence|visit|pdf)/.test(k))delete p.colony[k];
    delete p.offlineSince;
    p.colony.observationMode=true;
    return p;
  }
  function copia(){
    const str=saveGame();
    if(!str)throw Error('Não deu para copiar o formigueiro agora. Tente de novo.');
    return JSON.stringify(limpar(JSON.parse(str)));
  }

  // ---- painel do convite ----
  function openShare(){
    const dono=()=>(CLOUD.userId||'')+':'+SLOTS.current;
    let validade='7d';
    openModal(`<div class="modal-heading"><span class="modal-heading-icon">${svg('share')}</span><div><h2>Compartilhar seu formigueiro</h2></div></div>
      <p class="convite-texto">Gere um link exclusivo para alguém visitar seu formigueiro apenas no modo visualização.</p>
      <div class="convite-duracao" role="group" aria-label="Duração do convite">${DURACOES.map(([v,n])=>`<button type="button" data-validade="${v}" aria-pressed="${v===validade}">${n}</button>`).join('')}</div>
      <div class="convite-link" id="conviteLink" hidden><input id="conviteUrl" readonly aria-label="Link do convite"><small id="conviteAte"></small></div>
      <div class="actions convite-acoes"><button type="button" id="conviteNovo" hidden>Gerar novo link</button><button type="button" class="primary" id="conviteGerar">Gerar link</button></div>
      <p id="accMsg" class="form-msg" role="status" aria-live="polite"></p>`,()=>{
      const gerar=$('conviteGerar'),novo=$('conviteNovo');
      const mostrar=()=>{
        const c=links.get(dono());
        $('conviteLink').hidden=novo.hidden=!c;
        gerar.textContent=c?'Copiar link':'Gerar link';
        if(c){$('conviteUrl').value=c.url;$('conviteAte').textContent=ate(c.exp);}
      };
      for(const b of $('sheet').querySelectorAll('[data-validade]'))b.onclick=()=>{
        validade=b.dataset.validade;sfx('click');
        for(const o of $('sheet').querySelectorAll('[data-validade]'))o.setAttribute('aria-pressed',String(o===b));
      };
      const criar=async botao=>{
        const chave=dono(),antes=botao.textContent;let feito=false;
        formMsg('','');gerar.disabled=novo.disabled=true;botao.textContent='Gerando…';
        try{
          const r=await CLOUD.createInvite(copia(),validade);
          const url=new URL(location.pathname,location.origin);url.searchParams.set(PARAM,r.id);
          links.set(chave,{url:url.href,exp:r.exp});feito=true;sfx('goal');
        }catch(e){if(botao.isConnected)formMsg(e.message||String(e));}
        if(!botao.isConnected)return;
        gerar.disabled=novo.disabled=false;botao.textContent=antes;
        if(feito){mostrar();if(botao===novo)formMsg('Novo link pronto!','good');}
      };
      let volta=0;
      gerar.onclick=async()=>{
        audioInit();
        if(!links.has(dono()))return criar(gerar);
        sfx('click');
        if(!await copiar($('conviteUrl')))return formMsg('Segure o link para copiar.');
        if(!gerar.isConnected)return;
        formMsg('','');gerar.textContent='Link copiado!';gerar.classList.add('copiado');
        clearTimeout(volta);volta=setTimeout(()=>{gerar.classList.remove('copiado');if(!gerar.disabled)gerar.textContent='Copiar link';},2200);
      };
      novo.onclick=()=>{audioInit();clearTimeout(volta);gerar.classList.remove('copiado');gerar.textContent='Copiar link';criar(novo);};
      $('conviteUrl').onfocus=e=>e.target.select();
      mostrar();
    });
  }
  async function copiar(campo){
    try{await navigator.clipboard.writeText(campo.value);return true;}catch(e){}
    try{campo.focus({preventScroll:true});campo.select();return document.execCommand('copy');}catch(e){return false;}
  }

  // ---- visita ----
  // Devolve true quando o passeio começou e false quando o menu normal deve aparecer.
  async function comecar(){
    const id=codigo();
    title.stage='abrindo';showLoading('Abrindo o convite…');
    S.visita={exp:null};SLOTS.current=null;
    try{
      if(document.readyState==='loading')await new Promise(r=>document.addEventListener('DOMContentLoaded',r,{once:true}));
      const c=await CLOUD.openInvite(id);
      let str;
      // O conteúdo vem de outra pessoa: passa pela mesma conferência das partidas importadas.
      try{str=JSON.stringify(limpar(JSON.parse(SLOTS.parseBackup(await CLOUD.unpack(c.data)).str)));}
      catch(e){throw Object.assign(Error('Convite danificado'),{status:404});}
      if(!loadGame(str))throw Object.assign(Error('Convite danificado'),{status:404});
      S.visita.exp=c.exp;
      title.lastW=SW;title.lastH=SH;paperBackground();
      S.loaded=true;enterPlay();montarBarra();hideLoading();
      return true;
    }catch(e){
      console.warn('Convite:',e);
      S.visita=null;S.loaded=false;S.mode='menu';resetColony();document.body.classList.remove('visitando');hideLoading(0);
      const vencido=e.status===404;
      if(vencido)limparEndereco();
      setTimeout(()=>avisar(vencido),900);
      return false;
    }
  }
  function limparEndereco(){try{history.replaceState(history.state,'',location.pathname);}catch(e){}}
  function avisar(vencido){
    if(S.mode!=='menu')return;
    openModal(`<div class="modal-heading"><span class="modal-heading-icon">${svg('share')}</span><div><h2>${vencido?'Convite encerrado':'Sem conexão'}</h2></div></div>
      <p class="convite-texto">${vencido?'Este convite de visualização expirou ou é inválido.':'Não foi possível abrir o convite. Confira a internet e tente de novo.'}</p>
      <div class="actions convite-acoes">${vencido?'':'<button type="button" id="conviteTentar">Tentar de novo</button>'}<button type="button" class="primary" id="conviteComecar">Começar meu formigueiro</button></div>`,()=>{
      $('conviteComecar').onclick=()=>{limparEndereco();audioInit();sfx('click');closeModal();};
      if($('conviteTentar'))$('conviteTentar').onclick=()=>location.reload();
    });
  }
  function montarBarra(){
    document.body.classList.add('visitando');
    const b=document.createElement('div');b.id='visitaBar';b.setAttribute('role','group');b.setAttribute('aria-label','Modo visualização');
    b.innerHTML=`<span class="visita-selo">${mi('eye')}<span><b>Modo visualização</b>${S.visita.exp?'<small>'+esc(ate(S.visita.exp))+'</small>':''}</span></span><button type="button" class="primary" id="visitaSair">Começar meu formigueiro</button>`;
    document.body.append(b);
    $('visitaSair').onclick=sair;
  }
  // Recarrega sem o convite: a cópia some da memória e o jogo abre no menu, com os saves de sempre.
  function sair(){
    try{sessionStorage.removeItem(VOLTA_KEY);}catch(e){}
    location.replace(location.pathname);
  }
  return {openShare,comecar,sair,copia,get convidado(){return codigo()!==null;}};
})();
