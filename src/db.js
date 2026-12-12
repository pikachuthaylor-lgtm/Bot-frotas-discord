'use strict';

const fs = require('fs');
const path = require('path');

class PetJaExisteError extends Error {
  constructor() {
    super('Este usuário já tem uma sombra neste servidor.');
    this.code = 'PET_JA_EXISTE';
  }
}

// Interface comum:
//   init(), getUser(guildId,userId,initialCoins), saveUser(user),
//   getPet(guildId,userId), createPet(pet) [lança PetJaExisteError],
//   savePet(pet), deletePet(guildId,userId), topPets(guildId,limite)

class JsonStore {
  constructor(file = path.join(__dirname, '..', 'data', 'local.json')) {
    this.file = file;
    this.data = { users: {}, pets: {}, settings: {} };
  }

  async init() {
    try {
      this.data = JSON.parse(fs.readFileSync(this.file, 'utf8'));
    } catch {
      this.data = { users: {}, pets: {}, settings: {} };
    }
    this.data.users ||= {};
    this.data.pets ||= {};
    this.data.settings ||= {};
  }

  persist() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2));
    fs.renameSync(tmp, this.file);
  }

  chave(guildId, userId) { return `${guildId}:${userId}`; }

  async getUser(guildId, userId, initialCoins) {
    const chave = this.chave(guildId, userId);
    if (!this.data.users[chave]) {
      this.data.users[chave] = {
        guild_id: guildId, user_id: userId, coins: initialCoins, coins_today: 0, coins_date: null,
      };
      this.persist();
    }
    return { ...this.data.users[chave] };
  }

  async saveUser(user) {
    this.data.users[this.chave(user.guild_id, user.user_id)] = { ...user };
    this.persist();
    return { ...user };
  }

  async getPet(guildId, userId) {
    const pet = this.data.pets[this.chave(guildId, userId)];
    return pet ? { ...pet, cooldowns: { ...(pet.cooldowns || {}) } } : null;
  }

  async createPet(pet) {
    const chave = this.chave(pet.guild_id, pet.user_id);
    if (this.data.pets[chave]) throw new PetJaExisteError();
    this.data.pets[chave] = { ...pet };
    this.persist();
    return { ...pet };
  }

  async savePet(pet) {
    this.data.pets[this.chave(pet.guild_id, pet.user_id)] = { ...pet };
    this.persist();
    return { ...pet };
  }

  async deletePet(guildId, userId) {
    const chave = this.chave(guildId, userId);
    const existia = Boolean(this.data.pets[chave]);
    delete this.data.pets[chave];
    this.persist();
    return existia;
  }

  async getSetting(chave) {
    const valor = this.data.settings[chave];
    return valor === undefined ? null : valor;
  }

  async setSetting(chave, valor) {
    this.data.settings[chave] = valor;
    this.persist();
    return valor;
  }

  // Fase 5 (frotas) vai consultar a frota real aqui. Por enquanto: sem frota.
  async getFleet() { return null; }

  async topPets(guildId, limite = 10) {
    return Object.values(this.data.pets)
      .filter((p) => p.guild_id === guildId)
      .sort((a, b) => b.xp - a.xp || a.created_at - b.created_at)
      .slice(0, limite)
      .map((p) => ({ ...p }));
  }
}

class PgStore {
  constructor(connectionString) {
    const { Pool } = require('pg');
    this.pool = new Pool({
      connectionString,
      ssl: /railway|rlwy\.net/.test(connectionString) ? { rejectUnauthorized: false } : undefined,
    });
  }

  async init() {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS igris_users (
        guild_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        coins INTEGER NOT NULL DEFAULT 0,
        coins_today INTEGER NOT NULL DEFAULT 0,
        coins_date TEXT,
        PRIMARY KEY (guild_id, user_id)
      );
      CREATE TABLE IF NOT EXISTS igris_pets (
        guild_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        species_id TEXT NOT NULL,
        xp INTEGER NOT NULL DEFAULT 0,
        fome DOUBLE PRECISION NOT NULL DEFAULT 80,
        energia DOUBLE PRECISION NOT NULL DEFAULT 80,
        felicidade DOUBLE PRECISION NOT NULL DEFAULT 80,
        cooldowns JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at BIGINT NOT NULL,
        last_decay_at BIGINT NOT NULL,
        PRIMARY KEY (guild_id, user_id)
      );
      CREATE TABLE IF NOT EXISTS igris_settings (
        chave TEXT PRIMARY KEY,
        valor TEXT NOT NULL
      );
    `);
  }

  mapPet(row) {
    if (!row) return null;
    return {
      ...row,
      xp: Number(row.xp),
      fome: Number(row.fome), energia: Number(row.energia), felicidade: Number(row.felicidade),
      created_at: Number(row.created_at), last_decay_at: Number(row.last_decay_at),
      cooldowns: row.cooldowns || {},
    };
  }

  async getUser(guildId, userId, initialCoins) {
    const { rows } = await this.pool.query(
      `INSERT INTO igris_users (guild_id, user_id, coins) VALUES ($1,$2,$3)
       ON CONFLICT (guild_id, user_id) DO UPDATE SET guild_id = EXCLUDED.guild_id
       RETURNING *`,
      [guildId, userId, initialCoins],
    );
    const u = rows[0];
    return { ...u, coins: Number(u.coins), coins_today: Number(u.coins_today) };
  }

  async saveUser(user) {
    await this.pool.query(
      `UPDATE igris_users SET coins=$3, coins_today=$4, coins_date=$5
       WHERE guild_id=$1 AND user_id=$2`,
      [user.guild_id, user.user_id, user.coins, user.coins_today || 0, user.coins_date || null],
    );
    return { ...user };
  }

  async getPet(guildId, userId) {
    const { rows } = await this.pool.query(
      'SELECT * FROM igris_pets WHERE guild_id=$1 AND user_id=$2', [guildId, userId],
    );
    return this.mapPet(rows[0]);
  }

  async createPet(pet) {
    try {
      await this.pool.query(
        `INSERT INTO igris_pets (guild_id,user_id,species_id,xp,fome,energia,felicidade,cooldowns,created_at,last_decay_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [pet.guild_id, pet.user_id, pet.species_id, pet.xp, pet.fome, pet.energia,
          pet.felicidade, JSON.stringify(pet.cooldowns || {}), pet.created_at, pet.last_decay_at],
      );
    } catch (err) {
      if (err.code === '23505') throw new PetJaExisteError();
      throw err;
    }
    return { ...pet };
  }

  async savePet(pet) {
    await this.pool.query(
      `UPDATE igris_pets SET species_id=$3, xp=$4, fome=$5, energia=$6, felicidade=$7,
         cooldowns=$8, last_decay_at=$9
       WHERE guild_id=$1 AND user_id=$2`,
      [pet.guild_id, pet.user_id, pet.species_id, pet.xp, pet.fome, pet.energia,
        pet.felicidade, JSON.stringify(pet.cooldowns || {}), pet.last_decay_at],
    );
    return { ...pet };
  }

  async deletePet(guildId, userId) {
    const res = await this.pool.query(
      'DELETE FROM igris_pets WHERE guild_id=$1 AND user_id=$2', [guildId, userId],
    );
    return res.rowCount > 0;
  }

  async getSetting(chave) {
    const { rows } = await this.pool.query(
      'SELECT valor FROM igris_settings WHERE chave=$1', [chave],
    );
    return rows[0] ? rows[0].valor : null;
  }

  async setSetting(chave, valor) {
    await this.pool.query(
      `INSERT INTO igris_settings (chave, valor) VALUES ($1,$2)
       ON CONFLICT (chave) DO UPDATE SET valor = EXCLUDED.valor`,
      [chave, String(valor)],
    );
    return valor;
  }

  // Fase 5 (frotas) vai consultar a frota real aqui. Por enquanto: sem frota.
  async getFleet() { return null; }

  async topPets(guildId, limite = 10) {
    const { rows } = await this.pool.query(
      `SELECT * FROM igris_pets WHERE guild_id=$1
       ORDER BY xp DESC, created_at ASC LIMIT $2`,
      [guildId, limite],
    );
    return rows.map((r) => this.mapPet(r));
  }
}

function createStore(env = process.env) {
  if (env.DATABASE_URL) return new PgStore(env.DATABASE_URL);
  return new JsonStore(env.IGRIS_DATA_FILE || undefined);
}

module.exports = { JsonStore, PgStore, PetJaExisteError, createStore };
