const { SlashCommandBuilder } = require("discord.js");
const { musicEmbed, musicErrorEmbed } = require("../../../features/music/musicEmbeds");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("loop")
    .setDescription("Loops the current song"),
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

    if (player.setTrackRepeat(!player.trackRepeat)) {
      // Intentionally left blank as in original
    }
    const trackRepeat = player.trackRepeat ? "enabled" : "disabled";

    interaction.reply({
      embeds: [musicEmbed(`👍 | **Loop has been \`${trackRepeat}\`**`)],
    });
  },
};
