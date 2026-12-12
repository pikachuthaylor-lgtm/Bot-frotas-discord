'use strict';

const { SlashCommandBuilder } = require('discord.js');

const commands = [
  new SlashCommandBuilder().setName('igris').setDescription('Painel do Igris: invocar, cuidar e ranking das sombras'),
  new SlashCommandBuilder().setName('invocar').setDescription('Invoque sua sombra (uma por pessoa)'),
  new SlashCommandBuilder().setName('minha-sombra').setDescription('Veja e cuide da sua sombra'),
  new SlashCommandBuilder().setName('ranking-sombras').setDescription('Top 10 sombras do servidor'),
].map((c) => c.toJSON());


// Metadados para o !ajuda listar só slash commands realmente implementados.
const slashMeta = [
  { nome: 'igris', uso: '/igris', descricao: 'Painel das sombras', categoria: 'Sombras (slash)' },
  { nome: 'invocar', uso: '/invocar', descricao: 'Invocar sua sombra (uma por pessoa)', categoria: 'Sombras (slash)' },
  { nome: 'minha-sombra', uso: '/minha-sombra', descricao: 'Ver e cuidar da sua sombra', categoria: 'Sombras (slash)' },
  { nome: 'ranking-sombras', uso: '/ranking-sombras', descricao: 'Top 10 sombras do servidor', categoria: 'Sombras (slash)' },
];

module.exports = { commands, slashMeta };
