'use strict';

const { SlashCommandBuilder } = require('discord.js');

const commands = [
  new SlashCommandBuilder().setName('igris').setDescription('Painel do Igris: invocar, cuidar e ranking das sombras'),
  new SlashCommandBuilder().setName('invocar').setDescription('Invoque sua sombra (uma por pessoa)'),
  new SlashCommandBuilder().setName('minha-sombra').setDescription('Veja e cuide da sua sombra'),
  new SlashCommandBuilder().setName('ranking-sombras').setDescription('Top 10 sombras do servidor'),
].map((c) => c.toJSON());

module.exports = { commands };
