const { AttachmentBuilder, SlashCommandBuilder } = require("discord.js");
const { buildSpotifyCard } = require("../../../utils/spotifyCard");
const { buildReply } = require("../../../utils/commandTemplates");
const { buildBaseContext } = require("../../../utils/commandContext");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("spotify")
    .setDescription("Show Spotify activity card")
    .addUserOption((option) =>
      option.setName("user").setDescription("Target user")
    ),
  async execute(interaction) {
    if (!interaction.inGuild()) {
      await interaction.reply("This command only works in a server.");
      return;
    }

    await interaction.deferReply();

    const targetUser = interaction.options.getUser("user") || interaction.user;
    const member = await interaction.guild.members
      .fetch(targetUser.id)
      .catch(() => interaction.guild.members.cache.get(targetUser.id));
    const spotify = member?.presence?.activities?.find(
      (activity) => activity.name === "Spotify"
    );

    if (!spotify) {
      await interaction.editReply("No Spotify activity found for that user.");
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
      guild: interaction.guild,
      channel: interaction.channel,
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
    await interaction.editReply(payload);
  },
};
