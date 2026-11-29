# Meu, Formigueiro

Simulador pintado de um formigueiro de saúvas. Você cava túneis, cultiva o jardim de fungos, cuida da cria e defende a colônia.

**Jogar:** https://odavicaetano.github.io/meu-formigueiro/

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

## Contas e save na nuvem

- Menu estilo videogame: depois que as formigas escrevem o título, aparecem o jogador e **3 espaços de formigueiro** (criar com rainha ou já formado, renomear, apagar). Dá para entrar em outra conta pelo próprio menu.
- Conta só com **usuário e senha** (um @ sem espaços). O e-mail é opcional, serve só para recuperar a senha e fica **criptografado** (AES-GCM) no banco. A senha é guardada pelo Supabase Auth com hash.
- **Excluir conta** apaga o usuário, o perfil e todos os formigueiros do Supabase.
- O save é gravado no aparelho na hora e enviado ao Supabase poucos segundos depois de cada ação (e a cada 10 s de jogo), comprimido (gzip + base64, ~3–4 KB por colônia). O terreno é regenerado a partir da semente; o save guarda só o que o jogador mudou.
- Quem joga sem conta e depois cria uma leva os formigueiros junto; em outro aparelho vale o save mais recente de cada espaço.
- Banco: `supabase/migrations/` (tabelas `profiles`, `saves` e `reset_codes`, com RLS: cada jogador só acessa o próprio save).
- Funções: `criar-conta` (cadastro sem confirmação de e-mail), `conta` (e-mail criptografado e exclusão de conta) e `recuperar-senha` (código de 6 dígitos, 10 min, 5 tentativas), em `supabase/functions/`.
- **Recuperação por e-mail:** para ativar, crie uma conta no [Resend](https://resend.com), verifique um domínio e defina os segredos `RESEND_API_KEY` e `RESEND_FROM` (ex.: `Meu, Formigueiro <nao-responda@seudominio.com.br>`) nas Edge Functions do projeto. Sem isso, o restante funciona e o jogo avisa que a recuperação ainda não está ativa.
- Configuração do cliente em `js/cloud-config.js` (URL e chave pública do projeto).

## Estrutura

```
index.html      marcação do menu, HUD e modais
style.css       visual da interface
js/util.js      utilitários e gerador com semente
js/world.js     grade de solo, campos de distância (BFS), água
js/paint.js     texturas pintadas, composição do solo, céu e grama
js/ant-art.js   desenho de formigas, cria, plantas e pássaro
js/audio.js     sons procedurais (WebAudio)
js/sim.js       IA das formigas, cria, fungo, eventos
js/content.js   curiosidades e objetivos
js/intro.js     tela de abertura: formigas que formam o título
js/cloud.js     contas e acesso ao Supabase (sem bibliotecas)
js/slots.js     os 3 espaços de formigueiro (aparelho + nuvem)
js/menu.js      menu principal estilo videogame
js/ui.js        render, câmera, entrada, intro, HUD e salvamento
```

A versão anterior (2.0.1) continua no histórico do git.

## Referências de desenvolvimento

- Santos, Cristina. *A vida secreta das formigas*. Ilustrações de Leandro Lopes. Cortez, 2010.
- Baccaro, F. B. et al. *Guia para os gêneros de formigas do Brasil*. INPA, 2015. DOI: https://doi.org/10.5281/zenodo.32912
- Mirex-S. *Ciclo de vida de um formigueiro*. Ficha informativa sobre cortadeiras, com apoio do Prof. L. C. Forti (UNESP).

A simulação adapta os comportamentos e comprime o tempo biológico para fins recreativos. Os textos do diário são paráfrases e os PDFs não são redistribuídos.

## Execução

Abra `index.html` num navegador moderno ou publique a raiz no GitHub Pages. O jogo não depende de CDN.
