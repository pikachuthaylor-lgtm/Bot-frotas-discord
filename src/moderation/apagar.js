'use strict';

const crypto = require('crypto');
const { isAuthority } = require('../identity');
const { botPodeEstrito, membroPode, PERMS_APAGAR } = require('../prefix/permissions');

// Moderação segura (servidor do chefe): apagar mensagens é a ação mais
// destrutiva do Igris, então as travas são as mais fortes:
//  - só dono/Developer E ManageMessages de quem chama (os dois);
//  - bot precisa confirmar ViewChannel+ReadMessageHistory+ManageMessages
//    no canal (consulta estrita: sem confirmar, não apaga);
//  - 1 a 100 mensagens, só no canal atual;
//  - mensagens fixadas NUNCA são apagadas;
//  - bulk delete do Discord só aceita mensagens com menos de 14 dias:
//    as mais antigas são ignoradas e o relatório diz quantas saíram;
//  - ALL ou mais de 20 exige confirmação em botão, só de quem chamou,
//    com validade de 30 segundos e uso único;
//  - log no console sem conteúdo das mensagens.

const LIMITE_14_DIAS_MS = 14 * 24 * 60 * 60 * 1000;
const CONFIRMACAO_MS = 30 * 1000;
const LIMIAR_CONFIRMACAO = 20;

// !apagar @membro 20 | !apagar ALL 50 | !apagar all 50
// parsed: saída do parser de prefixo { args, userIds }
function parseApagar(parsed) {
  const args = (parsed && parsed.args) || [];
  const userIds = (parsed && parsed.userIds) || [];
  const primeiro = String(args[0] || '');
  const tudo = primeiro.toLowerCase() === 'all';
  const alvoId = !tudo && userIds.length ? userIds[0] : null;
  // A quantidade é o último argumento numérico.
  let quantidade = null;
  for (let i = args.length - 1; i >= 0; i -= 1) {
    if (/^\d+$/.test(args[i])) { quantidade = parseInt(args[i], 10); break; }
  }
  if (!tudo && !alvoId) return { ok: false, motivo: 'uso' };
  if (quantidade === null) return { ok: false, motivo: 'uso' };
  if (quantidade < 1 || quantidade > 100) return { ok: false, motivo: 'quantidade', quantidade };
  return { ok: true, tudo, alvoId, quantidade };
}

function validarPedido(pedido) {
  if (!pedido) return { ok: false, motivo: 'uso' };
  const { tudo, alvoId, quantidade } = pedido;
  if (tudo && alvoId) return { ok: false, motivo: 'uso' };
  if (!tudo && !alvoId) return { ok: false, motivo: 'uso' };
  if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > 100) {
    return { ok: false, motivo: 'quantidade', quantidade };
  }
  return { ok: true, tudo: Boolean(tudo), alvoId: alvoId || null, quantidade };
}

function precisaConfirmacao(pedido) {
  return Boolean(pedido.tudo) || pedido.quantidade > LIMIAR_CONFIRMACAO;
}

// Quem chama pode? Exige autoridade (dono/Developer) E ManageMessages.
function quemChamaPode(member, config) {
  if (!isAuthority(member, config)) return { ok: false, motivo: 'autoridade' };
  if (!membroPode(member, 'ManageMessages') && !membroPode(member, 'Administrator')) {
    return { ok: false, motivo: 'permissao_quem_chama' };
  }
  return { ok: true };
}

function botPodeApagar(canal, guild) {
  return botPodeEstrito(canal, guild, PERMS_APAGAR);
}

function paraArray(colecao) {
  if (!colecao) return [];
  if (Array.isArray(colecao)) return colecao;
  if (typeof colecao.values === 'function') return [...colecao.values()];
  return [];
}

// Filtra o que pode ser apagado: sem fixadas, sem antigas demais para o
// bulk delete, sem a mensagem do comando, só do alvo (se houver).
function filtrarApagaveis(mensagens, { alvoId = null, excluirId = null, agora = Date.now() } = {}) {
  return mensagens
    .filter((m) => m && m.id !== excluirId)
    .filter((m) => !m.pinned)
    .filter((m) => {
      const ts = m.createdTimestamp ?? (m.createdAt ? new Date(m.createdAt).getTime() : agora);
      return agora - ts < LIMITE_14_DIAS_MS;
    })
    .filter((m) => !alvoId || (m.author && m.author.id === alvoId))
    .sort((a, b) => (b.createdTimestamp || 0) - (a.createdTimestamp || 0));
}

// Busca mensagens recentes do canal (paginando até achar o suficiente
// quando há alvo específico). Nunca passa de 5 páginas de 100.
async function buscarMensagens(canal, { alvoId, quantidade, excluirId, agora }) {
  const coletadas = [];
  let antes = null;
  for (let pagina = 0; pagina < 5; pagina += 1) {
    const opcoes = { limit: 100 };
    if (antes) opcoes.before = antes;
    const lote = paraArray(await canal.messages.fetch(opcoes));
    if (!lote.length) break;
    coletadas.push(...lote);
    const apagaveis = filtrarApagaveis(coletadas, { alvoId, excluirId, agora });
    if (apagaveis.length >= quantidade) break;
    if (lote.length < 100) break;
    const ordenado = [...lote].sort((a, b) => (a.createdTimestamp || 0) - (b.createdTimestamp || 0));
    const maisAntiga = ordenado[0];
    // Se a mais antiga já passou de 14 dias, paginar mais não ajuda.
    if (maisAntiga && agora - (maisAntiga.createdTimestamp || agora) >= LIMITE_14_DIAS_MS) break;
    antes = maisAntiga && maisAntiga.id;
    if (!antes) break;
  }
  return coletadas;
}

// Executa a exclusão já validada. Retorna quantas foram apagadas de fato.
async function executarApagar(canal, pedido, { excluirId = null, agora = Date.now(), logger = console } = {}) {
  const coletadas = await buscarMensagens(canal, {
    alvoId: pedido.alvoId, quantidade: pedido.quantidade, excluirId, agora,
  });
  const alvo = filtrarApagaveis(coletadas, { alvoId: pedido.alvoId, excluirId, agora })
    .slice(0, pedido.quantidade);
  if (!alvo.length) return { apagadas: 0, encontradas: 0 };

  let apagadas = 0;
  if (typeof canal.bulkDelete === 'function' && alvo.length > 1) {
    const resultado = await canal.bulkDelete(alvo, true);
    apagadas = resultado && typeof resultado.size === 'number' ? resultado.size : alvo.length;
  } else {
    for (const mensagem of alvo) {
      try {
        await mensagem.delete();
        apagadas += 1;
      } catch { /* mensagem já sumiu ou sem permissão: segue */ }
    }
  }
  if (logger && typeof logger.log === 'function') {
    logger.log(`🧹 Moderação: ${apagadas} mensagem(ns) apagada(s) no canal ${canal.id}`
      + `${pedido.tudo ? ' (ALL)' : ` do membro ${pedido.alvoId}`}.`);
  }
  return { apagadas, encontradas: alvo.length };
}

// Pedidos aguardando confirmação em botão (uso único, 30s, só quem chamou).
function createPendentesApagar() {
  const pendentes = new Map();
  return {
    criar(dados, agora = Date.now()) {
      const token = crypto.randomBytes(6).toString('hex');
      pendentes.set(token, { ...dados, expiraEm: agora + CONFIRMACAO_MS });
      return token;
    },
    // Consome o pedido se o token existir, não tiver expirado e for de
    // quem chamou, no mesmo servidor/canal. Senão devolve o motivo.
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

module.exports = {
  parseApagar,
  validarPedido,
  precisaConfirmacao,
  quemChamaPode,
  botPodeApagar,
  filtrarApagaveis,
  executarApagar,
  createPendentesApagar,
  LIMITE_14_DIAS_MS,
  CONFIRMACAO_MS,
  LIMIAR_CONFIRMACAO,
};
