const { Manager } = require("magmastream");
const { escapeMarkdown } = require("discord.js");
const prettyMilliseconds = require("pretty-ms");

const musicConfig = require("./musicConfig");
const { musicEmbed, musicErrorEmbed, createController } = require("./musicEmbeds");

function setupMusic(client) {
  // Simple message cache to track deleted messages
  client.musicManager = {
    deletedMessages: new WeakSet(),
    isMessageDeleted: (message) => client.musicManager.deletedMessages.has(message),
    markMessageAsDeleted: (message) => client.musicManager.deletedMessages.add(message),
  };

  // Keep track of played tracks for autoqueue
  let playedTracks = [];

  const manager = new Manager({
    defaultSearchPlatform: "ytsearch",
    playNextOnEnd: true,
    nodes: musicConfig.nodes,
    retryDelayMs: musicConfig.nodes[0].retryDelayMs,
    maxRetryAttempts: musicConfig.nodes[0].maxRetryAttempts,
    clientName: `DiscordBot`,
    send: (id, payload) => {
      let guild = client.guilds.cache.get(id);
      if (guild) {
        guild.shard.send(payload);
      }
    },
    getUser: (id) => {
      return client.users.cache.get(id) || null;
    },
    getGuild: (id) => {
      return client.guilds.cache.get(id) || null;
    }
  });

  client.manager = manager;

  // Helper methods on client
  client.createMusicPlayer = (textChannel, voiceChannel) => {
    const player = client.manager.create({
      guildId: textChannel.guild.id,
      voiceChannelId: voiceChannel.id,
      textChannelId: textChannel.id,
      selfDeafen: musicConfig.serverDeafen,
      volume: musicConfig.defaultVolume,
    });
    
    if (!player.customMethodsInjected) {
      player.twentyFourSeven = musicConfig.twentyFourSeven;
      
      player.setResumeMessage = function(c, message) {
        if (this.resumeMessage && !c.musicManager.isMessageDeleted(this.resumeMessage)) {
          this.resumeMessage.delete().catch(() => {});
          c.musicManager.markMessageAsDeleted(this.resumeMessage);
        }
        return (this.resumeMessage = message);
      };
      
      player.setPausedMessage = function(c, message) {
        if (this.pausedMessage && !c.musicManager.isMessageDeleted(this.pausedMessage)) {
          this.pausedMessage.delete().catch(() => {});
          c.musicManager.markMessageAsDeleted(this.pausedMessage);
        }
        return (this.pausedMessage = message);
      };
      
      player.setNowplayingMessage = function(c, message) {
        if (this.nowPlayingMessage && !c.musicManager.isMessageDeleted(this.nowPlayingMessage)) {
          this.nowPlayingMessage.delete().catch(() => {});
          c.musicManager.markMessageAsDeleted(this.nowPlayingMessage);
        }
        return (this.nowPlayingMessage = message);
      };
      
      player.customMethodsInjected = true;
    }
    
    return player;
  };

      client.connectMusicPlayer = async (textChannel, voiceChannel) => {
        const me = textChannel.guild.members.me || (await textChannel.guild.members.fetchMe().catch(() => null));
        const currentVoiceChannelId = me?.voice?.channelId ?? null;
        const existingPlayer = client.manager.players.get(textChannel.guild.id);

        if (
          existingPlayer &&
          (existingPlayer.state !== "CONNECTED" || existingPlayer.voiceChannelId !== voiceChannel.id)
        ) {
          await existingPlayer.destroy().catch(() => {});
        }

        const player = client.createMusicPlayer(textChannel, voiceChannel);

        if (currentVoiceChannelId !== voiceChannel.id) {
          try {
            player.connect();
          } catch (error) {
            console.error(`Failed to connect player for guild ${textChannel.guild.id}:`, error);
            throw error;
          }
        }

        return player;
      };

  client.getMusicChannel = async (interaction) => {
    return new Promise(async (resolve) => {
      if (!interaction.member.voice.channel) {
        await interaction.reply({
          embeds: [musicErrorEmbed("You must be in a voice channel to use this command!")],
          ephemeral: true
        });
        return resolve(false);
      }
      if (
        interaction.guild.members.me.voice.channel &&
        interaction.member.voice.channel.id !== interaction.guild.members.me.voice.channel.id
      ) {
        await interaction.reply({
          embeds: [musicErrorEmbed("You must be in the same voice channel as me to use this command!")],
          ephemeral: true
        });
        return resolve(false);
      }
      if (!interaction.member.voice.channel.joinable) {
        await interaction.reply({
          embeds: [musicErrorEmbed("I don't have enough permission to join your voice channel!")],
          ephemeral: true
        });
        return resolve(false);
      }
      resolve(interaction.member.voice.channel);
    });
  };

  client.getMusicLavalink = async () => {
    return client.manager?.nodes.find((node) => node.connected) || null;
  };

  client.hasConnectedMusicNode = () => {
    return Boolean(client.manager?.nodes?.find((node) => node.connected));
  };

  // Lavalink Event Listeners
  manager
    .on("nodeConnect", (node) => {
      console.log(`Lavalink Node: ${node.options.identifier} connected.`);
    })
    .on("nodeError", (node, err) => {
      console.error(`Lavalink Node: ${node.options.identifier} had an error: ${err.message}`);
      if (err.cause) {
        console.error(`Lavalink Node: ${node.options.identifier} error cause:`, err.cause);
      }
    })

    .on("trackError", (player, err) => {
      console.error(`Track had an error: ${err.message}`);
      let song = player.queue.current;
      if (!song) return;
      let title = escapeMarkdown(song.title).replace(/[\[\]]/g, "");
      const errorEmbed = musicErrorEmbed(`Failed to load track: \`${title}\``)
        .setTitle("Playback error!")
        .setFooter({ text: "Oops! something went wrong but it's not your fault!" });
      
      const channel = client.channels.cache.get(player.textChannelId);
      if (channel) channel.send({ embeds: [errorEmbed] }).catch(() => {});
    })
    .on("trackStuck", (player, err) => {
      console.warn(`Track got stuck: ${err.message}`);
      let song = player.queue.current;
      if (!song) return;
      let title = escapeMarkdown(song.title).replace(/[\[\]]/g, "");
      const errorEmbed = musicErrorEmbed(`Failed to load track: \`${title}\``)
        .setTitle("Track error!")
        .setFooter({ text: "Oops! something went wrong but it's not your fault!" });
      
      const channel = client.channels.cache.get(player.textChannelId);
      if (channel) channel.send({ embeds: [errorEmbed] }).catch(() => {});
    })
    .on("playerMove", (player, oldChannel, newChannel) => {
      const guild = client.guilds.cache.get(player.guildId);
      if (!guild) return;
      const channel = guild.channels.cache.get(player.textChannelId);
      if (oldChannel === newChannel) return;
      
      if (newChannel === null || !newChannel) {
        if (!player) return;
        if (channel) {
          channel.send({
            embeds: [musicEmbed(`Disconnected from <#${oldChannel}>`)],
          }).catch(() => {});
        }
        return player.destroy();
      } else {
        player.voiceChannelId = newChannel;
        setTimeout(() => player.pause(false), 1000);
      }
    })
    .on("playerCreate", (player) => {
      player.set("twentyFourSeven", musicConfig.twentyFourSeven);
      player.set("autoQueue", musicConfig.autoQueue);
      player.set("autoPause", musicConfig.autoPause);
      player.set("autoLeave", musicConfig.autoLeave);
    })
    .on("playerDestroy", (player) => {
      if (player.setNowplayingMessage) player.setNowplayingMessage(client, null);
    })
    .on("trackStart", async (player, track) => {
      playedTracks.push(track.identifier);
      if (playedTracks.length >= 100) {
        playedTracks.shift();
      }

      let title = escapeMarkdown(track.title).replace(/[\[\]]/g, "");
      const trackStartedEmbed = musicEmbed()
        .setAuthor({ name: "Now playing", iconURL: musicConfig.iconURL })
        .setDescription(`[${title}](${track.uri})` || "No Descriptions")
        .addFields(
          {
            name: "Requested by",
            value: `${track.requester || `<@${client.user.id}>`}`,
            inline: true,
          },
          {
            name: "Duration",
            value: track.isStream
              ? `\`LIVE\``
              : `\`${prettyMilliseconds(track.duration, { colonNotation: true })}\``,
            inline: true,
          }
        );
      
      try {
        trackStartedEmbed.setThumbnail(track.displayThumbnail("maxresdefault"));
      } catch (err) {
        trackStartedEmbed.setThumbnail(track.thumbnail || null);
      }
      
      const channel = client.channels.cache.get(player.textChannelId);
      if (channel) {
        try {
          let nowPlaying = await channel.send({
            embeds: [trackStartedEmbed],
            components: [createController(player.guildId, player)],
          });
          if (player.setNowplayingMessage) player.setNowplayingMessage(client, nowPlaying);
        } catch (e) {
          console.error(e);
        }
      }
    })
    .on("playerDisconnect", async (player) => {
      if (player.twentyFourSeven) {
        player.queue.clear();
        player.stop();
        player.set("autoQueue", false);
      } else {
        player.destroy();
      }
    })
    .on("queueEnd", async (player, track) => {
      const autoQueue = player.get("autoQueue");

      if (autoQueue && track) {
        const requester = player.get("requester");
        const identifier = track.identifier;
        const search = `https://www.youtube.com/watch?v=${identifier}&list=RD${identifier}`;
        const res = await player.search(search, requester);
        let nextTrackIndex;

        res.tracks.some((t, index) => {
          nextTrackIndex = index;
          return !playedTracks.includes(t.identifier);
        });

        if (res.exception) {
          const channel = client.channels.cache.get(player.textChannelId);
          if (channel) {
            channel.send({
              embeds: [musicErrorEmbed(`Could not load track.\n**ERR:** ${res.exception.message}`)],
            }).catch(() => {});
          }
          return player.destroy();
        }

        player.play(res.tracks[nextTrackIndex]);
        player.queue.previous = track;
      } else {
        const twentyFourSeven = player.get("twentyFourSeven");

        let queueEmbed = musicEmbed()
          .setAuthor({ name: "The queue has ended", iconURL: musicConfig.iconURL })
          .setFooter({ text: "Queue ended" })
          .setTimestamp();
        
        const channel = client.channels.cache.get(player.textChannelId);
        if (channel) {
          try {
            let EndQueue = await channel.send({ embeds: [queueEmbed] });
            setTimeout(() => EndQueue.delete().catch(() => {}), 5000);
          } catch(e) {}
        }
        
        try {
          if (!player.playing && !twentyFourSeven) {
            setTimeout(async () => {
              if (!player.playing && player.state !== "DISCONNECTED") {
                let disconnectedEmbed = musicEmbed("The player has been disconnected due to inactivity.")
                  .setAuthor({ name: "Disconnected!", iconURL: musicConfig.iconURL });
                
                if (channel) {
                  let Disconnected = await channel.send({ embeds: [disconnectedEmbed] }).catch(() => {});
                  if (Disconnected) setTimeout(() => Disconnected.delete().catch(() => {}), 6000);
                }
                player.destroy();
              }
            }, musicConfig.disconnectTime);
          }
          if (player.setNowplayingMessage) player.setNowplayingMessage(client, null);
        } catch (err) {
          console.error(err);
        }
      }
    });

  // Client init
  client.on("ready", () => {
    manager.init({ clientId: client.user.id });
  });
}

module.exports = { setupMusic };
