'use strict';

const { SlashCommandBuilder } = require('discord.js');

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
].map((c) => c.toJSON());


// Metadados para a ajuda listar só slash commands realmente implementados.
const slashMeta = [
  { nome: 'igris', uso: '/igris', descricao: 'Central de Comando com botões', categoria: 'Central (slash)' },
  { nome: 'ajuda', uso: '/ajuda', descricao: 'Painel com todas as ordens implementadas', categoria: 'Central (slash)' },
  { nome: 'userinfo', uso: '/userinfo [membro]', descricao: 'Informações de um membro e sua frota', categoria: 'Central (slash)' },
  { nome: 'invocar', uso: '/invocar', descricao: 'Invocar sua sombra (uma por pessoa)', categoria: 'Sombras (slash)' },
  { nome: 'minha-sombra', uso: '/minha-sombra', descricao: 'Ver e cuidar da sua sombra', categoria: 'Sombras (slash)' },
  { nome: 'ranking-sombras', uso: '/ranking-sombras', descricao: 'Top 10 sombras do servidor', categoria: 'Sombras (slash)' },
];

module.exports = { commands, slashMeta };
