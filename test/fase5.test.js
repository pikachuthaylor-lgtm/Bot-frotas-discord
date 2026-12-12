'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { loadConfig } = require('../src/config');
const { JsonStore, FleetJaExisteError } = require('../src/db');
const { createHandlers } = require('../src/handlers');
const frotas = require('../src/fleets/service');

// Gate DINASTIA desligado nestes testes (env vazia); o gate tem testes próprios.
const config = loadConfig({ DINASTIA_CARMESIM_ROLE_ID: '' });

async function storeTemporaria(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'igris-frotas-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = new JsonStore(path.join(dir, 'local.json'));
  await store.init();
  return store;
}

function cargosFrota() {
  return frotas.FROTAS.map((f, i) => ({
    id: `role-${f.id}`, name: f.nome, position: 10 + i, managed: false,
  }));
}

function fakeMember(guild, {
  id = 'user1', nome = 'Tester', autoridade = false, cargos = [],
} = {}) {
  const cache = new Map();
  if (autoridade) {
    cache.set(config.developerRoleId, { id: config.developerRoleId, name: 'Developer', position: 50 });
  }
  for (const cargo of cargos) cache.set(cargo.id, cargo);
  const member = {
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
  return member;
}

function fakeGuild({
  cargos = cargosFrota(),
  botPerms = ['ManageRoles'],
  botTopo = 60,
  logCanalOk = true,
} = {}) {
  const logs = [];
  const membros = new Map();
  const guild = {
    id: config.guildId,
    ownerId: 'dono1',
    roles: { cache: new Map(cargos.map((c) => [c.id, c])) },
    channels: {
      cache: new Map(logCanalOk ? [[config.fleetLogChannelId, {
        id: config.fleetLogChannelId,
        permissionsFor: () => ({ has: () => true }),
        async send(payload) { logs.push(payload); return payload; },
      }]] : []),
      async fetch() { throw new Error('canal inacessível'); },
    },
    members: {
      me: {
        id: 'bot1',
        permissions: { has: (p) => botPerms.includes(p) },
        roles: { cache: new Map(), highest: { position: botTopo } },
      },
      async fetch(id) {
        const membro = membros.get(id);
        if (!membro) throw new Error('membro não encontrado');
        return membro;
      },
    },
    _logs: logs,
    _membros: membros,
  };
  return guild;
}

function registrar(guild, member) {
  guild._membros.set(member.id, member);
  return member;
}

function fakeInteraction(guild, member, {
  commandName = null, customId = null, alvo = null,
  permsBotCanal = ['ViewChannel', 'SendMessages', 'EmbedLinks'],
} = {}) {
  const respostas = [];
  const publicados = [];
  const interaction = {
    guildId: guild.id,
    guild,
    channel: {
      id: 'canal1',
      guildId: guild.id,
      permissionsFor: () => ({ has: (p) => permsBotCanal.includes(p) }),
      async send(payload) { publicados.push(payload); return { id: 'msg-painel-1', ...payload }; },
    },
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
  return { interaction, respostas, publicados };
}

function linhas(payload) {
  return payload.components.map((linha) => linha.toJSON().components);
}

function tokenDaConfirmacao(payload) {
  return linhas(payload)[0][0].custom_id.split(':')[2];
}

const loggerSilencioso = { log() {}, error() {} };

test('banco: frota permanente nunca sobrescreve, contagens e delete', async (t) => {
  const store = await storeTemporaria(t);
  await store.setFleet(config.guildId, 'u1', 'PURIN', 1000);
  await assert.rejects(
    () => store.setFleet(config.guildId, 'u1', 'DELTA', 2000),
    FleetJaExisteError,
  );
  assert.equal((await store.getFleet(config.guildId, 'u1')).fleet, 'PURIN');
  await store.setFleet(config.guildId, 'u2', 'PURIN', 1000);
  await store.setFleet('outro', 'u3', 'SOL', 1000);
  assert.deepEqual(await store.countFleets(config.guildId), {
    PURIN: 2, BLOODLINES: 0, DELTA: 0, SOL: 0, CARMESIM: 0,
  });
  assert.equal((await store.deleteFleet(config.guildId, 'u1')).fleet, 'PURIN');
  assert.equal(await store.getFleet(config.guildId, 'u1'), null);
  assert.equal(await store.deleteFleet(config.guildId, 'u1'), null);
});

test('/frotas: painel clean dois por linha (2+2+1) e contagens; Central tem botão Frotas', async (t) => {
  const store = await storeTemporaria(t);
  await store.setFleet(config.guildId, 'u9', 'DELTA');
  await store.setFleet(config.guildId, 'u8', 'DELTA');
  const guild = fakeGuild();
  const member = registrar(guild, fakeMember(guild));
  const handlers = createHandlers({ store, config, suspenseMs: 0, logger: loggerSilencioso });

  const painel = fakeInteraction(guild, member, { commandName: 'frotas' });
  await handlers.handleInteraction(painel.interaction);
  const payload = painel.respostas[0].payload;
  assert.equal(payload.ephemeral, true);
  const botoes = linhas(payload);
  assert.deepEqual(botoes.map((l) => l.map((b) => b.label.replace(/\u2800/g, ''))), [
    ['PURIN', 'BLOODLINES'], ['DELTA', 'SOL'], ['CARMESIM'],
  ]);
  assert.match(JSON.stringify(payload.embeds[0].toJSON().fields), /DELTA/);
  assert.match(JSON.stringify(payload.embeds[0].toJSON().fields), /\*\*2\*\* membros/);
  assert.match(payload.embeds[0].toJSON().description, /permanente/);

  const central = fakeInteraction(guild, member, { commandName: 'igris' });
  await handlers.handleInteraction(central.interaction);
  const idsCentral = linhas(central.respostas[0].payload).flat().map((b) => b.custom_id);
  assert.ok(idsCentral.includes('central:frotas'));
});

test('escolha exige confirmação: clicar não salva, outro não confirma, cancelar não salva', async (t) => {
  const store = await storeTemporaria(t);
  const guild = fakeGuild();
  const member = registrar(guild, fakeMember(guild));
  const outro = registrar(guild, fakeMember(guild, { id: 'user2', nome: 'Outro' }));
  const handlers = createHandlers({ store, config, suspenseMs: 0, logger: loggerSilencioso });

  const clique = fakeInteraction(guild, member, { customId: 'frota:escolher:PURIN' });
  await handlers.handleInteraction(clique.interaction);
  assert.equal(await store.getFleet(config.guildId, 'user1'), null);
  assert.equal(member.roles.cache.has('role-PURIN'), false);
  assert.match(clique.respostas[0].payload.embeds[0].toJSON().description, /permanente/);
  const token = tokenDaConfirmacao(clique.respostas[0].payload);

  const roubo = fakeInteraction(guild, outro, { customId: `frota:confirmar:${token}` });
  await handlers.handleInteraction(roubo.interaction);
  assert.match(roubo.respostas[0].payload.content, /Só quem clicou/);
  assert.equal(await store.getFleet(config.guildId, 'user2'), null);

  const cancelar = fakeInteraction(guild, member, { customId: `frota:cancelar:${token}` });
  await handlers.handleInteraction(cancelar.interaction);
  assert.match(cancelar.respostas[0].payload.content, /cancelada/);
  assert.equal(await store.getFleet(config.guildId, 'user1'), null);
  assert.equal(member.roles.cache.has('role-PURIN'), false);
});

test('sucesso: atribui cargo existente, salva, loga; segunda escolha recusada', async (t) => {
  const store = await storeTemporaria(t);
  const guild = fakeGuild();
  const member = registrar(guild, fakeMember(guild));
  const handlers = createHandlers({ store, config, suspenseMs: 0, logger: loggerSilencioso });

  const clique = fakeInteraction(guild, member, { customId: 'frota:escolher:CARMESIM' });
  await handlers.handleInteraction(clique.interaction);
  const token = tokenDaConfirmacao(clique.respostas[0].payload);
  const confirmar = fakeInteraction(guild, member, { customId: `frota:confirmar:${token}` });
  await handlers.handleInteraction(confirmar.interaction);

  assert.match(confirmar.respostas[0].payload.embeds[0].toJSON().title, /CARMESIM/);
  assert.equal(member.roles.cache.has('role-CARMESIM'), true);
  assert.equal((await store.getFleet(config.guildId, 'user1')).fleet, 'CARMESIM');
  assert.equal(guild._logs.length, 1);
  assert.match(JSON.stringify(guild._logs[0].embeds[0].toJSON().fields), /CARMESIM/);
  assert.equal(guild._logs[0].content, '<@user1>');
  assert.deepEqual(guild._logs[0].allowedMentions, { users: ['user1'] });

  // Permanente: clicar em outra frota só avisa, não troca nada.
  const troca = fakeInteraction(guild, member, { customId: 'frota:escolher:SOL' });
  await handlers.handleInteraction(troca.interaction);
  assert.match(troca.respostas[0].payload.content, /permanente/);
  assert.equal(member.roles.cache.has('role-SOL'), false);
  assert.equal((await store.getFleet(config.guildId, 'user1')).fleet, 'CARMESIM');

  // Painel mostra a frota atual.
  const painel = fakeInteraction(guild, member, { commandName: 'frotas' });
  await handlers.handleInteraction(painel.interaction);
  const campos = painel.respostas[0].payload.embeds[0].toJSON().fields;
  assert.match(campos.map((c) => `${c.name} ${c.value}`).join('\n'), /Sua frota[\s\S]*CARMESIM/);
});

test('cargo inexistente: não salva, não atribui, avisa o motivo', async (t) => {
  const store = await storeTemporaria(t);
  const guild = fakeGuild({ cargos: cargosFrota().filter((c) => c.name !== 'SOL') });
  const member = registrar(guild, fakeMember(guild));
  const resultado = await frotas.escolherFrota({
    guild, member, frotaId: 'SOL', config, store, logger: loggerSilencioso,
  });
  assert.equal(resultado.ok, false);
  assert.equal(resultado.motivo, 'cargo_nao_encontrado');
  assert.match(resultado.mensagem, /Não encontrei o cargo \*\*SOL\*\*/);
  assert.equal(await store.getFleet(config.guildId, 'user1'), null);
  assert.equal(member.roles.cache.size, 0);
});

test('sem Manage Roles ou hierarquia errada: não salva nada', async (t) => {
  const store = await storeTemporaria(t);

  const guildSemPerm = fakeGuild({ botPerms: [] });
  const membro1 = registrar(guildSemPerm, fakeMember(guildSemPerm));
  const r1 = await frotas.escolherFrota({
    guild: guildSemPerm, member: membro1, frotaId: 'PURIN', config, store, logger: loggerSilencioso,
  });
  assert.equal(r1.ok, false);
  assert.equal(r1.motivo, 'sem_permissao');
  assert.match(r1.mensagem, /Gerenciar Cargos/);

  const guildHierarquia = fakeGuild({ botTopo: 5 }); // cargos de frota em 10+
  const membro2 = registrar(guildHierarquia, fakeMember(guildHierarquia, { id: 'user2' }));
  const r2 = await frotas.escolherFrota({
    guild: guildHierarquia, member: membro2, frotaId: 'PURIN', config, store, logger: loggerSilencioso,
  });
  assert.equal(r2.ok, false);
  assert.equal(r2.motivo, 'hierarquia');
  assert.match(r2.mensagem, /acima/);

  assert.equal(await store.getFleet(config.guildId, 'user1'), null);
  assert.equal(await store.getFleet(config.guildId, 'user2'), null);
  assert.equal(membro1.roles.cache.size, 0);
  assert.equal(membro2.roles.cache.size, 0);
});

test('já tem cargo de outra frota sem registro: bloqueia sem mexer', async (t) => {
  const store = await storeTemporaria(t);
  const guild = fakeGuild();
  const cargoDelta = cargosFrota().find((c) => c.name === 'DELTA');
  const member = registrar(guild, fakeMember(guild, { cargos: [cargoDelta] }));
  const resultado = await frotas.escolherFrota({
    guild, member, frotaId: 'PURIN', config, store, logger: loggerSilencioso,
  });
  assert.equal(resultado.ok, false);
  assert.equal(resultado.motivo, 'ja_tem_cargo');
  assert.equal(await store.getFleet(config.guildId, 'user1'), null);
  assert.equal(member.roles.cache.has('role-PURIN'), false);
  assert.equal(member.roles.cache.has('role-DELTA'), true);
});

test('rollback: se o banco falhar, o cargo atribuído é removido', async (t) => {
  const store = await storeTemporaria(t);
  const guild = fakeGuild();
  const member = registrar(guild, fakeMember(guild));
  const storeQuebrada = {
    getFleet: store.getFleet.bind(store),
    async setFleet() { throw new Error('banco caiu'); },
  };
  const resultado = await frotas.escolherFrota({
    guild, member, frotaId: 'PURIN', config, store: storeQuebrada, logger: loggerSilencioso,
  });
  assert.equal(resultado.ok, false);
  assert.equal(resultado.motivo, 'erro_banco');
  assert.equal(member.roles.cache.has('role-PURIN'), false);
  assert.equal(await store.getFleet(config.guildId, 'user1'), null);
});

test('log inacessível não desfaz a escolha', async (t) => {
  const store = await storeTemporaria(t);
  const guild = fakeGuild({ logCanalOk: false });
  const member = registrar(guild, fakeMember(guild));
  const resultado = await frotas.escolherFrota({
    guild, member, frotaId: 'SOL', config, store, logger: loggerSilencioso,
  });
  assert.equal(resultado.ok, true);
  assert.equal((await store.getFleet(config.guildId, 'user1')).fleet, 'SOL');
  assert.equal(member.roles.cache.has('role-SOL'), true);
});

test('cargo por ID configurado; ID inexistente não cai para o nome', async (t) => {
  const store = await storeTemporaria(t);
  const cargos = cargosFrota().map((c) => (c.name === 'PURIN'
    ? { ...c, id: '999', name: 'Frota Purin Oficial' } : c));
  const guild = fakeGuild({ cargos });
  const member = registrar(guild, fakeMember(guild));
  const configComId = loadConfig({ FLEET_ROLE_PURIN: '999', DINASTIA_CARMESIM_ROLE_ID: '' });
  const ok = await frotas.escolherFrota({
    guild, member, frotaId: 'PURIN', config: configComId, store, logger: loggerSilencioso,
  });
  assert.equal(ok.ok, true);
  assert.equal(member.roles.cache.has('999'), true);

  const guild2 = fakeGuild();
  const member2 = registrar(guild2, fakeMember(guild2, { id: 'user2' }));
  const configIdErrado = loadConfig({ FLEET_ROLE_PURIN: 'nao-existe', DINASTIA_CARMESIM_ROLE_ID: '' });
  const falha = await frotas.escolherFrota({
    guild: guild2, member: member2, frotaId: 'PURIN',
    config: configIdErrado, store, logger: loggerSilencioso,
  });
  assert.equal(falha.ok, false);
  assert.equal(falha.motivo, 'cargo_nao_encontrado');
  assert.equal(member2.roles.cache.has('role-PURIN'), false);
});

test('/painel-frotas: só autoridade publica; sem permissão no canal não publica', async (t) => {
  const store = await storeTemporaria(t);
  const guild = fakeGuild();
  const comum = registrar(guild, fakeMember(guild));
  const dev = registrar(guild, fakeMember(guild, { id: 'dev1', nome: 'Dev', autoridade: true }));
  const handlers = createHandlers({ store, config, suspenseMs: 0, logger: loggerSilencioso });

  const tentativa = fakeInteraction(guild, comum, { commandName: 'painel-frotas' });
  await handlers.handleInteraction(tentativa.interaction);
  assert.match(tentativa.respostas[0].payload.embeds[0].toJSON().title, /recusada/);
  assert.equal(tentativa.publicados.length, 0);

  const semPerm = fakeInteraction(guild, dev, {
    commandName: 'painel-frotas', permsBotCanal: ['ViewChannel'],
  });
  await handlers.handleInteraction(semPerm.interaction);
  assert.match(semPerm.respostas[0].payload.content, /Nada foi publicado/);
  assert.equal(semPerm.publicados.length, 0);

  const ok = fakeInteraction(guild, dev, { commandName: 'painel-frotas' });
  await handlers.handleInteraction(ok.interaction);
  assert.equal(ok.publicados.length, 1);
  assert.deepEqual(linhas(ok.publicados[0]).map((l) => l.length), [2, 2, 1]);
  assert.deepEqual(ok.publicados[0].allowedMentions, { parse: [] });
  assert.match(ok.respostas[0].payload.content, /publicado/);
});

test('/frota-resetar: só autoridade; sucesso remove cargo+registro e libera nova escolha', async (t) => {
  const store = await storeTemporaria(t);
  const guild = fakeGuild();
  const comum = registrar(guild, fakeMember(guild));
  const dev = registrar(guild, fakeMember(guild, { id: 'dev1', nome: 'Dev', autoridade: true }));
  const handlers = createHandlers({ store, config, suspenseMs: 0, logger: loggerSilencioso });

  await frotas.escolherFrota({
    guild, member: comum, frotaId: 'DELTA', config, store, logger: loggerSilencioso,
  });
  assert.equal(comum.roles.cache.has('role-DELTA'), true);

  const tentativa = fakeInteraction(guild, comum, { commandName: 'frota-resetar', alvo: comum });
  await handlers.handleInteraction(tentativa.interaction);
  assert.match(tentativa.respostas[0].payload.embeds[0].toJSON().title, /recusada/);
  assert.ok(await store.getFleet(config.guildId, 'user1'));

  const pedido = fakeInteraction(guild, dev, { commandName: 'frota-resetar', alvo: comum });
  await handlers.handleInteraction(pedido.interaction);
  assert.match(pedido.respostas[0].payload.embeds[0].toJSON().description, /DELTA/);
  const token = tokenDaConfirmacao(pedido.respostas[0].payload);
  // Ainda nada mudou antes de confirmar.
  assert.ok(await store.getFleet(config.guildId, 'user1'));

  const confirmar = fakeInteraction(guild, dev, { customId: `frota-reset:confirmar:${token}` });
  await handlers.handleInteraction(confirmar.interaction);
  assert.match(confirmar.respostas[0].payload.content, /resetada/);
  assert.equal(await store.getFleet(config.guildId, 'user1'), null);
  assert.equal(comum.roles.cache.has('role-DELTA'), false);
  assert.ok(guild._logs.some((l) => /Reset de frota/.test(l.embeds[0].toJSON().title)));

  const deNovo = await frotas.escolherFrota({
    guild, member: comum, frotaId: 'SOL', config, store, logger: loggerSilencioso,
  });
  assert.equal(deNovo.ok, true);
});

test('reset sem hierarquia: registro NÃO é apagado', async (t) => {
  const store = await storeTemporaria(t);
  const guild = fakeGuild();
  const member = registrar(guild, fakeMember(guild));
  await frotas.escolherFrota({
    guild, member, frotaId: 'PURIN', config, store, logger: loggerSilencioso,
  });
  guild.members.me.roles.highest.position = 1; // bot caiu na hierarquia
  const resultado = await frotas.resetarFrota({
    guild, member, userId: 'user1', config, store, logger: loggerSilencioso,
  });
  assert.equal(resultado.ok, false);
  assert.equal(resultado.motivo, 'hierarquia');
  assert.equal((await store.getFleet(config.guildId, 'user1')).fleet, 'PURIN');
  assert.equal(member.roles.cache.has('role-PURIN'), true);
});

test('reset limpa cargo de frota mesmo sem registro no banco', async (t) => {
  const store = await storeTemporaria(t);
  const guild = fakeGuild();
  const cargoSol = cargosFrota().find((c) => c.name === 'SOL');
  const member = registrar(guild, fakeMember(guild, { cargos: [cargoSol] }));
  const resultado = await frotas.resetarFrota({
    guild, member, userId: 'user1', config, store, logger: loggerSilencioso,
  });
  assert.equal(resultado.ok, true);
  assert.equal(member.roles.cache.has('role-SOL'), false);
});

test('/userinfo e Meu perfil mostram a frota real', async (t) => {
  const store = await storeTemporaria(t);
  const guild = fakeGuild();
  const member = registrar(guild, fakeMember(guild));
  await frotas.escolherFrota({
    guild, member, frotaId: 'BLOODLINES', config, store, logger: loggerSilencioso,
  });
  const handlers = createHandlers({ store, config, suspenseMs: 0, logger: loggerSilencioso });

  const info = fakeInteraction(guild, member, { commandName: 'userinfo' });
  await handlers.handleInteraction(info.interaction);
  const campos = Object.fromEntries(
    info.respostas[0].payload.embeds[0].toJSON().fields.map((f) => [f.name, f.value]),
  );
  assert.equal(campos.Frota, 'BLOODLINES');

  const perfil = fakeInteraction(guild, member, { customId: 'central:perfil' });
  await handlers.handleInteraction(perfil.interaction);
  const camposPerfil = Object.fromEntries(
    perfil.respostas[0].payload.embeds[0].toJSON().fields.map((f) => [f.name, f.value]),
  );
  assert.equal(camposPerfil.Frota, 'BLOODLINES');
});
