# Histórico de versões

Registro do que mudou no **Meu, Formigueiro**, da versão mais nova para a mais antiga.

O número da versão é o mesmo que aparece nos links do `index.html` (`?v=…`) e no nome do cache do `sw.js`. Ele muda a cada publicação, e assim o navegador baixa os arquivos novos.

- **5.16.x**: a série atual. O último número sobe a cada ajuste publicado.
- **5.x**: as grandes rodadas de jogabilidade.
- **3.0 e 4.3**: as primeiras versões documentadas no README.

---

## 5.16.294 (atual)

- **Defesa da entrada:** quando a correição chega, um aviso convida a proteger a entrada. A pessoa toca no túnel ou arrasta a soldada até ele, em três ondas cada vez mais rápidas. O prêmio reduz de 25% a 55% o dano que as formigas recebem nesta invasão.
- **Revoada:** na hora do voo, a pessoa guia uma içá pelo céu, junta sementes, desvia dos pássaros e escolhe onde pousar. O prêmio é de 1 a 3 sementes raras e uma foto no álbum.
- **Sem castigo:** invasora que passa é expulsa pelas operárias, pássaro só atrasa o voo e lugar errado de pouso deixa tentar de novo. Sair no meio não muda nada na colônia.
- **Convites:** os três minijogos dividem um convite por dia da colônia, nunca o mesmo duas vezes seguidas. Não aparecem no Modo Observação nem em visita. Na primeira invasão fica o aviso de sempre.
- **Código:** a arte de terra, a câmera, o toque e os convites ficam em `js/cena.js`, usado pelos três.
- **Testes:** partidas completas, defesa sem tocar em nada, pousos errados, saída no meio, girar a tela, regras dos convites, 1211x908, 375x812 e 740x360, e a Ordem na câmara de novo.
- **A revisar:** celular de verdade.

## 5.16.293 · 27 de dezembro de 2026

- **Ordem na câmara:** primeiro minijogo dentro do próprio formigueiro, sem menu. Depois de uma chuva forte, um aviso convida a ajudar com as crias espalhadas. É opcional: sem ajuda, as formigas arrumam sozinhas.
- **Como funciona:** a câmera entra no berçário e a pessoa leva ovos, larvas e pupas para três ninhos de terra, cada um com uma babá. São três levas, com a água subindo mais rápido a cada uma. Errar não tira nada: se a água alcança uma cria, uma operária busca.
- **Dificuldade:** aumenta aos poucos para quem consegue e diminui para quem teve dificuldade.
- **Prêmio:** as crias crescem de 15% a 35% mais rápido por um dia da colônia, e as que estavam soltas vão para o berçário. Nenhuma cria é criada nem perdida.
- **Limites:** no máximo um convite por dia da colônia; nunca no Modo Observação nem em visita.
- **Testes:** partida completa, partida sem tocar em nada, ninho errado, saída no meio, girar a tela durante a partida, 1211x908, 375x812 e 740x360.
- **A revisar:** celular de verdade.

## 5.16.292 · 27 de dezembro de 2026

- **Resumo da volta:** ícones coloridos com as cores do mapa, a mesma formiga do painel e uma faixa com a cor da estação. Nascimentos, ovos e folhas aparecem com + em verde; as perdas, com - em vermelho.
- **Formigas acompanhadas:** a foto de quem já descansou não some mais. Ela fica em preto e branco, dormindo, com o dia da despedida. O tipo da formiga passa a ficar guardado; nas listas antigas sem essa informação, a foto usa o que está no livro da colônia ou uma operária.
- **Textos mais leves:** "Descansou" no lugar de "Chegou ao fim do seu ciclo". Içás e bitus mostram "Partiu", porque podem ter ido na revoada.
- **Testes:** as quatro estações, lista com formiga viva, soldado e registro antigo, em 1211x908 e 375x812; resumo também em 740x360.

## 5.16.291 · 27 de dezembro de 2026

- **Volta sem espera:** no Modo Observação, o tempo fora é calculado em blocos antes de o mapa aparecer. A tela com contagem e o botão Ver ao vivo saíram. A espera guardada em saves antigos é aproveitada na próxima ausência, até o limite de seis dias da colônia.
- **Mesmas regras:** postura, cria, comida, idade, estação, obra, folhas e galhos seguem as regras do jogo ao vivo. Enquanto a pessoa está fora não há ataques nem predadores.
- **Resumo da volta:** um cartão pequeno sobre o jogo aberto, com estação, nascimentos, folhas, galhos, ovos e mortes. Só aparece o que aconteceu, e só o X fecha. Ausências com menos de 5 minutos não abrem o cartão, a não ser que a estação mude.
- **Formigas que sumiam:** a contagem fecha (iniciais + nascidas - mortas). Eram mortes naturais durante a atualização, sem aviso na tela. Agora o resumo mostra.
- **Inverno no modo normal:** os ataques calculados durante a ausência também param no frio forte, como já acontecia ao vivo.
- **Testes:** ausência de 6 minutos e de 30 horas (10 a 69 ms de cálculo), inverno até a primavera com galho, salvar e reabrir no meio da limpeza, abrir a mesma cópia duas vezes, save antigo com espera guardada, visitante, volta para a aba, 1211x908, 375x812, 740x360 e 320x568.
- **A revisar:** celular de verdade, conta conectada e um save antigo grande.

## 5.16.290 · 27 de dezembro de 2026

- **Galhos e armadilhas:** as operárias descobrem o obstáculo, formam equipe e limpam sozinhas, cada uma num trecho. O toque agora só reforça a equipe. Chuva, ataque e frio pausam o trabalho, que continua de onde parou, inclusive depois de fechar e abrir o jogo.
- **Inverno:** no frio forte ninguém fica do lado de fora, nem para lutar. Sai só uma equipe pequena nas horas amenas, e quem está fraca descansa. As formigas-de-correição não atacam no inverno. Na primavera a coleta volta aos poucos.
- **Autocorreção:** operária travada ou morta no meio da tarefa é trocada por outra. Invasora parada vai embora. Folha reservada por quem morreu volta a ficar livre.
- **Tempo fora:** o cálculo usa melhor cada quadro e a espera não passa de cerca de 45 segundos. O saldo guardado tem limite de seis dias, e recarregar a página não abre mais uma atualização nova.

## 5.16.289 · 27 de dezembro de 2026

- **Formigas-de-correição:** não ficam mais amontoadas ao lado de um buraco sem saída. Elas entram pela entrada certa e vão embora pela beirada. Um grupo já preso se solta ao abrir o jogo.

## 5.16.288 · 22 de dezembro de 2026

- **Visita:** a barra ficou menor, sem o olho, e o nome do formigueiro cabe em até duas linhas.

## 5.16.287 · 22 de dezembro de 2026

- **Refinar:** saiu da lista e virou um botão próprio na janela Naturalizar, sem a setinha e com uma pá nova.

## 5.16.286 · 22 de dezembro de 2026

- **Links ativos:** cada link ganhou dois ícones ao lado de "Derrubar": a corrente copia e o outro compartilha.

## 5.16.285 · 22 de dezembro de 2026

- **Celular mais leve:** textos menores nas janelas, títulos em uma linha, menu mais baixo e ficha da formiga só com o essencial (o resto abre no "i").
- **Visita no celular:** barra em uma linha só e botão "Criar o meu" no canto. No computador nada mudou.
- **Assinatura do jogo:** "Meu, Formigueiro" agora usa a mesma fonte serifada dos títulos.
- **Colônias antigas:** uma única vez e sem avisos, os tesouros que faltavam entram no diário ("Encontrado por volta do Dia 34") e os marcos amontoados no mesmo dia se espalham pela linha do tempo (`migracaoRetroativaV2`).
- **Mesma conta no servidor:** `js/migracao.js` é código puro e também acerta os saves da nuvem.
- **Colônias novas** já nascem com a marca e nunca passam pelo acerto. Em visita, tudo acontece só na memória.

## 5.16.283 · 22 de dezembro de 2026

- **Tesouros nos saves antigos:** colônias com 10 dias ou mais, galerias cavadas e nenhum achado recebem, uma única vez, de 2 a 10 tesouros conforme a idade, dos comuns aos raros, sem repetir.
- **Tesouros no mapa:** sempre há alguns ao lado das galerias, com uma luz fraca na terra. De tempos em tempos uma operária que passa perto desenterra o mais próximo.
- **Convite:** botão redondo de compartilhar do aparelho e prévia própria do link, com a capa "Convite para o meu formigueiro".
- **Tela de visita:** nome da colônia na fonte do jogo, olho em um círculo, botão de música que vale só para a visita e assinatura do jogo no canto.
- **Refinar:** agora é uma linha da lista de Naturalizar, com ícone de pazinha com brilhos.
- **Mini-player da obra:** o tempo só diminui. O >> acelera até 4x, a bolinha da velocidade volta para 1x e o X vai direto ao fim.
- **Gostou, Desfazer e Manter:** borda suave que escurece ao passar o mouse ou tocar.
- **Corte de folha:** o som das fibras voltou e toca antes do brilho do fim.

## 5.16.282 · 22 de dezembro de 2026

- **Compartilhar seu formigueiro:** lista os links ativos com acessos, curtidas e prazo. "Derrubar" pede Sim ou Não na própria linha e apaga a cópia do servidor.
- **Visitas:** o botão "i" mostra curtidas, acessos, tempo médio e um gráfico dos últimos 7 dias.
- **Modo visualização:** ganhou um coração para curtir. A visita é contada uma vez por sessão, sem tocar no save de quem visita.
- **Textos de tempo:** frases curtas, como "Próximo dia em: 00:45" e "Pronto em: 00:12", sem palavra sozinha na última linha.
- **Mini-player:** cada controle em uma bolinha translúcida e o tempo em uma pílula da mesma altura.

## 5.16.281 · 22 de dezembro de 2026

- **Mini-player da obra:** pausar, acelerar (1x, 2x, 4x), tempo que falta e X para encerrar a animação. A opção "Pular a animação" saiu do painel.
- **Rainha com a colônia:** operárias cuidam dela mesmo de longe e algumas ficam ao seu lado. Desabamentos e minhocas não separam mais a rainha, e um caminho fechado é reaberto.
- **Naturalizar:** a câmara real sempre ganha ligação com outra sala, e dois ninhos separados são unidos por baixo da terra.
- **Refinar:** novo botão em Naturalizar que só arruma bordas, frestas e pontas soltas.

## 5.16.280 · 22 de dezembro de 2026

- **Compartilhar seu formigueiro:** gera um link para alguém visitar a colônia só no modo visualização, por 24 horas, 7 dias ou sem validade.
- **Modo visualização:** quem abre o link passeia por uma cópia em memória. O save do visitante não é tocado.
- **Como jogar** agora fica dentro de Configurações no menu da partida.
- **Livro da colônia:** em saves antigos, registros acumulados no mesmo dia são espalhados uma única vez, na ordem natural da colônia.

## 5.16.279 · 22 de dezembro de 2026

- **Rainha acompanhada:** ao naturalizar, a câmara real ganha galerias até o berçário e a sala mais próxima, longe do caminho da chuva.
- **Obra do Naturalizar:** a pílula mostra só o tempo que falta e a velocidade.
- **Galeria:** a pedra que pode ser quebrada pisca em laranja no tabuleiro, e a formiga do túnel tem a mesma qualidade do cenário 3D.

## 5.16.278 · 22 de dezembro de 2026

- **Naturalizar mais simples:** a obra agora mostra só uma pílula, como um tocador, com pausa, andamento, velocidade e X para cancelar.
- **Pular a animação:** a marca é redonda e sempre começa desmarcada.

## 5.16.277 · 22 de dezembro de 2026

- **Superfície limpa:** ao abrir um save, montinhos de terra perdidos, covinhas sem ligação com o ninho e falhas na grama são retirados. Durante a partida, os que sobrarem por um dia também somem.
- **Origem corrigida:** recolher terra solta não abre mais um buraco falso na superfície.
- **Remendo do chão:** onde a terra sai ou é aterrada perto da grama, o solo volta com a cor original, sem mancha.

## 5.16.276 · 22 de dezembro de 2026

- **Menus mais calmos:** janelas, avisos e textos dobráveis mudam de tamanho de forma fluida, com o conteúdo parado e fácil de ler. A gelatina fica só no Diário da colônia.

## 5.16.275 · 22 de dezembro de 2026

- **Menus gelatinosos:** as partes de cada menu descem em cascata, esticam e assentam. Vale para janelas, abas, menu rápido, tempo, indicadores, fichas, câmaras, passatempos e textos dobráveis.
- **Avisos:** "Ver todos" abre a lista em cascata; "Mostrar menos", dispensar e limpar recolhem aos poucos.

## 5.16.274 · 21 de dezembro de 2026

- **Entrada da galeria:** o desenho agora é meio buraco na borda da terra, visto de cima, com terra solta em volta.

## 5.16.273 · 21 de dezembro de 2026

- **Zoom:** a imagem volta a ficar nítida aos poucos, sem troca brusca. Vale para o solo, o fungo, as plantas e as formigas.
- **Tabuleiro da galeria:** agora é a terra do formigueiro. Cada casa visitada vira um túnel, que se liga aos vizinhos.
- **Formiga do tabuleiro:** desenho novo, visto de cima, com seis patas, antenas e cintura fina.
- **Tamanhos:** casas, formiga e placar menores no celular e no PC. No PC o tabuleiro fica na altura do túnel.

## 5.16.272 · 21 de dezembro de 2026

- **Formiga do tabuleiro:** vista de cima, menor e com as patinhas mexendo. Ela anda de uma casa para a outra e vira para o lado certo.
- **Tabuleiro equilibrado:** as casas têm tamanho máximo, e o placar e as casas ficam na mesma peça de madeira.
- **Galeria no celular:** o túnel ficou maior e ocupa o espaço que sobra.

## 5.16.271 · 21 de dezembro de 2026

- **Crie seu rastro:** tocar nas folhas coloridas espalha elas pelo papel. As formigas vêm, pegam cada folha e devolvem ao lugar certo.

## 5.16.270 · 21 de dezembro de 2026

- **Não perturbe:** o texto só explica o que o botão faz. Quem mostra se está ligado é a chave verde.
- **Modo Observação no celular:** o sino não fica mais colado no menu.

## 5.16.269 · 21 de dezembro de 2026

- **Recarregar volta ao formigueiro:** quem estava jogando não passa mais pelo menu. A conta é conferida sem aparecer na tela.
- Se a conta saiu ou o formigueiro não abre, o menu aparece normalmente.

## 5.16.268 · 21 de dezembro de 2026

- **Pedra à vista:** o botão **Quebrar** fica embaixo da formiga. A pedra ganha um brilho leve, que aparece, some e espera um pouco, com três exclamações em cima e um aviso sonoro suave.
- **Sons de conquista nas galerias:** notas mais agudas a cada semente, batida e rachadura da pedra, aviso do último movimento, descanso, desabamento e música de vitória.
- **Sons nos outros minigames:** cada acerto dos cuidados sobe uma nota. A trilha, o resgate, o recorte e a busca na terra terminam com música.
- Um ruído com atraso podia dar um estalo no som. Isso foi corrigido.

## 5.16.267 · 21 de dezembro de 2026

- **Rainha fora da chuva:** Naturalizar coloca a câmara real ao lado do buraco da entrada, no fim de um túnel só dela. A água para em um bolsão no fundo do poço. As outras câmaras também saem de baixo da entrada.
- **Galeria mais solta:** a formiga anda com mais quadros por segundo, e tocar em outra casa durante o passo já marca o próximo. Aparelhos mais lentos desenham o túnel com menos pontos.
- **Quebrar na própria pedra:** a pedra encontrada pisca no túnel e no tabuleiro. Toque nela para quebrar ou em outra casa para seguir. O botão **Dar a volta** saiu.
- **Sair pelo X:** o botão fica ao lado dos movimentos.

## 5.16.266 · 21 de dezembro de 2026

- **Galeria alinhada:** botões da pedra, placar e tabuleiro têm a mesma largura. O custo de quebrar virou um selo com pegadas.
- **Menos texto:** mensagens curtas nas galerias. Naturalizar mostra o desenho do ninho agora e depois, com três frases curtas.
- **Movimento gelatinoso:** botões, avisos, pedras e prêmios das galerias e os itens do Naturalizar aparecem com balanço, sem corte seco.

## 5.16.265 · 21 de dezembro de 2026

- **Pedras escondidas nas galerias:** a pedra só aparece quando a formiga encosta nela, e isso não gasta movimento. Aí o jogador escolhe: quebrar (1 movimento e uma espera curta) ou dar a volta.
- **Pedra no mesmo 3D do túnel:** cinza-escura, com rachaduras e lascas enquanto a formiga trabalha.
- **Tabuleiro novo:** casas em tons de terra, formiga e pedra com o desenho do jogo, placar de sementes e movimentos, botão Voltar alinhado. A lista de prêmios saiu da tela da galeria.
- **Terra solta:** Cavar em um montinho longe do ninho recolhe só a terra dele, e as formigas a levam para o cone. Antes, ela era despejada de volta no mesmo lugar.
- **Cones mais bonitos:** as formigas recolhem restos pequenos de terra e alisam os cones aos poucos. Morros grandes feitos com Aterrar ficam onde estão.
- **Naturalizar explicado:** passo a passo com o que vai acontecer, o que muda, quanto demora e o que vem depois, em palavras simples.

## 5.16.264 · 21 de dezembro de 2026

- **Galerias com pedras:** pedras visíveis bloqueiam casas do tabuleiro. Bater em uma gasta 1 movimento, e é preciso dar a volta. Sempre existe caminho até as sementes.
- **Movimentos na medida:** tabuleiros pequenos têm menos movimentos (3 × 3: de 7 para 5; 4 × 4: de 10 para 8). Galerias já começadas terminam com as regras antigas.
- **Prêmio claro:** a galeria mostra o que você vai ganhar, avisa quantas sementes faltam e, no fim, abre a janela Você ganhou! com cada benefício.
- **Naturalizar mais simples:** sem custo de alimento e sem contas. Depois de manter uma obra, aguarde 1 dia do jogo para fazer outra.
- **Não perturbe:** texto curto e direto.

## 5.16.263 · 21 de dezembro de 2026

- **Avisos e objetivos** ficam juntos na janela do sino. O botão de objetivos saiu da barra.
- **Não perturbe**, na mesma janela: os avisos do jogo vão direto para o sino, sem aparecer na tela. As respostas ao seu toque continuam aparecendo. A escolha fica salva.
- **Avisos em pilha:** um aviso fica na frente e os outros esperam atrás. Para girar, use as setas, a rodinha do mouse ou deslize na vertical. Deslize para o lado para dispensar. Só o aviso da frente conta o tempo de leitura.
- **Tempo do jogo:** pausa e velocidade agora ficam em um só botão, que mostra o estado atual. Espaço continua pausando.
- **Diário da colônia:** ao trocar entre Álbum e História, o livro se ajusta com um movimento elástico e uma capa se dissolve na outra. No computador, a janela mantém a mesma altura nas duas abas.

## 5.16.262 · 21 de dezembro de 2026

- Em **1×**, as formigas voltam a andar no mesmo ritmo nos dois modos. O jogo normal recuperou a velocidade anterior à versão 5.16.261.
- A barra do **Modo Observação** mostra a velocidade atual ou a pausa. O botão **Pausar** agora mantém a partida em pausa depois de fechar o menu.
- Ao voltar de uma ausência, o mapa fica parado enquanto o jogo atualiza a colônia. Toque em **Ver ao vivo** ou feche o aviso para voltar à velocidade escolhida. O jogo guarda o tempo que falta para a próxima volta.

## 5.16.261 · 21 de dezembro de 2026

- As formigas da colônia caminham 25% mais devagar nas partidas que você controla. O Modo Observação mantém o ritmo anterior. A duração do dia continua igual.
- A animação das patas acompanha a distância percorrida, inclusive em telas de 90 e 120 Hz. A partida começa em 1×. Ao reduzir a velocidade, as formigas deixam de acelerar para recuperar o tempo acumulado.
- O zoom acompanha o ponto entre os dedos. Durante o gesto, o jogo reaproveita partes do cenário e os desenhos das formigas. Os detalhes voltam ao soltar a tela.
- No celular, a barra superior fica em uma linha. Deslize os indicadores para ver mais. O degradê mostra para que lado você pode deslizar. O botão de menu fica à direita.
- Os menus, os avisos e o livro **Como jogar** usam frases mais curtas. A página **Naturalizar formigueiro** explica como comparar os mapas, conferir o custo e manter ou desfazer a obra.

## 5.16.260 · 21 de dezembro de 2026

- **Naturalizar formigueiro** fica no menu da partida, logo abaixo de **Modo Observação**. Você pode usar a opção nos dois modos. Quando o ninho tem câmaras muito grandes ou compridas, espaços vazios ou túneis sem saída, o jogo pode mostrar uma sugestão uma única vez por colônia.
- Abra **Ver antes e depois** para comparar os mapas. O jogo mostra o tempo estimado e o custo. Você pode acompanhar a obra, pausar ou pular a animação. O jogo espera você escolher **Manter** ou **Desfazer**.
- A primeira obra que você mantiver a partir desta versão é grátis em cada colônia. As próximas custam 5%, 10% ou 20% do consumo diário estimado, conforme o tamanho da obra. As formigas guardam alimento para mais um dia. Só há gasto ao escolher **Manter**.
- A tela tem frases curtas, botões maiores e navegação por teclado. Se o aparelho estiver configurado para reduzir movimentos, a opção de pular a animação já vem marcada. O guia **Como jogar** ganhou uma lição ilustrada.

## 5.16.259 · 21 de dezembro de 2026

- As operárias conferem o espaço disponível antes de ampliar o ninho. Elas planejam um caminho contínuo até uma câmara arredondada e só começam a usá-la quando toda a sala está acessível. O plano fica salvo se você sair durante a obra.
- No modo de jogo, a colônia avisa e espera um terço de dia, cerca de um minuto em 1×. Se você já resolveu a falta de espaço, as operárias dispensam a obra. O Modo Observação mantém o ritmo automático.
- As babás e jardineiras dão preferência ao interior das câmaras. Ao naturalizar, as formigas também limpam marcações isoladas que poderiam atrair escavações sem saída.
- As operárias compartilham rotas até as câmaras e os soldados reaproveitam os caminhos até seus postos. Com a câmera afastada, o jogo reaproveita o desenho dos trechos de jardim que continuam iguais.

## 5.16.258 · 21 de dezembro de 2026

- A naturalização fecha marcas abandonadas de minhocas, inclusive os pequenos buracos isolados. As passagens necessárias para chegar a uma câmara continuam abertas.
- A coluna da rainha acompanha o olheiro mais alinhado à câmara real. As operárias arredondam os jardins, berçários e depósitos perto de suas posições originais e refazem os caminhos entre eles.
- As crias e os fungos se distribuem pelas novas câmaras. As bordas são desenhadas em curvas contínuas, inclusive ao reabrir o jogo.
- Para aplicar a mudança a uma partida existente, use **Naturalizar formigueiro** no **Modo Observação**. Confira o resultado e escolha **Manter alterações** ou **Desfazer**.

## 5.16.257 · 21 de dezembro de 2026

- A naturalização procura jardins em fileiras horizontais e verticais, inclusive nas bordas do mapa e em áreas parcialmente escavadas. As operárias redistribuem o fungo em grupos arredondados.
- A obra fecha escavações vazias afastadas e remove grandes marcações pendentes. Áreas ocupadas ganham um caminho quando há passagem segura. As que não têm saída segura são preservadas.
- A distribuição dos novos tufos de fungo acompanha o formato do jardim e evita o alinhamento das fileiras.
- Para aplicar a correção a uma colônia existente, use Naturalizar formigueiro novamente e confira o resultado antes de manter as alterações.

## 5.16.256 · 21 de dezembro de 2026

- A naturalização arredonda as curvas entre bifurcações e acompanha as diagonais das galerias. As passagens continuam ligadas mesmo nos trechos com pedras e áreas protegidas.
- A rainha ganha espaço no centro da câmara real remodelada. O título da confirmação segue o padrão do Modo Observação.

## 5.16.255 · 21 de dezembro de 2026

- O Modo Observação ganhou a opção Naturalizar formigueiro. Um aviso em vermelho-claro explica a reforma antes da confirmação.
- As operárias adaptam os túneis e as câmaras existentes. Quando há espaço, dividem grandes jardins e transferem fungos, crias e reservas antes de fechar as passagens antigas.
- O jogo pausa durante a obra. É possível mudar a velocidade, mover a câmera, acompanhar o progresso e o tempo estimado ou cancelar. No fim, o jogador escolhe entre desfazer e manter as alterações.
- Os menus ganham uma abertura mais suave. O destaque desliza entre as abas e a janela acompanha as mudanças de tamanho. A interface respeita a preferência por movimento reduzido.

## 5.16.254 · 21 de dezembro de 2026

- O menu da partida passou de 13 para 8 opções. A câmera fica ao lado do X e o Menu principal continua no rodapé.
- O Diário da colônia reúne fotos, notas, tesouros, memórias e projetos. O Progresso da colônia reúne conquistas, descobertas e o relatório com gráficos e PDF.
- Conta e salvamento reúne o perfil, a nuvem e a transferência de saves. A importação e a exportação também funcionam sem login.
- Os pontos verdes indicam o grupo e a aba com novidades. A seta de voltar mantém a posição na lista.
- O cache do aplicativo foi atualizado.

## 5.16.253 · 19 de dezembro de 2026

- **Crie seu rastro:** fades suaves no painel ao Chamar, Pular, Editar e trocar de ferramenta: o que sai esmaece e o que entra aparece aos poucos; o ícone e o texto do botão principal também fazem uma transição curta.
- **PWA:** atualização do cache.

## 5.16.252 · 19 de dezembro de 2026

- **Crie seu rastro:** volta o botão Pular enquanto as formigas se organizam, para quem não descobrir o toque duplo; os dois toques na tela continuam pulando.
- **PWA:** atualização do cache.

## 5.16.251 · 19 de dezembro de 2026

- **Crie seu rastro:** o menu de baixo não empurra mais o desenho. A área do papel fica fixa (reserva a altura do menu no estado mais alto), então trocar de ferramenta, editar ou chamar as formigas não move o traço nem obriga as formigas a se reposicionarem.
- **Menu:** quando cresce ou encolhe, muda de altura suavemente, quadro a quadro, em vez de saltar.
- **PWA:** atualização do cache.

## 5.16.250 · 19 de dezembro de 2026

- **Crie seu rastro:** ao abrir a edição, formigas e folhas deslizam para ficar exatamente embaixo do desenho (antes a prévia aparecia menor que o que as formigas formaram). Ao chamar de novo, tudo volta a crescer suavemente, sem saltos das folhas.
- **PWA:** atualização do cache.

## 5.16.249 · 19 de dezembro de 2026

- **Crie seu rastro:** sai o montinho de formigueiro do papel; as formigas voltam a entrar e sair pelas beiradas da tela, no ritmo solto de antes (sem fila).
- **Pular:** o botão não vira mais "Pular" durante a formação; para pular, toque duas vezes na tela.
- **PWA:** atualização do cache.

## 5.16.248 · 19 de dezembro de 2026

- **Borracha do Crie seu rastro:** agora apaga também o texto, e o pedaço apagado passa a fazer parte do traço ou do texto: acompanha mover, girar e redimensionar. Elementos apagados por inteiro saem da criação, e tocar numa parte apagada não seleciona mais o traço invisível. Passadas da borracha que não apagam nada não entram no desfazer.
- **Troca de folhas:** ao chamar as formigas de novo, as folhas que continuam com a mesma cor ficam no lugar. Uma operária de mãos vazias vem buscar cada folha que mudou de cor ou foi apagada e a leva embora; só depois chega a carregadora com a folha da nova cor.
- **Correção:** quando o painel mudava de tamanho logo depois de chamar as formigas, as folhas podiam trocar de linha (cores misturadas entre traços). Agora cada folha volta ao ponto mais próximo da mesma cor.
- **PWA:** atualização do cache.

## 5.16.247 · 13 de dezembro de 2026

- **Inverno em Observação:** recolhimento durante a estação inteira, inclusive no fim do inverno; saídas individuais limitadas a uma pequena equipe de coleta em emergência alimentar e clima seguro.
- **Defesa e escavação:** soldados patrulham internamente, expedições recreativas e novas obras aguardam a primavera; planos existentes são preservados.
- **PWA:** atualização do cache; regras de população anteriores mantidas.

## 5.16.246 · 13 de dezembro de 2026

- **Observação contemplativa:** posturas individuais, nascimentos espaçados e ritmo de reposição gradual, com desaceleração no inverno.
- **População:** limite adaptativo de 200 a 500 adultas no modo Observação; saves maiores convergem pelas baixas naturais, sem remoção artificial de formigas ou mudança de sua expectativa de vida. Pupas maduras aguardam vaga.
- **Desempenho:** elimina a aceleração de nascimentos proporcional ao tamanho da colônia e atualiza o cache.

## 5.16.245 · 13 de dezembro de 2026

- **Modo Observação:** até seis dias virtuais por ausência, com compressão de períodos longos e sem descartar progresso agendado após 45 segundos.
- **Saves:** preserva a dívida de simulação e os totais iniciais; a recuperação não vaza entre formigueiros.
- **População:** registra nascimentos e baixas no resumo após o avanço real da simulação.
- **PWA:** renova o cache da interface e da recuperação de ausência.

## 5.16.244 · 11 de dezembro de 2026

- **Terreno:** valida a cobertura dos blocos na criação, inclusive na resolução reduzida; quando a pintura falha, usa uma representação temporária da grade real e reconstrói os buffers gráficos.
- **Cache gráfico:** não redimensiona canvases que ainda podem estar sendo usados pelo navegador e recupera a pintura após perda de contexto.
- **PWA:** atualiza os arquivos publicados e remove caches antigos do jogo na ativação.
- A correção não altera população, zoom, escavações ou formato dos saves. Validação de sintaxe e testes unitários de cobertura realizados; reprodução visual da sessão afetada ainda pendente.

## 5.16.243 · 9 de dezembro de 2026

### Equilíbrio da colônia
- **Jardins:** um jardim novo só é cavado quando falta espaço de verdade, ou seja, quando os jardins estão cheios, há folhas esperando e mesmo assim a reserva de fungo não chega a uns 2 dias de consumo. Antes, jardim cheio era lido como falta de espaço e a colônia cavava jardins sem parar.
- **Fungo:** só nasce das folhas trazidas pelas formigas. Cuidar do jardim sem folha nova não cria mais fungo do nada. Ficou só um pequeno respiro quando a reserva está quase no fim.
- **Saciedade:**
  - a coleta diminui quando o estoque de folhas passa do que as jardineiras conseguem processar antes de apodrecer;
  - jardim farto também segura a coleta;
  - o reforço de coleta antes do inverno continua.
- **Trabalho real:** cada jardim ocupa só as jardineiras que têm o que fazer. O excedente fica livre e circula pelo ninho.
- **Consumo em colônias grandes:** o consumo por formiga cai um pouco nas colônias grandes, e assim os jardins crescem mais devagar que a população.
- **Câmaras menores e perto de onde são usadas:**
  - jardim perto dos jardins e da entrada;
  - berçário perto da rainha;
  - lixeira longe das crias.
- **Resultado (simulação de 73 dias no Modo Observação):** os jardins caíram de cerca de 2.000 para 324 células, as jardineiras de 76% para cerca de 40% das formigas, e o fungo passou a subir e descer com as estações.

### Animações
- **Rainha:** gira de forma contínua em profundidade, parada ou andando, sem os saltos das poses prontas.
- **Abertura:** as formigas têm o mesmo tamanho do começo ao fim (não encolhem ao formar o título), são maiores no celular e andam numa velocidade proporcional ao tamanho. A formação ficou mais calma.
- **Título:** o "e" de "Meu" e de "Formigueiro" ganhou olho e abertura maiores, para continuar legível com as formigas por cima.
- **Resolução dinâmica:** desce até a metade quando o aparelho está lento. A imagem fica mais suave, mas todos os elementos continuam na tela. Vale para os modos Automática e Econômica.

### Interface no PC e no celular
- **Janelas na horizontal no PC (tela larga):**
  - álbum, com o livro no formato original;
  - história da colônia, em que só a coluna da direita rola;
  - relatório, configurações, exportar PDF, conquistas e diário;
  - exploração, com a galeria à esquerda e o tabuleiro à direita.
- **Cabeçalho fixo de ponta a ponta em todas as janelas:** título, voltar e X sempre visíveis, com respiro embaixo.
- **Menu rápido:** só a lista do meio rola. O cabeçalho e o "Menu principal" ficam parados. Funciona com a rodinha do mouse.
- **Logo da tela inicial** um pouco mais abaixo.

### Avisos
- **Sino de avisos perdidos:** guarda os eventos, alertas, dicas e descobertas que saíram da tela sem você ver. Cada aviso mantém a cor e o botão de ação que tinha (Ver, Ajudar, Explorar, Ler, Ver tarefas). Os que deixam de valer somem sozinhos.
- **Avisos com janela aberta:** com uma janela, o menu, a exploração ou um passatempo aberto, os avisos do jogo esperam e aparecem quando você fecha.
- **"Enquanto você esteve fora":**
  - o card fica embaixo e já mostra saldo, nascimentos, despedidas e invasões, com números que batem entre si;
  - uma invasão em andamento termina dentro do resumo;
  - clicar fora fecha o card.

### Exportar PDF
- **Créditos discretos na última página:** "Criado por Davi Caetano" e o LinkedIn para sugestões, com link clicável. Ficam no rodapé da contracapa ou, sem ela, no pé da última folha.

### Como jogar
- **Livro com capa:** o guia virou um livro, com o som de virar página.
- **Lição nova:** o Modo Observação.
- **Ampulheta:** redesenhada com vidro, madeira e areia caindo.
- **Gesto de zoom:** ilustrado com uma mão fazendo pinça no celular.

### Som
- **Som ambiente:** começa em 70%. Quem nunca mexeu no ajuste recebe o novo padrão uma vez.

---

## 5.16.200 a 5.16.215 · 8 de dezembro de 2026
- **Modo Observação para sempre:**
  - teto de população medido pelo desempenho do aparelho, para a colônia amadurecer;
  - obras travadas são desfeitas sozinhas;
  - o jardim nunca passa fome com folha no estoque;
  - recuperação do tempo fora em modo acelerado.
- **Tesouros e diário:** tesouros escondidos na terra ainda não cavada e visitantes raros. O álbum virou "Álbum e diário", com coleção de itens.
- **Memorial:** as formigas de destaque que morrem ganham estrela e uma página de memória na História da colônia.
- **PDF personalizado do álbum, do relatório e do livro:** capa, temas e dedicatória, com o PDF refeito sozinho a cada mudança.
- **Jogo pausado:** com qualquer janela ou submenu aberto, o jogo pausa.
- **Configurações de áudio:** botões para ouvir exemplos de cada som.
- **Vento:** formigas cortando, borboletas, joaninhas, pulgões e gafanhotos acompanham o balanço das folhas.
- **Desempenho:** sem travadas na abertura nem no Modo Observação (grama, blocos de terreno e cache de poses).

## 5.16.123 a 5.16.199 · 6 e 7 de dezembro de 2026
- **Crie seu rastro:** editor de desenho e texto em que as formigas formam o que você escreve, com marca d'água e exportação.
- **Câmera e fotos:** visor com zoom, revelação estilo Polaroid e o mundo inteiro congelado durante a foto.
- **Modo Observação salvo no save:** com comportamento sazonal autônomo, relógio corrigido e nascimentos e mortes no resumo.
- **Título:** a fonte Archivo Black vem incluída no jogo.

## 5.16.1 a 5.16.122 · 2 a 6 de dezembro de 2026
- **Cuidados interativos:** faxina, água, alimento das larvas e recorte do jardim, com sons de recompensa.
- **Trilhas de feromônio** desenháveis e resgates em túneis bloqueados.
- **Exploração em tabuleiro:** expedições iluminadas por spotlights, com marcos no álbum e alimentos raros.
- **Vida social das formigas:** experiência individual e novas descobertas no diário.
- **Gafanhoto e mosca em 2,5D**, com perspectivas e viradas anatômicas.
- **Granizo**, monte de terra em cone e a ferramenta "Que é isso?".
- **IA escalonada** e salvamento assíncrono, para colônias grandes rodarem lisas.

## 5.0 a 5.6 · 1 e 2 de dezembro de 2026
- **5.0:**
  - locomoção orientada e tráfego nos túneis;
  - rainha com cuidados reais;
  - coleta em fragmentos;
  - registro de baixas.
- **5.0.14 Teias e Desafios:**
  - aranha-lobo rara;
  - minhocas que obstruem galerias;
  - combate equilibrado.
- **Revoada com bitus e içás:** preparação e saída real.
- **Fauna e flora:** grilos e gafanhotos com objetivos (comer folhas, fugir), joaninhas contra pulgões e novas conquistas ecológicas.
- **Memória individual:** cada formiga tem a sua, com perfil na inspeção.
- **PWA:** o jogo pode ser instalado como aplicativo.
- **Até 10 mil adultas**, com reprodução conforme espaço e alimento.

## 4.3 · ecossistema vivo
- Estações, diretor de eventos permanentes, criaturas e obstáculos físicos, relatório da colônia e novas descobertas. Detalhes no README.

## 3.0 · formigueiro vivo
- Abertura com formigas, terra escavável, arte pintada, formigas animadas, economia do fungo, câmaras, eventos e diário. Detalhes no README.

## 0.3 a 2.0 · 27 a 29 de novembro de 2026
- **Primeiras versões publicadas:** reformulação 2D, contas com save na nuvem, os 3 espaços de formigueiro e o menu principal.
