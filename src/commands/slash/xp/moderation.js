const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
} = require("discord.js");
const { getUser, setUserXp, updateSettings, getSettings } = require("../../../features/xp/db");
const { cumulativeXpForLevel } = require("../../../features/xp/xp");
const { applyLevelRoles } = require("../../../features/xp/roles");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("xp")
    .setDescription("Komendy moderatorskie systemu XP")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((s) =>
      s
        .setName("add")
        .setDescription("Dodaj XP użytkownikowi")
        .addUserOption((o) => o.setName("uzytkownik").setDescription("Komu").setRequired(true))
        .addIntegerOption((o) =>
          o.setName("ilosc").setDescription("Ile XP").setRequired(true)
        )
    )
    .addSubcommand((s) =>
      s
        .setName("remove")
        .setDescription("Zabierz XP użytkownikowi")
        .addUserOption((o) => o.setName("uzytkownik").setDescription("Komu").setRequired(true))
        .addIntegerOption((o) =>
          o.setName("ilosc").setDescription("Ile XP").setRequired(true)
        )
    )
    .addSubcommand((s) =>
      s
        .setName("set")
        .setDescription("Ustaw XP użytkownika")
        .addUserOption((o) => o.setName("uzytkownik").setDescription("Komu").setRequired(true))
        .addIntegerOption((o) =>
          o.setName("ilosc").setDescription("Suma XP").setRequired(true)
        )
    )
    .addSubcommand((s) =>
      s
        .setName("reset")
        .setDescription("Wyzeruj XP użytkownika")
        .addUserOption((o) => o.setName("uzytkownik").setDescription("Komu").setRequired(true))
    )
    .addSubcommand((s) =>
      s
        .setName("kanal-levelup")
        .setDescription("Ustaw kanał na którym ogłaszane są awanse")
        .addChannelOption((o) =>
          o
            .setName("kanal")
            .setDescription("Kanał tekstowy (puste = wyłącz)")
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(false)
        )
    )
    .addSubcommand((s) =>
      s
        .setName("ogloszenia")
        .setDescription("Włącz/wyłącz ogłoszenia o awansach")
        .addBooleanOption((o) =>
          o.setName("wlaczone").setDescription("true/false").setRequired(true)
        )
    ),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const guildId = interaction.guildId;

    if (["add", "remove", "set", "reset"].includes(sub)) {
      const user = interaction.options.getUser("uzytkownik");
      const amount = interaction.options.getInteger("ilosc") ?? 0;
      const cur = getUser(guildId, user.id);
      let newXp = cur.xp;
      if (sub === "add") newXp = cur.xp + amount;
      if (sub === "remove") newXp = Math.max(0, cur.xp - amount);
      if (sub === "set") newXp = Math.max(0, amount);
      if (sub === "reset") newXp = 0;

      // przelicz poziom
      let lvl = 0;
      while (newXp >= cumulativeXpForLevel(lvl + 1)) lvl++;
      setUserXp(guildId, user.id, newXp, lvl);

      // odśwież role
      const member = await interaction.guild.members.fetch(user.id).catch(() => null);
      if (member) await applyLevelRoles(member, lvl);

      await interaction.reply({
        content: `✅ ${user} — XP: **${newXp}**, poziom: **${lvl}**`,
        ephemeral: true,
      });
      return;
    }

    if (sub === "kanal-levelup") {
      const channel = interaction.options.getChannel("kanal");
      updateSettings(guildId, { level_up_channel: channel?.id ?? null });
      await interaction.reply({
        content: channel
          ? `✅ Ogłoszenia awansów: ${channel}`
          : "✅ Ogłoszenia awansów wyłączone (brak kanału).",
        ephemeral: true,
      });
      return;
    }

    if (sub === "ogloszenia") {
      const v = interaction.options.getBoolean("wlaczone");
      updateSettings(guildId, { announce_level_up: v ? 1 : 0 });
      await interaction.reply({
        content: `✅ Ogłoszenia awansów: **${v ? "włączone" : "wyłączone"}**`,
        ephemeral: true,
      });
      return;
    }
  },
};
