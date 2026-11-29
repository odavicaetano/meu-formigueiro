'use strict';
// ============================================================
//  CONTEÚDO: curiosidades (adaptadas das referências) e objetivos
// ============================================================
const FACTS = {
  fundacao: { t: 'Toda colônia começa com uma rainha', d: 'Depois da revoada, a içá pousa, corta as próprias asas e cava sozinha um túnel que termina numa pequena câmara. Ali ela põe os primeiros ovos.' },
  ciclo: { t: 'Ovo, larva, pupa, operária', d: 'As formigas passam por metamorfose completa. Na natureza, as primeiras operárias de uma saúva aparecem cerca de 60 dias depois da fundação; aqui o tempo está acelerado.' },
  agricultoras: { t: 'Formigas agricultoras', d: 'As cortadeiras não comem as folhas. Elas picam os pedaços e os colocam sobre um fungo que cultivam dentro do ninho. É esse fungo que alimenta a colônia.' },
  trilha: { t: 'Trilhas de cheiro', d: 'O caminho entre a planta e o ninho é marcado com feromônio. Quanto mais formigas passam, mais forte fica o cheiro — e mais formigas seguem por ali.' },
  chuva: { t: 'A chuva apaga a trilha', d: 'Quando a água lava o cheiro da trilha, as cortadeiras esperam o solo secar e marcam o percurso de novo.' },
  alarme: { t: 'Cheiro de alarme', d: 'Quando o ninho é atacado, as formigas abrem as mandíbulas e liberam um odor de alarme. Em segundos, muitas saem para defender a colônia.' },
  odor: { t: 'Cada colônia tem o seu perfume', d: 'Uma mistura única de odores cobre o corpo das operárias e mostra quem é irmã do mesmo ninho. A rainha libera um cheiro que estimula as operárias a cuidarem dela.' },
  castas: { t: 'Tamanhos e tarefas', d: 'Nas saúvas há operárias de vários tamanhos: as menores cuidam do jardim e da cria, as médias cortam e carregam folhas e as maiores, os soldados, defendem o ninho.' },
  soldado: { t: 'Os soldados', d: 'Os soldados têm cabeça enorme e mandíbulas fortes. Em colônias reais eles só aparecem quando o formigueiro já tem cerca de dois anos.' },
  larvas: { t: 'Câmaras com funções', d: 'O ninho é feito de câmaras ligadas por túneis. Ovos, larvas e pupas ficam em lugares diferentes, e as larvas são alimentadas com o fungo do jardim.' },
  lixo: { t: 'Lixeiras subterrâneas', d: 'Restos velhos do jardim de fungos são levados para câmaras de descarte ou para fora do ninho. Isso ajuda a evitar doenças no cultivo.' },
  murundum: { t: 'O murundum', d: 'Toda a terra escavada é levada para fora e forma um monte em volta das entradas. Nas saúvas, esse monte pode chegar a dois metros de altura!' },
  profundidade: { t: 'Cidades subterrâneas', d: 'Ninhos de saúva podem ter centenas de câmaras e chegar a seis ou oito metros de profundidade. A arquitetura dos túneis ajuda a ventilar o ninho.' },
  umidade: { t: 'Fungo gosta de umidade', d: 'Câmaras fundas mantêm a temperatura e a umidade mais estáveis, o que é ótimo para o jardim de fungos.' },
  rainha: { t: 'Uma rainha longeva', d: 'A rainha de uma saúva pode viver de 15 a 20 anos, pondo ovos durante toda a vida. Um formigueiro adulto pode ter milhões de formigas.' },
  correicao: { t: 'Formigas-de-correição', d: 'Algumas formigas nômades caçam em colunas e atacam ninhos de outras formigas, inclusive de saúvas, para levar a cria.' },
  passaro: { t: 'Predadores do céu', d: 'Muitos pássaros comem insetos. Na revoada, eles capturam grande quantidade de içás.' },
  revoada: { t: 'A revoada nupcial', d: 'Com as chuvas, fêmeas e machos alados (içás e bitus) saem do ninho e se acasalam no ar. Os machos morrem logo depois; cada içá que sobrevive pode fundar uma nova colônia.' },
  solo: { t: 'Engenheiras do solo', d: 'Mesmo sendo consideradas pragas agrícolas, as cortadeiras ajudam a arejar o solo e a reciclar nutrientes.' },
  especies: { t: 'Formigas por todo lado', d: 'Já foram descritas mais de 12 mil espécies de formigas, e devem existir muitas mais. Elas vivem em quase todos os ambientes, menos nas regiões polares.' },
  ambar: { t: 'Um fóssil em âmbar!', d: 'Formigas existem desde o Período Cretáceo — elas viveram junto com os dinossauros. Muitos fósseis foram preservados em resina endurecida, o âmbar.' },
  fossil: { t: 'A formiga "de Marte"', d: 'Na Amazônia foi descoberta uma formiga de linhagem muito antiga, que recebeu o nome Martialis heureka: algo como "achei a formiga vinda de Marte".' },
  ornitocoria: { t: 'Aves que plantam florestas', d: 'Muitas aves comem frutos e, depois da digestão, deixam as sementes caírem longe da planta-mãe. Isso se chama ornitocoria. No Brasil, sabiás e bem-te-vis são grandes "jardineiros" desse jeito.' },
  restos: { t: 'Nada se perde', d: 'Algumas formigas cultivadoras de fungo recolhem restos de pequenos insetos e outros materiais para adubar o jardim. No formigueiro, quase tudo vira alimento para o fungo.' },
  semente: { t: 'Uma semente enterrada', d: 'As cortadeiras levam para o ninho folhas, flores, frutos e sementes de dezenas de plantas diferentes para cultivar o fungo.' },
  osso: { t: 'Um ossinho antigo', d: 'Os pesquisadores que estudam formigas são chamados de mirmecólogos. Eles escavam ninhos com cuidado para entender como eles são por dentro.' },
  concha: { t: 'Uma conchinha no solo', d: 'Outras formigas cultivadoras de fungo vivem em praias e restingas, em ninhos rasos de areia com uma única entrada.' },
};

const GOALS = [
  { id: 'dig', text: 'Use <b>Cavar</b> para desenhar um túnel', check: () => world.stats.dug >= (colony.startDug || 0) + 12, prog: () => `${Math.max(0, world.stats.dug - (colony.startDug || 0))}/12 células`, fact: 'murundum' },
  { id: 'garden', text: 'Pinte um <b>Jardim de fungos</b>', check: () => world.stats.gardenCells.length >= 8, prog: () => `${world.stats.gardenCells.length}/8 células escavadas`, fact: 'agricultoras' },
  { id: 'nursery', text: 'Crie um <b>Berçário</b> para a cria', check: () => world.stats.nurseryCells.length >= 6, prog: () => `${world.stats.nurseryCells.length}/6 células`, fact: 'larvas' },
  { id: 'pop20', text: 'Chegue a <b>20 formigas</b>', check: () => ants.length >= 20, prog: () => `${ants.length}/20`, fact: 'castas' },
  { id: 'olheiro', text: 'Abra um <b>segundo olheiro</b> até a superfície', check: () => world.stats.olheiros >= 2, prog: () => `${world.stats.olheiros}/2 entradas`, fact: 'trilha' },
  { id: 'trash', text: 'Construa uma <b>Lixeira</b>', check: () => world.stats.trashCells.length >= 4, prog: () => `${world.stats.trashCells.length}/4 células`, fact: 'lixo' },
  { id: 'deep', text: 'Cave a <b>1 metro</b> de profundidade', check: () => depthCm(world.stats.maxDepth) >= 100, prog: () => `${depthCm(world.stats.maxDepth)} cm`, fact: 'umidade' },
  { id: 'find', text: 'Encontre algo <b>enterrado</b> no solo', check: () => colony.treasures >= 1, prog: () => 'procure brilhos no solo', fact: 'solo' },
  { id: 'defend', text: 'Defenda a colônia de um <b>ataque</b>', check: () => colony.raidsWon >= 1, prog: () => 'ataques acontecem com o tempo', fact: 'alarme' },
  { id: 'pop60', text: 'Chegue a <b>60 formigas</b>', check: () => ants.length >= 60, prog: () => `${ants.length}/60`, fact: 'odor' },
  { id: 'deep3', text: 'Cave a <b>3 metros</b> de profundidade', check: () => depthCm(world.stats.maxDepth) >= 300, prog: () => `${depthCm(world.stats.maxDepth)} cm`, fact: 'profundidade' },
  { id: 'pop120', text: 'Colônia madura: <b>120 formigas</b>', check: () => ants.length >= 120, prog: () => `${ants.length}/120`, fact: 'rainha' },
];
