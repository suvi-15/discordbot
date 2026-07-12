const { SlashCommandBuilder } = require("discord.js");
const { musicEmbed, musicErrorEmbed } = require("../../../features/music/musicEmbeds");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("loopq")
    .setDescription("Loop the current song queue"),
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

    if (player.setQueueRepeat(!player.queueRepeat)) {
      // Intentionally blank
    }
    const queueRepeat = player.queueRepeat ? "enabled" : "disabled";

    interaction.reply({
      embeds: [musicEmbed(`:thumbsup: | **Loop queue is now \`${queueRepeat}\`**`)],
    });
  },
};
