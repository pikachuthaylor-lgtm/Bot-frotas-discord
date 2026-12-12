'use strict';

const { GatewayIntentBits } = require('discord.js');

// Decisão do VØID (2026-12-12): todos os comandos são slash (/). O login
// principal NÃO pede MessageContent nem GuildMessages — o Igris não precisa
// ler o conteúdo das mensagens para comandar. GuildMembers ajuda
// userinfo/menções; se ela for recusada no Developer Portal, caímos para só
// Guilds e os slash commands continuam online.
// O prefixo antigo só volta com PREFIX_ENABLED=true; nesse caso (e só
// nesse caso) pedimos também GuildMessages + MessageContent.
function intentsSlash() {
  return [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
  ];
}

function intentsComPrefixo() {
  return [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
  ];
}

// Compatibilidade: "completas" agora é o conjunto principal (slash).
function intentsCompletas() {
  return intentsSlash();
}

function intentsMinimas() {
  return [GatewayIntentBits.Guilds];
}

function intentsParaConfig(config = {}) {
  return config.prefixEnabled ? intentsComPrefixo() : intentsSlash();
}

function isDisallowedIntentsError(err) {
  if (!err) return false;
  if (err.code === 4014 || err.code === '4014') return true;
  return /disallowed intents/i.test(String(err.message || err));
}

const AVISO_INTENT = '⚠️ O Discord recusou uma intent privilegiada. O Igris subiu só com Guilds '
  + '(slash commands funcionando). Para o /userinfo enxergar membros melhor, ligue '
  + '"Server Members Intent" no Discord Developer Portal → aplicativo Igris → aba Bot → '
  + 'Privileged Gateway Intents → salvar e reiniciar o bot. '
  + 'Message Content Intent NÃO é necessária: todos os comandos são slash (/).';

const AVISO_INTENT_PREFIXO = '⚠️ O Discord recusou as intents privilegiadas do prefixo legado. '
  + 'O Igris subiu só com slash commands (/), que é o padrão. Para reativar o prefixo, '
  + 'ligue "Message Content Intent" e "Server Members Intent" no Developer Portal '
  + 'e mantenha PREFIX_ENABLED=true.';

// createClient(intents) deve devolver um client novo já com listeners.
// opcoes: { prefixEnabled } — padrão false (slash-only).
// Retorna { client, fallback, intents }.
async function loginComFallback(createClient, token, logger = console, opcoes = {}) {
  const intents = intentsParaConfig(opcoes);
  const client = createClient(intents);
  try {
    await client.login(token);
    return { client, fallback: false, intents };
  } catch (err) {
    if (!isDisallowedIntentsError(err)) throw err;
    logger.error(opcoes.prefixEnabled ? AVISO_INTENT_PREFIXO : AVISO_INTENT);
    try { client.destroy(); } catch { /* já caiu */ }
    const minimo = createClient(intentsMinimas());
    await minimo.login(token);
    return { client: minimo, fallback: true, intents: intentsMinimas() };
  }
}

module.exports = {
  intentsSlash, intentsComPrefixo, intentsCompletas, intentsMinimas,
  intentsParaConfig, isDisallowedIntentsError, loginComFallback,
  AVISO_INTENT, AVISO_INTENT_PREFIXO,
};
