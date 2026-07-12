import "dotenv/config";
import {
  Client,
  Collection,
  GatewayIntentBits,
  Partials,
  Events,
} from "discord.js";
import { readdirSync } from "fs";
import { fileURLToPath, pathToFileURL } from "url";
import path from "path";

import { config } from "../config.js";
import { getUser, saveUser, getSettings } from "./db.js";
import { addXp } from "./xp.js";
import { applyLevelRoles } from "./roles.js";
import { handleVoiceUpdate } from "./voiceTracker.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildVoiceStates,
  ],
  partials: [Partials.Channel],
});

// --- ładowanie komend ---
client.commands = new Collection();
const cmdDir = path.join(__dirname, "commands");
for (const file of readdirSync(cmdDir).filter((f) => f.endsWith(".js"))) {
  const mod = await import(pathToFileURL(path.join(cmdDir, file)).href);
  client.commands.set(mod.default.data.name, mod.default);
}

client.once(Events.ClientReady, (c) => {
  console.log(`✅ Zalogowano jako ${c.user.tag}`);
});

// --- XP za wiadomości ---
client.on(Events.MessageCreate, async (message) => {
  if (!message.inGuild() || message.author.bot) return;
  if (config.ignoredChannels.includes(message.channelId)) return;
  if (message.member?.roles.cache.some((r) => config.ignoredRoles.includes(r.id))) return;

  const u = getUser(message.guild.id, message.author.id);
  const now = Date.now();
  if (now - u.last_message_ts < config.messageCooldownSeconds * 1000) return;

  u.last_message_ts = now;
  saveUser(u);

  const res = addXp(message.guild.id, message.author.id, config.xpPerMessage);
  if (res.leveledUp && message.member) {
    await applyLevelRoles(message.member, res.newLevel).catch(() => {});
    announceLevelUp(message, res.newLevel);
  }
});

function announceLevelUp(message, level) {
  const settings = getSettings(message.guild.id);
  if (!settings.announce_level_up) return;
  const target = settings.level_up_channel
    ? message.guild.channels.cache.get(settings.level_up_channel)
    : message.channel;
  if (target?.isTextBased()) {
    target.send(`🎉 ${message.author} awansował na **poziom ${level}**!`).catch(() => {});
  }
}

// --- XP za vc ---
client.on(Events.VoiceStateUpdate, (oldS, newS) => {
  handleVoiceUpdate(oldS, newS);
});

// --- obsługa slash commandów ---
client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  const cmd = client.commands.get(interaction.commandName);
  if (!cmd) return;
  try {
    await cmd.execute(interaction);
  } catch (err) {
    console.error(err);
    const reply = { content: "❌ Coś poszło nie tak.", ephemeral: true };
    if (interaction.deferred || interaction.replied)
      interaction.followUp(reply).catch(() => {});
    else interaction.reply(reply).catch(() => {});
  }
});

client.login(process.env.DISCORD_TOKEN);
