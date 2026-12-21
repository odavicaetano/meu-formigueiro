'use strict';
// ============================================================
//  CONTEÚDO: curiosidades (adaptadas das referências) e objetivos
// ============================================================
const FACTS = {
  fundacao: { t: 'Toda colônia começa com uma rainha', d: 'Após a revoada, a rainha perde as asas e cava um abrigo. Ela cultiva o fungo que trouxe do ninho de origem. Na espécie Atta sexdens, os primeiros ovos surgem por volta do quinto dia. No jogo, podem surgir já no primeiro dia.' },
  ciclo: { t: 'Ovo, larva, pupa, operária', d: 'A formiga passa por quatro fases. Na natureza, um exemplo para saúvas é de 25 dias no ovo, 22 como larva e 10 como pupa. A primeira operária adulta pode surgir cerca de 62 dias após a fundação do ninho. No jogo, em boas condições, o ciclo leva de 2 a 3 minutos após a postura.' },
  agricultoras: { t: 'Formigas agricultoras', d: 'As saúvas cultivam fungos em pedaços de plantas. O fungo alimenta a colônia. As adultas também podem beber líquidos das plantas. No jogo, o alimento vem do jardim e das reservas da rainha.' },
  trilha: { t: 'Trilhas de cheiro', d: 'As formigas deixam uma substância chamada feromônio pelo caminho. Quanto mais elas passam, mais forte fica o cheiro que guia as outras.' },
  chuva: { t: 'A chuva apaga a trilha', d: 'A chuva pode apagar o cheiro da trilha. Quando o solo seca, as cortadeiras marcam o caminho de novo.' },
  alarme: { t: 'Cheiro de alarme', d: 'As formigas usam sinais químicos para chamar as defensoras. No jogo, com a exploração em zero, a defesa interna continua. Para atacar fora do ninho, as formigas precisam da sua ordem.' },
  odor: { t: 'Cada colônia tem o seu perfume', d: 'Cada colônia tem um cheiro próprio. As operárias usam esse cheiro para reconhecer as companheiras. O cheiro da rainha também estimula o cuidado com ela.' },
  castas: { t: 'Tamanhos e tarefas', d: 'As operárias menores cuidam do jardim e das crias. As médias cortam e levam folhas. As maiores, chamadas de soldados, defendem o ninho.' },
  soldado: { t: 'Os soldados', d: 'Os soldados surgem quando a colônia já cresceu. No jogo, essa fase chega mais cedo.' },
  larvas: { t: 'Câmaras com funções', d: 'Na natureza, as crias podem ficar perto do jardim. No início, a rainha cuida delas e pode oferecer ovos nutritivos. Depois, as operárias assumem o cuidado. No jogo, berçário, jardim e câmara real são áreas separadas.' },
  lixo: { t: 'Lixeiras subterrâneas', d: 'As operárias levam os restos do jardim para a lixeira ou para fora do ninho. Isso ajuda a evitar doenças.' },
  murundum: { t: 'O murundum', d: 'A terra que sai dos túneis forma um monte ao redor das entradas. Esse monte se chama murundum e pode chegar a dois metros de altura.' },
  profundidade: { t: 'Cidades subterrâneas', d: 'Um ninho de saúvas pode ter centenas de câmaras e alcançar até oito metros de profundidade. Os túneis ajudam o ar a circular.' },
  umidade: { t: 'Fungo gosta de umidade', d: 'Nas câmaras fundas, a temperatura e a umidade variam menos. Isso ajuda o fungo a crescer.' },
  rainha: { t: 'Uma rainha longeva', d: 'Uma rainha pode viver de 15 a 20 anos e pôr ovos ao longo da vida. Uma colônia adulta pode ter milhões de formigas.' },
  correicao: { t: 'Formigas-de-correição', d: 'Formigas-de-correição caçam em grupo. Elas podem invadir ninhos de saúvas e levar as crias.' },
  passaro: { t: 'Predadores do céu', d: 'Muitos pássaros comem insetos. Na revoada, eles capturam grande quantidade de içás.' },
  revoada: { t: 'A revoada nupcial', d: 'Quando chegam as chuvas, as fêmeas aladas, chamadas içás, voam e se acasalam com os machos, os bitus. Os machos morrem pouco depois. Cada içá que sobrevive pode iniciar outra colônia.' },
  solo: { t: 'Engenheiras do solo', d: 'As cortadeiras podem prejudicar plantações. Elas também ajudam o ar a circular no solo e devolvem nutrientes à terra.' },
  especies: { t: 'Formigas por todo lado', d: 'Já foram descritas mais de 12 mil espécies de formigas. Elas vivem em quase todos os ambientes, exceto nas regiões polares.' },
  ambar: { t: 'Um fóssil em âmbar', d: 'As formigas já viviam no período Cretáceo, junto com os dinossauros. Muitos fósseis ficaram presos no âmbar, uma resina que endureceu.' },
  fossil: { t: 'A formiga "de Marte"', d: 'Na Amazônia, pesquisadores descobriram uma formiga de uma linhagem muito antiga. Seu nome, Martialis heureka, lembra a frase “Achei a formiga de Marte”.' },
  ornitocoria: { t: 'Aves que plantam florestas', d: 'Sabiás e bem-te-vis comem frutos e espalham sementes longe da planta de origem. O transporte de sementes pelas aves se chama ornitocoria.' },
  restos: { t: 'Nada se perde', d: 'Algumas formigas usam restos orgânicos para cultivar fungos. As saúvas usam principalmente plantas frescas. No jogo, elas também podem aproveitar restos de insetos.' },
  semente: { t: 'Uma semente enterrada', d: 'As cortadeiras escolhem partes de plantas para cultivar o fungo. No jogo, elas podem recolher folhas, pétalas, frutos e algumas sementes.' },
  osso: { t: 'Um osso antigo', d: 'Quem estuda formigas é chamado de mirmecólogo. Esses pesquisadores escavam os ninhos com cuidado para conhecer as câmaras e os túneis.' },
  concha: { t: 'Uma concha no solo', d: 'Algumas formigas cultivam fungos em praias e restingas. Elas fazem ninhos rasos na areia, com uma só entrada.' },
  // ---- ecossistema ----
  estacoes: { t: 'Estações no Sudeste', d: 'No Sudeste do Brasil, o verão é quente e chuvoso. O inverno é mais ameno e seco. As revoadas costumam ocorrer no início das chuvas.', cat: 'Ecossistema e estações' },
  minhoca: { t: 'Minhocas e a qualidade do solo', d: 'As minhocas abrem canais e misturam restos de plantas à terra. Isso deixa o solo mais arejado e fértil. Elas não caçam formigas. No jogo, as defensoras reagem se uma minhoca entra na câmara.', cat: 'Ecossistema e estações' },
  grilo: { t: 'Grilos e a comunicação por som', d: 'Os grilos cantam ao esfregar as asas. As saúvas esfregam partes do abdômen e produzem vibrações. Esse processo se chama estridulação e pode ajudar uma operária presa a pedir ajuda.', cat: 'Ecossistema e estações' },
  formigaleao: { t: 'A armadilha da formiga-leão', d: 'A larva da formiga-leão cava um funil e espera no fundo. Ela captura os insetos que escorregam. No jogo, as formigas aprendem a desviar do local.', cat: 'Ecossistema e estações' },
  aranhalobo: {t:'Aranha-de-teia-dourada',d:'A aranha Trichonephila clavipes faz grandes teias de seda amarelada. No jogo, a maior delas é rara. As formigas precisam se defender em grupo.',cat:'Ecossistema e estações'},
  aranha: { t: 'Aranhas perto das trilhas', d: 'Algumas aranhas caçam formigas isoladas perto das plantas. Andar em grupo e ter defensoras por perto reduz o risco.', cat: 'Ecossistema e estações' },
  forideos: { t: 'Moscas parasitoides', d: 'Moscas chamadas forídeos põem ovos no corpo das cortadeiras. Algumas operárias param de cortar e voltam ao ninho. Outras, bem pequenas, viajam sobre as folhas e protegem as carregadoras.', cat: 'Ecossistema e estações' },
  fungo_parasita: { t: 'Limpeza do jardim contaminado', d: 'Fungos do gênero Escovopsis podem atacar o jardim. As jardineiras limpam o cultivo e retiram as partes afetadas. Em algumas espécies, microrganismos também ajudam na defesa.', cat: 'Ecossistema e estações' },
  dispersao: { t: 'Sementes que viajam', d: 'O vento leva sementes leves. Aves e formigas também carregam sementes. Assim, novas plantas brotam em outros lugares.', cat: 'Ecossistema e estações' },
  decomposicao: { t: 'Nada se perde', d: 'Fungos, bactérias e pequenos animais decompõem galhos, folhas e restos de animais. Os nutrientes voltam ao solo e ajudam outras plantas a crescer.', cat: 'Ecossistema e estações' },
  pulgoes: { t: 'Pulgões nos brotos', d: 'Pulgões sugam a seiva e podem enfraquecer os brotos. Algumas formigas protegem os pulgões para recolher o líquido doce que eles liberam. As saúvas do jogo usam folhas para cultivar fungos.', cat: 'Ecossistema e estações' },
  controlebiologico: { t: 'Joaninhas e controle biológico', d: 'Muitas joaninhas comem pulgões desde a fase de larva. Flores oferecem alimento e abrigo. No jogo, preparar uma planta com pulgões aumenta a chance de receber joaninhas. Elas podem demorar a chegar.', cat: 'Ecossistema e estações' },
  saltadores: {t:'Saltos entre folhas',d:'Grilos e gafanhotos saltam com as pernas de trás. Muitos adultos também voam. No jogo, eles usam saltos e voos curtos para chegar às plantas.',cat:'Ecossistema e estações'},
  defesa_cooperativa: {t:'Defesa em equipe',d:'Saúvas de vários tamanhos defendem o ninho juntas. No jogo, as coletoras podem segurar um inseto até os soldados chegarem.',cat:'Ecossistema e estações'},
  repouso_operarias: {t:'Descanso em turnos',d:'As formigas se revezam no descanso. Assim, parte da colônia fica ativa.',cat:'Vida da colônia'},
  carona_folha: {t:'Uma pequena carona',d:'Algumas operárias pequenas do gênero Atta pegam carona nas folhas. Elas ajudam a afastar moscas que atacam as cortadeiras.',cat:'Vida da colônia'},
  sentinelas: {t:'Sentinelas do olheiro',d:'Os soldados vigiam as entradas e percorrem as trilhas. Eles percebem sinais químicos e vibrações.',cat:'Vida da colônia'},
  processamento_folhas: {t:'Uma força coletiva',d:'As operárias preparam pedaços de plantas. As jardineiras usam esses pedaços para cultivar o fungo.',cat:'Vida da colônia'},
  seiva_vegetal: {t:'Água nas folhas',d:'As cortadeiras podem beber líquidos das plantas durante o corte. O fungo e a umidade também ajudam na hidratação.',cat:'Vida da colônia'},
  corte_real: {t:'Corte real',d:'As operárias alimentam e limpam a rainha. Também recolhem os ovos que ela põe.',cat:'Vida da colônia'},
  rainha_postura: {t:'Uma nova geração',d:'Dos ovos saem larvas. Elas viram pupas antes de se tornarem formigas adultas.',cat:'Vida da colônia'},
  rainha_abrigo: {t:'Abrigo real',d:'A rainha costuma ficar na mesma câmara. Se as condições pioram, ela pode mudar de lugar.',cat:'Vida da colônia'},
  borboleta_ovo: {t:'Pequeno começo',d:'Borboletas põem ovos nas plantas que vão alimentar as lagartas.',cat:'Ecossistema e estações'},
  borboleta_lagarta: {t:'Uma lagarta faminta',d:'A lagarta come plantas e troca de pele ao crescer. No jogo, ela disputa folhas com as saúvas.',cat:'Ecossistema e estações'},
  borboleta_pupa: {t:'Metamorfose silenciosa',d:'Dentro da crisálida, a lagarta se transforma em borboleta. Durante essa fase, ela fica sem comer.',cat:'Ecossistema e estações'},
  borboleta_adulta: {t:'Primeiro voo',d:'Ao sair da crisálida, a borboleta abre as asas antes de voar. Algumas espécies visitam flores e ajudam na polinização.',cat:'Ecossistema e estações'},
  borboletas: {t:'Asas coloridas',d:'As cores vêm dos pigmentos e das escamas das asas. Algumas borboletas buscam néctar nas flores. No jogo, elas completam seu ciclo sem ameaçar a colônia.',cat:'Ecossistema e estações'},
  asas_joaninha: {t:'Asas escondidas',d:'Joaninhas são besouros. Uma cobertura rígida, formada pelos élitros, protege as asas finas. As asas se abrem no voo e se dobram no pouso.',cat:'Ecossistema e estações'},
  reciclagem_fragmentos: {t:'Pequenos pedaços, grandes recursos',d:'Restos de animais devolvem nutrientes ao solo. No jogo, as formigas retiram pedaços de insetos e usam esse material no jardim. Essa coleta é uma adaptação do jogo.',cat:'Ecossistema e estações'},
  sementes_sabia: {t:'Uma escolha para cada semente',d:'Aves que comem frutos espalham sementes. No jogo, a semente deixada pelo sabiá pode brotar. As operárias também podem levá-la ao jardim.',cat:'Ecossistema e estações'},
  relacoes: { t: 'Uma rede de relações', d: 'Joaninhas comem pulgões. Aves espalham sementes. Minhocas arejam a terra. Formigas reciclam folhas. Todas ajudam a transformar o ambiente.', cat: 'Ecossistema e estações' },
  tempestade: { t: 'Pressa antes da tempestade', d: 'Pesquisadores observaram que as cortadeiras aceleram o corte e o transporte de folhas antes de uma tempestade.', cat: 'Ecossistema e estações' },
  trilhas: { t: 'Manutenção das trilhas', d: 'Algumas operárias retiram galhos e pedras das trilhas. O caminho livre ajuda as outras a transportar folhas mais rápido.', cat: 'Ecossistema e estações' },
  seca: { t: 'Tempos de seca', d: 'Na seca, as plantas crescem menos e o jardim perde umidade. As câmaras mais fundas conservam melhor a umidade.', cat: 'Ecossistema e estações' },
  reconstrucao: { t: 'Reconstruindo o ninho', d: 'A chuva forte pode derrubar partes dos túneis. As formigas voltam a cavar e abrem desvios até encontrar as companheiras isoladas.', cat: 'Ecossistema e estações' },
};

// Descobertas de observação prolongada; dias são marcos do jogo, não idades biológicas.
const DIARY_MILESTONES = [
  {
    "id": "antenas",
    "day": 2,
    "cat": "Anatomia",
    "t": "Antenas que leem o mundo",
    "d": "Com as antenas, as formigas percebem cheiros, umidade e toques. Isso ajuda a reconhecer companheiras e encontrar caminhos."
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
    "d": "As formigas têm um esqueleto por fora do corpo. Ele se chama exoesqueleto, contém quitina e protege os órgãos."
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
    "d": "As mandíbulas cortam, carregam, cavam e ajudam na defesa. A forma depende da espécie e da tarefa."
  },
  {
    "id": "peciolo",
    "day": 7,
    "cat": "Anatomia",
    "t": "A cintura da formiga",
    "d": "O pecíolo liga o centro do corpo ao gáster, a parte de trás. Essa ligação ajuda a formiga a se mover."
  },
  {
    "id": "olhos",
    "day": 8,
    "cat": "Anatomia",
    "t": "Olhos compostos",
    "d": "Em muitas formigas, o olho reúne várias unidades que captam luz. Algumas espécies subterrâneas têm olhos bem pequenos."
  },
  {
    "id": "gaster",
    "day": 9,
    "cat": "Anatomia",
    "t": "O gáster",
    "d": "A parte de trás do corpo abriga órgãos da digestão e da reprodução. Nas rainhas, ela pode ser bem maior."
  },
  {
    "id": "eusocial",
    "day": 10,
    "cat": "Vida em colônia",
    "t": "Uma sociedade de gerações",
    "d": "Várias gerações vivem juntas. As formigas dividem as tarefas de reprodução e o cuidado das crias. Esse modo de vida se chama eussocialidade."
  },
  {
    "id": "superorganismo",
    "day": 12,
    "cat": "Vida em colônia",
    "t": "Um superorganismo",
    "d": "Milhares de formigas podem dividir as tarefas de uma única colônia."
  },
  {
    "id": "cooperacao",
    "day": 14,
    "cat": "Vida em colônia",
    "t": "Trabalho sem chefe",
    "d": "Cada formiga reage ao que acontece por perto. Assim, elas dividem o trabalho sem receber ordens da rainha."
  },
  {
    "id": "higiene",
    "day": 16,
    "cat": "Vida em colônia",
    "t": "Limpeza coletiva",
    "d": "As formigas limpam o próprio corpo e o das companheiras. A limpeza retira partículas e pode ajudar a evitar doenças."
  },
  {
    "id": "ninho_odor",
    "day": 18,
    "cat": "Vida em colônia",
    "t": "Uma assinatura química",
    "d": "O corpo das formigas tem substâncias chamadas hidrocarbonetos. Elas ajudam a reconhecer as companheiras do mesmo ninho."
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
    "d": "O fungo produz estruturas chamadas gongilídios. As formigas se alimentam delas."
  },
  {
    "id": "muda_fungo",
    "day": 24,
    "cat": "Agricultura",
    "t": "A primeira muda do jardim",
    "d": "A futura rainha leva um pouco do fungo do seu ninho para começar o novo jardim."
  },
  {
    "id": "selecao_folhas",
    "day": 26,
    "cat": "Agricultura",
    "t": "Nem toda folha serve",
    "d": "As cortadeiras aprendem a evitar plantas que fazem mal ao fungo. Até o material descartado pode ajudar nessa escolha."
  },
  {
    "id": "compostagem",
    "day": 28,
    "cat": "Agricultura",
    "t": "Uma horta em miniatura",
    "d": "As operárias preparam pedaços de plantas e os levam ao jardim. Ali, o fungo transforma parte dos nutrientes."
  },
  {
    "id": "escovopsis",
    "day": 30,
    "cat": "Agricultura",
    "t": "Um inimigo microscópico",
    "d": "Fungos do gênero Escovopsis podem atacar o jardim e reduzir a produção de alimento."
  },
  {
    "id": "bacterias",
    "day": 33,
    "cat": "Agricultura",
    "t": "Aliados invisíveis",
    "d": "Em algumas espécies, bactérias ajudam a proteger o jardim de outros microrganismos."
  },
  {
    "id": "simbiose",
    "day": 36,
    "cat": "Agricultura",
    "t": "Uma parceria antiga",
    "d": "As formigas cultivam fungos há milhões de anos. Nas saúvas, o fungo e as formigas dependem um do outro."
  },
  {
    "id": "lixo_externo",
    "day": 39,
    "cat": "Arquitetura",
    "t": "Lixeiras do lado de fora",
    "d": "Algumas cortadeiras enterram os resíduos. Outras espécies deixam o material fora do ninho."
  },
  {
    "id": "microclima",
    "day": 42,
    "cat": "Arquitetura",
    "t": "Um clima dentro da terra",
    "d": "A forma e a profundidade das câmaras ajudam a manter a temperatura e a umidade estáveis."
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
    "d": "Ao cavar e transportar matéria orgânica, as formigas espalham nutrientes pelo solo."
  },
  {
    "id": "hospedes",
    "day": 51,
    "cat": "Ecologia",
    "t": "Vizinhos subterrâneos",
    "d": "Ácaros e besouros também podem viver em ninhos de formigas que cultivam fungos."
  },
  {
    "id": "predacao",
    "day": 54,
    "cat": "Ecologia",
    "t": "Parte da cadeia alimentar",
    "d": "Aves, aracnídeos e anfíbios comem formigas. A colônia também interage com plantas e microrganismos."
  },
  {
    "id": "atta",
    "day": 57,
    "cat": "Diversidade",
    "t": "O gênero Atta",
    "d": "As saúvas são formigas do gênero Atta. Elas constroem grandes ninhos e abrem trilhas até as plantas."
  },
  {
    "id": "acromyrmex",
    "day": 60,
    "cat": "Diversidade",
    "t": "As quenquéns",
    "d": "As quenquéns são cortadeiras do gênero Acromyrmex. São parentes das saúvas, com diferenças no corpo e nos ninhos."
  },
  {
    "id": "machos",
    "day": 64,
    "cat": "Ciclo de vida",
    "t": "O papel dos machos",
    "d": "Os machos com asas participam da reprodução. As operárias adultas mantêm sua casta ao longo da vida."
  },
  {
    "id": "reservas",
    "day": 68,
    "cat": "Ciclo de vida",
    "t": "Reservas da fundadora",
    "d": "A rainha usa as reservas do corpo e pode pôr ovos nutritivos para as crias. No jogo, ela gasta parte dessas reservas para pôr ovos, alimentar as crias e cuidar do jardim."
  },
  {
    "id": "pupa",
    "day": 72,
    "cat": "Ciclo de vida",
    "t": "A transformação silenciosa",
    "d": "Na fase de pupa, o corpo da larva se transforma no de uma formiga adulta."
  },
  {
    "id": "adulto",
    "day": 76,
    "cat": "Ciclo de vida",
    "t": "O tamanho não muda",
    "d": "O tamanho de uma formiga é definido durante seu desenvolvimento. Na fase adulta, ela já parou de crescer."
  },
  {
    "id": "geracoes",
    "day": 80,
    "cat": "Ciclo de vida",
    "t": "A renovação da colônia",
    "d": "As operárias vivem por tempo limitado. A rainha põe ovos e as operárias cuidam das novas gerações."
  },
  {
    "id": "castas_continuas",
    "day": 85,
    "cat": "Vida em colônia",
    "t": "Tamanhos intermediários",
    "d": "Há saúvas de vários tamanhos. Isso afeta a forma como cortam, carregam folhas e cuidam do ninho."
  },
  {
    "id": "resiliencia",
    "day": 90,
    "cat": "Vida em colônia",
    "t": "Uma rede de cooperação",
    "d": "A colônia pode redistribuir tarefas quando o ambiente muda ou quando perde operárias."
  },
  {
    "id": "ninho_vivo",
    "day": 95,
    "cat": "Arquitetura",
    "t": "Uma construção viva",
    "d": "Conforme a colônia cresce, as formigas abrem câmaras e ligam os túneis."
  },
  {
    "id": "conservacao",
    "day": 100,
    "cat": "Ecologia",
    "t": "Pequenos seres, grandes efeitos",
    "d": "Estudar formigas ajuda a entender a diversidade da vida e os efeitos das mudanças no uso do solo."
  },
  {
    "id": "observacao",
    "day": 110,
    "cat": "Ecologia",
    "t": "Ciência de observação",
    "d": "Pesquisadores observam caminhos, tarefas e encontros para entender como as formigas agem em grupo."
  },
  {
    "id": "legado",
    "day": 120,
    "cat": "Ciclo de vida",
    "t": "O legado da revoada",
    "d": "Ao fundar um ninho, a rainha pode dar origem a novas gerações de operárias e reprodutores."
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
FACTS.higiene_subterranea={cat:'Arquitetura',t:'Higiene subterrânea',d:'As saúvas afastam os resíduos do jardim para reduzir o risco de contaminação. Algumas câmaras ficam cheias de terra. No jogo, você pode isolar o lixo ao aterrar a lixeira.'};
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
  autolimpeza:{cat:'Comportamento',t:'Antenas sempre limpas',d:'As formigas limpam o corpo e as antenas. Assim, retiram partículas que podem atrapalhar os sentidos.'},
  higiene_coletiva:{cat:'Comportamento',t:'Higiene coletiva',d:'Uma formiga pode limpar outra. Esse cuidado se chama alolimpeza e ajuda a retirar sujeira e microrganismos. No jogo, ele melhora a higiene da formiga.'},
  trofalaxia:{cat:'Comportamento',t:'Alimento compartilhado',d:'A troca de líquidos entre formigas se chama trofalaxia. No jogo, elas dividem a água e os nutrientes que já têm.'},
  necroforese:{cat:'Comportamento',t:'O último cuidado',d:'As formigas levam as companheiras mortas para longe das áreas de convívio. Esse transporte se chama necroforese. No jogo, algumas operárias levam os corpos até as lixeiras.'},
  manutencao_trilhas:{cat:'Comportamento',t:'Trilhas bem cuidadas',d:'As cortadeiras retiram obstáculos das trilhas. Assim, o grupo passa com mais facilidade.'},
  transporte_cooperativo:{cat:'Comportamento',t:'Uma carga, várias formigas',d:'As cortadeiras dividem o preparo e o transporte das folhas. No jogo, uma operária pode passar a carga a outra.'},
  cuidados_nascimento:{cat:'Comportamento',t:'Primeiros cuidados',d:'As operárias cuidam das crias e podem ajudar as adultas a sair da pupa. No jogo, as babás limpam as formigas recém-nascidas.'},
  comunicacao_antenas:{cat:'Comportamento',t:'Conversas de antenas',d:'As antenas percebem toques e sinais químicos. No jogo, as formigas trocam informações sobre comida e perigo quando se encontram.'},
  inspecao_fungo:{cat:'Cultivo',t:'Inspeção do jardim',d:'As jardineiras param para examinar o fungo. Essas pausas representam o cuidado com o jardim.'},
  experiencia_individual:{cat:'Comportamento',t:'Aprendendo com a prática',d:'A idade e a experiência podem influenciar o trabalho. No jogo, cada formiga ganha pontos de experiência nas tarefas que pratica. As prioridades da colônia continuam valendo.'}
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
  cuidado_corte:{cat:'Comportamento',t:'Pequenas cortadeiras',d:'As cortadeiras usam as mandíbulas para cortar partes de plantas e levá-las ao ninho. No jogo, você pode ajudar no corte. A quantidade de alimento continua igual.'},
  cuidado_cria:{cat:'Comportamento',t:'Cuidando das próximas gerações',d:'A rainha e as operárias protegem e limpam as crias. As larvas também recebem alimento. No jogo, os minigames são opcionais. Eles ajudam as crias a crescer sem pular fases nem criar alimento.'},
  cuidado_limpeza:{cat:'Arquitetura',t:'Organização dos resíduos',d:'As saúvas mantêm os resíduos longe do jardim e das crias. No jogo, você pode ajudar a levar o lixo para uma lixeira com espaço.'},
  cuidado_substrato:{cat:'Cultivo',t:'Preparando o alimento do fungo',d:'As jardineiras picam pedaços de plantas para cultivar o fungo. No jogo, sua ajuda acelera o preparo do material que já está no jardim.'}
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

FACTS.cuidado_agua={cat:'Arquitetura',t:'Protegendo o ninho da água',d:'A chuva pode alagar as câmaras profundas. No jogo, você pode retirar a água aos poucos. Os túneis ficam como estão.'};
GOALS.push(ec('manual_water','Caminho seco','Cuidados com a colônia','Ajude a retirar água acumulada pela primeira vez',1,metric('manualDrainSessions'),'cuidado','cuidado_agua'),ec('manual_water5','Mestre das gotinhas','Cuidados com a colônia','Realize 5 sessões de drenagem',5,metric('manualDrainSessions'),'sessões'));

FACTS.cuidado_purificacao={cat:'Cultivo',t:'Protegendo o fungo simbionte',d:'As jardineiras retiram as partes contaminadas do jardim. No jogo, combine os pedaços para reduzir a infecção. Essa tarefa dispensa folhas novas e mantém a quantidade de alimento.'};
FACTS.cuidado_hidratacao={cat:'Arquitetura',t:'Umidade dentro do ninho',d:'O solo e o clima de cada câmara afetam a umidade do jardim. No jogo, você pode levar gotas até a terra seca, mesmo com a exploração externa desligada.'};
GOALS.push(ec('manual_purify','Jardim protegido','Cuidados com a colônia','Conclua um cuidado de purificação',1,metric('manualPurification'),'cuidado','cuidado_purificacao'),ec('manual_hydrate','Umidade equilibrada','Cuidados com a colônia','Ajude a hidratar o solo interno',1,metric('manualHydration'),'cuidado','cuidado_hidratacao'));

FACTS.microclima_ninho={cat:'Arquitetura',t:'O microclima das câmaras',d:'A temperatura varia menos no fundo do ninho. As formigas podem mover as crias e o fungo para áreas melhores. No jogo, a temperatura é uma estimativa. As crias precisam de caminhos livres até câmaras secas.'};
FACTS.cuidado_higiene={cat:'Comportamento',t:'Cuidando da higiene das operárias',d:'As formigas limpam o próprio corpo e o das companheiras. No jogo, o cuidado melhora a higiene. Ele não cura doenças nem gera alimento.'};
GOALS.push(ec('winter_brood_move','Abrigo para a próxima geração','Cuidados com a colônia','Transfira uma cria para um berçário termicamente mais favorável',1,metric('thermalBroodMoves'),'cria','microclima_ninho'),ec('manual_groom','Pequeno cuidado','Cuidados com a colônia','Ajude na higiene de uma operária',1,metric('manualGroom'),'cuidado','cuidado_higiene'));

FACTS.cuidado_rainha={cat:'Comportamento',t:'Cuidado com a rainha',d:'As operárias alimentam e limpam a rainha. No jogo, você pode ajudar a limpar a rainha e a câmara real. A colônia também faz isso sozinha.'};
GOALS.push(ec('manual_royal_first','Cuidado real','Cuidados com a colônia','Ajude a cuidar da rainha pela primeira vez',1,metric('manualRoyalCare'),'cuidado','cuidado_rainha'),ec('manual_royal_five','Mãos cuidadosas','Cuidados com a colônia','Conclua cinco cuidados com a rainha',5,metric('manualRoyalCare'),'cuidados'));

// Contexto educativo: tempos e auxílios são regras do jogo, não afirmações biológicas.
FACTS.tempo_simulador={cat:'Ciclo de vida',t:'O tempo de uma colônia',d:'Na natureza, a colônia leva semanas ou anos para crescer. No jogo, um dia dura cerca de 3 minutos em 1×. A rainha pode pôr ovos no primeiro dia. Em boas condições, a primeira operária aparece 2 a 3 minutos depois. No modo contínuo, o jogo ajuda a colônia se ela perder todas as operárias.'};

FACTS.exploracao_sementes={cat:'Exploração',t:'Sementes raras',d:'Na natureza, as formigas ajudam a espalhar sementes. No jogo, as sementes raras são prêmios de exploração. Elas melhoram algumas habilidades da colônia até certo limite.'};
FACTS.exploracao_tabuleiro={cat:'Exploração',t:'Mapeando o subsolo',d:'No tabuleiro, cada casa vizinha revela um trecho do caminho e pode ter uma semente. Ao descansar, a exploradora recupera movimentos. As descobertas ficam registradas.'};
