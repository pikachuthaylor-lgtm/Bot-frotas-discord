'use strict';

// Botões de frota no visual clean escolhido pelo VØID: todos cinza
// (Secondary), dois por linha (2+2+1), com emojis personalizados do servidor.
const test = require('node:test');
const assert = require('node:assert/strict');
const { ButtonStyle } = require('discord.js');

const { loadConfig } = require('../src/config');
const { createHandlers } = require('../src/handlers');
const frotas = require('../src/fleets/service');

const loggerSilencioso = { log() {}, error() {} };

function linhasJson(componentes) {
  return componentes.map((linha) => linha.toJSON().components);
}

function botoesJson(componentes) {
  return linhasJson(componentes).flat();
}

test('botões de frota: visual clean, três linhas 2+2+1, todos cinza', () => {
  const linhas = linhasJson(frotas.botoesFrotas(loadConfig({})));

  assert.equal(linhas.length, 3);
  assert.deepEqual(linhas.map((linha) => linha.length), [2, 2, 1]);
  assert.deepEqual(linhas.map((linha) => linha.map((botao) => botao.label.replace(/\u2800/g, ''))), [
    ['PURIN', 'BLOODLINES'],
    ['DELTA', 'SOL'],
    ['CARMESIM'],
  ]);
  assert.deepEqual(linhas.flat().map((botao) => botao.custom_id), [
    'frota:escolher:PURIN',
    'frota:escolher:BLOODLINES',
    'frota:escolher:DELTA',
    'frota:escolher:SOL',
    'frota:escolher:CARMESIM',
  ]);
  assert.ok(linhas.flat().every((botao) => botao.style === ButtonStyle.Secondary));
  // Labels preenchidos com U+2800 para larguras iguais (Discord não
  // estica botão): nomes curtos ganham mais preenchimento, todos os
  // labels contêm o nome e ficam abaixo do limite de 80 caracteres.
  const preenchidos = linhas.flat().map((botao) => botao.label);
  assert.ok(preenchidos.every((label) => label.length <= 80));
  assert.ok(preenchidos[0].includes('PURIN') && preenchidos[0].length > 'PURIN'.length);
  assert.ok(preenchidos[3].includes('SOL') && preenchidos[3].length > 'SOL'.length);
  assert.ok(preenchidos.filter((_, i) => i !== 1).every((label) => label.startsWith('\u2800') && label.endsWith('\u2800')));
});

test('emojis personalizados: ID puro, código estático e código animado', () => {
  const config = loadConfig({
    FLEET_EMOJI_PURIN: '123456789012345678',
    FLEET_EMOJI_DELTA: '<:delta_custom:234567890123456789>',
    FLEET_EMOJI_SOL: '<a:sol_animado:345678901234567890>',
  });

  assert.deepEqual(config.fleetEmojis, {
    PURIN: '123456789012345678',
    BLOODLINES: null,
    DELTA: '<:delta_custom:234567890123456789>',
    SOL: '<a:sol_animado:345678901234567890>',
    CARMESIM: null,
  });

  const botoes = botoesJson(frotas.botoesFrotas(config));
  assert.deepEqual(botoes[0].emoji, {
    id: '123456789012345678', name: 'purin', animated: false,
  });
  assert.deepEqual(botoes[1].emoji, { id: undefined, name: '🩸', animated: false });
  assert.deepEqual(botoes[2].emoji, {
    id: '234567890123456789', name: 'delta_custom', animated: false,
  });
  assert.deepEqual(botoes[3].emoji, {
    id: '345678901234567890', name: 'sol_animado', animated: true,
  });

  const campos = frotas.embedPainelFrotas({}, null, { config }).toJSON().fields;
  assert.equal(campos[0].name, '<:purin:123456789012345678> PURIN');
  assert.equal(campos[1].name, '🩸 BLOODLINES');
  assert.equal(campos[2].name, '<:delta_custom:234567890123456789> DELTA');
  assert.equal(campos[3].name, '<a:sol_animado:345678901234567890> SOL');
});

test('emoji personalizado inválido cai para unicode sem quebrar', () => {
  const invalidos = [
    'purin',
    '123',
    '<:nome:abc>',
    '<:x:123456789012345678>',
    '<a:nome:>',
    '<:nome com espaco:123456789012345678>',
    ' <:nome:123456789012345678> lixo',
  ];

  for (const valor of invalidos) {
    assert.equal(frotas.parseEmojiPersonalizado(valor), null, valor);
    const config = loadConfig({ FLEET_EMOJI_PURIN: valor });
    const [botao] = botoesJson(frotas.botoesFrotas(config));
    assert.deepEqual(botao.emoji, { id: undefined, name: '🍮', animated: false }, valor);
    const campo = frotas.embedPainelFrotas({}, null, { config }).toJSON().fields[0];
    assert.equal(campo.name, '🍮 PURIN', valor);
  }

  assert.equal(frotas.parseEmojiPersonalizado(null), null);
  assert.equal(frotas.parseEmojiPersonalizado(123456789012345678), null);
});

test('/frotas usa layout clean 2+2+1 e emoji personalizado do config', async () => {
  const config = loadConfig({
    DINASTIA_CARMESIM_ROLE_ID: '',
    FLEET_EMOJI_CARMESIM: '<:carmesim_custom:456789012345678901>',
  });
  const store = {
    async countFleets() { return {}; },
    async getFleet() { return { fleet: 'CARMESIM' }; },
  };
  const handlers = createHandlers({
    store, config, suspenseMs: 0, logger: loggerSilencioso,
  });
  let payload;
  await handlers.painelFrotas({
    guildId: 'g1',
    user: { id: 'u1' },
    async reply(resposta) { payload = resposta; },
  });

  const linhas = linhasJson(payload.components);
  assert.equal(linhas.length, 3);
  assert.deepEqual(linhas.map((linha) => linha.length), [2, 2, 1]);
  assert.ok(linhas.flat().every((botao) => botao.style === ButtonStyle.Secondary));
  assert.deepEqual(linhas[2][0].emoji, {
    id: '456789012345678901', name: 'carmesim_custom', animated: false,
  });
  const campos = payload.embeds[0].toJSON().fields;
  assert.equal(campos[4].name, '<:carmesim_custom:456789012345678901> CARMESIM');
  assert.match(campos.at(-1).value, /<:carmesim_custom:456789012345678901> \*\*CARMESIM\*\*/);
});

test('painel fixo publicado e atualizado mantém layout clean e emojis', async () => {
  const config = loadConfig({
    FLEET_EMOJI_BLOODLINES: '567890123456789012',
  });
  const edicoes = [];
  const mensagem = {
    id: 'msg-painel',
    attachments: { size: 1 },
    async edit(payload) { edicoes.push(payload); return this; },
  };
  const canal = {
    id: 'canal-frotas',
    permissionsFor: () => ({ has: () => true }),
    async send() { return mensagem; },
    messages: {
      cache: new Map([['msg-painel', mensagem]]),
      async fetch() { return mensagem; },
    },
  };
  const guild = {
    id: 'g1',
    channels: {
      cache: new Map([['canal-frotas', canal]]),
      async fetch() { return canal; },
    },
    members: { me: { id: 'bot1' } },
  };
  const store = {
    async countFleets() { return { BLOODLINES: 2 }; },
    async setFleetPanel(guildId, channelId, messageId) {
      return { guild_id: guildId, channel_id: channelId, message_id: messageId };
    },
    async getFleetPanel() {
      return { channel_id: 'canal-frotas', message_id: 'msg-painel' };
    },
  };

  let publicado;
  canal.send = async (payload) => { publicado = payload; return mensagem; };
  const resultado = await frotas.publicarPainelFixo({
    guild, channel: canal, config, store, logger: loggerSilencioso,
  });
  assert.equal(resultado.ok, true);

  const atualizado = await frotas.atualizarPainelFixo({
    guild, config, store, logger: loggerSilencioso,
  });
  assert.equal(atualizado, true);
  assert.equal(edicoes.length, 1);

  for (const payload of [publicado, edicoes[0]]) {
    const linhas = linhasJson(payload.components);
    assert.equal(linhas.length, 3);
    assert.deepEqual(linhas.map((linha) => linha.length), [2, 2, 1]);
    assert.ok(linhas.flat().every((botao) => botao.style === ButtonStyle.Secondary));
    assert.deepEqual(linhas[0][1].emoji, {
      id: '567890123456789012', name: 'bloodlines', animated: false,
    });
    assert.equal(
      payload.embeds[0].toJSON().fields[1].name,
      '<:bloodlines:567890123456789012> BLOODLINES',
    );
  }
});
