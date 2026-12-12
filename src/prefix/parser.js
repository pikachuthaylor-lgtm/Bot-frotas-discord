'use strict';

// Parser de comandos de prefixo: "!comando args..." -> estrutura testável.
function normalizarNome(nome) {
  return String(nome || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function parseMessage(content, prefixo = '!') {
  if (typeof content !== 'string' || !prefixo || !content.startsWith(prefixo)) return null;
  const resto = content.slice(prefixo.length).trim();
  if (!resto) return null;
  const [bruto, ...args] = resto.split(/\s+/);
  const comando = normalizarNome(bruto);
  if (!comando) return null;
  const texto = resto.slice(bruto.length).trim();
  const userIds = [...content.matchAll(/<@!?(\d+)>/g)].map((m) => m[1]);
  const channelIds = [...content.matchAll(/<#(\d+)>/g)].map((m) => m[1]);
  const roleIds = [...content.matchAll(/<@&(\d+)>/g)].map((m) => m[1]);
  return { comando, args, texto, userIds, channelIds, roleIds };
}

// !anunciar [#canal|#nome-do-canal] texto...
// Retorna { channelId|null, channelName|null, texto }.
function parseAnuncio(texto) {
  const limpo = String(texto || '').trim();
  const mencao = limpo.match(/^<#(\d+)>\s+([\s\S]+)$/);
  if (mencao) return { channelId: mencao[1], channelName: null, texto: mencao[2].trim() };
  const nome = limpo.match(/^#([\p{L}\p{N}_-]+)\s+([\s\S]+)$/u);
  if (nome) return { channelId: null, channelName: nome[1].toLowerCase(), texto: nome[2].trim() };
  return { channelId: null, channelName: null, texto: limpo };
}

module.exports = { parseMessage, parseAnuncio, normalizarNome };
