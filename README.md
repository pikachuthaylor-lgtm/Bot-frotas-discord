# 🖤 Igris — Bot de Sombras (VØID)

Bot de Discord feito do zero para o perfil **VØID**, separado de qualquer outro projeto.
Sistema de pets: cada pessoa tem **uma** sombra do Jinwoo, obtida por invocação aleatória
com raridade, que precisa de cuidados diários. PvP estilo Pokémon vem em etapa futura —
os atributos e golpes já estão estruturados para isso.

## Sombras (Etapa 1, online)

- `/igris` — **Central de Comando** (comando principal, sem depender de prefixo):
  embed dourado Dinastia Carmesim com banner, status real e botões 🖤 Minha sombra, ⚔️ Invocar sombra,
  📜 Ajuda, 👤 Meu perfil e 🏆 Ranking (respostas pessoais ephemeral), mais o
  controle de status da Central (Ligada/Manutenção/Desligada/Reativada), visível
  para todos e operável só por dono/Developer
- `/ajuda` — painel com todas as ordens implementadas (só slash)
- `/userinfo [membro]` — informações do membro e sua frota
- `/frotas` — painel das cinco frotas com contagens (escolha permanente)
- `/invocar` — invocação com suspense ("Erga-se...") e raridade:
  Comum 55% · Incomum 25% · Raro 12% · Épico 5,5% · Lendário 2% · Mítico 0,5%
- `/minha-sombra` — cartão da sombra (nível, rank E–S, HP/ATK/DEF/SPD, fome/energia/felicidade)
  com botões **Alimentar, Treinar, Descansar, Brincar** (cooldowns próprios, XP e moedas)
- Status decaem com o tempo; sombra negligenciada ganha metade do XP, mas nunca morre
- Moedas: saldo inicial + ganho ao cuidar (teto diário anti-farm)
- **Liberar sombra** com confirmação em dois cliques e custo em moedas, para invocar outra
- `/ranking-sombras` — top 10 do servidor por XP/nível

## Fase 3 — Identidade e comandos gerais (tudo slash)

Identidade **anime limpo dourado** (Estilo 3, escolhido pelo VØID): dourado `#C9A227` principal, carmesim `#8B0000` como acento, preto, banner próprio `assets/banner-dinastia.png` nos painéis principais, rodapé "Dinastia Carmesim · Igris", personalidade formal e leal: dono do
servidor e cargo **Developer** são autoridades ("meu senhor").

**Decisão do VØID (2026-12-12): todos os comandos são slash (`/`).** O
prefixo `!` original está **desligado por padrão** — mensagens com `!` não
executam nada. O código legado continua no projeto e só reativa com
`PREFIX_ENABLED=true` (aí ele volta a precisar da Message Content Intent).

- `/igris` — Central de Comando com status real e botões
- `/igris membro` — análise humorística do membro
- `/ajuda` — painel gerado do registro real de slash commands;
  nunca lista comando não implementado nem comando com `!`
- `/userinfo [membro]` — nome, ID, entrada no servidor, conta criada,
  cargos e frota real (Fase 5); sem escolha, "Sem frota"
- `/anunciar texto [canal]` — comunicado da Central (só Developer/dono),
  confirmação ephemeral, `@everyone`/`@here` neutralizados
- `/central status` — Ligada/Manutenção/Desligada/Reativada (só
  Developer/dono), persistido no banco; os botões da Central fazem o mesmo.
  Em manutenção/desligada, a diversão slash respeita o status para membros
  comuns; sombras nunca param.
- DMs são ignoradas: o Igris serve ao servidor.

## Fase 4 — Zoação, julgamento, saudações e moderação

Humor leve a moderado, com deboche de gameplay (servidor de humor/Rell Seas).
Limites: sem slurs, sem ataque discriminatório, sem ameaça real, sem
humilhação sobre aparência/família. A categoria `gay` é brincadeira de
estilo/diva, nunca ofensa à orientação; romance é deboche romântico leve.

- `/zoar membro categoria` — categorias
  `geral, humilhacao, gay, gamer, azarado, lerdo, otaku, romance, especial`,
  32 respostas próprias por categoria, sem misturar (romance isolado por
  teste). Cooldown de 10s por usuário, compartilhado entre prefixo e slash.
  Pinga só o alvo, nunca `@everyone`. GIF opcional via `ZOAR_GIF_URL`
  (https); sem a variável, nenhum GIF é usado.
- `/julgar membro` — Tribunal da Central, 60 combinações
  de acusação/pena com referências a One Piece/Rell Seas. Cooldown de 10s.
- `/bomdia`, `/boatarde`, `/boanoite` — 64–65 variações
  por período (o modelo da especificação está incluído no bom dia).
  Cooldown de 15s.
- Em manutenção/desligada, a diversão slash também respeita o status para
  membros comuns; sombras nunca param.

### Moderação: `/apagar` (travas máximas)

- `/apagar quantidade [membro] [tudo]` (`tudo` equivale ao ALL). De 1 a 100
  mensagens, só no canal atual.
- Exige **os dois**: cargo Developer/dono **e** permissão Gerenciar
  Mensagens de quem chama. O `/apagar` ainda só aparece para quem tem
  Gerenciar Mensagens.
- O bot confere a própria permissão no canal (ver canal, ler histórico,
  gerenciar mensagens) de forma estrita: se não confirmar, **não apaga nada**.
- **Mensagens fixadas nunca são apagadas.** Mensagens com mais de 14 dias
  não entram no bulk delete do Discord e são ignoradas; a confirmação diz
  quantas foram apagadas de fato.
- `tudo` ou mais de 20 mensagens exige **confirmação em botão** (30 segundos,
  uso único, só quem chamou confirma; permissões são revalidadas ao confirmar).
- A confirmação é ephemeral. Log no console sem conteúdo das mensagens.
- Teste **sempre em canal de teste** antes de usar em canal de verdade.

## Fase 5 — Frotas (escolha permanente)

Cinco frotas: **PURIN, BLOODLINES, DELTA, SOL e CARMESIM**. Uma por membro,
escolha **permanente**.

- **Caminho principal: o painel fixo no canal de frotas.** Um Developer
  publica com `/painel-frotas` **dentro do canal de frotas** e a mensagem
  fica parada lá — não é painel individual que apaga. Quem tem o cargo
  **DINASTIA CARMESIM** vai até ela e clica na frota; a confirmação aparece
  só para quem clicou (ephemeral) e o painel público só muda as contagens.
- `/frotas` — consulta individual (ephemeral) com o mesmo painel do painel
  fixo. Também há o botão **🏴 Frotas** na Central (`/igris`). Quem já tem
  frota vê a sua no painel e não consegue trocar.
- **Botões das frotas (visual clean):** todos cinza (Secondary), dois por
  linha (**2+2+1** — PURIN/BLOODLINES, DELTA/SOL, CARMESIM), sem cores
  brigando com o dourado do painel. O VØID testou botões coloridos um por
  linha, não gostou e escolheu esse visual clean equilibrado. Como o
  Discord não estica botão, os labels são preenchidos com espaços
  invisíveis (U+2800) para os pares ficarem largos e do mesmo tamanho.
- **Emojis personalizados das frotas (opcional):** defina
  `FLEET_EMOJI_PURIN`, `FLEET_EMOJI_BLOODLINES`, `FLEET_EMOJI_DELTA`,
  `FLEET_EMOJI_SOL` e/ou `FLEET_EMOJI_CARMESIM` com o ID numérico puro do
  emoji ou com o código do Discord (`<:nome:id>` ou `<a:nome:id>` para
  animado). O emoji aparece no botão e no campo da frota no painel. Para
  descobrir o código, digite `\:nome_do_emoji:` no Discord e envie: a
  mensagem mostra o código para copiar (ou copie só o ID). Variável vazia
  ou inválida não quebra nada: volta o emoji padrão da frota. Depois de
  configurar no Railway e reiniciar, republique o painel fixo com
  `/painel-frotas` para ele pegar os emojis novos na hora.
- Escolher exige **confirmação em dois cliques** ("escolha permanente, tem
  certeza?"), só de quem clicou, com validade de 60 segundos.
- **Os cargos das frotas já existem no servidor — o Igris nunca cria cargo.**
  Ele localiza o cargo pelo nome exato (sem diferenciar maiúsculas) ou pelo
  ID configurado em `FLEET_ROLE_PURIN`, `FLEET_ROLE_BLOODLINES`,
  `FLEET_ROLE_DELTA`, `FLEET_ROLE_SOL`, `FLEET_ROLE_CARMESIM`.
- Antes de qualquer mudança, ele confere: membro ainda sem frota no banco,
  nenhum cargo de frota já no membro, cargo localizado, bot com
  **Gerenciar Cargos (Manage Roles)** e **cargo do Igris acima dos cargos de
  frota** na hierarquia. Qualquer checagem falhando = nada é salvo, nenhum
  cargo é mexido, e o membro recebe o motivo em mensagem só para ele.
- Ordem segura: checagens → atribuir cargo → salvar no banco → log. Se
  salvar falhar, o cargo atribuído é removido (rollback).
- Cada escolha é registrada no canal `FLEET_LOG_CHANNEL_ID` no estilo do
  log do bot antigo, com a nossa identidade (vermelho/preto, Central
  Carmesim): a mensagem menciona só o membro, e o embed carmesim traz
  topo "IGRIS · CENTRAL CARMESIM", título "⚔️ Entrada registrada",
  campos **MEMBRO** (username) e **FROTA** (🔴 + nome), linha de sucesso
  com o lema da frota, a arte grande CENTRAL CARMESIM (foto original do
  VØID, embutida em base64 em `src/assets/central-log.js`) e rodapé
  "REGISTRO OFICIAL | DD/MM/AAAA HH:MM · Dinastia Carmesim" no horário de
  São Paulo. O reset é logado no mesmo padrão visual, com título
  "♻️ Reset de frota". Se o canal estiver inacessível, a escolha continua
  válida e o aviso vai para os logs do bot.
- `/painel-frotas` — só dono/Developer: publica o **painel fixo oficial**
  no canal atual e salva a referência (servidor/canal/mensagem) no banco
  (`igris_fleet_panels`). As contagens por frota e o total geral se
  atualizam sozinhas após cada escolha e cada reset, editando essa
  mensagem. Republicar substitui a referência: o painel antigo continua
  na tela, mas deixa de ser o oficial (apague-o à mão). Se a mensagem
  oficial sumir ou o bot perder acesso ao canal, a escolha/reset continua
  válida e o aviso vai para os logs — basta republicar.
- **Cargo de entrada DINASTIA CARMESIM** (`DINASTIA_CARMESIM_ROLE_ID`,
  padrão `1508495133648224266`): só quem tem esse cargo confirma escolha
  de frota; sem ele, o membro recebe aviso só para ele e nada é salvo.
  O bot **nunca atribui nem remove** esse cargo. Para desativar o gate,
  defina a variável vazia (`DINASTIA_CARMESIM_ROLE_ID=`).
- `/frota-resetar membro` — só dono/Developer, com confirmação em botão:
  remove o(s) cargo(s) de frota e apaga o registro, liberando nova escolha.
  Se não puder remover o cargo (permissão/hierarquia), o registro **não** é
  apagado, para nunca deixar o membro inconsistente. Reset também é logado.
- `/userinfo` e **Meu perfil** mostram a frota real do membro.

### Permissões que as frotas exigem no servidor

Além das permissões mínimas, para as frotas funcionarem o Igris precisa de:

1. **Gerenciar Cargos (Manage Roles)** no convite/cargo do bot.
2. **O cargo do Igris acima dos cinco cargos de frota** na lista de cargos
   do servidor (Configurações do servidor → Cargos). Abaixo deles, o
   Discord recusa atribuir/remover e o bot avisa sem salvar nada.
3. Acesso de leitura/escrita ao canal de logs das frotas
   (`FLEET_LOG_CHANNEL_ID`): ver canal, enviar mensagens e embeds.
4. Os cinco cargos existindo com os nomes exatos PURIN, BLOODLINES, DELTA,
   SOL e CARMESIM — ou os IDs deles nas variáveis `FLEET_ROLE_*`.

Sem Administrador: Gerenciar Cargos + hierarquia correta bastam.

### Intents (sem ler mensagens)

Como tudo é slash, o Igris **não pede Message Content Intent nem
GuildMessages**: o login principal usa só `Guilds` + `GuildMembers`
(Server Members ajuda o `/userinfo`). Se a Server Members Intent estiver
desligada no
[Discord Developer Portal](https://discord.com/developers/applications) →
aplicativo Igris → aba **Bot** → **Privileged Gateway Intents**, ele **não
cai**: sobe só com `Guilds`, slash funcionando, e avisa nos logs. A Message
Content Intent pode ficar desligada — ela só seria necessária se o prefixo
legado fosse reativado com `PREFIX_ENABLED=true`.

### Segurança em servidor de terceiros (sem Administrador)

O Igris foi feito para entrar em servidor alheio sem dar problema:

- **Nunca presume Administrador.** Permissões mínimas recomendadas no convite:
  `View Channel`, `Send Messages`, `Embed Links`, `Read Message History`,
  `Use Slash Commands`, `Manage Messages` (moderação `/apagar`) e
  `Manage Roles` (frotas, com o cargo do bot acima dos cargos de frota).
  Nada além disso.
- Ações administrativas (`/anunciar`, `/central`) exigem Developer/dono **e**
  conferem a permissão do próprio bot no canal antes de agir. Sem permissão:
  erro formal para quem chamou, nenhuma ação executada, sem crash.
- Nada é apagado além do que a moderação autorizada pedir, sempre com
  permissão conferida e fixadas preservadas.
- Anúncios neutralizam `@everyone`/`@here` e usam `allowedMentions: none`:
  nunca pingam o servidor inteiro.
- Erros da API do Discord são tratados sem derrubar o bot, e comandos de
  membros comuns não disparam nada destrutivo.
- Recomendação: testar primeiro no servidor próprio e só depois levar ao
  servidor de terceiros, com o cargo do bot abaixo dos cargos da equipe.

## Como rodar

Pré-requisitos: Node.js 18+ e um aplicativo de bot criado no
[Discord Developer Portal](https://discord.com/developers/applications)
(aba **Bot** → token; convide o bot com os escopos `bot` e `applications.commands`).

```bash
npm install
npm test        # testes da lógica e do banco local
npm start
```

Sem `DISCORD_TOKEN`, o bot encerra com uma mensagem clara. **Nunca cole o token no chat
nem commite no GitHub** — ele vive só nas variáveis de ambiente.

## Variáveis de ambiente

| Variável | Obrigatória | Para quê |
|---|---|---|
| `DISCORD_TOKEN` | Sim | Token do bot do Discord |
| `CLIENT_ID` | Não | ID do aplicativo (se vazio, usa o ID do próprio bot) |
| `GUILD_ID` | Não | Servidor principal (padrão da especificação). Slash commands registram nele e aparecem na hora |
| `DEVELOPER_ROLE_ID` | Não | Cargo Developer = autoridade (padrão da especificação) |
| `FLEET_LOG_CHANNEL_ID` | Não | Canal de logs das frotas (padrão da especificação) |
| `FLEET_ROLE_PURIN` etc. | Não | IDs dos cargos de frota já existentes (`FLEET_ROLE_BLOODLINES`, `FLEET_ROLE_DELTA`, `FLEET_ROLE_SOL`, `FLEET_ROLE_CARMESIM`). Vazio = procurar pelo nome exato |
| `FLEET_EMOJI_PURIN` etc. | Não | Emojis personalizados das frotas (`FLEET_EMOJI_BLOODLINES`, `FLEET_EMOJI_DELTA`, `FLEET_EMOJI_SOL`, `FLEET_EMOJI_CARMESIM`): ID numérico puro ou código `<:nome:id>` / `<a:nome:id>`. Vazio ou inválido = emoji padrão |
| `PREFIX_ENABLED` | Não | Prefixo legado `!` (padrão `false`: tudo slash). `true` reativa e exige Message Content Intent |
| `PREFIX` | Não | Prefixo legado, só se `PREFIX_ENABLED=true` (padrão `!`) |
| `DATABASE_URL` | Não | PostgreSQL. Sem ela, usa arquivo JSON local em `data/local.json` (só para desenvolvimento) |
| `RELEASE_COST_COINS` | Não | Custo em moedas para liberar a sombra (padrão `500`) |
| `INITIAL_COINS` | Não | Saldo inicial de moedas (padrão `250`) |
| `ZOAR_GIF_URL` | Não | GIF opcional (https) no embed da zoação; vazio = sem GIF |

Veja `.env.example` (só nomes, sem valores reais).

## Railway

O `railway.json` já define build e start. No projeto do Railway do VØID:

1. Conecte o repositório do GitHub do VØID.
2. Adicione um banco **PostgreSQL** e ligue a `DATABASE_URL` ao serviço do bot.
3. Cadastre `DISCORD_TOKEN` (e `GUILD_ID` para testar rápido) nas variáveis do serviço.
4. Deploy — os slash commands registram sozinhos na inicialização.

## Estrutura

```
src/
  index.js          inicialização, login e registro de slash commands
  commands.js       definição dos slash commands
  handlers.js       slash commands e botões
  embeds.js         visual da Central e das sombras (dourado Dinastia)
  logic.js          lógica pura: sorteio, stats, decaimento, cuidados, moedas
  db.js             PostgreSQL (DATABASE_URL) ou JSON local
  config.js         variáveis de ambiente
  data/species.js   raridades, espécies, atributos e golpes
  fleets/service.js frotas: painel, escolha permanente, reset e logs
test/               testes com node:test
```
