'use strict';

// Configuração central do Igris. IDs do servidor/cargos/canais não são segredos
// e têm padrão da especificação do VØID; todos podem ser trocados por env.
const PADROES = {
  nome: 'Igris',
  prefixo: '!',
  guildId: '1495972559378976828',
  developerRoleId: '1542329592079974542',
  fleetLogChannelId: '1573845871806779563',
  dinastiaCarmesimRoleId: '1508495133648224266',
  cor: 0xc9a227, // dourado Dinastia Carmesim (principal)
  corAcento: 0x8b0000, // carmesim (acento: Central/status/perigo)
  corPreto: 0x0a0a0a,
};

function boolEnv(env, nome, padrao = false) {
  const valor = env[nome];
  if (valor === undefined || valor === null || valor === '') return padrao;
  return ['1', 'true', 'sim', 'yes', 'on'].includes(String(valor).trim().toLowerCase());
}

function intEnv(env, nome, padrao) {
  const valor = parseInt(env[nome], 10);
  return Number.isFinite(valor) && valor >= 0 ? valor : padrao;
}

function loadConfig(env = process.env) {
  return {
    nome: env.BOT_NAME || PADROES.nome,
    prefixo: env.PREFIX || PADROES.prefixo,
    // Decisão do VØID (2026-12-12): tudo com slash. O prefixo fica
    // desligado por padrão e só volta com PREFIX_ENABLED=true.
    prefixEnabled: boolEnv(env, 'PREFIX_ENABLED', false),
    cor: PADROES.cor,
    corAcento: PADROES.corAcento,
    corPreto: PADROES.corPreto,
    token: env.DISCORD_TOKEN || null,
    clientId: env.CLIENT_ID || null,
    guildId: env.GUILD_ID || PADROES.guildId,
    developerRoleId: env.DEVELOPER_ROLE_ID || PADROES.developerRoleId,
    fleetLogChannelId: env.FLEET_LOG_CHANNEL_ID || PADROES.fleetLogChannelId,
    // Cargo de entrada das frotas: só quem tem DINASTIA CARMESIM pode
    // confirmar escolha de frota. O bot nunca atribui nem remove esse
    // cargo. Env vazia explicitamente (DINASTIA_CARMESIM_ROLE_ID=) desativa
    // o gate; sem a env, vale o padrão da spec.
    dinastiaCarmesimRoleId: env.DINASTIA_CARMESIM_ROLE_ID === undefined
      ? PADROES.dinastiaCarmesimRoleId
      : (env.DINASTIA_CARMESIM_ROLE_ID || null),
    // Cargos das frotas JÁ EXISTEM no servidor: o Igris nunca cria cargo.
    // Sem ID configurado, procura pelo nome exato (case-insensitive).
    fleetRoleIds: {
      PURIN: env.FLEET_ROLE_PURIN || null,
      BLOODLINES: env.FLEET_ROLE_BLOODLINES || null,
      DELTA: env.FLEET_ROLE_DELTA || null,
      SOL: env.FLEET_ROLE_SOL || null,
      CARMESIM: env.FLEET_ROLE_CARMESIM || null,
    },
    // Emojis personalizados opcionais das frotas. Aceita ID numérico puro
    // ou o código do Discord (<:nome:id> / <a:nome:id>); a validação e o
    // fallback para o emoji unicode ficam no serviço de frotas.
    fleetEmojis: {
      PURIN: env.FLEET_EMOJI_PURIN || null,
      BLOODLINES: env.FLEET_EMOJI_BLOODLINES || null,
      DELTA: env.FLEET_EMOJI_DELTA || null,
      SOL: env.FLEET_EMOJI_SOL || null,
      CARMESIM: env.FLEET_EMOJI_CARMESIM || null,
    },
    databaseUrl: env.DATABASE_URL || null,
    // GIF opcional da zoação: só https, nunca depender de GIF quebrado.
    zoarGifUrl: /^https:\/\//.test(env.ZOAR_GIF_URL || '') ? env.ZOAR_GIF_URL : null,
    // Decisão do VØID ainda pendente: custo para liberar a sombra e invocar outra.
    releaseCostCoins: intEnv(env, 'RELEASE_COST_COINS', 500),
    initialCoins: intEnv(env, 'INITIAL_COINS', 250),
  };
}

module.exports = { loadConfig, PADROES, boolEnv };
