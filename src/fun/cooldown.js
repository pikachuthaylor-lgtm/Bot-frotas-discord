'use strict';

// Cooldown simples em memória, compartilhado entre prefixo e slash para o
// mesmo usuário não floodar alternando os dois caminhos. Relógio injetável
// para teste. Não persiste: reiniciar o bot zera os cooldowns (aceitável
// para comandos de diversão).
function createCooldowns() {
  const ultimoUso = new Map();

  // Retorna { ok: true } e registra o uso, ou { ok: false, restanteMs }.
  function tentar(chave, cooldownMs, agora = Date.now()) {
    const anterior = ultimoUso.get(chave);
    if (anterior !== undefined && agora - anterior < cooldownMs) {
      return { ok: false, restanteMs: cooldownMs - (agora - anterior) };
    }
    ultimoUso.set(chave, agora);
    // Limpeza ocasional para o Map não crescer sem fim.
    if (ultimoUso.size > 5000) {
      for (const [k, v] of ultimoUso) {
        if (agora - v > 60 * 60 * 1000) ultimoUso.delete(k);
      }
    }
    return { ok: true, restanteMs: 0 };
  }

  return { tentar };
}

const COOLDOWNS_MS = {
  zoar: 10 * 1000,
  julgar: 10 * 1000,
  saudacao: 15 * 1000,
};

module.exports = { createCooldowns, COOLDOWNS_MS };
