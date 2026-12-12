'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { loadConfig } = require('../src/config');
const { commands, slashMeta } = require('../src/commands');
const { createHandlers } = require('../src/handlers');
const { createPrefixHandler } = require('../src/prefix/handler');
const { createCentralService } = require('../src/services/central');
const { gruposAjuda } = require('../src/prefix/commands');
const { JsonStore } = require('../src/db');

const config = loadConfig({});

async function storeTemporaria(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'igris-central-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = new JsonStore(path.join(dir, 'local.json'));
  await store.init();
  return store;
}

function fakeInteraction({
  commandName = null,
  customId = null,
  autoridade = false,
  dono = false,
  permsBot = ['ViewChannel', 'SendMessages', 'EmbedLinks'],
  alvo = null,
} = {}) {
  const respostas = [];
  const guild = {
    id: config.guildId,
    ownerId: 'dono1',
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
    channel: {
      id: 'canal1',
      permissionsFor: () => ({ has: (p) => permsBot.includes(p) }),
    },
    user: member.user,
    member,
    commandName,
    customId,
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

function botoesDoPainel(payload) {
  return payload.components.flatMap((linha) => linha.toJSON().components);
}

test('slash registrados: todos os comandos com / (igris, ajuda, anunciar, central, sombras...)', () => {
  const nomes = commands.map((c) => c.name);
  assert.deepEqual(nomes, [
    'igris', 'ajuda', 'userinfo', 'anunciar', 'central',
    'frotas', 'painel-frotas', 'frota-resetar',
    'invocar', 'minha-sombra', 'ranking-sombras',
    'zoar', 'julgar', 'bomdia', 'boatarde', 'boanoite', 'apagar',
  ]);
  const userinfo = commands.find((c) => c.name === 'userinfo');
  assert.equal(userinfo.options.length, 1);
  assert.equal(userinfo.options[0].name, 'membro');
  assert.equal(userinfo.options[0].required, false);
  assert.deepEqual(slashMeta.map((s) => s.nome), nomes);

  const usos = Object.values(gruposAjuda()).flat().map((c) => c.uso);
  for (const esperado of ['/igris [membro]', '/ajuda', '/userinfo [membro]', '/anunciar texto [canal]', '/central status']) {
    assert.ok(usos.includes(esperado), esperado);
  }
  assert.ok(usos.every((u) => u.startsWith('/')), 'ajuda só anuncia slash');
});

test('/igris abre Central com frase, status, comandos slash e botões', async (t) => {
  const store = await storeTemporaria(t);
  await createCentralService(store).setAcao(config.guildId, 'manutencao');
  const handlers = createHandlers({ store, config, suspenseMs: 0 });
  const { interaction, respostas } = fakeInteraction({ commandName: 'igris' });
  await handlers.handleInteraction(interaction);

  assert.equal(respostas.length, 1);
  const payload = respostas[0].payload;
  const embed = payload.embeds[0].toJSON();
  assert.equal(embed.color, 0xc9a227);
  assert.match(embed.title, /Central de Comando/);
  assert.match(embed.description, /Às suas ordens, meu senhor/);
  const campos = Object.fromEntries(embed.fields.map((f) => [f.name, f.value]));
  assert.match(campos.Sistema, /manutenção/i);
  assert.equal(campos.Comandos, '`/` (slash)');
  assert.equal(campos.Prefixo, undefined);

  const botoes = botoesDoPainel(payload);
  const porId = Object.fromEntries(botoes.map((b) => [b.custom_id, b]));
  assert.equal(porId['central:minha'].label, 'Minha sombra');
  assert.equal(porId['central:invocar'].label, 'Invocar sombra');
  assert.equal(porId['central:ajuda'].label, 'Ajuda');
  assert.equal(porId['central:perfil'].label, 'Meu perfil');
  for (const acao of ['ligada', 'manutencao', 'desligada', 'reativada']) {
    assert.ok(porId[`central:status:${acao}`], acao);
  }
});

test('botões Ajuda e Meu perfil respondem ephemeral', async (t) => {
  const store = await storeTemporaria(t);
  const handlers = createHandlers({ store, config, suspenseMs: 0 });

  const ajuda = fakeInteraction({ customId: 'central:ajuda' });
  await handlers.handleInteraction(ajuda.interaction);
  assert.equal(ajuda.respostas[0].payload.ephemeral, true);
  assert.match(ajuda.respostas[0].payload.embeds[0].toJSON().title, /Ajuda/);
  const textoAjuda = JSON.stringify(ajuda.respostas[0].payload.embeds[0].toJSON());
  assert.match(textoAjuda, /\/igris/);
  assert.match(textoAjuda, /\/userinfo/);

  const perfil = fakeInteraction({ customId: 'central:perfil', autoridade: true });
  await handlers.handleInteraction(perfil.interaction);
  assert.equal(perfil.respostas[0].payload.ephemeral, true);
  const embed = perfil.respostas[0].payload.embeds[0].toJSON();
  assert.match(embed.title, /Tester/);
  const campos = Object.fromEntries(embed.fields.map((f) => [f.name, f.value]));
  assert.equal(campos.Frota, 'Sem frota');
  assert.match(campos.Cargos, /Developer/);
});

test('botões Minha sombra e Invocar reutilizam o fluxo das sombras', async (t) => {
  const store = await storeTemporaria(t);
  const handlers = createHandlers({ store, config, suspenseMs: 0, rng: () => 0 });

  const minha = fakeInteraction({ customId: 'central:minha' });
  await handlers.handleInteraction(minha.interaction);
  assert.equal(minha.respostas[0].payload.ephemeral, true);
  assert.match(minha.respostas[0].payload.content, /ainda não tem uma sombra/);

  const invocar = fakeInteraction({ customId: 'central:invocar' });
  await handlers.handleInteraction(invocar.interaction);
  assert.equal(invocar.respostas[0].payload.ephemeral, true);
  assert.match(invocar.respostas[1].payload.embeds[0].toJSON().title, /Soldado|Lobo/);
  assert.ok(await store.getPet(config.guildId, 'user1'));
});

test('/ajuda e /userinfo slash funcionam sem prefixo', async (t) => {
  const store = await storeTemporaria(t);
  const handlers = createHandlers({ store, config, suspenseMs: 0 });

  const ajuda = fakeInteraction({ commandName: 'ajuda' });
  await handlers.handleInteraction(ajuda.interaction);
  assert.equal(ajuda.respostas[0].payload.ephemeral, true);
  assert.match(ajuda.respostas[0].payload.embeds[0].toJSON().title, /Ajuda/);

  const alvo = {
    id: 'alvo1', displayName: 'Alvo',
    user: { id: 'alvo1', username: 'alvo', createdAt: new Date(0) },
    joinedAt: new Date(0), roles: { cache: new Map() },
  };
  const info = fakeInteraction({ commandName: 'userinfo', alvo });
  await handlers.handleInteraction(info.interaction);
  assert.equal(info.respostas[0].payload.ephemeral, true);
  assert.match(info.respostas[0].payload.embeds[0].toJSON().title, /Alvo/);
});

test('controle da Central: não-autoridade é recusada e status não muda', async (t) => {
  const store = await storeTemporaria(t);
  const handlers = createHandlers({ store, config, suspenseMs: 0 });
  const tentativa = fakeInteraction({ customId: 'central:status:desligada' });
  await handlers.handleInteraction(tentativa.interaction);
  assert.equal(tentativa.respostas[0].tipo, 'reply');
  assert.equal(tentativa.respostas[0].payload.ephemeral, true);
  assert.match(tentativa.respostas[0].payload.embeds[0].toJSON().title, /recusada/);
  assert.equal(await createCentralService(store).getStatus(config.guildId), 'ligada');
});

test('controle da Central: autoridade muda, painel atualiza e persiste', async (t) => {
  const store = await storeTemporaria(t);
  const handlers = createHandlers({ store, config, suspenseMs: 0 });
  const mudanca = fakeInteraction({ customId: 'central:status:manutencao', autoridade: true });
  await handlers.handleInteraction(mudanca.interaction);

  assert.equal(mudanca.respostas[0].tipo, 'update');
  assert.match(mudanca.respostas[0].payload.content, /manutenção/);
  assert.deepEqual(mudanca.respostas[0].payload.allowedMentions, { parse: [] });
  const campos = Object.fromEntries(
    mudanca.respostas[0].payload.embeds[0].toJSON().fields.map((f) => [f.name, f.value]),
  );
  assert.match(campos.Sistema, /manutenção/i);

  const store2 = new JsonStore(store.file);
  await store2.init();
  assert.equal(await createCentralService(store2).getStatus(config.guildId), 'manutencao');
});

test('controle da Central: sem permissão do bot, autoridade não altera status', async (t) => {
  const store = await storeTemporaria(t);
  const handlers = createHandlers({ store, config, suspenseMs: 0 });
  const tentativa = fakeInteraction({
    customId: 'central:status:desligada',
    dono: true,
    permsBot: ['ViewChannel'],
  });
  await handlers.handleInteraction(tentativa.interaction);
  assert.equal(tentativa.respostas[0].payload.ephemeral, true);
  assert.match(tentativa.respostas[0].payload.content, /não foi alterado/);
  assert.equal(await createCentralService(store).getStatus(config.guildId), 'ligada');
});

test('diagnóstico: prefixo legado reativado loga comando e servidor, sem conteúdo', async (t) => {
  const store = await storeTemporaria(t);
  const logs = [];
  const handler = createPrefixHandler({
    store, config: { ...config, prefixEnabled: true },
    apagarAposMs: 0, logger: { log: (m) => logs.push(m) },
  });
  const enviados = [];
  const guild = { id: config.guildId, ownerId: 'dono1', members: { me: { id: 'bot1' }, cache: new Map() } };
  const message = {
    content: '!igris segredo-que-nao-pode-logar',
    guild,
    member: { id: 'user1', guild, roles: { cache: new Map() }, user: { id: 'user1', username: 'tester' } },
    author: { id: 'user1', username: 'tester', bot: false },
    channel: { id: 'canal1', async send(payload) { enviados.push(payload); return { async delete() {} }; } },
    deletable: true,
    async delete() {},
  };
  assert.equal(await handler.handleMessage(message), true);
  assert.equal(logs.length, 1);
  assert.match(logs[0], /!igris/);
  assert.match(logs[0], new RegExp(config.guildId));
  assert.ok(!logs[0].includes('segredo'));
  assert.ok(!logs[0].includes('user1'));
});
