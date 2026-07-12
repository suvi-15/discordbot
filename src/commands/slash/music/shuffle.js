const { SlashCommandBuilder } = require("discord.js");
const { musicEmbed, musicErrorEmbed } = require("../../../features/music/musicEmbeds");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("shuffle")
    .setDescription("Shuffle the queue"),
  async execute(interaction) {
    const channel = await interaction.client.getMusicChannel(interaction);
    if (!channel) return;

    const player = interaction.client.manager?.players.get(interaction.guild.id);

    if (!player) {
      return interaction.reply({
        embeds: [musicErrorEmbed("There is no music playing.")],
        ephemeral: true,
      });
    }

    if (!player.queue || !player.queue.length || player.queue.length === 0) {
      return interaction.reply({
        embeds: [musicErrorEmbed("Not enough tracks in queue to shuffle.")],
        ephemeral: true,
      });
    }

    player.queue.shuffle();
    interaction.reply({
      embeds: [musicEmbed(`🔀 | **Successfully shuffled the queue.**`)],
    });
  },
};
