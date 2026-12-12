'use strict';

// Raridades aprovadas pelo VØID. `chance` em porcentagem; a soma é 100.
const RARITIES = [
  { id: 'comum', nome: 'Comum', chance: 55, cor: 0x8b8fa3, emoji: '⚪', multiplicador: 1 },
  { id: 'incomum', nome: 'Incomum', chance: 25, cor: 0x3ddc84, emoji: '🟢', multiplicador: 1.15 },
  { id: 'raro', nome: 'Raro', chance: 12, cor: 0x3fa7ff, emoji: '🔵', multiplicador: 1.35 },
  { id: 'epico', nome: 'Épico', chance: 5.5, cor: 0xa259ff, emoji: '🟣', multiplicador: 1.6 },
  { id: 'lendario', nome: 'Lendário', chance: 2, cor: 0xffb020, emoji: '🟡', multiplicador: 1.9 },
  { id: 'mitico', nome: 'Mítico', chance: 0.5, cor: 0xff3b6b, emoji: '🔴', multiplicador: 2.3 },
];

// Descrições originais, escritas para este bot.
const SPECIES = [
  {
    id: 'soldado', nome: 'Soldado das Sombras', raridade: 'comum',
    descricao: 'Um guerreiro silencioso que nunca recua. Simples, leal e sempre pronto.',
    stats: { hp: 62, atk: 14, def: 12, spd: 10 },
    golpes: [
      { nome: 'Corte Sombrio', poder: 40, precisao: 95 },
      { nome: 'Investida', poder: 55, precisao: 85 },
    ],
  },
  {
    id: 'lobo', nome: 'Lobo das Sombras', raridade: 'comum',
    descricao: 'Olhos roxos na escuridão e presas rápidas. Adora correr ao seu lado.',
    stats: { hp: 54, atk: 16, def: 9, spd: 18 },
    golpes: [
      { nome: 'Mordida Feroz', poder: 45, precisao: 90 },
      { nome: 'Uivo Sombrio', poder: 35, precisao: 100 },
      { nome: 'Garra Veloz', poder: 60, precisao: 80 },
    ],
  },
  {
    id: 'cavaleiro', nome: 'Cavaleiro das Sombras', raridade: 'incomum',
    descricao: 'Armadura negra e postura nobre. Defende o dono como um escudo vivo.',
    stats: { hp: 78, atk: 18, def: 20, spd: 9 },
    golpes: [
      { nome: 'Lâmina do Juramento', poder: 55, precisao: 90 },
      { nome: 'Postura de Ferro', poder: 30, precisao: 100 },
      { nome: 'Golpe Pesado', poder: 75, precisao: 75 },
    ],
  },
  {
    id: 'arqueiro', nome: 'Arqueiro das Sombras', raridade: 'incomum',
    descricao: 'Nunca erra o alvo que escolhe. Prefere vencer de longe, sem ser visto.',
    stats: { hp: 56, atk: 22, def: 10, spd: 20 },
    golpes: [
      { nome: 'Flecha Negra', poder: 50, precisao: 95 },
      { nome: 'Chuva de Flechas', poder: 65, precisao: 80 },
      { nome: 'Tiro Preciso', poder: 80, precisao: 70 },
    ],
  },
  {
    id: 'tank', nome: 'Tank', raridade: 'raro',
    descricao: 'Um urso colossal feito de sombra. Carinhoso com o dono, terrível com o resto.',
    stats: { hp: 115, atk: 24, def: 22, spd: 8 },
    golpes: [
      { nome: 'Patada Brutal', poder: 65, precisao: 85 },
      { nome: 'Rugido', poder: 40, precisao: 95 },
      { nome: 'Abraço de Urso', poder: 85, precisao: 70 },
    ],
  },
  {
    id: 'tusk', nome: 'Tusk', raridade: 'raro',
    descricao: 'Um xamã antigo que canaliza magia sombria. Fala pouco, acerta muito.',
    stats: { hp: 72, atk: 30, def: 14, spd: 12 },
    golpes: [
      { nome: 'Chama Sombria', poder: 60, precisao: 90 },
      { nome: 'Maldição', poder: 45, precisao: 95 },
      { nome: 'Explosão Arcana', poder: 90, precisao: 65 },
    ],
  },
  {
    id: 'igris', nome: 'Igris', raridade: 'epico',
    descricao: 'O cavaleiro carmesim das sombras. Elegante, letal e absolutamente leal.',
    stats: { hp: 95, atk: 34, def: 26, spd: 24 },
    golpes: [
      { nome: 'Corte Carmesim', poder: 70, precisao: 90 },
      { nome: 'Dança das Lâminas', poder: 60, precisao: 95 },
      { nome: 'Execução', poder: 100, precisao: 65 },
      { nome: 'Aura do Cavaleiro', poder: 40, precisao: 100 },
    ],
  },
  {
    id: 'kaisel', nome: 'Kaisel', raridade: 'epico',
    descricao: 'Uma wyvern das sombras que corta o céu. Rápida demais para ser seguida.',
    stats: { hp: 88, atk: 32, def: 18, spd: 34 },
    golpes: [
      { nome: 'Mergulho Fatal', poder: 75, precisao: 85 },
      { nome: 'Sopro Sombrio', poder: 65, precisao: 90 },
      { nome: 'Garras do Céu', poder: 55, precisao: 95 },
    ],
  },
  {
    id: 'beru', nome: 'Beru', raridade: 'lendario',
    descricao: 'O rei formiga renascido em sombra. Orgulhoso, faminto e assustadoramente forte.',
    stats: { hp: 110, atk: 44, def: 30, spd: 32 },
    golpes: [
      { nome: 'Garra do Rei', poder: 80, precisao: 90 },
      { nome: 'Devorar', poder: 70, precisao: 85 },
      { nome: 'Fúria da Colmeia', poder: 95, precisao: 75 },
      { nome: 'Instinto Predador', poder: 50, precisao: 100 },
    ],
  },
  {
    id: 'bellion', nome: 'Bellion', raridade: 'mitico',
    descricao: 'O marechal supremo do exército das sombras. Quem invoca Bellion, muda de patamar.',
    stats: { hp: 140, atk: 52, def: 40, spd: 36 },
    golpes: [
      { nome: 'Lâmina do Marechal', poder: 90, precisao: 90 },
      { nome: 'Comando Supremo', poder: 60, precisao: 100 },
      { nome: 'Julgamento Final', poder: 120, precisao: 60 },
      { nome: 'Voo Sombrio', poder: 75, precisao: 95 },
    ],
  },
];

const rarityById = (id) => RARITIES.find((r) => r.id === id);
const speciesById = (id) => SPECIES.find((s) => s.id === id);
const speciesByRarity = (raridade) => SPECIES.filter((s) => s.raridade === raridade);

module.exports = { RARITIES, SPECIES, rarityById, speciesById, speciesByRarity };
