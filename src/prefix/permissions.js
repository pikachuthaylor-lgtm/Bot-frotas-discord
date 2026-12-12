'use strict';

// Segurança para servidor de terceiros: o Igris NUNCA presume Administrador.
// Antes de qualquer ação administrativa, confere a permissão do próprio bot
// no canal. Sem permissão: erro formal, sem tentar e sem quebrar.
function permissoesDoBot(canal, guild) {
  try {
    const me = guild && guild.members && guild.members.me;
    if (!canal || typeof canal.permissionsFor !== 'function' || !me) return null;
    return canal.permissionsFor(me);
  } catch { return null; }
}

// Retorna { ok, faltando: [] }. Se não der para consultar (ex.: testes com
// objetos simples sem permissionsFor), assume ok — no Discord real a
// consulta sempre existe.
function botPode(canal, guild, necessarias) {
  const perms = permissoesDoBot(canal, guild);
  if (!perms || typeof perms.has !== 'function') return { ok: true, faltando: [] };
  const faltando = necessarias.filter((p) => {
    try { return !perms.has(p); } catch { return true; }
  });
  return { ok: faltando.length === 0, faltando };
}

const PERMS_ENVIAR_EMBED = ['ViewChannel', 'SendMessages', 'EmbedLinks'];

// Versão ESTRITA para ação destrutiva (ex.: apagar mensagens): se não der
// para confirmar a permissão do bot, recusa. Nunca apaga no escuro.
function botPodeEstrito(canal, guild, necessarias) {
  const perms = permissoesDoBot(canal, guild);
  if (!perms || typeof perms.has !== 'function') {
    return { ok: false, faltando: [...necessarias], desconhecido: true };
  }
  const faltando = necessarias.filter((p) => {
    try { return !perms.has(p); } catch { return true; }
  });
  return { ok: faltando.length === 0, faltando };
}

// Permissão de um membro (quem chamou). Aceita discord.js
// (member.permissions.has) e objetos simples de teste (array/Set/Map).
function membroPode(member, permissao) {
  if (!member) return false;
  const perms = member.permissions;
  if (!perms) return false;
  try {
    if (typeof perms.has === 'function') return Boolean(perms.has(permissao));
  } catch { return false; }
  if (Array.isArray(perms)) return perms.includes(permissao) || perms.includes('Administrator');
  return false;
}

const PERMS_APAGAR = ['ViewChannel', 'ReadMessageHistory', 'ManageMessages'];

// Neutraliza @everyone/@here para anúncio nunca pingar o servidor inteiro.
function neutralizarMencoes(texto) {
  return String(texto || '')
    .replace(/@everyone/gi, '@\u200beveryone')
    .replace(/@here/gi, '@\u200bhere');
}

module.exports = {
  botPode, botPodeEstrito, membroPode, permissoesDoBot,
  PERMS_ENVIAR_EMBED, PERMS_APAGAR, neutralizarMencoes,
};
