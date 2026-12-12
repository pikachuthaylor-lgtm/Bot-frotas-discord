'use strict';

const { Client, GatewayIntentBits, REST, Routes, Events } = require('discord.js');
const { loadConfig } = require('./config');
const { createStore } = require('./db');
const { commands } = require('./commands');
const { createHandlers } = require('./handlers');

async function main() {
  const config = loadConfig();
  if (!config.token) {
    console.error('❌ Falta a variável DISCORD_TOKEN. Cadastre o token do bot no Railway (ou no .env local) e tente de novo. Nunca cole o token no chat.');
    process.exit(1);
  }

  const store = createStore(process.env);
  await store.init();
  console.log(config.databaseUrl
    ? '🗄️ Banco: PostgreSQL (DATABASE_URL)'
    : '🗄️ Banco: arquivo JSON local (defina DATABASE_URL para usar PostgreSQL)');

  const client = new Client({ intents: [GatewayIntentBits.Guilds] });
  const handlers = createHandlers({ store, config });

  client.once(Events.ClientReady, async (c) => {
    console.log(`🖤 Igris online como ${c.user.tag}`);
    try {
      const rest = new REST({ version: '10' }).setToken(config.token);
      const clientId = config.clientId || c.user.id;
      const rota = config.guildId
        ? Routes.applicationGuildCommands(clientId, config.guildId)
        : Routes.applicationCommands(clientId);
      await rest.put(rota, { body: commands });
      console.log(config.guildId
        ? `✅ Slash commands registrados no servidor ${config.guildId}`
        : '✅ Slash commands registrados globalmente (pode levar até 1h para aparecer)');
    } catch (err) {
      console.error('❌ Erro ao registrar slash commands:', err.message);
    }
  });

  client.on(Events.InteractionCreate, async (interaction) => {
    try {
      await handlers.handleInteraction(interaction);
    } catch (err) {
      console.error('Erro numa interação:', err);
      const payload = { content: 'Algo deu errado nas sombras. Tente de novo.', ephemeral: true };
      try {
        if (interaction.deferred || interaction.replied) await interaction.followUp(payload);
        else if (interaction.isRepliable()) await interaction.reply(payload);
      } catch { /* interação já expirou */ }
    }
  });

  await client.login(config.token);
}

if (require.main === module) {
  main().catch((err) => {
    console.error('❌ O Igris não conseguiu iniciar:', err.message);
    process.exit(1);
  });
}

module.exports = { main };
