'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadConfig } = require('../src/config');
const frotas = require('../src/fleets/service');
const {
  COR_CARMESIM, CENTRAL_LOG_NOME, CENTRAL_LOG_URL, arquivoCentralLog,
} = require('../src/identity');

// Log de entrada nas frotas no estilo do bot antigo (vermelho/preto,
// Central Carmesim, registro oficial) com a nossa identidade — correção
// do VØID: não é cópia igualzinha. Foto original dele embutida em base64.

const config = loadConfig({ DINASTIA_CARMESIM_ROLE_ID: '' });
const loggerSilencioso = { error() {}, log() {}, warn() {} };
// 03/12/2026 03:05 em São Paulo (UTC-3), como no print do log antigo.
const AGORA = Date.UTC(2026, 11, 3, 6, 5);

test('arte do log: JPEG original embutido em base64, anexável', () => {
  const arquivo = arquivoCentralLog();
  assert.equal(arquivo.name, 'central-carmesim-log.jpg');
  assert.equal(CENTRAL_LOG_NOME, 'central-carmesim-log.jpg');
  assert.equal(CENTRAL_LOG_URL, 'attachment://central-carmesim-log.jpg');
  assert.deepEqual([...arquivo.attachment.subarray(0, 3)], [0xff, 0xd8, 0xff]);
  assert.ok(arquivo.attachment.length > 100000);
});

test('embed de entrada: estilo Central Carmesim com nossa identidade', () => {
  const member = { id: 'user9', user: { id: 'user9', username: 'planetaterraeoco' } };
  const json = frotas.embedLogEntradaFrota({
    member, frota: frotas.frotaValida('SOL'), agora: AGORA,
  }).toJSON();

  assert.equal(json.color, COR_CARMESIM);
  assert.equal(json.author.name, 'IGRIS · CENTRAL CARMESIM');
  assert.equal(json.title, '⚔️ Entrada registrada');
  assert.deepEqual(json.fields, [
    { name: 'MEMBRO', value: 'planetaterraeoco' },
    { name: 'FROTA', value: '🔴 SOL' },
  ]);
  assert.match(json.description, /✅ Entrada realizada com sucesso\./);
  assert.match(json.description, /A luz que não se apaga\./);
  assert.equal(json.image.url, CENTRAL_LOG_URL);
  assert.equal(json.footer.text, 'REGISTRO OFICIAL | 03/12/2026 03:05 · Dinastia Carmesim');
});

test('embed de entrada: sem username cai para a menção do membro', () => {
  const json = frotas.embedLogEntradaFrota({
    member: null, userId: 'user7', frota: frotas.frotaValida('PURIN'), agora: AGORA,
  }).toJSON();
  assert.equal(json.fields[0].value, '<@user7>');
  assert.equal(json.fields[1].value, '🔴 PURIN');
});

test('embed de reset: mesmo padrão visual, sem confundir com entrada', () => {
  const member = { id: 'user9', user: { id: 'user9', username: 'planetaterraeoco' } };
  const json = frotas.embedLogResetFrota({
    member, frota: frotas.frotaValida('DELTA'), autorNome: 'VØID', agora: AGORA,
  }).toJSON();

  assert.equal(json.color, COR_CARMESIM);
  assert.equal(json.author.name, 'IGRIS · CENTRAL CARMESIM');
  assert.equal(json.title, '♻️ Reset de frota');
  assert.deepEqual(json.fields, [
    { name: 'MEMBRO', value: 'planetaterraeoco' },
    { name: 'FROTA', value: '🔴 DELTA' },
  ]);
  assert.match(json.description, /resetada por Developer/);
  assert.match(json.description, /VØID/);
  assert.equal(json.image.url, CENTRAL_LOG_URL);
  assert.equal(json.footer.text, 'REGISTRO OFICIAL | 03/12/2026 03:05 · Dinastia Carmesim');
});

test('data do registro: formato DD/MM/AAAA HH:MM em São Paulo', () => {
  assert.equal(frotas.formatarDataRegistro(AGORA), '03/12/2026 03:05');
  // Virada de dia: 01:30 UTC ainda é 22:30 do dia anterior em São Paulo.
  assert.equal(frotas.formatarDataRegistro(Date.UTC(2026, 11, 13, 1, 30)), '12/12/2026 22:30');
});

test('envio do log: menciona só o membro e anexa a arte', async () => {
  const enviados = [];
  const guild = {
    id: config.guildId,
    members: { me: { id: 'bot1' } },
    channels: {
      cache: new Map([[config.fleetLogChannelId, {
        id: config.fleetLogChannelId,
        permissionsFor: () => ({ has: () => true }),
        async send(payload) { enviados.push(payload); return payload; },
      }]]),
    },
  };
  const member = { id: 'user9', user: { id: 'user9', username: 'planetaterraeoco' } };

  const ok = await frotas.registrarLogFrota({
    guild,
    config,
    logger: loggerSilencioso,
    membroId: member.id,
    embed: frotas.embedLogEntradaFrota({
      member, frota: frotas.frotaValida('SOL'), agora: AGORA,
    }),
    files: [arquivoCentralLog()],
  });

  assert.equal(ok, true);
  assert.equal(enviados.length, 1);
  assert.equal(enviados[0].content, '<@user9>');
  assert.deepEqual(enviados[0].allowedMentions, { users: ['user9'] });
  assert.equal(enviados[0].files.length, 1);
  assert.equal(enviados[0].files[0].name, 'central-carmesim-log.jpg');
  assert.equal(enviados[0].embeds[0].toJSON().image.url, CENTRAL_LOG_URL);
});
