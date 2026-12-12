'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const logic = require('../src/logic');
const { RARITIES, SPECIES, speciesById } = require('../src/data/species');

test('chances das raridades somam 100', () => {
  assert.equal(RARITIES.reduce((s, r) => s + r.chance, 0), 100);
});

test('toda raridade tem espécie e toda espécie tem 2-4 golpes', () => {
  for (const r of RARITIES) assert.ok(SPECIES.some((s) => s.raridade === r.id), r.id);
  for (const s of SPECIES) {
    assert.ok(s.golpes.length >= 2 && s.golpes.length <= 4, s.id);
    for (const g of s.golpes) {
      assert.ok(g.poder > 0 && g.precisao > 0 && g.precisao <= 100);
    }
  }
});

test('sorteio com RNG injetável respeita as faixas', () => {
  // roll = rng()*100: 0→comum, 0.56→incomum, 0.81→raro, 0.93→épico, 0.975→lendário, 0.999→mítico
  const casos = [[0, 'comum'], [0.549, 'comum'], [0.56, 'incomum'], [0.81, 'raro'],
    [0.93, 'epico'], [0.975, 'lendario'], [0.999, 'mitico']];
  for (const [valor, esperado] of casos) {
    assert.equal(logic.rollRarity(() => valor).id, esperado, `rng=${valor}`);
  }
});

test('distribuição aproximada em 100 mil invocações', () => {
  let seed = 42;
  const rng = () => { // mulberry32 determinístico
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const contagem = {};
  const total = 100000;
  for (let i = 0; i < total; i++) {
    const { raridade } = logic.rollSpecies(rng);
    contagem[raridade.id] = (contagem[raridade.id] || 0) + 1;
  }
  for (const r of RARITIES) {
    const pct = (contagem[r.id] / total) * 100;
    assert.ok(Math.abs(pct - r.chance) < 1, `${r.id}: ${pct.toFixed(2)}% vs ${r.chance}%`);
  }
});

test('nível, XP e rank', () => {
  assert.equal(logic.levelFromXp(0), 1);
  assert.equal(logic.levelFromXp(49), 1);
  assert.equal(logic.levelFromXp(50), 2);
  assert.equal(logic.xpForLevel(10), 4050);
  assert.equal(logic.levelFromXp(logic.xpForLevel(10)), 10);
  assert.equal(logic.rankForLevel(1), 'E');
  assert.equal(logic.rankForLevel(15), 'D');
  assert.equal(logic.rankForLevel(30), 'C');
  assert.equal(logic.rankForLevel(45), 'B');
  assert.equal(logic.rankForLevel(60), 'A');
  assert.equal(logic.rankForLevel(80), 'S');
});

test('stats crescem com nível e raridade', () => {
  const soldado = speciesById('soldado');
  const bellion = speciesById('bellion');
  const s1 = logic.calcStats(soldado, 1);
  const s10 = logic.calcStats(soldado, 10);
  assert.ok(s10.hp > s1.hp && s10.atk > s1.atk);
  assert.ok(logic.calcStats(bellion, 1).atk > s1.atk * 3);
});

test('decaimento por tempo, sem passar de zero', () => {
  const agora = 1_000_000_000_000;
  const pet = { fome: 80, energia: 80, felicidade: 80, created_at: agora, last_decay_at: agora };
  const depois = logic.applyDecay(pet, agora + 10 * 3600000); // 10h
  assert.equal(depois.fome, 40);
  assert.equal(depois.energia, 50);
  assert.equal(depois.felicidade, 60);
  const muitoDepois = logic.applyDecay(pet, agora + 1000 * 3600000);
  assert.equal(muitoDepois.fome, 0);
  assert.equal(muitoDepois.energia, 0);
  assert.equal(muitoDepois.felicidade, 0);
  assert.equal(pet.fome, 80, 'não muta o original');
});

test('cuidado aplica efeitos, XP e cooldown', () => {
  const agora = 1_000_000_000_000;
  const pet = logic.novoPet('g1', 'u1', speciesById('lobo'), agora);
  const r1 = logic.applyCare(pet, 'alimentar', agora);
  assert.equal(r1.ok, true);
  assert.equal(r1.pet.fome, 100); // 80+35, teto 100
  assert.equal(r1.xpGanho, 6);
  const r2 = logic.applyCare(r1.pet, 'alimentar', agora + 60000);
  assert.equal(r2.ok, false);
  assert.equal(r2.motivo, 'cooldown');
  assert.ok(r2.restanteMs > 0);
  const r3 = logic.applyCare(r1.pet, 'alimentar', agora + 31 * 60000);
  assert.equal(r3.ok, true);
});

test('treinar exige energia/fome e consome os dois', () => {
  const agora = Date.now();
  const pet = logic.novoPet('g1', 'u1', speciesById('tank'), agora);
  const r = logic.applyCare(pet, 'treinar', agora);
  assert.equal(r.ok, true);
  assert.equal(r.pet.energia, 60);
  assert.equal(r.pet.fome, 65);
  const cansado = { ...pet, energia: 5 };
  assert.equal(logic.applyCare(cansado, 'treinar', agora).motivo, 'status_baixo');
});

test('sombra negligenciada ganha metade do XP e nunca morre', () => {
  const agora = Date.now();
  const pet = { ...logic.novoPet('g1', 'u1', speciesById('soldado'), agora), fome: 0 };
  const r = logic.applyCare(pet, 'brincar', agora);
  assert.equal(r.ok, true);
  assert.equal(r.xpGanho, 4); // metade de 8
  assert.equal(r.negligenciada, true);
});

test('moedas de cuidado têm teto diário', () => {
  const agora = Date.UTC(2026, 11, 12, 12);
  let usuario = { coins: 250, coins_today: 48, coins_date: '2026-12-12' };
  let r = logic.careCoins(usuario, 5, agora);
  assert.equal(r.ganho, 2);
  usuario = r.usuario;
  r = logic.careCoins(usuario, 5, agora);
  assert.equal(r.ganho, 0);
  r = logic.careCoins(usuario, 5, agora + 24 * 3600000); // dia seguinte
  assert.equal(r.ganho, 5);
});
