const { SlashCommandBuilder } = require("discord.js");
const { musicEmbed, musicErrorEmbed } = require("../../../features/music/musicEmbeds");
const { hasCustomPermission } = require("../../../utils/customPermissions");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("stop")
    .setDescription("Stops whatever the bot is playing and leaves the voice channel"),
  async execute(interaction) {
    if (!hasCustomPermission(interaction.member, 'dj')) {
      return interaction.reply({
        embeds: [musicErrorEmbed("Nie masz uprawnień DJ-a, by użyć tej komendy.")],
        ephemeral: true
      });
    }

    const channel = await interaction.client.getMusicChannel(interaction);
    if (!channel) return;

    const player = interaction.client.manager?.players.get(interaction.guild.id);

    if (!player) {
      return interaction.reply({
        embeds: [musicErrorEmbed("I'm not in a channel.")],
        ephemeral: true,
      });
    }

    if (player.twentyFourSeven) {
      player.queue.clear();
      player.stop();
      player.set("autoQueue", false);
    } else {
      player.destroy();
    }

    interaction.reply({
      embeds: [musicEmbed(`:wave: | **Bye Bye!**`)],
    });
  },
};
