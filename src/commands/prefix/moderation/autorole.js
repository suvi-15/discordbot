const { EmbedBuilder } = require("discord.js");
const {
  getGuildConfig,
  setGuildConfig,
  clearGuildConfig,
  canBotAssignRole,
} = require("../../../features/moderation/systems/autoRoleSystem");
const { checkPermissions } = require("../../../features/moderation/utils/permissions");

module.exports = {
  name: "autorole",
  description: "Konfiguruje automatyczne nadawanie roli po wejściu na serwer",
  usage: "set <@rola|id> | clear | status",

  async execute(message, args) {
    const permCheck = checkPermissions(message.member, null, "autorole", ["Administrator"]);
    if (!permCheck.allowed) {
      return message.reply(permCheck.reason);
    }

    const subcommand = args[0]?.toLowerCase();

    if (!subcommand) {
      return message.reply(
        "❌ Użycie:\n`!autorole set <@rola|id>`\n`!autorole clear`\n`!autorole status`"
      );
    }

    if (subcommand === "set") {
      const role = message.mentions.roles.first() || message.guild.roles.cache.get(args[1]);
      if (!role) {
        return message.reply("❌ Podaj rolę do ustawienia.");
      }

      const canAssign = canBotAssignRole(message.guild, role);
      if (!canAssign.allowed) {
        return message.reply(canAssign.reason);
      }

      setGuildConfig(message.guild.id, { enabled: true, roleId: role.id });
      return message.reply(`✅ Auto-rola została ustawiona na: ${role}`);
    }

    if (subcommand === "clear" || subcommand === "off" || subcommand === "disable") {
      clearGuildConfig(message.guild.id);
      return message.reply("✅ Auto-rola została wyłączona.");
    }

    if (subcommand === "status") {
      const config = getGuildConfig(message.guild.id);
      const role = config.roleId ? message.guild.roles.cache.get(config.roleId) : null;

      const embed = new EmbedBuilder()
        .setColor(0x5865f2)
        .setTitle("🤖 Auto-rola")
        .addFields(
          { name: "Status", value: config.enabled && role ? "Włączona" : "Wyłączona", inline: true },
          { name: "Rola", value: role ? `${role}` : config.roleId ? `Usunięta rola \`${config.roleId}\`` : "Brak", inline: true }
        )
        .setTimestamp();

      return message.reply({ embeds: [embed] });
    }

    return message.reply(
      "❌ Użycie:\n`!autorole set <@rola|id>`\n`!autorole clear`\n`!autorole status`"
    );
  },
};