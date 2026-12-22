'use strict';

// A prévia não altera o mundo. O levantamento considera tanto as
// galerias abertas quanto os desenhos pendentes, mesmo sem saída própria.
const MF_NATURALIZAR = (() => {
  const steps = [1, GW, -1, -GW];
  const dist2 = (i,j) => (cx(i)-cx(j))**2 + (cy(i)-cy(j))**2;
  const centerX = i => (cx(i)+.5)*CS;
  const centerY = i => (cy(i)+.5)*CS;
  const inside = i => cx(i)>0 && cx(i)<GW-1 && cy(i)>0 && cy(i)<GH-2;
  const canWork = a => (a.caste==='min'||a.caste==='med') && !a.dead && !a.webTrap && !a.hitchHost;
  const sameNest = (i,zone) => world.cell[i]===DUG && !world.block[i] && zone[i]>0;

  const cropAt = i => world.fungus[i]>0 || world.infect[i]>0;
  const hasStock = i => cropAt(i) || world.junk[i]>0;
  function footprint(cells) {
    let left=GW,top=GH,right=0,bottom=0;
    for(const i of cells) {
      left=Math.min(left,cx(i)); right=Math.max(right,cx(i));
      top=Math.min(top,cy(i)); bottom=Math.max(bottom,cy(i));
    }
    const w=right-left+1,h=bottom-top+1;
    const long=Math.max(w,h),short=Math.min(w,h);
    return {w,h,line:long>=6 && (short<=2 || long>=short*2.8),
      center:idx(Math.round((left+right)/2),Math.round((top+bottom)/2))};
  }

  // A tinta das ferramentas fica na terra antes de haver qualquer túnel.
  // Retirar os planos antigos faz parte da prévia e também pode ser desfeito.
  function inspectPlans() {
    const marks=[],erase=[],cleared=new Uint8Array(NCELL),seeds=[];
    for(let i=0;i<NCELL;i++) if(inside(i) && (world.plan[i] || world.room[i]) &&
      (world.cell[i]===SOIL || world.cell[i]===MOUND)) marks.push(i);
    // Uma obstrução vazia de minhoca não deve chamar as escavadeiras
    // de volta ao trecho recém-fechado. Resgates com carga ficam intactos.
    const wormMarks=new Set((colony.fieldRescue||[]).filter(r=>r?.[1]==='worm' && !r[3] && !r[4] && !r[5]).map(r=>r[0]));
    const construction=new Set(activeBuild()?.slice(2)||[]);
    for(const {type,cells} of groups(marks)) {
      const shape=footprint(cells);
      const reusable=type===ROOM_GARDEN || type===ROOM_NURSERY || type===ROOM_TRASH;
      const partial=type!==ROOM_NONE && cells.some(i=>steps.some(d=>world.cell[i+d]===DUG && world.room[i+d]===type));
      const isolated=reusable && !cells.some(i=>steps.some(d=>world.cell[i+d]===DUG ||
        (world.plan[i+d] && world.room[i+d]!==type)));
      const remove=isolated || cells.length>=72 || partial || (type!==ROOM_NONE && shape.line) ||
        (type===ROOM_NONE && cells.length>=24 && !cells.some(i=>steps.some(d=>world.cell[i+d]===DUG)));
      if(!remove && !cells.some(i=>wormMarks.has(i)||construction.has(i))) continue;
      let removed=0;
      for(const i of cells) {
        if(!remove && !wormMarks.has(i) && !construction.has(i)) continue;
        if(journeyReserved(i) || world.block[i] || hasStock(i) || world.water[i]) continue;
        erase.push(i);cleared[i]=1;removed++;
      }
      if(reusable && !partial && removed && shape.line) seeds.push({center:shape.center,type});
    }
    return {erase,cleared,seeds};
  }

  // Busca em toda a grade, inclusive nas pontas do mapa. Uma ilha ocupada
  // recebe uma ligação até a galeria acessível mais próxima, se houver uma
  // rota de terra livre. Uma escavação vazia não ganha um túnel artificial.
  function reconnect(areas,zone,depth,queue,protectedAt,occupied) {
    const retired=[],links=[],islands=new Set(),roots=queue.slice();
    for(const a of areas) {
      if(a.active) continue;
      if(a.cells.some(i=>occupied.has(i) || hasStock(i))) islands.add(a.id);
      else {
        for(const i of a.cells) if(!protectedAt(i) && !steps.some(d=>world.cell[i+d]===AIR))
          retired.push(i);
      }
    }
    if(!islands.size || !roots.length) return {retired,links,unreachable:islands.size};
    const prev=new Int32Array(NCELL).fill(-1),source=new Int32Array(NCELL);
    for(const i of roots) {prev[i]=i;source[i]=zone[i];}
    for(let k=0;k<roots.length && islands.size;k++) {
      const i=roots[k];
      for(const d of steps) {
        const j=i+d;
        if(!inside(j) || prev[j]!==-1) continue;
        if(islands.has(zone[j])) {
          const a=areas[zone[j]-1],parent=areas[source[i]-1];
          islands.delete(a.id);
          // A ligação é uma opção de escavação. A antiga extremidade
          // não precisa permanecer aberta depois de mover o conteúdo.
          for(let t=i;zone[t]===0;t=prev[t]) {
            zone[t]=parent.id;depth[t]=1;queue.push(t);links.push(t);
          }
          for(const t of a.cells) {
            zone[t]=parent.id;parent.cells.push(t);queue.push(t);
            prev[t]=t;source[t]=parent.id;roots.push(t);
          }
          a.cells=[];
        } else if(!zone[j] && world.cell[j]===SOIL && !protectedAt(j)) {
          prev[j]=i;source[j]=source[i];roots.push(j);
        }
      }
    }
    return {retired,links,unreachable:islands.size};
  }

  // Dois ninhos com saídas separadas: se a rainha estiver no que não tem jardim
  // nem berçário, uma passagem por baixo da terra junta os dois.
  function joinQueen(areas,zone,depth,queue,protectedAt,links) {
    const home=queen && !queen.dead ? areas[zone[queen.ci]-1] : null;
    const lively=a=>a.cells.some(i=>world.room[i]===ROOM_GARDEN || world.room[i]===ROOM_NURSERY || cropAt(i));
    if(!home?.active || lively(home)) return;
    const goals=new Set(areas.filter(a=>a!==home && a.active && lively(a)).map(a=>a.id));
    if(!goals.size) return;
    const prev=new Int32Array(NCELL).fill(-1),list=home.cells.slice();
    for(const i of list) prev[i]=i;
    for(let k=0;k<list.length;k++) for(const d of steps) {
      const i=list[k],j=i+d;
      if(!inside(j) || prev[j]!==-1) continue;
      if(goals.has(zone[j])) {
        const other=areas[zone[j]-1];
        for(let t=i;zone[t]===0;t=prev[t]) {zone[t]=home.id;depth[t]=1;queue.push(t);links.push(t);}
        for(const t of other.cells) zone[t]=home.id;
        for(const key of ['cells','mouths','sites']) {home[key]=home[key].concat(other[key]);other[key]=[];}
        other.active=false;
        return;
      }
      if(!zone[j] && world.cell[j]===SOIL && !protectedAt(j)) {prev[j]=i;list.push(j);}
    }
  }

  function mapNest(light=false) {
    const {erase,cleared,seeds}=light?{erase:[],cleared:new Uint8Array(NCELL),seeds:[]}:inspectPlans();
    const zone = new Int32Array(NCELL), fixed = new Uint8Array(NCELL);
    const depth = new Uint8Array(NCELL), areas = [], queue = [];
    const {cell,plan,room,water,block} = world;
    const occupied=new Set();
    for(const a of [...ants,...reproductives,...invaders,...brood]) {
      occupied.add(a.ci);
      if(Number.isFinite(a.x) && Number.isFinite(a.y)) occupied.add(cellAt(a.x,a.y));
    }
    for(const batch of colony.leafCulture||[]) occupied.add(batch[2]);
    for(let start=0;start<NCELL;start++) {
      if(cell[start]!==DUG || block[start] || zone[start] || !inside(start)) continue;
      const id=areas.length+1,cells=[start];
      zone[start]=id;
      let entrance=-1;
      const mouths=[];
      for(let k=0;k<cells.length;k++) {
        const i=cells[k];
        for(const d of steps) {
          const j=i+d;
          if(cell[j]===AIR && world.walk[j]) {entrance=i;mouths.push(i);}
          if(cell[j]===DUG && !block[j] && !zone[j] && inside(j)) {
            cells.push(j);zone[j]=id;
          }
        }
      }
      const active=entrance>=0;
      areas.push({id,cells,entrance,mouths,active,anchors:new Set(),sites:[]});
      if(active) for(const i of cells) queue.push(i);
    }
    const pending=i=>plan[i] && !cleared[i];
    const fauna=ECO.surveyProtection();
    const protectedAt = i => cy(i)<=Math.max(world.top[cx(i)],world.naturalTop[cx(i)])+2 ||
      water[i]>0 || block[i] || pending(i) || world.treasure.has(i) || journeyReserved(i) ||
      fauna(centerX(i),centerY(i),CS*.6);
    const accessible=queue.slice();
    // Uma sala só desenhada e distante ganha um local perto de um acesso
    // real, em vez de continuar como uma faixa impossível de escavar.
    for(const {center,type} of seeds) {
      if(!accessible.length) break;
      const nearest=accessible.reduce((a,b)=>dist2(a,center)<dist2(b,center)?a:b);
      areas[zone[nearest]-1].sites.push({i:nearest,type});
    }
    const {retired,links,unreachable}=reconnect(areas,zone,depth,queue,protectedAt,occupied);
    joinQueen(areas,zone,depth,queue,protectedAt,links);
    // A margem é de cada galeria, não do centro da câmera ou do mapa.
    for(let k=0;k<queue.length;k++) {
      const i=queue[k];
      if(cell[i]===DUG && (protectedAt(i) || steps.some(d=>pending(i+d) || cell[i+d]===AIR) ||
        (room[i]!==ROOM_TRASH && world.junk[i]))) fixed[i]=1;
      if(depth[i]>=14) continue;
      for(const d of steps) {
        const j=i+d;
        if(!inside(j) || zone[j] || cell[j]!==SOIL || (room[j] && !cleared[j])) continue;
        if(protectedAt(j)) {zone[j]=-1;continue;}
        zone[j]=zone[i];depth[j]=depth[i]+1;queue.push(j);
      }
    }
    for(const i of queue) if(depth[i] && steps.some(d=>{
      const neighbor=zone[i+d];
      return neighbor>0 && neighbor!==zone[i] && areas[neighbor-1].active;
    })) fixed[i]=1;
    for(const a of [...invaders,...reproductives,...ants]) {
      if(a.webTrap || a.hitchHost || a.hitchRider || a.hopperGrip || !a.caste)
        if(cell[a.ci]===DUG && !room[a.ci]) fixed[a.ci]=1;
    }
    return {areas,zone,depth,fixed,queue,erase,cleared,retired,links,occupied,accessible,unreachable};
  }

  // Ordena os pontos por distância ao centro de uma elipse pouco inclinada.
  // A semente modifica a silhueta inteira, nunca um pixel isolado da borda.
  function roomPattern(n,seed,royal) {
    const aspect=royal ? .82 : .86+hash1(seed)*.13;
    const tilt=(hash1(seed+23)-.5)*.24,dx=hash1(seed+2)*.4,dy=hash1(seed+5)*.4;
    const radius=Math.ceil(Math.sqrt(n*.56))+1,pattern=[];
    for(let y=-radius;y<=radius;y++) for(let x=-radius;x<=radius;x++) {
      const u=x-dx, v=(y-dy-u*tilt)/aspect;
      pattern.push({x,y,d:y*GW+x,r:u*u+v*v});
    }
    return pattern.sort((a,b)=>a.r-b.r);
  }

  // Em vez de esticar uma sala contra um obstáculo, procura um centro
  // próximo no qual caiba o contorno. Só a borda externa pode se adaptar.
  function roundRoom(x,y,n,seed,royal,free) {
    const pattern=roomPattern(n,seed,royal);
    const maxLoss=Math.floor(n*.09), trial=pattern.slice(0,n+maxLoss);
    let best=null,score=Infinity;
    const x0=Math.round(x),y0=Math.round(y);
    for(let r=0;r<=24 && (r-1)**2<=score;r++) {
      for(let v=-r;v<=r;v++) for(let u=-r;u<=r;u++) {
        if(r && Math.abs(u)!==r && Math.abs(v)!==r) continue;
        const xx=x0+u,yy=y0+v,i=idx(xx,yy);
        const distance=(x-xx)**2+(y-yy)**2;
        if(distance>=score || xx<1 || xx>=GW-1 || yy<1 || yy>=GH-2 || !free(i)) continue;
        let count=0,loss=0;
        for(const pt of trial) {
          if(xx+pt.x<1 || xx+pt.x>=GW-1 || !free(i+pt.d)) {
            if(count<n*.72 || ++loss>maxLoss) break;
          } else if(++count===n) break;
        }
        const cost=distance+loss*6;
        if(count!==n || cost>=score) continue;
        const cells=[],seen=new Set();
        for(const pt of trial) {
          const j=i+pt.d;
          if(xx+pt.x<1 || xx+pt.x>=GW-1 || !free(j)) continue;
          if(j!==i && !steps.some(d=>seen.has(j+d))) continue;
          cells.push(j);seen.add(j);
          if(cells.length===n) break;
        }
        if(cells.length===n) {best=cells;score=cost;}
      }
    }
    return best;
  }

  // Um traço recém-feito pode ainda não estar nos campos de navegação.
  // Ler a grade atual também permite contar porções protegidas de uma sala.
  function groups(cells,labels=world.room) {
    const pending=new Set(cells), result=[];
    for(const start of pending) {
      const part=[start],type=labels[start];
      pending.delete(start);
      for(let k=0;k<part.length;k++) for(const d of steps) {
        const i=part[k]+d;
        if(labels[i]===type && pending.delete(i)) part.push(i);
      }
      result.push({cells:part,type,id:result.length});
    }
    return result;
  }

  // Abaixo de cada olheiro a chuva cai direto e o invasor chega primeiro.
  // As câmaras ficam ao lado dessa coluna, e a da rainha fica mais longe.
  const SHAFT_DROP=46;
  function rainColumn(area,margin,royal) {
    if(!margin) return ()=>false;
    return i=>area.mouths.some(m=>Math.abs(cx(m)-cx(i))<=margin && (royal || cy(i)-cy(m)<=SHAFT_DROP));
  }

  function designRooms(p) {
    const {zone,areas,fixed,keep,rooms}=p;
    const jobs=[],untouched=[],young=new Set(brood.map(b=>b.ci));
    const owner=new Int32Array(NCELL).fill(-1);
    // O contorno de um grupo é calculado no seu bairro original. Só
    // fragmentos vizinhos da mesma função compartilham o mesmo destino.
    function add(area,type,old,sites=old) {
      const id=jobs.length;
      for(const i of old) owner[i]=id;
      const royal=type===ROOM_ROYAL,garden=type===ROOM_GARDEN;
      const n=old.length,stock=old.filter(i=>garden?cropAt(i):type===ROOM_TRASH?world.junk[i]:young.has(i));
      const shape=footprint(sites), thin=shape.line;
      if(!royal && n>=100 && !thin && !stock.length && !old.some(i=>hasStock(i)||p.occupied.has(i))) {
        for(const i of old) rooms[i]=ROOM_NONE;
        return;
      }
      // Compacidade sem reduzir os estoques. Uma faixa vazia não precisa
      // reaparecer com a área inteira da pintura original.
      const min=royal?42:garden?28:24;
      const capacity=royal?Math.min(68,n):n>115?
        Math.min(n,Math.max(thin?56:90,Math.ceil(stock.length*(type===ROOM_NURSERY?2.8:1.12)))):
        type===ROOM_TRASH && n>72?Math.max(72,stock.length):n;
      const size=Math.max(min,capacity,stock.length);
      const limit=thin?46:type===ROOM_NURSERY?52:64;
      const parts=royal || (!thin && n<=115) ? 1 : Math.max(1,Math.ceil(size/limit));
      const sum=sites.reduce((s,i)=>{s.x+=cx(i);s.y+=cy(i);return s;},{x:0,y:0});
      let x=sum.x/sites.length,y=sum.y/sites.length;
      jobs.push({id,area,type,old,sites,size,parts,x,y,shape,royal,thin,margin:royal?6:3});
    }
    const labels=rooms.slice(),retiring=new Set(p.retired);
    for(const a of areas) {
      if(!a.active) {for(const i of a.cells) if(rooms[i] && !retiring.has(i)) untouched.push(i);continue;}
      const tiny=new Map(),tagged=a.cells.filter(i=>rooms[i] || cropAt(i));
      for(const i of tagged) if(cropAt(i)) labels[i]=ROOM_GARDEN;
      for(const {cells,type} of groups(tagged,labels)) {
        if(cells.length>=12 || type===ROOM_ROYAL || footprint(cells).line) {add(a,type,cells);continue;}
        const key=type*NCELL+Math.floor(cx(cells[0])/16)+GW*Math.floor(cy(cells[0])/16);
        if(!tiny.has(key)) tiny.set(key,{type,cells:[]});
        tiny.get(key).cells.push(...cells);
      }
      for(const c of tiny.values()) add(a,c.type,c.cells);
      for(const {i,type} of a.sites) add(a,type,[],[i]);
    }
    const budget=Math.max(0,MAX_CHAMBERS-groups(untouched,rooms).length);
    // Dar preferência às salas existentes se o mapa já estiver no limite.
    for(let k=jobs.length-1;k>=0 && jobs.length>budget;k--) {
      if(jobs[k].old.length) continue;
      jobs.splice(k,1);p.unplaced=true;
    }
    let slots=Math.max(0,budget-jobs.length);
    // As regiões maiores e as fileiras têm prioridade para a divisão.
    jobs.sort((a,b)=>b.size-a.size);
    for(const job of jobs) {
      job.count=Math.min(1+slots,job.parts,40);
      // No limite de salas ainda cabe arredondar um berçário muito
      // grande, conservando vagas para todas as crias que já estão nele.
      if(job.type===ROOM_NURSERY && job.count<job.parts)
        job.size=Math.min(job.size,Math.max(100*job.count,job.old.filter(i=>young.has(i)).length));
      slots-=job.count-1;
    }
    jobs.sort((a,b)=>Number(b.royal)-Number(a.royal) || b.size/b.count-a.size/a.count);
    const halo=new Uint8Array(NCELL);
    const mark=cells=>{
      for(const i of cells) for(let y=-2;y<=2;y++) for(let x=-2;x<=2;x++)
        if(x*x+y*y<=4 && cx(i)+x>=0 && cx(i)+x<GW) halo[i+y*GW+x]=1;
    };
    const changes=[],held=new Set();
    // Se uma sala não couber, reservar sua posição e refazer a distribuição.
    // Nunca sobrescrever uma câmara que precisou ficar no lugar.
    for(;;) {
      halo.fill(0);mark(untouched);changes.length=0;
      for(const job of held) mark(job.old);
      let retry=false;
      for(const job of jobs) {
        if(held.has(job)) continue;
        const {area,old,sites,id,x,y,type,size,count,shape,royal,thin}=job;
        const wet=rainColumn(area,job.margin,royal);
        const free=i=>zone[i]===area.id && !fixed[i] && !halo[i] && !wet(i) && (!hasStock(i) || owner[i]===id);
        const blobs=[],per=Math.ceil(size/count),seed=p.seed+sites[0];
        const horizontal=shape.w>=shape.h;
        if(count>1 && thin) sites.sort(horizontal?(a,b)=>cx(a)-cx(b):(a,b)=>cy(a)-cy(b));
        for(let k=0;k<count && per<=180;k++) {
          const n=Math.floor(size/count)+Number(k<size%count);
          let xx=x,yy=y;
          if(count>1 && thin) {
            const i=sites[Math.floor((k+.5)*sites.length/count)];
            const offset=(k%2?1:-1)*(1.8+hash1(seed+k)*1.6);
            xx=cx(i)+(horizontal?0:offset);yy=cy(i)+(horizontal?offset:0);
          } else if(count>1) {
            const angle=TAU*hash1(seed)+k*2.4,r=Math.sqrt((k+.4)*per*.62);
            xx+=Math.cos(angle)*r;yy+=Math.sin(angle)*r;
          }
          const cells=roundRoom(xx,yy,n,seed+k*31,royal,free);
          if(!cells) break;
          blobs.push(cells);mark(cells);
        }
        if(blobs.length!==count) {
          // Sem espaço ao lado da coluna, aproximar aos poucos antes de desistir.
          if(job.margin) {job.margin=job.margin>3?3:0;retry=true;break;}
          if(count>1 && Math.ceil(size/(count-1))<=180) job.count--;
          else held.add(job);
          retry=true;break;
        }
        const order=[];
        for(let k=0;k<per;k++) for(const cells of blobs) if(k<cells.length) order.push(cells[k]);
        changes.push({type,old,order,count,regrouped:thin||old.length<12,area});
      }
      if(!retry) break;
    }
    for(const job of held) {
      for(const i of job.old) if(cropAt(i)) fixed[i]=1;
      p.unplaced=true;
    }
    for(const c of changes) for(const i of c.old) rooms[i]=ROOM_NONE;
    for(const c of changes) {
      for(const i of c.order) {rooms[i]=c.type;keep[i]=1;}
      for(let k=0;k<c.count;k++) c.area.anchors.add(c.order[k]);
    }
    p.assigned=keep.slice();
    return changes;
  }

  // Desenha cada ramo de ponta a bifurcação. A curva perde amplitude nas
  // extremidades, mantendo as conexões e o centro das câmaras no lugar.
  function curveBranch(path,valid,keep,rooms,seed,shaft=false) {
    const n=path.length-1;
    if(!n) return;
    const angle=TAU*hash1(seed+path[0]*19);
    const painted=new Set();
    const at=k=>path[clamp(k,0,n)];
    function point(k) {
      const i=path[k],x=cx(i),y=cy(i);
      if(!k || k===n) return [x,y];
      const a=at(k-2),b=at(k+2);
      const dx=cx(b)-cx(a),dy=cy(b)-cy(a);
      const len=Math.hypot(dx,dy)||1;
      const average=coord=>(coord(a)+2*coord(at(k-1))+3*coord(i)+2*coord(at(k+1))+coord(b))/9;
      const bend=shaft?0:Math.sin(Math.PI*k/n)*Math.min(1.15,n*.09)*Math.sin(angle+k*.27);
      return [average(cx)-dy*bend/len,average(cy)+dx*bend/len];
    }
    // Rasteriza a curva com sobreposição em quatro direções. Em passagens
    // estreitas, preserva a linha segura encontrada na busca em vez de
    // alargar a curva sobre uma pedra, uma reserva ou uma célula molhada.
    let last=path[0], [x,y]=point(0),ok=true;
    painted.add(last);
    for(let k=1;k<=n && ok;k++) {
      const [x1,y1]=point(k),ns=Math.ceil(Math.hypot(x1-x,y1-y)*3);
      for(let j=1;j<=ns;j++) {
        const xx=lerp(x,x1,j/ns),yy=lerp(y,y1,j/ns);
        const i=idx(Math.round(xx),Math.round(yy));
        if(!valid(i)) {ok=false;break;}
        if(cx(i)!==cx(last) && cy(i)!==cy(last)) {
          const a=idx(cx(last),cy(i)),b=idx(cx(i),cy(last));
          if(!valid(a) && !valid(b)) {ok=false;break;}
          painted.add(valid(a)?a:b);
        }
        last=i;painted.add(i);
        if(rooms[i]) continue;
        const width=shaft?1.25:.97+.06*Math.sin(angle+.29*k);
        for(const d of steps) {
          const m=i+d;
          if(valid(m) && (cx(m)-xx)**2+(cy(m)-yy)**2<width*width) painted.add(m);
        }
      }
      x=x1;y=y1;
    }
    if(ok) {for(const i of painted) keep[i]=1;return;}
    for(let k=0;k<n;k++) {
      const i=path[k],j=path[k+1];
      keep[i]=keep[j]=1;
      if(cx(i)!==cx(j) && cy(i)!==cy(j)) {
        const a=idx(cx(i),cy(j)),b=idx(cx(j),cy(i));
        if(valid(a)) keep[a]=1;
        if(valid(b)) keep[b]=1;
      }
    }
  }

  // Uma árvore de caminhos por olheiro. O custo muda de maneira contínua ao
  // longo da galeria e cresce com a distância até o traçado do jogador.
  function tunnels(p) {
    const {areas,queue,zone,fixed,keep,rooms,depth}=p;
    const previous=new Int32Array(NCELL).fill(-1), cost=new Float64Array(NCELL).fill(Infinity);
    const weight=new Float32Array(NCELL),degree=new Uint8Array(NCELL);
    const directions=[...steps,GW+1,GW-1,-GW+1,-GW-1];
    const phase=hash1(p.seed)*Math.PI*2;
    for(const i of queue) {
      if(fixed[i] && depth[i]) continue;
      const x=cx(i),y=cy(i);
      const wave=Math.sin(.43*x+.26*y+phase)+Math.cos(.38*y-.22*x+phase);
      weight[i]=rooms[i] ? .54:1.55+.23*wave+.065*depth[i]**1.25;
    }
    for(const area of areas) {
      if(!area.active) continue;
      const {id,cells,mouths,anchors}=area;
      const royals=p.changes.filter(c=>c.type===ROOM_ROYAL && c.area===area);
      const royal=(royals.find(c=>c.old.includes(queen?.ci))||royals[0])?.order[0];
      if(royal!=null) area.entrance=mouths.reduce((a,b)=>
        Math.abs(cx(a)-cx(royal))<Math.abs(cx(b)-cx(royal))?a:b);
      const entrance=area.entrance;
      anchors.add(entrance);
      for(const i of cells) {
        if(rooms[i] || fixed[i]) keep[i]=1;
        if(fixed[i] || (rooms[i] && !p.assigned[i])) anchors.add(i);
      }
      // Fila de prioridade local. As entradas superadas são descartadas.
      const heap=[];
      function push(i,v) {
        let k=heap.length;
        while(k) {
          const parent=(k-1)>>1;
          if(heap[parent].v<=v) break;
          heap[k]=heap[parent]; k=parent;
        }
        heap[k]={i,v};
      }
      function pop() {
        const node=heap[0], last=heap.pop();
        if(heap.length) {
          let k=0;
          while(k*2+1<heap.length) {
            let next=k*2+1;
            if(next+1<heap.length && heap[next+1].v<heap[next].v) next++;
            if(heap[next].v>=last.v) break;
            heap[k]=heap[next]; k=next;
          }
          heap[k]=last;
        }
        return node;
      }
      const valid=i=>zone[i]===id && weight[i]>0;
      const roots=new Set([entrance]);
      // O poço desce com curvas suaves ao lado da câmara real e termina em um
      // bolsão. A galeria da rainha sai de lado e sobe um pouco antes de
      // entrar: a água da chuva para no bolsão, não na câmara.
      function route(from,to,sway,open=null) {
        if(from===to) return [from];
        const dx=cx(to)-cx(from),dy=cy(to)-cy(from);
        const length=dx*dx+dy*dy,scale=Math.sqrt(length),touched=[from];
        cost[from]=0;push(from,0);
        while(heap.length) {
          const {i,v}=pop();
          if(cost[i]!==v) continue;
          if(i===to) break;
          for(const d of steps) {
            const j=i+d;
            if(!valid(j) || (open && !open(j))) continue;
            const x=cx(j)-cx(from),y=cy(j)-cy(from);
            const along=(dx*x+dy*y)/length;
            const side=(dy*x-dx*y)/scale-sway*Math.sin(TAU*along);
            const next=v+1+Math.abs(side)*.48+(rooms[j] && rooms[j]!==ROOM_ROYAL?5:0);
            if(next>=cost[j]) continue;
            if(previous[j]===-1) touched.push(j);
            cost[j]=next;previous[j]=i;push(j,next);
          }
        }
        let path=null;
        if(previous[to]!==-1) {
          path=[to];
          while(path[path.length-1]!==from) path.push(previous[path[path.length-1]]);
          path.reverse();
        }
        for(const i of touched) {cost[i]=Infinity;previous[i]=-1;}
        heap.length=0;
        return path;
      }
      const near=(x,y)=>{
        for(let r=0;r<4;r++) for(let v=-r;v<=r;v++) for(let u=-r;u<=r;u++) {
          const i=idx(clamp(Math.round(x)+u,1,GW-2),clamp(Math.round(y)+v,1,GH-3));
          if(Math.max(Math.abs(u),Math.abs(v))===r && valid(i) && !rooms[i]) return i;
        }
        return -1;
      };
      let axis=null,lane=null;
      if(royal!=null && royal!==entrance) {
        const side=Math.sign(cx(royal)-cx(entrance))||1,gap=Math.abs(cx(royal)-cx(entrance));
        axis=new Uint8Array(NCELL);lane=new Uint8Array(NCELL);
        let done=false;
        if(gap>=9 && cy(royal)-cy(entrance)>=9) {
          const turn=near(cx(entrance),cy(royal)+1);
          const crest=near(cx(entrance)+side*Math.min(5,gap*.4),cy(royal)-3);
          const down=turn>=0 && route(entrance,turn,1.7);
          const rise=down && crest>=0 && route(turn,crest,0),into=rise && route(crest,royal,0);
          if(into) {
            curveBranch(down,valid,axis,rooms,p.seed,true);
            curveBranch(rise,valid,lane,rooms,p.seed,true);
            curveBranch(into,valid,lane,rooms,p.seed,true);
            // A câmara real fica no fim de uma galeria só dela: as outras
            // salas saem do poço e não usam a rainha como corredor.
            anchors.delete(royal);
            for(const i of queue) {
              if(lane[i] && !axis[i]) {keep[i]=1;weight[i]+=5;}
              else if(rooms[i]===ROOM_ROYAL && zone[i]===id) weight[i]+=5;
            }
            done=true;
            // O bolsão não serve de origem para outros ramos.
            p.sumps=p.sumps||[];
            let last=turn;
            for(let y=1;y<=6;y++) for(let x=-1;x<=1;x++) {
              const i=turn+y*GW+x;
              if(!valid(i) || rooms[i] || (y===6 && x)) continue;
              if(!steps.some(d=>axis[i+d] || lane[i+d] || p.sumps.includes(i+d))) continue;
              p.sumps.push(i);weight[i]+=8;if(!x)last=i;
            }
            if(last!==turn) p.sumpEnds=[...(p.sumpEnds||[]),{area,i:last}];
          }
        }
        if(!done) {
          const path=route(entrance,royal,1.7);
          if(path) {curveBranch(path,valid,axis,rooms,p.seed,true);done=true;}
        }
        if(done) for(const i of queue) if(axis[i]) {keep[i]=1;roots.add(i);}
      }
      // Cada ramo sai da parte mais próxima da coluna. Um ramo já
      // conectado também serve de origem para a próxima câmara.
      const waiting=new Set(anchors);
      for(const i of roots) {cost[i]=0;push(i,0);waiting.delete(i);}
      while(heap.length && waiting.size) {
        const {i,v}=pop();
        if(cost[i]!==v) continue;
        if(waiting.delete(i) && v>0) {
          let j=i;
          while(cost[j]>0) {cost[j]=0;push(j,0);j=previous[j];}
          continue;
        }
        for(const d of directions) {
          const j=i+d;
          if(!valid(j)) continue;
          const diagonal=cx(i)!==cx(j) && cy(i)!==cy(j);
          if(diagonal && !valid(idx(cx(i),cy(j))) && !valid(idx(cx(j),cy(i)))) continue;
          const next=v+(weight[i]+weight[j])*(diagonal ? .7071:.5);
          if(next>=cost[j]) continue;
          cost[j]=next; previous[j]=i; push(j,next);
        }
      }
      if(waiting.size) throw new Error('Um dos caminhos ficou isolado.');
      const traced=new Set(roots);
      for(let i of anchors) {
        while(!traced.has(i)) {
          traced.add(i);i=previous[i];degree[i]++;
        }
      }
      for(const first of traced) {
        if(roots.has(first) || (degree[first]===1 && !anchors.has(first))) continue;
        const path=[first];
        let i=first;
        do { i=previous[i];path.push(i); } while(!roots.has(i) && degree[i]===1 && !anchors.has(i));
        curveBranch(path,valid,keep,rooms,p.seed);
      }
      if(axis) {
        // A busca anterior já virou traçado: recomeça limpa.
        heap.length=0;for(const i of queue) {cost[i]=Infinity;previous[i]=-1;}
        neighbors(area,royal,axis,lane,route,valid);
      }
      keep[entrance]=1;
    }
    // A rainha não mora sozinha: galerias curtas ligam a câmara dela ao berçário
    // e à sala mais próxima, longe do poço por onde a chuva desce.
    function neighbors(area,royal,axis,lane,route,valid) {
      const own=new Set(p.changes.find(c=>c.type===ROOM_ROYAL && c.order[0]===royal)?.order),wet=new Uint8Array(NCELL);
      for(const list of [queue.filter(i=>axis[i] || lane[i]),p.sumps||[]]) for(const i of list)
        for(let y=-2;y<=2;y++) for(let x=-2;x<=2;x++) wet[clamp(i+y*GW+x,0,NCELL-1)]=1;
      const open=i=>valid(i) && (own.has(i) || !wet[i]),list=[];
      for(const c of p.changes) if(c.area===area && c.type!==ROOM_ROYAL) for(let k=0;k<c.count;k++) {
        const i=c.order[k],d=Math.sqrt(dist2(i,royal));
        // Melhor descer da rainha para a sala: assim a água não volta para ela.
        list.push({i,d,v:d*(c.type===ROOM_NURSERY?.6:1)+Math.max(0,cy(royal)-cy(i))*1.2});
      }
      let links=0;
      for(const {i,d} of list.sort((a,b)=>a.v-b.v)) {
        const path=route(royal,i,0,open);
        if(!path || path.length>(links?d*1.8+6:d*3+14)) continue;
        curveBranch(path,open,keep,rooms,p.seed+links*31);
        if(++links===2) break;
      }
      // Sem um caminho seco e curto, vale o melhor que houver: ela nunca fica só com o poço.
      if(!links) for(const {i} of list) {
        const path=route(royal,i,0);
        if(!path) continue;
        curveBranch(path,valid,keep,rooms,p.seed);links=1;break;
      }
      p.queenLinks=links;
    }
    for(const i of p.sumps||[]) keep[i]=1;
    for(const {area,i} of p.sumpEnds||[]) area.anchors.add(i);
  }

  // Aparar pontas desocupadas até chegar à junção útil. Preencher só
  // reentrâncias locais, sem atalhos entre duas galerias independentes.
  function smoothJunctions(p) {
    const {queue,keep,fixed,zone,rooms}=p;
    const pinned=new Set();
    for(const area of p.areas) for(const i of area.anchors) pinned.add(i);
    const ends=queue.filter(i=>keep[i] && !rooms[i] && !fixed[i]);
    for(let k=0;k<ends.length;k++) {
      const i=ends[k];
      if(!keep[i] || fixed[i] || rooms[i] || pinned.has(i)) continue;
      const near=steps.filter(d=>keep[i+d] && zone[i+d]===zone[i]);
      if(near.length>1) continue;
      keep[i]=0;
      if(near.length) ends.push(i+near[0]);
    }
    const candidates=queue.slice();
    for(let t=0;t<candidates.length;t++) {
      const i=candidates[t];
      if(keep[i] || fixed[i] || rooms[i]) continue;
      let sides=0,corners=0;
      for(let k=0;k<4;k++) {
        const d=steps[k],e=steps[(k+1)%4];
        if(!keep[i+d] || zone[i+d]!==zone[i]) continue;
        sides++;
        if(keep[i+e] && keep[i+d+e] && zone[i+e]===zone[i] && zone[i+d+e]===zone[i]) corners++;
      }
      if(sides>=3 && corners>=sides-1) {
        keep[i]=1;
        for(const d of steps) if(!keep[i+d] && zone[i+d]===zone[i]) candidates.push(i+d);
      }
    }
  }

  // A ordem de escavação avança desde o ninho aberto. Para o aterro, a
  // busca parte do destino e é invertida, fechando primeiro os becos.
  function construction(p) {
    const {queue,areas,keep,zone}=p, before=i=>sameNest(i,zone);
    function flood(start,pass) {
      const list=start.slice(), seen=new Uint8Array(NCELL);
      for(const i of list) seen[i]=1;
      for(let k=0;k<list.length;k++) {
        const i=list[k];
        for(const d of steps) {
          const j=i+d;
          if(!seen[j] && zone[j]===zone[i] && pass(j)) {seen[j]=1;list.push(j);}
        }
      }
      return list;
    }
    const roots=areas.filter(a=>a.active).map(a=>a.entrance);
    const connected=flood(roots,i=>keep[i]);
    if(connected.length!==queue.filter(i=>keep[i]).length) throw new Error('O novo traçado não tem saída.');
    // Se a nova câmara ficar inteiramente fora da ilha original, abrir
    // acesso temporário para a transferência e aterrá-lo na volta.
    const work=keep.slice(),via=new Int32Array(NCELL).fill(-1);
    const reachable=flood(connected,before);
    for(const i of reachable) {work[i]=1;via[i]=i;}
    if(queue.some(i=>before(i) && !work[i])) {
      for(let k=0;k<reachable.length;k++) {
        const i=reachable[k];
        for(const d of steps) {
          const j=i+d;
          if(zone[j]!==zone[i] || via[j]>=0 || (p.fixed[j] && !before(j))) continue;
          via[j]=i;reachable.push(j);
        }
      }
      for(const i of queue) if(before(i) && !work[i]) {
        if(via[i]<0) throw new Error('Há uma escavação sem acesso para o aterro.');
        for(let j=i;!work[j];j=via[j]) work[j]=1;
      }
    }
    p.open=flood(p.accessible,i=>work[i]).filter(i=>!before(i));
    p.close=flood(connected,i=>work[i]).filter(i=>!keep[i]).reverse();
    p.nearest=new Int32Array(NCELL).fill(-1);
    for(const i of connected) p.nearest[i]=i;
    for(let k=p.close.length-1;k>=0;k--) {
      const i=p.close[k],d=steps.find(d=>zone[i+d]===zone[i] && p.nearest[i+d]>=0);
      p.nearest[i]=p.nearest[i+d];
      if(p.nearest[i]<0) throw new Error('Não há onde acomodar as formigas.');
    }
  }

  function inventory(p) {
    const moves=[],relocate=new Map(),cultures=new Map(),nurseries=new Map();
    for(const {old,type,order} of p.changes) {
      const available=new Set(order);
      if(type===ROOM_NURSERY) {
        const cradle={order,next:0};
        for(const i of old) nurseries.set(i,cradle);
      }
      for(let k=0;k<old.length;k++) {
        const i=old[k];
        if(type!==ROOM_GARDEN || !world.room[i] || world.room[i]===ROOM_GARDEN)
          relocate.set(i,available.has(i)?i:order[k%order.length]);
      }
      // Origem e destino de cada transferência são disjuntos. Nada é
      // arredondado, inclusive infecção, pilhas parciais e substrato.
      if(type===ROOM_GARDEN || type===ROOM_TRASH) {
        const garden=type===ROOM_GARDEN;
        const source=old.filter(i=>garden?(world.fungus[i] || world.infect[i]):world.junk[i]);
        const target=new Set(order.slice(0,source.length));
        const origins=source.filter(i=>!target.has(i)), taken=new Set(source);
        const dest=[...target].filter(i=>!taken.has(i));
        if(origins.length!==dest.length) throw new Error('Faltou espaço para a transferência.');
        for(let k=0;k<origins.length;k++) {
          const from=origins[k],to=dest[k];
          moves.push({from,to,carry:garden?'fungus':'waste'});
          if(garden) cultures.set(from,to);
          if(world.room[from]===type) relocate.set(from,to);
        }
      }
    }
    const getDest=i=>relocate.get(i) ?? (p.nearest[i]>=0 ? p.nearest[i] : i);
    for(const b of brood) {
      const cradle=!b.carried && nurseries.get(b.ci);
      const to=cradle ? cradle.order[cradle.next++%cradle.order.length]:getDest(b.ci);
      if(cradle || to!==b.ci) moves.push({from:b.ci,to,carry:b.type,b});
    }
    p.leaves=[];
    for(const batch of colony.leafCulture || []) {
      const to=cultures.get(batch[2]) ?? getDest(batch[2]);
      if(to!==batch[2]) p.leaves.push({batch,from:batch[2],to});
    }
    p.moves=moves;
    p.relocate=getDest;
    p.retag=p.queue.filter(i=>(p.cleared[i]?ROOM_NONE:world.room[i])!==p.rooms[i]).sort((a,b)=>Number(!p.rooms[a])-Number(!p.rooms[b]));
  }

  function plan() {
    const p=mapNest();
    // Reabrir a mesma proposta mantém o desenho.
    p.seed=Math.floor(hash1(world.seed+countUses()*739)*1e7);
    p.rooms=world.room.slice(); p.keep=new Uint8Array(NCELL);
    for(const i of p.erase) p.rooms[i]=ROOM_NONE;
    p.changes=designRooms(p);
    tunnels(p);
    smoothJunctions(p);
    construction(p);
    inventory(p);
    for(const i of p.retired) p.close.push(i);
    // Sem uma célula segura, preservar o fungo em vez de aterrar a origem.
    if(p.unplaced) {
      const moving=new Set(p.moves.filter(m=>m.carry==='fungus').map(m=>m.from));
      if(p.close.some(i=>cropAt(i) && !moving.has(i)))
        throw new Error('Não há espaço seguro para todos os fungos.');
    }
    return p;
  }

  // Refinar: passada leve sobre o ninho como ele está. Tira saliências, fecha
  // furinhos e pontas curtas e religa trechos soltos. Nenhuma sala ou galeria muda de lugar.
  function refine() {
    const p=mapNest(true),{queue,zone,fixed}=p;
    p.refine=true;p.seed=world.seed%1e7;p.changes=[];
    const rooms=p.rooms=world.room.slice(),keep=p.keep=new Uint8Array(NCELL);
    for(const i of queue) if(world.cell[i]===DUG) keep[i]=1;
    const closed=new Uint8Array(NCELL),opened=new Uint8Array(NCELL),young=new Set(brood.map(b=>b.ci));
    const free=i=>zone[i]>0 && !fixed[i];
    const open=i=>{keep[i]=opened[i]=1;};
    const close=i=>{keep[i]=0;closed[i]=1;rooms[i]=ROOM_NONE;};
    // A religação tem duas células de largura, como as outras galerias.
    for(const i of p.links) for(const j of [i,i+1,i+GW])
      if(j===i || (free(j) && world.cell[j]===SOIL && zone[j]===zone[i])) open(j);
    const small=new Set();
    for(const {cells} of world.chambers) if(cells.length<12) for(const i of cells) small.add(i);
    const busy=i=>hasStock(i) || young.has(i) || small.has(i) || i===queen?.ci;
    const ring=[-GW-1,-GW,-GW+1,1,GW+1,GW,GW-1,-1];
    const on=(i,k)=>keep[i+ring[k&7]] && zone[i+ring[k&7]]===zone[i];
    // Pontas de até três células não levam a lugar nenhum.
    const near=i=>steps.filter(d=>keep[i+d] && zone[i+d]===zone[i]);
    for(const start of queue) {
      if(!keep[start] || near(start).length!==1) continue;
      const path=[];let i=start,back=0;
      while(path.length<4 && keep[i] && free(i) && !rooms[i] && !busy(i) && !opened[i]) {
        const next=near(i).filter(d=>d!==back);
        if(next.length!==1) break;
        path.push(i);back=-next[0];i+=next[0];
      }
      if(path.length && path.length<=3 && near(i).length>=3) for(const j of path) close(j);
    }
    for(let pass=0;pass<3;pass++) for(const i of queue) {
      if(!free(i)) continue;
      let all=0,sides=0;
      for(let k=0;k<8;k++) if(on(i,k)) {all++;sides+=k&1;}
      if(!keep[i]) {
        if(closed[i] || world.cell[i]!==SOIL) continue;
        // Dente de terra dentro do túnel ou duas passagens que só se tocam pela quina.
        const touch=[1,3,5,7].some(k=>on(i,k) && on(i,k+2) && !keep[i+ring[(k+1)&7]]);
        if((all>=5 && sides>=2) || touch) open(i);
      } else if(!opened[i] && !busy(i) && !ring.some(d=>closed[i+d])) {
        const corner=sides===2 && all===3 && [1,3,5,7].some(k=>on(i,k) && on(i,k+1) && on(i,k+2));
        if((sides===1 && all>=2) || corner) close(i);
      }
    }
    for(const i of queue) if(opened[i]) for(const type of [ROOM_ROYAL,ROOM_GARDEN,ROOM_NURSERY,ROOM_TRASH])
      if(steps.filter(d=>keep[i+d] && rooms[i+d]===type).length>=3) rooms[i]=type;
    // Buracos soltos na terra: só os pequenos e vazios são fechados.
    const holes=new Set(p.retired);
    p.retired=p.areas.filter(a=>!a.active && a.cells.length && a.cells.length<=14 && a.cells.every(i=>holes.has(i) && !world.room[i])).flatMap(a=>a.cells);
    construction(p);
    inventory(p);
    for(const i of p.retired) p.close.push(i);
    return p;
  }

  function makeCrew(p) {
    // As operárias da partida ganham poses temporárias. Tarefas, cargas e
    // relógios reais não avançam enquanto o jogador acompanha a reforma.
    p.dust=[];p.workers=new Map(); p.routes=new Int32Array(NCELL); p.search=new Int32Array(NCELL);
    const list=ants.filter(canWork).sort((a,b)=>Number(!!a.carry)-Number(!!b.carry));
    for(const real of list) {
      if(p.workers.size>=Math.min(28,Math.max(6,Math.ceil(list.length*.64)))) break;
      if(!world.walk[real.ci] || real.hitchRider) continue;
      const a={...real,working:true,carry:null,moving:false,wp:false,chew:0,tap:0,
        reserveHidden:false,restVisit:null,brain:null,socialActivity:null,state:'go',
        path:[],delay:hash1(real.id+p.seed)*.65,rate:31+hash1(real.id+57)*22};
      if(p.moves.length && p.workers.size%2===0) a.pickup=p.moves[(p.workers.size/2)%p.moves.length];
      p.workers.set(real,a);
    }
  }
  function pathTo(p,from,to) {
    if(from===to || !world.walk[from] || !world.walk[to]) return [];
    const {search, routes}=p;
    let count=1;
    search[0]=from; routes[from]=-1;
    for(let k=0;k<count && !routes[to];k++) {
      const i=search[k];
      for(const d of steps) {
        const j=i+d;
        if(world.walk[j] && !routes[j] && Math.abs(cx(i)-cx(j))<=1) {
          routes[j]=i;search[count++]=j;
        }
      }
    }
    const path=[];
    if(routes[to]) for(let i=to;i!==from;i=routes[i]) path.push(i);
    for(let k=0;k<count;k++) routes[search[k]]=0;
    return path;
  }
  function sendWorker(p,a,phase) {
    const {items,cursor,kind}=phase;
    const offset=Math.floor(hash1(a.id*31+cursor)*Math.min(10,items.length));
    const item=items[clamp(cursor+offset,0,items.length-1)];
    let dest;
    if(kind==='room' && a.pickup) {
      dest=a.pickup.from;
      if(a.ci===dest) {a.moving=a.wp=false; a.delay=.2; return;}
    } else if(kind==='move') {
      const task=a.delivery || (a.pickup && a.ci===a.pickup.from ? a.pickup : null);
      a.pickup=null;
      if(task) {dest=task.to; a.carry=task.carry; a.delivery=null;}
      else {dest=item.from; a.delivery=item; a.carry=null;}
    } else {
      const area=p.areas[p.zone[item]-1];
      if(!area?.active) {
        // O aterro de um vazio sem acesso é acompanhado desde o ninho.
        const access=p.accessible[Math.floor(hash1(a.id+cursor)*p.accessible.length)];
        a.path=pathTo(p,a.ci,access);a.carry='soil';a.delay=.24;
        return;
      }
      if(a.returning) {
        dest=area.entrance; a.returning=false;
        a.carry=kind==='close'?null:'soil';
      } else {
        dest=item; a.returning=true; a.carry=kind==='close'?'soil':null;
        if(!world.walk[dest]) {
          for(let j=Math.min(cursor-1,items.length-1);j>=0;j--) {
            if(world.walk[items[j]]) {dest=items[j];break;}
          }
          if(!world.walk[dest]) dest=steps.map(d=>item+d).find(i=>world.walk[i]) ?? area.entrance;
        }
      }
    }
    a.path=pathTo(p,a.ci,dest);
    a.delay=.12+hash1(a.ci+a.id)*.24;
  }
  function march(p,phase,dt) {
    for(const a of p.workers.values()) {
      if(!world.walk[a.ci]) {
        const i=p.nearest[a.ci];
        if(i>=0) {a.ci=i; a.x=centerX(i); a.y=antFloorY(i);a.path=[];}
      }
      if(a.path.length && !world.walk[a.path[a.path.length-1]]) a.path=[];
      if(!a.path.length) sendWorker(p,a,phase);
      if(a.delay>0) {a.delay-=dt; a.wp=a.moving=false;continue;}
      let budget=dt*a.rate;
      while(budget>0 && a.path.length) {
        const j=a.path[a.path.length-1];
        if(!world.walk[j]) {a.path=[];break;}
        a.wx=centerX(j);a.wy=antFloorY(j);a.nci=j;
        const dx=a.wx-a.x, dy=a.wy-a.y, len=Math.hypot(dx,dy);
        const step=Math.min(len,budget);
        a.h=Math.atan2(dy,dx); a.wp=a.moving=true; a.gait=(a.gait||0)+step*.42;
        a.x+=dx*step/(len||1); a.y+=dy*step/(len||1);
        budget-=step;
        if(step>=len) {a.ci=a.path.pop();a.wp=false;}
      }
    }
  }
  function moveContents({from,to,carry,b}) {
    if(b) {
      if(b.carried) b.ci=to;
      else placeBrood(b,to);
    } else if(carry==='fungus') {
      world.fungus[to]=world.fungus[from];world.fungus[from]=0;
      world.infect[to]=world.infect[from];world.infect[from]=0;
    } else {
      world.junk[to]=world.junk[from];world.junk[from]=0;
    }
  }
  function shelter(p) {
    for(const {batch,to} of p.leaves) batch[2]=to;
    const royal=p.changes.find(c=>c.type===ROOM_ROYAL && c.old.includes(queen?.ci));
    for(const a of [...ants,...invaders,...reproductives]) {
      const i=a===queen && royal ? royal.order[0] : p.relocate(a.ci);
      const at=cellAt(a.x,a.y);
      if(i!==a.ci || (a===queen && royal) || (p.nearest[at]>=0 && !p.keep[at])) {
        if(a===queen && royal) a.royalCenter=i;
        a.ci=a.nci=i; a.x=a.wx=a.rx=centerX(i); a.y=a.wy=a.ry=antFloorY(i);
        a.wp=a.moving=false;
      } else if(a.wp && p.nearest[a.nci]>=0 && !p.keep[a.nci]) a.wp=false;
    }
  }
  function makeStages(p) {
    const stages=[];
    const add=(kind,label,items,apply)=>{
      if(!items.length) return;
      const duration=kind==='clear' ? Math.min(5,.65+Math.sqrt(items.length)*.09) :
        Math.min(24,(kind==='move'?3.6:2.2)+Math.sqrt(items.length)*.69);
      stages.push({kind,label,items,apply,duration,elapsed:0,cursor:0});
    };
    add('clear','Retirando marcações antigas',p.erase,i=>{
      world.room[i]=ROOM_NONE;world.plan[i]=0;world.prog[i]=0;
      world.roomsDirty=world.planDirty=world.fieldsDirty=true;
    });
    add('open','Abrindo novos caminhos',p.open,i=>{
      if(!digCell(i) || world.cell[i]!==DUG) throw new Error('Escavação interrompida.');
    });
    add('room','Redesenhando as câmaras',p.retag,i=>{world.room[i]=p.rooms[i];world.roomsDirty=true;});
    add('move','Levando alimento e crias',p.moves,moveContents);
    add('close','Fechando passagens antigas',p.close,i=>{
      if(world.fungus[i] || world.infect[i] || world.junk[i] || world.water[i] || !fillCell(i))
        throw new Error('O aterro não está livre.');
    });
    p.stages=stages; p.index=0; p.elapsed=0; p.speed=1;
    p.duration=stages.reduce((t,s)=>t+s.duration,0);
  }

  function snapshot(p) {
    const layers=['cell','plan','prog','walk','room','fungus','infect','junk'];
    p.before=Object.fromEntries(layers.map(k=>[k,world[k].slice()]));
    p.positions=new Map();
    for(const a of [...ants,...brood,...invaders,...reproductives]) {
      const keys=['ci','nci','x','y','wx','wy','wp','rx','ry','moving','ox','oy','royalCenter'];
      p.positions.set(a,Object.fromEntries(keys.map(k=>[k,a[k]])));
    }
    p.camera={...cam};p.wasPaused=S.paused && !S.modalPaused;
  }

  function rebuild() {
    resetNavigation();
    world.fieldsDirty=world.roomsDirty=world.planDirty=true;
    rebuildFields();
    fungusSnapshot=null;broodQueue=null;gardenLoadCache=new WeakMap();
    travelFields.clear();travelVersion=-1;observePlanCache=null;
  }
  function restore(p) {
    for(const [key,data] of Object.entries(p.before)) world[key].set(data);
    for(const [actor,position] of p.positions) Object.assign(actor,position);
    for(const {batch,from} of p.leaves) batch[2]=from;
    p.done=false;rebuild(); fullRepaint();
  }

  function frameNest(p,dt) {
    const pad=Math.min(180,SH*.36);
    const z=Math.min((SW-38)/p.bounds.width,(SH-pad)/p.bounds.height)/baseScale();
    const amount=p.instant || restReducedMotion.matches ? 1 : 1-Math.exp(-3.9*dt);
    cam.x+=(p.bounds.x-cam.x)*amount;
    cam.y+=(p.bounds.y-cam.y)*amount;
    cam.z+=(Math.min(2.15,z)-cam.z)*amount;
    clampCam();
  }
  function fit(p) {
    let l=GW,r=0,t=GH,b=0;
    for(const i of p.queue) {
      if(!p.keep[i] && world.cell[i]!==DUG) continue;
      l=Math.min(l,cx(i));r=Math.max(r,cx(i));t=Math.min(t,cy(i));b=Math.max(b,cy(i));
    }
    for(const cells of [p.erase,p.retired]) for(const i of cells) {
      l=Math.min(l,cx(i));r=Math.max(r,cx(i));t=Math.min(t,cy(i));b=Math.max(b,cy(i));
    }
    p.bounds={x:(l+r+1)*CS/2,y:(t+b+1)*CS/2,width:(r-l+6)*CS,height:(b-t+6)*CS};
  }

  // A sugestão é leve. O traçado completo só é calculado ao abrir a prévia.
  // natHint acompanha a partida: ausente, 1 (sugerido) ou 2 (já visto).
  function needsHelp() {
    for(const {cells} of world.chambers)
      if(cells.length>115 || footprint(cells).line || (cells.length>=100 && !cells.some(hasStock)))return true;
    const empty=i=>world.cell[i]===DUG && !world.room[i] && !world.plan[i] &&
      !world.block[i] && !world.water[i] && !hasStock(i) && cy(i)>SURF+4;
    let wide=0;
    for(const i of world.stats.dugCells) {
      if(!empty(i))continue;
      let n=0,d=0;
      for(const offset of steps)if(world.cell[i+offset]===DUG){n++;d=offset;}
      if(n===4 && steps.every(e=>empty(i+e)) && ++wide>=30)return true;
      // Um ramal sem saída, sem câmara, longe da superfície.
      if(n===1 && empty(i+d) && empty(i+2*d) && !journeyReserved(i) &&
          !steps.some(e=>world.plan[i+e]))return true;
    }
    return false;
  }
  function sugerir(){
    if(colony.natHint || colony.founding || resting() || colony.time<DAY || colony.time<(colony.natCheckAt||0)
      || S.mode!=='play' || S.naoPerturbe || !S.loaded || S.paused || S.timelapse || S.restoreBusy || S.naturalizing
      || document.hidden || world.fieldsDirty || colony.autoWork || colony.raid || colony.alarm>0
      || S.pointer || toastQ.length || $('toast').children.length || telaOcupada())return;
    colony.natCheckAt=colony.time+DAY/3;
    if(!ants.some(canWork) || !needsHelp())return;
    colony.natHint=1;
    refreshMenuNotices();
    toast('<b>Naturalizar formigueiro</b>As formigas podem arrumar o ninho.','nat-hint',16,null,'dig');
    saveSoon();
  }

  // Depois de manter uma obra, as formigas descansam um dia do jogo. Não há custo em alimento.
  const resting=()=>Number.isFinite(colony.natNext) && colony.natNext>colony.time;
  // As obras já feitas variam o traçado da próxima.
  const countUses=()=>Number.isSafeInteger(colony.natUses) && colony.natUses>0 ? colony.natUses : 0;
  // Cada ponto do mapa que a obra altera, para limpar o histórico de escavação.
  const editedCells=p=>new Set([...p.open,...p.close,...p.retag,...p.erase]);

  // Os dois mapas têm a mesma escala e mostram o plano que será executado.
  function compareMaps(p){
    const after=new Set(world.stats.dugCells);
    for(const i of p.open)after.add(i);
    for(const i of p.close)after.delete(i);
    let x0=GW,x1=0,y0=GH,y1=0;
    for(const cells of [world.stats.dugCells,p.open])for(const i of cells){
      x0=Math.min(x0,cx(i));x1=Math.max(x1,cx(i));y0=Math.min(y0,cy(i));y1=Math.max(y1,cy(i));
    }
    const colors=['#573723','#f2bd68','#b4ce84','#fff0cd','#a8856b'];
    const plot=(id,list,labels)=>{
      const canvas=$(id),g=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
      const k=Math.min((w-16)/(x1-x0+1),(h-16)/(y1-y0+1));
      const left=(w-(x1-x0+1)*k)/2,top=(h-(y1-y0+1)*k)/2;
      g.fillStyle='#c78556';g.fillRect(0,0,w,h);
      for(const i of list){
        g.fillStyle=colors[labels[i]]||colors[0];
        g.fillRect(left+(cx(i)-x0)*k,top+(cy(i)-y0)*k,k+.7,k+.7);
      }
    };
    plot('natBefore',world.stats.dugCells,world.room);
    plot('natAfter',after,p.rooms);
  }
  function details(){
    return '<div class="nat-compare" aria-hidden="true">'+
      '<span>Agora<canvas id="natBefore" width="360" height="192"></canvas></span>'+
      '<span>Depois<canvas id="natAfter" width="360" height="192"></canvas></span></div>';
  }
  function confirmar() {
    if(S.naturalizing || S.mode!=='play' || S.restoreBusy)return;
    let p,reason='';
    if(colony.founding || !ants.some(canWork)) reason='Espere as primeiras operárias nascerem';
    else if(resting()) {
      const left=clamp((colony.natNext-colony.time)/DAY,0,1);
      reason='As formigas estão descansando</p><progress class="nat-rest" max="1" value="'+(1-left).toFixed(2)+'" aria-label="Descanso das formigas"></progress><p class="small-note">'+'Pronto em: <b>'+mmss((colony.natNext-colony.time)/S.speed)+'</b>';
    }
    else {
      try {
        p=plan();makeStages(p);
        if(!p.stages.length)reason='Ainda não há o que arrumar. Espere o ninho crescer.';
        else p.edited=editedCells(p);
      } catch(error) {
        console.warn('Naturalização indisponível',error);
        reason='Agora não dá para fazer a obra. Espere um pouco e tente de novo.';
      }
    }
    if(colony.natHint===1 || (!reason && colony.natHint!==2))readMenuNotice('naturalize');
    const title='<div class="modal-heading observation-heading"><span class="modal-heading-icon" aria-hidden="true">'+svg('dig')+
      '</span><div><h2 tabindex="-1" id="natHeading">Naturalizar formigueiro</h2></div></div>';
    const back='<button type="button" id="natBack">Voltar</button>';
    const light=colony.founding || !ants.some(canWork)?'':'<li><button type="button" class="nat-refine" id="natRefine">'+svg('spadeStar')+
      '<span><b>Refinar</b><small id="natRefineText">'+curto('Só beiradas, rachaduras e cantos. O ninho fica igual','Só beiradas e cantos')+'</small></span></button></li>';
    const ready=()=>{
      const modal=$('modal');
      modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');
      modal.setAttribute('aria-labelledby','natHeading');$('hud').inert=true;
      $('natBack').onclick=()=>{if(!returnModalParent())closeModal();};
      if($('natRefine'))$('natRefine').onclick=startRefine;
      $('sheet').scrollTop=0;$('natHeading').focus({preventScroll:true});
    };
    if(reason) {
      openModal(title+'<p>'+reason+'</p>'+(light && '<ul class="nat-steps">'+light+'</ul>')+'<div class="actions">'+back+'</div>',ready);
      return;
    }
    openModal(title+'<div class="nat-preview">'+
      details()+
      '<ul class="nat-steps">'+
      '<li>'+svg('dig')+'<b>As formigas arrumam o ninho</b></li>'+
      '<li>'+hsvg('eye')+'<b>Não gostou? É só desfazer</b></li>'+
      '<li>'+svg('room').replace(ICON.room,STAT_ICON.moon)+'<b>Depois, 1 dia de descanso</b></li>'+light+'</ul>'+
      '<div class="actions nat-actions">'+back+
      '<button type="button" class="primary" id="natStart">Começar</button></div></div>',()=>{
        ready();
        compareMaps(p);
        $('natStart').onclick=()=>start(p);
      });
  }
  function startRefine() {
    if(S.naturalizing || S.mode!=='play' || S.restoreBusy)return;
    let p;
    try {
      p=refine();makeStages(p);p.edited=editedCells(p);
    } catch(error) {
      console.warn('Refino indisponível',error);p=null;
    }
    if(p?.stages.length){start(p);return;}
    $('natRefineText').textContent=p?'Já está tudo certinho!':'Agora não dá. Tente já já';
    $('natRefine').disabled=true;$('natBack').focus({preventScroll:true});
  }
  function leavePreview(){
    const modal=$('modal');
    if(modal.getAttribute('aria-labelledby')!=='natHeading')return;
    for(const key of ['role','aria-modal','aria-labelledby'])modal.removeAttribute(key);
    if(!S.naturalizing){$('hud').inert=false;$('btnMenu').focus({preventScroll:true});}
  }
  // O tempo é o que falta da própria animação: acelerar faz correr mais depressa, sem saltos nem volta.
  function updateInfo(p) {
    const text=mmss(p.duration-p.elapsed),el=$('natTime');
    if(el.textContent!==text)el.textContent=text;
  }
  const playerIcon=d=>'<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
  const PLAYER={pause:playerIcon('<path d="M7.5 5.5h2v13h-2zM14.5 5.5h2v13h-2z"/>'),play:playerIcon('<path d="M8 5.5v13l10.5-6.5z"/>'),
    fast:playerIcon('<path d="M4 6.5v11l7.5-5.5zM12.5 6.5v11l7.5-5.5z"/>')};
  // Encerra só a animação: a obra termina na hora e a escolha final aparece.
  function encerrar() {
    const p=S.naturalizing;
    if(!p || p.done)return;
    p.paused=false;p.instant=true;p.dust=[];quadro(0);
  }
  function setupView(overlay,p) {
    const touch=new Map();
    const sample=()=>{
      const [a,b]=[...touch.values()];
      return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}:a;
    };
    const adjust=(from,to,factor)=>{
      const loc=toWorld(from.x,from.y);
      p.manual=true;cam.z=clamp(cam.z*factor,camZMin(),4);
      cam.x=loc.x-(to.x-SW/2)/scale();cam.y=loc.y-(to.y-SH/2)/scale();clampCam();
    };
    overlay.onpointerdown=e=>{
      if(e.target!==overlay) return;
      overlay.setPointerCapture(e.pointerId);touch.set(e.pointerId,{x:e.clientX,y:e.clientY});
    };
    overlay.onpointermove=e=>{
      if(!touch.has(e.pointerId)) return;
      const from=sample();
      touch.set(e.pointerId,{x:e.clientX,y:e.clientY});
      const to=sample();adjust(from,to,from.d?to.d/from.d:1);
    };
    overlay.onlostpointercapture=overlay.onpointercancel=overlay.onpointerup=e=>touch.delete(e.pointerId);
    overlay.onwheel=e=>{
      e.preventDefault();
      const point={x:e.clientX,y:e.clientY};
      adjust(point,point,Math.exp(-e.deltaY*.0015));
    };
    overlay.ondblclick=e=>{if(e.target===overlay) p.manual=false;};
  }
  function showHUD(p) {
    const el=document.createElement('section');
    el.id='natHUD'; el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');
    el.setAttribute('aria-label','Naturalizando formigueiro');
    el.innerHTML='<div class="nat-player" id="natTools"><button id="natPause" title="Pausar" aria-label="Pausar">'+PLAYER.pause+'</button>'+
      '<button id="natFast" title="Mais rápido" aria-label="Mais rápido">'+PLAYER.fast+'</button>'+
      '<span class="nat-time"><b id="natTime" title="Tempo que falta" aria-label="Tempo que falta"></b></span>'+
      '<button id="natRate" title="Velocidade" aria-label="Velocidade 1x">1x</button>'+
      '<button id="natEnd" title="Terminar" aria-label="Terminar">'+mi('close')+'</button></div>'+
      '<div class="nat-player" id="natReview" hidden><b id="natChoice" tabindex="-1">Gostou?</b>'+
      '<button id="natUndo">Desfazer</button><button class="primary" id="natKeep">Manter</button></div>';
    document.body.append(el); setupView(el,p);
    el.addEventListener('touchstart',()=>{},{passive:true}); // o iPhone só mostra o botão pressionado assim
    $('natPause').onclick=()=>{
      p.paused=!p.paused;
      $('natPause').innerHTML=p.paused?PLAYER.play:PLAYER.pause;
      $('natPause').title=p.paused?'Continuar':'Pausar';
      $('natPause').setAttribute('aria-label',$('natPause').title);
      if(p.paused)for(const a of p.workers.values())a.moving=false;
      sfx('uiDrop');
    };
    const setSpeed=v=>{
      p.speed=v;$('natRate').textContent=v+'x';
      $('natRate').setAttribute('aria-label','Velocidade '+v+'x');
      $('natFast').setAttribute('aria-disabled',String(v===4));
      sfx('uiDrop');
    };
    // O >> só acelera; a bolinha da velocidade também volta para 1x.
    $('natFast').onclick=()=>{if(p.speed<4)setSpeed(p.speed*2);};
    $('natRate').onclick=()=>setSpeed(p.speed===4?1:p.speed*2);
    $('natEnd').onclick=()=>{sfx('uiDrop');encerrar();};
    $('natUndo').onclick=cancelar;
    $('natKeep').onclick=e=>{
      // Um toque apressado no fim da obra não deve confirmar a obra sem querer.
      if(e.isTrusted && e.detail && performance.now()-p.reviewAt<450)return;
      if(S.naturalizing===p)finish(true);
    };
    updateInfo(p);
    $('natPause').focus({preventScroll:true});
  }
  function start(p) {
    if(S.naturalizing || S.mode!=='play' || S.restoreBusy) return;
    finishTerrainStroke(); saveGame();
    snapshot(p);fit(p);
    makeCrew(p);
    S.naturalizing=p;S.paused=true;S.modalPaused=false;
    pointers.clear();gesture=null;S.pointer=null;S.hover=null;S.lastPaint=null;
    closeModal();
    document.body.classList.add('naturalizing');
    $('hud').inert=true;
    showHUD(p);
  }
  function review(p) {
    if(!p.sheltered) shelter(p);
    rebuild();
    for(const i of p.queue) if(p.keep[i] && world.fields.out[i]===UNREACH)
      throw new Error('A passagem ficou inacessível.');
    p.done=true;p.reviewAt=performance.now();p.elapsed=p.duration;p.workers.clear();p.dust=[];
    fullRepaint();
    $('natTools').hidden=true;$('natReview').hidden=false;
    updateInfo(p);
    $('natChoice').focus({preventScroll:true});
  }
  function finish(accept,error=false) {
    const p=S.naturalizing;
    if(!p || p.finishing || (accept && !p.done))return;
    p.finishing=true;
    if(!accept) restore(p);
    else {
      delete colony.natSkipMotion;
      colony.roundedNest=true;
      if(!p.refine) {colony.natNext=colony.time+DAY;colony.natUses=countUses()+1;}
      const edited=p.edited;
      for(const k of ['undo','redo']) {
        terrainHistory[k]=terrainHistory[k].map(stroke=>stroke.filter(e=>!edited.has(e.i))).filter(stroke=>stroke.length);
      }
      refreshTerrainHistory();
      if(Array.isArray(colony.fieldRescue)) colony.fieldRescue=colony.fieldRescue.filter(r=>
        r?.[1]!=='worm' || !p.cleared[r[0]] || r[3] || r[4] || r[5]);
      colony.autoWork=null;colony.buildRequest=null;
      colony.fieldT=0;colony.planWatch=null;
      for(const i of p.close) {nestTraffic[i]=0;occ[i]=0;}
      resetCrowding();
      for(const a of ants) {
        a.broodRoute=null;
        for(const [o,key] of [[a.task,'dest'],[a.restVisit,'cell'],[a.restVisit,'center'],[a.waterTrip,'target']]) {
          if(Number.isInteger(o?.[key])) o[key]=p.relocate(o[key]);
        }
      }
    }
    Object.assign(cam,p.camera);clampCam();
    S.naturalizing=null;S.paused=p.wasPaused;S.modalPaused=false;
    simAccumulator=0;last=performance.now();
    $('natHUD')?.remove();
    document.body.classList.remove('naturalizing');$('hud').inert=false;
    syncPauseButton();
    syncObservationUI();S.hudT=0;
    $('btnMenu').focus({preventScroll:true});
    const saved=saveGame();
    if(error)toast('A obra parou. O ninho voltou a ser como era.','nat-result',6);
    else if(accept && !saved)toast('O ninho mudou. Confira se a partida foi salva no menu.','nat-result',6);
    else toast(accept?(p.refine?'<b>Ninho refinado!</b>':'<b>Ninho arrumado!</b>'):'O ninho antigo voltou.','nat-result',7);
  }
  function cancelar() {finish(false);}
  function quadro(dt) {
    const p=S.naturalizing;
    if(!p || document.hidden) return;
    if(p.done) return;
    if(!p.manual) frameNest(p,dt);
    if(p.paused) return;
    try {
      let remaining=p.instant?p.duration+1:dt*p.speed;
      while(remaining>0 && !p.done) {
        const phase=p.stages[p.index];
        if(phase.kind==='close' && !p.sheltered) {shelter(p);p.sheltered=true;}
        const step=Math.min(remaining,phase.duration-phase.elapsed);
        p.elapsed+=step;phase.elapsed+=step;remaining-=step;
        const ratio=clamp(phase.elapsed/phase.duration,0,1);
        const end=ratio>=1?phase.items.length:Math.floor(phase.items.length*ratio);
        while(phase.cursor<end) {
          const item=phase.items[phase.cursor++];
          phase.apply(item);
          if(!p.instant && !restReducedMotion.matches && !S.lowFx && (phase.kind==='open'||phase.kind==='close')) {
            p.dust.push({i:item,at:p.elapsed});
            if(p.dust.length>18) p.dust.shift();
          }
        }
        if(ratio>=1 && (phase.kind==='room' || phase.kind==='clear')) rebuildStats();
        if(!p.instant && phase.kind!=='clear') march(p,phase,step);
        if(ratio>=1) {
          p.index++;
          for(const a of p.workers.values()) {a.path=[];a.returning=false;a.delivery=null;a.carry=null;}
          if(p.index===p.stages.length) review(p);
        } else break;
      }
      if(!p.done) updateInfo(p);
    } catch(e) {
      console.error('Falha na naturalização',e);finish(false,true);
    }
  }
  window.addEventListener('keydown',event=>{
    const panel=S.naturalizing?$('natHUD'):!$('modal').hidden && $('natBack') && !$('sheet').inert?$('sheet'):null;
    if(!panel)return;
    if(event.key==='Tab'){
      const controls=[...panel.querySelectorAll('button:not([disabled]),input,summary')]
        .filter(b=>!b.closest('[hidden]'));
      const i=controls.indexOf(document.activeElement);
      if(controls.length && (i<0 || (event.shiftKey?i===0:i===controls.length-1))){
        event.preventDefault();controls[event.shiftKey?controls.length-1:0].focus();
      }
    }
    if(!S.naturalizing)return;
    if(event.key==='Escape') {event.preventDefault();if(S.naturalizing.done)cancelar();else encerrar();}
    event.stopImmediatePropagation();
  },true);
  function desenhar() {
    const p=S.naturalizing;
    if(!p?.dust.length) return;
    ctx.save();
    for(const {i,at} of p.dust) {
      const u=(p.elapsed-at)/.52;
      if(u>1) continue;
      ctx.globalAlpha=(1-u)*.84;
      for(let k=0;k<5;k++) {
        const x=centerX(i)+(hash1(i+k)-.5)*(5+u*16);
        const y=centerY(i)+u*u*11-u*(8+hash1(i*7+k)*8);
        ctx.fillStyle=k%2?'#96643c':'#d19c65';
        ctx.beginPath();ctx.arc(x,y,.65+hash1(i+k*2),0,TAU);ctx.fill();
      }
    }
    ctx.restore();
  }
  return {confirmar,quadro,cancelar,desenhar,sugerir,leavePreview};
})();
