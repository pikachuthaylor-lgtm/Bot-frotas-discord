'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { CATEGORIAS_ZOACAO, ROTULOS_CATEGORIA } = require('./fun/content');

const commands = [
  new SlashCommandBuilder()
    .setName('igris')
    .setDescription('Central de Comando do Igris: sombras, ajuda, perfil e status'),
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
const slashMeta = [
  { nome: 'igris', uso: '/igris', descricao: 'Central de Comando com botões', categoria: 'Central (slash)' },
  { nome: 'ajuda', uso: '/ajuda', descricao: 'Painel com todas as ordens implementadas', categoria: 'Central (slash)' },
  { nome: 'userinfo', uso: '/userinfo [membro]', descricao: 'Informações de um membro e sua frota', categoria: 'Central (slash)' },
  { nome: 'invocar', uso: '/invocar', descricao: 'Invocar sua sombra (uma por pessoa)', categoria: 'Sombras (slash)' },
  { nome: 'minha-sombra', uso: '/minha-sombra', descricao: 'Ver e cuidar da sua sombra', categoria: 'Sombras (slash)' },
  { nome: 'ranking-sombras', uso: '/ranking-sombras', descricao: 'Top 10 sombras do servidor', categoria: 'Sombras (slash)' },
  { nome: 'zoar', uso: '/zoar membro categoria', descricao: 'Zoação leve da Central', categoria: 'Diversão (slash)' },
  { nome: 'julgar', uso: '/julgar membro', descricao: 'Tribunal da Central', categoria: 'Diversão (slash)' },
  { nome: 'bomdia', uso: '/bomdia', descricao: 'Saudação matinal da Central', categoria: 'Diversão (slash)' },
  { nome: 'boatarde', uso: '/boatarde', descricao: 'Saudação da tarde da Central', categoria: 'Diversão (slash)' },
  { nome: 'boanoite', uso: '/boanoite', descricao: 'Saudação noturna da Central', categoria: 'Diversão (slash)' },
  { nome: 'apagar', uso: '/apagar quantidade [membro] [tudo]', descricao: 'Apagar mensagens do canal (Developer)', categoria: 'Moderação (slash)' },
];

module.exports = { commands, slashMeta };
