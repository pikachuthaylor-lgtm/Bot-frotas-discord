'use strict';

// Identidade do Igris: personalidade formal e leal, visual carmesim/preto.
const FRASE = 'Às suas ordens, meu senhor. Sua vontade é minha prioridade.';
const COR = 0x8b0000;
const COR_PRETO = 0x0a0a0a;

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

module.exports = { FRASE, COR, COR_PRETO, isAuthority, tratamento };
