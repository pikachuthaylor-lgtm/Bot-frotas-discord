'use strict';

const { RARITIES, speciesByRarity, speciesById, rarityById } = require('./data/species');

const clamp = (v, min = 0, max = 100) => Math.min(max, Math.max(min, v));

// ---------- Invocação ----------
function rollRarity(rng = Math.random) {
  const roll = rng() * 100;
  let acumulado = 0;
  for (const raridade of RARITIES) {
    acumulado += raridade.chance;
    if (roll < acumulado) return raridade;
  }
  return RARITIES[RARITIES.length - 1];
}

function rollSpecies(rng = Math.random) {
  const raridade = rollRarity(rng);
  const opcoes = speciesByRarity(raridade.id);
  const especie = opcoes[Math.floor(rng() * opcoes.length)] || opcoes[0];
  return { raridade, especie };
}

// ---------- Nível, XP e rank ----------
const MAX_LEVEL = 100;
// XP total necessário para chegar ao nível N: 50 * (N-1)^2
const xpForLevel = (level) => 50 * (level - 1) ** 2;

function levelFromXp(xp) {
  const nivel = Math.floor(Math.sqrt(Math.max(0, xp) / 50)) + 1;
  return Math.min(MAX_LEVEL, nivel);
}

function xpProgress(xp) {
  const nivel = levelFromXp(xp);
  if (nivel >= MAX_LEVEL) return { nivel, atual: 0, necessario: 0 };
  return { nivel, atual: xp - xpForLevel(nivel), necessario: xpForLevel(nivel + 1) - xpForLevel(nivel) };
}

function rankForLevel(nivel) {
  if (nivel >= 80) return 'S';
  if (nivel >= 60) return 'A';
  if (nivel >= 45) return 'B';
  if (nivel >= 30) return 'C';
  if (nivel >= 15) return 'D';
  return 'E';
}

// ---------- Stats ----------
function calcStats(especie, nivel) {
  const raridade = rarityById(especie.raridade);
  const mult = raridade ? raridade.multiplicador : 1;
  const crescimento = 1 + (nivel - 1) * 0.07;
  const calc = (base) => Math.round(base * mult * crescimento);
  return {
    hp: calc(especie.stats.hp),
    atk: calc(especie.stats.atk),
    def: calc(especie.stats.def),
    spd: calc(especie.stats.spd),
  };
}

// ---------- Decaimento de status (por timestamp, sem cron) ----------
const DECAY_PER_HOUR = { fome: 4, energia: 3, felicidade: 2 };

function applyDecay(pet, agora = Date.now()) {
  const ultimo = pet.last_decay_at || pet.created_at || agora;
  const horas = Math.max(0, (agora - ultimo) / 3600000);
  if (horas === 0) return { ...pet };
  return {
    ...pet,
    fome: clamp(pet.fome - DECAY_PER_HOUR.fome * horas),
    energia: clamp(pet.energia - DECAY_PER_HOUR.energia * horas),
    felicidade: clamp(pet.felicidade - DECAY_PER_HOUR.felicidade * horas),
    last_decay_at: agora,
  };
}

// ---------- Cuidados ----------
const CARE_ACTIONS = {
  alimentar: {
    nome: 'Alimentar', emoji: '🍖', cooldownMs: 30 * 60000,
    efeitos: { fome: 35, felicidade: 5 }, xp: 6, moedas: 3,
    mensagem: 'comeu com vontade e abanou a sombra de satisfação.',
  },
  treinar: {
    nome: 'Treinar', emoji: '⚔️', cooldownMs: 60 * 60000,
    efeitos: { energia: -20, fome: -15, felicidade: 2 }, xp: 20, moedas: 5,
    requer: { energia: 20, fome: 10 },
    mensagem: 'treinou pesado e ficou mais forte.',
  },
  descansar: {
    nome: 'Descansar', emoji: '💤', cooldownMs: 60 * 60000,
    efeitos: { energia: 40, felicidade: 3 }, xp: 4, moedas: 2,
    mensagem: 'descansou nas sombras e recuperou as forças.',
  },
  brincar: {
    nome: 'Brincar', emoji: '🎾', cooldownMs: 30 * 60000,
    efeitos: { felicidade: 25, energia: -10, fome: -5 }, xp: 8, moedas: 3,
    mensagem: 'brincou feliz ao seu lado.',
  },
};

const DAILY_COIN_CAP = 50;

function cooldownRestante(pet, acaoId, agora = Date.now()) {
  const acao = CARE_ACTIONS[acaoId];
  if (!acao) return 0;
  const ultimo = (pet.cooldowns || {})[acaoId] || 0;
  return Math.max(0, ultimo + acao.cooldownMs - agora);
}

// Aplica um cuidado a um pet já com decay aplicado. Não muta o original.
// Retorna { ok, motivo?, pet, xpGanho, moedasGanhas, subiuNivel }
function applyCare(pet, acaoId, agora = Date.now()) {
  const acao = CARE_ACTIONS[acaoId];
  if (!acao) return { ok: false, motivo: 'acao_invalida' };

  const restante = cooldownRestante(pet, acaoId, agora);
  if (restante > 0) return { ok: false, motivo: 'cooldown', restanteMs: restante };

  if (acao.requer) {
    for (const [status, minimo] of Object.entries(acao.requer)) {
      if (pet[status] < minimo) return { ok: false, motivo: 'status_baixo', status };
    }
  }

  const nivelAntes = levelFromXp(pet.xp);
  // Sombra negligenciada aprende metade; nunca morre.
  const negligenciada = pet.fome <= 0 || pet.energia <= 0 || pet.felicidade <= 0;
  const xpGanho = negligenciada ? Math.ceil(acao.xp / 2) : acao.xp;

  const novo = { ...pet, cooldowns: { ...(pet.cooldowns || {}), [acaoId]: agora } };
  for (const [status, delta] of Object.entries(acao.efeitos)) {
    novo[status] = clamp(pet[status] + delta);
  }
  novo.xp = pet.xp + xpGanho;
  novo.last_decay_at = agora;

  return {
    ok: true,
    pet: novo,
    xpGanho,
    moedas: acao.moedas,
    negligenciada,
    subiuNivel: levelFromXp(novo.xp) > nivelAntes,
    nivel: levelFromXp(novo.xp),
  };
}

// Moedas de cuidado com teto diário (anti-farm). `usuario` tem coins_today/coins_date.
function careCoins(usuario, valor, agora = Date.now()) {
  const hoje = new Date(agora).toISOString().slice(0, 10);
  const ganhoHoje = usuario.coins_date === hoje ? usuario.coins_today || 0 : 0;
  const permitido = Math.max(0, Math.min(valor, DAILY_COIN_CAP - ganhoHoje));
  return {
    ganho: permitido,
    usuario: {
      ...usuario,
      coins: (usuario.coins || 0) + permitido,
      coins_today: ganhoHoje + permitido,
      coins_date: hoje,
    },
  };
}

function novoPet(guildId, userId, especie, agora = Date.now()) {
  return {
    guild_id: guildId,
    user_id: userId,
    species_id: especie.id,
    xp: 0,
    fome: 80,
    energia: 80,
    felicidade: 80,
    cooldowns: {},
    created_at: agora,
    last_decay_at: agora,
  };
}

function barra(valor, tamanho = 10) {
  const cheio = Math.round((clamp(valor) / 100) * tamanho);
  return '█'.repeat(cheio) + '░'.repeat(tamanho - cheio);
}

module.exports = {
  clamp, rollRarity, rollSpecies, MAX_LEVEL, xpForLevel, levelFromXp, xpProgress,
  rankForLevel, calcStats, DECAY_PER_HOUR, applyDecay, CARE_ACTIONS, DAILY_COIN_CAP,
  cooldownRestante, applyCare, careCoins, novoPet, barra, speciesById,
};
