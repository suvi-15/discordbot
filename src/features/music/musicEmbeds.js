const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require("discord.js");
const musicConfig = require("./musicConfig");

/**
 * Create a basic music embed with the configured colour.
 * @param {string} [text] Optional description
 * @returns {EmbedBuilder}
 */
function musicEmbed(text) {
  const embed = new EmbedBuilder().setColor(musicConfig.embedColor);
  if (text) embed.setDescription(text);
  return embed;
}

/**
 * Create a red error embed.
 * @param {string} text
 * @returns {EmbedBuilder}
 */
function musicErrorEmbed(text) {
  return new EmbedBuilder().setColor("Red").setDescription("❌ | " + text);
}

/**
 * Build the music player controller row (Stop, Previous, Play/Pause, Next, Loop).
 * @param {string} guildId
 * @param {import("erela.js").Player} player
 * @returns {ActionRowBuilder}
 */
function createController(guildId, player) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setStyle(ButtonStyle.Danger)
      .setCustomId(`controller:${guildId}:Stop`)
      .setEmoji("⏹️"),

    new ButtonBuilder()
      .setStyle(ButtonStyle.Primary)
      .setCustomId(`controller:${guildId}:Replay`)
      .setEmoji("⏮️"),

    new ButtonBuilder()
      .setStyle(player.playing ? ButtonStyle.Primary : ButtonStyle.Danger)
      .setCustomId(`controller:${guildId}:PlayAndPause`)
      .setEmoji(player.playing ? "⏸️" : "▶️"),

    new ButtonBuilder()
      .setStyle(ButtonStyle.Primary)
      .setCustomId(`controller:${guildId}:Next`)
      .setEmoji("⏭️"),

    new ButtonBuilder()
      .setStyle(
        player.trackRepeat
          ? ButtonStyle.Success
          : player.queueRepeat
          ? ButtonStyle.Success
          : ButtonStyle.Danger
      )
      .setCustomId(`controller:${guildId}:Loop`)
      .setEmoji(player.trackRepeat ? "🔂" : "🔁")
  );
}

module.exports = { musicEmbed, musicErrorEmbed, createController };
