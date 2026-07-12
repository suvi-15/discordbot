const { SlashCommandBuilder } = require("discord.js");
const { buildReply } = require("../../../utils/commandTemplates");
const { buildBaseContext, formatActivities } = require("../../../utils/commandContext");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("activity")
    .setDescription("Show user activities")
    .addUserOption((option) =>
      option.setName("user").setDescription("Target user")
    ),
  async execute(interaction) {
    if (!interaction.inGuild()) {
      await interaction.reply("This command only works in a server.");
      return;
    }

    const targetUser = interaction.options.getUser("user") || interaction.user;
    const member = await interaction.guild.members
      .fetch(targetUser.id)
      .catch(() => interaction.guild.members.cache.get(targetUser.id));
    const activities =
      member?.presence?.activities?.filter(
        (activity) => activity.name !== "Spotify"
      ) || [];

    if (activities.length === 0) {
      await interaction.reply("No activities found for that user.");
      return;
    }

    const displayName = member?.displayName || targetUser.tag;
    const values = buildBaseContext({
      user: targetUser,
      member,
      guild: interaction.guild,
      channel: interaction.channel,
      prefix: process.env.COMMAND_PREFIX || "!",
    });
    values.displayName = displayName;
    values.activities = formatActivities(activities);
    const reply = buildReply("activity", values);

    const payload = { content: reply.content };
    if (reply.embeds) payload.embeds = reply.embeds;
    await interaction.reply(payload);
  },
};
