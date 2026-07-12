const { AttachmentBuilder } = require("discord.js");
const { buildSpotifyCard } = require("../../../utils/spotifyCard");
const { buildReply } = require("../../../utils/commandTemplates");
const { buildBaseContext } = require("../../../utils/commandContext");

module.exports = {
  name: "spotify",
  description: "Show Spotify activity card",
  async execute(message, args) {
    if (!message.guild) {
      await message.reply("This command only works in a server.");
      return;
    }

    let targetUser = message.mentions.users.first() || null;
    if (!targetUser && args?.[0]) {
      targetUser = await message.client.users.fetch(args[0]).catch(() => null);
    }
    if (!targetUser) {
      targetUser = message.author;
    }

    const member = await message.guild.members
      .fetch(targetUser.id)
      .catch(() => message.guild.members.cache.get(targetUser.id));
    const spotify = member?.presence?.activities?.find(
      (activity) => activity.name === "Spotify"
    );

    if (!spotify) {
      await message.reply("No Spotify activity found for that user.");
      return;
    }

    const buffer = await buildSpotifyCard(spotify);
    const attachment = new AttachmentBuilder(buffer, {
      name: "spotify.png",
    });

    const track = spotify.details || "Unknown track";
    const artist = spotify.state || "Unknown artist";
    const album = spotify.assets?.largeText || "Unknown album";
    const displayName = member?.displayName || targetUser.tag;

    const values = buildBaseContext({
      user: targetUser,
      member,
      guild: message.guild,
      channel: message.channel,
      prefix: process.env.COMMAND_PREFIX || "!",
    });
    values.displayName = displayName;
    values["spotify.track"] = track;
    values["spotify.artist"] = artist;
    values["spotify.album"] = album;
    values["spotify.image"] = "";
    const reply = buildReply("spotify", values);

    const payload = { files: [attachment] };
    if (reply.embeds) payload.embeds = reply.embeds;
    await message.reply(payload);
  },
};
