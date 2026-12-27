# Meu, Formigueiro

Simulador pintado de um formigueiro de saúvas. Você cava túneis, cultiva o jardim de fungos, cuida da cria e defende a colônia.

**Jogar:** https://odavicaetano.github.io/meu-formigueiro/

**Versão atual:** 5.16.294 (27 de dezembro de 2026). O que mudou em cada versão está no [CHANGELOG.md](CHANGELOG.md).

## Versão 5.16: colônia que vive sozinha

- **Modo Observação.** A colônia cuida do ninho sozinha. Em 1×, o relógio e a caminhada seguem o ritmo do jogo normal. Ao voltar de uma ausência, o jogo abre na hora: até seis dias da colônia são calculados em blocos, sem tela de espera. Um resumo pequeno mostra só o que aconteceu, e o X fecha. Enquanto você está fora não há ataques nem predadores.
- **Naturalizar formigueiro.** Em Menu › Modo Observação, peça às operárias para remodelar o ninho a partir do desenho atual. Confira o aviso, acompanhe a obra (dá para pausar, acelerar ou encerrar a animação) e escolha se quer manter ou desfazer a mudança. A obra é grátis; depois de manter uma, as formigas descansam por 1 dia do jogo. O relógio da colônia fica pausado até a decisão. O botão **Refinar**, no mesmo painel, só arruma bordas, frestas e pontas soltas, sem mudar o desenho nem pedir descanso.
- **Inverno contemplativo.** No modo Observação, as formigas se recolhem, soldados patrulham internamente e novas escavações aguardam a primavera. Uma equipe de até 12 coletoras pode sair em emergência alimentar e clima seguro. Nos dois modos, o frio forte manda todas para dentro, as formigas-de-correição não atacam e a coleta volta aos poucos na primavera.
- **Equilíbrio da colônia.** No modo Observação, nascimentos espaçados, baixas naturais e limite adaptativo de 200 a 500 adultas; colônias acima do limite diminuem naturalmente, sem corte de população. Fungo, folhas e população se regulam: jardim novo só quando falta espaço de verdade, coleta com saciedade e câmaras pequenas perto de onde são usadas.
- **Cuidados, exploração e trilhas.** Faxina, água, alimento das larvas, expedições em tabuleiro com pedras escondidas para quebrar ou contornar, e trilhas de feromônio desenháveis.
- **Memória da colônia.** Álbum e diário com fotos, tesouros e visitantes raros; História da colônia com memorial das formigas de destaque; PDFs personalizados do álbum, do relatório e do livro.
- **Crie seu rastro.** As formigas formam o desenho ou o texto que você fizer. A borracha apaga traço e texto, e o apagado acompanha o elemento. Ao trocar a cor, uma formiga leva a folha antiga e outra traz a nova. Para pular a formação, use o botão Pular ou toque duas vezes na tela.
- **Menu da partida.** A câmera fica ao lado do botão de fechar. O Diário da colônia reúne o álbum e a história. Em Progresso da colônia ficam as conquistas, as descobertas e o relatório. Em Conta e salvamento, você pode entrar na nuvem ou importar e exportar um save.
- **Interface.** Janelas na horizontal no PC, cabeçalhos fixos, sino com avisos, objetivos e modo Não perturbe, avisos em pilha, menu do tempo (pausa e velocidade) e Como jogar em formato de livro.

## Versão 3.0: formigueiro vivo

- **Abertura com formigas.** A tela amarela fica cheia de formiguinhas andando, sem botões. Ao tocar na tela, elas formam as palavras "Meu, Formigueiro" (numa linha só, também no celular). Depois o amarelo some e aparece o formigueiro salvo no navegador ou um formigueiro novo. Novas colônias são criadas pelo menu de pausa.
- **Terra escavável de verdade.** O subsolo é uma grade de células. Você desenha túneis e câmaras, e as escavadeiras cavam e levam cada porção de terra para fora. Essa terra forma o murundum em volta do olheiro.
- **Arte pintada.** Estratos de solo (húmus, latossolo vermelho, argila), pinceladas, seixos, raízes, céu com colinas em paralaxe, papel granulado e ciclo de dia e noite. Tudo é gerado por código, sem imagens externas.
- **Formigas animadas.** Marcha em tripé sincronizada com a distância percorrida, antenas geniculadas, espinhos de *Atta*, cabeça grande nos soldados. As formigas escalam paredes, sobem nas plantas, cortam folhas e pétalas e param para tocar as antenas quando se encontram.
- **Economia da colônia.** Folhas viram fungo nas mãos das jardineiras, o fungo alimenta todas as formigas e as larvas, e a rainha põe ovos conforme a comida disponível. A umidade afeta o fungo, e sem lixeira o jardim adoece.
- **Câmaras.** Jardim de fungos, berçário, câmara real e lixeira.
- **Eventos.** A chuva alaga os túneis (a água escorre para o fundo), ataques de formigas-de-correição tentam roubar a cria (toque nelas) e bem-te-vis caçam cortadeiras (toque para espantar).
- **Dois começos.** Fundar com uma içá, que pousa, corta as asas e cava sozinha, ou começar com uma colônia formada.
- **Objetivos e diário.** São 12 objetivos e um diário com 25 descobertas adaptadas das referências, algumas delas escondidas no solo (âmbar, fóssil, semente...). No fim vem a revoada nupcial.
- Ferramentas: Mover, Cavar, Câmara, Aterrar, Folhas, Regar, Plantar e pincel fino/largo. Divisão de tarefas ajustável, velocidade 1×/2×/4× e salvamento automático (`localStorage`, chave v4).

## Versão 4.3: ecossistema vivo

- **Estações** inspiradas no Sudeste do Brasil (sem neve), 6 dias cada: primavera (crescimento rápido, flores, mais insetos), verão (calor, chuvas fortes, tempestades e ventanias), outono (folhas caindo e tons dourados, chuvas diminuindo) e inverno (dias amenos e secos, plantas lentas, menos insetos, mais secas). As cores do campo, das folhas e das colinas mudam aos poucos.
- **Eventos permanentes** que continuam depois de todos os objetivos, escolhidos por um diretor que considera estação, clima, hora do dia e tamanho da colônia. Comuns: folhas caindo, grilos e gafanhotos vivos, sementes trazidas pelo vento, brisas, joaninhas. Ocasionais: minhocas, aranhas, chuva forte, galhos caídos, ventanias, moscas parasitoides, frutos maduros, floração abundante, reservas de folhas, períodos favoráveis. Raros: desmoronamentos depois de chuva forte, fungo parasita no jardim, secas prolongadas, tempestades e formiga-leão. Depois de um evento sério vem um período de calma, e colônias pequenas recebem desafios mais leves.
- **Criaturas e obstáculos de verdade:** minhocas abrem trilhas finas na terra e só são enfrentadas quando invadem uma câmara; galhos são objetos físicos que tapam olheiros, e as operárias formam equipe sozinhas para desmontá-los em pedaços (o toque reforça a equipe, a chuva e o frio só pausam o trabalho); o funil da formiga-leão é evitado depois de identificado; o fungo parasita é removido aos poucos pelas jardineiras e levado à lixeira.
- **Toque tem prioridade:** tocar numa minhoca, aranha, galho, funil ou mosca aciona só a interação, mesmo com outra ferramenta selecionada (a ferramenta continua ativa). Arrastar o pincel também não pinta sobre essas criaturas.
- **Relatório da colônia** no menu: estação, clima, população por casta, nascimentos, mortes por causa, gráfico de população por dia, histórico e acontecimentos recentes. Saves antigos começam a registrar a partir do dia em que foram abertos, sem inventar números.
- **14 novas descobertas** de ecossistema no diário, além das 67 existentes.
- **Importar e exportar saves** passam a levar estações, histórico, estatísticas, eventos em andamento e obstáculos.

## Contas e save na nuvem

- Menu estilo videogame: depois que as formigas escrevem o título, aparecem o jogador e **3 espaços de formigueiro** (criar com rainha ou já formado, renomear, apagar). Dá para entrar em outra conta pelo próprio menu.
- Conta só com **usuário e senha** (um @ sem espaços). O e-mail é opcional, serve só para recuperar a senha e fica **criptografado** (AES-GCM) no banco. A senha é guardada pelo Supabase Auth com hash.
- **Excluir conta** apaga o usuário, o perfil e todos os formigueiros do Supabase.
- O save é gravado no aparelho na hora e enviado ao Supabase poucos segundos depois de cada ação (e a cada 10 s de jogo), comprimido (gzip + base64, ~3–4 KB por colônia). O terreno é regenerado a partir da semente; o save guarda só o que o jogador mudou.
- Quem joga sem conta e depois cria uma leva os formigueiros junto; em outro aparelho vale o save mais recente de cada espaço.
- Banco: `supabase/migrations/` (tabelas `profiles`, `saves` e `reset_codes`, com RLS: cada jogador só acessa o próprio save).
- Funções: `criar-conta` (cadastro sem confirmação de e-mail), `conta` (e-mail criptografado e exclusão de conta) e `recuperar-senha` (código de 6 dígitos, 10 min, 5 tentativas), em `supabase/functions/`.
- Convites de visita: tabela `convites` (sem acesso direto do navegador) e função `convite`, que cria e abre a cópia somente leitura. Validade de 24 horas, 7 dias ou sem fim.
- Visitas recebidas: a tabela `convites_dias` guarda só somas por dia (acessos, curtidas e tempo), que continuam depois que um link vence ou é derrubado. Nada identifica o visitante.
- **Recuperação por e-mail:** para ativar, crie uma conta no [Resend](https://resend.com), verifique um domínio e defina os segredos `RESEND_API_KEY` e `RESEND_FROM` (ex.: `Meu, Formigueiro <nao-responda@seudominio.com.br>`) nas Edge Functions do projeto. Sem isso, o restante funciona e o jogo avisa que a recuperação ainda não está ativa.
- Configuração do cliente em `js/cloud-config.js` (URL e chave pública do projeto).

## Estrutura

```
index.html        marcação do menu, HUD e modais
style.css         visual da interface
sw.js             service worker (cache do PWA; o nome do cache leva a versão)
manifest.json     instalação como aplicativo
CHANGELOG.md      histórico de versões

js/util.js        utilitários e gerador com semente
js/world.js       grade de solo, campos de distância (BFS), água
js/paint.js       texturas pintadas, composição do solo, céu e grama
js/ant-art.js     desenho de formigas, cria, plantas e pássaro
js/audio.js       sons procedurais (WebAudio)
js/musica.js      música de fundo
js/sim.js         IA das formigas, cria, fungo, economia e eventos
js/eco.js         estações, diretor de eventos, criaturas, obstáculos e estatísticas
js/content.js     curiosidades e objetivos
js/intro.js       tela de abertura: formigas que formam o título
js/ui.js          render, câmera, entrada, HUD, avisos e salvamento
js/naturalizar.js planejamento das galerias, obra visível e revisão antes de salvar
js/menu.js        menu principal estilo videogame
js/slots.js       os 3 espaços de formigueiro (aparelho + nuvem)
js/visita.js      convite por link e modo visualização (cópia só em memória)
js/cloud.js       contas e acesso ao Supabase (sem bibliotecas)
js/cloud-config.js  URL e chave pública do projeto

js/report.js      relatório da colônia
js/history.js     História da colônia, projetos e memorial
js/photo.js       câmera, fotos e Álbum e diário
js/tesouros.js    tesouros na terra, visitantes raros e diário
js/migracao.js    acerto único das colônias antigas (também roda no servidor)
js/pdf.js         exportação em PDF (álbum, relatório e livro)
js/ausencia.js    Modo Observação: tempo fora em blocos e resumo da volta
js/acompanhar.js  formigas acompanhadas e rotina
js/howto.js       Como jogar (livro ilustrado)

js/care.js        cuidados: faxina, água, alimento das larvas, jardim
js/journey.js     exploração em tabuleiro
js/fieldwork.js   trilhas de feromônio e resgates
js/pastimes.js    passatempos
js/minijogos.js   minijogos (guardados, fora do menu por enquanto)
js/cena.js        Base dos minijogos: arte de terra, convite, câmera e toque
js/ordem.js       Ordem na câmara: minijogo opcional depois da chuva forte
js/defesa.js      Defesa da entrada: minijogo opcional quando há invasão
js/revoada.js     Revoada: minijogo opcional na noite do voo
js/nestsigns.js   sinais do ninho: a colônia sugere obras quando precisa
js/vignettes.js   vinhetas desenhadas do livro da história

assets/           fonte, sons, arte do PDF e jsPDF (sem CDN)
supabase/         banco (migrations) e Edge Functions
```

A versão anterior (2.0.1) continua no histórico do git.

## Referências de desenvolvimento

- Santos, Cristina. *A vida secreta das formigas*. Ilustrações de Leandro Lopes. Cortez, 2010.
- Baccaro, F. B. et al. *Guia para os gêneros de formigas do Brasil*. INPA, 2015. DOI: https://doi.org/10.5281/zenodo.32912
- Mirex-S. *Ciclo de vida de um formigueiro*. Ficha informativa sobre cortadeiras, com apoio do Prof. L. C. Forti (UNESP).
- Agência FAPESP: cortadeiras aceleram o corte e o transporte de folhas quando uma tempestade se aproxima.
- Estudo sobre redes de trilhas e remoção de obstáculos por cortadeiras, *PLOS ONE*. DOI: https://doi.org/10.1371/journal.pone.0146613
- Estudos sobre moscas forídeas parasitoides de cortadeiras (PubMed 33319958) e sobre o fungo *Escovopsis* e as defesas da colônia (PMC1617182).

A simulação adapta os comportamentos e comprime o tempo biológico para fins recreativos. Os textos do diário são paráfrases e os PDFs não são redistribuídos.

## Execução

Abra `index.html` num navegador moderno ou publique a raiz no GitHub Pages. O jogo não depende de CDN.
