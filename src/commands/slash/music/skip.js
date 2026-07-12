const { SlashCommandBuilder } = require("discord.js");
const { musicEmbed, musicErrorEmbed } = require("../../../features/music/musicEmbeds");
const { hasCustomPermission } = require("../../../utils/customPermissions");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("skip")
    .setDescription("Skip the current song"),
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
        embeds: [musicErrorEmbed("There is nothing to skip.")],
        ephemeral: true,
      });
    }

    const song = player.queue.current;
    const autoQueue = player.get("autoQueue");
    
    if (player.queue[0] == undefined && (!autoQueue || autoQueue === false)) {
      return interaction.reply({
        embeds: [musicErrorEmbed(`There is nothing after [${song?.title || 'this track'}](${song?.uri || ''}) in the queue.`)],
        ephemeral: true
      });
    }

    player.queue.previous = player.queue.current;
    player.stop();

    interaction.reply({
      embeds: [musicEmbed("✅ | **Skipped!**")],
    });
  },
};
