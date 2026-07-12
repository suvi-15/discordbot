const { SlashCommandBuilder } = require("discord.js");
const { musicEmbed, musicErrorEmbed } = require("../../../features/music/musicEmbeds");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("clear")
    .setDescription("Clear all tracks from queue"),
  async execute(interaction) {
    const channel = await interaction.client.getMusicChannel(interaction);
    if (!channel) return;

    const player = interaction.client.manager?.players.get(interaction.guild.id);

    if (!player) {
      return interaction.reply({
        embeds: [musicErrorEmbed("Nothing is playing right now.")],
        ephemeral: true,
      });
    }

    if (!player.queue || !player.queue.length || player.queue.length === 0) {
      return interaction.reply({
        embeds: [musicErrorEmbed("Not enough tracks to be cleared.")],
        ephemeral: true,
      });
    }

    player.queue.clear();
    return interaction.reply({
      embeds: [musicEmbed("✅ | **Cleared the queue!**")],
    });
  },
};
