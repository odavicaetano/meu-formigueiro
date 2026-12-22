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
  const falta=exp=>{
    if(!exp)return 'Sem validade';
    const h=(new Date(exp)-Date.now())/36e5,n=h<1?Math.max(1,Math.ceil(h*60)):h<48?Math.round(h):Math.round(h/24);
    return 'Acaba em '+n+(h<1?' min':h<48?' h':' dias');
  };
  const n=v=>(Number(v)||0).toLocaleString('pt-BR');
  const conta=(v,um,varios)=>n(v)+' '+(+v===1?um:varios);
  const numero=(icone,v,um,varios)=>`<span role="img" title="${conta(v,um,varios)}" aria-label="${conta(v,um,varios)}">${icone}<b>${n(v)}</b></span>`;
  const duracao=s=>s==null?'-':s<60?Math.round(s)+'s':Math.floor(s/60)+'m '+String(Math.round(s%60)).padStart(2,'0')+'s';
  const CORACAO='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/></svg>';
  const NOTA='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/><path class="risco" d="M4 4l16 16"/></svg>';
  // Senha da colônia: fica no save do dono, não vai na cópia do convite e permite ver e derrubar os links dela.
  function senha(criar){
    if(/^[0-9a-f]{32}$/.test(colony.visitKey))return colony.visitKey;
    if(!criar)return null;
    colony.visitKey=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
    saveSoon();return colony.visitKey;
  }
  // Sem conta e sem nenhum link criado, não há o que buscar.
  async function painel(){
    const k=senha(CLOUD.loggedIn);
    return k?CLOUD.invitePanel(k):{links:[],total:{},dias:[]};
  }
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
    const p=limpar(JSON.parse(str));
    p.nomeVisita=nomeLimpo(SLOTS.nameOf());
    return JSON.stringify(p);
  }
  const nomeLimpo=v=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,40):'';

  // ---- painel do convite ----
  const traco=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
  const CORRENTE=traco('<path d="M10 13.5a4.5 4.5 0 0 0 6.6.4l2.8-2.8a4.5 4.5 0 0 0-6.4-6.4l-1.5 1.5"/><path d="M14 10.5a4.5 4.5 0 0 0-6.6-.4l-2.8 2.8a4.5 4.5 0 0 0 6.4 6.4l1.5-1.5"/>');
  const CERTO=traco('<path d="m5 12.5 4.5 4.5L19 7.5"/>');
  function openShare(){
    const dono=()=>(CLOUD.userId||'')+':'+SLOTS.current;
    let validade='7d';
    openModal(`<div class="modal-heading"><span class="modal-heading-icon">${svg('share')}</span><div><h2>${curto('Compartilhar seu formigueiro','Compartilhar')}</h2></div></div>
      <p class="convite-texto">${curto('Gere um link exclusivo para alguém visitar seu formigueiro apenas no modo visualização.','Quem abrir o link só visita, sem mexer.')}</p>
      <div class="convite-duracao" role="group" aria-label="Duração do convite">${DURACOES.map(([v,n])=>`<button type="button" data-validade="${v}" aria-pressed="${v===validade}">${n}</button>`).join('')}</div>
      <div class="convite-link" id="conviteLink" hidden><input id="conviteUrl" readonly aria-label="Link do convite"><small id="conviteAte"></small></div>
      <div class="actions convite-acoes"><button type="button" id="conviteNovo" hidden>Novo link</button><button type="button" class="primary" id="conviteGerar">Gerar link</button><button type="button" id="conviteEnviar" title="Compartilhar" aria-label="Compartilhar" hidden>${svg('share')}</button></div>
      <p id="accMsg" class="form-msg" role="status" aria-live="polite"></p>
      <div class="convite-ativos" id="conviteAtivos"><div><h3>Links ativos</h3><ul></ul></div></div>`,()=>{
      const gerar=$('conviteGerar'),novo=$('conviteNovo'),enviar=$('conviteEnviar'),ativos=$('conviteAtivos'),lista=ativos.querySelector('ul');
      const info=document.createElement('button');
      info.type='button';info.id='conviteInfo';info.className='cozy-close';info.title='Ver visitas';info.setAttribute('aria-label','Ver visitas');
      info.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 11v6"/><path d="M12 7h.01"/></svg>';
      info.onclick=()=>{audioInit();sfx('uiDrop');openNestedSubmenu(openStats,openShare);};
      ($('mBack')||$('mClose')).before(info);
      const linha=l=>{
        const li=document.createElement('li');
        const normal=()=>{
          li.innerHTML=`<span class="convite-dados"><span class="ao-vivo"><i aria-hidden="true"></i>Ao vivo</span><small>${falta(l.exp)}</small>
            <span class="convite-numeros">${numero(mi('eye'),l.acessos,'acesso','acessos')}${numero(CORACAO,l.curtidas,'curtida','curtidas')}</span></span>
            <span class="convite-botoes"><button type="button" class="convite-icone" data-link="copiar" title="Copiar link" aria-label="Copiar link">${CORRENTE}</button><button type="button" class="convite-icone" data-link="enviar" title="Compartilhar" aria-label="Compartilhar">${svg('share')}</button><button type="button" data-link="derrubar">Derrubar</button></span>`;
          const [corrente,mandar,derrubar]=li.querySelectorAll('button'),url=enderecoDe(l.id);let volta=0;
          const copiarEste=async()=>{
            sfx('click');
            const campo=document.createElement('input');campo.value=url;campo.readOnly=true;campo.className='convite-copia';li.append(campo);
            const ok=await copiar(campo);campo.remove();
            if(!corrente.isConnected)return;
            if(!ok)return formMsg('Não deu para copiar. Tente de novo.');
            corrente.innerHTML=CERTO;corrente.classList.add('copiado');corrente.title='Link copiado';corrente.setAttribute('aria-label','Link copiado');
            clearTimeout(volta);volta=setTimeout(()=>{corrente.innerHTML=CORRENTE;corrente.classList.remove('copiado');corrente.title='Copiar link';corrente.setAttribute('aria-label','Copiar link');},2200);
          };
          corrente.onclick=()=>{audioInit();copiarEste();};
          mandar.onclick=()=>{audioInit();mandarLink(url,copiarEste,mandar);};
          derrubar.onclick=()=>{sfx('click');confirmar();};
        };
        const confirmar=()=>{
          li.innerHTML='<b>Derrubar este link?</b><span class="convite-escolha"><button type="button" class="sim">Sim</button><button type="button">Não</button></span>';
          const [sim,nao]=li.querySelectorAll('button');nao.focus({preventScroll:true});
          nao.onclick=()=>{sfx('click');normal();li.querySelector('[data-link=derrubar]').focus({preventScroll:true});};
          sim.onclick=async()=>{
            const dona=dono();sfx('click');sim.disabled=nao.disabled=true;
            try{await CLOUD.dropInvite(l.id,senha());}
            catch(e){if(li.isConnected){normal();formMsg(e.message||String(e));}return;}
            if(links.get(dona)?.url.endsWith('='+l.id))links.delete(dona);
            if(!li.isConnected)return;
            sfx('uiDrop');formMsg('Link derrubado!','good');mostrar();
            li.remove();ativos.classList.toggle('on',!!lista.children.length);
          };
        };
        normal();return li;
      };
      const listar=async()=>{
        try{
          const d=await painel();if(!lista.isConnected)return;
          lista.replaceChildren(...d.links.map(linha));ativos.classList.toggle('on',!!d.links.length);
        }catch(e){if(lista.isConnected)console.warn('Links ativos:',e);}
      };
      const mostrar=()=>{
        const c=links.get(dono());
        $('conviteLink').hidden=novo.hidden=enviar.hidden=!c;
        gerar.textContent=c?'Copiar link':'Gerar link';
        if(c){$('conviteUrl').value=c.url;$('conviteAte').textContent=ate(c.exp);}
      };
      for(const b of $('sheet').querySelectorAll('[data-validade]'))b.onclick=()=>{
        validade=b.dataset.validade;sfx('click');
        for(const o of $('sheet').querySelectorAll('[data-validade]'))o.setAttribute('aria-pressed',String(o===b));
      };
      const criar=async botao=>{
        const chave=dono(),antes=botao.textContent;let feito=false;
        formMsg('','');gerar.disabled=novo.disabled=enviar.disabled=true;botao.textContent='Gerando…';
        try{
          const r=await CLOUD.createInvite((senha(true),copia()),validade,senha());
          links.set(chave,{url:enderecoDe(r.id),exp:r.exp});feito=true;sfx('goal');
        }catch(e){if(botao.isConnected)formMsg(e.message||String(e));}
        if(!botao.isConnected)return;
        gerar.disabled=novo.disabled=enviar.disabled=false;botao.textContent=antes;
        if(feito){mostrar();listar();if(botao===novo)formMsg('Novo link pronto!','good');}
      };
      let volta=0;
      const copiarLink=async()=>{
        sfx('click');
        if(!await copiar($('conviteUrl')))return formMsg('Segure o link para copiar.');
        if(!gerar.isConnected)return;
        formMsg('','');gerar.textContent='Link copiado!';gerar.classList.add('copiado');
        clearTimeout(volta);volta=setTimeout(()=>{gerar.classList.remove('copiado');if(!gerar.disabled)gerar.textContent='Copiar link';},2200);
      };
      gerar.onclick=()=>{audioInit();return links.has(dono())?copiarLink():criar(gerar);};
      enviar.onclick=async()=>{
        const c=links.get(dono());if(!c)return;
        audioInit();mandarLink(c.url,copiarLink,enviar);
      };
      novo.onclick=()=>{audioInit();clearTimeout(volta);gerar.classList.remove('copiado');gerar.textContent='Copiar link';criar(novo);};
      $('conviteUrl').onfocus=e=>e.target.select();
      mostrar();listar();
    });
  }

  // ---- visitas recebidas ----
  function openStats(){
    openModal(`<div class="modal-heading"><span class="modal-heading-icon">${svg('chart')}</span><div><h2>Visitas</h2></div></div>
      <div class="visitas-total"><div><b id="vsCurtidas">-</b><small>${CORACAO}Curtidas</small></div><div><b id="vsAcessos">-</b><small>${mi('eye')}Acessos</small></div><div><b id="vsMedia">-</b><small><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/></svg>Tempo médio</small></div></div>
      <div class="visitas-semana"><p class="visitas-legenda"><span class="acessos">Acessos</span><span class="curtidas">Curtidas</span></p><div class="visitas-dias" role="group" aria-label="Últimos 7 dias"></div><p id="vsDia" role="status">Buscando…</p></div>`,async()=>{
      const caixa=$('sheet').querySelector('.visitas-dias'),texto=$('vsDia');
      let d;
      try{d=await painel();}catch(e){if(texto.isConnected)texto.textContent=e.message||String(e);return;}
      if(!texto.isConnected)return;
      $('vsCurtidas').textContent=n(d.total.curtidas);$('vsAcessos').textContent=n(d.total.acessos);$('vsMedia').textContent=duracao(d.total.media);
      if(!+d.total.acessos&&!+d.total.curtidas){texto.textContent='Nenhuma visita ainda';return;}
      const maior=Math.max(1,...d.dias.flatMap(x=>[x.acessos,x.curtidas]));
      const botoes=d.dias.map((x,i)=>{
        const data=new Date(x.dia+'T12:00'),hoje=i===d.dias.length-1,b=document.createElement('button');
        const nome=hoje?'Hoje':data.toLocaleDateString('pt-BR',{weekday:'long'}).replace(/^./,c=>c.toUpperCase());
        const frase=nome+': '+conta(x.acessos,'acesso','acessos')+' · '+conta(x.curtidas,'curtida','curtidas');
        b.type='button';b.setAttribute('aria-label',frase);
        b.innerHTML=`<span><i style="height:${x.acessos/maior*100}%"></i><i style="height:${x.curtidas/maior*100}%"></i></span><small>${hoje?'hoje':data.toLocaleDateString('pt-BR',{weekday:'short'}).replace('.','')}</small>`;
        const ver=()=>{texto.textContent=frase;for(const o of botoes)o.setAttribute('aria-pressed',String(o===b));};
        b.onclick=b.onpointerenter=b.onfocus=ver;b.ver=ver;return b;
      });
      caixa.append(...botoes);botoes.at(-1).ver();
    });
  }
  // A página do convite só existe para a prévia ter a capa própria; ela leva direto à visita.
  function enderecoDe(id){const url=new URL('convite/',location.origin+location.pathname);url.searchParams.set(PARAM,id);return url.href;}
  // Folha de compartilhar do aparelho; onde ela não existe, copia o link.
  async function mandarLink(url,copiarEste,botao){
    const dados={title:'Convite para o meu formigueiro',text:'Venha visitar o meu formigueiro!',url};
    if(!navigator.share||navigator.canShare&&!navigator.canShare(dados))return copiarEste();
    sfx('click');
    try{await navigator.share(dados);}
    catch(e){if(e.name!=='AbortError'&&botao.isConnected)await copiarEste();}
  }
  async function copiar(campo){
    try{await navigator.clipboard.writeText(campo.value);return true;}catch(e){}
    try{campo.focus({preventScroll:true});campo.select();return document.execCommand('copy');}catch(e){return false;}
  }

  // ---- contagem da visita ----
  // Só a sessão da aba guarda o que já foi contado. O save e o localStorage do visitante ficam intactos.
  const marcas=id=>{try{return JSON.parse(sessionStorage.getItem('mf-visita-'+id))||{};}catch(e){return {};}};
  const marcar=(id,k)=>{try{sessionStorage.setItem('mf-visita-'+id,JSON.stringify({...marcas(id),[k]:1}));}catch(e){}};
  function contarTempo(id){
    let desde=document.hidden?0:performance.now(),medida=!!marcas(id).tempo;
    const avisar=()=>{
      if(!desde)return;
      const seg=Math.round((performance.now()-desde)/1000);desde=0;
      if(seg<1)return;
      CLOUD.visitTime(id,seg,!medida);
      if(!medida){medida=true;marcar(id,'tempo');}
    };
    document.addEventListener('visibilitychange',()=>{if(document.hidden)avisar();else if(!desde)desde=performance.now();});
    addEventListener('pagehide',avisar);
    addEventListener('pageshow',()=>{if(!desde&&!document.hidden)desde=performance.now();});
  }

  // ---- visita ----
  // Devolve true quando o passeio começou e false quando o menu normal deve aparecer.
  async function comecar(){
    const id=codigo();
    title.stage='abrindo';showLoading('Abrindo o convite…');
    S.visita={exp:null};SLOTS.current=null;
    try{
      if(document.readyState==='loading')await new Promise(r=>document.addEventListener('DOMContentLoaded',r,{once:true}));
      const c=await CLOUD.openInvite(id,!marcas(id).acesso);
      marcar(id,'acesso');
      let str,nome='';
      // O conteúdo vem de outra pessoa: passa pela mesma conferência das partidas importadas.
      try{
        const bruto=await CLOUD.unpack(c.data);
        nome=nomeLimpo(JSON.parse(bruto).nomeVisita);
        str=JSON.stringify(limpar(JSON.parse(SLOTS.parseBackup(bruto).str)));
      }
      catch(e){throw Object.assign(Error('Convite danificado'),{status:404});}
      if(!loadGame(str))throw Object.assign(Error('Convite danificado'),{status:404});
      S.visita.exp=c.exp;S.visita.nome=nome||'Formigueiro';
      title.lastW=SW;title.lastH=SH;paperBackground();
      S.loaded=true;enterPlay();montarBarra(id);contarTempo(id);hideLoading();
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
  function montarBarra(id){
    document.body.classList.add('visitando');
    const b=document.createElement('div');b.id='visitaBar';b.setAttribute('role','group');b.setAttribute('aria-label','Visita ao formigueiro');
    b.innerHTML=`<span class="visita-selo"><span class="visita-olho">${mi('eye')}</span><span class="visita-nome"><b title="${esc(S.visita.nome)}">${statSvg('ant')}<span>${esc(S.visita.nome)}</span></b>${S.visita.exp?'<small>'+esc(ate(S.visita.exp))+'</small>':''}</span></span><button type="button" class="visita-bola" id="visitaMusica">${NOTA}</button><button type="button" class="visita-bola" id="visitaCurtir">${CORACAO}</button><button type="button" class="primary" id="visitaSair">${curto('Começar meu formigueiro','Criar o meu')}</button>`;
    const marca=document.createElement('div');marca.id='visitaMarca';marca.setAttribute('aria-hidden','true');
    marca.innerHTML='Meu,<br>Formigueiro';
    document.body.append(marca,b);
    // No celular o botão desce para o canto e a barra fica em uma linha só.
    const sairBtn=$('visitaSair'),estreita=matchMedia('(max-width:640px)'),lugar=()=>(estreita.matches?document.body:b).append(sairBtn);
    lugar();estreita.addEventListener('change',lugar);
    $('visitaSair').onclick=sair;
    // Liga e desliga só nesta visita: as preferências de quem visita não são gravadas.
    const m=$('visitaMusica'),nivel=S.musicaJogo>0?S.musicaJogo:.35;
    const tocando=v=>{
      S.musicaJogo=v?nivel:0;if(v&&!S.volume){S.volume=.5;audioVolume(.5);}
      m.classList.toggle('muda',!v);m.title=v?'Desligar a música':'Ligar a música';
      m.setAttribute('aria-label','Música');m.setAttribute('aria-pressed',String(v));
      window.MF_MUSICA?.atualizar();
    };
    tocando(S.musicaJogo>0&&S.volume>0);
    m.onclick=()=>{audioInit();tocando(!(S.musicaJogo>0));sfx('click');};
    const c=$('visitaCurtir');
    const curtido=v=>{c.classList.toggle('curtido',v);c.disabled=v;c.title=v?'Você curtiu':'Curtir';c.setAttribute('aria-label',c.title);};
    curtido(!!marcas(id).curtida);
    c.onclick=async()=>{
      audioInit();sfx('goal');curtido(true);
      try{await CLOUD.likeInvite(id);marcar(id,'curtida');}catch(e){curtido(false);}
    };
  }
  // Recarrega sem o convite: a cópia some da memória e o jogo abre no menu, com os saves de sempre.
  function sair(){
    try{sessionStorage.removeItem(VOLTA_KEY);}catch(e){}
    location.replace(location.pathname);
  }
  return {openShare,comecar,sair,copia,get convidado(){return codigo()!==null;}};
})();
