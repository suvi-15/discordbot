module.exports = {
  name: "ping",
  description: "Basic connectivity check",
  async execute(message) {
    const { buildReply } = require("../../../utils/commandTemplates");
    const { buildBaseContext } = require("../../../utils/commandContext");

    const sent = await message.reply("Pinging...");
    const latency = sent.createdTimestamp - message.createdTimestamp;
    const apiLatency = Math.round(message.client.ws.ping);

    const values = buildBaseContext({
      user: message.author,
      member: message.member,
      guild: message.guild,
      channel: message.channel,
      prefix: process.env.COMMAND_PREFIX || "!",
    });
    values.latency = latency;
    values.apiLatency = apiLatency;
    const reply = buildReply("ping", values);

    const payload = { content: reply.content ?? null };
    if (reply.embeds) payload.embeds = reply.embeds;
    await sent.edit(payload);
  },
};
