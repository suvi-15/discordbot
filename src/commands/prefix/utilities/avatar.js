const { buildReply } = require("../../../utils/commandTemplates");
const { buildBaseContext } = require("../../../utils/commandContext");

module.exports = {
  name: "avatar",
  description: "Show a user's avatar",
  async execute(message, args) {
    let target = message.mentions.users.first() || null;
    if (!target && args?.[0]) {
      target = await message.client.users.fetch(args[0]).catch(() => null);
    }
    if (!target) {
      target = message.author;
    }

    const avatarUrl = target.displayAvatarURL({ size: 1024, extension: "png" });
    const values = buildBaseContext({
      user: target,
      member: message.guild?.members.cache.get(target.id),
      guild: message.guild,
      channel: message.channel,
      prefix: process.env.COMMAND_PREFIX || "!",
    });
    values["avatar.url"] = avatarUrl;
    const reply = buildReply("avatar", values);

    const payload = { content: reply.content };
    if (reply.embeds) payload.embeds = reply.embeds;
    await message.reply(payload);
  },
};
