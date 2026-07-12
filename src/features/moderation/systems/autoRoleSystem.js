const fs = require("node:fs");
const path = require("node:path");
const { Events, PermissionFlagsBits } = require("discord.js");
const { logError } = require("../../../utils/logger");

const configPath = path.join(process.cwd(), "data", "autorole.json");

function loadConfig() {
  try {
    const raw = fs.readFileSync(configPath, "utf8");
    return JSON.parse(raw);
  } catch (error) {
    return {};
  }
}

function saveConfig(config) {
  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
}

function getGuildConfig(guildId) {
  const config = loadConfig();
  return config[guildId] || { enabled: false, roleId: null };
}

function setGuildConfig(guildId, guildConfig) {
  const config = loadConfig();
  config[guildId] = {
    enabled: Boolean(guildConfig.enabled),
    roleId: guildConfig.roleId || null,
  };
  saveConfig(config);
}

function clearGuildConfig(guildId) {
  const config = loadConfig();
  delete config[guildId];
  saveConfig(config);
}

function canBotAssignRole(guild, role) {
  const botMember = guild.members.me;
  if (!botMember) {
    return { allowed: false, reason: "❌ Nie można znaleźć bota na serwerze." };
  }

  if (!botMember.permissions.has(PermissionFlagsBits.ManageRoles)) {
    return { allowed: false, reason: "❌ Bot nie ma uprawnień: `ManageRoles`." };
  }

  if (!role) {
    return { allowed: false, reason: "❌ Nie znaleziono wskazanej roli." };
  }

  if (role.managed) {
    return { allowed: false, reason: "❌ Tę rolę zarządza integracja i nie można jej nadawać automatycznie." };
  }

  if (botMember.roles.highest.comparePositionTo(role) <= 0) {
    return { allowed: false, reason: "❌ Rola jest wyżej lub na równi z najwyższą rolą bota." };
  }

  return { allowed: true };
}

async function handleAutoRole(member) {
  const guildConfig = getGuildConfig(member.guild.id);
  if (!guildConfig.enabled || !guildConfig.roleId) {
    return false;
  }

  const role = member.guild.roles.cache.get(guildConfig.roleId) || await member.guild.roles.fetch(guildConfig.roleId).catch(() => null);
  const canAssign = canBotAssignRole(member.guild, role);
  if (!canAssign.allowed) {
    console.warn(`[AutoRole] ${member.guild.id}: ${canAssign.reason}`);
    return false;
  }

  if (member.roles.cache.has(role.id)) {
    return true;
  }

  await member.roles.add(role, "Automatyczna rola po wejściu na serwer");
  return true;
}

function setupAutoRole(client) {
  client.on(Events.GuildMemberAdd, async (member) => {
    try {
      await handleAutoRole(member);
    } catch (error) {
      console.error("Auto-role guildMemberAdd failed", error);
      logError(error, {
        type: "autorole",
        event: "guildMemberAdd",
        guildId: member.guild?.id,
        userId: member.id,
      });
    }
  });
}

module.exports = {
  setupAutoRole,
  loadConfig,
  saveConfig,
  getGuildConfig,
  setGuildConfig,
  clearGuildConfig,
  canBotAssignRole,
  handleAutoRole,
};