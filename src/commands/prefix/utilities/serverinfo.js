const { buildReply } = require("../../../utils/commandTemplates");
const { buildBaseContext } = require("../../../utils/commandContext");

module.exports = {
  name: "serverinfo",
  description: "Show server information",
  async execute(message) {
    const guild = message.guild;
    if (!guild) {
      await message.reply("This command only works in a server.");
      return;
    }

    const owner = await guild.fetchOwner().catch(() => null);
    const values = buildBaseContext({
      user: message.author,
      member: message.member,
      guild,
      channel: message.channel,
      prefix: process.env.COMMAND_PREFIX || "!",
    });
    values["guild.owner"] = owner?.user?.tag || values["guild.owner"];
    const reply = buildReply("serverinfo", values);

    const payload = { content: reply.content };
    if (reply.embeds) payload.embeds = reply.embeds;
    await message.reply(payload);
  },
};
