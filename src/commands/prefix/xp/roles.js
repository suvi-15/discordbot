const { EmbedBuilder } = require("discord.js");
const { config } = require("../../../features/xp/config");

module.exports = {
  name: "rangi",
  aliases: ["roles"],
  description: "Lista rang nadawanych za poziomy",
  async execute(message, args) {
    const entries = Object.entries(config.levelRoles).sort(
      (a, b) => Number(a[0]) - Number(b[0])
    );
    if (entries.length === 0) {
      await message.reply("Brak skonfigurowanych rang.");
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
    await message.reply({ embeds: [embed] });
  },
};
