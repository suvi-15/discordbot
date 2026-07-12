const fs = require("node:fs");
const path = require("node:path");
const { EmbedBuilder } = require("discord.js");

const dataFile = path.join(process.cwd(), "data", "commands.json");
let cachedConfig = null;
let cachedMtime = 0;
let watcherStarted = false;

function defaultConfig() {
  return { commands: {} };
}

function ensureWatcher() {
  if (watcherStarted) return;
  watcherStarted = true;

  try {
    fs.watchFile(
      dataFile,
      { interval: 1000 },
      (current, previous) => {
        if (current.mtimeMs !== previous.mtimeMs) {
          cachedConfig = null;
          cachedMtime = 0;
        }
      }
    );
  } catch (error) {
    // Ignore watcher errors; we can still read on demand.
  }
}

function loadConfig() {
  ensureWatcher();
  try {
    const stat = fs.statSync(dataFile);
    if (cachedConfig && stat.mtimeMs <= cachedMtime) {
      return cachedConfig;
    }

    const raw = fs.readFileSync(dataFile, "utf8");
    const parsed = JSON.parse(raw);
    cachedConfig = parsed;
    cachedMtime = stat.mtimeMs;
    return parsed;
  } catch (error) {
    return cachedConfig || defaultConfig();
  }
}

function getCommandConfig(name) {
  const config = loadConfig();
  return config.commands?.[name] || { text: "", embeds: [] };
}

function applyTemplate(text, values) {
  if (!text) return "";
  return text.replace(/\{([^}]+)\}/g, (match, key) => {
    return values[key] ?? match;
  });
}

function buildEmbeds(embedTemplates, values) {
  if (!embedTemplates?.length) return [];

  return embedTemplates
    .filter((embed) => embed && typeof embed === "object")
    .map((embed) => {
       const builder = new EmbedBuilder();

       const title = applyTemplate(embed.title || "", values);
       const description = applyTemplate(embed.description || "", values);
       const url = applyTemplate(embed.url || "", values);
       const image = applyTemplate(embed.image || "", values);
       const thumbnail = applyTemplate(embed.thumbnail || "", values);
       const footerText = applyTemplate(embed.footerText || "", values);
       const footerIconUrl = applyTemplate(embed.footerIconUrl || "", values);
       const authorName = applyTemplate(embed.authorName || "", values);
       const authorIconUrl = applyTemplate(embed.authorIconUrl || "", values);

       if (title) builder.setTitle(title);
       if (description) builder.setDescription(description);
       if (url) builder.setURL(url);
       if (image) builder.setImage(image);
       if (thumbnail) builder.setThumbnail(thumbnail);

       if (Number.isFinite(embed.color)) {
         builder.setColor(embed.color);
       }

       if (footerText) {
         builder.setFooter({
           text: footerText,
           iconURL: footerIconUrl || undefined,
         });
       }

       if (authorName) {
         builder.setAuthor({
           name: authorName,
           iconURL: authorIconUrl || undefined,
         });
       }

       if (Array.isArray(embed.fields)) {
         const fields = embed.fields
           .filter((field) => field?.name && field?.value)
           .map((field) => ({
             name: applyTemplate(field.name, values),
             value: applyTemplate(field.value, values),
             inline: Boolean(field.inline),
           }));
         if (fields.length) {
           builder.addFields(fields);
         }
       }

       return builder;
     });
}

function buildReply(name, values) {
  const config = getCommandConfig(name);
  const contentRaw = applyTemplate(config.text ?? "", values);
  const contentTrimmed = contentRaw?.trim();
  const embeds = buildEmbeds(config.embeds, values);

  let content = contentTrimmed ? contentRaw : undefined;
  if (!content && (!embeds || embeds.length === 0)) {
    content = "No response configured.";
  }

  return {
    content,
    embeds: embeds.length ? embeds : undefined,
  };
}

module.exports = {
  getCommandConfig,
  applyTemplate,
  buildEmbeds,
  buildReply,
};
