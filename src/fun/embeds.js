'use strict';

const { EmbedBuilder } = require('discord.js');
const { COR } = require('../identity');
const { ROTULOS_CATEGORIA } = require('./content');

function base(titulo) {
  return new EmbedBuilder().setColor(COR).setTitle(titulo)
    .setFooter({ text: 'Central de Comando · Igris' });
}

// alvo: { id, nome } — a menção vai na descrição; quem chama controla o
// allowedMentions (só o alvo, nunca @everyone).
function embedZoar(alvo, resultado, gifUrl = null) {
  const embed = base(`🎯 Zoação da Central — ${ROTULOS_CATEGORIA[resultado.categoria] || resultado.categoria}`)
    .setDescription(resultado.texto);
  if (gifUrl) embed.setImage(gifUrl);
  return embed;
}

function embedJulgar(julgamento) {
  return base('⚖️ TRIBUNAL DA CENTRAL')
    .setDescription(`O réu **${julgamento.nome}** foi trazido perante a Central.`)
    .addFields(
      { name: 'Acusação', value: julgamento.acusacao },
      { name: 'Veredito', value: `**${julgamento.veredito}**`, inline: true },
      { name: 'Pena', value: julgamento.pena, inline: true },
    )
    .setFooter({ text: 'Tribunal da Central · sem direito a apelação (é brincadeira)' });
}

function embedSaudacao(saudacao) {
  return base(saudacao.titulo).setDescription(saudacao.texto);
}

module.exports = { embedZoar, embedJulgar, embedSaudacao };
