'use strict';

const { parseMessage } = require('./parser');
const { porNome, apagarComando } = require('./commands');
const { isAuthority } = require('../identity');
const { createCentralService } = require('../services/central');
const embeds = require('./embeds');
const { createCooldowns } = require('../fun/cooldown');
const { createFunService } = require('../fun/service');
const { createPendentesApagar } = require('../moderation/apagar');

// Prefixo legado: DESLIGADO por padrão (decisão do VØID: tudo com slash).
// Só executa com PREFIX_ENABLED=true. DMs são ignoradas em silêncio.
function createPrefixHandler({
  store, config, rng = Math.random, apagarAposMs = 5000, logger = console,
  cooldowns = createCooldowns(), pendentesApagar = createPendentesApagar(),
  agora = () => Date.now(),
}) {
  const central = createCentralService(store);
  const fun = createFunService({ config, cooldowns, rng, agora });

  async function handleMessage(message) {
    if (!config.prefixEnabled) return false; // slash-only por padrão
    if (!message || !message.author || message.author.bot) return false;
    if (!message.guild) return false; // DM: silêncio
    const parsed = parseMessage(message.content, config.prefixo);
    if (!parsed) return false;
    const comando = porNome.get(parsed.comando);
    if (!comando) return false;
    // Diagnóstico sem conteúdo nem dados pessoais: só comando e servidor.
    if (logger && typeof logger.log === 'function') {
      logger.log(`⌨️ Comando de prefixo reconhecido: ${config.prefixo}${comando.nome} (servidor ${message.guild.id})`);
    }

    const autoridade = isAuthority(message.member, config);
    const status = await central.getStatus(message.guild.id);
    const acesso = central.podeUsar(status, comando.nome, autoridade);
    if (!acesso.permitido) {
      if (acesso.aviso) await message.channel.send(acesso.aviso);
      return true;
    }

    if (comando.autoridade && !autoridade) {
      await message.channel.send({ embeds: [embeds.embedRecusa()] });
      return true;
    }

    const ctx = {
      message, parsed, config, store, central, rng, autoridade, apagarAposMs,
      fun, pendentesApagar, agora, logger,
    };
    try {
      await comando.run(ctx);
    } catch (err) {
      // Erro da API do Discord nunca derruba o bot.
      console.error(`Erro no comando ${comando.nome}:`, err && err.message);
      try {
        await message.channel.send('⚔️ A Central encontrou uma falha ao executar a ordem. Nenhuma ação destrutiva foi tomada; tente novamente.');
      } catch { /* sem permissão até para avisar: silêncio */ }
    } finally {
      if (comando.apagar) await apagarComando(message);
    }
    return true;
  }

  return { handleMessage, central };
}

module.exports = { createPrefixHandler };
