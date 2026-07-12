const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { config } = require("../../../features/xp/config");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("rangi")
    .setDescription("Lista rang nadawanych za poziomy"),

  async execute(interaction) {
    const entries = Object.entries(config.levelRoles).sort(
      (a, b) => Number(a[0]) - Number(b[0])
    );
    if (entries.length === 0) {
      await interaction.reply("Brak skonfigurowanych rang.");
      return;
    }
    const lines = entries.map(
      ([lvl, id]) =>
        `**Poziom ${lvl}** → ${
          id && !id.startsWith("ID_ROLI_") ? `<@&${id}>` : "_(nie ustawiono)_"
        }`
    );
    const embed = new EmbedBuilder()
      .setColor(0x2ecc71)
      .setTitle("🎖️ Rangi za poziomy")
      .setDescription(lines.join("\n"));
    await interaction.reply({ embeds: [embed] });
  },
};
