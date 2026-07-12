const fs = require("node:fs");
const path = require("node:path");
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} = require("discord.js");

const CATEGORY_ORDER = [
  { key: "utilities", label: "Narzędzia", emoji: "🛠️" },
  { key: "moderation", label: "Moderacja", emoji: "🛡️" },
  { key: "music", label: "Muzyka", emoji: "🎵" },
  { key: "xp", label: "XP", emoji: "⭐" },
];

const HELP_TEXT_PATH = path.join(process.cwd(), "data", "help-text.json");

function loadHelpText() {
  try {
    const raw = fs.readFileSync(HELP_TEXT_PATH, "utf8");
    return JSON.parse(raw);
  } catch (error) {
    return {
      title: "Pomoc",
      description: "Wybierz kategorię poniżej, aby przełączyć widok i zobaczyć dostępne komendy w tej sekcji.",
      emptySlash: "Brak komend slash w tej kategorii.",
      totalLabel: "{count} komend",
      footer: "Przełączanie kategorii działa tylko dla osoby, która wywołała helpa.",
      categoryButtons: {},
      commandTexts: {},
    };
  }
}

function collectCommandFiles(baseDir) {
  if (!fs.existsSync(baseDir)) {
    return [];
  }

  const files = [];
  for (const entry of fs.readdirSync(baseDir, { withFileTypes: true })) {
    const fullPath = path.join(baseDir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectCommandFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith(".js")) {
      files.push(fullPath);
    }
  }

  return files;
}

function describeOptionSummary(options) {
  const topLevel = (options || []).filter((option) => option.type === 1 || option.type === 2);
  if (!topLevel.length) {
    return "";
  }

  return topLevel
    .map((option) => (option.required ? `<${option.name}>` : `[${option.name}]`))
    .join(" ");
}

function loadHelpEntries(prefix) {
  const text = loadHelpText();
  const rootDir = path.join(process.cwd(), "src", "commands");
  const slashDir = path.join(rootDir, "slash");
  const categories = new Map();

  const commandOverrides = text.commandTexts || {};

  function getOverride(categoryKey, usage) {
    return commandOverrides?.[categoryKey]?.[usage] || "";
  }

  for (const category of CATEGORY_ORDER) {
    categories.set(category.key, {
      ...category,
      slash: [],
    });
  }

  for (const file of collectCommandFiles(slashDir)) {
    const command = require(file);
    const data = command?.data?.toJSON ? command.data.toJSON() : command?.data;
    if (!data?.name) continue;

    const categoryKey = path.basename(path.dirname(file));
    if (!categories.has(categoryKey)) continue;

    const target = categories.get(categoryKey);
    const usage = `/${data.name}`;
    const optionSummary = describeOptionSummary(data.options || []);

    target.slash.push({
      usage,
      description:
        getOverride(categoryKey, usage) ||
        data.description ||
        command?.description ||
        optionSummary ||
        "",
    });
  }

  return Array.from(categories.values())
    .filter((category) => category.slash.length)
    .sort((left, right) => {
      const leftIndex = CATEGORY_ORDER.findIndex((category) => category.key === left.key);
      const rightIndex = CATEGORY_ORDER.findIndex((category) => category.key === right.key);

      if (leftIndex === -1 && rightIndex === -1) {
        return left.label.localeCompare(right.label);
      }

      if (leftIndex === -1) return 1;
      if (rightIndex === -1) return -1;
      return leftIndex - rightIndex;
    });
}

function formatEntries(entries, emptyText) {
  if (!entries.length) {
    return emptyText;
  }

  return entries
    .map((entry) => {
      const suffix = entry.aliases ? ` (${entry.aliases})` : "";
      const description = entry.description ? ` — ${entry.description}` : "";
      return `• ${entry.usage}${suffix}${description}`;
    })
    .join("\n");
}

function buildHelpState(prefix) {
  const categories = loadHelpEntries(prefix);

  return {
    prefix,
    categories,
    activeCategory: categories[0]?.key || null,
  };
}

function buildHelpEmbed(state, categoryKey) {
  const text = loadHelpText();
  const category = state.categories.find((entry) => entry.key === categoryKey) || state.categories[0];

  if (!category) {
    return new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle("Pomoc")
      .setDescription("Brak komend do wyświetlenia.");
  }

  const totalCommands = category.slash.length;
  const commandList = formatEntries(category.slash, text.emptySlash || "Brak komend slash w tej kategorii.");
  const totalText = (text.totalLabel || "{count} komend").replace("{count}", String(totalCommands));
  const descriptionLines = [
    text.description || "Wybierz kategorię poniżej, aby przełączyć widok i zobaczyć dostępne komendy w tej sekcji.",
    `Slash (${category.slash.length})`,
    commandList,
    totalText,
  ].filter(Boolean);

  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(`${category.emoji} ${text.title || "Pomoc"} • ${category.label}`)
    .setDescription(descriptionLines.join("\n\n"))
    .setFooter({
      text: text.footer || "Przełączanie kategorii działa tylko dla osoby, która wywołała helpa.",
    });
}

function buildHelpComponents(state, activeCategoryKey) {
  const text = loadHelpText();
  const buttons = state.categories.map((category) =>
    new ButtonBuilder()
      .setCustomId(`help:category:${category.key}`)
      .setLabel(text.categoryButtons?.[category.key] || category.label)
      .setEmoji(category.emoji)
      .setStyle(category.key === activeCategoryKey ? ButtonStyle.Primary : ButtonStyle.Secondary)
  );

  const rows = [];
  for (let index = 0; index < buttons.length; index += 5) {
    rows.push(new ActionRowBuilder().addComponents(buttons.slice(index, index + 5)));
  }

  return rows;
}

function buildHelpPayload(state, activeCategoryKey) {
  const categoryKey = activeCategoryKey || state.activeCategory;
  return {
    embeds: [buildHelpEmbed(state, categoryKey)],
    components: buildHelpComponents(state, categoryKey),
  };
}

function attachHelpCollector(message, state, userId) {
  let activeCategory = state.activeCategory;

  const collector = message.createMessageComponentCollector({
    filter: (interaction) => {
      if (!interaction.customId.startsWith("help:category:")) {
        return false;
      }

      if (interaction.user.id === userId) {
        return true;
      }

      interaction.reply({
        content: "Tylko osoba, która wywołała pomoc, może przełączać kategorie.",
        ephemeral: true,
      }).catch(() => {});
      return false;
    },
    time: 5 * 60 * 1000,
  });

  collector.on("collect", async (interaction) => {
    activeCategory = interaction.customId.split(":").pop();
    const payload = buildHelpPayload(state, activeCategory);
    await interaction.update(payload).catch(() => {});
  });

  collector.on("end", async () => {
    const rows = buildHelpComponents(state, activeCategory).map((row) => {
      const disabledComponents = row.components.map((component) => component.setDisabled(true));
      return new ActionRowBuilder().addComponents(disabledComponents);
    });

    await message.edit({ components: rows }).catch(() => {});
  });

  return collector;
}

module.exports = {
  buildHelpState,
  buildHelpPayload,
  attachHelpCollector,
};