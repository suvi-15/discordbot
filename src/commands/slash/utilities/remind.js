const { SlashCommandBuilder } = require("discord.js");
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
  data: new SlashCommandBuilder()
    .setName("remind")
    .setDescription("Set a reminder")
    .addSubcommand((subcommand) =>
      subcommand
        .setName("set")
        .setDescription("Set a reminder")
        .addStringOption((option) =>
          option
            .setName("time")
            .setDescription("Example: 10m, 2h, 1d")
            .setRequired(true)
        )
        .addStringOption((option) =>
          option
            .setName("message")
            .setDescription("Reminder message")
            .setRequired(false)
        )
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("list")
        .setDescription("List active reminders")
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("cancel")
        .setDescription("Cancel a reminder")
        .addIntegerOption((option) =>
          option
            .setName("id")
            .setDescription("Reminder ID")
            .setRequired(true)
        )
    ),
  async execute(interaction) {
    const subcommand = interaction.options.getSubcommand();

    if (subcommand === "list") {
      const reminders = await getUserReminders(interaction.user.id, 5);
      if (reminders.length === 0) {
        await interaction.reply("You have no active reminders.");
        return;
      }

      const lines = reminders.map((reminder) => {
        const remainingMs = Math.max(0, reminder.remind_at - Date.now());
        const label = reminder.message || "Reminder";
        return `#${reminder.id} in ${formatDuration(remainingMs)}: ${label}`;
      });

      await interaction.reply(lines.join("\n"));
      return;
    }

    if (subcommand === "cancel") {
      const id = interaction.options.getInteger("id", true);
      const reminder = await cancelReminder(id, interaction.user.id);
      if (!reminder) {
        await interaction.reply("Reminder not found or already sent.");
        return;
      }

      await interaction.reply(`Canceled reminder #${id}.`);
      return;
    }

    const timeInput = interaction.options.getString("time", true);
    const reminderText = interaction.options.getString("message");
    const durationMs = parseDuration(timeInput);

    if (!durationMs) {
      await interaction.reply("Invalid time. Try formats like 10m, 2h, 1d.");
      return;
    }

    const remindAt = Date.now() + durationMs;
    await addReminder({
      userId: interaction.user.id,
      channelId: interaction.channelId,
      guildId: interaction.guildId,
      message: reminderText || "Reminder",
      remindAt,
    });

    const values = buildBaseContext({
      user: interaction.user,
      member: interaction.member,
      guild: interaction.guild,
      channel: interaction.channel,
      prefix: process.env.COMMAND_PREFIX || "!",
    });
    values["remind.time"] = formatDuration(durationMs);
    values["remind.message"] = reminderText || "Reminder";
    const reply = buildReply("remind", values);

    const payload = { content: reply.content };
    if (reply.embeds) payload.embeds = reply.embeds;
    await interaction.reply(payload);
  },
};
