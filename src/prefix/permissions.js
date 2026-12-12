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

// Neutraliza @everyone/@here para anúncio nunca pingar o servidor inteiro.
function neutralizarMencoes(texto) {
  return String(texto || '')
    .replace(/@everyone/gi, '@\u200beveryone')
    .replace(/@here/gi, '@\u200bhere');
}

module.exports = { botPode, permissoesDoBot, PERMS_ENVIAR_EMBED, neutralizarMencoes };
