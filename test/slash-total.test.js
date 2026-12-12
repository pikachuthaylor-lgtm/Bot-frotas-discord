'use strict';

// Migração total para slash (decisão do VØID, 2026-12-12):
// todos os comandos com /, prefixo desligado por padrão, sem MessageContent.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { GatewayIntentBits } = require('discord.js');
const { loadConfig } = require('../src/config');
const { commands, slashMeta, gruposAjuda } = require('../src/commands');
const { createHandlers } = require('../src/handlers');
const { createPrefixHandler } = require('../src/prefix/handler');
const { createCentralService } = require('../src/services/central');
const { intentsSlash, intentsParaConfig, loginComFallback } = require('../src/intents');
const { JsonStore } = require('../src/db');

const config = loadConfig({});

async function storeTemporaria(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'igris-slash-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = new JsonStore(path.join(dir, 'local.json'));
  await store.init();
  return store;
}

function fakeInteraction({
  commandName = null, autoridade = false, dono = false,
  alvo = null, texto = null, canalDestino = null, status = null,
  permsBot = ['ViewChannel', 'SendMessages', 'EmbedLinks'],
} = {}) {
  const respostas = [];
  const enviados = [];
  const canal = {
    id: 'canal1', guildId: config.guildId,
    permissionsFor: () => ({ has: (p) => permsBot.includes(p) }),
    async send(payload) { enviados.push(payload); return { id: 'msg1' }; },
  };
  const guild = {
    id: config.guildId, ownerId: 'dono1',
    members: {
      me: { id: 'bot1' },
      async fetch(id) {
        return {
          id, displayName: 'Alvo', guild,
          user: { id, username: 'alvo', createdAt: new Date(0) },
          joinedAt: new Date(0), roles: { cache: new Map() },
        };
      },
    },
  };
  const member = {
    id: dono ? 'dono1' : 'user1',
    displayName: 'Tester',
    guild,
    joinedAt: new Date(0),
    roles: {
      cache: new Map(autoridade
        ? [[config.developerRoleId, { id: config.developerRoleId, name: 'Developer', position: 5 }]]
        : []),
    },
    user: { id: dono ? 'dono1' : 'user1', username: 'tester', createdAt: new Date(0) },
  };
  const interaction = {
    guildId: config.guildId,
    guild,
    channel: canal,
    user: member.user,
    member,
    commandName,
    customId: null,
    replied: false,
    deferred: false,
    options: {
      getMember: (nome) => (nome === 'membro' ? alvo : null),
      getUser: (nome) => (nome === 'membro' && alvo && alvo.user) || null,
      getString: (nome) => (nome === 'texto' ? texto : nome === 'status' ? status : null),
      getChannel: (nome) => (nome === 'canal' ? canalDestino : null),
      getInteger: () => null,
      getBoolean: () => false,
    },
    inGuild: () => true,
    isRepliable: () => true,
    isChatInputCommand: () => Boolean(commandName),
    isButton: () => false,
    async reply(payload) { respostas.push({ tipo: 'reply', payload }); this.replied = true; },
    async update(payload) { respostas.push({ tipo: 'update', payload }); this.replied = true; },
    async editReply(payload) { respostas.push({ tipo: 'editReply', payload }); },
    async followUp(payload) { respostas.push({ tipo: 'followUp', payload }); },
  };
  return { interaction, respostas, enviados, canal };
}

test('registro slash completo: opções e choices de igris/anunciar/central', () => {
  const nomes = commands.map((c) => c.name);
  assert.deepEqual(nomes, [
    'igris', 'ajuda', 'userinfo', 'anunciar', 'central',
    'frotas', 'painel-frotas', 'frota-resetar',
    'invocar', 'minha-sombra', 'ranking-sombras',
    'zoar', 'julgar', 'bomdia', 'boatarde', 'boanoite', 'apagar',
  ]);
  assert.deepEqual(slashMeta.map((s) => s.nome), nomes);

  const igris = commands.find((c) => c.name === 'igris');
  assert.equal(igris.options.length, 1);
  assert.equal(igris.options[0].name, 'membro');
  assert.equal(igris.options[0].required, false);

  const anunciar = commands.find((c) => c.name === 'anunciar');
  const opTexto = anunciar.options.find((o) => o.name === 'texto');
  const opCanal = anunciar.options.find((o) => o.name === 'canal');
  assert.equal(opTexto.required, true);
  assert.equal(opCanal.required, false);
  assert.ok(Array.isArray(opCanal.channel_types) && opCanal.channel_types.length >= 1);

  const central = commands.find((c) => c.name === 'central');
  const opStatus = central.options.find((o) => o.name === 'status');
  assert.equal(opStatus.required, true);
  assert.deepEqual(
    opStatus.choices.map((c) => c.value),
    ['ligada', 'manutencao', 'desligada', 'reativada'],
  );

  const usos = Object.values(gruposAjuda()).flat().map((c) => c.uso);
  assert.equal(usos.length, nomes.length);
  assert.ok(usos.every((u) => u.startsWith('/')), 'ajuda só slash');
});

test('/igris com membro faz análise humorística; sem membro abre a Central', async (t) => {
  const store = await storeTemporaria(t);
  const handlers = createHandlers({ store, config, suspenseMs: 0, rng: () => 0 });

  const alvo = {
    id: 'alvo1', displayName: 'Alvo',
    user: { id: 'alvo1', username: 'alvo', createdAt: new Date(0) },
    joinedAt: new Date(0), roles: { cache: new Map() },
  };
  const analise = fakeInteraction({ commandName: 'igris', alvo });
  await handlers.handleInteraction(analise.interaction);
  const embedAnalise = analise.respostas[0].payload.embeds[0].toJSON();
  assert.match(embedAnalise.title, /Análise da Central/);
  assert.match(embedAnalise.description, /Alvo/);
  assert.deepEqual(analise.respostas[0].payload.allowedMentions, { parse: [] });

  const central = fakeInteraction({ commandName: 'igris' });
  await handlers.handleInteraction(central.interaction);
  const embedCentral = central.respostas[0].payload.embeds[0].toJSON();
  assert.match(embedCentral.title, /Central de Comando/);
  const campos = Object.fromEntries(embedCentral.fields.map((f) => [f.name, f.value]));
  assert.equal(campos.Comandos, '`/` (slash)');
  assert.equal(campos.Prefixo, undefined);
});

test('/anunciar: não-autoridade recusada ephemeral e nada publicado', async (t) => {
  const store = await storeTemporaria(t);
  const handlers = createHandlers({ store, config, suspenseMs: 0 });
  const tentativa = fakeInteraction({ commandName: 'anunciar', texto: 'oi @everyone' });
  await handlers.handleInteraction(tentativa.interaction);
  assert.equal(tentativa.respostas[0].payload.ephemeral, true);
  assert.match(tentativa.respostas[0].payload.embeds[0].toJSON().title, /recusada/);
  assert.equal(tentativa.enviados.length, 0);
});

test('/anunciar: autoridade publica neutralizado, confirma ephemeral', async (t) => {
  const store = await storeTemporaria(t);
  const handlers = createHandlers({ store, config, suspenseMs: 0 });
  const anuncio = fakeInteraction({
    commandName: 'anunciar', autoridade: true, texto: 'Atenção @everyone e @here reunião',
  });
  await handlers.handleInteraction(anuncio.interaction);
  assert.equal(anuncio.enviados.length, 1);
  const embed = anuncio.enviados[0].embeds[0].toJSON();
  assert.match(embed.title, /COMUNICADO DA CENTRAL/);
  assert.ok(embed.description.includes('@\u200beveryone'));
  assert.ok(embed.description.includes('@\u200bhere'));
  assert.deepEqual(anuncio.enviados[0].allowedMentions, { parse: [] });
  assert.equal(anuncio.respostas[0].payload.ephemeral, true);
  assert.match(anuncio.respostas[0].payload.content, /publicado/);
});

test('/anunciar: canal destino sem permissão do bot não publica', async (t) => {
  const store = await storeTemporaria(t);
  const handlers = createHandlers({ store, config, suspenseMs: 0 });
  const enviadosDestino = [];
  const canalDestino = {
    id: 'canal2', guildId: config.guildId,
    permissionsFor: () => ({ has: (p) => p === 'ViewChannel' }),
    async send(payload) { enviadosDestino.push(payload); },
  };
  const anuncio = fakeInteraction({
    commandName: 'anunciar', dono: true, texto: 'oi', canalDestino,
  });
  await handlers.handleInteraction(anuncio.interaction);
  assert.equal(enviadosDestino.length, 0);
  assert.equal(anuncio.respostas[0].payload.ephemeral, true);
  assert.match(anuncio.respostas[0].payload.content, /Não tenho permissão/);
});

test('/central: não-autoridade recusada, status intacto', async (t) => {
  const store = await storeTemporaria(t);
  const handlers = createHandlers({ store, config, suspenseMs: 0 });
  const tentativa = fakeInteraction({ commandName: 'central', status: 'desligada' });
  await handlers.handleInteraction(tentativa.interaction);
  assert.equal(tentativa.respostas[0].payload.ephemeral, true);
  assert.match(tentativa.respostas[0].payload.embeds[0].toJSON().title, /recusada/);
  assert.equal(await createCentralService(store).getStatus(config.guildId), 'ligada');
});

test('/central: autoridade muda status, confirma ephemeral e persiste', async (t) => {
  const store = await storeTemporaria(t);
  const handlers = createHandlers({ store, config, suspenseMs: 0 });
  const mudanca = fakeInteraction({
    commandName: 'central', status: 'manutencao', autoridade: true,
  });
  await handlers.handleInteraction(mudanca.interaction);
  assert.equal(mudanca.respostas[0].tipo, 'reply');
  assert.equal(mudanca.respostas[0].payload.ephemeral, true);
  assert.match(mudanca.respostas[0].payload.embeds[0].toJSON().title, /MANUTENÇÃO/);
  assert.deepEqual(mudanca.respostas[0].payload.allowedMentions, { parse: [] });
  assert.equal(await createCentralService(store).getStatus(config.guildId), 'manutencao');

  const volta = fakeInteraction({
    commandName: 'central', status: 'reativada', dono: true,
  });
  await handlers.handleInteraction(volta.interaction);
  assert.match(volta.respostas[0].payload.embeds[0].toJSON().title, /REATIVADA/);
  assert.equal(await createCentralService(store).getStatus(config.guildId), 'ligada');
});

test('prefixo desligado por padrão: !igris e !zoar não executam nada', async (t) => {
  const store = await storeTemporaria(t);
  assert.equal(config.prefixEnabled, false);
  const logs = [];
  const handler = createPrefixHandler({
    store, config, apagarAposMs: 0, logger: { log: (m) => logs.push(m) },
  });
  const guild = {
    id: config.guildId, ownerId: 'dono1',
    members: { me: { id: 'bot1' }, cache: new Map() },
  };
  for (const content of ['!igris', '!zoar <@42> romance', '!ajuda', '!central desligada']) {
    const enviados = [];
    const message = {
      content, guild,
      member: { id: 'user1', guild, roles: { cache: new Map() }, user: { id: 'user1', username: 'tester' } },
      author: { id: 'user1', username: 'tester', bot: false },
      channel: { id: 'canal1', async send(payload) { enviados.push(payload); return { async delete() {} }; } },
      deletable: true,
      apagada: false,
      async delete() { this.apagada = true; },
    };
    assert.equal(await handler.handleMessage(message), false, content);
    assert.equal(enviados.length, 0, content);
    assert.equal(message.apagada, false, content);
  }
  assert.equal(logs.length, 0);
  assert.equal(await createCentralService(store).getStatus(config.guildId), 'ligada');
});

test('intents slash: Guilds + GuildMembers, sem MessageContent/GuildMessages', async () => {
  assert.deepEqual(intentsSlash(), [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers]);
  assert.ok(!intentsSlash().includes(GatewayIntentBits.MessageContent));
  assert.ok(!intentsSlash().includes(GatewayIntentBits.GuildMessages));
  assert.deepEqual(intentsParaConfig({}), intentsSlash());
  assert.deepEqual(intentsParaConfig({ prefixEnabled: false }), intentsSlash());
  assert.ok(intentsParaConfig({ prefixEnabled: true }).includes(GatewayIntentBits.MessageContent));

  // Login principal pede só o conjunto slash; fallback cai para Guilds.
  const pedidos = [];
  let tentativas = 0;
  const criar = (intents) => {
    pedidos.push(intents);
    return {
      async login() {
        tentativas += 1;
        if (tentativas === 1) throw Object.assign(new Error('disallowed intents'), { code: 4014 });
      },
      destroy() {},
    };
  };
  const { fallback } = await loginComFallback(criar, 'token-fake', { error() {} });
  assert.equal(fallback, true);
  assert.deepEqual(pedidos[0], intentsSlash());
  assert.deepEqual(pedidos[1], [GatewayIntentBits.Guilds]);
});
