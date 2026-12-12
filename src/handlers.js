'use strict';

const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const logic = require('./logic');
const { speciesById } = require('./data/species');
const embeds = require('./embeds');
const { PetJaExisteError } = require('./db');

const espera = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function formatarTempo(ms) {
  const minutos = Math.ceil(ms / 60000);
  if (minutos < 60) return `${minutos} min`;
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
}

function createHandlers({ store, config, rng = Math.random, suspenseMs = 1800 }) {
  async function usuarioDe(interaction) {
    return store.getUser(interaction.guildId, interaction.user.id, config.initialCoins);
  }

  async function petAtualizado(interaction) {
    const pet = await store.getPet(interaction.guildId, interaction.user.id);
    if (!pet) return null;
    const atualizado = logic.applyDecay(pet);
    if (atualizado.last_decay_at !== pet.last_decay_at) await store.savePet(atualizado);
    return atualizado;
  }

  async function mostrarCartao(interaction, { atualizar = false, aviso = null } = {}) {
    const [pet, usuario] = await Promise.all([petAtualizado(interaction), usuarioDe(interaction)]);
    if (!pet) {
      const payload = { content: 'Você ainda não tem uma sombra. Use `/invocar` para chamar a sua. 🖤', embeds: [], components: [] };
      return atualizar ? interaction.update(payload) : interaction.reply({ ...payload, ephemeral: true });
    }
    const payload = {
      content: aviso || null,
      embeds: [embeds.embedCartao(pet, usuario, interaction.user.username)],
      components: embeds.botoesCuidado(interaction.user.id),
    };
    return atualizar ? interaction.update(payload) : interaction.reply(payload);
  }

  async function invocar(interaction) {
    const existente = await petAtualizado(interaction);
    if (existente) {
      const usuario = await usuarioDe(interaction);
      return interaction.reply({
        content: 'Você já tem uma sombra. Para invocar outra, libere a atual primeiro.',
        embeds: [embeds.embedCartao(existente, usuario, interaction.user.username)],
        components: embeds.botoesCuidado(interaction.user.id),
        ephemeral: true,
      });
    }

    await usuarioDe(interaction); // garante saldo inicial
    await interaction.reply({ embeds: [embeds.embedSuspense()] });
    await espera(suspenseMs);

    const { especie } = logic.rollSpecies(rng);
    let pet;
    try {
      pet = await store.createPet(logic.novoPet(interaction.guildId, interaction.user.id, especie));
    } catch (err) {
      if (err instanceof PetJaExisteError) {
        return interaction.editReply({ content: 'Você já tem uma sombra neste servidor. 🖤', embeds: [] });
      }
      throw err;
    }
    return interaction.editReply({ embeds: [embeds.embedRevelacao(pet)] });
  }

  async function ranking(interaction) {
    const pets = await store.topPets(interaction.guildId, 10);
    return interaction.reply({ embeds: [embeds.embedRanking(pets)] });
  }

  async function cuidar(interaction, acaoId) {
    const pet = await petAtualizado(interaction);
    if (!pet) return interaction.reply({ content: 'Você ainda não tem uma sombra. Use `/invocar`.', ephemeral: true });

    const resultado = logic.applyCare(pet, acaoId);
    if (!resultado.ok) {
      if (resultado.motivo === 'cooldown') {
        return interaction.reply({
          content: `⏳ Sua sombra precisa esperar **${formatarTempo(resultado.restanteMs)}** para isso de novo.`,
          ephemeral: true,
        });
      }
      if (resultado.motivo === 'status_baixo') {
        const nomes = { energia: 'energia ⚡', fome: 'fome 🍖' };
        return interaction.reply({
          content: `Sua sombra está sem ${nomes[resultado.status] || resultado.status} para treinar. Cuide dela primeiro.`,
          ephemeral: true,
        });
      }
      return interaction.reply({ content: 'Ação inválida.', ephemeral: true });
    }

    await store.savePet(resultado.pet);
    let usuario = await usuarioDe(interaction);
    const moedas = logic.careCoins(usuario, resultado.moedas);
    usuario = moedas.usuario;
    await store.saveUser(usuario);

    const especie = speciesById(resultado.pet.species_id);
    let aviso = `${especie.nome} ${logic.CARE_ACTIONS[acaoId].mensagem} (+${resultado.xpGanho} XP`;
    aviso += moedas.ganho > 0 ? `, +${moedas.ganho} 🪙)` : ')';
    if (resultado.negligenciada) aviso += '\n⚠️ Ela está negligenciada e ganhou metade do XP. Alimente e deixe-a descansar.';
    if (resultado.subiuNivel) aviso += `\n🎉 **Subiu para o nível ${resultado.nivel}!** Rank ${logic.rankForLevel(resultado.nivel)}.`;

    return mostrarCartao(interaction, { atualizar: true, aviso });
  }

  async function liberarPerguntar(interaction) {
    const pet = await petAtualizado(interaction);
    if (!pet) return interaction.reply({ content: 'Você não tem sombra para liberar.', ephemeral: true });
    const usuario = await usuarioDe(interaction);
    const especie = speciesById(pet.species_id);
    const custo = config.releaseCostCoins;
    const embed = new EmbedBuilder()
      .setColor(0x8b0000)
      .setTitle('🌫️ Liberar sua sombra?')
      .setDescription(
        `**${especie.nome}** voltará para as sombras para sempre, com todo o nível e XP.\n`
        + `Custo: **${custo} 🪙** · Seu saldo: **${usuario.coins} 🪙**\n\n`
        + 'Depois você poderá invocar uma nova sombra.',
      );
    const botoes = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`liberar:confirmar:${interaction.user.id}`)
        .setLabel(`Confirmar (${custo} moedas)`).setStyle(ButtonStyle.Danger)
        .setDisabled(usuario.coins < custo),
      new ButtonBuilder().setCustomId(`liberar:cancelar:${interaction.user.id}`)
        .setLabel('Cancelar').setStyle(ButtonStyle.Secondary),
    );
    return interaction.update({ content: null, embeds: [embed], components: [botoes] });
  }

  async function liberarConfirmar(interaction) {
    const pet = await petAtualizado(interaction);
    if (!pet) return interaction.update({ content: 'Você não tem sombra para liberar.', embeds: [], components: [] });
    const usuario = await usuarioDe(interaction);
    const custo = config.releaseCostCoins;
    if (usuario.coins < custo) {
      return interaction.reply({
        content: `Você precisa de **${custo} 🪙** e tem **${usuario.coins} 🪙**. Cuide da sua sombra para juntar moedas.`,
        ephemeral: true,
      });
    }
    usuario.coins -= custo;
    await store.saveUser(usuario);
    await store.deletePet(interaction.guildId, interaction.user.id);
    return interaction.update({
      content: '🌫️ Sua sombra se desfez na escuridão. Quando quiser, invoque outra com `/invocar`.',
      embeds: [], components: [],
    });
  }

  async function handleInteraction(interaction) {
    if (!interaction.inGuild()) {
      if (interaction.isRepliable()) {
        await interaction.reply({ content: 'O Igris só funciona dentro de um servidor.', ephemeral: true });
      }
      return;
    }

    if (interaction.isChatInputCommand()) {
      if (interaction.commandName === 'igris') {
        return interaction.reply({ embeds: [embeds.embedPainel()], components: [embeds.botoesPainel()] });
      }
      if (interaction.commandName === 'invocar') return invocar(interaction);
      if (interaction.commandName === 'minha-sombra') return mostrarCartao(interaction);
      if (interaction.commandName === 'ranking-sombras') return ranking(interaction);
      return undefined;
    }

    if (interaction.isButton()) {
      const [grupo, acao, ownerId] = interaction.customId.split(':');
      if (grupo === 'painel') {
        if (acao === 'invocar') return invocar(interaction);
        if (acao === 'minha') return mostrarCartao(interaction);
        if (acao === 'ranking') return ranking(interaction);
      }
      if ((grupo === 'cuidado' || grupo === 'liberar') && ownerId !== interaction.user.id) {
        return interaction.reply({ content: 'Essa sombra não é sua. 🖤', ephemeral: true });
      }
      if (grupo === 'cuidado') return cuidar(interaction, acao);
      if (grupo === 'liberar' && acao === 'perguntar') return liberarPerguntar(interaction);
      if (grupo === 'liberar' && acao === 'confirmar') return liberarConfirmar(interaction);
      if (grupo === 'liberar' && acao === 'cancelar') return mostrarCartao(interaction, { atualizar: true });
    }
    return undefined;
  }

  return { handleInteraction, invocar, mostrarCartao, ranking, cuidar };
}

module.exports = { createHandlers, formatarTempo };
