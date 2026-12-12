'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { loadConfig } = require('../src/config');
const { JsonStore } = require('../src/db');
const { createHandlers } = require('../src/handlers');
const frotas = require('../src/fleets/service');

const DINASTIA_ID = '1508495133648224266';
const configGate = loadConfig({}); // gate ativo pelo padrão da spec
const configSemGate = loadConfig({ DINASTIA_CARMESIM_ROLE_ID: '' });
const loggerSilencioso = { log() {}, error() {} };

async function storeTemporaria(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'igris-painel-fixo-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = new JsonStore(path.join(dir, 'local.json'));
  await store.init();
  return { store, file: path.join(dir, 'local.json') };
}

function cargosFrota() {
  return frotas.FROTAS.map((f, i) => ({
    id: `role-${f.id}`, name: f.nome, position: 10 + i, managed: false,
  }));
}

function fakeMember(guild, {
  id = 'user1', nome = 'Tester', autoridade = false, dinastia = false, cargos = [],
} = {}) {
  const cache = new Map();
  if (autoridade) {
    cache.set(configGate.developerRoleId, { id: configGate.developerRoleId, name: 'Developer', position: 50 });
  }
  if (dinastia) cache.set(DINASTIA_ID, { id: DINASTIA_ID, name: 'DINASTIA CARMESIM', position: 30 });
  for (const cargo of cargos) cache.set(cargo.id, cargo);
  return {
    id,
    displayName: nome,
    guild,
    joinedAt: new Date(0),
    user: { id, username: nome.toLowerCase(), createdAt: new Date(0) },
    permissions: { has: () => false },
    roles: {
      cache,
      highest: { position: 5 },
      async add(cargo) { cache.set(cargo.id, cargo); },
      async remove(cargo) { cache.delete(cargo.id); },
    },
  };
}

function fakeGuild() {
  const logs = [];
  const membros = new Map();
  let seqMensagem = 0;
  const canalPainel = {
    id: 'canal-frotas',
    guildId: configGate.guildId,
    permissionsFor: () => ({ has: () => true }),
    mensagens: new Map(),
    async send(payload) {
      seqMensagem += 1;
      const mensagem = {
        id: `msg-painel-${seqMensagem}`,
        payload,
        edicoes: [],
        apagada: false,
        async edit(novo) { this.payload = novo; this.edicoes.push(novo); return this; },
        async delete() { this.apagada = true; canalPainel.mensagens.delete(this.id); },
      };
      canalPainel.mensagens.set(mensagem.id, mensagem);
      return mensagem;
    },
    messages: {
      cache: new Map(),
      async fetch(id) {
        const mensagem = canalPainel.mensagens.get(id);
        if (!mensagem) throw new Error('Unknown Message');
        return mensagem;
      },
    },
  };
  const guild = {
    id: configGate.guildId,
    ownerId: 'dono1',
    roles: { cache: new Map(cargosFrota().map((c) => [c.id, c])) },
    channels: {
      cache: new Map([
        [configGate.fleetLogChannelId, {
          id: configGate.fleetLogChannelId,
          permissionsFor: () => ({ has: () => true }),
          async send(payload) { logs.push(payload); return payload; },
        }],
        [canalPainel.id, canalPainel],
      ]),
      async fetch(id) {
        const canal = guild.channels.cache.get(id);
        if (!canal) throw new Error('canal inacessível');
        return canal;
      },
    },
    members: {
      me: {
        id: 'bot1',
        permissions: { has: (p) => p === 'ManageRoles' },
        roles: { cache: new Map(), highest: { position: 60 } },
      },
      async fetch(id) {
        const membro = membros.get(id);
        if (!membro) throw new Error('membro não encontrado');
        return membro;
      },
    },
    _logs: logs,
    _membros: membros,
    _canalPainel: canalPainel,
  };
  return guild;
}

function registrar(guild, member) {
  guild._membros.set(member.id, member);
  return member;
}

function fakeInteraction(guild, member, { commandName = null, customId = null, alvo = null } = {}) {
  const respostas = [];
  const interaction = {
    guildId: guild.id,
    guild,
    channel: guild._canalPainel,
    user: member.user,
    member,
    commandName,
    customId,
    client: { user: { id: 'bot1' } },
    replied: false,
    deferred: false,
    options: {
      getMember: () => alvo,
      getUser: () => (alvo && alvo.user) || null,
    },
    inGuild: () => true,
    isRepliable: () => true,
    isChatInputCommand: () => Boolean(commandName),
    isButton: () => Boolean(customId),
    async reply(payload) { respostas.push({ tipo: 'reply', payload }); this.replied = true; },
    async update(payload) { respostas.push({ tipo: 'update', payload }); this.replied = true; },
    async editReply(payload) { respostas.push({ tipo: 'editReply', payload }); },
    async followUp(payload) { respostas.push({ tipo: 'followUp', payload }); },
  };
  return { interaction, respostas };
}

function tokenDaConfirmacao(payload) {
  return payload.components[0].toJSON().components[0].custom_id.split(':')[2];
}

function descricao(payload) {
  const json = payload.embeds[0].toJSON();
  const campos = (json.fields || []).map((f) => `${f.name} ${f.value}`).join('\n');
  return `${json.description}\n${campos}`;
}

async function publicarPainel(handlers, guild, dev) {
  const pub = fakeInteraction(guild, dev, { commandName: 'painel-frotas' });
  await handlers.handleInteraction(pub.interaction);
  return pub;
}

async function escolherViaBotao(handlers, guild, member, frotaId) {
  const clique = fakeInteraction(guild, member, { customId: `frota:escolher:${frotaId}` });
  await handlers.handleInteraction(clique.interaction);
  const token = tokenDaConfirmacao(clique.respostas[0].payload);
  const confirmar = fakeInteraction(guild, member, { customId: `frota:confirmar:${token}` });
  await handlers.handleInteraction(confirmar.interaction);
  return { clique, confirmar };
}

test('config: DINASTIA CARMESIM é padrão da spec, env troca e env vazia desativa', () => {
  assert.equal(loadConfig({}).dinastiaCarmesimRoleId, DINASTIA_ID);
  assert.equal(loadConfig({ DINASTIA_CARMESIM_ROLE_ID: '999' }).dinastiaCarmesimRoleId, '999');
  assert.equal(loadConfig({ DINASTIA_CARMESIM_ROLE_ID: '' }).dinastiaCarmesimRoleId, null);
});

test('banco: referência do painel fixo persiste e republicar substitui', async (t) => {
  const { store, file } = await storeTemporaria(t);
  assert.equal(await store.getFleetPanel(configGate.guildId), null);
  await store.setFleetPanel(configGate.guildId, 'canal-frotas', 'msg-1', 1000);
  await store.setFleetPanel(configGate.guildId, 'canal-frotas', 'msg-2', 2000);
  const painel = await store.getFleetPanel(configGate.guildId);
  assert.equal(painel.message_id, 'msg-2');
  assert.equal(painel.channel_id, 'canal-frotas');

  const relida = new JsonStore(file);
  await relida.init();
  assert.equal((await relida.getFleetPanel(configGate.guildId)).message_id, 'msg-2');
});

test('/painel-frotas publica painel oficial, salva referência e republicar troca o oficial', async (t) => {
  const { store } = await storeTemporaria(t);
  const guild = fakeGuild();
  const dev = registrar(guild, fakeMember(guild, { id: 'dev1', nome: 'Dev', autoridade: true }));
  const handlers = createHandlers({ store, config: configGate, suspenseMs: 0, logger: loggerSilencioso });

  const pub1 = await publicarPainel(handlers, guild, dev);
  assert.match(pub1.respostas[0].payload.content, /Painel fixo/);
  assert.equal(pub1.respostas[0].payload.ephemeral, true);
  const ref1 = await store.getFleetPanel(guild.id);
  assert.equal(ref1.channel_id, 'canal-frotas');
  assert.equal(ref1.message_id, 'msg-painel-1');
  const mensagem1 = guild._canalPainel.mensagens.get('msg-painel-1');
  assert.match(descricao(mensagem1.payload), /DINASTIA CARMESIM/);
  assert.match(descricao(mensagem1.payload), /Total[\s\S]*\*\*0\*\* membros/);

  await publicarPainel(handlers, guild, dev);
  const ref2 = await store.getFleetPanel(guild.id);
  assert.equal(ref2.message_id, 'msg-painel-2');
  // Painel antigo continua existindo, mas não é mais o oficial.
  assert.equal(mensagem1.apagada, false);
  assert.ok(guild._canalPainel.mensagens.has('msg-painel-1'));
});

test('escolha pelo painel fixo: confirmação ephemeral, painel só muda contagens', async (t) => {
  const { store } = await storeTemporaria(t);
  const guild = fakeGuild();
  const dev = registrar(guild, fakeMember(guild, { id: 'dev1', nome: 'Dev', autoridade: true }));
  const member = registrar(guild, fakeMember(guild, { dinastia: true }));
  const handlers = createHandlers({ store, config: configGate, suspenseMs: 0, logger: loggerSilencioso });
  await publicarPainel(handlers, guild, dev);
  const mensagem = guild._canalPainel.mensagens.get('msg-painel-1');

  const { clique, confirmar } = await escolherViaBotao(handlers, guild, member, 'PURIN');
  // Confirmação e resultado são só para quem clicou (ephemeral/update dela).
  assert.equal(clique.respostas[0].payload.ephemeral, true);
  assert.match(confirmar.respostas[0].payload.embeds[0].toJSON().title, /PURIN/);
  assert.equal((await store.getFleet(guild.id, 'user1')).fleet, 'PURIN');
  assert.equal(member.roles.cache.has('role-PURIN'), true);
  // Cargo de entrada nunca é mexido.
  assert.equal(member.roles.cache.has(DINASTIA_ID), true);

  // Painel fixo continua no canal, editado só com as contagens novas.
  assert.equal(mensagem.apagada, false);
  assert.equal(mensagem.edicoes.length, 1);
  assert.match(descricao(mensagem.payload), /PURIN[\s\S]*\*\*1\*\* membro/);
  assert.match(descricao(mensagem.payload), /Total[\s\S]*\*\*1\*\* membro/);
  const botoes = mensagem.payload.components.map((l) => l.toJSON().components.map((b) => b.label.replace(/\u2800/g, '')));
  assert.deepEqual(botoes, [['PURIN', 'BLOODLINES'], ['DELTA', 'SOL'], ['CARMESIM']]);
});

test('reset atualiza as contagens do painel fixo', async (t) => {
  const { store } = await storeTemporaria(t);
  const guild = fakeGuild();
  const dev = registrar(guild, fakeMember(guild, { id: 'dev1', nome: 'Dev', autoridade: true }));
  const member = registrar(guild, fakeMember(guild, { dinastia: true }));
  const handlers = createHandlers({ store, config: configGate, suspenseMs: 0, logger: loggerSilencioso });
  await publicarPainel(handlers, guild, dev);
  await escolherViaBotao(handlers, guild, member, 'DELTA');
  const mensagem = guild._canalPainel.mensagens.get('msg-painel-1');
  assert.match(descricao(mensagem.payload), /Total[\s\S]*\*\*1\*\* membro/);

  const pedido = fakeInteraction(guild, dev, { commandName: 'frota-resetar', alvo: member });
  await handlers.handleInteraction(pedido.interaction);
  const token = tokenDaConfirmacao(pedido.respostas[0].payload);
  const confirmar = fakeInteraction(guild, dev, { customId: `frota-reset:confirmar:${token}` });
  await handlers.handleInteraction(confirmar.interaction);

  assert.equal(await store.getFleet(guild.id, 'user1'), null);
  assert.match(descricao(mensagem.payload), /DELTA[\s\S]*\*\*0\*\* membros/);
  assert.match(descricao(mensagem.payload), /Total[\s\S]*\*\*0\*\* membros/);
});

test('painel fixo sumido não quebra a escolha', async (t) => {
  const { store } = await storeTemporaria(t);
  const guild = fakeGuild();
  const dev = registrar(guild, fakeMember(guild, { id: 'dev1', nome: 'Dev', autoridade: true }));
  const member = registrar(guild, fakeMember(guild, { dinastia: true }));
  const handlers = createHandlers({ store, config: configGate, suspenseMs: 0, logger: loggerSilencioso });
  await publicarPainel(handlers, guild, dev);
  guild._canalPainel.mensagens.delete('msg-painel-1'); // alguém apagou o painel

  const { confirmar } = await escolherViaBotao(handlers, guild, member, 'SOL');
  assert.match(confirmar.respostas[0].payload.embeds[0].toJSON().title, /SOL/);
  assert.equal((await store.getFleet(guild.id, 'user1')).fleet, 'SOL');
  assert.equal(member.roles.cache.has('role-SOL'), true);
});

test('gate DINASTIA: sem cargo não confirma nem pelo botão nem pelo serviço', async (t) => {
  const { store } = await storeTemporaria(t);
  const guild = fakeGuild();
  const semCargo = registrar(guild, fakeMember(guild));
  const handlers = createHandlers({ store, config: configGate, suspenseMs: 0, logger: loggerSilencioso });

  const clique = fakeInteraction(guild, semCargo, { customId: 'frota:escolher:PURIN' });
  await handlers.handleInteraction(clique.interaction);
  assert.equal(clique.respostas[0].payload.ephemeral, true);
  assert.match(clique.respostas[0].payload.content, /DINASTIA CARMESIM/);
  assert.equal(clique.respostas[0].payload.components, undefined);
  assert.equal(await store.getFleet(guild.id, 'user1'), null);

  const direto = await frotas.escolherFrota({
    guild, member: semCargo, frotaId: 'PURIN',
    config: configGate, store, logger: loggerSilencioso,
  });
  assert.equal(direto.ok, false);
  assert.equal(direto.motivo, 'sem_dinastia');
  assert.equal(semCargo.roles.cache.has('role-PURIN'), false);
  assert.equal(await store.getFleet(guild.id, 'user1'), null);
});

test('gate DINASTIA: com cargo escolhe; sem env configurada todos podem', async (t) => {
  const { store } = await storeTemporaria(t);
  const guild = fakeGuild();
  const comCargo = registrar(guild, fakeMember(guild, { dinastia: true }));
  const ok = await frotas.escolherFrota({
    guild, member: comCargo, frotaId: 'CARMESIM',
    config: configGate, store, logger: loggerSilencioso,
  });
  assert.equal(ok.ok, true);
  assert.equal(comCargo.roles.cache.has(DINASTIA_ID), true);

  const guild2 = fakeGuild();
  const semCargo = registrar(guild2, fakeMember(guild2, { id: 'user2' }));
  const livre = await frotas.escolherFrota({
    guild: guild2, member: semCargo, frotaId: 'PURIN',
    config: configSemGate, store, logger: loggerSilencioso,
  });
  assert.equal(livre.ok, true);
});
