'use strict';

const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const logic = require('./logic');
const { speciesById } = require('./data/species');
const embeds = require('./embeds');
const prefixEmbeds = require('./prefix/embeds');
const { gruposAjuda } = require('./prefix/commands');
const { createCentralService, normalizarAcao } = require('./services/central');
const { isAuthority } = require('./identity');
const { botPode, PERMS_ENVIAR_EMBED } = require('./prefix/permissions');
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
  const central = createCentralService(store);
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

  async function mostrarCartao(interaction, { atualizar = false, aviso = null, ephemeral = false } = {}) {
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
    return atualizar ? interaction.update(payload) : interaction.reply({ ...payload, ephemeral });
  }

  async function invocar(interaction, { ephemeral = false } = {}) {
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
    await interaction.reply({ embeds: [embeds.embedSuspense()], ephemeral });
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

  async function ranking(interaction, { ephemeral = false } = {}) {
    const pets = await store.topPets(interaction.guildId, 10);
    return interaction.reply({ embeds: [embeds.embedRanking(pets)], ephemeral, allowedMentions: { parse: [] } });
  }

  async function painelCentral(interaction, { atualizar = false, aviso = null } = {}) {
    const status = await central.getStatus(interaction.guildId);
    const payload = {
      content: aviso,
      embeds: [embeds.embedPainel(config, status)],
      components: embeds.botoesPainel(),
      allowedMentions: { parse: [] },
    };
    return atualizar ? interaction.update(payload) : interaction.reply(payload);
  }

  async function ajuda(interaction) {
    return interaction.reply({
      embeds: [prefixEmbeds.embedAjuda(gruposAjuda(config), config.prefixo)],
      ephemeral: true,
      allowedMentions: { parse: [] },
    });
  }

  function nomeDoMembro(member, fallback) {
    if (!member) return fallback || 'soldado';
    return member.displayName
      || (member.user && (member.user.globalName || member.user.username))
      || fallback || 'soldado';
  }

  async function dadosUserinfo(interaction, alvoExplicito = null) {
    let alvo = alvoExplicito || interaction.member || null;
    let user = (alvo && alvo.user) || interaction.user;
    if (alvoExplicito && !alvoExplicito.user && alvoExplicito.username) {
      user = alvoExplicito;
      alvo = null;
    }
    let cargos = [];
    const cache = alvo && alvo.roles && alvo.roles.cache;
    if (cache && typeof cache.values === 'function') {
      cargos = [...cache.values()]
        .filter((r) => r && r.name && r.name !== '@everyone')
        .sort((a, b) => (b.position || 0) - (a.position || 0))
        .slice(0, 10)
        .map((r) => r.name);
    } else if (Array.isArray(cache)) {
      cargos = cache.filter((r) => r && r.name && r.name !== '@everyone').slice(0, 10).map((r) => r.name);
    }
    const frota = typeof store.getFleet === 'function'
      ? await store.getFleet(interaction.guildId, user.id)
      : null;
    return {
      nome: nomeDoMembro(alvo, user.username),
      id: user.id,
      entrada: alvo && alvo.joinedAt,
      contaCriada: user.createdAt,
      cargos,
      frota: frota ? (frota.nome || frota.name || String(frota)) : null,
    };
  }

  async function userinfo(interaction, alvoExplicito = null) {
    let alvo = alvoExplicito;
    if (!alvo && interaction.options) {
      if (typeof interaction.options.getMember === 'function') {
        try { alvo = interaction.options.getMember('membro'); } catch { alvo = null; }
      }
      if (!alvo && typeof interaction.options.getUser === 'function') {
        let user = null;
        try { user = interaction.options.getUser('membro'); } catch { user = null; }
        if (user) {
          alvo = user;
          const membros = interaction.guild && interaction.guild.members;
          if (membros && typeof membros.fetch === 'function') {
            try { alvo = await membros.fetch(user.id); } catch { alvo = user; }
          }
        }
      }
    }
    const dados = await dadosUserinfo(interaction, alvo);
    return interaction.reply({
      embeds: [prefixEmbeds.embedUserinfo(dados)],
      ephemeral: true,
      allowedMentions: { parse: [] },
    });
  }

  async function alterarCentral(interaction, acaoBruta) {
    const acao = normalizarAcao(acaoBruta);
    if (!acao) {
      return interaction.reply({ content: '⚔️ Ordem de status inválida, soldado.', ephemeral: true });
    }
    if (!isAuthority(interaction.member, config)) {
      return interaction.reply({ embeds: [prefixEmbeds.embedRecusa()], ephemeral: true });
    }
    const permissao = botPode(interaction.channel, interaction.guild, PERMS_ENVIAR_EMBED);
    if (!permissao.ok) {
      return interaction.reply({
        content: '⚔️ Perdão, meu senhor. Não tenho permissão para operar neste canal (faltando: '
          + permissao.faltando.join(', ') + '). O status da Central não foi alterado.',
        ephemeral: true,
      });
    }
    try {
      const resultado = await central.setAcao(interaction.guildId, acao);
      return painelCentral(interaction, {
        atualizar: true,
        aviso: `${resultado.titulo} — ${resultado.texto}`,
      });
    } catch (err) {
      console.error('Erro ao alterar status da Central:', err && err.message);
      const payload = {
        content: '⚔️ A Central encontrou uma falha ao executar a ordem. O status não foi confirmado; tente novamente.',
        ephemeral: true,
      };
      if (interaction.deferred || interaction.replied) return interaction.followUp(payload);
      return interaction.reply(payload);
    }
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
      if (interaction.commandName === 'igris') return painelCentral(interaction);
      if (interaction.commandName === 'ajuda') return ajuda(interaction);
      if (interaction.commandName === 'userinfo') return userinfo(interaction);
      if (interaction.commandName === 'invocar') return invocar(interaction);
      if (interaction.commandName === 'minha-sombra') return mostrarCartao(interaction);
      if (interaction.commandName === 'ranking-sombras') return ranking(interaction);
      return undefined;
    }

    if (interaction.isButton()) {
      const [grupo, acao, ownerId] = interaction.customId.split(':');
      if (grupo === 'central') {
        if (acao === 'minha') return mostrarCartao(interaction, { ephemeral: true });
        if (acao === 'invocar') return invocar(interaction, { ephemeral: true });
        if (acao === 'ajuda') return ajuda(interaction);
        if (acao === 'perfil') return userinfo(interaction, interaction.member || interaction.user);
        if (acao === 'ranking') return ranking(interaction, { ephemeral: true });
        if (acao === 'status') return alterarCentral(interaction, ownerId);
      }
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

  return { handleInteraction, invocar, mostrarCartao, ranking, cuidar, painelCentral, ajuda, userinfo, alterarCentral, central };
}

module.exports = { createHandlers, formatarTempo };
