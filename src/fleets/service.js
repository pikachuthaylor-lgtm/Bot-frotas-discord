'use strict';

const crypto = require('crypto');
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const {
  COR_DOURADO, COR_CARMESIM, RODAPE, BANNER_URL, arquivoBanner,
  CENTRAL_LOG_URL, arquivoCentralLog,
} = require('../identity');
const { botPode, PERMS_ENVIAR_EMBED } = require('../prefix/permissions');
const { FleetJaExisteError } = require('../db');

// Fase 5 — Frotas. SEGURANÇA MÁXIMA (servidor do chefe):
//  - os cargos das frotas JÁ EXISTEM: o Igris NUNCA cria cargo novo;
//  - escolha permanente, com confirmação em dois cliques;
//  - antes de qualquer mudança: banco sem frota, nenhum cargo de frota
//    no membro, cargo localizado, bot com Manage Roles e hierarquia ok;
//  - qualquer checagem falhando = nada é salvo e nenhum cargo é mexido;
//  - ordem: checagens -> atribuir cargo -> salvar banco -> log;
//    se salvar falhar, o cargo atribuído é removido (rollback).

// Identidade de cada frota: símbolo e cor próprios (visual Dinastia).
// Botões no visual clean escolhido pelo VØID: todos cinza (Secondary),
// dois por linha (2+2+1) — ele não gostou dos botões coloridos.
const FROTAS = [
  {
    id: 'PURIN', nome: 'PURIN', emoji: '🍮', cor: 0xf2c14e,
    estiloBotao: ButtonStyle.Secondary, lema: 'Doçura que esconde veneno.',
  },
  {
    id: 'BLOODLINES', nome: 'BLOODLINES', emoji: '🩸', cor: 0xa31621,
    estiloBotao: ButtonStyle.Secondary, lema: 'O sangue reconhece os seus.',
  },
  {
    id: 'DELTA', nome: 'DELTA', emoji: '🔺', cor: 0x3fa7ff,
    estiloBotao: ButtonStyle.Secondary, lema: 'Precisão acima de tudo.',
  },
  {
    id: 'SOL', nome: 'SOL', emoji: '☀️', cor: 0xffb020,
    estiloBotao: ButtonStyle.Secondary, lema: 'A luz que não se apaga.',
  },
  {
    id: 'CARMESIM', nome: 'CARMESIM', emoji: '🟥', cor: 0x8b0000,
    estiloBotao: ButtonStyle.Secondary, lema: 'Vermelho como a Central.',
  },
];
const FROTA_POR_ID = Object.fromEntries(FROTAS.map((f) => [f.id, f]));
const CONFIRMACAO_MS = 60 * 1000;

function frotaValida(id) {
  return FROTA_POR_ID[String(id || '').toUpperCase()] || null;
}

// Emoji personalizado opcional por frota (FLEET_EMOJI_*). Aceita:
//  - ID numérico puro do emoji: 123456789012345678
//  - código estático do Discord: <:nome:123456789012345678>
//  - código animado do Discord: <a:nome:123456789012345678>
// Qualquer outro valor é ignorado e o painel volta ao emoji unicode da
// frota, sem quebrar a publicação nem a escolha.
function parseEmojiPersonalizado(valor) {
  if (typeof valor !== 'string') return null;
  const texto = valor.trim();
  if (/^\d{17,20}$/.test(texto)) {
    return { id: texto, nome: null, animado: false };
  }
  const codigo = texto.match(/^<(a)?:([A-Za-z0-9_]{2,32}):(\d{17,20})>$/);
  if (!codigo) return null;
  return { id: codigo[3], nome: codigo[2], animado: codigo[1] === 'a' };
}

function mapaEmojisPersonalizados(configOuMapa) {
  if (!configOuMapa || typeof configOuMapa !== 'object') return {};
  if (configOuMapa.fleetEmojis && typeof configOuMapa.fleetEmojis === 'object') {
    return configOuMapa.fleetEmojis;
  }
  return configOuMapa;
}

function emojiPersonalizadoDaFrota(frota, configOuMapa) {
  if (!frota) return null;
  return parseEmojiPersonalizado(mapaEmojisPersonalizados(configOuMapa)[frota.id]);
}

// Texto para campos de embed. Com ID puro, usa o nome da frota em
// minúsculas como nome do código; o Discord resolve o emoji pelo ID.
function emojiTextoDaFrota(frota, configOuMapa) {
  const personalizado = emojiPersonalizadoDaFrota(frota, configOuMapa);
  if (!personalizado) return frota.emoji;
  const nome = personalizado.nome || frota.id.toLowerCase();
  return `<${personalizado.animado ? 'a' : ''}:${nome}:${personalizado.id}>`;
}

// Valor aceito por ButtonBuilder.setEmoji: objeto para emoji do servidor
// ou string para o emoji unicode padrão.
function emojiBotaoDaFrota(frota, configOuMapa) {
  const personalizado = emojiPersonalizadoDaFrota(frota, configOuMapa);
  if (!personalizado) return frota.emoji;
  return {
    id: personalizado.id,
    name: personalizado.nome || frota.id.toLowerCase(),
    animated: personalizado.animado,
  };
}

function paraArray(colecao) {
  if (!colecao) return [];
  if (Array.isArray(colecao)) return colecao;
  if (typeof colecao.values === 'function') {
    try { return [...colecao.values()]; } catch { return []; }
  }
  return [];
}

function cargosDoServidor(guild) {
  return paraArray(guild && guild.roles && guild.roles.cache);
}

function idsDeCargosDoMembro(member) {
  const cache = member && member.roles && member.roles.cache;
  if (!cache) return new Set();
  if (Array.isArray(cache)) {
    return new Set(cache.map((r) => (typeof r === 'string' ? r : r && r.id)).filter(Boolean));
  }
  if (typeof cache.keys === 'function') {
    try { return new Set(cache.keys()); } catch { /* segue */ }
  }
  return new Set(paraArray(cache).map((r) => r && r.id).filter(Boolean));
}

// Cargo de entrada DINASTIA CARMESIM: se configurado, só quem tem esse
// cargo pode confirmar a escolha de frota. O bot NUNCA atribui nem remove
// esse cargo — ele só confere. Sem ID configurado, todos podem escolher.
function temCargoDinastia(member, config) {
  const roleId = config && config.dinastiaCarmesimRoleId;
  if (!roleId) return true;
  return idsDeCargosDoMembro(member).has(roleId);
}

function verificarGateDinastia(member, config) {
  if (temCargoDinastia(member, config)) return { ok: true };
  return {
    ok: false,
    motivo: 'sem_dinastia',
    mensagem: 'Para escolher uma frota, você precisa do cargo **DINASTIA CARMESIM**, soldado. '
      + 'Sem ele, a Central não registra sua escolha. Procure um Developer se acredita '
      + 'que já deveria ter esse cargo.',
  };
}

// Cargo configurado por ID é autoritativo: se o ID não existir no
// servidor, NÃO cai para busca por nome (evita atribuir cargo errado).
function cargoConfiguradoId(config, frotaId) {
  const ids = (config && config.fleetRoleIds) || {};
  return ids[frotaId] || null;
}

function encontrarCargoNaLista(cargos, frota, config) {
  const idConfigurado = cargoConfiguradoId(config, frota.id);
  if (idConfigurado) return cargos.find((r) => r && r.id === idConfigurado) || null;
  const alvo = frota.nome.toLowerCase();
  return cargos.find((r) => r && String(r.name || '').trim().toLowerCase() === alvo) || null;
}

async function resolverCargoDaFrota(guild, frota, config) {
  let cargo = encontrarCargoNaLista(cargosDoServidor(guild), frota, config);
  if (cargo) return cargo;
  const roles = guild && guild.roles;
  if (roles && typeof roles.fetch === 'function') {
    try {
      const idConfigurado = cargoConfiguradoId(config, frota.id);
      const resultado = idConfigurado ? await roles.fetch(idConfigurado) : await roles.fetch();
      if (resultado && resultado.id) return resultado;
      cargo = encontrarCargoNaLista(paraArray(resultado), frota, config);
      if (cargo) return cargo;
    } catch { /* cargo não localizado: tratado por quem chamou */ }
  }
  return null;
}

// Todos os cargos conhecidos de frotas que o membro já tem (para bloquear
// escolha e para o reset). Com ID configurado, só aquele ID conta; sem ID,
// qualquer cargo com o nome exato da frota conta.
async function cargosDeFrotaDoMembro(guild, member, config) {
  const idsDoMembro = idsDeCargosDoMembro(member);
  const cargos = cargosDoServidor(guild);
  const encontrados = [];
  for (const frota of FROTAS) {
    const idConfigurado = cargoConfiguradoId(config, frota.id);
    const candidatos = idConfigurado
      ? cargos.filter((r) => r && r.id === idConfigurado)
      : cargos.filter((r) => r && String(r.name || '').trim().toLowerCase() === frota.nome.toLowerCase());
    // Mesmo se o cargo não estiver no cache, o ID configurado no membro conta.
    if (idConfigurado && idsDoMembro.has(idConfigurado)
      && !candidatos.some((r) => r.id === idConfigurado)) {
      candidatos.push({ id: idConfigurado, name: frota.nome, position: null });
    }
    for (const cargo of candidatos) {
      if (idsDoMembro.has(cargo.id)) encontrados.push({ frota, cargo });
    }
  }
  return encontrados;
}

function temPermissao(permissoes, nome) {
  if (!permissoes) return false;
  try {
    if (typeof permissoes.has === 'function') {
      return Boolean(permissoes.has(nome) || permissoes.has('Administrator'));
    }
  } catch { return false; }
  if (Array.isArray(permissoes)) {
    return permissoes.includes(nome) || permissoes.includes('Administrator');
  }
  return false;
}

async function resolverBot(guild, botId) {
  const membros = guild && guild.members;
  if (membros && membros.me) return membros.me;
  if (membros && botId && typeof membros.fetch === 'function') {
    try { return await membros.fetch(botId); } catch { return null; }
  }
  return null;
}

// Confere Manage Roles + hierarquia de forma ESTRITA: sem confirmar, recusa.
function botPodeGerenciarCargo(botMember, cargo) {
  if (!botMember) {
    return { ok: false, motivo: 'sem_permissao', mensagem: 'Não consegui confirmar minhas permissões neste servidor.' };
  }
  if (!temPermissao(botMember.permissions, 'ManageRoles')) {
    return {
      ok: false, motivo: 'sem_permissao',
      mensagem: 'Não tenho a permissão **Gerenciar Cargos** (Manage Roles) neste servidor.',
    };
  }
  if (cargo && cargo.managed) {
    return {
      ok: false, motivo: 'hierarquia',
      mensagem: `O cargo **${cargo.name}** é gerenciado por integração e não pode ser atribuído manualmente.`,
    };
  }
  if (cargo && cargo.editable === false) {
    return {
      ok: false, motivo: 'hierarquia',
      mensagem: `O cargo **${cargo.name}** está acima do meu cargo ou fora do meu alcance. `
        + 'O cargo do Igris precisa ficar **acima** dos cargos de frota na lista de cargos.',
    };
  }
  const topoBot = botMember.roles && botMember.roles.highest
    ? botMember.roles.highest.position : null;
  const posicaoCargo = cargo ? cargo.position : null;
  if (!Number.isFinite(topoBot) || !Number.isFinite(posicaoCargo)) {
    return {
      ok: false, motivo: 'hierarquia',
      mensagem: 'Não consegui confirmar a hierarquia de cargos. '
        + 'O cargo do Igris precisa ficar **acima** dos cargos de frota na lista de cargos.',
    };
  }
  if (topoBot <= posicaoCargo) {
    return {
      ok: false, motivo: 'hierarquia',
      mensagem: `O cargo **${cargo.name}** está acima do meu cargo. `
        + 'O cargo do Igris precisa ficar **acima** dos cargos de frota na lista de cargos.',
    };
  }
  return { ok: true };
}

function falha(motivo, mensagem) {
  return { ok: false, motivo, mensagem };
}

// Valida tudo ANTES de mexer em qualquer coisa.
async function validarEscolha({ guild, member, frotaId, config, store, botId = null }) {
  const frota = frotaValida(frotaId);
  if (!frota) return falha('frota_invalida', 'Frota desconhecida, soldado.');
  if (!guild || !member) return falha('sem_membro', 'Não consegui localizar você neste servidor.');

  const existente = await store.getFleet(guild.id, member.id);
  if (existente) {
    const atual = frotaValida(existente.fleet);
    return falha('ja_tem_frota',
      `Você já pertence à frota **${atual ? atual.nome : existente.fleet}**. `
      + 'A escolha de frota é **permanente** e não pode ser trocada. '
      + 'Somente um Developer pode resetar com `/frota-resetar`.');
  }

  const gate = verificarGateDinastia(member, config);
  if (!gate.ok) return falha(gate.motivo, gate.mensagem);

  const cargosAtuais = await cargosDeFrotaDoMembro(guild, member, config);
  if (cargosAtuais.length) {
    const nomes = [...new Set(cargosAtuais.map((c) => c.frota.nome))].join(', ');
    return falha('ja_tem_cargo',
      `Você já carrega o cargo da frota **${nomes}** no Discord, mas não há registro na Central. `
      + 'Para não criar bagunça, nada foi alterado. Peça a um Developer para conferir '
      + 'com `/frota-resetar` antes de escolher.');
  }

  const cargo = await resolverCargoDaFrota(guild, frota, config);
  if (!cargo) {
    return falha('cargo_nao_encontrado',
      `Não encontrei o cargo **${frota.nome}** neste servidor. `
      + 'Os cargos de frota precisam já existir com esse nome exato '
      + '(ou o ID configurado nas variáveis do bot). Nada foi salvo.');
  }

  const botMember = await resolverBot(guild, botId);
  const permissao = botPodeGerenciarCargo(botMember, cargo);
  if (!permissao.ok) {
    return falha(permissao.motivo,
      `${permissao.mensagem} Nada foi salvo — avise um Developer para corrigir e tente de novo.`);
  }

  if (!member.roles || typeof member.roles.add !== 'function'
    || typeof member.roles.remove !== 'function') {
    return falha('sem_membro', 'Não consegui acessar seus cargos neste servidor. Nada foi salvo.');
  }

  return { ok: true, frota, cargo, botMember };
}

// Executa a escolha já confirmada: checagens -> cargo -> banco -> log,
// com rollback do cargo se o banco falhar.
async function escolherFrota({
  guild, member, frotaId, config, store, botId = null, agora = Date.now(), logger = console,
}) {
  const validacao = await validarEscolha({ guild, member, frotaId, config, store, botId });
  if (!validacao.ok) return validacao;
  const { frota, cargo } = validacao;

  try {
    await member.roles.add(cargo, `Igris: escolha permanente da frota ${frota.nome}`);
  } catch (err) {
    if (logger) logger.error('Erro ao atribuir cargo de frota:', err && err.message);
    return falha('erro_cargo',
      'O Discord recusou a atribuição do cargo. Nada foi salvo — avise um Developer para conferir '
      + 'a permissão Gerenciar Cargos e a posição do cargo do Igris.');
  }

  let registro;
  try {
    registro = await store.setFleet(guild.id, member.id, frota.id, agora);
  } catch (err) {
    // Rollback: sem registro no banco, o cargo não pode ficar.
    try {
      await member.roles.remove(cargo, 'Igris: rollback — registro da frota não foi salvo');
    } catch (erroRollback) {
      if (logger) {
        logger.error('CRÍTICO: cargo de frota atribuído sem registro e rollback falhou:',
          erroRollback && erroRollback.message);
      }
      return falha('erro_banco_rollback',
        'Houve uma falha ao registrar sua frota e não consegui desfazer o cargo automaticamente. '
        + 'Avise um Developer imediatamente para conferir com `/frota-resetar`.');
    }
    if (err instanceof FleetJaExisteError || (err && err.code === 'FLEET_JA_EXISTE')) {
      return falha('ja_tem_frota',
        'Você já tem uma frota registrada. A escolha é **permanente** e nada foi alterado.');
    }
    if (logger) logger.error('Erro ao salvar frota no banco:', err && err.message);
    return falha('erro_banco',
      'Houve uma falha ao registrar sua frota na Central e o cargo foi desfeito. Tente novamente.');
  }

  await atualizarPainelFixo({ guild, config, store, logger });
  await registrarLogFrota({
    guild, config, logger,
    membroId: member.id,
    embed: embedLogEntradaFrota({ member, frota, agora }),
    files: [arquivoCentralLog()],
  });

  return { ok: true, frota, cargo, registro };
}

// Reset administrativo. Ordem segura para não deixar inconsistência:
// checa permissão/hierarquia de TODOS os cargos antes -> remove cargos ->
// apaga registro; se apagar falhar, tenta devolver os cargos (rollback).
// Se não puder remover cargo, o registro NÃO é apagado.
async function resetarFrota({
  guild, member, userId, config, store, botId = null, logger = console, autorNome = null,
  agora = Date.now(),
}) {
  const alvoId = userId || (member && member.id);
  const registro = await store.getFleet(guild.id, alvoId);
  const cargosAtuais = member ? await cargosDeFrotaDoMembro(guild, member, config) : [];

  if (!registro && !cargosAtuais.length) {
    return falha('sem_frota', 'Este membro não tem frota registrada nem cargo de frota. Nada a resetar.');
  }

  if (cargosAtuais.length) {
    if (!member.roles || typeof member.roles.remove !== 'function'
      || typeof member.roles.add !== 'function') {
      return falha('sem_membro', 'Não consegui acessar os cargos deste membro. Nada foi alterado.');
    }
    const botMember = await resolverBot(guild, botId);
    for (const { cargo } of cargosAtuais) {
      const permissao = botPodeGerenciarCargo(botMember, cargo);
      if (!permissao.ok) {
        return falha(permissao.motivo,
          `${permissao.mensagem} O registro da frota **não** foi apagado para não deixar inconsistência.`);
      }
    }
  }

  const removidos = [];
  try {
    for (const { cargo } of cargosAtuais) {
      await member.roles.remove(cargo, 'Igris: reset de frota por Developer');
      removidos.push(cargo);
    }
  } catch (err) {
    // Tenta devolver o que já saiu; registro continua intacto.
    for (const cargo of removidos) {
      try { await member.roles.add(cargo, 'Igris: rollback do reset de frota'); } catch { /* log abaixo */ }
    }
    if (logger) logger.error('Erro ao remover cargo de frota no reset:', err && err.message);
    return falha('erro_cargo',
      'O Discord recusou a remoção de um cargo de frota. O registro **não** foi apagado; '
      + 'confira Gerenciar Cargos e a hierarquia e tente de novo.');
  }

  let apagado = null;
  if (registro) {
    try {
      apagado = await store.deleteFleet(guild.id, alvoId);
    } catch (err) {
      for (const cargo of removidos) {
        try { await member.roles.add(cargo, 'Igris: rollback do reset de frota'); } catch { /* log abaixo */ }
      }
      if (logger) logger.error('Erro ao apagar registro de frota no reset:', err && err.message);
      return falha('erro_banco',
        'Falha ao apagar o registro da frota; tentei devolver os cargos removidos. '
        + 'Confira o membro antes de tentar de novo.');
    }
  }

  const frotaAnterior = registro ? frotaValida(registro.fleet) : null;
  await registrarLogFrota({
    guild, config, logger,
    membroId: alvoId,
    embed: embedLogResetFrota({
      member, userId: alvoId, frota: frotaAnterior, autorNome, agora,
    }),
    files: [arquivoCentralLog()],
  });

  await atualizarPainelFixo({ guild, config, store, logger });
  return { ok: true, registro: apagado || registro, cargosRemovidos: removidos };
}

// --- Painel fixo oficial (mensagem parada no canal de frotas) ---
// /painel-frotas publica e salva a referência (guild/canal/mensagem) no
// banco. Republicar substitui a referência: o painel antigo continua
// existindo na tela, mas deixa de ser o oficial (pode ser apagado à mão).
// As contagens do painel oficial se atualizam após escolha e reset.
// Falha ao atualizar NUNCA desfaz escolha/reset: só avisa nos logs.

async function resolverCanal(guild, canalId) {
  if (!guild || !canalId) return null;
  let canal = guild.channels && guild.channels.cache
    && typeof guild.channels.cache.get === 'function'
    ? guild.channels.cache.get(canalId) : null;
  if (!canal && guild.channels && typeof guild.channels.fetch === 'function') {
    try { canal = await guild.channels.fetch(canalId); } catch { canal = null; }
  }
  return canal || null;
}

async function publicarPainelFixo({
  guild, channel, config, store, agora = Date.now(), logger = console,
}) {
  const contagens = await store.countFleets(guild.id);
  const mensagem = await channel.send({
    embeds: [embedPainelFrotas(contagens, null, {
      requerDinastia: Boolean(config && config.dinastiaCarmesimRoleId),
      config,
    })],
    components: botoesFrotas(config),
    files: [arquivoBanner()],
    allowedMentions: { parse: [] },
  });
  if (!mensagem || !mensagem.id) {
    return falha('sem_mensagem', 'O painel foi enviado, mas não consegui identificar a mensagem para salvar a referência.');
  }
  try {
    const painel = await store.setFleetPanel(guild.id, channel.id, mensagem.id, agora);
    return { ok: true, painel, mensagem };
  } catch (err) {
    if (logger) logger.error('Erro ao salvar referência do painel fixo de frotas:', err && err.message);
    // Sem referência salva, a mensagem recém-publicada viraria um painel
    // órfão que nunca atualiza: tenta removê-la para não confundir.
    try {
      if (typeof mensagem.delete === 'function') await mensagem.delete();
    } catch { /* fica para remoção manual, documentado no aviso */ }
    return falha('erro_banco',
      'Publiquei o painel, mas não consegui salvar a referência dele na Central. '
      + 'Se a mensagem tiver ficado no canal, apague-a e tente publicar de novo.');
  }
}

async function atualizarPainelFixo({ guild, config, store, logger = console }) {
  try {
    if (!guild || !store || typeof store.getFleetPanel !== 'function') return false;
    const painel = await store.getFleetPanel(guild.id);
    if (!painel) return false; // nenhum painel oficial publicado ainda
    const canal = await resolverCanal(guild, painel.channel_id);
    if (!canal || !canal.messages) {
      if (logger) {
        logger.error(`⚠️ Canal do painel fixo de frotas (${painel.channel_id}) inacessível; contagens não atualizadas.`);
      }
      return false;
    }
    const permissao = botPode(canal, guild, PERMS_ENVIAR_EMBED);
    if (!permissao.ok) {
      if (logger) {
        logger.error(`⚠️ Sem permissão no canal do painel fixo de frotas (${permissao.faltando.join(', ')}); contagens não atualizadas.`);
      }
      return false;
    }
    let mensagem = null;
    if (canal.messages.cache && typeof canal.messages.cache.get === 'function') {
      mensagem = canal.messages.cache.get(painel.message_id) || null;
    }
    if (!mensagem && typeof canal.messages.fetch === 'function') {
      try { mensagem = await canal.messages.fetch(painel.message_id); } catch { mensagem = null; }
    }
    if (!mensagem || typeof mensagem.edit !== 'function') {
      if (logger) {
        logger.error('⚠️ Mensagem do painel fixo de frotas não encontrada (apagada?); '
          + 'republique com /painel-frotas. Escolha/reset seguem válidos.');
      }
      return false;
    }
    const contagens = await store.countFleets(guild.id);
    // Editar sem `files` mantém o anexo existente (banner não duplica).
    // Painel antigo, publicado antes do banner, recebe o arquivo uma vez.
    const temAnexo = mensagem.attachments
      && (typeof mensagem.attachments.size === 'number'
        ? mensagem.attachments.size > 0
        : Array.isArray(mensagem.attachments) && mensagem.attachments.length > 0);
    await mensagem.edit({
      embeds: [embedPainelFrotas(contagens, null, {
        requerDinastia: Boolean(config && config.dinastiaCarmesimRoleId),
        config,
      })],
      components: botoesFrotas(config),
      ...(temAnexo ? {} : { files: [arquivoBanner()] }),
      allowedMentions: { parse: [] },
    });
    return true;
  } catch (err) {
    if (logger) logger.error('⚠️ Falha ao atualizar painel fixo de frotas:', err && err.message);
    return false;
  }
}

// --- Log de entrada/reset no estilo do bot antigo (print do VØID) ---
// Correção do VØID: não é cópia igualzinha do log antigo, é mais nesse
// estilo (vermelho/preto, Central Carmesim, registro oficial) com a
// nossa identidade. Canal registro-frotas: menção ao membro acima do
// embed, barra carmesim, topo da Central, campos MEMBRO (username) e
// FROTA (🔴 + nome), linha de sucesso com o lema da frota, arte grande
// CENTRAL CARMESIM (foto original do VØID) e rodapé
// "REGISTRO OFICIAL | DD/MM/AAAA HH:MM" no horário de São Paulo.
// O reset usa o mesmo padrão visual, com título e texto próprios para
// não confundir com entrada.

function formatarDataRegistro(agora = Date.now()) {
  const partes = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(agora));
  const valor = (tipo) => partes.find((p) => p.type === tipo).value;
  return `${valor('day')}/${valor('month')}/${valor('year')} ${valor('hour')}:${valor('minute')}`;
}

function nomeUsuarioDoMembro(member, userId = null) {
  const username = member && member.user && member.user.username;
  if (username) return username;
  const id = userId || (member && member.id);
  return id ? `<@${id}>` : 'membro desconhecido';
}

function embedLogFrotaBase({ member, userId = null, frota = null, agora = Date.now() }) {
  return new EmbedBuilder()
    .setColor(COR_CARMESIM)
    .setAuthor({ name: 'IGRIS · CENTRAL CARMESIM' })
    .addFields(
      { name: 'MEMBRO', value: nomeUsuarioDoMembro(member, userId) },
      { name: 'FROTA', value: frota ? `🔴 ${frota.nome}` : '🔴 —' },
    )
    .setImage(CENTRAL_LOG_URL)
    .setFooter({ text: `REGISTRO OFICIAL | ${formatarDataRegistro(agora)} · Dinastia Carmesim` });
}

function embedLogEntradaFrota({ member, userId = null, frota, agora = Date.now() }) {
  return embedLogFrotaBase({ member, userId, frota, agora })
    .setTitle('⚔️ Entrada registrada')
    .setDescription(
      '✅ Entrada realizada com sucesso.'
      + (frota && frota.lema ? `\n*${frota.lema}*` : ''),
    );
}

function embedLogResetFrota({
  member, userId = null, frota = null, autorNome = null, agora = Date.now(),
}) {
  return embedLogFrotaBase({ member, userId, frota, agora })
    .setTitle('♻️ Reset de frota')
    .setDescription(
      '✅ Frota resetada por Developer'
      + `${autorNome ? ` (**${autorNome}**)` : ''}. `
      + 'O membro já pode escolher uma nova frota.',
    );
}

// Log no canal das frotas. Falha de log NUNCA desfaz a escolha/reset.
// A mensagem menciona SÓ o membro do registro (nunca @everyone/@here).
async function registrarLogFrota({
  guild, config, embed, files = [], membroId = null, logger = console,
}) {
  try {
    const canalId = config && config.fleetLogChannelId;
    if (!guild || !canalId) return false;
    let canal = guild.channels && guild.channels.cache
      && typeof guild.channels.cache.get === 'function'
      ? guild.channels.cache.get(canalId) : null;
    if (!canal && guild.channels && typeof guild.channels.fetch === 'function') {
      try { canal = await guild.channels.fetch(canalId); } catch { canal = null; }
    }
    if (!canal || typeof canal.send !== 'function') {
      if (logger) logger.error(`⚠️ Canal de logs das frotas (${canalId}) inacessível; registro segue válido.`);
      return false;
    }
    const permissao = botPode(canal, guild, [...PERMS_ENVIAR_EMBED, 'AttachFiles']);
    if (!permissao.ok) {
      if (logger) {
        logger.error(`⚠️ Sem permissão no canal de logs das frotas (${permissao.faltando.join(', ')}); registro segue válido.`);
      }
      return false;
    }
    await canal.send({
      content: membroId ? `<@${membroId}>` : undefined,
      embeds: [embed],
      files,
      allowedMentions: membroId ? { users: [membroId] } : { parse: [] },
    });
    return true;
  } catch (err) {
    if (logger) logger.error('⚠️ Falha ao registrar log de frota:', err && err.message);
    return false;
  }
}

// Confirmações pendentes (dois cliques): uso único, só quem chamou,
// mesmo servidor/canal, com validade.
function createPendentesFrota() {
  const pendentes = new Map();
  return {
    criar(dados, agora = Date.now()) {
      const token = crypto.randomBytes(6).toString('hex');
      pendentes.set(token, { ...dados, expiraEm: agora + CONFIRMACAO_MS });
      return token;
    },
    consumir(token, { userId, guildId, channelId }, agora = Date.now()) {
      const pedido = pendentes.get(token);
      if (!pedido) return { ok: false, motivo: 'inexistente' };
      if (agora > pedido.expiraEm) {
        pendentes.delete(token);
        return { ok: false, motivo: 'expirado' };
      }
      if (pedido.userId !== userId) return { ok: false, motivo: 'outro_usuario' };
      if (pedido.guildId !== guildId || pedido.channelId !== channelId) {
        return { ok: false, motivo: 'outro_canal' };
      }
      pendentes.delete(token);
      return { ok: true, pedido };
    },
    cancelar(token, userId) {
      const pedido = pendentes.get(token);
      if (!pedido || pedido.userId !== userId) return false;
      pendentes.delete(token);
      return true;
    },
  };
}

// --- Embeds e botões ---

function embedPainelFrotas(
  contagens = {},
  minhaFrota = null,
  { requerDinastia = false, config = null, fleetEmojis = null } = {},
) {
  const fonteEmojis = fleetEmojis ? { fleetEmojis } : config;
  const totalGeral = FROTAS.reduce((soma, f) => soma + (contagens[f.id] || 0), 0);
  const embed = new EmbedBuilder()
    .setColor(COR_DOURADO)
    .setTitle('Frotas da Dinastia')
    .setDescription(
      'Escolha sua frota, soldado. Cada membro pertence a **uma única frota** '
      + 'e a escolha é **permanente** — pense bem antes de confirmar.'
      + (requerDinastia
        ? '\n\n👑 Somente membros com o cargo **DINASTIA CARMESIM** podem escolher uma frota.'
        : ''),
    )
    .addFields(
      ...FROTAS.map((f) => {
        const total = contagens[f.id] || 0;
        return {
          name: `${emojiTextoDaFrota(f, fonteEmojis)} ${f.nome}`,
          value: `**${total}** ${total === 1 ? 'membro' : 'membros'}\n*${f.lema}*`,
          inline: true,
        };
      }),
      {
        name: 'Total',
        value: `🏴 **${totalGeral}** ${totalGeral === 1 ? 'membro' : 'membros'} nas frotas`,
        inline: true,
      },
    )
    .setImage(BANNER_URL)
    .setFooter({ text: RODAPE });
  if (minhaFrota) {
    const frota = frotaValida(minhaFrota.fleet || minhaFrota);
    if (frota) {
      embed.addFields({
        name: 'Sua frota',
        value: `${emojiTextoDaFrota(frota, fonteEmojis)} **${frota.nome}** — escolha permanente registrada na Central.`,
      });
    }
  }
  return embed;
}

// O Discord não estica botão: cada um fica do tamanho do label. Para os
// pares ficarem largos e do mesmo tamanho (como na prévia Clean 2 que o
// VØID escolheu), o label é preenchido dos dois lados com U+2800
// (BRAILLE PATTERN BLANK), um espaço invisível que o Discord não corta
// das pontas. Nomes curtos ganham mais preenchimento; contagens pensadas
// para a fonte proporcional do Discord e bem abaixo do limite de 80
// caracteres do label.
const PREENCHIMENTO_BOTAO = {
  PURIN: 2,       // nome curto, par com BLOODLINES
  BLOODLINES: 0,  // nome mais longo: sem preenchimento
  DELTA: 2,       // par com SOL
  SOL: 3,         // nome mais curto de todos: mais preenchimento
  CARMESIM: 1,    // sozinho na linha, largo como os botões de cima
};
const ESPACO_INVISIVEL = '\u2800';

function labelBotaoFrota(frota) {
  const lado = ESPACO_INVISIVEL.repeat(PREENCHIMENTO_BOTAO[frota.id] || 0);
  return `${lado}${frota.nome}${lado}`;
}

function botoesFrotas(config = null) {
  // Visual clean escolhido pelo VØID: botões cinza elegantes, dois por
  // linha (2+2+1), sem cores brigando com o dourado do painel, com
  // labels preenchidos para larguras iguais (ver PREENCHIMENTO_BOTAO).
  const linhas = [];
  for (let i = 0; i < FROTAS.length; i += 2) {
    linhas.push(new ActionRowBuilder().addComponents(
      FROTAS.slice(i, i + 2).map((f) => new ButtonBuilder()
        .setCustomId(`frota:escolher:${f.id}`)
        .setLabel(labelBotaoFrota(f))
        .setEmoji(emojiBotaoDaFrota(f, config))
        .setStyle(ButtonStyle.Secondary)),
    ));
  }
  return linhas;
}

function embedConfirmacaoFrota(frota) {
  return new EmbedBuilder()
    .setColor(frota.cor)
    .setTitle(`${frota.emoji} Entrar para a frota ${frota.nome}?`)
    .setDescription(
      `*${frota.lema}*\n\n`
      + '⚠️ **A escolha de frota é permanente.** Depois de confirmar, você não '
      + 'poderá trocar de frota — somente um Developer pode resetar.\n\n'
      + 'Tem certeza, soldado?',
    )
    .setFooter({ text: RODAPE });
}

function botoesConfirmacaoFrota(token) {
  return [new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`frota:confirmar:${token}`)
      .setLabel('Confirmar escolha permanente').setEmoji('🏴').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId(`frota:cancelar:${token}`)
      .setLabel('Cancelar').setStyle(ButtonStyle.Secondary),
  )];
}

function embedSucessoFrota(frota) {
  return new EmbedBuilder()
    .setColor(frota.cor)
    .setTitle(`${frota.emoji} Frota ${frota.nome}`)
    .setDescription(
      `Sua frota foi registrada na Central, soldado.\n*${frota.lema}*\n\n`
      + 'A escolha é **permanente**. Honre as cores da sua frota.',
    )
    .setFooter({ text: RODAPE });
}

function embedConfirmacaoReset(nomeAlvo, registro) {
  const frota = registro ? frotaValida(registro.fleet) : null;
  return new EmbedBuilder()
    .setColor(COR_CARMESIM)
    .setTitle('Resetar frota do membro?')
    .setDescription(
      `**${nomeAlvo}**${frota ? ` pertence à frota **${frota.emoji} ${frota.nome}**` : ' não tem frota registrada, mas carrega cargo de frota'}.\n\n`
      + 'O reset apaga o registro na Central e remove o(s) cargo(s) de frota. '
      + 'Depois, o membro poderá escolher uma nova frota.\n\n'
      + 'Confirmar, meu senhor?',
    )
    .setFooter({ text: RODAPE });
}

function botoesConfirmacaoReset(token) {
  return [new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`frota-reset:confirmar:${token}`)
      .setLabel('Confirmar reset').setEmoji('♻️').setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId(`frota-reset:cancelar:${token}`)
      .setLabel('Cancelar').setStyle(ButtonStyle.Secondary),
  )];
}

module.exports = {
  FROTAS,
  FROTA_POR_ID,
  CONFIRMACAO_MS,
  frotaValida,
  parseEmojiPersonalizado,
  emojiTextoDaFrota,
  emojiBotaoDaFrota,
  cargosDeFrotaDoMembro,
  resolverCargoDaFrota,
  botPodeGerenciarCargo,
  temCargoDinastia,
  verificarGateDinastia,
  validarEscolha,
  escolherFrota,
  resetarFrota,
  publicarPainelFixo,
  atualizarPainelFixo,
  registrarLogFrota,
  embedLogEntradaFrota,
  embedLogResetFrota,
  formatarDataRegistro,
  createPendentesFrota,
  embedPainelFrotas,
  botoesFrotas,
  labelBotaoFrota,
  PREENCHIMENTO_BOTAO,
  embedConfirmacaoFrota,
  embedSucessoFrota,
  botoesConfirmacaoFrota,
  embedConfirmacaoReset,
  botoesConfirmacaoReset,
};
