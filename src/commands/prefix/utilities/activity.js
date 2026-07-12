module.exports = {
  name: "activity",
  description: "Show user activities",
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
    const { buildReply } = require("../../../utils/commandTemplates");
    const { buildBaseContext, formatActivities } = require("../../../utils/commandContext");

    const activities =
      member?.presence?.activities?.filter(
        (activity) => activity.name !== "Spotify"
      ) || [];

    if (activities.length === 0) {
      await message.reply("No activities found for that user.");
      return;
    }

    const displayName = member?.displayName || targetUser.tag;
    const values = buildBaseContext({
      user: targetUser,
      member,
      guild: message.guild,
      channel: message.channel,
      prefix: process.env.COMMAND_PREFIX || "!",
    });
    values.displayName = displayName;
    values.activities = formatActivities(activities);
    const reply = buildReply("activity", values);

    const payload = { content: reply.content };
    if (reply.embeds) payload.embeds = reply.embeds;
    await message.reply(payload);
  },
};
