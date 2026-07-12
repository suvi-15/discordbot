const { musicEmbed, createController } = require("./musicEmbeds");

/**
 * Handle music controller button interactions
 * @param {import("discord.js").Client} client
 * @param {import("discord.js").ButtonInteraction} interaction
 */
async function handleMusicController(client, interaction) {
  const parts = interaction.customId.split(":");
  const guildId = parts[1];
  const property = parts[2];
  
  const player = client.manager?.get(guildId);

  if (!player) {
    await interaction.reply({
      embeds: [musicEmbed("❌ | **There is no player to control in this server.**").setColor("Red")],
      ephemeral: true
    });
    return;
  }
  
  if (!interaction.member?.voice?.channel) {
    return interaction.reply({
      embeds: [musicEmbed("❌ | **You must be in a voice channel to use this action!**").setColor("Red")],
      ephemeral: true
    });
  }

  if (
    interaction.guild.members.me.voice.channel &&
    interaction.guild.members.me.voice.channelId !== interaction.member.voice.channelId
  ) {
    return interaction.reply({
      embeds: [musicEmbed("❌ | **You must be in the same voice channel as me to use this action!**").setColor("Red")],
      ephemeral: true
    });
  }

  if (property === "Stop") {
    player.queue.clear();
    player.stop();
    player.set("autoQueue", false);
    
    await interaction.reply({
      embeds: [musicEmbed("⏹️ | **Successfully stopped the player**")]
    });
    setTimeout(() => {
      interaction.deleteReply().catch(() => {});
    }, 5000);

    const msg = await interaction.message.fetch().catch(() => null);
    if (msg && msg.editable) {
      await msg.edit({
        components: [createController(player.guildId, player)],
      }).catch(() => {});
    }
    return;
  }

  if (property === "Replay") {
    const previousSong = player.queue.previous;
    const currentSong = player.queue.current;
    const nextSong = player.queue[0];
    
    if (!previousSong || previousSong === currentSong || previousSong === nextSong) {
      return interaction.reply({
        embeds: [musicEmbed("There is no previous song played.").setColor("Red")],
        ephemeral: true,
      });
    }
    
    if (previousSong !== currentSong && previousSong !== nextSong) {
      player.queue.splice(0, 0, currentSong);
      player.play(previousSong);
      return interaction.deferUpdate();
    }
  }

  if (property === "PlayAndPause") {
    if (!player || (!player.playing && player.queue.totalSize === 0)) {
      return interaction.reply({
        embeds: [musicEmbed("There is no song playing right now.").setColor("Red")],
        ephemeral: true,
      });
    } else {
      if (player.paused) {
        player.pause(false);
      } else {
        player.pause(true);
      }

      await interaction.update({
        components: [createController(player.guildId, player)],
      }).catch(() => {});
      return;
    }
  }

  if (property === "Next") {
    const song = player.queue.current;
    const autoQueue = player.get("autoQueue");
    
    if (player.queue[0] == undefined && (!autoQueue || autoQueue === false)) {
      return interaction.reply({
        embeds: [musicEmbed(`There is nothing after [${song.title}](${song.uri}) in the queue.`).setColor("Red")],
        ephemeral: true,
      });
    } else {
      player.stop();
    }
    return interaction.deferUpdate().catch(() => {});
  }

  if (property === "Loop") {
    if (player.trackRepeat) {
      player.setTrackRepeat(false);
      player.setQueueRepeat(true);
    } else if (player.queueRepeat) {
      player.setQueueRepeat(false);
    } else {
      player.setTrackRepeat(true);
    }

    await interaction.update({
      components: [createController(player.guildId, player)],
    }).catch(() => {});
    return;
  }

  return interaction.reply({
    content: "❌ | **Unknown controller option**",
    ephemeral: true,
  });
}

module.exports = { handleMusicController };
