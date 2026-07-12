const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
} = require("discord.js");
const {
  buildTicketPanel,
  loadConfig,
  saveConfig,
} = require("../../../features/ticket");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("ticket-setup")
    .setDescription("Konfiguruj system ticketów")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand((sub) =>
      sub
        .setName("panel")
        .setDescription(
          "Wyślij panel ticketów z przyciskiem na bieżącym kanale"
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName("kategoria")
        .setDescription("Ustaw kategorię, w której będą tworzone tickety")
        .addChannelOption((opt) =>
          opt
            .setName("kanał")
            .setDescription("Kategoria kanałów dla ticketów")
            .addChannelTypes(ChannelType.GuildCategory)
            .setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName("logi")
        .setDescription(
          "Ustaw kanał logów, gdzie będą zapisywane transkrypty zamkniętych ticketów"
        )
        .addChannelOption((opt) =>
          opt
            .setName("kanał")
            .setDescription("Kanał logów ticketów")
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName("rola")
        .setDescription(
          "Ustaw rolę supportu, która będzie widzieć wszystkie tickety"
        )
        .addRoleOption((opt) =>
          opt
            .setName("rola")
            .setDescription("Rola moderatorów/supportu")
            .setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName("status")
        .setDescription("Pokaż aktualną konfigurację systemu ticketów")
    ),
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const config = loadConfig();

    switch (sub) {
      case "panel": {
        const panel = buildTicketPanel();
        await interaction.channel.send(panel);
        await interaction.reply({
          content: "✅ Panel ticketów został wysłany na ten kanał.",
          ephemeral: true,
        });
        break;
      }

      case "kategoria": {
        const category = interaction.options.getChannel("kanał");
        config.categoryId = category.id;
        saveConfig(config);
        await interaction.reply({
          content: `✅ Kategoria ticketów ustawiona na: **${category.name}**`,
          ephemeral: true,
        });
        break;
      }

      case "logi": {
        const logChannel = interaction.options.getChannel("kanał");
        config.logChannelId = logChannel.id;
        saveConfig(config);
        await interaction.reply({
          content: `✅ Kanał logów ticketów ustawiony na: ${logChannel}`,
          ephemeral: true,
        });
        break;
      }

      case "rola": {
        const role = interaction.options.getRole("rola");
        config.supportRoleId = role.id;
        saveConfig(config);
        await interaction.reply({
          content: `✅ Rola supportu ustawiona na: ${role}`,
          ephemeral: true,
        });
        break;
      }

      case "status": {
        const categoryName = config.categoryId
          ? interaction.guild.channels.cache.get(config.categoryId)?.name ||
            "Nieznana"
          : "Nie ustawiona";
        const logChannelName = config.logChannelId
          ? `<#${config.logChannelId}>`
          : "Nie ustawiony";
        const roleName = config.supportRoleId
          ? `<@&${config.supportRoleId}>`
          : "Nie ustawiona";

        await interaction.reply({
          content: [
            "**📋 Konfiguracja Systemu Ticketów:**",
            `> 📁 Kategoria: **${categoryName}**`,
            `> 📝 Kanał logów: ${logChannelName}`,
            `> 🛡️ Rola supportu: ${roleName}`,
            `> 🔢 Max ticketów na użytkownika: **${config.maxTicketsPerUser || 1}**`,
          ].join("\n"),
          ephemeral: true,
        });
        break;
      }
    }
  },
};
