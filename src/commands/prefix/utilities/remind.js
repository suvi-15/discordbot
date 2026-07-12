const {
  addReminder,
  parseDuration,
  formatDuration,
  getUserReminders,
  cancelReminder,
} = require("../../../utils/reminders");
const { buildReply } = require("../../../utils/commandTemplates");
const { buildBaseContext } = require("../../../utils/commandContext");

module.exports = {
  name: "remind",
  description: "Set a reminder",
  async execute(message, args) {
    const subcommand = args?.[0]?.toLowerCase();

    if (subcommand === "list") {
      const reminders = await getUserReminders(message.author.id, 5);
      if (reminders.length === 0) {
        await message.reply("You have no active reminders.");
        return;
      }

      const lines = reminders.map((reminder) => {
        const remainingMs = Math.max(0, reminder.remind_at - Date.now());
        const label = reminder.message || "Reminder";
        return `#${reminder.id} in ${formatDuration(remainingMs)}: ${label}`;
      });

      await message.reply(lines.join("\n"));
      return;
    }

    if (subcommand === "cancel") {
      const idInput = args?.[1];
      const id = Number(idInput);
      if (!idInput || !Number.isFinite(id)) {
        await message.reply("Usage: !remind cancel <id>");
        return;
      }

      const reminder = await cancelReminder(id, message.author.id);
      if (!reminder) {
        await message.reply("Reminder not found or already sent.");
        return;
      }

      await message.reply(`Canceled reminder #${id}.`);
      return;
    }

    const timeInput = args?.[0];
    const reminderText = args?.slice(1).join(" ");

    if (!timeInput) {
      await message.reply(
        "Usage: !remind <10m|2h|1d> <message> | !remind list | !remind cancel <id>"
      );
      return;
    }

    const durationMs = parseDuration(timeInput);
    if (!durationMs) {
      await message.reply("Invalid time. Try formats like 10m, 2h, 1d.");
      return;
    }

    const remindAt = Date.now() + durationMs;
    await addReminder({
      userId: message.author.id,
      channelId: message.channel.id,
      guildId: message.guild?.id,
      message: reminderText || "Reminder",
      remindAt,
    });

    const values = buildBaseContext({
      user: message.author,
      member: message.member,
      guild: message.guild,
      channel: message.channel,
      prefix: process.env.COMMAND_PREFIX || "!",
    });
    values["remind.time"] = formatDuration(durationMs);
    values["remind.message"] = reminderText || "Reminder";
    const reply = buildReply("remind", values);

    const payload = { content: reply.content };
    if (reply.embeds) payload.embeds = reply.embeds;
    await message.reply(payload);
  },
};
