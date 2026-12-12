'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { JsonStore, PetJaExisteError } = require('../src/db');
const logic = require('../src/logic');
const { speciesById } = require('../src/data/species');

async function storeTemporaria(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'igris-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = new JsonStore(path.join(dir, 'local.json'));
  await store.init();
  return store;
}

test('uma sombra por usuário por servidor', async (t) => {
  const store = await storeTemporaria(t);
  const pet = logic.novoPet('g1', 'u1', speciesById('igris'));
  await store.createPet(pet);
  await assert.rejects(
    () => store.createPet(logic.novoPet('g1', 'u1', speciesById('beru'))),
    PetJaExisteError,
  );
  // Mesmo usuário em outro servidor pode ter outra sombra.
  await store.createPet(logic.novoPet('g2', 'u1', speciesById('beru')));
  assert.equal((await store.getPet('g1', 'u1')).species_id, 'igris');
});

test('saldo inicial, liberar e invocar de novo', async (t) => {
  const store = await storeTemporaria(t);
  const usuario = await store.getUser('g1', 'u1', 250);
  assert.equal(usuario.coins, 250);
  await store.createPet(logic.novoPet('g1', 'u1', speciesById('lobo')));
  assert.equal(await store.deletePet('g1', 'u1'), true);
  assert.equal(await store.getPet('g1', 'u1'), null);
  await store.createPet(logic.novoPet('g1', 'u1', speciesById('kaisel')));
  assert.equal((await store.getPet('g1', 'u1')).species_id, 'kaisel');
  // Moedas sobrevivem à troca de sombra.
  assert.equal((await store.getUser('g1', 'u1', 250)).coins, 250);
});

test('ranking ordena por XP e limita a 10', async (t) => {
  const store = await storeTemporaria(t);
  for (let i = 0; i < 12; i++) {
    const pet = logic.novoPet('g1', `u${i}`, speciesById('soldado'));
    pet.xp = i * 100;
    await store.createPet(pet);
  }
  await store.createPet(logic.novoPet('outro', 'u99', speciesById('bellion')));
  const top = await store.topPets('g1', 10);
  assert.equal(top.length, 10);
  assert.equal(top[0].user_id, 'u11');
  assert.equal(top[9].user_id, 'u2');
});
