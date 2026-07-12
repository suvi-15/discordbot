const { SlashCommandBuilder } = require("discord.js");
const { musicEmbed, musicErrorEmbed } = require("../../../features/music/musicEmbeds");
const prettyMilliseconds = require("pretty-ms");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("play")
    .setDescription("Searches and plays the requested song")
    .addStringOption((option) =>
      option
        .setName("query")
        .setDescription("What am I looking for?")
        .setAutocomplete(true)
        .setRequired(true)
    ),
  async execute(interaction) {
    const channel = await interaction.client.getMusicChannel(interaction);
    if (!channel) return;

    const player = await interaction.client.connectMusicPlayer(interaction.channel, channel).catch((error) => {
      console.error("Failed to connect music player in /play:", error);
      return null;
    });
    if (!player) {
      return interaction.reply({
        embeds: [musicErrorEmbed("Nie udało się dołączyć do kanału głosowego.")],
        ephemeral: true,
      });
    }

    if (!interaction.client.hasConnectedMusicNode?.()) {
      return interaction.reply({
        embeds: [musicErrorEmbed("Połączyłem się z kanałem głosowym, ale Lavalink jest offline.")],
        ephemeral: true,
      });
    }

    if (channel.type === 13) { // GUILD_STAGE_VOICE
      setTimeout(() => {
        if (interaction.guild.members.me.voice.suppress) {
          try {
            interaction.guild.members.me.voice.setSuppressed(false);
          } catch (e) {
            interaction.guild.members.me.voice.setRequestToSpeak(true);
          }
        }
      }, 2000);
    }

    await interaction.reply({
      embeds: [musicEmbed(":mag_right: **Searching...**")],
    });

    const query = interaction.options.getString("query", true);
    let res = await player.search(query, interaction.user).catch((err) => {
      console.error(err);
      return { loadType: "error" };
    });

    if (res.loadType === "error") {
      if (!player.queue.current) player.destroy();
      return interaction.editReply({
        embeds: [musicErrorEmbed("There was an error while searching")],
      }).catch(() => {});
    }

    if (res.loadType === "empty") {
      if (!player.queue.current) player.destroy();
      return interaction.editReply({
        embeds: [musicErrorEmbed("No results were found")],
      }).catch(() => {});
    }

    if (res.loadType === "track" || res.loadType === "search") {
      player.queue.add(res.tracks[0]);

      if (!player.playing && !player.paused && !player.queue.size) {
        player.play();
      }

      let title = res.tracks[0].title.replace(/[\[\]]/g, "");
      let addQueueEmbed = musicEmbed(`[${title}](${res.tracks[0].uri})`)
        .setAuthor({ name: "Added to queue" })
        .setURL(res.tracks[0].uri)
        .addFields(
          {
            name: "Added by",
            value: `<@${interaction.user.id}>`,
            inline: true,
          },
          {
            name: "Duration",
            value: res.tracks[0].isStream
              ? `\`LIVE 🔴 \``
              : `\`${prettyMilliseconds(res.tracks[0].duration, {
                  colonNotation: true,
                  secondsDecimalDigits: 0,
                })}\``,
            inline: true,
          }
        );

      try {
        addQueueEmbed.setThumbnail(res.tracks[0].displayThumbnail("maxresdefault"));
      } catch (err) {
        if (res.tracks[0].thumbnail) addQueueEmbed.setThumbnail(res.tracks[0].thumbnail);
      }

      if (player.queue.totalSize > 1) {
        addQueueEmbed.addFields({
          name: "Position in queue",
          value: `${player.queue.size}`,
          inline: true,
        });
      } else {
        player.queue.previous = player.queue.current;
      }

      await interaction.editReply({ embeds: [addQueueEmbed] }).catch(() => {});
      setTimeout(() => interaction.deleteReply().catch(() => {}), 20000);
    }

    if (res.loadType === "playlist") {
      player.queue.add(res.tracks);

      if (!player.playing && !player.paused && player.queue.totalSize === res.tracks.length) {
        player.play();
      }

      let playlistEmbed = musicEmbed(`[${res.playlist.name}](${query})`)
        .setAuthor({ name: "Playlist added to queue" })
        .addFields(
          {
            name: "Enqueued",
            value: `\`${res.tracks.length}\` songs`,
            inline: true,
          },
          {
            name: "Playlist duration",
            value: `\`${prettyMilliseconds(res.playlist.duration, {
              colonNotation: true,
              secondsDecimalDigits: 0,
            })}\``,
            inline: true,
          }
        );
      
      if (res.tracks[0].thumbnail) playlistEmbed.setThumbnail(res.tracks[0].thumbnail);

      await interaction.editReply({ embeds: [playlistEmbed] }).catch(() => {});
      setTimeout(() => interaction.deleteReply().catch(() => {}), 20000);
    }
  },
};
