'use strict';
// Acerto único das colônias antigas: tesouros que faltavam e dias do diário amontoados.
// Código puro (sem tela, sem sorteio solto): o servidor roda este mesmo arquivo nos saves da nuvem
// e chega ao mesmo resultado que o aparelho. Colônia nova já nasce com a marca e nunca passa por aqui.
const MF_MIGRACAO=(()=>{
  const DIA=180,ESTACAO=6; // segundos por dia e dias por estação, iguais aos do jogo
  const lim=(v,a,b)=>Math.max(a,Math.min(b,v)),lista=v=>Array.isArray(v)?v:[];
  const hojeDe=c=>Math.floor((Number(c.time)||0)/DIA)+1;
  // Sorteio com semente: a mesma colônia recebe sempre os mesmos tesouros.
  function dado(semente){let a=(Number(semente)||1)>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
  // Dia livre mais perto do alvo; sem dia livre, o menos cheio.
  function agenda(){
    const usados=new Map(),usar=d=>usados.set(d,(usados.get(d)||0)+1);
    const vaga=(alvo,de,ate)=>{
      de=Math.max(1,Math.ceil(de));ate=Math.max(de,Math.floor(ate));alvo=lim(Math.round(alvo),de,ate);
      let melhor=alvo,nota=Infinity;
      for(let d=de;d<=ate;d++){const n=(usados.get(d)||0)*1e6+Math.abs(d-alvo);if(n<nota){nota=n;melhor=d;}}
      return melhor;
    };
    return {usar,vaga};
  }

  // ---------------- História da colônia ----------------
  // [ordem, parte do caminho até o dia do bloco, dia máximo]
  const RITMO={start:[0,0,1],egg:[1,.02,2],garden:[2,.03,4],worker:[3,.04,5],phase1:[4,.05,6],trail:[5,.08,12],care:[6,.11,16],phase2:[7,.14,22],
    'project:nursery':[8,.2],winter:[9,.24],defense:[10,.29],'project:garden':[11,.34],journey:[12,.39],phase3:[13,.45],rescue:[14,.5],'project:trash':[15,.55],
    journey3:[16,.6],flight:[17,.65],'project:rest':[18,.7],phase4:[19,.75],'project:exit':[20,.8],journey20:[21,.86],journey9:[22,.92]};
  const CORRENTES=[['start','egg','worker','phase1','phase2','phase3','phase4'],['start','garden'],['worker','trail'],['worker','care'],['worker','defense'],['phase1','flight'],['worker','journey','journey3','journey20'],['journey','journey9'],['worker','rescue']];
  const RITMO_FORMIGA={pioneer:.03,forage:.3,dig:.4,garden:.5,nurse:.6,guard:.7,winter:.78};
  function historia(colony,formigas){
    if(colony.diarioReequilibradoV1===true)return;
    colony.diarioReequilibradoV1=true;
    // Entradas idênticas: fica a primeira.
    const vistos=new Set();colony.historyMemories=lista(colony.historyMemories).filter(r=>!vistos.has(r[0])&&vistos.add(r[0]));
    const linhas=new Set();if(Array.isArray(colony.log))colony.log=colony.log.filter(r=>{const k=r[0]+'|'+r[1];return !linhas.has(k)&&linhas.add(k);});
    const hoje=hojeDe(colony);if(hoje<=10)return;
    const {usar,vaga}=agenda();
    // Bloco: três ou mais registros no mesmo dia, ou dois que já nasceram como "de antes". Os primeiros dias são cheios de verdade.
    const blocos=(rows,dia,antigo)=>{
      const porDia=new Map();for(const r of rows){const d=dia(r);if(!porDia.has(d))porDia.set(d,[]);porDia.get(d).push(r);}
      const sai=new Set();for(const [d,rs] of porDia)if(d>3&&(rs.length>=3||rs.filter(antigo).length>=2))for(const r of rs)sai.add(r);
      return sai;
    };
    const mem=colony.historyMemories,mover=blocos(mem,r=>r[1],r=>r[2]===1),dias=new Map();
    for(const r of mem)if(!mover.has(r)){dias.set(r[0],r[1]);usar(r[1]);}
    const antes=id=>CORRENTES.flatMap(c=>c.includes(id)?c.slice(0,c.indexOf(id)):[]),depois=id=>CORRENTES.flatMap(c=>c.includes(id)?c.slice(c.indexOf(id)+1):[]);
    const ordem=id=>(RITMO[id]||[18,.7])[0];
    const inverno=ESTACAO*3+1; // primavera, verão, outono e então o primeiro inverno
    for(const r of [...mover].sort((a,b)=>ordem(a[0])-ordem(b[0]))){
      const [id,original]=r,[,parte,teto=Infinity]=RITMO[id]||[18,.7];
      let de=Math.max(1,...antes(id).map(k=>dias.has(k)?dias.get(k)+1:1));
      let ate=Math.min(original,...depois(id).map(k=>dias.has(k)?dias.get(k)-1:Infinity));
      if(id==='winter')de=Math.max(de,Math.min(inverno,original));
      if(id==='start')de=ate=1;
      const alvo=id==='winter'?de:Math.min(teto,1+(original-1)*parte);
      const novo=vaga(alvo,Math.min(de,original),Math.max(1,ate));
      dias.set(id,novo);usar(novo);
      // O quarto campo guarda o dia que estava no save.
      if(novo!==original){r[1]=novo;r[2]=0;r[3]=original;}
    }
    mem.sort((a,b)=>a[1]-b[1]||ordem(a[0])-ordem(b[0]));
    // Formigas de destaque: nunca antes de a própria formiga nascer.
    const nasceu=new Map(formigas.map(([nome,idade])=>[nome,Math.max(1,hoje-Math.floor((idade||0)/DIA))])),destaque=new Map();
    const titulos=blocos(lista(colony.historyAnts),r=>r[2],()=>false);
    for(const r of lista(colony.historyAnts)){
      if(titulos.has(r)){
        const original=r[2],de=Math.max(nasceu.get(r[0])||1,(dias.get('worker')||0)+1,r[1]==='guard'?dias.get('defense')||1:1,r[1]==='winter'?inverno:1);
        const novo=vaga(1+(original-1)*(RITMO_FORMIGA[r[1]]||.6),Math.min(de,original),original);
        if(novo!==original){r[2]=novo;r[3]=original;}
        usar(r[2]);
      }
      destaque.set(r[0],Math.max(destaque.get(r[0])||1,r[2]));
    }
    // Páginas "Em memória": entre o destaque da formiga e o dia do bloco.
    const lem=lista(colony.historyMemorial),partidas=[...blocos(lem,r=>r[1],r=>r[4]===1)];
    for(const r of lem)if(!partidas.includes(r))usar(r[1]);
    partidas.forEach((r,k)=>{
      const original=r[1],de=Math.min(original,(destaque.get(r[0])||(dias.get('worker')||1))+1);
      const novo=vaga(de+(original-de)*(k+1)/(partidas.length+1),de,original);
      usar(novo);if(novo!==original){r[1]=novo;r[5]=original;}
    });
    lem.sort((a,b)=>a[1]-b[1]);
  }

  // ---------------- Tesouros que faltavam ----------------
  // Quantos uma colônia desta idade teria achado: cerca de um a cada 15 dias.
  const esperados=hoje=>lim(Math.round(hoje/15),2,10);
  // Dia em que o diário chegou a esta colônia: antes dele, tudo é estimado; depois, é real.
  function lancamento(colony){
    const d=lista(colony.diario).filter(r=>r[3]!=='Tesouros do caminho').map(r=>r[0]),hoje=hojeDe(colony),l=d.length?Math.min(...d):hoje;
    return l>10?Math.min(l,hoje):0;
  }
  function tesouros(colony,itens,cavadas,semente,inicio){
    const hoje=hojeDe(colony),ate=inicio||hoje-1,porId=new Map(itens.map(r=>[r[0],r]));
    colony.colecao=lista(colony.colecao);colony.diario=lista(colony.diario);colony.diarioMarcos=lista(colony.diarioMarcos);
    if(colony.founding||hoje<10||cavadas<120)return;
    // O resumo da versão anterior vira uma anotação para cada tesouro.
    colony.diario=colony.diario.filter(r=>!(r[1]==='tesouro'&&r[3]==='Tesouros do caminho'));
    const tem=new Set(colony.colecao.map(r=>r[0])),alvo=esperados(hoje);
    let falta=tem.size*2<=alvo?alvo-tem.size:0;
    if(falta>0){
      const sorte=dado(semente),conta=rar=>[...tem].filter(id=>porId.get(id)?.[3]===rar).length;
      const raros=hoje>=120&&!conta('raro')&&!conta('lendario')?1:0,incomuns=Math.max(0,Math.floor(alvo*.3)-conta('incomum'));
      const tirar=(rar,q)=>{const l=itens.filter(r=>r[3]===rar&&!tem.has(r[0])),out=[];while(q-->0&&l.length)out.push(l.splice(Math.floor(sorte()*l.length),1)[0][0]);return out;};
      const r=tirar('raro',Math.min(raros,falta));falta-=r.length;
      const i=tirar('incomum',Math.min(incomuns,falta));falta-=i.length;
      const novos=[...tirar('comum',falta),...i,...r],{usar,vaga}=agenda();
      for(const c of colony.colecao)usar(c[1]);
      // Do mais antigo ao mais recente, dos comuns aos raros.
      novos.forEach((id,k)=>{const d=vaga(2+(ate-2)*(k+1)/(novos.length+1)+(sorte()-.5)*4,2,ate);usar(d);colony.colecao.push([id,d,1]);});
      colony.colecao.sort((a,b)=>a[1]-b[1]);
      colony.tesouros=lista(colony.tesouros).filter(t=>!novos.includes(t[0]));
      colony.treasures=(colony.treasures||0)+novos.length;
      for(const m of [1,5,10])if(colony.colecao.length>=m&&!colony.diarioMarcos.includes('col'+m))colony.diarioMarcos.push('col'+m);
    }
    // Todo tesouro do álbum ganha a sua página; quem já tem não ganha outra.
    const anotados=new Set(colony.diario.filter(r=>r[1]==='tesouro').map(r=>r[2]));
    for(const [id,d] of colony.colecao){
      const it=porId.get(id);if(!it||anotados.has(id)||colony.diario.length>=320)continue;
      colony.diario.push([d,'tesouro',id,it[1],('Encontrado por volta do Dia '+d+'. '+it[4]).slice(0,220)]);
    }
  }

  // ---------------- Diário do álbum ----------------
  const numero=t=>Number(String(t).replace(/\D/g,''));
  // Parte do caminho em que cada visitante costuma aparecer pela primeira vez.
  const VISITA=[[/lagarta/i,.12],[/joaninha/i,.18],[/borboleta/i,.23],[/grilo/i,.29],[/gafanhoto/i,.35],[/sabiá/i,.41],[/minhoca/i,.47],[/bem-te-vi/i,.53],[/aranha/i,.59],[/leão/i,.65],[/moscas/i,.71],[/correição/i,.78]];
  const CASTA=[[/^O primeiro soldado$/,.3],[/^A primeira içá$/,.6],[/^O primeiro bitu$/,.66]];
  function diario(colony,inicio){
    const notas=lista(colony.diario),hoje=hojeDe(colony);
    if(hoje>10){
      const ehPop=r=>/^[\d.]+ formigas!$/.test(r[3]),ehDias=r=>/^\d+ dias de história$/.test(r[3]),ehCol=r=>/^(O primeiro tesouro|\d+ tesouros na coleção)$/.test(r[3]);
      const casta=r=>CASTA.find(c=>c[0].test(r[3])),visita=r=>/^Primeira vez: /.test(r[3])?VISITA.find(v=>v[0].test(r[3])):null;
      const marcos=notas.filter(r=>r[1]==='marco'),porDia=new Map();
      for(const r of marcos)if(ehPop(r)||ehDias(r)||casta(r)){if(!porDia.has(r[0]))porDia.set(r[0],[]);porDia.get(r[0]).push(r);}
      // Só mudam de dia os marcos e as "primeiras vezes" registrados de uma vez quando o diário chegou.
      // Acontecimentos com dia certo (chuva, estações, ausências, vitórias) ficam onde estão.
      const mover=new Set();for(const [d,rs] of porDia)if(d>3&&rs.length>=3)for(const r of rs)mover.add(r);
      if(inicio)for(const r of notas)if(r[0]<=inicio+6&&(r[1]==='marco'&&(ehPop(r)||casta(r))||visita(r)))mover.add(r);
      const {usar,vaga}=agenda();for(const r of notas)if(!mover.has(r)&&!ehDias(r)&&!ehCol(r))usar(r[0]);
      // "30 dias de história" tem dia certo.
      for(const r of marcos)if(ehDias(r)){r[0]=Math.min(r[0],numero(r[3]));mover.delete(r);usar(r[0]);}
      // Coleção: o dia em que o álbum chegou àquele número.
      const achados=lista(colony.colecao).map(r=>r[1]).sort((a,b)=>a-b);
      for(const r of marcos)if(ehCol(r)){const m=/^O/.test(r[3])?1:numero(r[3]);if(achados[m-1]<r[0])r[0]=achados[m-1];usar(r[0]);}
      const teto=r=>inicio?Math.min(r[0],inicio):r[0];
      // População: cresce devagar no começo e acelera depois.
      const pops=[...mover].filter(ehPop).sort((a,b)=>numero(a[3])-numero(b[3]));let piso=3;
      for(const r of pops){
        const ate=teto(r),maior=numero(pops[pops.length-1][3]),parte=Math.pow(Math.log(numero(r[3]))/Math.log(maior*1.4),3.2);
        r[0]=vaga(1+(ate-1)*parte,Math.min(piso,ate),ate);piso=r[0]+1;usar(r[0]);
      }
      // Castas: soldados antes das futuras rainhas, e os machos por último.
      piso=4;
      for(const r of [...mover].filter(casta).sort((a,b)=>casta(a)[1]-casta(b)[1])){const ate=teto(r);r[0]=vaga(1+(ate-1)*casta(r)[1],Math.min(piso,ate),ate);piso=r[0]+1;usar(r[0]);}
      for(const r of [...mover].filter(visita)){const ate=teto(r);r[0]=vaga(1+(ate-1)*visita(r)[1],Math.min(4,ate),ate);usar(r[0]);}
    }
    // Ordem do tempo; no mesmo dia, o que foi escrito antes continua antes.
    colony.diario=notas.map((r,k)=>[r,k]).sort((a,b)=>a[0][0]-b[0][0]||a[1]-b[1]).map(x=>x[0]);
  }

  // Devolve 'feito', 'nada' (já passou por aqui) ou 'depois' (o jogo ainda vai criar o diário desta colônia).
  function aplicar({colony,formigas,cavadas,semente,itens}){
    if(!colony||colony.migracaoRetroativaV2===true)return 'nada';
    if(colony.historyVersion!==1||!Array.isArray(colony.diarioMarcos))return 'depois';
    historia(colony,formigas);
    const inicio=lancamento(colony);
    tesouros(colony,itens,cavadas,semente,inicio);
    diario(colony,inicio);
    colony.tesourosReequilibradosV1=true;
    colony.migracaoRetroativaV2=true;
    return 'feito';
  }
  // Save como está guardado (versão 4): usado no servidor.
  function aplicarNoSave(data,itens){
    if(!data||data.v!==4||!data.colony)return 'nada';
    let cavadas=0;for(const p of String(data.cell||'').split(',')){const [v,n]=p.split('x');if(+v===2)cavadas+=n?+n:1;}
    return aplicar({colony:data.colony,formigas:lista(data.ants).filter(a=>a[4]).map(a=>[a[4],a[2]]),cavadas,semente:data.seed,itens});
  }
  return {aplicar,aplicarNoSave};
})();
export default MF_MIGRACAO;
