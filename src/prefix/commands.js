'use strict';

const { isAuthority } = require('../identity');
const { normalizarAcao } = require('../services/central');
const { parseAnuncio } = require('./parser');
const embeds = require('./embeds');
const { slashMeta } = require('../commands');
const { botPode, PERMS_ENVIAR_EMBED, neutralizarMencoes } = require('./permissions');
const apagarMod = require('../moderation/apagar');
const apagarFlow = require('../moderation/flow');

// Apaga SOMENTE a mensagem do próprio comando, e só com permissão.
async function apagarComando(message) {
  try {
    if (message.deletable === false || typeof message.delete !== 'function') return false;
    const { ok } = botPode(message.channel, message.guild, ['ManageMessages']);
    if (!ok) return false;
    await message.delete();
    return true;
  } catch { return false; }
}

// Confirmação segura sem ephemeral: tenta DM; se não der, mensagem breve
// no canal que se apaga sozinha.
async function confirmar(message, texto, apagarAposMs = 5000) {
  try {
    if (message.author && typeof message.author.send === 'function') {
      await message.author.send(texto);
      return 'dm';
    }
    throw new Error('sem DM');
  } catch {
    try {
      const aviso = await message.channel.send(texto);
      if (aviso && typeof aviso.delete === 'function' && apagarAposMs > 0) {
        setTimeout(() => aviso.delete().catch(() => {}), apagarAposMs).unref?.();
      }
      return 'canal';
    } catch { return null; }
  }
}

function nomeDoMembro(member, fallback) {
  if (!member) return fallback || 'soldado';
  return member.displayName || (member.user && (member.user.globalName || member.user.username)) || fallback || 'soldado';
}

async function membroMencionado(ctx) {
  const id = ctx.parsed.userIds[0];
  if (!id) return null;
  const guild = ctx.message.guild;
  if (guild && guild.members) {
    const cache = guild.members.cache;
    if (cache && typeof cache.get === 'function' && cache.get(id)) return cache.get(id);
    if (typeof guild.members.fetch === 'function') {
      try { return await guild.members.fetch(id); } catch { return null; }
    }
  }
  return { id, user: { id, username: `usuário ${id}` } };
}

// Aviso breve no canal que se apaga sozinho (erros de uso, cooldown etc.).
async function avisoBreve(message, texto, apagarAposMs = 8000) {
  const aviso = await message.channel.send({ content: texto, allowedMentions: { parse: [] } });
  if (aviso && typeof aviso.delete === 'function' && apagarAposMs > 0) {
    setTimeout(() => aviso.delete().catch(() => {}), apagarAposMs).unref?.();
  }
  return aviso;
}

async function alvoFun(ctx) {
  const membro = await membroMencionado(ctx);
  if (!membro) return null;
  const user = membro.user || membro;
  return { id: user.id || membro.id, nome: nomeDoMembro(membro), bot: Boolean(user.bot) };
}

const comandos = [
  {
    nome: 'igris', uso: '!igris [@membro]', categoria: 'Gerais',
    descricao: 'Apresentação da Central ou análise humorística de um membro',
    async run(ctx) {
      const alvo = await membroMencionado(ctx);
      if (alvo) {
        return ctx.message.channel.send({ embeds: [embeds.embedAnalise(nomeDoMembro(alvo), ctx.rng)] });
      }
      const status = await ctx.central.getStatus(ctx.message.guild.id);
      return ctx.message.channel.send({ embeds: [embeds.embedApresentacao(ctx.config, status)] });
    },
  },
  {
    nome: 'ajuda', uso: '!ajuda', categoria: 'Gerais',
    descricao: 'Painel com todas as ordens implementadas',
    async run(ctx) {
      return ctx.message.channel.send({ embeds: [embeds.embedAjuda(gruposAjuda(ctx.config), ctx.config.prefixo)] });
    },
  },
  {
    nome: 'userinfo', uso: '!userinfo [@membro]', categoria: 'Gerais',
    descricao: 'Informações de um membro e sua frota',
    async run(ctx) {
      const alvo = (await membroMencionado(ctx)) || ctx.message.member;
      const user = (alvo && alvo.user) || ctx.message.author;
      let cargos = [];
      const cache = alvo && alvo.roles && alvo.roles.cache;
      if (cache && typeof cache.values === 'function') {
        cargos = [...cache.values()]
          .filter((r) => r && r.name && r.name !== '@everyone')
          .sort((a, b) => (b.position || 0) - (a.position || 0))
          .slice(0, 10)
          .map((r) => r.name);
      }
      const frota = typeof ctx.store.getFleet === 'function'
        ? await ctx.store.getFleet(ctx.message.guild.id, user.id)
        : null;
      return ctx.message.channel.send({
        embeds: [embeds.embedUserinfo({
          nome: nomeDoMembro(alvo, user.username),
          id: user.id,
          entrada: alvo && alvo.joinedAt,
          contaCriada: user.createdAt,
          cargos,
          frota: frota ? (frota.nome || frota.name || String(frota)) : null,
        })],
      });
    },
  },
  {
    nome: 'anunciar', uso: '!anunciar [#canal] texto', categoria: 'Administração',
    descricao: 'Publicar comunicado da Central (Developer/dono)', autoridade: true, apagar: true,
    async run(ctx) {
      const { channelId, channelName, texto } = parseAnuncio(ctx.parsed.texto);
      if (!texto) {
        return confirmar(ctx.message, `Uso: \`${ctx.config.prefixo}anunciar [#canal] texto do comunicado\``, ctx.apagarAposMs);
      }
      let canal = ctx.message.channel;
      if (channelId || channelName) {
        const canais = ctx.message.guild && ctx.message.guild.channels;
        const cache = canais && canais.cache;
        if (cache && channelId && typeof cache.get === 'function') canal = cache.get(channelId);
        else if (cache && channelName && typeof cache.find === 'function') {
          canal = cache.find((c) => c && c.name && c.name.toLowerCase() === channelName);
        }
        if (!canal || typeof canal.send !== 'function') {
          return confirmar(ctx.message, '⚔️ Canal não encontrado, meu senhor. Verifique a menção do canal.', ctx.apagarAposMs);
        }
      }
      const permissao = botPode(canal, ctx.message.guild, PERMS_ENVIAR_EMBED);
      if (!permissao.ok) {
        return confirmar(ctx.message, '⚔️ Perdão, meu senhor. Não tenho permissão para publicar nesse canal (faltando: ' + permissao.faltando.join(', ') + '). Nenhuma ação foi executada.', ctx.apagarAposMs);
      }
      await canal.send({
        embeds: [embeds.embedAnuncio(neutralizarMencoes(texto), nomeDoMembro(ctx.message.member, ctx.message.author.username))],
        allowedMentions: { parse: [] },
      });
      return confirmar(ctx.message, '✅ Comunicado publicado, meu senhor.', ctx.apagarAposMs);
    },
  },
  {
    nome: 'central', uso: '!central ligada|manutencao|desligada|reativada', categoria: 'Administração',
    descricao: 'Status da Central de Comando (Developer/dono)', autoridade: true, apagar: true,
    async run(ctx) {
      const acao = normalizarAcao(ctx.parsed.args[0]);
      if (!acao) {
        return confirmar(ctx.message, `Uso: \`${ctx.config.prefixo}central ligada|manutencao|desligada|reativada\``, ctx.apagarAposMs);
      }
      const permissao = botPode(ctx.message.channel, ctx.message.guild, PERMS_ENVIAR_EMBED);
      if (!permissao.ok) {
        return confirmar(ctx.message, '⚔️ Perdão, meu senhor. Não tenho permissão para operar neste canal (faltando: ' + permissao.faltando.join(', ') + '). O status da Central não foi alterado.', ctx.apagarAposMs);
      }
      const resultado = await ctx.central.setAcao(ctx.message.guild.id, acao);
      return ctx.message.channel.send({ embeds: [embeds.embedCentral(resultado)] });
    },
  },
  {
    nome: 'zoar', uso: '!zoar @membro categoria', categoria: 'Diversão',
    descricao: 'Zoação leve da Central (geral, gamer, romance e mais)', apagar: true,
    async run(ctx) {
      const alvo = await alvoFun(ctx);
      const categoriaBruta = ctx.parsed.args.find((a) => !a.startsWith('<@'));
      const resultado = ctx.fun.zoar({
        guildId: ctx.message.guild.id, userId: ctx.message.author.id, alvo, categoriaBruta,
      });
      if (!resultado.ok) return avisoBreve(ctx.message, resultado.mensagem, ctx.apagarAposMs);
      return ctx.message.channel.send({
        embeds: [resultado.embed], allowedMentions: resultado.allowedMentions,
      });
    },
  },
  {
    nome: 'julgar', uso: '!julgar @membro', categoria: 'Diversão',
    descricao: 'Tribunal da Central: julgamento engraçado', apagar: true,
    async run(ctx) {
      const alvo = await alvoFun(ctx);
      const resultado = ctx.fun.julgar({
        guildId: ctx.message.guild.id, userId: ctx.message.author.id, alvo,
      });
      if (!resultado.ok) return avisoBreve(ctx.message, resultado.mensagem, ctx.apagarAposMs);
      return ctx.message.channel.send({
        embeds: [resultado.embed], allowedMentions: resultado.allowedMentions,
      });
    },
  },
  ...['bomdia', 'boatarde', 'boanoite'].map((periodo) => ({
    nome: periodo,
    uso: `!${periodo}`,
    categoria: 'Diversão',
    descricao: `Saudação da Central (${periodo === 'bomdia' ? 'manhã' : periodo === 'boatarde' ? 'tarde' : 'noite'})`,
    apagar: true,
    async run(ctx) {
      const resultado = ctx.fun.saudacao({
        guildId: ctx.message.guild.id, userId: ctx.message.author.id, periodo,
      });
      if (!resultado.ok) return avisoBreve(ctx.message, resultado.mensagem, ctx.apagarAposMs);
      return ctx.message.channel.send({
        embeds: [resultado.embed], allowedMentions: resultado.allowedMentions,
      });
    },
  })),
  {
    nome: 'apagar', uso: '!apagar @membro N | !apagar ALL N', categoria: 'Moderação',
    descricao: 'Apagar mensagens do canal (Developer + Gerenciar Mensagens)',
    autoridade: true, apagar: true,
    async run(ctx) {
      const pedidoBruto = apagarMod.parseApagar(ctx.parsed);
      const validacao = apagarFlow.validarApagar({
        member: ctx.message.member,
        canal: ctx.message.channel,
        guild: ctx.message.guild,
        config: ctx.config,
        pedidoBruto: pedidoBruto.ok ? pedidoBruto : pedidoBruto,
      });
      if (!validacao.ok) return avisoBreve(ctx.message, validacao.mensagem, ctx.apagarAposMs);
      const { pedido } = validacao;

      if (apagarMod.precisaConfirmacao(pedido)) {
        const token = ctx.pendentesApagar.criar({
          userId: ctx.message.author.id,
          guildId: ctx.message.guild.id,
          channelId: ctx.message.channel.id,
          pedido,
          excluirId: ctx.message.id,
        }, ctx.agora());
        const aviso = await ctx.message.channel.send({
          embeds: [apagarFlow.embedConfirmacaoApagar(pedido)],
          components: apagarFlow.botoesConfirmacaoApagar(token),
          allowedMentions: { parse: [] },
        });
        // A confirmação some sozinha ao expirar, para não poluir o canal.
        if (aviso && typeof aviso.delete === 'function') {
          setTimeout(() => aviso.delete().catch(() => {}), apagarMod.CONFIRMACAO_MS + 1000).unref?.();
        }
        return aviso;
      }

      const resultado = await apagarMod.executarApagar(ctx.message.channel, pedido, {
        excluirId: ctx.message.id, agora: ctx.agora(), logger: ctx.logger,
      });
      return avisoBreve(ctx.message, apagarFlow.textoResultado(resultado, pedido), ctx.apagarAposMs);
    },
  },
];

const porNome = new Map(comandos.map((c) => [c.nome, c]));

// Ajuda gerada só do registro real (prefixo implementado + slash implementado).
function gruposAjuda(config) {
  const grupos = {};
  for (const c of comandos) {
    const uso = c.uso.replace(/^!/, config.prefixo);
    (grupos[c.categoria] ||= []).push({ uso, descricao: c.descricao });
  }
  for (const s of slashMeta) {
    (grupos[s.categoria] ||= []).push({ uso: s.uso, descricao: s.descricao });
  }
  return grupos;
}

module.exports = { comandos, porNome, gruposAjuda, apagarComando, confirmar, isAuthority };
