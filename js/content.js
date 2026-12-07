'use strict';
// ============================================================
//  CONTEÚDO: curiosidades (adaptadas das referências) e objetivos
// ============================================================
const FACTS = {
  fundacao: { t: 'Toda colônia começa com uma rainha', d: 'Na natureza: após a revoada, a içá perde as asas, escava um abrigo e inicia o cultivo do fungo que trouxe do ninho de origem. Em Atta sexdens, a primeira postura ocorre por volta de cinco dias após a fundação. No simulador: esses passos são comprimidos para que o primeiro ovo possa aparecer no primeiro dia de jogo.' },
  ciclo: { t: 'Ovo, larva, pupa, operária', d: 'Na natureza: a metamorfose completa passa por ovo, larva, pupa e adulta. Uma referência para saúvas registra cerca de 25 dias de incubação, 22 de larva e 10 de pupa; a primeira operária emerge por volta de 62 dias após a fundação, com variações. No simulador: o primeiro ciclo costuma levar cerca de dois a três minutos após a postura, se houver boas condições. Todas as fases são preservadas e as primeiras operárias são pequenas.' },
  agricultoras: { t: 'Formigas agricultoras', d: 'Na natureza: as cortadeiras usam a vegetação como substrato do fungo simbionte; adultas também podem ingerir líquidos vegetais. O fungo é essencial à nutrição da colônia. No simulador: o jardim e as reservas da fundadora representam esse sistema alimentar.' },
  trilha: { t: 'Trilhas de cheiro', d: 'O caminho entre a planta e o ninho é marcado com feromônio. Quanto mais formigas passam, mais forte fica o cheiro — e mais formigas seguem por ali.' },
  chuva: { t: 'A chuva apaga a trilha', d: 'Quando a água lava o cheiro da trilha, as cortadeiras esperam o solo secar e marcam o percurso de novo.' },
  alarme: { t: 'Cheiro de alarme', d: 'Na natureza: sinais químicos de alarme recrutam defensoras. No simulador: a exploração em zero restringe saídas automáticas; a defesa interna continua e o jogador pode ordenar ataques externos.' },
  odor: { t: 'Cada colônia tem o seu perfume', d: 'Uma mistura única de odores cobre o corpo das operárias e mostra quem é irmã do mesmo ninho. A rainha libera um cheiro que estimula as operárias a cuidarem dela.' },
  castas: { t: 'Tamanhos e tarefas', d: 'Nas saúvas há operárias de vários tamanhos: as menores cuidam do jardim e da cria, as médias cortam e carregam folhas e as maiores, os soldados, defendem o ninho.' },
  soldado: { t: 'Os soldados', d: 'Na natureza: as maiores operárias aparecem à medida que a colônia cresce e amadurece, não nas primeiras gerações. No simulador: soldados surgem a partir de uma população maior, em uma escala de tempo acelerada.' },
  larvas: { t: 'Câmaras com funções', d: 'Na natureza: crias podem ficar junto ao jardim de fungos; durante a fundação, a rainha cuida delas e pode oferecer ovos nutritivos. Depois, operárias assumem o cuidado. No simulador: berçário, jardim e câmara real são funções separadas para facilitar a organização.' },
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
  restos: { t: 'Nada se perde', d: 'Na natureza: algumas formigas agricultoras utilizam resíduos orgânicos, mas as saúvas usam principalmente vegetação fresca. No simulador: restos de insetos também são aproveitados como substrato, uma adaptação para ampliar as interações.' },
  semente: { t: 'Uma semente enterrada', d: 'Cortadeiras utilizam diversos materiais vegetais no cultivo do fungo. No simulador, folhas, pétalas, frutos e algumas sementes são recursos coletáveis, uma simplificação da seleção natural de substratos.' },
  osso: { t: 'Um ossinho antigo', d: 'Os pesquisadores que estudam formigas são chamados de mirmecólogos. Eles escavam ninhos com cuidado para entender como eles são por dentro.' },
  concha: { t: 'Uma conchinha no solo', d: 'Outras formigas cultivadoras de fungo vivem em praias e restingas, em ninhos rasos de areia com uma única entrada.' },
  // ---- ecossistema ----
  estacoes: { t: 'Estações no Sudeste', d: 'No Sudeste do Brasil o verão é quente e chuvoso e o inverno é ameno e seco, sem neve. As cortadeiras acompanham esse ritmo: as revoadas costumam acontecer no começo da estação das chuvas.', cat: 'Ecossistema e estações' },
  minhoca: { t: 'Minhocas e a qualidade do solo', d: 'Minhocas abrem canais finos, misturam restos de plantas à terra e deixam o solo mais arejado e fértil. Elas não caçam formigas: no jogo, as defensoras só reagem quando uma minhoca entra numa câmara.', cat: 'Ecossistema e estações' },
  grilo: { t: 'Grilos e a comunicação por som', d: 'O canto do grilo vem do atrito entre as asas, quase sempre à noite. As saúvas também usam vibrações: elas estridulam esfregando partes do abdômen, e o som pode chamar ajuda quando uma operária fica presa.', cat: 'Ecossistema e estações' },
  formigaleao: { t: 'A armadilha da formiga-leão', d: 'A larva da formiga-leão cava um funil em terra fina e espera no fundo. Quem escorrega pelas bordas é capturado. Depois de perceber o perigo, as formigas passam a desviar do lugar.', cat: 'Ecossistema e estações' },
  aranhalobo: {t:'Aranha-de-teia-dourada',d:'A Trichonephila clavipes constrói grandes teias de seda amarelada. No jogo, sua versão de grande porte é uma visitante rara e requer defesa cooperativa.',cat:'Ecossistema e estações'},
  aranha: { t: 'Aranhas perto das trilhas', d: 'Algumas aranhas capturam formigas que andam sozinhas perto da vegetação. Andar em grupo e ter defensoras por perto diminui bastante o risco.', cat: 'Ecossistema e estações' },
  forideos: { t: 'Moscas parasitoides', d: 'Pequenas moscas da família dos forídeos põem ovos no corpo das cortadeiras. Quando elas rondam, muitas operárias param de cortar e voltam ao ninho; operárias mínimas costumam viajar sobre as folhas para proteger as carregadoras.', cat: 'Ecossistema e estações' },
  fungo_parasita: { t: 'Limpeza do jardim contaminado', d: 'Fungos do gênero Escovopsis podem parasitar o cultivo. As jardineiras higienizam e retiram partes contaminadas. Em algumas formigas agricultoras, microrganismos associados também contribuem para a defesa do jardim.', cat: 'Ecossistema e estações' },
  dispersao: { t: 'Sementes que viajam', d: 'Sementes leves são levadas pelo vento; outras viajam com aves e até com formigas. Assim as plantas chegam a lugares novos e brotam mudas espontâneas.', cat: 'Ecossistema e estações' },
  decomposicao: { t: 'Nada se perde', d: 'Galhos, folhas e restos de animais são decompostos por fungos, bactérias e pequenos bichos do solo. Os nutrientes voltam para a terra e alimentam novas plantas.', cat: 'Ecossistema e estações' },
  pulgoes: { t: 'Pulgões nos brotos', d: 'Os pulgões são pequenos insetos sugadores de seiva. Suas colônias podem enfraquecer os tecidos jovens. Algumas formigas doceiras recolhem a mela açucarada que eles excretam e os protegem. As saúvas deste jogo não fazem esse pastoreio: recolhem folhas para cultivar seu fungo.', cat: 'Ecossistema e estações' },
  controlebiologico: { t: 'Joaninhas e controle biológico', d: 'Muitas joaninhas predadoras, tanto adultas quanto larvas, comem pulgões. Flores que oferecem néctar, pólen e abrigo podem favorecer suas visitas. No simulador, preparar uma planta infestada aumenta a chance de uma visita, sem garantir chegada imediata.', cat: 'Ecossistema e estações' },
  saltadores: {t:'Saltos entre folhas',d:'Grilos e gafanhotos têm pernas posteriores adaptadas para saltar. Muitos adultos alados também conseguem voar. No simulador, usam saltos e pequenos voos para alcançar a vegetação.',cat:'Ecossistema e estações'},
  defesa_cooperativa: {t:'Defesa em equipe',d:'Nas saúvas, operárias de diferentes tamanhos cooperam na defesa. No jogo, as coletoras podem conter um inseto e os soldados ajudam a derrotá-lo, inclusive quando ele cai de uma planta.',cat:'Ecossistema e estações'},
  repouso_operarias: {t:'Descanso em turnos',d:'As formigas alternam períodos de atividade e repouso, mantendo parte da colônia ativa.',cat:'Vida da colônia'},
  carona_folha: {t:'Uma pequena carona',d:'Algumas operárias mínimas de Atta viajam sobre folhas carregadas por cortadeiras e ajudam a afastar moscas forídeas.',cat:'Vida da colônia'},
  sentinelas: {t:'Sentinelas do olheiro',d:'Soldados vigiam as entradas e patrulham trilhas, percebendo estímulos químicos e vibrações.',cat:'Vida da colônia'},
  processamento_folhas: {t:'Uma força coletiva',d:'Operárias preparam os fragmentos vegetais para que as jardineiras os incorporem ao fungo simbionte.',cat:'Vida da colônia'},
  seiva_vegetal: {t:'Água nas folhas',d:'As cortadeiras podem ingerir líquidos vegetais durante o corte. A umidade e o fungo também ajudam na hidratação.',cat:'Vida da colônia'},
  corte_real: {t:'Corte real',d:'Operárias cuidam da rainha estabelecida, alimentando-a, higienizando seu corpo e recolhendo sua prole.',cat:'Vida da colônia'},
  rainha_postura: {t:'Uma nova geração',d:'A rainha deposita ovos que passam pelas fases de larva e pupa antes da emergência das operárias.',cat:'Vida da colônia'},
  rainha_abrigo: {t:'Abrigo real',d:'A rainha estabelecida é sedentária, mas pode mudar de câmara diante de condições ambientais adversas.',cat:'Vida da colônia'},
  borboleta_ovo: {t:'Pequeno começo',d:'As borboletas depositam ovos em plantas hospedeiras, que fornecem alimento às futuras lagartas.',cat:'Ecossistema e estações'},
  borboleta_lagarta: {t:'Uma lagarta faminta',d:'A lagarta cresce através de mudas e se alimenta de vegetação. No jogo, disputa parte das folhas com as saúvas.',cat:'Ecossistema e estações'},
  borboleta_pupa: {t:'Metamorfose silenciosa',d:'Dentro da crisálida ocorre a transformação da lagarta em borboleta adulta, sem alimentação nessa fase.',cat:'Ecossistema e estações'},
  borboleta_adulta: {t:'Primeiro voo',d:'Ao emergir da crisálida, a borboleta expande as asas antes de voar. Algumas espécies visitam flores e ajudam na polinização.',cat:'Ecossistema e estações'},
  borboletas: {t:'Asas coloridas',d:'As cores das borboletas resultam de pigmentos e da estrutura das escamas das asas. Algumas visitam flores em busca de néctar. No jogo, elas voam, pousam e completam seu ciclo de vida sem ameaçar a colônia.',cat:'Ecossistema e estações'},
  asas_joaninha: {t:'Asas escondidas',d:'As joaninhas são besouros. Seus élitros rígidos protegem as asas membranosas, que se desdobram para o voo e se recolhem ao pousar.',cat:'Ecossistema e estações'},
  reciclagem_fragmentos: {t:'Pequenos pedaços, grandes recursos',d:'A decomposição de restos de animais devolve nutrientes ao ambiente. No simulador, aproveitar fragmentos de insetos como substrato é uma adaptação lúdica; a coleta retira partes do corpo em vez de simplesmente encolhê-lo.',cat:'Ecossistema e estações'},
  sementes_sabia: {t:'Uma escolha para cada semente',d:'Aves frugívoras ajudam a dispersar sementes. No jogo, uma semente deixada pelo sabiá pode germinar ou ser recolhida pelas operárias para o cultivo do fungo.',cat:'Ecossistema e estações'},
  relacoes: { t: 'Uma rede de relações', d: 'Joaninhas comem pulgões que sugam as plantas, aves espalham sementes, minhocas arejam o solo e formigas reciclam folhas. Cada ser do terreno influencia os outros.', cat: 'Ecossistema e estações' },
  tempestade: { t: 'Pressa antes da tempestade', d: 'Pesquisadores observaram que, quando uma tempestade se aproxima, as cortadeiras aceleram o corte e o transporte de folhas para dentro do ninho.', cat: 'Ecossistema e estações' },
  trilhas: { t: 'Manutenção das trilhas', d: 'Cortadeiras retiram galhos, pedrinhas e outros obstáculos das trilhas. Algumas operárias se dedicam a essa limpeza, o que deixa o transporte mais rápido para todo o grupo.', cat: 'Ecossistema e estações' },
  seca: { t: 'Tempos de seca', d: 'Na estação seca a umidade do solo cai, as plantas crescem pouco e o jardim de fungos sofre. Câmaras mais fundas guardam melhor a umidade.', cat: 'Ecossistema e estações' },
  reconstrucao: { t: 'Reconstruindo o ninho', d: 'Depois de chuvas fortes, trechos de túnel podem desabar. As formigas cavam de novo, abrem desvios e reencontram as companheiras que ficaram isoladas.', cat: 'Ecossistema e estações' },
};

// Descobertas de observação prolongada; dias são marcos do jogo, não idades biológicas.
const DIARY_MILESTONES = [
  {
    "id": "antenas",
    "day": 2,
    "cat": "Anatomia",
    "t": "Antenas que leem o mundo",
    "d": "As antenas detectam odores, umidade e contatos. Com elas, as formigas reconhecem companheiras e encontram caminhos."
  },
  {
    "id": "seis_patas",
    "day": 3,
    "cat": "Anatomia",
    "t": "Seis patas",
    "d": "As formigas são insetos: têm três pares de patas ligadas à região central do corpo."
  },
  {
    "id": "quitina",
    "day": 4,
    "cat": "Anatomia",
    "t": "Uma armadura por fora",
    "d": "O exoesqueleto contém quitina e protege o corpo. Ao contrário dos vertebrados, as formigas não têm ossos internos."
  },
  {
    "id": "espiraculos",
    "day": 5,
    "cat": "Anatomia",
    "t": "Respirar sem pulmões",
    "d": "Pequenas aberturas chamadas espiráculos conduzem o ar a um sistema de tubos, as traqueias."
  },
  {
    "id": "mandibulas",
    "day": 6,
    "cat": "Anatomia",
    "t": "Uma ferramenta natural",
    "d": "As mandíbulas servem para cortar, transportar, escavar e defender. Sua forma varia conforme a espécie e a função."
  },
  {
    "id": "peciolo",
    "day": 7,
    "cat": "Anatomia",
    "t": "A cintura da formiga",
    "d": "O pecíolo liga a região central do corpo ao gáster e permite movimentos importantes durante o trabalho."
  },
  {
    "id": "olhos",
    "day": 8,
    "cat": "Anatomia",
    "t": "Olhos compostos",
    "d": "Muitas formigas possuem olhos formados por numerosas unidades visuais. Algumas espécies subterrâneas têm olhos bastante reduzidos."
  },
  {
    "id": "gaster",
    "day": 9,
    "cat": "Anatomia",
    "t": "O gáster",
    "d": "A parte posterior do corpo abriga órgãos digestivos e reprodutivos. Nas rainhas, pode ficar especialmente volumosa."
  },
  {
    "id": "eusocial",
    "day": 10,
    "cat": "Vida em colônia",
    "t": "Uma sociedade de gerações",
    "d": "As formigas são eusociais: cooperam no cuidado da cria, dividem a reprodução e convivem em gerações sobrepostas."
  },
  {
    "id": "superorganismo",
    "day": 12,
    "cat": "Vida em colônia",
    "t": "Um superorganismo",
    "d": "A colônia funciona como um sistema integrado, com tarefas distribuídas entre milhares de indivíduos."
  },
  {
    "id": "cooperacao",
    "day": 14,
    "cat": "Vida em colônia",
    "t": "Trabalho sem chefe",
    "d": "Uma rainha não distribui ordens. O trabalho emerge das interações locais e das necessidades da colônia."
  },
  {
    "id": "higiene",
    "day": 16,
    "cat": "Vida em colônia",
    "t": "Limpeza coletiva",
    "d": "Formigas limpam o próprio corpo e o de companheiras, removendo partículas e possíveis agentes de doença."
  },
  {
    "id": "ninho_odor",
    "day": 18,
    "cat": "Vida em colônia",
    "t": "Uma assinatura química",
    "d": "Hidrocarbonetos presentes na superfície do corpo contribuem para o reconhecimento entre integrantes de um ninho."
  },
  {
    "id": "micelio",
    "day": 20,
    "cat": "Agricultura",
    "t": "O micélio",
    "d": "O fungo cultivado pelas saúvas forma uma rede de filamentos microscópicos chamados hifas."
  },
  {
    "id": "gongilidios",
    "day": 22,
    "cat": "Agricultura",
    "t": "Pequenos frutos do fungo",
    "d": "O cultivo das cortadeiras produz estruturas nutritivas chamadas gongilídios, consumidas pelas formigas."
  },
  {
    "id": "muda_fungo",
    "day": 24,
    "cat": "Agricultura",
    "t": "A primeira muda do jardim",
    "d": "Uma futura rainha leva uma pequena porção do fungo da colônia de origem para iniciar seu próprio cultivo."
  },
  {
    "id": "selecao_folhas",
    "day": 26,
    "cat": "Agricultura",
    "t": "Nem toda folha serve",
    "d": "As cortadeiras podem aprender a evitar plantas que prejudicam seu fungo, inclusive a partir de informações obtidas no descarte."
  },
  {
    "id": "compostagem",
    "day": 28,
    "cat": "Agricultura",
    "t": "Uma horta em miniatura",
    "d": "As operárias preparam fragmentos vegetais antes de incorporá-los ao jardim, onde o fungo transforma parte dos nutrientes."
  },
  {
    "id": "escovopsis",
    "day": 30,
    "cat": "Agricultura",
    "t": "Um inimigo microscópico",
    "d": "Fungos do gênero Escovopsis podem parasitar cultivos de formigas agricultoras, ameaçando a produção de alimento."
  },
  {
    "id": "bacterias",
    "day": 33,
    "cat": "Agricultura",
    "t": "Aliados invisíveis",
    "d": "Em algumas formigas cultivadoras, bactérias associadas ajudam a limitar o crescimento de microrganismos prejudiciais."
  },
  {
    "id": "simbiose",
    "day": 36,
    "cat": "Agricultura",
    "t": "Uma parceria antiga",
    "d": "A agricultura das formigas surgiu há milhões de anos. O fungo e suas cultivadoras dependem da cooperação para prosperar."
  },
  {
    "id": "lixo_externo",
    "day": 39,
    "cat": "Arquitetura",
    "t": "Lixeiras do lado de fora",
    "d": "Nem todas as cortadeiras enterram seus resíduos. Algumas espécies depositam o descarte fora do ninho."
  },
  {
    "id": "microclima",
    "day": 42,
    "cat": "Arquitetura",
    "t": "Um clima dentro da terra",
    "d": "A profundidade e a estrutura das câmaras ajudam a amortecer mudanças de temperatura e umidade."
  },
  {
    "id": "ventilacao",
    "day": 45,
    "cat": "Arquitetura",
    "t": "O ar circula pelo ninho",
    "d": "A organização de túneis e aberturas pode favorecer a troca de gases com o ambiente externo."
  },
  {
    "id": "materia_organica",
    "day": 48,
    "cat": "Ecologia",
    "t": "Nutrientes em movimento",
    "d": "Escavação e transporte de matéria orgânica redistribuem nutrientes no solo e modificam o ambiente ao redor do ninho."
  },
  {
    "id": "hospedes",
    "day": 51,
    "cat": "Ecologia",
    "t": "Vizinhos subterrâneos",
    "d": "Ninhos de formigas cultivadoras podem abrigar outros pequenos animais, como ácaros e besouros."
  },
  {
    "id": "predacao",
    "day": 54,
    "cat": "Ecologia",
    "t": "Parte da cadeia alimentar",
    "d": "Formigas são alimento de aves, aracnídeos, anfíbios e outros animais. A colônia também interage com plantas e microrganismos."
  },
  {
    "id": "atta",
    "day": 57,
    "cat": "Diversidade",
    "t": "O gênero Atta",
    "d": "As saúvas pertencem ao gênero Atta. São conhecidas por grandes ninhos e trilhas de coleta de vegetação."
  },
  {
    "id": "acromyrmex",
    "day": 60,
    "cat": "Diversidade",
    "t": "As quenquéns",
    "d": "As quenquéns são cortadeiras do gênero Acromyrmex. Embora parentes das saúvas, apresentam diferenças na forma do corpo e nos ninhos."
  },
  {
    "id": "machos",
    "day": 64,
    "cat": "Ciclo de vida",
    "t": "O papel dos machos",
    "d": "Os machos alados participam da reprodução. As operárias não se tornam machos nem mudam de casta ao longo da vida adulta."
  },
  {
    "id": "reservas",
    "day": 68,
    "cat": "Ciclo de vida",
    "t": "Reservas da fundadora",
    "d": "Na natureza: a fundadora utiliza reservas corporais e pode produzir ovos nutritivos para alimentar a cria e manter o fungo. No simulador: as reservas finitas pagam a postura, a alimentação inicial e parte do cultivo."
  },
  {
    "id": "pupa",
    "day": 72,
    "cat": "Ciclo de vida",
    "t": "A transformação silenciosa",
    "d": "Na fase de pupa, o corpo da larva se reorganiza para formar a futura formiga adulta."
  },
  {
    "id": "adulto",
    "day": 76,
    "cat": "Ciclo de vida",
    "t": "O tamanho não muda",
    "d": "Depois da metamorfose, a formiga adulta não cresce como uma larva. Diferenças de tamanho surgem durante seu desenvolvimento."
  },
  {
    "id": "geracoes",
    "day": 80,
    "cat": "Ciclo de vida",
    "t": "A renovação da colônia",
    "d": "Operárias têm vidas individuais limitadas. Uma rainha fértil e o cuidado com a cria permitem a sucessão de gerações."
  },
  {
    "id": "castas_continuas",
    "day": 85,
    "cat": "Vida em colônia",
    "t": "Tamanhos intermediários",
    "d": "Nas saúvas, o tamanho das operárias varia bastante, com diferentes capacidades de corte, transporte e manutenção."
  },
  {
    "id": "resiliencia",
    "day": 90,
    "cat": "Vida em colônia",
    "t": "Uma rede de cooperação",
    "d": "A distribuição das tarefas permite que uma colônia responda a mudanças no ambiente, mesmo quando perde parte de suas operárias."
  },
  {
    "id": "ninho_vivo",
    "day": 95,
    "cat": "Arquitetura",
    "t": "Uma construção viva",
    "d": "O ninho não é uma estrutura estática. Com o crescimento da colônia, novas câmaras e conexões podem ser construídas."
  },
  {
    "id": "conservacao",
    "day": 100,
    "cat": "Ecologia",
    "t": "Pequenos seres, grandes efeitos",
    "d": "Estudar formigas ajuda a compreender relações ecológicas, biodiversidade e os efeitos de mudanças no uso do solo."
  },
  {
    "id": "observacao",
    "day": 110,
    "cat": "Ecologia",
    "t": "Ciência de observação",
    "d": "Acompanhar trajetos, atividades e interações de uma colônia ajuda pesquisadores a investigar seu comportamento coletivo."
  },
  {
    "id": "legado",
    "day": 120,
    "cat": "Ciclo de vida",
    "t": "O legado da revoada",
    "d": "Cada rainha que funda um ninho bem-sucedido pode iniciar uma nova linhagem de trabalhadoras e futuras reprodutoras."
  }
];
for (const {id, day, cat, t, d} of DIARY_MILESTONES) FACTS[id] = {t, d, cat, day};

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

GOALS.push(
  {id:"pop180",text:"Alcance <b>180 formigas</b>",check:()=>ants.length >= 180,prog:()=>`${ants.length}/180`},
  {id:"day15",text:"Mantenha a colônia por <b>15 dias</b>",check:()=>colony.time >= DAY * 14,prog:()=>`${Math.floor(colony.time / DAY)+1}/15 dias`},
  {id:"birth250",text:"Acompanhe <b>250 nascimentos</b>",check:()=>colony.born >= 250,prog:()=>`${colony.born}/250`},
  {id:"raid5",text:"Resista a <b>5 invasões</b>",check:()=>colony.raidsWon >= 5,prog:()=>`${colony.raidsWon}/5`},
  {id:"bird10",text:"Espante <b>10 bem-te-vis</b>",check:()=>colony.birdsScared >= 10,prog:()=>`${colony.birdsScared}/10`},
  {id:"flight5",text:"Realize <b>5 revoadas</b>",check:()=>colony.revoadas >= 5,prog:()=>`${colony.revoadas}/5`},
  {id:"pop250",text:"Alcance <b>250 formigas</b>",check:()=>ants.length >= 250,prog:()=>`${ants.length}/250`},
  {id:"day40",text:"Cuide da colônia por <b>40 dias</b>",check:()=>colony.time >= DAY * 39,prog:()=>`${Math.floor(colony.time / DAY)+1}/40 dias`},
  {id:"birth1000",text:"Acompanhe <b>1.000 nascimentos</b>",check:()=>colony.born >= 1000,prog:()=>`${colony.born}/1000`},
  {id:"day80",text:"Mantenha o formigueiro por <b>80 dias</b>",check:()=>colony.time >= DAY * 79,prog:()=>`${Math.floor(colony.time / DAY)+1}/80 dias`},
  {id:"day120",text:"Celebre <b>120 dias de colônia</b>",check:()=>colony.time >= DAY * 119,prog:()=>`${Math.floor(colony.time / DAY)+1}/120 dias`}
);

// Descoberta por ação, não por tempo. Aterramento é uma adaptação do manejo sanitário.
FACTS.higiene_subterranea={cat:'Arquitetura',t:'Higiene subterrânea',d:'Saúvas isolam resíduos em câmaras separadas do jardim de fungos, reduzindo riscos de contaminação. Ninhos também podem ter câmaras preenchidas com terra. No jogo, aterrar uma lixeira é uma forma simplificada de isolar os resíduos.'};
GOALS.push({id:'isolar_residuos',text:'<b>Higiene subterrânea</b>: isole resíduos aterrando uma lixeira usada',check:()=> (colony.buriedWaste||0)>0,prog:()=> (colony.buriedWaste||0)>0?'Concluído':'Construa outra lixeira antes de aterrar a usada',fact:'higiene_subterranea'});


// Desafios ecológicos: metas do simulador, não limiares biológicos reais.
const achievementMetric = key => Math.max(0, Number(colony.stats?.[key]) || 0);
const gardenCoverage = () => world.stats.gardenCells.length >= 8 ? 100*fungusTotal()/world.stats.gardenCells.length : 0;
const chamberCount = type => world.chambers.filter(c=>c.type===type&&c.cells.length>=4&&c.cells.some(i=>world.fields.out[i]!==UNREACH)).length;
function ecoAchievement(id,title,category,text,target,measure,unit='',fact=null){
  return {id,title,category,text,bonus:false,fact,check:()=>measure()>=target-1e-7,
    prog:()=>{
      // Metas de duração aparecem em dias do jogo, nunca em segundos.
      if(unit==='s'||unit==='segundos'){const d=Math.min(target,measure())/DAY;return `${(Math.floor(d*10)/10).toString().replace('.',',')}/${target/DAY} ${target/DAY===1?'dia':'dias'}`;}
      return `${Math.min(target,Math.floor(measure()+1e-7))}/${target}${unit?' '+unit:''}`;
    }};
}
const metric = key => () => achievementMetric(key);
const ec=ecoAchievement;
GOALS.push(
  ec('eco_fungus25','Primeira colheita','Cultivo e alimentação','Preencha 25% de um jardim com pelo menos 8 células',25,gardenCoverage,'%','agricultoras'),
  ec('eco_fungus75','Jardim exuberante','Cultivo e alimentação','Preencha 75% de um jardim com pelo menos 8 células',75,gardenCoverage,'%'),
  ec('eco_garden_stable','Colheita constante','Cultivo e alimentação','Mantenha o jardim acima de 50% por 1 dia de jogo consecutivo',DAY,metric('gardenStableBest'),'s','umidade'),
  ec('eco_garden_3','Fazenda subterrânea','Cultivo e alimentação','Tenha 3 jardins conectados à superfície, com ao menos 4 células cada',3,()=>chamberCount(ROOM_GARDEN),'jardins'),
  ec('eco_perfectdrops','Cada gota conta','Cuidados com a colônia','Transporte 10 gotas de água até o solo seco',10,()=>Math.max(achievementMetric('perfectDropBest'),achievementMetric('manualHydrationDrops')),'gotas'),
  ec('eco_leaf25','Pequenas agricultoras','Coleta e exploração','Entregue 25 cargas de folhas ou pétalas ao jardim',25,metric('leafDelivered'),'cargas','trilha'),
  ec('eco_leaf150','Carreiro em movimento','Coleta e exploração','Entregue 150 cargas de folhas ou pétalas ao jardim',150,metric('leafDelivered'),'cargas'),
  ec('eco_leaf500','Cortadeiras incansáveis','Coleta e exploração','Entregue 500 cargas de folhas ou pétalas ao jardim',500,metric('leafDelivered'),'cargas'),
  ec('eco_far5','Além do horizonte','Coleta e exploração','Entregue 5 cargas coletadas a 60 células ou mais da entrada mais próxima',5,metric('farDelivered'),'cargas'),
  ec('eco_edges','De ponta a ponta','Coleta e exploração','Traga alimento das duas extremidades do terreno',2,()=>Number(achievementMetric('edgeLeft')>0)+Number(achievementMetric('edgeRight')>0),'lados'),
  ec('eco_petal','Colheita florida','Coleta e exploração','Entregue 5 cargas de pétalas ao jardim',5,metric('petalDelivered'),'cargas','semente'),
  ec('eco_recycle','Reciclagem natural','Coleta e exploração','Entregue 10 porções de restos de insetos ao jardim',10,metric('morselDelivered'),'porções','restos'),
  ec('eco_nurse20','Babás dedicadas','Cuidado com a colônia','Alimente larvas 20 vezes',20,metric('larvaFeeds'),'refeições','larvas'),
  ec('eco_nurse100','Uma infância bem cuidada','Cuidado com a colônia','Alimente larvas 100 vezes',100,metric('larvaFeeds'),'refeições'),
  ec('eco_rescue_brood','Pequenos sobreviventes','Cuidado com a colônia','Resgate 3 crias de células alagadas para locais secos',3,metric('broodRescued'),'crias'),
  ec('eco_generations','Gerações que se sucedem','Cuidado com a colônia','Acompanhe 5 marcos de geração registrados no histórico',5,metric('generations'),'gerações','ciclo'),
  ec('eco_waste10','Faxina do ninho','Higiene e arquitetura','Deposite 10 unidades de resíduos em lixeiras subterrâneas',10,metric('wasteDelivered'),'unidades','lixo'),
  ec('eco_waste50','Guardiãs da higiene','Higiene e arquitetura','Deposite 50 unidades de resíduos em lixeiras subterrâneas',50,metric('wasteDelivered'),'unidades'),
  ec('eco_exits4','Rede de saídas','Higiene e arquitetura','Abra 4 olheiros para a superfície',4,()=>world.stats.olheiros,'entradas'),
  ec('eco_nursery2','Berçários em expansão','Higiene e arquitetura','Tenha 2 berçários conectados à superfície, com ao menos 4 células cada',2,()=>chamberCount(ROOM_NURSERY),'berçários'),
  ec('eco_infection','Jardim recuperado','Resiliência e defesa','Supere 1 contaminação do jardim de fungos',1,metric('infectionRecovered'),'recuperação','fungo_parasita'),
  ec('eco_obstacles','Caminho livre','Resiliência e defesa','Remova 3 obstáculos, entre galhos e armadilhas',3,metric('obstacles'),'obstáculos','trilhas'),
  ec('eco_repels','Defensoras vigilantes','Resiliência e defesa','Afaste 3 ameaças do ecossistema',3,metric('repelled'),'ameaças'),
  ec('eco_rescue_ants','Ninguém fica para trás','Resiliência e defesa','Resgate 5 formigas isoladas por desmoronamentos',5,metric('rescued'),'formigas','reconstrucao'),
  ec('eco_drought','Depois da seca','Resiliência e defesa','Atravesse um período de seca com fungo vivo ao final',1,metric('droughtSurvived'),'seca','seca'),
  ec('eco_aphid_control','Equilíbrio natural','Ecossistema','Controle uma infestação com ajuda de joaninhas',1,metric('aphidControlled'),'infestação','controlebiologico'),
  ec('eco_ladybugs','Guardiãs do jardim','Ecossistema','Tenha três joaninhas visitantes ao mesmo tempo',3,metric('ladyPeak'),'joaninhas','controlebiologico'),
  ec('eco_biodiversity','Jardim biodiverso','Ecossistema','Mantenha três tipos de plantas com folhas saudáveis',3,()=>new Set(plants.filter(p=>p.grow>=.65&&p.leaves.length&&p.leaves.reduce((n,L)=>n+L.hp,0)/p.leaves.length>=.75&&!(p.aphids||[]).some(n=>n>0)).map(p=>p.kind)).size,'tipos'),
  ec('eco_aphid5','Sem pesticidas','Ecossistema','Supere cinco infestações por controle biológico',5,metric('aphidControlled'),'infestações'),
  ec('eco_hopper_repel','Defesa sem combate','Resiliência e defesa','Afaste 3 grilos ou gafanhotos sem derrotá-los',3,metric('hopperRepelled'),'insetos','saltadores'),
  ec('eco_hopper_grip','Força em conjunto','Resiliência e defesa','Derrube um inseto de uma planta com ajuda das operárias',1,metric('hopperFalls'),'captura','defesa_cooperativa'),
  ec('eco_hopper_defeat','União das guerreiras','Resiliência e defesa','Derrote 3 grilos ou gafanhotos com a ajuda dos soldados',3,metric('hopperDefeated'),'insetos','defesa_cooperativa'),
  ec('eco_fragment20','Nada se desperdiça','Coleta e exploração','Entregue 20 fragmentos de insetos ao jardim de fungos',20,metric('fragmentDelivered'),'fragmentos','reciclagem_fragmentos'),
  ec('eco_seed3','Sementes viajantes','Coleta e exploração','Entregue 3 sementes ao jardim de fungos',3,metric('seedDelivered'),'sementes','sementes_sabia'),
  ec('eco_lady_attract','Jardim acolhedor','Ecossistema','Prepare 3 visitas usando Atrair joaninhas',3,metric('ladyAttractions'),'preparações','asas_joaninha'),
  ec('eco_aphids30','Pequenas protetoras','Ecossistema','Acompanhe o consumo de 30 pulgões pelas joaninhas',30,metric('aphidsEaten'),'pulgões','controlebiologico'),
  ec('eco_butterfly_colors','Jardim de muitas cores','Ecossistema','Receba borboletas de 4 cores diferentes',4,()=>Array.from({length:6},(_,i)=>i).filter(i=>(achievementMetric('butterflyColors')&(1<<i))!==0).length,'cores','borboletas'),
  ec('caste_hitch','Uma pequena carona','Ecossistema','Registre uma carona de operária mínima',1,metric('leafHitchhikes'),'caronas','carona_folha'),
  ec('caste_guard','Guardiãs da trilha','Ecossistema','Registre dez turnos de sentinela',10,metric('sentinelVisits'),'turnos','sentinelas'),
  ec('caste_sap','Água nas folhas','Ecossistema','Registre dez episódios de hidratação durante o corte',10,metric('sapDrinks'),'episódios','seiva_vegetal'),
  ec('caste_process','Força coletiva','Ecossistema','Processe vinte porções vegetais no jardim',20,metric('leafProcessed'),'porções','processamento_folhas'),
  ec('caste_rest','Descanso merecido','Ecossistema','Registre cinco visitas a áreas de repouso',5,metric('restVisits'),'visitas','repouso_operarias'),
  ec('royal_first_egg','O início de um reino','Ecossistema','Registre uma nova postura da rainha',1,metric('royalEggs'),'ovos','rainha_postura'),
  ec('royal_court','Corte real','Ecossistema','Complete cinco visitas de cuidado à rainha',5,metric('royalCareVisits'),'visitas','corte_real'),
  ec('royal_rescue','Protejam sua majestade','Ecossistema','Conclua uma migração emergencial da rainha',1,metric('royalRescues'),'resgates','rainha_abrigo'),
  ec('royal_comfort','Lar de uma rainha','Ecossistema','Mantenha a rainha em ambiente adequado por dez dias',10*DAY,()=>colony.royalComfortTime||0,'segundos','rainha_abrigo'),
  ec('royal_nutrition','Rainha bem nutrida','Ecossistema','Mantenha a nutrição adequada por cinco dias',5*DAY,()=>colony.royalFedTime||0,'segundos','corte_real'),
  ec('eco_butterfly_hatch','Pequeno começo','Ecossistema','Presencie a eclosão de um ovo de borboleta',1,metric('butterflyHatches'),'ovos','borboleta_ovo'),
  ec('eco_butterfly_pupa','Metamorfose','Ecossistema','Presencie a formação de uma crisálida',1,metric('butterflyPupae'),'crisálidas','borboleta_pupa'),
  ec('eco_butterfly_birth','Primeiro voo','Ecossistema','Receba uma borboleta nascida no terreno',1,metric('butterflyBorn'),'nascimentos','borboleta_adulta'),
  ec('eco_butterfly_garden','Jardim das borboletas','Ecossistema','Receba cinco borboletas nascidas no terreno',5,metric('butterflyBorn'),'nascimentos','borboleta_adulta'),
  ec('eco_butterfly_pollination','Jardim florescente','Ecossistema','Registre dez visitas polinizadoras',10,metric('butterflyPollination'),'visitas','borboletas'),
  ec('eco_butterfly_cycle','Tudo se transforma','Ecossistema','Acompanhe o fim natural de 3 ciclos de vida de borboletas',3,metric('butterflyCycles'),'ciclos','borboletas'),
  ec('eco_plant5','Mãos verdes','Ecossistema','Plante 5 mudas usando a ferramenta Plantar',5,metric('plantsPlanted'),'mudas'),
  ec('eco_sprouts3','O jardim se renova','Ecossistema','Observe 3 germinações espontâneas no terreno',3,metric('sprouts'),'mudas','dispersao'),
  ec('eco_year','Quatro estações','Ecossistema','Complete um ciclo de 24 dias de jogo',YEAR_DAYS*DAY,()=>colony.time,'s','estacoes'),
  ec('eco_diary20','Olhos de naturalista','Ecossistema','Desbloqueie 20 descobertas no diário',20,()=>new Set(colony.found||[]).size,'descobertas')
);
for(const [id,seconds] of [['eco_garden_stable',DAY],['eco_year',YEAR_DAYS*DAY]]){
  const g=GOALS.find(g=>g.id===id);
  g.prog=()=>{const elapsed=id==='eco_year'?colony.time:achievementMetric('gardenStableBest');return `${Math.floor(Math.min(1,elapsed/seconds)*100)}% · ${Math.min(seconds/DAY,elapsed/DAY).toFixed(1)}/${seconds/DAY} dia(s)`;};
}

Object.assign(FACTS,{
  autolimpeza:{cat:'Comportamento',t:'Antenas sempre limpas',d:'Formigas limpam antenas e outras partes do corpo. A higiene ajuda a manter as estruturas sensoriais livres de partículas.'},
  higiene_coletiva:{cat:'Comportamento',t:'Higiene coletiva',d:'A limpeza entre companheiras é chamada alolimpeza. Pode ajudar a remover partículas e agentes infecciosos. No jogo, melhora o indicador individual de higiene.'},
  trofalaxia:{cat:'Comportamento',t:'Alimento compartilhado',d:'A trofalaxia é a troca de líquidos entre indivíduos em muitas espécies de formigas. Aqui é representada como uma redistribuição simplificada de nutrição e hidratação, não como criação de alimento.'},
  necroforese:{cat:'Comportamento',t:'O último cuidado',d:'A necroforese é o transporte de indivíduos mortos para longe das áreas de convivência. No simulador, algumas operárias levam corpos até as lixeiras.'},
  manutencao_trilhas:{cat:'Comportamento',t:'Trilhas bem cuidadas',d:'Cortadeiras podem retirar pequenos obstáculos dos caminhos de coleta. Trilhas livres facilitam o movimento coletivo.'},
  transporte_cooperativo:{cat:'Comportamento',t:'Uma carga, várias formigas',d:'Cortadeiras podem cooperar em etapas de preparação e transporte do material vegetal. O jogo representa isso por uma transferência de carga entre operárias.'},
  cuidados_nascimento:{cat:'Comportamento',t:'Primeiros cuidados',d:'Operárias cuidam das crias e podem auxiliar a emergência das adultas. No jogo, babás próximas podem limpar as formigas recém-nascidas.'},
  comunicacao_antenas:{cat:'Comportamento',t:'Conversas de antenas',d:'Antenas detectam sinais químicos e táteis. No simulador, encontros próximos permitem compartilhar memórias de alimento e perigo.'},
  inspecao_fungo:{cat:'Cultivo',t:'Inspeção do jardim',d:'As jardineiras cuidam do fungo simbionte. Pausas de inspeção representam o trabalho delicado de manutenção do jardim.'},
  experiencia_individual:{cat:'Comportamento',t:'Aprendendo com a prática',d:'Experiência e idade podem influenciar tarefas. O simulador usa uma pontuação individual de experiência, que favorece atividades praticadas sem substituir prioridades coletivas.'}
});
GOALS.push(
  ec('social_groom','Antenas impecáveis','Vida social','Complete 5 episódios de autolimpeza',5,metric('selfGrooming'),'cuidados','autolimpeza'),
  ec('social_mutual','Cuidando umas das outras','Vida social','Complete 5 encontros de higiene coletiva',5,metric('mutualGrooming'),'encontros','higiene_coletiva'),
  ec('social_share','Uma colônia que compartilha','Vida social','Complete 5 trocas de alimento',5,metric('foodSharing'),'trocas','trofalaxia'),
  ec('social_body','Respeito ao ciclo da vida','Vida social','Transporte 3 corpos até a lixeira',3,metric('bodiesRemoved'),'corpos','necroforese'),
  ec('social_trail','Pequenas faxineiras','Vida social','Retire 3 pequenos resíduos das trilhas',3,metric('trailCleanups'),'resíduos','manutencao_trilhas'),
  ec('social_relay','De mandíbula em mandíbula','Vida social','Complete 3 transferências de folhas entre operárias',3,metric('leafRelays'),'cargas','transporte_cooperativo'),
  ec('social_birth','Boas-vindas à colônia','Vida social','Complete 3 cuidados com recém-nascidas',3,metric('assistedBirths'),'cuidados','cuidados_nascimento'),
  ec('social_signal','Rede de informações','Vida social','Complete 10 encontros de comunicação',10,metric('antennaMeetings'),'encontros','comunicacao_antenas'),
  ec('social_inspect','Jardineiras observadoras','Vida social','Complete 5 inspeções do jardim',5,metric('gardenInspections'),'inspeções','inspecao_fungo'),
  ec('social_experience','Mestras do ofício','Vida social','Alcance experiência 20 em 5 especializações individuais',5,metric('experiencedWorkers'),'especializações','experiencia_individual')
);

Object.assign(FACTS,{
  cuidado_corte:{cat:'Comportamento',t:'Pequenas cortadeiras',d:'As cortadeiras recortam material vegetal com as mandíbulas e o transportam ao ninho. No jogo, você pode ajudar sem multiplicar o alimento.'},
  cuidado_cria:{cat:'Comportamento',t:'Cuidando das próximas gerações',d:'Na natureza: a fundadora e as operárias higienizam e protegem a cria; larvas recebem alimento. No simulador: os minigames são opcionais, melhoram a saúde e dão um pequeno avanço, sem eliminar estágios nem criar alimento.'},
  cuidado_limpeza:{cat:'Arquitetura',t:'Organização dos resíduos',d:'As saúvas separam resíduos do jardim e da cria. No simulador, o cuidado manual encaminha resíduos reais a uma lixeira disponível.'},
  cuidado_substrato:{cat:'Cultivo',t:'Preparando o alimento do fungo',d:'Jardineiras fragmentam e preparam material vegetal para o fungo simbionte. A ajuda manual acelera moderadamente um lote existente.'}
});
const manualBitCount=v=>{let n=0;for(let i=0;i<6;i++)n+=Number((v&(1<<i))!==0);return n;};
GOALS.push(
  ec('manual_first','Pequena ajuda','Cuidados com a colônia','Conclua o primeiro cuidado manual',1,metric('manualCare'),'cuidado'),
  ec('manual_cut10','Mãos de cortadeira','Cuidados com a colônia','Recorte 10 folhas ou pétalas',10,metric('manualCuts'),'cortes','cuidado_corte'),
  ec('manual_colors','Arco-íris vegetal','Cuidados com a colônia','Recorte material vegetal de 4 grupos de cores',4,()=>manualBitCount(achievementMetric('manualColors')),'cores'),
  ec('manual_brood10','Cuidando do futuro','Cuidados com a colônia','Conclua 10 cuidados com as crias',10,metric('manualBrood'),'cuidados','cuidado_cria'),
  ec('manual_clean5','Lar bem cuidado','Cuidados com a colônia','Limpe 5 unidades de resíduos da colônia',5,metric('manualClean'),'unidades','cuidado_limpeza'),
  ec('manual_garden10','Cultivando a vida','Cuidados com a colônia','Ajude a preparar 10 lotes de substrato',10,metric('manualGarden'),'lotes','cuidado_substrato'),
  ec('manual_all','Parte da colônia','Cuidados com a colônia','Experimente os quatro tipos de cuidado',4,()=>manualBitCount(achievementMetric('manualKinds')&15),'atividades')
);

FACTS.cuidado_agua={cat:'Arquitetura',t:'Protegendo o ninho da água',d:'Câmaras profundas podem acumular água durante chuvas. Formigueiros possuem diferentes estratégias para reduzir alagamentos; neste jogo, o cuidado manual representa a remoção de água em pequenas porções, sem modificar os túneis.'};
GOALS.push(ec('manual_water','Caminho seco','Cuidados com a colônia','Ajude a retirar água acumulada pela primeira vez',1,metric('manualDrainSessions'),'cuidado','cuidado_agua'),ec('manual_water5','Mestre das gotinhas','Cuidados com a colônia','Realize 5 sessões de drenagem',5,metric('manualDrainSessions'),'sessões'));

FACTS.cuidado_purificacao={cat:'Cultivo',t:'Protegendo o fungo simbionte',d:'Na natureza, jardineiras removem material contaminado. No jogo, combinar fragmentos do jardim representa esse cuidado e reduz a infecção existente; não cria alimento nem exige folhas novas.'};
FACTS.cuidado_hidratacao={cat:'Arquitetura',t:'Umidade dentro do ninho',d:'O solo e o microclima das câmaras influenciam a umidade do jardim. No simulador, transportar gotas até o solo seco representa uma ajuda manual limitada à hidratação subterrânea, mesmo sem exploração externa.'};
GOALS.push(ec('manual_purify','Jardim protegido','Cuidados com a colônia','Conclua um cuidado de purificação',1,metric('manualPurification'),'cuidado','cuidado_purificacao'),ec('manual_hydrate','Umidade equilibrada','Cuidados com a colônia','Ajude a hidratar o solo interno',1,metric('manualHydration'),'cuidado','cuidado_hidratacao'));

FACTS.microclima_ninho={cat:'Arquitetura',t:'O microclima das câmaras',d:'A profundidade reduz a variação térmica do solo. Estudos de cortadeiras descrevem a transferência de crias e fungo para condições favoráveis. No jogo, a temperatura usa um modelo simplificado e a transferência das crias depende de câmaras secas e conectadas; os valores não são medições reais.'};
FACTS.cuidado_higiene={cat:'Comportamento',t:'Cuidando da higiene das operárias',d:'As formigas limpam o próprio corpo e podem limpar companheiras. O minigame representa esse comportamento, com um pequeno benefício individual e sem gerar alimento ou curar doenças automaticamente.'};
GOALS.push(ec('winter_brood_move','Abrigo para a próxima geração','Cuidados com a colônia','Transfira uma cria para um berçário termicamente mais favorável',1,metric('thermalBroodMoves'),'cria','microclima_ninho'),ec('manual_groom','Pequeno cuidado','Cuidados com a colônia','Ajude na higiene de uma operária',1,metric('manualGroom'),'cuidado','cuidado_higiene'));

FACTS.cuidado_rainha={cat:'Comportamento',t:'Cuidado com a rainha',d:'As operárias alimentam e limpam a rainha. No simulador, ajudar na limpeza da câmara e na higiene da rainha é uma atividade opcional que melhora seu bem-estar. A colônia continua se desenvolvendo sem intervenção manual.'};
GOALS.push(ec('manual_royal_first','Cuidado real','Cuidados com a colônia','Ajude a cuidar da rainha pela primeira vez',1,metric('manualRoyalCare'),'cuidado','cuidado_rainha'),ec('manual_royal_five','Mãos cuidadosas','Cuidados com a colônia','Conclua cinco cuidados com a rainha',5,metric('manualRoyalCare'),'cuidados'));

// Contexto educativo: tempos e auxílios são regras do jogo, não afirmações biológicas.
FACTS.tempo_simulador={cat:'Ciclo de vida',t:'O tempo de uma colônia',d:'Na natureza, fundação e crescimento levam semanas, meses e anos. No simulador, um dia equivale a três minutos na velocidade normal. A primeira postura é planejada para o primeiro dia de jogo. Em condições favoráveis, a primeira operária emerge cerca de dois a três minutos após a postura; isso não corresponde a dias biológicos. Alimento, umidade e abrigo continuam importantes. O modo contínuo oferece um auxílio limitado se todas as operárias forem perdidas; isso é uma adaptação do jogo, não uma recuperação natural garantida.'};

FACTS.exploracao_sementes={cat:'Exploração',t:'Sementes raras',d:'Na natureza, formigas podem transportar sementes e participar da dispersão vegetal. No jogo, as sementes raras são recompensas fictícias de exploração e melhoram capacidades da colônia dentro de limites.'};
FACTS.exploracao_tabuleiro={cat:'Exploração',t:'Mapeando o subsolo',d:'A busca em tabuleiro é uma mecânica lúdica: cada casa vizinha revela um trecho do caminho e pode conter uma semente. A exploradora recupera movimentos ao descansar, e suas descobertas ficam registradas.'};
