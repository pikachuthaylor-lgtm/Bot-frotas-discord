# Projeto Igris — especificação do VØID (2026-12-12)

Bot Discord Igris, Cavaleiro das Sombras de Solo Leveling. Node.js, discord.js, GitHub pikachuthaylor-lgtm/Bot-frotas-discord, Railway do VØID, PostgreSQL. Não simplificar nem remover funcionalidades sem autorização do VØID. Trabalhar por fases testadas.

## Identidade
- Comandos: **todos slash (`/`)** — decisão do VØID em 2026-12-12, substituindo o prefixo original `!` (legado desligado por padrão, só volta com `PREFIX_ENABLED=true`)
- Personalidade: leal, formal, respeitoso, inteligente, estratégico. Trata proprietário como "meu senhor" e membros com cargo Developer como autoridades; lealdade a todos os desenvolvedores.
- Frase: "Às suas ordens, meu senhor. Sua vontade é minha prioridade."
- Visual: **Estilo 3, anime limpo dourado** (escolhido pelo VØID em 2026-12-12, pensando nas frotas): dourado #C9A227 principal, carmesim #8B0000 como acento (Central/status/perigo), preto, banner DINASTIA CARMESIM próprio, títulos limpos, campos lado a lado, rodapé "Dinastia Carmesim · Igris".

## Configuração
- Servidor ID: 1495972559378976828
- Cargo Developer ID: 1542329592079974542
- Canal de logs das frotas: 1573845871806779563
- Comandos: slash (`/`); prefixo `!` desligado por padrão (`PREFIX_ENABLED=false`)

## Comandos gerais
- !igris apresentação; !igris @membro análise humorística; !ajuda painel completo atualizado; !userinfo @membro (nome, ID, entrada no servidor, frota); !anunciar anúncios administrativos.

## Zoação
- !zoar @membro categoria; categorias: geral, humilhacao, gay, gamer, azarado, lerdo, otaku, romance, especial.
- 30–50 respostas próprias aleatórias por categoria, embeds, GIFs/imagens, apagar comando quando possível, nunca misturar categorias. Romance caía em Deboche antes: testar cada categoria. Humor engraçado, sem ataques discriminatórios.

## Julgamento
- !julgar @membro: julgamentos aleatórios sem piedade, referências a One Piece e Rell Seas, embeds engraçados.

## Moderação
- !apagar @membro 20; !apagar ALL 50. 1–100 mensagens, exige Developer e permissão adequada, ALL maiúsculas/minúsculas, respeitar API (bulk delete só <14 dias), apagar comando quando possível, confirmar operação.

## Saudações
- !bomdia, !boatarde, !boanoite; 50–100 variações cada, embeds/imagens/GIFs. Modelo bom dia: "BOM DIA, CENTRAL! A CENTRAL DE IGRIS ESTÁ ONLINE. Sistema: ONLINE / Igris: ATIVO / Sanidade: QUESTIONÁVEL". Não depender de GIFs quebrados nem só imagens do Obito.

## Frotas
- PURIN, BLOODLINES, DELTA, SOL, CARMESIM. Uma frota por membro, escolha permanente (regra original). Painel de botões 3 na primeira linha e 2 na segunda. Registrar escolhas no canal 1573845871806779563. Preservar dados, impedir alteração não autorizada.

## XP e ranking
- XP por atividade, níveis, ranking, consulta de nível, banco persistente. Não zerar sem autorização.

## Sombras
- Companheiros de estimação, uma por usuário. Comandos confirmados: !adotar, !sombra, !alimentar, !agua, !carinho, !dormir, !treinar, !descansar. !banho e !brincar NÃO confirmados.
- Campos: nome, classe, nível, experiência, fome, sede, energia, felicidade, estado atual, histórico de treinamento.
- Alimentar reduz fome; água reduz sede; carinho aumenta felicidade; dormir/descansar recuperam energia; treinar aumenta atributos e XP.
- Embeds estilo interface de anime, barras, imagens. Treinamento atualiza a mesma mensagem 1/3 → 2/3 → 3/3, sem duplicar.
- Já implementado antes desta spec: invocação aleatória com raridade (decisão do VØID), /invocar, /minha-sombra, cuidados por botões, moedas, ranking de sombras, PostgreSQL. Integrar, não descartar.
- PvP de sombras estilo Pokémon: pedido pelo VØID em 2026-12-12, fase posterior.

## Central de Comando
- Mensagens administrativas: central ligada, manutenção, desligada, reativada. Personalidade militar/formal.

## Organização e regras
- Módulos: commands/general, commands/moderation, commands/fun, commands/fleets, commands/shadows, events, database, services, utils, config. README de instalação/deploy.
- Sem comandos falsos, sem pseudocódigo, sem perder dados em reinício, permissões em comandos administrativos, embeds elaborados, !ajuda atualizado, testar antes de concluir. Tokens só em variáveis de ambiente.

## Fases
1 Estrutura/conexão (feita), 2 GitHub/Railway/banco (feita), 3 permissões e gerais, 4 zoação/julgamento/saudações, 5 frotas, 6 XP/ranking, 7 sombras (base feita, expandir), 8 testes/correções.

## Atualizações 2026-12-12
- Os cargos das cinco frotas já existem no servidor do chefe: o Igris deve localizar os cargos existentes pelo nome (ou IDs configuráveis) e atribuir, nunca criar cargos duplicados.
- O Igris vai para o servidor do chefe do VØID: cuidado extra, permissões mínimas (sem Administrador lá), testar antes no servidor próprio, nada destrutivo sem confirmação e permissão conferida.

## Atualização 2026-12-12 — tudo com slash (/)
- VØID pediu: "colocar todos os códigos com / em vez de !".
- Lista final de slash: /igris [membro], /ajuda, /userinfo [membro],
  /anunciar texto [canal], /central status, /invocar, /minha-sombra,
  /ranking-sombras, /zoar, /julgar, /bomdia, /boatarde, /boanoite, /apagar.
  Fases futuras (frotas, XP, sombras completas, PvP) também nascem slash:
  ex. /adotar, /sombra, /alimentar, /agua, /carinho, /dormir, /treinar,
  /descansar — nunca comandos novos com !.
- Prefixo desligado por padrão: mensagens com ! não executam comandos.
  O código legado fica dormente e só reativa com PREFIX_ENABLED=true.
- Ajuda (/ajuda e botão Ajuda) lista só slash; painel da Central mostra
  "Comandos: / (slash)".
- Login sem MessageContent/GuildMessages: intents principais são Guilds +
  GuildMembers (fallback só Guilds). Message Content Intent não é mais
  necessária. XP futuro por atividade será por contagem, sem ler conteúdo.
- Segurança mantida: /anunciar e /central só dono/Developer, recusa
  ephemeral, anúncio neutraliza @everyone/@here, permissão do bot conferida.

## Atualização 2026-12-12 — Fase 5 (frotas) implementada
- Slash: /frotas (painel 3+2 com contagens, botão 🏴 Frotas na Central),
  /painel-frotas (Developer/dono publica painel fixo), /frota-resetar membro
  (Developer/dono, confirmação em botão).
- Banco: igris_fleets (guild_id+user_id PK, fleet, chosen_at), setFleet
  nunca sobrescreve (escolha permanente), deleteFleet só no reset.
- Cargos já existentes, nunca criar: nome exato case-insensitive ou ID em
  FLEET_ROLE_PURIN/BLOODLINES/DELTA/SOL/CARMESIM (ID configurado é
  autoritativo, sem fallback para nome).
- Segurança: confirmação em dois cliques; checagens antes de mexer (sem
  frota no banco, sem cargo de frota no membro, cargo localizado, Manage
  Roles, hierarquia do bot acima dos cargos de frota); ordem checagens ->
  cargo -> banco -> log, com rollback do cargo se o banco falhar; log no
  canal de frotas sem ping, falha de log não desfaz a escolha.
- Reset: remove cargos antes de apagar o registro; sem permissão/hierarquia
  para remover, registro fica intacto (sem inconsistência).
- Permissões necessárias: Manage Roles + cargo do Igris acima dos cinco
  cargos de frota + acesso ao canal de logs. Sem Administrador.
- IDs dos cargos de frota no servidor (2026-12-12): PURIN 1564349625681445066, BLOODLINES 1564327394838446170, DELTA 1564330084880359424, SOL 1564389092739780702, CARMESIM 1564331607110721546. Configurados como FLEET_ROLE_* no Railway porque a busca por nome não encontrou os cargos.
- Cargo de entrada DINASTIA CARMESIM: 1508495133648224266. Painel de frotas é fixo no canal de frotas; quem tem esse cargo vai lá e escolhe a frota.

## Atualização 2026-12-12 — painel fixo de frotas + DINASTIA CARMESIM
- O painel de frotas fica PARADO (fixo) no canal de frotas: /painel-frotas
  (Developer/dono) publica a mensagem pública e salva a referência
  (guild/canal/mensagem) no banco (igris_fleet_panels). Não é painel
  individual que apaga. Republicar substitui a referência; o painel
  antigo continua existindo mas deixa de ser o oficial.
- Contagens por frota e total geral do painel oficial se atualizam
  sozinhas após cada escolha confirmada e após reset, editando a
  mensagem oficial. Painel sumido/sem permissão não quebra escolha/reset.
- Confirmação continua ephemeral só para quem clicou; o painel público
  nunca é apagado nem editado além das contagens.
- Cargo de entrada DINASTIA CARMESIM: ID 1508495133648224266 (passado pelo
  VØID), padrão no config e aceito via env DINASTIA_CARMESIM_ROLE_ID
  (env vazia desativa o gate). Gate ativo por padrão: só quem tem o cargo
  confirma escolha de frota; sem ele, aviso ephemeral formal e nada salvo.
  O bot nunca atribui nem remove esse cargo.
- /frotas individual continua como consulta ephemeral; caminho principal
  é o painel fixo no canal de frotas. Botão Frotas na Central continua.

## Atualização 2026-12-12 — estética Dinastia Carmesim (Estilo 3)
- VØID escolheu o "Estilo 3, anime limpo dourado" pensando nas frotas.
  Tema centralizado em src/identity.js: dourado #C9A227 principal,
  carmesim #8B0000 acento, preto, rodapé "Dinastia Carmesim · Igris",
  títulos limpos (no máximo um símbolo).
- Banner próprio assets/banner-dinastia.png (gerado por
  scripts/gerar-banner.py, arte original sem imagem externa), anexado
  via attachment:// na Central /igris, painel de frotas (fixo e
  /frotas) e ajuda. Edições do painel fixo/Central não duplicam o
  anexo: só anexa na abertura/publicação ou se a mensagem ainda não
  tiver anexo. Painel de frotas já publicado antes do redesign deve
  ser republicado com /painel-frotas para pegar o visual novo completo.
- Cada frota com cor e símbolo próprios; painel com campos inline por
  frota + total; confirmação, sucesso e log na cor da frota.
- Sombras: cartão em grade (nível/rank/moedas, stats inline, barra de
  XP e de cuidados), cor da raridade mantida.
- Nenhuma regra, comando, customId, permissão ou banco foi alterado:
  só estética e textos de apresentação.

## Atualização 2026-12-12 — botões de frota grandes e coloridos
- VØID aprovou o painel novo e pediu melhorar os botões com os três:
  coloridos por frota, um por linha e emojis personalizados do servidor.
  Isso substitui o layout 3+2 anterior no painel fixo e no /frotas.
- Layout: 5 linhas, um botão por linha (limite de linhas do Discord),
  largo e fácil de tocar no celular. Cores possíveis do Discord:
  PURIN azul (Primary), BLOODLINES vermelho (Danger), DELTA azul
  (Primary), SOL verde (Success), CARMESIM vermelho (Danger). Nenhum
  botão de frota cinza. CustomIds inalterados (frota:escolher:<FROTA>).
- Emojis personalizados opcionais via FLEET_EMOJI_PURIN,
  FLEET_EMOJI_BLOODLINES, FLEET_EMOJI_DELTA, FLEET_EMOJI_SOL e
  FLEET_EMOJI_CARMESIM. Aceita ID numérico puro (17-20 dígitos) ou
  código do Discord <:nome:id> / <a:nome:id>. Quando válido, aparece
  no botão e no campo da frota no painel; vazio ou inválido volta ao
  emoji unicode padrão sem quebrar. Para descobrir o código, o VØID
  digita \:nome_do_emoji: no Discord e envia: a mensagem mostra o
  código para copiar. Depois de configurar os IDs no Railway e
  reiniciar, republicar o painel fixo com /painel-frotas.
- Confirmação continua verde/vermelho como estava; Central sem mudança
  de layout. Nenhuma regra, permissão ou banco foi alterado.

## Atualização 2026-12-12 — botões de frota clean (substitui a anterior)
- VØID viu os botões coloridos um por linha ao vivo, não gostou ("quero
  um negócio mais clean") e escolheu o "Clean 2": botões todos cinza
  elegantes (Secondary), dois por linha (2+2+1 — PURIN/BLOODLINES,
  DELTA/SOL, CARMESIM), sem cores brigando com o dourado do painel.
  Isso substitui a atualização "botões de frota grandes e coloridos"
  acima no painel fixo e no /frotas.
- CustomIds inalterados (frota:escolher:<FROTA>); emojis personalizados
  via FLEET_EMOJI_* continuam funcionando no botão e no campo do painel;
  confirmação continua verde/vermelho; Central sem mudança. Nenhuma
  regra, permissão ou banco foi alterado: só o visual dos botões.
- Para o painel já publicado pegar o visual novo, republicar com
  /painel-frotas no canal de frotas (o antigo pode ser apagado à mão).
- Ajuste de largura (print do VØID): os botões clean ficaram cada um do
  tamanho do nome, diferente da prévia Clean 2 (largos e iguais). Como o
  Discord não estica botão, os labels ganharam preenchimento invisível
  U+2800 dos dois lados (nomes curtos ganham mais), igualando a largura
  visual dos pares e deixando o CARMESIM largo como os de cima.

## Atualização 2026-12-12 — log de frotas no estilo do bot antigo
- VØID mandou print do log do bot antigo (canal registro-frotas) e
  corrigiu: não é para ser igualzinho, é para ser mais nesse estilo
  (vermelho/preto, Central Carmesim, registro oficial) com a nossa
  identidade. Ele mandou a foto original da arte CENTRAL CARMESIM
  (assets/central-carmesim-log.jpg, 977x1000), embutida em base64 em
  src/assets/central-log.js (mesmo padrão do banner), anexada como
  attachment://central-carmesim-log.jpg — sem depender de arquivo solto
  em runtime.
- Entrada: mensagem menciona só o membro (@membro, allowedMentions
  users:[id], nunca everyone); embed carmesim com autor
  "IGRIS · CENTRAL CARMESIM", título "⚔️ Entrada registrada", campos
  MEMBRO (username, fallback menção) e FROTA (🔴 + nome), descrição
  "✅ Entrada realizada com sucesso." + lema da frota, imagem grande e
  rodapé "REGISTRO OFICIAL | DD/MM/AAAA HH:MM · Dinastia Carmesim"
  (America/Sao_Paulo).
- Reset: mesmo padrão visual, título "♻️ Reset de frota" e texto
  próprio, para não confundir com entrada. Falha de log continua nunca
  desfazendo escolha/reset. Nenhuma regra de escolha/reset foi alterada.
