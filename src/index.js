'use strict';

const { Client, REST, Routes, Events } = require('discord.js');
const { loadConfig } = require('./config');
const { createStore } = require('./db');
const { commands } = require('./commands');
const { createHandlers } = require('./handlers');
const { createPrefixHandler } = require('./prefix/handler');
const { loginComFallback } = require('./intents');
const { createCooldowns } = require('./fun/cooldown');
const { createPendentesApagar } = require('./moderation/apagar');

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

  // Cooldowns e confirmações de moderação compartilhados entre slash e o
  // prefixo legado (desligado por padrão): o mesmo usuário não fura o
  // cooldown alternando o caminho, e o botão de confirmação do /apagar é
  // tratado pelo handler de interações.
  const cooldowns = createCooldowns();
  const pendentesApagar = createPendentesApagar();
  const handlers = createHandlers({ store, config, cooldowns, pendentesApagar });
  const prefixo = createPrefixHandler({ store, config, cooldowns, pendentesApagar });

  function criarClient(intents) {
    const client = new Client({ intents });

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

    // Slash-only por padrão: sem listener de mensagens, o Igris nem lê o
    // conteúdo do chat. O prefixo legado só escuta com PREFIX_ENABLED=true.
    if (config.prefixEnabled) {
      client.on(Events.MessageCreate, async (message) => {
        try {
          await prefixo.handleMessage(message);
        } catch (err) {
          console.error('Erro num comando de prefixo:', err);
        }
      });
    }

    return client;
  }

  const { fallback } = await loginComFallback(criarClient, config.token, console, {
    prefixEnabled: config.prefixEnabled,
  });
  if (fallback) {
    console.log('ℹ️ Modo reduzido: slash commands ativos (só Guilds).');
  } else if (config.prefixEnabled) {
    console.log(`✅ Intents completas ativas: slash commands e prefixo legado ${config.prefixo} habilitados.`);
  } else {
    console.log('✅ Slash commands ativos (todos os comandos com /; prefixo desligado).');
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error('❌ O Igris não conseguiu iniciar:', err.message);
    process.exit(1);
  });
}

module.exports = { main };
