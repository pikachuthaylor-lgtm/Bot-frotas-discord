'use strict';

const { BANNER_BASE64 } = require('./assets/banner');
const { CENTRAL_LOG_BASE64 } = require('./assets/central-log');

// Identidade do Igris: personalidade formal e leal.
// Visual escolhido pelo VØID (2026-12-12): "Estilo 3, anime limpo
// dourado" — dourado/preto da Dinastia Carmesim, carmesim como acento
// (Central/status/perigo), títulos limpos, campos lado a lado.
const FRASE = 'Às suas ordens, meu senhor. Sua vontade é minha prioridade.';
const COR_DOURADO = 0xc9a227;
const COR_CARMESIM = 0x8b0000;
const COR_PRETO = 0x0a0a0a;
// COR = cor principal dos embeds (dourado). Mantido o nome para os
// módulos existentes; o acento carmesim é COR_CARMESIM.
const COR = COR_DOURADO;
const RODAPE = 'Dinastia Carmesim · Igris';

// Banner próprio DINASTIA CARMESIM (gerado por scripts/gerar-banner.py,
// embutido em src/assets/banner.js — sem imagem externa). Usado como
// imagem dos painéis principais via attachment://.
const BANNER_NOME = 'banner-dinastia.png';
const BANNER_URL = `attachment://${BANNER_NOME}`;

function arquivoBanner() {
  return { attachment: Buffer.from(BANNER_BASE64, 'base64'), name: BANNER_NOME };
}

// Arte CENTRAL CARMESIM do log de entrada nas frotas, no estilo do log
// do bot antigo com a nossa identidade (foto original do VØID, embutida
// em src/assets/central-log.js). Imagem grande do embed de registro, via
// attachment://.
const CENTRAL_LOG_NOME = 'central-carmesim-log.jpg';
const CENTRAL_LOG_URL = `attachment://${CENTRAL_LOG_NOME}`;

function arquivoCentralLog() {
  return { attachment: Buffer.from(CENTRAL_LOG_BASE64, 'base64'), name: CENTRAL_LOG_NOME };
}

// Autoridade = dono do servidor OU cargo Developer. Aceita member do
// discord.js e objetos simples (testes): { id, guild: { ownerId }, roles }.
function isAuthority(member, config) {
  if (!member) return false;
  const ownerId = member.guild && member.guild.ownerId;
  if (ownerId && member.id === ownerId) return true;
  const roleId = config && config.developerRoleId;
  if (!roleId || !member.roles) return false;
  const cache = member.roles.cache || member.roles;
  if (cache && typeof cache.has === 'function') return cache.has(roleId);
  if (Array.isArray(cache)) {
    return cache.some((r) => r === roleId || (r && r.id === roleId));
  }
  return false;
}

// Como o Igris trata quem chamou: autoridades são "meu senhor".
function tratamento(member, config) {
  return isAuthority(member, config) ? 'meu senhor' : null;
}

module.exports = {
  FRASE, COR, COR_DOURADO, COR_CARMESIM, COR_PRETO, RODAPE,
  BANNER_NOME, BANNER_URL, arquivoBanner,
  CENTRAL_LOG_NOME, CENTRAL_LOG_URL, arquivoCentralLog,
  isAuthority, tratamento,
};
