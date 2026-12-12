'use strict';

const content = require('./content');
const embeds = require('./embeds');
const { COOLDOWNS_MS } = require('./cooldown');

// Lógica compartilhada de diversão (slash é o caminho principal; o prefixo legado reusa):
// valida alvo/categoria, aplica cooldown e monta o embed. Quem chama só
// entrega a resposta no formato do seu caminho.
function createFunService({ config, cooldowns, rng = Math.random, agora = () => Date.now() }) {
  function checarCooldown(comando, guildId, userId) {
    const resultado = cooldowns.tentar(
      `${comando}:${guildId}:${userId}`,
      COOLDOWNS_MS[comando] || 10000,
      agora(),
    );
    if (resultado.ok) return null;
    const segundos = Math.ceil(resultado.restanteMs / 1000);
    return `⏳ Calma, soldado. A Central pede ${segundos}s antes da próxima ordem dessa.`;
  }

  // alvo: { id, nome, bot }
  function zoar({ guildId, userId, alvo, categoriaBruta }) {
    const categoria = content.normalizarCategoria(categoriaBruta);
    if (!alvo || !categoria) {
      return {
        ok: false,
        mensagem: '⚔️ Uso: `/zoar membro categoria` — categorias: '
          + content.CATEGORIAS_ZOACAO.join(', ') + '.',
      };
    }
    if (alvo.bot) {
      return {
        ok: false,
        mensagem: '⚔️ A Central não zoa a si mesma, soldado. Escolha um alvo de carne e osso.',
      };
    }
    const espera = checarCooldown('zoar', guildId, userId);
    if (espera) return { ok: false, mensagem: espera };
    const resultado = content.sortearZoacao(categoria, `<@${alvo.id}>`, rng);
    return {
      ok: true,
      embed: embeds.embedZoar(alvo, resultado, config.zoarGifUrl),
      // Pinga só o alvo zoado; nunca @everyone/@here/cargos.
      allowedMentions: { users: [alvo.id] },
    };
  }

  function julgar({ guildId, userId, alvo }) {
    if (!alvo) return { ok: false, mensagem: '⚔️ Uso: `/julgar membro`.' };
    if (alvo.bot) {
      return {
        ok: false,
        mensagem: '⚔️ O Tribunal não julga a própria Central, soldado. Traga outro réu.',
      };
    }
    const espera = checarCooldown('julgar', guildId, userId);
    if (espera) return { ok: false, mensagem: espera };
    const julgamento = content.sortearJulgamento(`<@${alvo.id}>`, rng);
    return {
      ok: true,
      embed: embeds.embedJulgar(julgamento),
      allowedMentions: { users: [alvo.id] },
    };
  }

  function saudacao({ guildId, userId, periodo }) {
    const espera = checarCooldown('saudacao', guildId, userId);
    if (espera) return { ok: false, mensagem: espera };
    const resultado = content.sortearSaudacao(periodo, rng);
    if (!resultado) return { ok: false, mensagem: '⚔️ Período desconhecido, soldado.' };
    return { ok: true, embed: embeds.embedSaudacao(resultado), allowedMentions: { parse: [] } };
  }

  return { zoar, julgar, saudacao };
}

module.exports = { createFunService };
