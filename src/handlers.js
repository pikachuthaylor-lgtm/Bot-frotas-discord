'use strict';

const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const logic = require('./logic');
const { speciesById } = require('./data/species');
const embeds = require('./embeds');
const prefixEmbeds = require('./prefix/embeds');
const { gruposAjuda } = require('./commands');
const { createCentralService, normalizarAcao } = require('./services/central');
const { isAuthority, COR_CARMESIM, RODAPE, arquivoBanner } = require('./identity');
const { botPode, PERMS_ENVIAR_EMBED, neutralizarMencoes } = require('./prefix/permissions');
const { PetJaExisteError } = require('./db');
const { createCooldowns } = require('./fun/cooldown');
const { createFunService } = require('./fun/service');
const apagarMod = require('./moderation/apagar');
const apagarFlow = require('./moderation/flow');
const frotas = require('./fleets/service');

const espera = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function formatarTempo(ms) {
  const minutos = Math.ceil(ms / 60000);
  if (minutos < 60) return `${minutos} min`;
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
}

function createHandlers({
  store, config, rng = Math.random, suspenseMs = 1800,
  cooldowns = createCooldowns(),
  pendentesApagar = apagarMod.createPendentesApagar(),
  pendentesFrota = frotas.createPendentesFrota(),
  agora = () => Date.now(), logger = console,
}) {
  const central = createCentralService(store);
  const fun = createFunService({ config, cooldowns, rng, agora });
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
    // Banner anexado uma vez, na abertura; ao atualizar o painel o anexo
    // existente é mantido (não duplica a cada clique de status).
    if (!atualizar) payload.files = [arquivoBanner()];
    return atualizar ? interaction.update(payload) : interaction.reply(payload);
  }

  async function ajuda(interaction) {
    return interaction.reply({
      embeds: [prefixEmbeds.embedAjuda(gruposAjuda())],
      files: [arquivoBanner()],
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
      frota: frota ? (frotas.frotaValida(frota.fleet) ? frotas.frotaValida(frota.fleet).nome : frota.fleet) : null,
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

  async function alterarCentral(interaction, acaoBruta, { atualizarPainel = true } = {}) {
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
      if (!atualizarPainel) {
        // /central status: confirmação ephemeral, sem poluir o canal.
        return interaction.reply({
          embeds: [prefixEmbeds.embedCentral(resultado)],
          ephemeral: true,
          allowedMentions: { parse: [] },
        });
      }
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

  // /igris sem membro abre a Central; com membro, análise humorística
  // (mesma do antigo !igris @membro).
  async function igrisSlash(interaction) {
    const alvo = alvoDaInteracao(interaction);
    if (!alvo) return painelCentral(interaction);
    return interaction.reply({
      embeds: [prefixEmbeds.embedAnalise(alvo.nome, rng)],
      allowedMentions: { parse: [] },
    });
  }

  // /anunciar texto [canal] — só autoridade, sem pingar o servidor.
  async function anunciarSlash(interaction) {
    if (!isAuthority(interaction.member, config)) {
      return interaction.reply({ embeds: [prefixEmbeds.embedRecusa()], ephemeral: true });
    }
    const opcoes = interaction.options || {};
    const textoBruto = typeof opcoes.getString === 'function' ? opcoes.getString('texto') : null;
    const texto = String(textoBruto || '').trim();
    if (!texto) {
      return interaction.reply({
        content: '⚔️ Uso: `/anunciar texto [canal]`, meu senhor.',
        ephemeral: true, allowedMentions: { parse: [] },
      });
    }
    let canal = interaction.channel;
    if (typeof opcoes.getChannel === 'function') {
      try { canal = opcoes.getChannel('canal') || canal; } catch { canal = interaction.channel; }
    }
    if (!canal || typeof canal.send !== 'function'
      || (canal.guildId && canal.guildId !== interaction.guildId)) {
      return interaction.reply({
        content: '⚔️ Canal inválido, meu senhor. Nenhuma ação foi executada.',
        ephemeral: true, allowedMentions: { parse: [] },
      });
    }
    const permissao = botPode(canal, interaction.guild, PERMS_ENVIAR_EMBED);
    if (!permissao.ok) {
      return interaction.reply({
        content: '⚔️ Perdão, meu senhor. Não tenho permissão para publicar nesse canal (faltando: '
          + permissao.faltando.join(', ') + '). Nenhuma ação foi executada.',
        ephemeral: true, allowedMentions: { parse: [] },
      });
    }
    try {
      await canal.send({
        embeds: [prefixEmbeds.embedAnuncio(
          neutralizarMencoes(texto),
          nomeDoMembro(interaction.member, interaction.user.username),
        )],
        allowedMentions: { parse: [] },
      });
    } catch (err) {
      logger.error('Erro ao publicar anúncio:', err && err.message);
      return interaction.reply({
        content: '⚔️ A Central encontrou uma falha ao publicar o comunicado. Nada foi confirmado; tente novamente.',
        ephemeral: true, allowedMentions: { parse: [] },
      });
    }
    return interaction.reply({
      content: '✅ Comunicado publicado, meu senhor.',
      ephemeral: true, allowedMentions: { parse: [] },
    });
  }

  // /central status — mesma regra dos botões, confirmação ephemeral.
  async function centralSlash(interaction) {
    const opcoes = interaction.options || {};
    const status = typeof opcoes.getString === 'function' ? opcoes.getString('status') : null;
    return alterarCentral(interaction, status, { atualizarPainel: false });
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
      .setColor(COR_CARMESIM)
      .setTitle('Liberar sua sombra?')
      .setDescription(
        `**${especie.nome}** voltará para as sombras para sempre, com todo o nível e XP.\n`
        + `Custo: **${custo} 🪙** · Seu saldo: **${usuario.coins} 🪙**\n\n`
        + 'Depois você poderá invocar uma nova sombra.',
      )
      .setFooter({ text: RODAPE });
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

  // Diversão slash respeita manutenção/desligada para membros comuns
  // (autoridade continua operando). Sombras nunca são bloqueadas.
  async function centralPermiteDiversao(interaction) {
    if (isAuthority(interaction.member, config)) return true;
    const status = await central.getStatus(interaction.guildId);
    if (status === 'ligada') return true;
    await interaction.reply({
      content: status === 'manutencao'
        ? '🟡 A Central está em manutenção, soldado. Aguarde a reativação.'
        : '🔴 A Central está desligada, soldado.',
      ephemeral: true,
    });
    return false;
  }

  function alvoDaInteracao(interaction) {
    let user = null;
    let member = null;
    if (interaction.options) {
      if (typeof interaction.options.getMember === 'function') {
        try { member = interaction.options.getMember('membro'); } catch { member = null; }
      }
      if (typeof interaction.options.getUser === 'function') {
        try { user = interaction.options.getUser('membro'); } catch { user = null; }
      }
    }
    if (member && member.user) user = member.user;
    if (!user) return null;
    return { id: user.id, nome: nomeDoMembro(member, user.username), bot: Boolean(user.bot) };
  }

  async function responderFun(interaction, resultado) {
    if (!resultado.ok) {
      return interaction.reply({ content: resultado.mensagem, ephemeral: true, allowedMentions: { parse: [] } });
    }
    return interaction.reply({ embeds: [resultado.embed], allowedMentions: resultado.allowedMentions });
  }

  async function zoarSlash(interaction) {
    if (!(await centralPermiteDiversao(interaction))) return undefined;
    const categoriaBruta = interaction.options && typeof interaction.options.getString === 'function'
      ? interaction.options.getString('categoria') : null;
    return responderFun(interaction, fun.zoar({
      guildId: interaction.guildId, userId: interaction.user.id,
      alvo: alvoDaInteracao(interaction), categoriaBruta,
    }));
  }

  async function julgarSlash(interaction) {
    if (!(await centralPermiteDiversao(interaction))) return undefined;
    return responderFun(interaction, fun.julgar({
      guildId: interaction.guildId, userId: interaction.user.id,
      alvo: alvoDaInteracao(interaction),
    }));
  }

  async function saudacaoSlash(interaction, periodo) {
    if (!(await centralPermiteDiversao(interaction))) return undefined;
    return responderFun(interaction, fun.saudacao({
      guildId: interaction.guildId, userId: interaction.user.id, periodo,
    }));
  }

  async function apagarSlash(interaction) {
    const opcoes = interaction.options || {};
    const quantidade = typeof opcoes.getInteger === 'function' ? opcoes.getInteger('quantidade') : null;
    const tudo = typeof opcoes.getBoolean === 'function' ? Boolean(opcoes.getBoolean('tudo')) : false;
    const alvo = alvoDaInteracao(interaction);
    const validacao = apagarFlow.validarApagar({
      member: interaction.member,
      canal: interaction.channel,
      guild: interaction.guild,
      config,
      pedidoBruto: { tudo, alvoId: alvo ? alvo.id : null, quantidade },
    });
    if (!validacao.ok) {
      return interaction.reply({ content: validacao.mensagem, ephemeral: true, allowedMentions: { parse: [] } });
    }
    const { pedido } = validacao;
    if (apagarMod.precisaConfirmacao(pedido)) {
      const token = pendentesApagar.criar({
        userId: interaction.user.id,
        guildId: interaction.guildId,
        channelId: interaction.channel.id,
        pedido,
        excluirId: null,
      }, agora());
      return interaction.reply({
        embeds: [apagarFlow.embedConfirmacaoApagar(pedido)],
        components: apagarFlow.botoesConfirmacaoApagar(token),
        ephemeral: true,
        allowedMentions: { parse: [] },
      });
    }
    const resultado = await apagarMod.executarApagar(interaction.channel, pedido, {
      agora: agora(), logger,
    });
    return interaction.reply({
      content: apagarFlow.textoResultado(resultado, pedido),
      ephemeral: true, allowedMentions: { parse: [] },
    });
  }

  async function apagarBotao(interaction, acao, token) {
    if (acao === 'cancelar') {
      const cancelou = pendentesApagar.cancelar(token, interaction.user.id);
      return interaction.reply({
        content: cancelou
          ? '🧹 Limpeza cancelada, meu senhor. Nenhuma mensagem foi apagada.'
          : '⚔️ Essa confirmação não é sua ou já expirou, soldado.',
        ephemeral: true, allowedMentions: { parse: [] },
      });
    }
    const consumo = pendentesApagar.consumir(token, {
      userId: interaction.user.id,
      guildId: interaction.guildId,
      channelId: interaction.channel.id,
    }, agora());
    if (!consumo.ok) {
      const textos = {
        outro_usuario: '⚔️ Só quem chamou o comando pode confirmar, soldado.',
        expirado: '⏳ A confirmação expirou, meu senhor. Chame o comando de novo.',
        outro_canal: '⚔️ Confirmação inválida neste canal, soldado.',
        inexistente: '⚔️ Essa confirmação não existe mais, soldado.',
      };
      return interaction.reply({
        content: textos[consumo.motivo] || textos.inexistente,
        ephemeral: true, allowedMentions: { parse: [] },
      });
    }
    // Revalida permissões no momento da execução: nada apaga se algo mudou
    // entre o pedido e a confirmação.
    const validacao = apagarFlow.validarApagar({
      member: interaction.member,
      canal: interaction.channel,
      guild: interaction.guild,
      config,
      pedidoBruto: consumo.pedido.pedido,
    });
    if (!validacao.ok) {
      return interaction.reply({ content: validacao.mensagem, ephemeral: true, allowedMentions: { parse: [] } });
    }
    const resultado = await apagarMod.executarApagar(interaction.channel, validacao.pedido, {
      excluirId: consumo.pedido.excluirId || null, agora: agora(), logger,
    });
    const payload = {
      content: apagarFlow.textoResultado(resultado, validacao.pedido),
      embeds: [], components: [], allowedMentions: { parse: [] },
    };
    // Confirmação vinda do prefixo é mensagem pública: atualiza ela.
    // Vinda do slash é ephemeral: update também funciona.
    try {
      return await interaction.update(payload);
    } catch {
      return interaction.reply({ ...payload, ephemeral: true });
    }
  }

  // --- Fase 5: Frotas (escolha permanente, cargos já existentes) ---

  async function painelFrotas(interaction, { ephemeral = true } = {}) {
    const [contagens, minha] = await Promise.all([
      store.countFleets(interaction.guildId),
      store.getFleet(interaction.guildId, interaction.user.id),
    ]);
    return interaction.reply({
      embeds: [frotas.embedPainelFrotas(contagens, minha, {
        requerDinastia: Boolean(config.dinastiaCarmesimRoleId),
        config,
      })],
      components: frotas.botoesFrotas(config),
      files: [arquivoBanner()],
      ephemeral,
      allowedMentions: { parse: [] },
    });
  }

  async function membroCompleto(interaction, userId) {
    const membros = interaction.guild && interaction.guild.members;
    if (membros && typeof membros.fetch === 'function') {
      try { return await membros.fetch(userId); } catch { /* usa o da interação */ }
    }
    return interaction.member && interaction.member.id === userId ? interaction.member : null;
  }

  function botIdDaInteracao(interaction) {
    return (interaction.client && interaction.client.user && interaction.client.user.id)
      || (interaction.guild && interaction.guild.members && interaction.guild.members.me
        && interaction.guild.members.me.id)
      || null;
  }

  async function frotaEscolherBotao(interaction, frotaId) {
    const frota = frotas.frotaValida(frotaId);
    if (!frota) {
      return interaction.reply({ content: '⚔️ Frota desconhecida, soldado.', ephemeral: true });
    }
    const existente = await store.getFleet(interaction.guildId, interaction.user.id);
    if (existente) {
      const atual = frotas.frotaValida(existente.fleet);
      return interaction.reply({
        content: `🏴 Você já pertence à frota **${atual ? atual.nome : existente.fleet}**. `
          + 'A escolha de frota é **permanente** e não pode ser trocada. '
          + 'Somente um Developer pode resetar com `/frota-resetar`.',
        ephemeral: true, allowedMentions: { parse: [] },
      });
    }
    const member = await membroCompleto(interaction, interaction.user.id);
    const gate = frotas.verificarGateDinastia(member || interaction.member, config);
    if (!gate.ok) {
      return interaction.reply({
        content: `👑 ${gate.mensagem}`,
        ephemeral: true, allowedMentions: { parse: [] },
      });
    }
    const token = pendentesFrota.criar({
      tipo: 'escolha',
      userId: interaction.user.id,
      guildId: interaction.guildId,
      channelId: interaction.channel.id,
      frotaId: frota.id,
    }, agora());
    return interaction.reply({
      embeds: [frotas.embedConfirmacaoFrota(frota)],
      components: frotas.botoesConfirmacaoFrota(token),
      ephemeral: true,
      allowedMentions: { parse: [] },
    });
  }

  async function frotaConfirmarBotao(interaction, acao, token) {
    if (acao === 'cancelar') {
      const cancelou = pendentesFrota.cancelar(token, interaction.user.id);
      return interaction.update({
        content: cancelou
          ? '🏴 Escolha cancelada, soldado. Nenhuma frota foi registrada.'
          : '⚔️ Essa confirmação não é sua ou já expirou, soldado.',
        embeds: [], components: [], allowedMentions: { parse: [] },
      }).catch(() => interaction.reply({
        content: '⚔️ Essa confirmação não é sua ou já expirou, soldado.',
        ephemeral: true, allowedMentions: { parse: [] },
      }));
    }
    const consumo = pendentesFrota.consumir(token, {
      userId: interaction.user.id,
      guildId: interaction.guildId,
      channelId: interaction.channel.id,
    }, agora());
    if (!consumo.ok || consumo.pedido.tipo !== 'escolha') {
      const textos = {
        outro_usuario: '⚔️ Só quem clicou na frota pode confirmar, soldado.',
        expirado: '⏳ A confirmação expirou, soldado. Abra `/frotas` e escolha de novo.',
        outro_canal: '⚔️ Confirmação inválida neste canal, soldado.',
        inexistente: '⚔️ Essa confirmação não existe mais, soldado.',
      };
      return interaction.update({
        content: textos[consumo.motivo] || textos.inexistente,
        embeds: [], components: [], allowedMentions: { parse: [] },
      }).catch(() => interaction.reply({
        content: textos[consumo.motivo] || textos.inexistente,
        ephemeral: true, allowedMentions: { parse: [] },
      }));
    }
    const member = await membroCompleto(interaction, interaction.user.id);
    const resultado = await frotas.escolherFrota({
      guild: interaction.guild,
      member,
      frotaId: consumo.pedido.frotaId,
      config, store,
      botId: botIdDaInteracao(interaction),
      agora: agora(), logger,
    });
    if (!resultado.ok) {
      return interaction.update({
        content: `⚔️ ${resultado.mensagem}`,
        embeds: [], components: [], allowedMentions: { parse: [] },
      });
    }
    return interaction.update({
      content: null,
      embeds: [frotas.embedSucessoFrota(resultado.frota)],
      components: [], allowedMentions: { parse: [] },
    });
  }

  async function painelFrotasSlash(interaction) {
    if (!isAuthority(interaction.member, config)) {
      return interaction.reply({ embeds: [prefixEmbeds.embedRecusa()], ephemeral: true });
    }
    const permissao = botPode(interaction.channel, interaction.guild, PERMS_ENVIAR_EMBED);
    if (!permissao.ok) {
      return interaction.reply({
        content: '⚔️ Perdão, meu senhor. Não tenho permissão para publicar neste canal (faltando: '
          + permissao.faltando.join(', ') + '). Nada foi publicado.',
        ephemeral: true, allowedMentions: { parse: [] },
      });
    }
    let resultado;
    try {
      resultado = await frotas.publicarPainelFixo({
        guild: interaction.guild,
        channel: interaction.channel,
        config, store, agora: agora(), logger,
      });
    } catch (err) {
      logger.error('Erro ao publicar painel de frotas:', err && err.message);
      return interaction.reply({
        content: '⚔️ A Central encontrou uma falha ao publicar o painel. Nada foi confirmado; tente novamente.',
        ephemeral: true, allowedMentions: { parse: [] },
      });
    }
    if (!resultado.ok) {
      return interaction.reply({
        content: `⚔️ ${resultado.mensagem}`,
        ephemeral: true, allowedMentions: { parse: [] },
      });
    }
    return interaction.reply({
      content: '✅ Painel fixo de frotas publicado neste canal, meu senhor. Ele fica parado aqui: '
        + 'as contagens se atualizam sozinhas a cada escolha e reset. '
        + 'Se já havia um painel oficial, este passa a ser o novo oficial e o antigo pode ser apagado à mão.',
      ephemeral: true, allowedMentions: { parse: [] },
    });
  }

  async function frotaResetarSlash(interaction) {
    if (!isAuthority(interaction.member, config)) {
      return interaction.reply({ embeds: [prefixEmbeds.embedRecusa()], ephemeral: true });
    }
    const alvo = alvoDaInteracao(interaction);
    if (!alvo) {
      return interaction.reply({
        content: '⚔️ Uso: `/frota-resetar membro`, meu senhor.',
        ephemeral: true, allowedMentions: { parse: [] },
      });
    }
    const registro = await store.getFleet(interaction.guildId, alvo.id);
    const memberAlvo = await membroCompleto(interaction, alvo.id);
    const cargosAtuais = memberAlvo
      ? await frotas.cargosDeFrotaDoMembro(interaction.guild, memberAlvo, config)
      : [];
    if (!registro && !cargosAtuais.length) {
      return interaction.reply({
        content: `🏴 **${alvo.nome}** não tem frota registrada nem cargo de frota. Nada a resetar, meu senhor.`,
        ephemeral: true, allowedMentions: { parse: [] },
      });
    }
    const token = pendentesFrota.criar({
      tipo: 'reset',
      userId: interaction.user.id,
      guildId: interaction.guildId,
      channelId: interaction.channel.id,
      alvoId: alvo.id,
      alvoNome: alvo.nome,
    }, agora());
    return interaction.reply({
      embeds: [frotas.embedConfirmacaoReset(alvo.nome, registro)],
      components: frotas.botoesConfirmacaoReset(token),
      ephemeral: true,
      allowedMentions: { parse: [] },
    });
  }

  async function frotaResetBotao(interaction, acao, token) {
    if (!isAuthority(interaction.member, config)) {
      return interaction.reply({ embeds: [prefixEmbeds.embedRecusa()], ephemeral: true });
    }
    if (acao === 'cancelar') {
      const cancelou = pendentesFrota.cancelar(token, interaction.user.id);
      return interaction.update({
        content: cancelou
          ? '♻️ Reset cancelado, meu senhor. Nada foi alterado.'
          : '⚔️ Essa confirmação não é sua ou já expirou.',
        embeds: [], components: [], allowedMentions: { parse: [] },
      }).catch(() => interaction.reply({
        content: '⚔️ Essa confirmação não é sua ou já expirou.',
        ephemeral: true, allowedMentions: { parse: [] },
      }));
    }
    const consumo = pendentesFrota.consumir(token, {
      userId: interaction.user.id,
      guildId: interaction.guildId,
      channelId: interaction.channel.id,
    }, agora());
    if (!consumo.ok || consumo.pedido.tipo !== 'reset') {
      const textos = {
        outro_usuario: '⚔️ Só quem chamou o comando pode confirmar, soldado.',
        expirado: '⏳ A confirmação expirou, meu senhor. Chame `/frota-resetar` de novo.',
        outro_canal: '⚔️ Confirmação inválida neste canal.',
        inexistente: '⚔️ Essa confirmação não existe mais.',
      };
      return interaction.update({
        content: textos[consumo.motivo] || textos.inexistente,
        embeds: [], components: [], allowedMentions: { parse: [] },
      }).catch(() => interaction.reply({
        content: textos[consumo.motivo] || textos.inexistente,
        ephemeral: true, allowedMentions: { parse: [] },
      }));
    }
    const memberAlvo = await membroCompleto(interaction, consumo.pedido.alvoId);
    const resultado = await frotas.resetarFrota({
      guild: interaction.guild,
      member: memberAlvo,
      userId: consumo.pedido.alvoId,
      config, store,
      botId: botIdDaInteracao(interaction),
      logger,
      autorNome: nomeDoMembro(interaction.member, interaction.user.username),
    });
    if (!resultado.ok) {
      return interaction.update({
        content: `⚔️ ${resultado.mensagem}`,
        embeds: [], components: [], allowedMentions: { parse: [] },
      });
    }
    return interaction.update({
      content: `♻️ Frota de **${consumo.pedido.alvoNome}** resetada, meu senhor. `
        + 'O membro já pode escolher uma nova frota em `/frotas`.',
      embeds: [], components: [], allowedMentions: { parse: [] },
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
      if (interaction.commandName === 'igris') return igrisSlash(interaction);
      if (interaction.commandName === 'ajuda') return ajuda(interaction);
      if (interaction.commandName === 'userinfo') return userinfo(interaction);
      if (interaction.commandName === 'invocar') return invocar(interaction);
      if (interaction.commandName === 'minha-sombra') return mostrarCartao(interaction);
      if (interaction.commandName === 'ranking-sombras') return ranking(interaction);
      if (interaction.commandName === 'zoar') return zoarSlash(interaction);
      if (interaction.commandName === 'julgar') return julgarSlash(interaction);
      if (['bomdia', 'boatarde', 'boanoite'].includes(interaction.commandName)) {
        return saudacaoSlash(interaction, interaction.commandName);
      }
      if (interaction.commandName === 'anunciar') return anunciarSlash(interaction);
      if (interaction.commandName === 'central') return centralSlash(interaction);
      if (interaction.commandName === 'apagar') return apagarSlash(interaction);
      if (interaction.commandName === 'frotas') return painelFrotas(interaction);
      if (interaction.commandName === 'painel-frotas') return painelFrotasSlash(interaction);
      if (interaction.commandName === 'frota-resetar') return frotaResetarSlash(interaction);
      return undefined;
    }

    if (interaction.isButton()) {
      const [grupo, acao, ownerId] = interaction.customId.split(':');
      if (grupo === 'apagar') return apagarBotao(interaction, acao, ownerId);
      if (grupo === 'frota' && acao === 'escolher') return frotaEscolherBotao(interaction, ownerId);
      if (grupo === 'frota') return frotaConfirmarBotao(interaction, acao, ownerId);
      if (grupo === 'frota-reset') return frotaResetBotao(interaction, acao, ownerId);
      if (grupo === 'central') {
        if (acao === 'minha') return mostrarCartao(interaction, { ephemeral: true });
        if (acao === 'invocar') return invocar(interaction, { ephemeral: true });
        if (acao === 'ajuda') return ajuda(interaction);
        if (acao === 'perfil') return userinfo(interaction, interaction.member || interaction.user);
        if (acao === 'ranking') return ranking(interaction, { ephemeral: true });
        if (acao === 'frotas') return painelFrotas(interaction);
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

  return { handleInteraction, invocar, mostrarCartao, ranking, cuidar, painelCentral, ajuda, userinfo, alterarCentral, igrisSlash, anunciarSlash, centralSlash, painelFrotas, painelFrotasSlash, frotaResetarSlash, central };
}

module.exports = { createHandlers, formatarTempo };
