'use strict';

const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { COR_CARMESIM } = require('../identity');
const apagar = require('./apagar');

// Fluxo compartilhado do apagar (slash é o caminho principal; o prefixo legado reusa): valida tudo antes de
// qualquer exclusão e monta a confirmação em botões quando exigida.

const USO_APAGAR = '⚔️ Uso: `/apagar quantidade [membro] [tudo]` (1 a 100 mensagens, só neste canal).';

// Retorna { ok: true, pedido } ou { ok: false, mensagem } — nada é
// apagado aqui; só validação completa (pedido, quem chama, bot).
function validarApagar({ member, canal, guild, config, pedidoBruto }) {
  const pedido = pedidoBruto && pedidoBruto.ok === false
    ? pedidoBruto
    : apagar.validarPedido(pedidoBruto);
  if (!pedido.ok) {
    return {
      ok: false,
      mensagem: pedido.motivo === 'quantidade'
        ? '⚔️ Quantidade inválida, meu senhor. Informe de 1 a 100 mensagens.'
        : USO_APAGAR,
    };
  }
  const quem = apagar.quemChamaPode(member, config);
  if (!quem.ok) {
    return {
      ok: false,
      mensagem: quem.motivo === 'autoridade'
        ? '⛔ Ordem recusada: apagar mensagens é restrito ao proprietário e aos Developers.'
        : '⛔ Ordem recusada: além de Developer, é preciso a permissão Gerenciar Mensagens.',
    };
  }
  const bot = apagar.botPodeApagar(canal, guild);
  if (!bot.ok) {
    return {
      ok: false,
      mensagem: '⚔️ Perdão, meu senhor. Não tenho permissão para apagar neste canal (faltando: '
        + bot.faltando.join(', ') + '). Nenhuma mensagem foi apagada.',
    };
  }
  return { ok: true, pedido };
}

function descreverPedido(pedido) {
  return pedido.tudo
    ? `apagar até **${pedido.quantidade}** mensagens de **todo mundo** neste canal`
    : `apagar até **${pedido.quantidade}** mensagens de <@${pedido.alvoId}> neste canal`;
}

function embedConfirmacaoApagar(pedido) {
  return new EmbedBuilder().setColor(COR_CARMESIM)
    .setTitle('Confirmar limpeza da Central?')
    .setDescription(
      `Ordem recebida: ${descreverPedido(pedido)}.\n\n`
      + 'Mensagens fixadas são preservadas. Mensagens com mais de 14 dias '
      + 'não podem ser apagadas em lote e serão ignoradas.\n'
      + 'Confirme em até 30 segundos. Só quem chamou pode confirmar.',
    )
    .setFooter({ text: 'Moderação da Central · ação irreversível' });
}

function botoesConfirmacaoApagar(token) {
  return [new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`apagar:confirmar:${token}`)
      .setLabel('Confirmar exclusão').setEmoji('🧹').setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId(`apagar:cancelar:${token}`)
      .setLabel('Cancelar').setStyle(ButtonStyle.Secondary),
  )];
}

function textoResultado(resultado, pedido) {
  if (!resultado.apagadas) {
    return '🧹 Nenhuma mensagem apagável foi encontrada (fixadas e mensagens com mais de 14 dias são preservadas).';
  }
  return `🧹 Limpeza concluída, meu senhor: **${resultado.apagadas}** mensagem(ns) apagada(s)`
    + `${pedido.tudo ? ' (ALL)' : ''}. Fixadas e antigas demais foram preservadas.`;
}

module.exports = {
  USO_APAGAR,
  validarApagar,
  descreverPedido,
  embedConfirmacaoApagar,
  botoesConfirmacaoApagar,
  textoResultado,
};
