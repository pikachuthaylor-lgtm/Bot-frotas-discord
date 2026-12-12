'use strict';

function intEnv(env, nome, padrao) {
  const valor = parseInt(env[nome], 10);
  return Number.isFinite(valor) && valor >= 0 ? valor : padrao;
}

function loadConfig(env = process.env) {
  return {
    token: env.DISCORD_TOKEN || null,
    clientId: env.CLIENT_ID || null,
    guildId: env.GUILD_ID || null,
    databaseUrl: env.DATABASE_URL || null,
    // Decisão do VØID ainda pendente: custo para liberar a sombra e invocar outra.
    releaseCostCoins: intEnv(env, 'RELEASE_COST_COINS', 500),
    initialCoins: intEnv(env, 'INITIAL_COINS', 250),
  };
}

module.exports = { loadConfig };
