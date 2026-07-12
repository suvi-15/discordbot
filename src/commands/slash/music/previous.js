const { SlashCommandBuilder } = require("discord.js");
const { musicEmbed, musicErrorEmbed } = require("../../../features/music/musicEmbeds");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("previous")
    .setDescription("Go back to the previous song."),
  async execute(interaction) {
    const channel = await interaction.client.getMusicChannel(interaction);
    if (!channel) return;

    const player = interaction.client.manager?.players.get(interaction.guild.id);

    if (!player) {
      return interaction.reply({
        embeds: [musicErrorEmbed("There are no previous songs for this session.")],
        ephemeral: true,
      });
    }

    const previousSong = player.queue.previous;
    const currentSong = player.queue.current;
    const nextSong = player.queue[0];

    if (!previousSong || previousSong === currentSong || previousSong === nextSong) {
      return interaction.reply({
        embeds: [musicErrorEmbed("There is no previous song in the queue.")],
        ephemeral: true
      });
    }

    if (previousSong !== currentSong && previousSong !== nextSong) {
      player.queue.splice(0, 0, currentSong);
      player.play(previousSong);
    }
    
    interaction.reply({
      embeds: [musicEmbed(`⏮ | Previous song: **${previousSong.title}**`)],
    });
  },
};
