# 🖤 Igris — Bot de Sombras (VØID)

Bot de Discord feito do zero para o perfil **VØID**, separado de qualquer outro projeto.
Sistema de pets: cada pessoa tem **uma** sombra do Jinwoo, obtida por invocação aleatória
com raridade, que precisa de cuidados diários. PvP estilo Pokémon vem em etapa futura —
os atributos e golpes já estão estruturados para isso.

## Sombras (Etapa 1, online)

- `/igris` — **Central de Comando** (comando principal, sem depender de prefixo):
  embed carmesim com status real e botões 🖤 Minha sombra, ⚔️ Invocar sombra,
  📜 Ajuda, 👤 Meu perfil e 🏆 Ranking (respostas pessoais ephemeral), mais o
  controle de status da Central (Ligada/Manutenção/Desligada/Reativada), visível
  para todos e operável só por dono/Developer
- `/ajuda` — painel com todas as ordens implementadas (slash + prefixo)
- `/userinfo [membro]` — informações do membro e sua frota
- `/invocar` — invocação com suspense ("Erga-se...") e raridade:
  Comum 55% · Incomum 25% · Raro 12% · Épico 5,5% · Lendário 2% · Mítico 0,5%
- `/minha-sombra` — cartão da sombra (nível, rank E–S, HP/ATK/DEF/SPD, fome/energia/felicidade)
  com botões **Alimentar, Treinar, Descansar, Brincar** (cooldowns próprios, XP e moedas)
- Status decaem com o tempo; sombra negligenciada ganha metade do XP, mas nunca morre
- Moedas: saldo inicial + ganho ao cuidar (teto diário anti-farm)
- **Liberar sombra** com confirmação em dois cliques e custo em moedas, para invocar outra
- `/ranking-sombras` — top 10 do servidor por XP/nível

## Fase 3 — Identidade, prefixo e comandos gerais

Identidade carmesim `#8B0000`/preto, personalidade formal e leal: dono do
servidor e cargo **Developer** são autoridades ("meu senhor").

- `!igris` — apresentação da Central de Comando com status real
- `!igris @membro` — análise humorística do membro
- `!ajuda` — painel gerado do registro real de comandos (prefixo + slash);
  nunca lista comando não implementado
- `!userinfo [@membro]` — nome, ID, entrada no servidor, conta criada,
  cargos e frota (frotas chegam na Fase 5; até lá, "Sem frota")
- `!anunciar [#canal] texto` — comunicado da Central (só Developer/dono)
- `!central ligada|manutencao|desligada|reativada` — status da Central
  (só Developer/dono), persistido no banco. Em manutenção, membros comuns só
  usam `!igris`/`!ajuda` e recebem aviso curto nos demais; desligada, comandos
  de prefixo de membros comuns são ignorados. Slash de sombras nunca para.
- DMs são ignoradas em silêncio: o Igris serve ao servidor.

## Fase 4 — Zoação, julgamento, saudações e moderação

Humor leve a moderado, com deboche de gameplay (servidor de humor/Rell Seas).
Limites: sem slurs, sem ataque discriminatório, sem ameaça real, sem
humilhação sobre aparência/família. A categoria `gay` é brincadeira de
estilo/diva, nunca ofensa à orientação; romance é deboche romântico leve.

- `!zoar @membro categoria` e `/zoar membro categoria` — categorias
  `geral, humilhacao, gay, gamer, azarado, lerdo, otaku, romance, especial`,
  32 respostas próprias por categoria, sem misturar (romance isolado por
  teste). Cooldown de 10s por usuário, compartilhado entre prefixo e slash.
  Pinga só o alvo, nunca `@everyone`. GIF opcional via `ZOAR_GIF_URL`
  (https); sem a variável, nenhum GIF é usado.
- `!julgar @membro` e `/julgar membro` — Tribunal da Central, 60 combinações
  de acusação/pena com referências a One Piece/Rell Seas. Cooldown de 10s.
- `!bomdia`, `!boatarde`, `!boanoite` e slash equivalentes — 64–65 variações
  por período (o modelo da especificação está incluído no bom dia).
  Cooldown de 15s.
- Em manutenção/desligada, a diversão slash também respeita o status para
  membros comuns; sombras nunca param.

### Moderação: `!apagar` e `/apagar` (travas máximas)

- `!apagar @membro 20`, `!apagar ALL 50` (ALL maiúsculas ou minúsculas) e
  `/apagar quantidade [membro] [tudo]`. De 1 a 100 mensagens, só no canal atual.
- Exige **os dois**: cargo Developer/dono **e** permissão Gerenciar
  Mensagens de quem chama. O `/apagar` ainda só aparece para quem tem
  Gerenciar Mensagens.
- O bot confere a própria permissão no canal (ver canal, ler histórico,
  gerenciar mensagens) de forma estrita: se não confirmar, **não apaga nada**.
- **Mensagens fixadas nunca são apagadas.** Mensagens com mais de 14 dias
  não entram no bulk delete do Discord e são ignoradas; a confirmação diz
  quantas foram apagadas de fato.
- `ALL` ou mais de 20 mensagens exige **confirmação em botão** (30 segundos,
  uso único, só quem chamou confirma; permissões são revalidadas ao confirmar).
- A mensagem do comando é apagada; a confirmação é breve e se auto-apaga
  (no slash é ephemeral). Log no console sem conteúdo das mensagens.
- Teste **sempre em canal de teste** antes de usar em canal de verdade.

### Message Content Intent (obrigatória para o prefixo)

Comandos com `!` só funcionam com a **Message Content Intent** (e a
**Server Members Intent**) ligadas no
[Discord Developer Portal](https://discord.com/developers/applications) →
aplicativo Igris → aba **Bot** → **Privileged Gateway Intents** → ligar as
duas, salvar e reiniciar o bot. Se estiverem desligadas, o Igris **não cai**:
ele sobe só com slash commands (sombras e Central funcionando) e avisa nos logs.
Na inicialização o log diz se subiu com intents completas ou em modo reduzido,
e cada comando de prefixo reconhecido gera um log discreto (comando e servidor,
sem conteúdo da mensagem) para diagnóstico no Railway.

### Segurança em servidor de terceiros (sem Administrador)

O Igris foi feito para entrar em servidor alheio sem dar problema:

- **Nunca presume Administrador.** Permissões mínimas recomendadas no convite:
  `View Channel`, `Send Messages`, `Embed Links`, `Read Message History`,
  `Use Slash Commands` e `Manage Messages` (para apagar o próprio comando e
  para a moderação `!apagar`/`/apagar`). Nada além disso.
- Ações administrativas (`!anunciar`, `!central`) exigem Developer/dono **e**
  conferem a permissão do próprio bot no canal antes de agir. Sem permissão:
  erro formal para quem chamou, nenhuma ação executada, sem crash.
- Nada é apagado além da mensagem do próprio comando e do que a moderação
  autorizada pedir, sempre com permissão conferida e fixadas preservadas.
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
| `FLEET_LOG_CHANNEL_ID` | Não | Canal de logs das frotas, usado na Fase 5 (padrão da especificação) |
| `PREFIX` | Não | Prefixo dos comandos de texto (padrão `!`) |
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
  handlers.js       comandos e botões
  embeds.js         visual da Central e das sombras (carmesim/preto)
  logic.js          lógica pura: sorteio, stats, decaimento, cuidados, moedas
  db.js             PostgreSQL (DATABASE_URL) ou JSON local
  config.js         variáveis de ambiente
  data/species.js   raridades, espécies, atributos e golpes
test/               testes com node:test
```
