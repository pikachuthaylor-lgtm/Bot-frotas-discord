'use strict';

const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { speciesById, rarityById } = require('./data/species');
const { calcStats, xpProgress, rankForLevel, barra, CARE_ACTIONS } = require('./logic');
const {
  FRASE, COR_DOURADO, COR_CARMESIM, COR_PRETO, RODAPE, BANNER_URL,
} = require('./identity');
const { ROTULOS } = require('./services/central');

const COR_PADRAO = COR_DOURADO; // dourado Dinastia Carmesim

// Painel principal da Central: banner da Dinastia, campos lado a lado.
// Quem responde precisa anexar arquivoBanner() para a imagem aparecer.
function embedPainel(config = {}, status = 'ligada') {
  return new EmbedBuilder()
    .setColor(status === 'desligada' ? COR_PRETO : COR_DOURADO)
    .setTitle('Igris — Central de Comando')
    .setDescription(
      `*“${FRASE}”*\n\n`
      + 'Cavaleiro das Sombras a serviço da Dinastia Carmesim. '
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
    .setImage(BANNER_URL)
    .setFooter({ text: RODAPE });
}

function botoesPainel() {
  const principal = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('central:minha').setLabel('Minha sombra').setEmoji('🖤').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('central:invocar').setLabel('Invocar sombra').setEmoji('⚔️').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('central:frotas').setLabel('Frotas').setEmoji('🏴').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('central:ajuda').setLabel('Ajuda').setEmoji('📜').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('central:perfil').setLabel('Meu perfil').setEmoji('👤').setStyle(ButtonStyle.Secondary),
  );
  const segunda = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('central:ranking').setLabel('Ranking').setEmoji('🏆').setStyle(ButtonStyle.Secondary),
  );
  const controle = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('central:status:ligada').setLabel('Ligada').setEmoji('🟢').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('central:status:manutencao').setLabel('Manutenção').setEmoji('🟡').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('central:status:desligada').setLabel('Desligada').setEmoji('🔴').setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId('central:status:reativada').setLabel('Reativada').setEmoji('♻️').setStyle(ButtonStyle.Primary),
  );
  return [principal, segunda, controle];
}

function embedSuspense() {
  return new EmbedBuilder()
    .setColor(COR_PRETO)
    .setTitle('Erga-se...')
    .setDescription('As sombras se movem ao seu redor, soldado.')
    .setFooter({ text: RODAPE });
}

function embedRevelacao(pet) {
  const especie = speciesById(pet.species_id);
  const raridade = rarityById(especie.raridade);
  const stats = calcStats(especie, 1);
  return new EmbedBuilder()
    .setColor(raridade.cor)
    .setTitle(`${raridade.emoji} ${especie.nome}`)
    .setDescription(`*${especie.descricao}*`)
    .addFields(
      { name: 'Raridade', value: raridade.nome, inline: true },
      { name: 'Rank', value: 'E', inline: true },
      { name: 'Nível', value: '1', inline: true },
      { name: '❤️ HP', value: String(stats.hp), inline: true },
      { name: '⚔️ ATK', value: String(stats.atk), inline: true },
      { name: '🛡️ DEF', value: String(stats.def), inline: true },
      { name: '💨 SPD', value: String(stats.spd), inline: true },
      { name: 'Golpes', value: especie.golpes.map((g) => g.nome).join(' · '), inline: true },
    )
    .setFooter({ text: 'Cuide dela com /minha-sombra · Uma sombra por pessoa' });
}

function embedCartao(pet, usuario, donoNome) {
  const especie = speciesById(pet.species_id);
  const raridade = rarityById(especie.raridade);
  const { nivel, atual, necessario } = xpProgress(pet.xp);
  const stats = calcStats(especie, nivel);
  const linha = (emoji, nome, valor) => `${emoji} ${nome} \`${barra(valor)}\` ${Math.round(valor)}/100`;
  const xpTexto = necessario
    ? `\`${barra(Math.min(100, (atual / necessario) * 100))}\` ${atual}/${necessario} XP`
    : 'Nível máximo';
  return new EmbedBuilder()
    .setColor(raridade.cor)
    .setTitle(`${raridade.emoji} ${especie.nome}`)
    .setDescription(`Sombra de **${donoNome}** · ${raridade.nome}`)
    .addFields(
      { name: 'Nível', value: String(nivel), inline: true },
      { name: 'Rank', value: rankForLevel(nivel), inline: true },
      { name: 'Moedas', value: `🪙 ${usuario.coins}`, inline: true },
      { name: 'Progresso', value: xpTexto },
      { name: '❤️ HP', value: String(stats.hp), inline: true },
      { name: '⚔️ ATK', value: String(stats.atk), inline: true },
      { name: '🛡️ DEF', value: String(stats.def), inline: true },
      { name: '💨 SPD', value: String(stats.spd), inline: true },
      { name: 'Golpes', value: especie.golpes.map((g) => g.nome).join(' · '), inline: true },
      {
        name: 'Cuidados',
        value: [
          linha('🍖', 'Fome', pet.fome),
          linha('⚡', 'Energia', pet.energia),
          linha('💜', 'Felicidade', pet.felicidade),
        ].join('\n'),
      },
    )
    .setFooter({ text: RODAPE });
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
  const embed = new EmbedBuilder()
    .setColor(COR_DOURADO)
    .setTitle('Ranking das Sombras')
    .setFooter({ text: RODAPE });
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
  COR_PADRAO, COR_CARMESIM, embedPainel, botoesPainel, embedSuspense,
  embedRevelacao, embedCartao, botoesCuidado, embedRanking,
};
