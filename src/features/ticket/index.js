const fs = require("node:fs");
const path = require("node:path");
const {
  ChannelType,
  PermissionFlagsBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require("discord.js");
const { logError } = require("../../utils/logger");

const configPath = path.join(process.cwd(), "data", "ticket.json");

function loadConfig() {
  try {
    const raw = fs.readFileSync(configPath, "utf8");
    return JSON.parse(raw);
  } catch (error) {
    return {
      enabled: true,
      categoryId: null,
      logChannelId: null,
      supportRoleId: null,
      maxTicketsPerUser: 1,
    };
  }
}

function saveConfig(config) {
  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
}

/**
 * Build the ticket panel embed + button to send in the ticket category channel.
 */
function buildTicketPanel() {
  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle("📩 System Ticketów")
    .setDescription(
      "Jeśli masz pytanie, napotkałeś problem lub chcesz zgłosić naruszenie regulaminu, jesteś w odpowiednim miejscu. Nasz zespół administracji chętnie Ci pomoże."
    )
    .addFields(
      {
        name: "🛠️ Jak utworzyć zgłoszenie?",
        value:
          "Kliknij przycisk **\"Stwórz Ticket\"** poniżej tej wiadomości.\n\nPrzejdź do nowo otwartego kanału i opisz swój problem, podając jak najwięcej szczegółów.",
      },
      {
        name: "📌 Ważne informacje:",
        value:
          "⚠️ Pamiętaj: Nie twórz bezcelowych ticketów lub kilku w tej samej sprawie. Szanuj czas naszych moderatorów – spamowanie lub nadużywanie systemu zgłoszeń może skutkować karą.",
      }
    )
    .setFooter({ text: "System Ticketów" })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("ticket_create")
      .setLabel("Stwórz Ticket")
      .setStyle(ButtonStyle.Primary)
      .setEmoji("📩")
  );

  return { embeds: [embed], components: [row] };
}

/**
 * Build the embed shown inside a newly created ticket channel.
 */
function buildTicketWelcomeEmbed(user) {
  const embed = new EmbedBuilder()
    .setColor(0x57f287)
    .setTitle("🎫 Ticket Otwarty")
    .setDescription(
      `Witaj ${user}!\n\nDziękujemy za otwarcie ticketu. Opisz swój problem poniżej, a nasz zespół odpowie tak szybko, jak to możliwe.\n\n**Prosimy o cierpliwość** — moderatorzy odpowiedzą, gdy będą dostępni.`
    )
    .setFooter({ text: `Ticket użytkownika ${user.tag}` })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("ticket_close")
      .setLabel("Zamknij Ticket")
      .setStyle(ButtonStyle.Danger)
      .setEmoji("🔒")
  );

  return { embeds: [embed], components: [row] };
}

/**
 * Create a ticket channel for the user.
 */
async function createTicket(interaction) {
  const config = loadConfig();
  const guild = interaction.guild;
  const member = interaction.member;

  // Check if user already has an open ticket
  const existingChannel = guild.channels.cache.find(
    (ch) =>
      ch.type === ChannelType.GuildText &&
      ch.topic === `ticket-owner:${member.id}` &&
      ch.parentId === config.categoryId
  );

  if (existingChannel) {
    return interaction.reply({
      content: `❌ Masz już otwarty ticket: ${existingChannel}. Zamknij go przed otwarciem nowego.`,
      ephemeral: true,
    });
  }

  await interaction.deferReply({ ephemeral: true });

  // Build permission overwrites
  const permissionOverwrites = [
    {
      id: guild.roles.everyone.id,
      deny: [PermissionFlagsBits.ViewChannel],
    },
    {
      id: member.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.EmbedLinks,
      ],
    },
  ];

  // Add support role if configured
  if (config.supportRoleId) {
    permissionOverwrites.push({
      id: config.supportRoleId,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.EmbedLinks,
        PermissionFlagsBits.ManageMessages,
      ],
    });
  }

  const ticketNumber = generateTicketNumber();
  const channelName = `ticket-${ticketNumber}-${member.user.username}`
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "")
    .slice(0, 100);

  try {
    const ticketChannel = await guild.channels.create({
      name: channelName,
      type: ChannelType.GuildText,
      parent: config.categoryId || null,
      topic: `ticket-owner:${member.id}`,
      permissionOverwrites,
    });

    // Send welcome message in the ticket channel
    const welcomePayload = buildTicketWelcomeEmbed(member.user);
    await ticketChannel.send(welcomePayload);

    // Ping the user so they get a notification
    const pingMsg = await ticketChannel.send(`${member}`);
    await pingMsg.delete().catch(() => {});

    await interaction.editReply({
      content: `✅ Twój ticket został utworzony: ${ticketChannel}`,
    });
  } catch (error) {
    console.error("Failed to create ticket channel", error);
    logError(error, {
      type: "ticket",
      event: "create",
      userId: member.id,
      guildId: guild.id,
    });
    await interaction.editReply({
      content: "❌ Nie udało się utworzyć ticketu. Spróbuj ponownie później.",
    });
  }
}

/**
 * Close and archive a ticket channel.
 */
async function closeTicket(interaction) {
  const channel = interaction.channel;
  const guild = interaction.guild;
  const config = loadConfig();

  // Verify this is actually a ticket channel
  if (!channel.topic?.startsWith("ticket-owner:")) {
    return interaction.reply({
      content: "❌ To nie jest kanał ticketu.",
      ephemeral: true,
    });
  }

  const ticketOwnerId = channel.topic.replace("ticket-owner:", "");

  await interaction.reply({
    embeds: [
      new EmbedBuilder()
        .setColor(0xed4245)
        .setTitle("🔒 Zamykanie Ticketu")
        .setDescription(
          "Ten ticket zostanie zamknięty za **5 sekund**...\nKliknij **Anuluj**, aby przerwać zamykanie."
        )
        .setTimestamp(),
    ],
    components: [
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("ticket_cancel_close")
          .setLabel("Anuluj")
          .setStyle(ButtonStyle.Secondary)
          .setEmoji("✋")
      ),
    ],
  });

  // Wait 5 seconds, then close unless cancelled
  const collector = channel.createMessageComponentCollector({
    filter: (i) => i.customId === "ticket_cancel_close",
    time: 5000,
    max: 1,
  });

  let cancelled = false;
  collector.on("collect", async (i) => {
    cancelled = true;
    await i.update({
      embeds: [
        new EmbedBuilder()
          .setColor(0xfee75c)
          .setTitle("✋ Zamykanie Anulowane")
          .setDescription("Zamykanie ticketu zostało anulowane.")
          .setTimestamp(),
      ],
      components: [],
    });
  });

  collector.on("end", async () => {
    if (cancelled) return;

    try {
      // Save transcript before deleting
      await saveTranscript(channel, ticketOwnerId, config, guild);

      // Delete the channel
      await channel.delete("Ticket zamknięty");
    } catch (error) {
      console.error("Failed to close ticket", error);
      logError(error, {
        type: "ticket",
        event: "close",
        channelId: channel.id,
        guildId: guild.id,
      });
    }
  });
}

/**
 * Save ticket transcript to the log channel.
 */
async function saveTranscript(channel, ownerId, config, guild) {
  if (!config.logChannelId) return;

  const logChannel = guild.channels.cache.get(config.logChannelId);
  if (!logChannel) return;

  try {
    // Fetch messages (up to 100 most recent)
    const messages = await channel.messages.fetch({ limit: 100 });
    const sorted = [...messages.values()].reverse();

    let transcript = "";
    for (const msg of sorted) {
      const time = msg.createdAt.toISOString();
      const author = msg.author?.tag || "Unknown";
      const content = msg.content || "[brak treści]";
      transcript += `[${time}] ${author}: ${content}\n`;
      if (msg.attachments.size > 0) {
        msg.attachments.forEach((att) => {
          transcript += `  📎 ${att.url}\n`;
        });
      }
    }

    const owner = await guild.members.fetch(ownerId).catch(() => null);
    const ownerName = owner?.user?.tag || `ID: ${ownerId}`;

    const logEmbed = new EmbedBuilder()
      .setColor(0xed4245)
      .setTitle("📋 Ticket Zamknięty")
      .addFields(
        { name: "Kanał", value: channel.name, inline: true },
        { name: "Właściciel", value: ownerName, inline: true },
        { name: "Wiadomości", value: `${sorted.length}`, inline: true },
        {
          name: "Zamknięty przez",
          value: "Moderator/Użytkownik",
          inline: true,
        }
      )
      .setTimestamp();

    const transcriptBuffer = Buffer.from(transcript, "utf-8");

    await logChannel.send({
      embeds: [logEmbed],
      files: [
        {
          attachment: transcriptBuffer,
          name: `transcript-${channel.name}.txt`,
        },
      ],
    });
  } catch (error) {
    console.error("Failed to save transcript", error);
    logError(error, {
      type: "ticket",
      event: "transcript",
      channelId: channel.id,
    });
  }
}

/**
 * Generate a simple ticket number based on timestamp.
 */
function generateTicketNumber() {
  return Date.now().toString(36).slice(-4).toUpperCase();
}

/**
 * Setup the ticket system listeners on the client.
 */
function setupTickets(client) {
  client.on("interactionCreate", async (interaction) => {
    if (!interaction.isButton()) return;

    try {
      switch (interaction.customId) {
        case "ticket_create":
          await createTicket(interaction);
          break;
        case "ticket_close":
          await closeTicket(interaction);
          break;
        // ticket_cancel_close is handled by the collector in closeTicket
        default:
          break;
      }
    } catch (error) {
      console.error("Ticket interaction error", error);
      logError(error, {
        type: "ticket",
        event: "interaction",
        customId: interaction.customId,
        userId: interaction.user?.id,
        guildId: interaction.guildId,
      });
    }
  });
}

module.exports = {
  setupTickets,
  buildTicketPanel,
  loadConfig,
  saveConfig,
};
