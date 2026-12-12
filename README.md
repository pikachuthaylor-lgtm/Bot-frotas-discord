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
  `Use Slash Commands` e, só se quiser que ele apague o próprio comando de
  anúncio/central, `Manage Messages`. Nada além disso nesta fase.
- Ações administrativas (`!anunciar`, `!central`) exigem Developer/dono **e**
  conferem a permissão do próprio bot no canal antes de agir. Sem permissão:
  erro formal para quem chamou, nenhuma ação executada, sem crash.
- Nada é apagado além da mensagem do próprio comando, e só com permissão.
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
