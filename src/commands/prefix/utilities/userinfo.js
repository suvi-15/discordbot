const { buildReply } = require("../../../utils/commandTemplates");
const { buildBaseContext } = require("../../../utils/commandContext");

module.exports = {
  name: "userinfo",
  description: "Show user information",
  async execute(message, args) {
    let targetUser = message.mentions.users.first() || null;
    if (!targetUser && args?.[0]) {
      targetUser = await message.client.users.fetch(args[0]).catch(() => null);
    }
    if (!targetUser) {
      targetUser = message.author;
    }

    const member = message.guild
      ? await message.guild.members
          .fetch(targetUser.id)
          .catch(() => message.guild.members.cache.get(targetUser.id))
      : null;

    const values = buildBaseContext({
      user: targetUser,
      member,
      guild: message.guild,
      channel: message.channel,
      prefix: process.env.COMMAND_PREFIX || "!",
    });
    const reply = buildReply("userinfo", values);

    const payload = { content: reply.content };
    if (reply.embeds) payload.embeds = reply.embeds;
    await message.reply(payload);
  },
};
