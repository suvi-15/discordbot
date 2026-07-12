const { SlashCommandBuilder } = require("discord.js");
const { musicEmbed, musicErrorEmbed } = require("../../../features/music/musicEmbeds");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("save")
    .setDescription("Saves the current song to your Direct Messages"),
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

    const song = player.queue.current;
    if (!song) {
      return interaction.reply({
        embeds: [musicErrorEmbed("No song is currently playing.")],
        ephemeral: true
      });
    }

    const savedEmbed = musicEmbed(`**[${song.title}](${song.uri})**`)
      .setAuthor({ name: "Saved Song" })
      .addFields(
        { name: "Author", value: song.author, inline: true },
        { name: "Duration", value: `\`${require("pretty-ms")(song.duration, { colonNotation: true })}\``, inline: true }
      );
    
    if (song.thumbnail) {
      savedEmbed.setThumbnail(song.thumbnail);
    }

    interaction.user.send({ embeds: [savedEmbed] })
      .then(() => {
        interaction.reply({
          embeds: [musicEmbed("✅ | **Check your DMs!**")],
          ephemeral: true
        });
      })
      .catch(() => {
        interaction.reply({
          embeds: [musicErrorEmbed("I couldn't send you a DM. Please check your privacy settings.")],
          ephemeral: true
        });
      });
  },
};
