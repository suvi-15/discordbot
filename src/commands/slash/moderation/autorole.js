const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");
const {
  getGuildConfig,
  setGuildConfig,
  clearGuildConfig,
  canBotAssignRole,
} = require("../../../features/moderation/systems/autoRoleSystem");
const { checkPermissions } = require("../../../features/moderation/utils/permissions");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("autorole")
    .setDescription("Konfiguruje automatyczne nadawanie roli po wejściu na serwer")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand((sub) =>
      sub
        .setName("set")
        .setDescription("Ustaw rolę nadawaną nowym użytkownikom")
        .addRoleOption((option) =>
          option.setName("rola").setDescription("Rola do nadawania").setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName("clear")
        .setDescription("Wyłącz automatyczne nadawanie roli")
    )
    .addSubcommand((sub) =>
      sub
        .setName("status")
        .setDescription("Pokaż aktualną konfigurację auto-roli")
    ),

  async execute(interaction) {
    const permCheck = checkPermissions(interaction.member, null, "autorole", ["Administrator"]);
    if (!permCheck.allowed) {
      return interaction.reply({ content: permCheck.reason, ephemeral: true });
    }

    const subcommand = interaction.options.getSubcommand();
    const guild = interaction.guild;

    if (subcommand === "set") {
      const role = interaction.options.getRole("rola");
      const canAssign = canBotAssignRole(guild, role);
      if (!canAssign.allowed) {
        return interaction.reply({ content: canAssign.reason, ephemeral: true });
      }

      setGuildConfig(guild.id, { enabled: true, roleId: role.id });
      return interaction.reply({
        content: `✅ Auto-rola została ustawiona na: ${role}`,
        ephemeral: true,
      });
    }

    if (subcommand === "clear") {
      clearGuildConfig(guild.id);
      return interaction.reply({
        content: "✅ Auto-rola została wyłączona.",
        ephemeral: true,
      });
    }

    const config = getGuildConfig(guild.id);
    const role = config.roleId ? guild.roles.cache.get(config.roleId) : null;

    const embed = new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle("🤖 Auto-rola")
      .addFields(
        { name: "Status", value: config.enabled && role ? "Włączona" : "Wyłączona", inline: true },
        { name: "Rola", value: role ? `${role}` : config.roleId ? `Usunięta rola \`${config.roleId}\`` : "Brak", inline: true }
      )
      .setTimestamp();

    return interaction.reply({ embeds: [embed], ephemeral: true });
  },
};