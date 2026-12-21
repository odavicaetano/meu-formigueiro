'use strict';

// A prévia não altera o mundo. Cada galeria é tratada separadamente para não
// atravessar rocha, unir ninhos isolados ou abrir outra saída na superfície.
const MF_NATURALIZAR = (() => {
  const steps = [1, GW, -1, -GW];
  const dist2 = (i,j) => (cx(i)-cx(j))**2 + (cy(i)-cy(j))**2;
  const centerX = i => (cx(i)+.5)*CS;
  const centerY = i => (cy(i)+.5)*CS;
  const inside = i => cx(i)>0 && cx(i)<GW-1 && cy(i)>0 && cy(i)<GH-2;
  const canWork = a => (a.caste==='min'||a.caste==='med') && !a.dead && !a.webTrap && !a.hitchHost;
  const sameNest = (i,zone) => world.cell[i]===DUG && !world.block[i] && zone[i]>0;

  function mapNest() {
    const zone = new Int32Array(NCELL), fixed = new Uint8Array(NCELL);
    const depth = new Uint8Array(NCELL), areas = [], queue = [];
    const {cell,plan,room,water,block} = world;
    for(let start=0;start<NCELL;start++) {
      if(cell[start]!==DUG || block[start] || zone[start] || !inside(start)) continue;
      const id=areas.length+1, cells=[start];
      zone[start]=id;
      let entrance=-1;
      for(let k=0;k<cells.length;k++) {
        const i=cells[k];
        for(const d of steps) {
          const j=i+d;
          if(cell[j]===AIR && world.walk[j]) entrance=i;
          if(cell[j]===DUG && !block[j] && !zone[j] && inside(j)) {
            cells.push(j); zone[j]=id;
          }
        }
      }
      const active=entrance>=0 && cells.length>=8;
      areas.push({id,cells,entrance,active,anchors:new Set()});
      if(active) for(const i of cells) queue.push(i);
    }
    const protectedAt = i => cy(i)<=Math.max(world.top[cx(i)],world.naturalTop[cx(i)])+2 ||
      water[i]>0 || block[i] || plan[i] || world.treasure.has(i) || journeyReserved(i) ||
      ECO.protects(centerX(i),centerY(i),CS*.6);
    // Limita a obra à vizinhança das galerias que o jogador já traçou.
    for(let k=0;k<queue.length;k++) {
      const i=queue[k];
      if(cell[i]===DUG && (protectedAt(i) || steps.some(d=>plan[i+d] || cell[i+d]===AIR) ||
        (room[i]!==ROOM_GARDEN && (world.fungus[i] || world.infect[i])) ||
        (room[i]!==ROOM_TRASH && world.junk[i]))) fixed[i]=1;
      if(depth[i]>=14) continue;
      for(const d of steps) {
        const j=i+d;
        if(!inside(j) || zone[j] || cell[j]!==SOIL || room[j]) continue;
        if(protectedAt(j)) { zone[j]=-1; continue; }
        zone[j]=zone[i]; depth[j]=depth[i]+1; queue.push(j);
      }
    }
    for(const i of queue) if(depth[i] && steps.some(d=>zone[i+d]>0 && zone[i+d]!==zone[i])) fixed[i]=1;
    for(const a of [...invaders,...reproductives,...ants]) {
      if(a.webTrap || a.hitchHost || a.hitchRider || a.wings || a===queen || a.caste==='sol' || !a.caste)
        if(cell[a.ci]===DUG && !room[a.ci]) fixed[a.ci]=1;
    }
    return {areas,zone,depth,fixed,queue};
  }

  // Cresce o contorno a partir de uma semente. Os recortes seguem a parede,
  // sem células soltas, e cada câmara deixa terra para separar as vizinhas.
  function growRoom(start,n,free,seed) {
    const aspect=.43+hash1(seed)*.22, tilt=hash1(seed+14)*.48-.24;
    const open=[start], seen=new Set(open), cells=[];
    const score=i=>{
      const x=cx(i)-cx(start), y=cy(i)-cy(start)-tilt*x;
      return x*x + (y/aspect)**2 + Math.sin(x*.8+seed)*y*1.35 + hash1(seed+71*i)*2.8;
    };
    while(open.length && cells.length<n) {
      let best=0;
      for(let j=1;j<open.length;j++) if(score(open[j])<score(open[best])) best=j;
      const i=open.splice(best,1)[0]; cells.push(i);
      for(const d of steps) {
        const j=i+d;
        if(!seen.has(j) && free(j) && dist2(start,j)<Math.max(35,n*1.55)) {seen.add(j); open.push(j);}
      }
    }
    return cells;
  }

  // Um traço recém-feito pode ainda não estar nos campos de navegação.
  // Ler a grade atual também permite contar porções protegidas de uma sala.
  function groups(cells) {
    const pending=new Set(cells), result=[];
    for(const start of pending) {
      const part=[start],type=world.room[start];
      pending.delete(start);
      for(let k=0;k<part.length;k++) for(const d of steps) {
        const i=part[k]+d;
        if(world.room[i]===type && pending.delete(i)) part.push(i);
      }
      result.push({cells:part,type,id:result.length});
    }
    return result;
  }

  function designRooms(p) {
    const {zone,areas,fixed,keep,rooms}=p, original=world.room, changes=[];
    const chambers=groups(areas.flatMap(a=>a.cells.filter(i=>original[i])));
    const owner=p.owner=new Int32Array(NCELL).fill(-1);
    for(const c of chambers) for(const i of c.cells) owner[i]=c.id;
    let available=Math.max(0,MAX_CHAMBERS-chambers.length);
    const spacing=new Uint8Array(NCELL);
    const mark=(cells,delta)=>{
      for(const i of cells) for(let y=-2;y<=2;y++) for(let x=-2;x<=2;x++)
        if(x*x+y*y<=5) spacing[i+y*GW+x]+=delta;
    };
    for(const c of chambers) mark(c.cells,1);
    for(const c of chambers) {
      const area=areas[zone[c.cells[0]]-1];
      if(!area?.active || c.cells.some(i=>zone[i]!==area.id)) continue;
      const royal=c.type===ROOM_ROYAL, garden=c.type===ROOM_GARDEN;
      const locked=c.cells.filter(i=>fixed[i]);
      if(locked.length && (royal || c.cells.length<90)) continue;
      const reserved=new Set(locked);
      for(const i of locked) for(let y=-2;y<=2;y++) for(let x=-2;x<=2;x++) {
        const j=i+y*GW+x;
        if(owner[j]===c.id) reserved.add(j);
      }
      const extra=reserved.size?groups(reserved).length:0;
      const old=c.cells.filter(i=>!reserved.has(i)), n=old.length;
      if(!n || (extra && (extra>available || n<24))) continue;
      const x0=old.reduce((s,i)=>s+cx(i),0)/n, y0=old.reduce((s,i)=>s+cy(i),0)/n;

      const limit=garden?56:42;
      const full=old.filter(i=>world.fungus[i] || world.infect[i] || world.junk[i]).length;
      const target=Math.max(royal?38:garden?22:14,full,Math.min(n,1600));
      const count=royal || n<=limit*1.25 ? 1 : Math.min(1+available-extra,Math.ceil(target/limit),40);
      const per=Math.ceil(target/count);
      if(per>130) continue;
      const blobs=[], seeds=[], occupied=new Set();
      mark(old,-1);
      const free=i=>zone[i]===area.id && !fixed[i] && !spacing[i] &&
        (!original[i] || p.owner[i]===c.id) && !occupied.has(i);
      const origin=old.filter(free);
      if(!origin.length) {mark(old,1);continue;}
      const scoreOrigin=i=>(cx(i)-x0)**2+(cy(i)-y0)**2;
      const center=origin.reduce((a,b)=>scoreOrigin(a)<scoreOrigin(b)?a:b);
      const seed=p.seed+center;
      const reach=Math.ceil(Math.sqrt(n)*1.65)+9;
      const stride=count>12?3:count>6?2:1;
      const candidates=[];
      if(count>1) {
        // Amostra uma vez, atualizando só a distância até a semente mais recente.
        for(let dy=-reach;dy<=reach;dy+=stride) for(let dx=-reach;dx<=reach;dx+=stride) {
          const x=cx(center)+dx,y=cy(center)+dy;
          if(x<1 || x>=GW-1 || y<1 || y>=GH-2) continue;
          const i=idx(x,y);
          if(!free(i)) continue;
          const bias=(dx*dx+dy*dy)*.45 + (p.owner[i]===c.id ? -per : 0) + hash1(i+seed)*per*.7;
          candidates.push({i,bias,nearest:Infinity,score:0});
        }
      }
      for(let k=0;k<count;k++) {
        const size=Math.floor(target/count)+(k<target%count?1:0);
        let chosen=null;
        const options=[];
        if(k===0) options.push({i:center});
        else {
          const last=seeds[k-1];
          for(const opt of candidates) {
            const i=opt.i;
            if(!free(i)) continue;
            opt.nearest=Math.min(opt.nearest,(cx(i)-cx(last))**2+((cy(i)-cy(last))*1.45)**2);
            if(opt.nearest<per*2.55) continue;
            opt.score=opt.bias+Math.abs(opt.nearest-per*3.5)*.6;
            options.push(opt);
          }
          options.sort((a,b)=>a.score-b.score);
        }
        for(const {i:start} of options.slice(0,16)) {
          if(!free(start)) continue;
          const cells=growRoom(start,size,free,seed+23*k);
          if(cells.length===size) {chosen=cells;break;}
        }
        if(!chosen) break;
        blobs.push(chosen); seeds.push(chosen[0]);
        mark(chosen,1);
        for(const i of chosen) occupied.add(i);
      }
      if(blobs.length!==count) {
        for(const cells of blobs) mark(cells,-1);
        mark(old,1); continue;
      }
      available-=count+extra-1;
      for(const i of reserved) fixed[i]=1;
      for(const i of old) rooms[i]=ROOM_NONE;
      for(const i of occupied) { rooms[i]=c.type; keep[i]=1; }
      for(const i of seeds) area.anchors.add(i);
      // Distribui a colheita pelos jardins, do centro até a borda de cada um.
      const order=[];
      for(let k=0;k<per;k++) for(const cells of blobs) if(k<cells.length) order.push(cells[k]);
      changes.push({old,type:c.type,order,count});
    }
    return changes;
  }

  // Desenha cada ramo de ponta a bifurcação. A curva perde amplitude nas
  // extremidades, mantendo as conexões e o centro das câmaras no lugar.
  function curveBranch(path,valid,keep,rooms,seed) {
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
      const bend=Math.sin(Math.PI*k/n)*Math.min(1.8,n*.16)*Math.sin(angle+k*.39);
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
        const width=.92+.17*Math.sin(angle+.57*k);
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
      weight[i]=rooms[i] ? .62:1.65+.52*wave+.22*depth[i]**1.35+hash1(i+p.seed)*.23;
    }
    for(const area of areas) {
      if(!area.active) continue;
      const {id,cells,entrance,anchors}=area;
      anchors.add(entrance);
      for(const i of cells) {
        if(rooms[i] || fixed[i]) keep[i]=1;
        if(fixed[i] || (rooms[i] && p.owner[i]>=0 && !p.changed.has(p.owner[i]))) anchors.add(i);
      }
      // Conservar os destinos de galerias longas, inclusive as sem câmara.
      const near=new Set();
      const cover=i=>{
        const x=Math.floor(cx(i)/10),y=Math.floor(cy(i)/10);
        for(let a=x-1;a<=x+1;a++) for(let b=y-1;b<=y+1;b++) near.add(b*GW+a);
      };
      for(const i of anchors) cover(i);
      let end=entrance;
      for(const i of cells) {
        if(world.room[i]) continue;
        if(dist2(i,entrance)>dist2(end,entrance)) end=i;
        if(!near.has(Math.floor(cy(i)/10)*GW+Math.floor(cx(i)/10))) {anchors.add(i);cover(i);}
      }
      if(!p.changes.some(c=>zone[c.old[0]]===id) && dist2(end,entrance)>16) anchors.add(end);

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
      cost[entrance]=0; push(entrance,0);
      const waiting=new Set(anchors),valid=i=>zone[i]===id && weight[i]>0;
      while(heap.length && waiting.size) {
        const {i,v}=pop();
        if(cost[i]!==v) continue;
        waiting.delete(i);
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
      const traced=new Set([entrance]);
      for(let i of anchors) {
        while(!traced.has(i)) {
          traced.add(i);i=previous[i];degree[i]++;
        }
      }
      for(const first of traced) {
        if(first===entrance || (degree[first]===1 && !anchors.has(first))) continue;
        const path=[first];
        let i=first;
        do { i=previous[i];path.push(i); } while(degree[i]===1 && !anchors.has(i));
        curveBranch(path,valid,keep,rooms,p.seed);
      }
      keep[entrance]=1;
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
    p.open=flood(queue.filter(before),i=>keep[i]).filter(i=>!before(i));
    p.close=flood(connected,before).filter(i=>!keep[i]).reverse();
    p.nearest=new Int32Array(NCELL).fill(-1);
    for(const i of connected) p.nearest[i]=i;
    for(let k=p.close.length-1;k>=0;k--) {
      const i=p.close[k],d=steps.find(d=>zone[i+d]===zone[i] && p.nearest[i+d]>=0);
      p.nearest[i]=p.nearest[i+d];
      if(p.nearest[i]<0) throw new Error('Não há onde acomodar as formigas.');
    }
  }

  function inventory(p) {
    const moves=[],relocate=new Map();
    for(const {old,type,order} of p.changes) {
      const available=new Set(order);
      for(let k=0;k<old.length;k++) {
        const i=old[k];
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
          relocate.set(from,to);
        }
      }
    }
    const getDest=i=>relocate.get(i) ?? (p.nearest[i]>=0 ? p.nearest[i] : i);
    for(const b of brood) {
      const to=getDest(b.ci);
      if(to!==b.ci) moves.push({from:b.ci,to,carry:b.type,b});
    }
    p.leaves=[];
    for(const batch of colony.leafCulture || []) {
      const to=getDest(batch[2]);
      if(to!==batch[2]) p.leaves.push({batch,from:batch[2],to});
    }
    p.moves=moves;
    p.relocate=getDest;
    p.retag=p.queue.filter(i=>world.room[i]!==p.rooms[i]).sort((a,b)=>Number(!p.rooms[a])-Number(!p.rooms[b]));
  }

  function plan() {
    const p=mapNest();
    p.seed=(Math.random()*1e7)|0;
    p.rooms=world.room.slice(); p.keep=new Uint8Array(NCELL);
    p.changes=designRooms(p);
    p.changed=new Set(p.changes.map(c=>p.owner[c.old[0]]));
    tunnels(p);
    construction(p);
    inventory(p);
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
      b.ci=to;
      if(!b.carried) {b.x=centerX(to)+(b.ox||0);b.y=antFloorY(to)+(b.oy||0);}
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
      if(i!==a.ci || (a===queen && royal)) {
        a.ci=a.nci=i; a.x=a.wx=a.rx=centerX(i); a.y=a.wy=a.ry=antFloorY(i);
        a.wp=a.moving=false;
      } else if(a.wp && p.nearest[a.nci]>=0 && !p.keep[a.nci]) a.wp=false;
    }
  }
  function makeStages(p) {
    const stages=[];
    const add=(kind,label,items,apply)=>{
      if(!items.length) return;
      const duration=Math.min(24,(kind==='move'?3.6:2.2)+Math.sqrt(items.length)*.69);
      stages.push({kind,label,items,apply,duration,elapsed:0,cursor:0});
    };
    add('open','Abrindo novos caminhos',p.open,i=>{
      if(!digCell(i) || world.cell[i]!==DUG) throw new Error('Escavação interrompida.');
    });
    add('room','Redesenhando as câmaras',p.retag,i=>{world.room[i]=p.rooms[i];world.roomsDirty=true;});
    add('move','Transferindo as reservas e as crias',p.moves,moveContents);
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
      const keys=['ci','nci','x','y','wx','wy','wp','rx','ry','moving'];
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
    rebuild(); fullRepaint();
  }

  function frameNest(p,dt) {
    const pad=Math.min(180,SH*.36);
    const z=Math.min((SW-38)/p.bounds.width,(SH-pad)/p.bounds.height)/baseScale();
    const amount=restReducedMotion.matches ? 1 : 1-Math.exp(-3.9*dt);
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
    p.bounds={x:(l+r+1)*CS/2,y:(t+b+1)*CS/2,width:(r-l+6)*CS,height:(b-t+6)*CS};
  }

  function tempo(t) {
    const s=Math.max(0,Math.ceil(t));
    return s<60 ? s+' s' : Math.floor(s/60)+' min '+(s%60)+' s';
  }
  function confirmar() {
    let p, reason='';
    if(colony.founding || !ants.some(canWork)) reason='Espere as primeiras operárias se estabelecerem no ninho.';
    else {
      try {
        p=plan();makeStages(p);
        if(!p.stages.length) reason='Ainda não há espaço para remodelar as galerias com segurança. Abra um caminho até a superfície ou espere o ninho crescer.';
      } catch(error) {
        console.warn('Naturalização indisponível',error);
        reason='As formigas não encontraram uma rota segura. O formigueiro continua como está.';
      }
    }
    const title='<div class="modal-heading observation-heading"><span class="modal-heading-icon">'+svg('dig')+'</span><div><h2>Naturalizar formigueiro</h2></div></div>';
    if(reason) {
      openModal(title+'<p>'+reason+'</p><div class="actions"><button id="natBack">Voltar</button></div>',
        ()=>$('natBack').onclick=returnModalParent);
      return;
    }
    const gardens=p.changes.filter(c=>c.type===ROOM_GARDEN && c.count>1);
    const count=gardens.reduce((s,c)=>s+c.count,0);
    const detail=count ? '<p class="nat-detail">O fungo '+(gardens.length===1?'da câmara maior':'das câmaras maiores')+' será distribuído por <b>'+count+' jardins próximos</b>.</p>' : '';
    openModal(title+
      '<div class="nat-warning" id="natWarning"><b>Parte do que você construiu será desfeita.</b>'+
      '<p>As formigas vão usar o desenho atual como base para dar ao ninho uma forma mais natural. Elas podem fechar túneis, abrir caminhos e dividir câmaras grandes.</p></div>'+
      detail+'<p class="nat-detail">O jogo ficará pausado durante a obra. Você poderá desfazer tudo antes de continuar.</p>'+
      '<div class="nat-estimate">Tempo estimado <b>'+tempo(p.duration)+'</b></div>'+
      '<div class="actions nat-actions"><button id="natBack">Voltar</button>'+
      '<button class="primary" id="natStart" aria-describedby="natWarning">Naturalizar</button></div>',()=>{
        $('natBack').onclick=returnModalParent;
        $('natStart').onclick=()=>start(p);
        $('natBack').focus({preventScroll:true});
      });
  }
  function updateInfo(p) {
    const percent=p.done?100:Math.min(99,Math.floor(p.elapsed/p.duration*100));
    const remaining=tempo((p.duration-p.elapsed)/p.speed);
    const label=p.done?'Formigueiro naturalizado':p.paused?'Obra pausada':p.stages[p.index].label;
    const set=(id,value)=>{if($(id).textContent!==value) $(id).textContent=value;};
    set('natStage',label);
    set('natPct',percent+'%');
    set('natTime',p.done?'':'Tempo restante · '+remaining);
    set('natLive',p.done?'Pronto':p.paused?'Pausa':'Ao vivo');
    $('natBar').style.transform='scaleX('+percent/100+')';
    $('natHUD').classList.toggle('stopped',p.paused||p.done);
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
    el.setAttribute('aria-label','Naturalização do formigueiro');
    el.innerHTML='<div class="nat-info"><div class="nat-line"><span id="natLive"></span><b id="natTitle">Naturalizando formigueiro</b><strong id="natPct"></strong></div>'+
      '<div class="nat-track"><div id="natBar"></div></div>'+
      '<div class="nat-line nat-sub"><span id="natStage" role="status"></span><span id="natTime"></span></div></div>'+
      '<div class="nat-tools" id="natTools"><button id="natPause" aria-label="Pausar obra">'+svg('pause')+'</button>'+
      '<div class="nat-speeds" role="group" aria-label="Velocidade da obra">'+
      [1,2,4].map(v=>'<button data-rate="'+v+'" aria-pressed="'+(v===1)+'">'+v+'×</button>').join('')+'</div>'+
      '<button id="natCancel">Cancelar</button></div>'+
      '<div class="nat-tools" id="natReview" hidden><button id="natUndo">Desfazer</button><button class="primary" id="natKeep">Manter alterações</button></div>';
    document.body.append(el); setupView(el,p);
    $('natPause').onclick=()=>{
      p.paused=!p.paused;
      $('natPause').innerHTML=svg(p.paused?'play':'pause');
      $('natPause').setAttribute('aria-label',p.paused?'Continuar obra':'Pausar obra');
      updateInfo(p);sfx('uiDrop');
    };
    for(const btn of el.querySelectorAll('[data-rate]')) btn.onclick=()=>{
      p.speed=Number(btn.dataset.rate);
      for(const b of el.querySelectorAll('[data-rate]')) b.setAttribute('aria-pressed',String(b===btn));
      updateInfo(p);sfx('uiDrop');
    };
    $('natCancel').onclick=$('natUndo').onclick=cancelar;
    $('natKeep').onclick=()=>finish(true);
    updateInfo(p);
    $('natPause').focus({preventScroll:true});
  }
  function start(p) {
    if(S.naturalizing || S.mode!=='play' || S.restoreBusy) return;
    finishTerrainStroke(); saveGame();
    snapshot(p); makeCrew(p); fit(p);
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
    p.done=true;p.elapsed=p.duration;p.workers.clear();p.dust=[];
    $('natTitle').textContent='Naturalização concluída';
    $('natTools').hidden=true;$('natReview').hidden=false;
    $('natKeep').focus({preventScroll:true});
    updateInfo(p);
    $('natStage').textContent='Confira o novo traçado';
    $('natTime').textContent='';
    sfx('ready');
  }
  function finish(accept,error=false) {
    const p=S.naturalizing;
    if(!p || (accept && !p.done)) return;
    if(!accept) restore(p);
    else {
      const edited=new Set([...p.close,...p.open,...p.retag]);
      for(const k of ['undo','redo']) {
        terrainHistory[k]=terrainHistory[k].map(stroke=>stroke.filter(e=>!edited.has(e.i))).filter(stroke=>stroke.length);
      }
      refreshTerrainHistory();
      colony.fieldT=0;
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
    $('btnPause').innerHTML=svg(S.paused?'play':'pause');
    $('btnPause').setAttribute('aria-label',S.paused?'Continuar':'Pausar');
    syncObservationUI();S.hudT=0;
    $('btnMenu').focus({preventScroll:true});
    const saved=saveGame();
    if(error) toast('A obra foi interrompida. O formigueiro original foi restaurado.','alert',5);
    else if(accept && !saved) toast('O novo traçado foi aplicado. Confira o salvamento no menu da partida.','alert',5);
    else toast(accept?'Novo traçado salvo.':'Formigueiro original restaurado.',accept?'good':'',3);
  }
  function cancelar() {finish(false);}
  function quadro(dt) {
    const p=S.naturalizing;
    if(!p || document.hidden) return;
    if(!p.manual) frameNest(p,dt);
    if(p.paused || p.done) return;
    try {
      let remaining=dt*p.speed;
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
          if(!restReducedMotion.matches && !S.lowFx && (phase.kind==='open'||phase.kind==='close')) {
            p.dust.push({i:item,at:p.elapsed});
            if(p.dust.length>18) p.dust.shift();
          }
        }
        if(ratio>=1 && phase.kind==='room') rebuildStats();
        march(p,phase,step);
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
    if(!S.naturalizing) return;
    if(event.key==='Escape') {event.preventDefault();cancelar();}
    else if(event.key===' ' && !event.target.closest?.('button') && !S.naturalizing.done) {
      event.preventDefault();$('natPause').click();
    }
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
  return {confirmar,quadro,cancelar,desenhar};
})();
