'use strict';

const { GatewayIntentBits } = require('discord.js');

// Comandos de prefixo precisam de MessageContent (privilegiada) e
// GuildMessages; GuildMembers ajuda userinfo/menções. Se a intent ainda
// não estiver ligada no Developer Portal, o Discord recusa o login com
// "disallowed intents" — nesse caso caímos para só Guilds e o slash de
// sombras continua online.
function intentsCompletas() {
  return [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
  ];
}

function intentsMinimas() {
  return [GatewayIntentBits.Guilds];
}

function isDisallowedIntentsError(err) {
  if (!err) return false;
  if (err.code === 4014 || err.code === '4014') return true;
  return /disallowed intents/i.test(String(err.message || err));
}

const AVISO_INTENT = '⚠️ O Discord recusou as intents privilegiadas. O Igris subiu só com slash commands (sombras funcionando), '
  + 'mas os comandos de prefixo (!) ficam desligados até ligar "Message Content Intent" e "Server Members Intent" '
  + 'no Discord Developer Portal → aplicativo Igris → aba Bot → Privileged Gateway Intents → salvar e reiniciar o bot.';

// createClient(intents) deve devolver um client novo já com listeners.
// Retorna { client, fallback }.
async function loginComFallback(createClient, token, logger = console) {
  const client = createClient(intentsCompletas());
  try {
    await client.login(token);
    return { client, fallback: false };
  } catch (err) {
    if (!isDisallowedIntentsError(err)) throw err;
    logger.error(AVISO_INTENT);
    try { client.destroy(); } catch { /* já caiu */ }
    const minimo = createClient(intentsMinimas());
    await minimo.login(token);
    return { client: minimo, fallback: true };
  }
}

module.exports = { intentsCompletas, intentsMinimas, isDisallowedIntentsError, loginComFallback, AVISO_INTENT };
