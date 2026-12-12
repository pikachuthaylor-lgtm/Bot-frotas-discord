'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { loadConfig, PADROES } = require('../src/config');
const { isAuthority } = require('../src/identity');
const { parseMessage, parseAnuncio } = require('../src/prefix/parser');
const { gruposAjuda, porNome } = require('../src/prefix/commands');
const { createPrefixHandler } = require('../src/prefix/handler');
const { createCentralService, normalizarAcao } = require('../src/services/central');
const { neutralizarMencoes, botPode } = require('../src/prefix/permissions');
const { isDisallowedIntentsError, loginComFallback, intentsCompletas, intentsSlash, intentsComPrefixo, intentsMinimas } = require('../src/intents');
const { embedUserinfo } = require('../src/prefix/embeds');
const { JsonStore } = require('../src/db');
const { GatewayIntentBits } = require('discord.js');

const config = loadConfig({});

async function storeTemporaria(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'igris-f3-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = new JsonStore(path.join(dir, 'local.json'));
  await store.init();
  return store;
}

// Mensagem falsa mínima, no formato que o handler usa.
function fakeMessage({ content, autoridade = false, dono = false, permsBot = null, dm = false } = {}) {
  const enviados = [];
  const canal = {
    id: 'canal1', name: 'geral',
    async send(payload) { enviados.push(payload); return { async delete() {} }; },
  };
  if (permsBot) {
    canal.permissionsFor = () => ({ has: (p) => permsBot.includes(p) });
  }
  const guild = dm ? null : {
    id: config.guildId, ownerId: 'dono1',
    members: {
      me: { id: 'bot1' },
      cache: new Map(),
      async fetch(id) { return { id, displayName: 'Alvo', user: { id, username: 'alvo', createdAt: new Date(0) }, joinedAt: new Date(0), roles: { cache: new Map() } }; },
    },
    channels: { cache: new Map([[canal.id, canal]]) },
  };
  const member = {
    id: dono ? 'dono1' : 'user1', displayName: 'Tester', guild,
    roles: { cache: new Map(autoridade ? [[config.developerRoleId, { id: config.developerRoleId, name: 'Developer' }]] : []) },
    user: { id: dono ? 'dono1' : 'user1', username: 'tester', createdAt: new Date(0) },
    joinedAt: new Date(0),
  };
  const dms = [];
  const message = {
    content, guild, member, channel: canal, deletable: true, apagada: false,
    author: { id: member.id, username: 'tester', bot: false, async send(t) { dms.push(t); } },
    async delete() { this.apagada = true; },
  };
  return { message, enviados, dms, canal };
}

test('config: padrões da especificação e env sobrescreve', () => {
  assert.equal(config.prefixo, '!');
  assert.equal(config.prefixEnabled, false, 'slash-only por padrão');
  assert.equal(config.guildId, PADROES.guildId);
  assert.equal(config.developerRoleId, '1542329592079974542');
  assert.equal(config.fleetLogChannelId, '1573845871806779563');
  assert.equal(config.cor, 0xc9a227);
  assert.equal(config.corAcento, 0x8b0000);
  const outro = loadConfig({ PREFIX: '?', GUILD_ID: '123', PREFIX_ENABLED: 'true' });
  assert.equal(outro.prefixo, '?');
  assert.equal(outro.guildId, '123');
  assert.equal(outro.prefixEnabled, true);
  assert.equal(loadConfig({ PREFIX_ENABLED: 'false' }).prefixEnabled, false);
});

test('parser: comando, args, menções; ignora sem prefixo', () => {
  const p = parseMessage('!userinfo <@123> extra <#456>', '!');
  assert.equal(p.comando, 'userinfo');
  assert.deepEqual(p.userIds, ['123']);
  assert.deepEqual(p.channelIds, ['456']);
  assert.equal(parseMessage('oi !ajuda', '!'), null);
  assert.equal(parseMessage('!', '!'), null);
  assert.equal(parseMessage('!CENTRAL manutenção', '!').comando, 'central');
});

test('parser anunciar: com #canal, com menção e sem canal', () => {
  assert.deepEqual(parseAnuncio('<#999> Reunião hoje'), { channelId: '999', channelName: null, texto: 'Reunião hoje' });
  assert.deepEqual(parseAnuncio('#avisos Reunião hoje'), { channelId: null, channelName: 'avisos', texto: 'Reunião hoje' });
  assert.deepEqual(parseAnuncio('Reunião hoje'), { channelId: null, channelName: null, texto: 'Reunião hoje' });
});

test('isAuthority: dono, Developer, membro comum, nulo', () => {
  const guild = { ownerId: 'dono1' };
  assert.equal(isAuthority({ id: 'dono1', guild, roles: { cache: new Map() } }, config), true);
  assert.equal(isAuthority({ id: 'u2', guild, roles: { cache: new Map([[config.developerRoleId, {}]]) } }, config), true);
  assert.equal(isAuthority({ id: 'u3', guild, roles: { cache: new Map() } }, config), false);
  assert.equal(isAuthority(null, config), false);
});

test('ajuda lista só slash implementados (prefixo não é anunciado)', () => {
  const grupos = gruposAjuda();
  const usos = Object.values(grupos).flat().map((c) => c.uso);
  for (const esperado of ['/igris [membro]', '/ajuda', '/userinfo [membro]', '/anunciar texto [canal]', '/central status', '/invocar']) {
    assert.ok(usos.includes(esperado), esperado);
  }
  assert.ok(usos.every((u) => u.startsWith('/')), 'nenhum comando com ! na ajuda');
  // Frotas e XP ainda não existem: não podem ser anunciados.
  for (const futuro of ['/frota', '/nivel', '/ranking', '/adotar']) {
    assert.ok(!usos.some((u) => u === futuro || u.startsWith(`${futuro} `)), futuro);
  }
  assert.equal(porNome.size, 11); // registro legado continua existindo
});

test('central: transições, acento e bloqueio', async (t) => {
  const store = await storeTemporaria(t);
  const central = createCentralService(store);
  assert.equal(await central.getStatus('g1'), 'ligada');
  assert.equal(normalizarAcao('manutenção'), 'manutencao');
  assert.equal(normalizarAcao('REATIVADA'), 'reativada');
  assert.equal(normalizarAcao('explodir'), null);
  await central.setAcao('g1', 'manutencao');
  assert.equal(await central.getStatus('g1'), 'manutencao');
  assert.equal(central.podeUsar('manutencao', 'userinfo', false).permitido, false);
  assert.equal(central.podeUsar('manutencao', 'ajuda', false).permitido, true);
  assert.equal(central.podeUsar('manutencao', 'userinfo', true).permitido, true);
  assert.equal(central.podeUsar('desligada', 'ajuda', false).silencioso, true);
  assert.equal(central.podeUsar('desligada', 'ajuda', true).permitido, true);
  const r = await central.setAcao('g1', 'reativada');
  assert.equal(r.status, 'ligada');
  assert.equal(await central.getStatus('g1'), 'ligada');
  // Persiste em nova instância do mesmo arquivo.
  const store2 = new JsonStore(store.file);
  await store2.init();
  assert.equal(await createCentralService(store2).getStatus('g1'), 'ligada');
});

test('fallback de intents: disallowed cai para mínimas, outro erro propaga', async () => {
  // Slash-only: sem MessageContent nem GuildMessages no login principal.
  assert.deepEqual(intentsSlash(), [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers]);
  assert.deepEqual(intentsCompletas(), intentsSlash());
  assert.ok(!intentsCompletas().includes(GatewayIntentBits.MessageContent));
  assert.ok(!intentsCompletas().includes(GatewayIntentBits.GuildMessages));
  // Prefixo legado reativado é o único caminho que pede conteúdo.
  assert.ok(intentsComPrefixo().includes(GatewayIntentBits.MessageContent));
  assert.deepEqual(intentsMinimas(), [GatewayIntentBits.Guilds]);
  assert.equal(isDisallowedIntentsError(Object.assign(new Error('x'), { code: 4014 })), true);
  assert.equal(isDisallowedIntentsError(new Error('Used disallowed intents')), true);
  assert.equal(isDisallowedIntentsError(new Error('token inválido')), false);

  let tentativas = 0;
  const criar = () => ({
    async login() {
      tentativas += 1;
      if (tentativas === 1) throw Object.assign(new Error('disallowed intents'), { code: 4014 });
    },
    destroy() {},
  });
  const avisos = [];
  const { fallback } = await loginComFallback(criar, 'token-fake', { error: (m) => avisos.push(m) });
  assert.equal(fallback, true);
  assert.equal(tentativas, 2);
  assert.match(avisos[0], /Server Members Intent/);
  assert.match(avisos[0], /Message Content Intent NÃO é necessária/);

  await assert.rejects(
    () => loginComFallback(() => ({ async login() { throw new Error('token inválido'); }, destroy() {} }), 'x', { error() {} }),
    /token inválido/,
  );
});

test('userinfo: formatação com frota vazia', () => {
  const embed = embedUserinfo({ nome: 'Tester', id: '42', entrada: new Date(0), contaCriada: new Date(0), cargos: [], frota: null });
  const json = embed.toJSON();
  assert.equal(json.color, 0xc9a227);
  const campos = Object.fromEntries(json.fields.map((f) => [f.name, f.value]));
  assert.equal(campos.Frota, 'Sem frota');
  assert.match(campos.ID, /42/);
});

test('segurança: @everyone/@here neutralizados', () => {
  const texto = neutralizarMencoes('Atenção @everyone e @here e @EVERYONE');
  assert.ok(!/@everyone/i.test(texto.replace(/@\u200b/g, '@X')));
  assert.ok(texto.includes('@\u200beveryone'));
  assert.ok(texto.includes('@\u200bhere'));
});

test('segurança: botPode detecta permissão faltante', () => {
  const guild = { members: { me: { id: 'bot1' } } };
  const canal = { permissionsFor: () => ({ has: (p) => p === 'SendMessages' }) };
  const r = botPode(canal, guild, ['SendMessages', 'EmbedLinks']);
  assert.equal(r.ok, false);
  assert.deepEqual(r.faltando, ['EmbedLinks']);
});

test('smoke: !igris, !ajuda, DM ignorada, bot ignorado', async (t) => {
  const store = await storeTemporaria(t);
  const handler = createPrefixHandler({ store, config: { ...config, prefixEnabled: true }, apagarAposMs: 0 });
  const a = fakeMessage({ content: '!igris' });
  assert.equal(await handler.handleMessage(a.message), true);
  assert.match(a.enviados[0].embeds[0].toJSON().title, /Central de Comando/);
  const b = fakeMessage({ content: '!ajuda' });
  await handler.handleMessage(b.message);
  assert.match(b.enviados[0].embeds[0].toJSON().title, /Ajuda/);
  const dm = fakeMessage({ content: '!ajuda', dm: true });
  assert.equal(await handler.handleMessage(dm.message), false);
  const bot = fakeMessage({ content: '!ajuda' });
  bot.message.author.bot = true;
  assert.equal(await handler.handleMessage(bot.message), false);
});

test('smoke segurança: não-Developer recusado em !anunciar e !central', async (t) => {
  const store = await storeTemporaria(t);
  const handler = createPrefixHandler({ store, config: { ...config, prefixEnabled: true }, apagarAposMs: 0 });
  const a = fakeMessage({ content: '!anunciar oi @everyone' });
  await handler.handleMessage(a.message);
  assert.match(a.enviados[0].embeds[0].toJSON().title, /recusada/);
  assert.equal(a.message.apagada, false);
  const c = fakeMessage({ content: '!central desligada' });
  await handler.handleMessage(c.message);
  assert.match(c.enviados[0].embeds[0].toJSON().title, /recusada/);
  assert.equal(await handler.central.getStatus(config.guildId), 'ligada');
});

test('smoke segurança: Developer anuncia com @everyone neutralizado e comando apagado', async (t) => {
  const store = await storeTemporaria(t);
  const handler = createPrefixHandler({ store, config: { ...config, prefixEnabled: true }, apagarAposMs: 0 });
  const a = fakeMessage({
    content: '!anunciar Atenção @everyone reunião',
    autoridade: true,
    permsBot: ['ViewChannel', 'SendMessages', 'EmbedLinks', 'ManageMessages'],
  });
  await handler.handleMessage(a.message);
  const embed = a.enviados[0].embeds[0].toJSON();
  assert.ok(embed.description.includes('@\u200beveryone'));
  assert.deepEqual(a.enviados[0].allowedMentions, { parse: [] });
  assert.equal(a.message.apagada, true);
  assert.match(a.dms[0], /publicado/);
});

test('smoke segurança: sem permissão do bot, anúncio e central não executam nem quebram', async (t) => {
  const store = await storeTemporaria(t);
  const handler = createPrefixHandler({ store, config: { ...config, prefixEnabled: true }, apagarAposMs: 0 });
  const semPerm = ['ViewChannel']; // sem SendMessages/EmbedLinks/ManageMessages
  const a = fakeMessage({ content: '!anunciar oi', autoridade: true, permsBot: semPerm });
  await handler.handleMessage(a.message);
  assert.equal(a.enviados.length, 0); // nada publicado
  assert.match(a.dms[0], /Não tenho permissão/);
  assert.equal(a.message.apagada, false); // sem ManageMessages, não apaga
  const c = fakeMessage({ content: '!central manutencao', dono: true, permsBot: semPerm });
  await handler.handleMessage(c.message);
  assert.equal(await handler.central.getStatus(config.guildId), 'ligada'); // status intacto
  assert.match(c.dms[0], /não foi alterado/);
});

test('smoke: !central manutenção bloqueia membro comum, Developer continua', async (t) => {
  const store = await storeTemporaria(t);
  const handler = createPrefixHandler({ store, config: { ...config, prefixEnabled: true }, apagarAposMs: 0 });
  const c = fakeMessage({ content: '!central manutenção', autoridade: true });
  await handler.handleMessage(c.message);
  assert.match(c.enviados[0].embeds[0].toJSON().title, /manutenção/);
  const membro = fakeMessage({ content: '!userinfo' });
  await handler.handleMessage(membro.message);
  assert.match(String(membro.enviados[0]), /manutenção/);
  const dev = fakeMessage({ content: '!userinfo', autoridade: true });
  await handler.handleMessage(dev.message);
  assert.ok(dev.enviados[0].embeds);
  const volta = fakeMessage({ content: '!central reativada', autoridade: true });
  await handler.handleMessage(volta.message);
  assert.equal(await handler.central.getStatus(config.guildId), 'ligada');
});
