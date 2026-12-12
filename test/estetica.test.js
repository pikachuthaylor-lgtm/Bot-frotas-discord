'use strict';

// Estilo 3 (anime limpo dourado) escolhido pelo VØID: tema, banner,
// painéis e customIds inalterados.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');

const {
  COR_DOURADO, COR_CARMESIM, RODAPE, BANNER_URL, arquivoBanner,
} = require('../src/identity');
const embeds = require('../src/embeds');
const prefixEmbeds = require('../src/prefix/embeds');
const funEmbeds = require('../src/fun/embeds');
const frotas = require('../src/fleets/service');
const { gruposAjuda } = require('../src/commands');
const { createHandlers } = require('../src/handlers');
const { loadConfig } = require('../src/config');

const loggerSilencioso = { log() {}, error() {} };

test('tema: dourado principal, carmesim acento, rodapé Dinastia', () => {
  assert.equal(COR_DOURADO, 0xc9a227);
  assert.equal(COR_CARMESIM, 0x8b0000);
  assert.equal(RODAPE, 'Dinastia Carmesim · Igris');
  const config = loadConfig({});
  assert.equal(config.cor, 0xc9a227);
  assert.equal(config.corAcento, 0x8b0000);
});

test('banner: PNG próprio existe e é anexável', () => {
  const bytes = arquivoBanner().attachment;
  assert.deepEqual([...bytes.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.ok(bytes.length > 10000);
  assert.equal(arquivoBanner().name, 'banner-dinastia.png');
  assert.equal(BANNER_URL, 'attachment://banner-dinastia.png');
});

test('Central: dourada, banner, rodapé e título limpo', () => {
  const json = embeds.embedPainel({}, 'ligada').toJSON();
  assert.equal(json.color, COR_DOURADO);
  assert.equal(json.title, 'Igris — Central de Comando');
  assert.equal(json.image.url, BANNER_URL);
  assert.equal(json.footer.text, RODAPE);
  assert.ok(json.fields.every((f) => f.inline || f.name === 'Controle da Central'));
  const desligada = embeds.embedPainel({}, 'desligada').toJSON();
  assert.equal(desligada.color, 0x0a0a0a);
});

test('ajuda: banner, dourada e rodapé padrão', () => {
  const json = prefixEmbeds.embedAjuda(gruposAjuda()).toJSON();
  assert.equal(json.color, COR_DOURADO);
  assert.equal(json.image.url, BANNER_URL);
  assert.equal(json.footer.text, RODAPE);
});

test('frotas: campos inline por frota, cores próprias e banner', () => {
  const json = frotas.embedPainelFrotas(
    { PURIN: 2, BLOODLINES: 0, DELTA: 1, SOL: 0, CARMESIM: 3 }, null, { requerDinastia: true },
  ).toJSON();
  assert.equal(json.color, COR_DOURADO);
  assert.equal(json.image.url, BANNER_URL);
  assert.equal(json.footer.text, RODAPE);
  assert.match(json.description, /DINASTIA CARMESIM/);
  const nomes = json.fields.map((f) => f.name);
  for (const frota of frotas.FROTAS) {
    assert.ok(nomes.some((n) => n.includes(frota.nome)), frota.nome);
    assert.equal(typeof frota.cor, 'number');
  }
  assert.ok(json.fields.every((f) => f.inline));
  assert.match(json.fields.at(-1).value, /\*\*6\*\* membros/);
  // Confirmação e sucesso na cor da frota.
  const sol = frotas.frotaValida('SOL');
  assert.equal(frotas.embedConfirmacaoFrota(sol).toJSON().color, sol.cor);
  assert.equal(frotas.embedSucessoFrota(sol).toJSON().color, sol.cor);
});

test('sombras: cartão em grade, cor da raridade e barras', () => {
  const pet = {
    species_id: 'igris', xp: 500, fome: 80, energia: 60, felicidade: 90,
  };
  const json = embeds.embedCartao(pet, { coins: 42 }, 'VØID').toJSON();
  assert.equal(json.footer.text, RODAPE);
  const nomes = json.fields.map((f) => f.name);
  for (const nome of ['Nível', 'Rank', 'Moedas', 'Progresso', 'Cuidados']) {
    assert.ok(nomes.includes(nome), nome);
  }
  assert.match(json.fields.find((f) => f.name === 'Cuidados').value, /Fome `█+░*` 80\/100/);
  const revelacao = embeds.embedRevelacao({ species_id: 'igris' }).toJSON();
  assert.equal(revelacao.fields.find((f) => f.name === 'Raridade').value, 'Épico');
});

test('diversão e comunicado seguem o tema', () => {
  const zoar = funEmbeds.embedZoar({ id: '1', nome: 'Alvo' }, { categoria: 'gamer', texto: 'x' }).toJSON();
  assert.equal(zoar.color, COR_DOURADO);
  assert.equal(zoar.footer.text, RODAPE);
  const julgar = funEmbeds.embedJulgar({ nome: 'Réu', acusacao: 'a', veredito: 'CULPADO', pena: 'p' }).toJSON();
  assert.equal(julgar.color, COR_CARMESIM);
  const anuncio = prefixEmbeds.embedAnuncio('texto', 'Dev').toJSON();
  assert.equal(anuncio.color, COR_CARMESIM);
  assert.equal(anuncio.title, 'Comunicado da Central');
  const userinfo = prefixEmbeds.embedUserinfo({
    nome: 'Soldado', id: '1', entrada: null, contaCriada: null, cargos: [], frota: 'SOL',
  }).toJSON();
  assert.equal(userinfo.color, COR_DOURADO);
  assert.equal(userinfo.title, 'Soldado');
});

test('customIds dos botões inalterados', () => {
  const ids = (linhas) => linhas.flatMap((l) => l.toJSON().components.map((b) => b.custom_id));
  assert.deepEqual(ids(embeds.botoesPainel()), [
    'central:minha', 'central:invocar', 'central:frotas', 'central:ajuda',
    'central:perfil', 'central:ranking',
    'central:status:ligada', 'central:status:manutencao',
    'central:status:desligada', 'central:status:reativada',
  ]);
  assert.deepEqual(ids(frotas.botoesFrotas()), [
    'frota:escolher:PURIN', 'frota:escolher:BLOODLINES', 'frota:escolher:DELTA',
    'frota:escolher:SOL', 'frota:escolher:CARMESIM',
  ]);
  assert.deepEqual(ids(frotas.botoesConfirmacaoFrota('tok')), [
    'frota:confirmar:tok', 'frota:cancelar:tok',
  ]);
  assert.deepEqual(ids(embeds.botoesCuidado('u1')).at(-1), 'liberar:perguntar:u1');
});

function storeMinima() {
  return {
    async getSetting() { return null; },
    async setSetting() {},
    async countFleets() { return { PURIN: 1 }; },
    async getFleet() { return null; },
    async getFleetPanel() { return { channel_id: 'c1', message_id: 'm1' }; },
  };
}

test('edição do painel fixo: sem duplicar banner, anexa se faltar', async () => {
  for (const attachments of [{ size: 1 }, { size: 0 }]) {
    const edicoes = [];
    const mensagem = {
      id: 'm1', attachments,
      async edit(payload) { edicoes.push(payload); return this; },
    };
    const canal = {
      id: 'c1',
      messages: { cache: new Map([['m1', mensagem]]), async fetch() { return mensagem; } },
      permissionsFor: () => ({ has: () => true }),
    };
    const guild = {
      id: 'g1',
      channels: { cache: new Map([['c1', canal]]), async fetch() { return canal; } },
      members: { me: { id: 'bot1', permissions: { has: () => true } } },
    };
    const ok = await frotas.atualizarPainelFixo({
      guild, config: loadConfig({}), store: storeMinima(), logger: loggerSilencioso,
    });
    assert.equal(ok, true);
    assert.equal(edicoes.length, 1);
    assert.equal(edicoes[0].embeds[0].toJSON().image.url, BANNER_URL);
    if (attachments.size > 0) assert.equal(edicoes[0].files, undefined);
    else assert.equal(edicoes[0].files[0].name, 'banner-dinastia.png');
  }
});

test('handlers: Central anexa banner só na abertura; ajuda e frotas anexam', async () => {
  const store = {
    ...storeMinima(),
    async getUser() { return { coins: 0 }; },
    async getPet() { return null; },
  };
  const handlers = createHandlers({
    store, config: loadConfig({}), suspenseMs: 0, logger: loggerSilencioso,
  });
  const respostas = [];
  const interaction = {
    guildId: 'g1', user: { id: 'u1', username: 'VØID' }, member: { id: 'u1', roles: { cache: new Map() } },
    guild: { id: 'g1', ownerId: 'dono' }, channel: { id: 'c1' },
    async reply(payload) { respostas.push(['reply', payload]); },
    async update(payload) { respostas.push(['update', payload]); },
  };
  await handlers.painelCentral(interaction);
  assert.equal(respostas[0][1].files[0].name, 'banner-dinastia.png');
  await handlers.painelCentral(interaction, { atualizar: true });
  assert.equal(respostas[1][1].files, undefined);
  await handlers.ajuda(interaction);
  assert.equal(respostas[2][1].files[0].name, 'banner-dinastia.png');
  await handlers.painelFrotas(interaction);
  assert.equal(respostas[3][1].files[0].name, 'banner-dinastia.png');
});
