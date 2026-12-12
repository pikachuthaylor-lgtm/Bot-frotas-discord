'use strict';

const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { speciesById, rarityById } = require('./data/species');
const { calcStats, xpProgress, rankForLevel, barra, CARE_ACTIONS } = require('./logic');
const { FRASE, COR_PRETO } = require('./identity');
const { ROTULOS } = require('./services/central');

const COR_PADRAO = 0x8b0000; // vermelho-carmesim da Central

function embedPainel(config = {}, status = 'ligada') {
  return new EmbedBuilder()
    .setColor(status === 'desligada' ? COR_PRETO : COR_PADRAO)
    .setTitle('⚔️ IGRIS — Central de Comando')
    .setDescription(
      `*“${FRASE}”*\n\n`
      + 'Cavaleiro das Sombras a serviço desta Central. '
      + 'Cada pessoa pode ter **uma** sombra: invoque, cuide dela todos os dias e prepare-se para o PvP.',
    )
    .addFields(
      { name: 'Sistema', value: ROTULOS[status] || ROTULOS.ligada, inline: true },
      { name: 'Comandos', value: '`/` (slash)', inline: true },
      { name: 'Central', value: '`/igris`', inline: true },
      {
        name: 'Controle da Central',
        value: 'Botões de status visíveis para todos; somente o proprietário e Developers podem alterá-los.',
      },
    )
    .setFooter({ text: 'Central de Comando · Igris' });
}

function botoesPainel() {
  const principal = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('central:minha').setLabel('Minha sombra').setEmoji('🖤').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('central:invocar').setLabel('Invocar sombra').setEmoji('⚔️').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('central:ajuda').setLabel('Ajuda').setEmoji('📜').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('central:perfil').setLabel('Meu perfil').setEmoji('👤').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('central:ranking').setLabel('Ranking').setEmoji('🏆').setStyle(ButtonStyle.Secondary),
  );
  const frotas = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('central:frotas').setLabel('Frotas').setEmoji('🏴').setStyle(ButtonStyle.Secondary),
  );
  const controle = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('central:status:ligada').setLabel('Ligada').setEmoji('🟢').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('central:status:manutencao').setLabel('Manutenção').setEmoji('🟡').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('central:status:desligada').setLabel('Desligada').setEmoji('🔴').setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId('central:status:reativada').setLabel('Reativada').setEmoji('♻️').setStyle(ButtonStyle.Primary),
  );
  return [principal, frotas, controle];
}

function embedSuspense() {
  return new EmbedBuilder()
    .setColor(0x0a0a0a)
    .setTitle('🌑 Erga-se...')
    .setDescription('As sombras se movem ao seu redor...');
}

function embedRevelacao(pet) {
  const especie = speciesById(pet.species_id);
  const raridade = rarityById(especie.raridade);
  const stats = calcStats(especie, 1);
  return new EmbedBuilder()
    .setColor(raridade.cor)
    .setTitle(`${raridade.emoji} ${especie.nome}`)
    .setDescription(`${especie.descricao}\n\n**Raridade:** ${raridade.nome} · **Rank:** E · **Nível:** 1`)
    .addFields({
      name: 'Atributos',
      value: `❤️ HP ${stats.hp} · ⚔️ ATK ${stats.atk} · 🛡️ DEF ${stats.def} · 💨 SPD ${stats.spd}`,
    })
    .setFooter({ text: 'Cuide dela com /minha-sombra. Uma sombra por pessoa.' });
}

function embedCartao(pet, usuario, donoNome) {
  const especie = speciesById(pet.species_id);
  const raridade = rarityById(especie.raridade);
  const { nivel, atual, necessario } = xpProgress(pet.xp);
  const stats = calcStats(especie, nivel);
  const linha = (emoji, nome, valor) => `${emoji} ${nome} \`${barra(valor)}\` ${Math.round(valor)}/100`;
  return new EmbedBuilder()
    .setColor(raridade.cor)
    .setTitle(`${raridade.emoji} ${especie.nome} — Rank ${rankForLevel(nivel)}`)
    .setDescription(
      `Sombra de **${donoNome}** · ${raridade.nome}\n`
      + `Nível **${nivel}** · XP ${atual}/${necessario || '—'} · 🪙 ${usuario.coins} moedas`,
    )
    .addFields(
      { name: 'Atributos', value: `❤️ HP ${stats.hp} · ⚔️ ATK ${stats.atk} · 🛡️ DEF ${stats.def} · 💨 SPD ${stats.spd}` },
      {
        name: 'Cuidados',
        value: [
          linha('🍖', 'Fome', pet.fome),
          linha('⚡', 'Energia', pet.energia),
          linha('💜', 'Felicidade', pet.felicidade),
        ].join('\n'),
      },
      { name: 'Golpes', value: especie.golpes.map((g) => `• ${g.nome}`).join('\n') },
    );
}

function botoesCuidado(ownerId) {
  const linha1 = new ActionRowBuilder().addComponents(
    ...Object.entries(CARE_ACTIONS).map(([id, acao]) => new ButtonBuilder()
      .setCustomId(`cuidado:${id}:${ownerId}`)
      .setLabel(acao.nome)
      .setEmoji(acao.emoji)
      .setStyle(ButtonStyle.Secondary)),
  );
  const linha2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`liberar:perguntar:${ownerId}`)
      .setLabel('Liberar sombra')
      .setEmoji('🌫️')
      .setStyle(ButtonStyle.Danger),
  );
  return [linha1, linha2];
}

function embedRanking(pets) {
  const embed = new EmbedBuilder().setColor(COR_PADRAO).setTitle('🏆 Ranking das Sombras');
  if (!pets.length) {
    embed.setDescription('Ninguém invocou uma sombra ainda. Seja o primeiro com `/invocar`.');
    return embed;
  }
  const medalhas = ['🥇', '🥈', '🥉'];
  embed.setDescription(pets.map((pet, i) => {
    const especie = speciesById(pet.species_id);
    const raridade = rarityById(especie.raridade);
    const { nivel } = xpProgress(pet.xp);
    return `${medalhas[i] || `**${i + 1}.**`} <@${pet.user_id}> — ${raridade.emoji} ${especie.nome} · Nv. ${nivel} · Rank ${rankForLevel(nivel)}`;
  }).join('\n'));
  return embed;
}

module.exports = {
  COR_PADRAO, embedPainel, botoesPainel, embedSuspense, embedRevelacao,
  embedCartao, botoesCuidado, embedRanking,
};
