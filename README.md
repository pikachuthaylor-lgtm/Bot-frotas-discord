# 🖤 Igris — Bot de Sombras (VØID)

Bot de Discord feito do zero para o perfil **VØID**, separado de qualquer outro projeto.
Sistema de pets: cada pessoa tem **uma** sombra do Jinwoo, obtida por invocação aleatória
com raridade, que precisa de cuidados diários. PvP estilo Pokémon vem em etapa futura —
os atributos e golpes já estão estruturados para isso.

## Etapa 1 (esta versão)

- `/igris` — painel com botões Invocar / Minha sombra / Ranking
- `/invocar` — invocação com suspense ("Erga-se...") e raridade:
  Comum 55% · Incomum 25% · Raro 12% · Épico 5,5% · Lendário 2% · Mítico 0,5%
- `/minha-sombra` — cartão da sombra (nível, rank E–S, HP/ATK/DEF/SPD, fome/energia/felicidade)
  com botões **Alimentar, Treinar, Descansar, Brincar** (cooldowns próprios, XP e moedas)
- Status decaem com o tempo; sombra negligenciada ganha metade do XP, mas nunca morre
- Moedas: saldo inicial + ganho ao cuidar (teto diário anti-farm)
- **Liberar sombra** com confirmação em dois cliques e custo em moedas, para invocar outra
- `/ranking-sombras` — top 10 do servidor por XP/nível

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
| `GUILD_ID` | Não | Se definido, slash commands registram só nesse servidor (aparecem na hora). Sem ele, registro global (até 1h) |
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
  embeds.js         visual (embeds escuros roxo/preto)
  logic.js          lógica pura: sorteio, stats, decaimento, cuidados, moedas
  db.js             PostgreSQL (DATABASE_URL) ou JSON local
  config.js         variáveis de ambiente
  data/species.js   raridades, espécies, atributos e golpes
test/               testes com node:test
```
