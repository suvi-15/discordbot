const { SlashCommandBuilder } = require("discord.js");
const { musicEmbed, musicErrorEmbed } = require("../../../features/music/musicEmbeds");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("replay")
    .setDescription("Replay current playing track"),
  async execute(interaction) {
    const channel = await interaction.client.getMusicChannel(interaction);
    if (!channel) return;

    const player = interaction.client.manager?.players.get(interaction.guild.id);

    if (!player) {
      return interaction.reply({
        embeds: [musicErrorEmbed("I'm not playing anything.")],
        ephemeral: true,
      });
    }

    await interaction.deferReply();
    player.seek(0);

    let song = player.queue.current;
    return interaction.editReply({
      embeds: [musicEmbed(`Replay [${song.title}](${song.uri})`)],
    });
  },
};
