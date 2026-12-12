'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { loadConfig } = require('../src/config');
const { commands, slashMeta } = require('../src/commands');
const content = require('../src/fun/content');
const { createCooldowns } = require('../src/fun/cooldown');
const { createFunService } = require('../src/fun/service');
const apagar = require('../src/moderation/apagar');
const apagarFlow = require('../src/moderation/flow');
const { createHandlers } = require('../src/handlers');
const { createPrefixHandler } = require('../src/prefix/handler');
const { gruposAjuda } = require('../src/prefix/commands');
const { JsonStore } = require('../src/db');

const config = loadConfig({});
const AGORA = 1_800_000_000_000;

async function storeTemporaria(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'igris-fase4-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = new JsonStore(path.join(dir, 'local.json'));
  await store.init();
  return store;
}

// ------------------------------------------------------------- conteúdo
test('zoação: 9 categorias exatas, 30–50 respostas únicas cada', () => {
  assert.deepEqual(content.CATEGORIAS_ZOACAO, [
    'geral', 'humilhacao', 'gay', 'gamer', 'azarado', 'lerdo', 'otaku', 'romance', 'especial',
  ]);
  for (const categoria of content.CATEGORIAS_ZOACAO) {
    const respostas = content.respostasZoacao(categoria);
    assert.ok(respostas.length >= 30 && respostas.length <= 50, `${categoria}: ${respostas.length}`);
    assert.equal(new Set(respostas).size, respostas.length, `${categoria} sem duplicadas`);
  }
});

test('zoação: isolamento total entre categorias (romance não vaza)', () => {
  const conjuntos = new Map(content.CATEGORIAS_ZOACAO.map((c) => [c, new Set(content.respostasZoacao(c))]));
  for (const [a, setA] of conjuntos) {
    for (const [b, setB] of conjuntos) {
      if (a === b) continue;
      for (const resposta of setA) assert.ok(!setB.has(resposta), `${a} vazou para ${b}`);
    }
  }
  // Toda resposta de romance é de romance, e nenhuma outra categoria usa
  // o vocabulário romântico central.
  const romance = /coração|crush|apaixonad|cupido|romance|declaração|borboletas|amor|casal|paixão/i;
  for (const resposta of conjuntos.get('romance')) assert.match(resposta, romance);
  for (const [categoria, set] of conjuntos) {
    if (categoria === 'romance') continue;
    for (const resposta of set) assert.doesNotMatch(resposta, romance, categoria);
  }
  // Sorteio com RNG em todas as faixas sempre devolve a categoria pedida.
  for (const categoria of content.CATEGORIAS_ZOACAO) {
    for (const r of [0, 0.25, 0.5, 0.75, 0.999]) {
      const sorteio = content.sortearZoacao(categoria, '<@42>', () => r);
      assert.equal(sorteio.categoria, categoria);
      assert.ok(sorteio.texto.includes('<@42>'));
      assert.ok(!sorteio.texto.includes('{nome}'));
    }
  }
  assert.equal(content.normalizarCategoria('Humilhação'), 'humilhacao');
  assert.equal(content.normalizarCategoria('deboche'), null);
  assert.equal(content.sortearZoacao('deboche', 'x'), null);
});

test('julgamento: 30+ variações únicas com acusação e pena', () => {
  const lista = content.julgamentos();
  assert.ok(lista.length >= 30, String(lista.length));
  assert.equal(new Set(lista.map((j) => `${j.acusacao}|${j.pena}`)).size, lista.length);
  const j = content.sortearJulgamento('<@42>', () => 0.5);
  assert.ok(j.acusacao && j.pena && j.veredito);
});

test('saudações: 50–100 variações únicas por período, modelo da spec incluído', () => {
  for (const periodo of ['bomdia', 'boatarde', 'boanoite']) {
    const lista = content.variacoesSaudacao(periodo);
    assert.ok(lista.length >= 50 && lista.length <= 100, `${periodo}: ${lista.length}`);
    assert.equal(new Set(lista).size, lista.length, periodo);
  }
  const bomdia = content.variacoesSaudacao('bomdia');
  assert.ok(bomdia.some((v) => v.includes('BOM DIA, CENTRAL!')
    && v.includes('Sistema: ONLINE') && v.includes('Sanidade: QUESTIONÁVEL')));
});

// ------------------------------------------------------------- cooldown
test('cooldown: bloqueia repetição, libera depois, separa usuário/comando', () => {
  const cooldowns = createCooldowns();
  assert.equal(cooldowns.tentar('zoar:g:u1', 10000, AGORA).ok, true);
  const bloqueado = cooldowns.tentar('zoar:g:u1', 10000, AGORA + 3000);
  assert.equal(bloqueado.ok, false);
  assert.equal(bloqueado.restanteMs, 7000);
  assert.equal(cooldowns.tentar('zoar:g:u2', 10000, AGORA + 3000).ok, true);
  assert.equal(cooldowns.tentar('julgar:g:u1', 10000, AGORA + 3000).ok, true);
  assert.equal(cooldowns.tentar('zoar:g:u1', 10000, AGORA + 10000).ok, true);
});

test('fun service: bot não é zoado/julgado, categoria inválida, cooldown', () => {
  let agora = AGORA;
  const fun = createFunService({
    config, cooldowns: createCooldowns(), rng: () => 0, agora: () => agora,
  });
  const alvo = { id: '42', nome: 'Alvo', bot: false };
  const ok = fun.zoar({ guildId: 'g', userId: 'u1', alvo, categoriaBruta: 'romance' });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.allowedMentions, { users: ['42'] });
  assert.match(ok.embed.toJSON().title, /Romance/);

  const repetido = fun.zoar({ guildId: 'g', userId: 'u1', alvo, categoriaBruta: 'geral' });
  assert.equal(repetido.ok, false);
  assert.match(repetido.mensagem, /Calma/);

  agora += 11000;
  assert.equal(fun.zoar({ guildId: 'g', userId: 'u1', alvo: { ...alvo, bot: true }, categoriaBruta: 'geral' }).ok, false);
  assert.equal(fun.zoar({ guildId: 'g', userId: 'u1', alvo, categoriaBruta: 'deboche' }).ok, false);
  assert.equal(fun.zoar({ guildId: 'g', userId: 'u1', alvo: null, categoriaBruta: 'geral' }).ok, false);
  assert.equal(fun.julgar({ guildId: 'g', userId: 'u1', alvo: { ...alvo, bot: true } }).ok, false);
  assert.equal(fun.julgar({ guildId: 'g', userId: 'u1', alvo }).ok, true);
  assert.equal(fun.saudacao({ guildId: 'g', userId: 'u1', periodo: 'bomdia' }).ok, true);
  assert.equal(fun.saudacao({ guildId: 'g', userId: 'u1', periodo: 'boanoite' }).ok, false);
});

// --------------------------------------------------------------- apagar
function membroFake({ autoridade = false, dono = false, manage = false } = {}) {
  const guild = { id: config.guildId, ownerId: 'dono1' };
  return {
    id: dono ? 'dono1' : 'user1',
    guild,
    roles: {
      cache: new Map(autoridade
        ? [[config.developerRoleId, { id: config.developerRoleId, name: 'Developer' }]]
        : []),
    },
    permissions: { has: (p) => manage && p === 'ManageMessages' },
    user: { id: dono ? 'dono1' : 'user1', username: 'tester' },
  };
}

function canalFake(mensagens, { permsBot = ['ViewChannel', 'ReadMessageHistory', 'ManageMessages'] } = {}) {
  const canal = {
    id: 'canal1',
    apagadasEmLote: null,
    permissionsFor: () => ({ has: (p) => permsBot.includes(p) }),
    messages: {
      async fetch({ limit, before }) {
        let lista = [...mensagens].sort((a, b) => b.createdTimestamp - a.createdTimestamp);
        if (before) {
          const idx = lista.findIndex((m) => m.id === before);
          lista = idx >= 0 ? lista.slice(idx + 1) : [];
        }
        return new Map(lista.slice(0, limit).map((m) => [m.id, m]));
      },
    },
    async bulkDelete(alvo) {
      canal.apagadasEmLote = alvo.map((m) => m.id);
      return new Map(alvo.map((m) => [m.id, m]));
    },
  };
  return canal;
}

function msg(id, { autor = 'alvo1', idadeMs = 60000, pinned = false } = {}) {
  return {
    id, pinned, createdTimestamp: AGORA - idadeMs,
    author: { id: autor },
    async delete() { this.deletada = true; },
  };
}

test('apagar: parse ALL/all/@membro e quantidade 1–100', () => {
  assert.deepEqual(
    apagar.parseApagar({ args: ['ALL', '50'], userIds: [] }),
    { ok: true, tudo: true, alvoId: null, quantidade: 50 },
  );
  assert.deepEqual(
    apagar.parseApagar({ args: ['all', '5'], userIds: [] }),
    { ok: true, tudo: true, alvoId: null, quantidade: 5 },
  );
  assert.deepEqual(
    apagar.parseApagar({ args: ['<@42>', '20'], userIds: ['42'] }),
    { ok: true, tudo: false, alvoId: '42', quantidade: 20 },
  );
  assert.equal(apagar.parseApagar({ args: ['ALL', '0'], userIds: [] }).motivo, 'quantidade');
  assert.equal(apagar.parseApagar({ args: ['ALL', '101'], userIds: [] }).motivo, 'quantidade');
  assert.equal(apagar.parseApagar({ args: ['20'], userIds: [] }).ok, false);
  assert.equal(apagar.parseApagar({ args: ['ALL'], userIds: [] }).ok, false);
  assert.equal(apagar.precisaConfirmacao({ tudo: true, quantidade: 1 }), true);
  assert.equal(apagar.precisaConfirmacao({ tudo: false, quantidade: 20 }), false);
  assert.equal(apagar.precisaConfirmacao({ tudo: false, quantidade: 21 }), true);
});

test('apagar: exige Developer E ManageMessages; bot sem permissão recusa', () => {
  const guild = { id: config.guildId, ownerId: 'dono1', members: { me: { id: 'bot1' } } };
  const canal = canalFake([]);
  const pedido = { tudo: false, alvoId: '42', quantidade: 5 };

  // Membro comum com ManageMessages: não basta.
  let v = apagarFlow.validarApagar({
    member: membroFake({ manage: true }), canal, guild, config, pedidoBruto: pedido,
  });
  assert.equal(v.ok, false);
  assert.match(v.mensagem, /Developer/);

  // Developer sem ManageMessages: não basta.
  v = apagarFlow.validarApagar({
    member: membroFake({ autoridade: true }), canal, guild, config, pedidoBruto: pedido,
  });
  assert.equal(v.ok, false);
  assert.match(v.mensagem, /Gerenciar Mensagens/);

  // Developer + ManageMessages, mas bot sem permissão no canal.
  const canalSemPerm = canalFake([], { permsBot: ['ViewChannel'] });
  v = apagarFlow.validarApagar({
    member: membroFake({ autoridade: true, manage: true }),
    canal: canalSemPerm, guild, config, pedidoBruto: pedido,
  });
  assert.equal(v.ok, false);
  assert.match(v.mensagem, /Nenhuma mensagem foi apagada/);

  // Tudo certo.
  v = apagarFlow.validarApagar({
    member: membroFake({ autoridade: true, manage: true }), canal, guild, config, pedidoBruto: pedido,
  });
  assert.equal(v.ok, true);
  // Dono do servidor também precisa de ManageMessages (defesa em profundidade).
  v = apagarFlow.validarApagar({
    member: membroFake({ dono: true }), canal, guild, config, pedidoBruto: pedido,
  });
  assert.equal(v.ok, false);
});

test('apagar: filtro preserva fixadas, antigas >14d e a mensagem do comando', async () => {
  const mensagens = [
    msg('cmd', { autor: 'dev1' }),
    msg('fixada', { pinned: true }),
    msg('antiga', { idadeMs: 15 * 24 * 60 * 60 * 1000 }),
    msg('outro', { autor: 'outro1' }),
    msg('a1'), msg('a2'), msg('a3'),
  ];
  const canal = canalFake(mensagens);
  const resultado = await apagar.executarApagar(
    canal,
    { tudo: false, alvoId: 'alvo1', quantidade: 10 },
    { excluirId: 'cmd', agora: AGORA, logger: { log() {} } },
  );
  assert.equal(resultado.apagadas, 3);
  assert.deepEqual(new Set(canal.apagadasEmLote), new Set(['a1', 'a2', 'a3']));

  const canalAll = canalFake(mensagens);
  const resultadoAll = await apagar.executarApagar(
    canalAll,
    { tudo: true, alvoId: null, quantidade: 100 },
    { excluirId: 'cmd', agora: AGORA, logger: { log() {} } },
  );
  // ALL: tudo menos comando, fixada e antiga.
  assert.equal(resultadoAll.apagadas, 4);
  assert.ok(!canalAll.apagadasEmLote.includes('fixada'));
  assert.ok(!canalAll.apagadasEmLote.includes('antiga'));
});

test('apagar: confirmação uso único, só quem chamou, expira em 30s', () => {
  const pendentes = apagar.createPendentesApagar();
  const dados = {
    userId: 'dev1', guildId: 'g1', channelId: 'c1',
    pedido: { tudo: true, alvoId: null, quantidade: 50 },
  };
  const token = pendentes.criar(dados, AGORA);
  assert.equal(
    pendentes.consumir(token, { userId: 'outro', guildId: 'g1', channelId: 'c1' }, AGORA).motivo,
    'outro_usuario',
  );
  assert.equal(
    pendentes.consumir(token, { userId: 'dev1', guildId: 'g1', channelId: 'c2' }, AGORA).motivo,
    'outro_canal',
  );
  assert.equal(
    pendentes.consumir(token, { userId: 'dev1', guildId: 'g1', channelId: 'c1' }, AGORA).ok,
    true,
  );
  // Uso único: segunda vez não existe mais.
  assert.equal(
    pendentes.consumir(token, { userId: 'dev1', guildId: 'g1', channelId: 'c1' }, AGORA).motivo,
    'inexistente',
  );
  const token2 = pendentes.criar(dados, AGORA);
  assert.equal(
    pendentes.consumir(token2, { userId: 'dev1', guildId: 'g1', channelId: 'c1' }, AGORA + 31000).motivo,
    'expirado',
  );
});

// ------------------------------------------------------ integração slash
function fakeInteraction({
  commandName = null, customId = null, autoridade = false, manage = false,
  alvo = null, categoria = 'geral', quantidade = null, tudo = false,
  canal = null, userId = 'user1',
} = {}) {
  const respostas = [];
  const guild = {
    id: config.guildId, ownerId: 'dono1',
    members: { me: { id: 'bot1' }, async fetch(id) { return { id, user: { id, username: 'alvo' } }; } },
  };
  const member = membroFake({ autoridade, manage });
  member.id = userId;
  member.user = { id: userId, username: 'tester' };
  const interaction = {
    guildId: config.guildId,
    guild,
    channel: canal || {
      id: 'canal1',
      permissionsFor: () => ({ has: () => true }),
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
      getString: () => categoria,
      getInteger: () => quantidade,
      getBoolean: () => tudo,
    },
    inGuild: () => true,
    isRepliable: () => true,
    isChatInputCommand: () => Boolean(commandName),
    isButton: () => Boolean(customId),
    async reply(payload) { respostas.push({ tipo: 'reply', payload }); this.replied = true; },
    async update(payload) { respostas.push({ tipo: 'update', payload }); this.replied = true; },
    async followUp(payload) { respostas.push({ tipo: 'followUp', payload }); },
  };
  return { interaction, respostas };
}

test('slash novos registrados com choices e /apagar restrito', () => {
  const nomes = commands.map((c) => c.name);
  for (const nome of ['zoar', 'julgar', 'bomdia', 'boatarde', 'boanoite', 'apagar']) {
    assert.ok(nomes.includes(nome), nome);
  }
  assert.deepEqual(slashMeta.map((s) => s.nome), nomes);
  const zoar = commands.find((c) => c.name === 'zoar');
  const opcaoCategoria = zoar.options.find((o) => o.name === 'categoria');
  assert.deepEqual(opcaoCategoria.choices.map((c) => c.value), content.CATEGORIAS_ZOACAO);
  const apagarCmd = commands.find((c) => c.name === 'apagar');
  assert.ok(apagarCmd.default_member_permissions, 'apagar restrito por permissão padrão');
  const usos = Object.values(gruposAjuda()).flat().map((c) => c.uso);
  for (const esperado of ['/zoar membro categoria', '/julgar membro', '/bomdia', '/apagar quantidade [membro] [tudo]']) {
    assert.ok(usos.includes(esperado), esperado);
  }
  assert.ok(usos.every((u) => u.startsWith('/')), 'ajuda só anuncia slash');
});

test('slash /zoar romance, /julgar e /bomdia respondem com embed', async (t) => {
  const store = await storeTemporaria(t);
  const handlers = createHandlers({ store, config, rng: () => 0, suspenseMs: 0 });
  const alvo = { id: '42', displayName: 'Alvo', user: { id: '42', username: 'alvo', bot: false } };

  const zoar = fakeInteraction({ commandName: 'zoar', alvo, categoria: 'romance' });
  await handlers.handleInteraction(zoar.interaction);
  assert.match(zoar.respostas[0].payload.embeds[0].toJSON().title, /Romance/);
  assert.deepEqual(zoar.respostas[0].payload.allowedMentions, { users: ['42'] });

  const julgar = fakeInteraction({ commandName: 'julgar', alvo });
  await handlers.handleInteraction(julgar.interaction);
  assert.match(julgar.respostas[0].payload.embeds[0].toJSON().title, /Tribunal da Central/);

  const bomdia = fakeInteraction({ commandName: 'bomdia' });
  await handlers.handleInteraction(bomdia.interaction);
  assert.match(bomdia.respostas[0].payload.embeds[0].toJSON().title, /BOM DIA/);
});

test('slash /apagar: sem autoridade recusa; ALL pede confirmação e só quem chamou confirma', async (t) => {
  const store = await storeTemporaria(t);
  const mensagens = [msg('m1'), msg('m2'), msg('fixada', { pinned: true })];
  const canal = canalFake(mensagens);
  const handlers = createHandlers({
    store, config, suspenseMs: 0, agora: () => AGORA, logger: { log() {} },
  });

  const comum = fakeInteraction({
    commandName: 'apagar', quantidade: 50, tudo: true, canal, manage: true,
  });
  await handlers.handleInteraction(comum.interaction);
  assert.match(comum.respostas[0].payload.content, /Developer/);
  assert.equal(canal.apagadasEmLote, null);

  const dev = fakeInteraction({
    commandName: 'apagar', quantidade: 50, tudo: true, canal,
    autoridade: true, manage: true, userId: 'dev1',
  });
  await handlers.handleInteraction(dev.interaction);
  assert.equal(dev.respostas[0].payload.ephemeral, true);
  const botoes = dev.respostas[0].payload.components
    .flatMap((linha) => linha.toJSON().components);
  const confirmar = botoes.find((b) => b.custom_id.startsWith('apagar:confirmar:'));
  assert.ok(confirmar, 'botão de confirmação');
  assert.equal(canal.apagadasEmLote, null, 'nada apagado antes de confirmar');

  // Outro usuário tentando confirmar: recusado, nada apagado.
  const intruso = fakeInteraction({ customId: confirmar.custom_id, canal, userId: 'intruso' });
  await handlers.handleInteraction(intruso.interaction);
  assert.match(intruso.respostas[0].payload.content, /Só quem chamou/);
  assert.equal(canal.apagadasEmLote, null);

  // Quem chamou confirma: apaga sem a fixada.
  const confirma = fakeInteraction({
    customId: confirmar.custom_id, canal, userId: 'dev1', autoridade: true, manage: true,
  });
  await handlers.handleInteraction(confirma.interaction);
  assert.deepEqual(new Set(canal.apagadasEmLote), new Set(['m1', 'm2']));
  assert.match(confirma.respostas[0].payload.content, /2.*apagada/);
});

// ---------------------------------------------------- integração prefixo
function fakeMessage({ content: texto, autoridade = false, manage = false, canal = null, guild = null }) {
  const enviadas = [];
  const g = guild || {
    id: config.guildId, ownerId: 'dono1',
    members: {
      me: { id: 'bot1' },
      cache: new Map([['42', {
        id: '42', displayName: 'Alvo',
        user: { id: '42', username: 'alvo', bot: false },
      }]]),
      async fetch(id) { return this.cache.get(id); },
    },
  };
  const member = membroFake({ autoridade, manage });
  member.guild = g;
  const message = {
    id: 'cmd1',
    content: texto,
    author: { id: 'user1', username: 'tester', bot: false },
    member,
    guild: g,
    channel: canal || {
      id: 'canal1',
      permissionsFor: () => ({ has: () => true }),
      async send(payload) { enviadas.push(payload); return { id: 'resp1', async delete() {} }; },
    },
    deletable: true,
    async delete() { this.deletada = true; },
  };
  if (canal && !canal.send) {
    canal.send = async (payload) => { enviadas.push(payload); return { id: 'resp1', async delete() {} }; };
  }
  return { message, enviadas };
}

test('prefixo legado reativado: !zoar romance, !julgar, !boanoite e uso inválido', async (t) => {
  const store = await storeTemporaria(t);
  const handler = createPrefixHandler({
    store, config: { ...config, prefixEnabled: true },
    rng: () => 0, apagarAposMs: 0, logger: { log() {} },
  });

  const zoar = fakeMessage({ content: '!zoar <@42> romance' });
  await handler.handleMessage(zoar.message);
  assert.match(zoar.enviadas[0].embeds[0].toJSON().title, /Romance/);
  assert.deepEqual(zoar.enviadas[0].allowedMentions, { users: ['42'] });
  assert.equal(zoar.message.deletada, true, 'comando apagado');

  const invalido = fakeMessage({ content: '!zoar <@42> deboche' });
  await handler.handleMessage(invalido.message);
  assert.match(invalido.enviadas[0].content, /categorias:/);

  const julgar = fakeMessage({ content: '!julgar <@42>' });
  await handler.handleMessage(julgar.message);
  assert.match(julgar.enviadas[0].embeds[0].toJSON().title, /Tribunal da Central/);

  const noite = fakeMessage({ content: '!boanoite' });
  await handler.handleMessage(noite.message);
  assert.match(noite.enviadas[0].embeds[0].toJSON().title, /BOA NOITE/);
});

test('prefixo legado reativado: !apagar direto (≤20, alvo) e !apagar ALL pede confirmação', async (t) => {
  const store = await storeTemporaria(t);
  const pendentesApagar = apagar.createPendentesApagar();
  const handler = createPrefixHandler({
    store, config: { ...config, prefixEnabled: true },
    apagarAposMs: 0, logger: { log() {} },
    pendentesApagar, agora: () => AGORA,
  });
  const guild = {
    id: config.guildId, ownerId: 'dono1',
    members: {
      me: { id: 'bot1' },
      cache: new Map([['42', { id: '42', displayName: 'Alvo', user: { id: '42', username: 'alvo' } }]]),
      async fetch(id) { return this.cache.get(id); },
    },
  };

  const canal = canalFake([msg('a1', { autor: '42' }), msg('a2', { autor: '42' }), msg('b1', { autor: 'outro' })]);
  const direto = fakeMessage({
    content: '!apagar <@42> 5', autoridade: true, manage: true, canal, guild,
  });
  await handler.handleMessage(direto.message);
  assert.deepEqual(new Set(canal.apagadasEmLote), new Set(['a1', 'a2']));
  assert.match(direto.enviadas[0].content, /2.*apagada/);

  const canalAll = canalFake([msg('x1'), msg('x2')]);
  const all = fakeMessage({
    content: '!apagar all 50', autoridade: true, manage: true, canal: canalAll, guild,
  });
  await handler.handleMessage(all.message);
  assert.equal(canalAll.apagadasEmLote, null, 'ALL não apaga sem confirmar');
  assert.match(all.enviadas[0].embeds[0].toJSON().title, /Confirmar limpeza/);

  const semPerm = fakeMessage({
    content: '!apagar <@42> 5', autoridade: true, manage: false,
    canal: canalFake([msg('a1', { autor: '42' })]), guild,
  });
  await handler.handleMessage(semPerm.message);
  assert.match(semPerm.enviadas[0].content, /Gerenciar Mensagens/);
});
