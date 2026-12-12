'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const { CATEGORIAS_ZOACAO, ROTULOS_CATEGORIA } = require('./fun/content');

// Decisão do VØID (2026-12-12): TODOS os comandos são slash (/).
// O prefixo antigo fica desligado por padrão (PREFIX_ENABLED=false).
const commands = [
  new SlashCommandBuilder()
    .setName('igris')
    .setDescription('Central de Comando do Igris, ou análise humorística de um membro')
    .addUserOption((option) => option
      .setName('membro')
      .setDescription('Membro para analisar (vazio: abre a Central)')
      .setRequired(false)),
  new SlashCommandBuilder()
    .setName('ajuda')
    .setDescription('Painel com todas as ordens implementadas'),
  new SlashCommandBuilder()
    .setName('userinfo')
    .setDescription('Informações de um membro e sua frota')
    .addUserOption((option) => option
      .setName('membro')
      .setDescription('Membro para consultar (padrão: você)')
      .setRequired(false)),
  new SlashCommandBuilder()
    .setName('anunciar')
    .setDescription('Publicar comunicado da Central (Developer/dono)')
    .addStringOption((option) => option
      .setName('texto')
      .setDescription('Texto do comunicado')
      .setMaxLength(2000)
      .setRequired(true))
    .addChannelOption((option) => option
      .setName('canal')
      .setDescription('Canal do comunicado (padrão: este canal)')
      .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
      .setRequired(false)),
  new SlashCommandBuilder()
    .setName('central')
    .setDescription('Status da Central de Comando (Developer/dono)')
    .addStringOption((option) => option
      .setName('status')
      .setDescription('Novo status da Central')
      .setRequired(true)
      .addChoices(
        { name: '🟢 Ligada', value: 'ligada' },
        { name: '🟡 Manutenção', value: 'manutencao' },
        { name: '🔴 Desligada', value: 'desligada' },
        { name: '♻️ Reativada', value: 'reativada' },
      )),
  new SlashCommandBuilder()
    .setName('frotas')
    .setDescription('Consultar as frotas e escolher a sua (permanente)'),
  new SlashCommandBuilder()
    .setName('painel-frotas')
    .setDescription('Publicar o painel fixo oficial de frotas neste canal (Developer/dono)'),
  new SlashCommandBuilder()
    .setName('frota-resetar')
    .setDescription('Resetar a frota de um membro (Developer/dono)')
    .addUserOption((option) => option
      .setName('membro')
      .setDescription('Membro cuja frota será resetada')
      .setRequired(true)),
  new SlashCommandBuilder().setName('invocar').setDescription('Invoque sua sombra (uma por pessoa)'),
  new SlashCommandBuilder().setName('minha-sombra').setDescription('Veja e cuide da sua sombra'),
  new SlashCommandBuilder().setName('ranking-sombras').setDescription('Top 10 sombras do servidor'),
  new SlashCommandBuilder()
    .setName('zoar')
    .setDescription('Zoação leve da Central com um membro')
    .addUserOption((option) => option
      .setName('membro')
      .setDescription('Quem vai ser zoado')
      .setRequired(true))
    .addStringOption((option) => option
      .setName('categoria')
      .setDescription('Categoria da zoação')
      .setRequired(true)
      .addChoices(...CATEGORIAS_ZOACAO.map((c) => ({ name: ROTULOS_CATEGORIA[c], value: c })))),
  new SlashCommandBuilder()
    .setName('julgar')
    .setDescription('Tribunal da Central: julgamento engraçado de um membro')
    .addUserOption((option) => option
      .setName('membro')
      .setDescription('Quem vai ser julgado')
      .setRequired(true)),
  new SlashCommandBuilder().setName('bomdia').setDescription('Saudação matinal da Central'),
  new SlashCommandBuilder().setName('boatarde').setDescription('Saudação da tarde da Central'),
  new SlashCommandBuilder().setName('boanoite').setDescription('Saudação noturna da Central'),
  new SlashCommandBuilder()
    .setName('apagar')
    .setDescription('Apagar mensagens deste canal (Developer + Gerenciar Mensagens)')
    // Só aparece para quem tem Gerenciar Mensagens; o handler ainda exige
    // cargo Developer/dono. Defesa em profundidade.
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addIntegerOption((option) => option
      .setName('quantidade')
      .setDescription('Quantas mensagens apagar (1 a 100)')
      .setMinValue(1)
      .setMaxValue(100)
      .setRequired(true))
    .addUserOption((option) => option
      .setName('membro')
      .setDescription('Apagar só mensagens deste membro')
      .setRequired(false))
    .addBooleanOption((option) => option
      .setName('tudo')
      .setDescription('Apagar mensagens de todo mundo (equivale ao ALL)')
      .setRequired(false)),
].map((c) => c.toJSON());

// Metadados para a ajuda listar só slash commands realmente implementados.
// A ordem aqui é a mesma do registro acima (teste garante).
const slashMeta = [
  { nome: 'igris', uso: '/igris [membro]', descricao: 'Central de Comando com botões, ou análise de um membro', categoria: 'Central' },
  { nome: 'ajuda', uso: '/ajuda', descricao: 'Painel com todas as ordens implementadas', categoria: 'Central' },
  { nome: 'userinfo', uso: '/userinfo [membro]', descricao: 'Informações de um membro e sua frota', categoria: 'Central' },
  { nome: 'anunciar', uso: '/anunciar texto [canal]', descricao: 'Comunicado da Central (Developer/dono)', categoria: 'Administração' },
  { nome: 'central', uso: '/central status', descricao: 'Status da Central (Developer/dono)', categoria: 'Administração' },
  { nome: 'frotas', uso: '/frotas', descricao: 'Consultar frotas e escolher a sua (permanente); o painel oficial fica fixo no canal de frotas', categoria: 'Frotas' },
  { nome: 'painel-frotas', uso: '/painel-frotas', descricao: 'Publicar o painel fixo oficial de frotas neste canal (Developer/dono)', categoria: 'Administração' },
  { nome: 'frota-resetar', uso: '/frota-resetar membro', descricao: 'Resetar a frota de um membro (Developer/dono)', categoria: 'Administração' },
  { nome: 'invocar', uso: '/invocar', descricao: 'Invocar sua sombra (uma por pessoa)', categoria: 'Sombras' },
  { nome: 'minha-sombra', uso: '/minha-sombra', descricao: 'Ver e cuidar da sua sombra', categoria: 'Sombras' },
  { nome: 'ranking-sombras', uso: '/ranking-sombras', descricao: 'Top 10 sombras do servidor', categoria: 'Sombras' },
  { nome: 'zoar', uso: '/zoar membro categoria', descricao: 'Zoação leve da Central', categoria: 'Diversão' },
  { nome: 'julgar', uso: '/julgar membro', descricao: 'Tribunal da Central', categoria: 'Diversão' },
  { nome: 'bomdia', uso: '/bomdia', descricao: 'Saudação matinal da Central', categoria: 'Diversão' },
  { nome: 'boatarde', uso: '/boatarde', descricao: 'Saudação da tarde da Central', categoria: 'Diversão' },
  { nome: 'boanoite', uso: '/boanoite', descricao: 'Saudação noturna da Central', categoria: 'Diversão' },
  { nome: 'apagar', uso: '/apagar quantidade [membro] [tudo]', descricao: 'Apagar mensagens do canal (Developer)', categoria: 'Moderação' },
];

// Ajuda: só slash (decisão do VØID). O prefixo legado não é anunciado,
// mesmo se reativado por env.
function gruposAjuda() {
  const grupos = {};
  for (const s of slashMeta) {
    (grupos[s.categoria] ||= []).push({ uso: s.uso, descricao: s.descricao });
  }
  return grupos;
}

module.exports = { commands, slashMeta, gruposAjuda };
