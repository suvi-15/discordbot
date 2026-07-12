require("dotenv").config();

const fs = require("node:fs");
const path = require("node:path");
const {
  Client,
  Collection,
  GatewayIntentBits,
  REST,
  Routes,
} = require("discord.js");
const { setupTempVc } = require("./features/temp-vc");
const { setupTickets } = require("./features/ticket");
const { setupXp } = require("./features/xp");
const { setupMusic } = require("./features/music/musicManager");
const { handleMusicController } = require("./features/music/musicController");
const { setupAutoRole } = require("./features/moderation/systems/autoRoleSystem");
const {
  getDueReminders,
  markReminderSent,
} = require("./utils/reminders");
const { logError } = require("./utils/logger");
const StickyMessageSystem = require("./features/moderation/systems/stickyMessageSystem");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildPresences,
    GatewayIntentBits.GuildVoiceStates,
  ],
});

client.commands = new Collection();
client.prefixCommands = new Collection();

const prefix = process.env.COMMAND_PREFIX || "!";

function loadCommandFiles(baseDir) {
  if (!fs.existsSync(baseDir)) {
    return [];
  }

  const commandFiles = [];
  const categories = fs.readdirSync(baseDir, { withFileTypes: true });

  for (const entry of categories) {
    const fullPath = path.join(baseDir, entry.name);
    if (entry.isDirectory()) {
      const files = fs
        .readdirSync(fullPath)
        .filter((file) => file.endsWith(".js"))
        .map((file) => path.join(fullPath, file));
      commandFiles.push(...files);
    } else if (entry.isFile() && entry.name.endsWith(".js")) {
      commandFiles.push(fullPath);
    }
  }

  return commandFiles;
}

function loadSlashCommands() {
  const commandsPath = path.join(__dirname, "commands", "slash");
  const commandFiles = loadCommandFiles(commandsPath);
  const commandData = [];

  for (const file of commandFiles) {
    const command = require(file);
    if (!command?.data || !command?.execute) {
      console.warn(`Skipped invalid slash command: ${file}`);
      continue;
    }

    client.commands.set(command.data.name, command);
    commandData.push(command.data.toJSON());
  }

  // Setup Music Feature
  setupMusic(client);

  return commandData;
}

function loadPrefixCommands() {
  const commandsPath = path.join(__dirname, "commands", "prefix");
  const commandFiles = loadCommandFiles(commandsPath);

  for (const file of commandFiles) {
    const command = require(file);
    if (!command?.name || !command?.execute) {
      console.warn(`Skipped invalid prefix command: ${file}`);
      continue;
    }

    client.prefixCommands.set(command.name, command);
  }
}

async function registerSlashCommands(commandData) {
  const token = process.env.DISCORD_TOKEN;
  const clientId = process.env.CLIENT_ID;
  const guildId = process.env.GUILD_ID;

  if (!token || !clientId) {
    console.warn("Missing DISCORD_TOKEN or CLIENT_ID; skipping slash registration.");
    return;
  }

  const rest = new REST({ version: "10" }).setToken(token);
  const route = guildId
    ? Routes.applicationGuildCommands(clientId, guildId)
    : Routes.applicationCommands(clientId);

  await rest.put(route, { body: commandData });
  console.log(
    guildId
      ? `Registered ${commandData.length} guild slash commands.`
      : `Registered ${commandData.length} global slash commands.`
  );
}

// Raw event for Lavalink
client.on("raw", (d) => {
  if (client.manager) {
    client.manager.updateVoiceState(d);
  }
});

client.once("ready", () => {
  console.log(`Logged in as ${client.user.tag}`);
  console.log(`Prefix commands: ${prefix}`);

  startReminderLoop(client);
});

setupTempVc(client);
setupTickets(client);
setupXp(client);
setupAutoRole(client);

client.on("interactionCreate", async (interaction) => {
  // Handle Autocomplete interactions
  if (interaction.isAutocomplete()) {
    const command = client.commands.get(interaction.commandName);
    if (!command) return;
    
    try {
      if (interaction.commandName === "play" && client.manager) {
        let player = client.manager.players.get(interaction.guild.id);
        
        // Sprawdź czy jakikolwiek node jest dostępny przed stworzeniem playera
        const hasConnectedNodes = client.manager.nodes.some(node => node.connected);
        
        if (!player && hasConnectedNodes) {
          let channel = interaction.member.voice.channel;
          if (channel) {
            player = client.createMusicPlayer(interaction.channel, channel);
            if (player.state !== "CONNECTED") player.connect();
          }
        }

        const query = interaction.options.getString("query", true);
        if (!query || query.trim() === "") return interaction.respond([]);

        // Jeśli nie mamy playera (np. brak node'ów), spróbuj szukać przez manager
        const searchTarget = player || (hasConnectedNodes ? client.manager : null);
        
        if (!searchTarget) return interaction.respond([]);

        const res = await searchTarget.search(query, interaction.user).catch(() => null);
        if (!res || !res.tracks || res.tracks.length === 0) return interaction.respond([]);

        const tracks = res.tracks.slice(0, 5).map(t => ({
          name: t.title,
          value: t.uri
        }));
        return interaction.respond(tracks).catch(() => {});
      }
    } catch (err) {
      console.error("Autocomplete error:", err);
      return interaction.respond([]).catch(() => {});
    }

    try {
      if (command.autocomplete) await command.autocomplete(interaction);
    } catch (error) {
      console.error(error);
    }
    return;
  }

  // Handle Button Interactions
  if (interaction.isButton()) {
    if (interaction.customId.startsWith("controller:")) {
      await handleMusicController(client, interaction);
    }
  }

  if (!interaction.isChatInputCommand()) return;

  const command = client.commands.get(interaction.commandName);
  if (!command) return;

  try {
    await command.execute(interaction);
  } catch (error) {
    console.error(error);
    logError(error, {
      type: "slash",
      command: interaction.commandName,
      userId: interaction.user?.id,
      guildId: interaction.guildId,
    });
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp({
        content: "There was an error while executing this command.",
        ephemeral: true,
      });
    } else {
      await interaction.reply({
        content: "There was an error while executing this command.",
        ephemeral: true,
      });
    }
  }
});

client.on("messageCreate", async (message) => {
  if (message.author.bot) return;

  // Handle sticky messages
  try {
    await StickyMessageSystem.handleMessage(message);
  } catch (error) {
    console.error("Sticky message handler error:", error);
    logError(error, {
      type: "sticky-message",
      channelId: message.channel?.id,
      guildId: message.guild?.id,
    });
  }

  if (!message.content.startsWith(prefix)) return;

  const args = message.content.slice(prefix.length).trim().split(/\s+/);
  const commandName = args.shift()?.toLowerCase();
  if (!commandName) return;

  const command = client.prefixCommands.get(commandName) || client.prefixCommands.find(cmd => cmd.aliases && cmd.aliases.includes(commandName));
  if (!command) return;

  try {
    await command.execute(message, args);
  } catch (error) {
    console.error(error);
    logError(error, {
      type: "prefix",
      command: commandName,
      userId: message.author?.id,
      guildId: message.guild?.id,
    });
    await message.reply("There was an error while executing this command.");
  }
});

let reminderLoopRunning = false;

function startReminderLoop(bot) {
  setInterval(async () => {
    if (reminderLoopRunning) return;
    reminderLoopRunning = true;

    try {
      const due = await getDueReminders(25);
      if (due.length === 0) return;

      const sentIds = [];
      for (const reminder of due) {
        try {
          const channel = await bot.channels.fetch(reminder.channel_id);
          if (channel && channel.isTextBased()) {
            const messageText = reminder.message || "Reminder";
            await channel.send(
              `<@${reminder.user_id}> reminder: ${messageText}`
            );
          }
          sentIds.push(reminder.id);
        } catch (error) {
          console.error("Failed to send reminder", error);
          logError(error, {
            type: "reminder-send",
            reminderId: reminder.id,
            channelId: reminder.channel_id,
            userId: reminder.user_id,
          });
        }
      }

      await markReminderSent(sentIds);
    } catch (error) {
      console.error("Reminder loop failed", error);
      logError(error, { type: "reminder-loop" });
    } finally {
      reminderLoopRunning = false;
    }
  }, 15000);
}

const token = process.env.DISCORD_TOKEN;
if (!token) {
  console.error("Missing DISCORD_TOKEN env var.");
  process.exit(1);
}

const slashCommandData = loadSlashCommands();
loadPrefixCommands();

registerSlashCommands(slashCommandData).catch((error) => {
  console.error("Failed to register slash commands.", error);
});

client.login(token);
