const state = {
  data: {
    commands: {},
  },
  currentCommand: null,
  initial: {
    commands: {},
  },
};

const elements = {
  commandList: document.getElementById("commandList"),
  commandFilter: document.getElementById("commandFilter"),
  addCommand: document.getElementById("addCommand"),
  deleteCommand: document.getElementById("deleteCommand"),
  commandTitle: document.getElementById("commandTitle"),
  commandText: document.getElementById("commandText"),
  resetMessage: document.getElementById("resetMessage"),
  embedList: document.getElementById("embedList"),
  addEmbed: document.getElementById("addEmbed"),
  rawJson: document.getElementById("rawJson"),
  previewMessage: document.getElementById("previewMessage"),
  previewEmbeds: document.getElementById("previewEmbeds"),
  saveButton: document.getElementById("saveButton"),
};

const colorPalette = [
  0x5865f2,
  0x1db954,
  0x2ad36f,
  0xf2696b,
  0xf2a93b,
  0x3498db,
  0x9b59b6,
  0x95a5a6,
  0xffffff,
  0x000000,
];

async function fetchData() {
  const response = await fetch("/api/config");
  if (!response.ok) {
    throw new Error("Failed to fetch data");
  }
  return response.json();
}

async function saveData(payload) {
  const response = await fetch("/api/config", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error("Failed to save data");
  }
}

function getCommandNames() {
  return Object.keys(state.data.commands || {});
}

function ensureCommand(name) {
  if (!state.data.commands[name]) {
    state.data.commands[name] = {
      text: "",
      embeds: [],
    };
  }
}

function selectCommand(name) {
  state.currentCommand = name;
  render();
}

function buildCommandItem(name) {
  const button = document.createElement("button");
  button.className = "command-item";
  if (name === state.currentCommand) {
    button.classList.add("active");
  }
  button.innerHTML = `<strong>${name}</strong><small>Command</small>`;
  button.addEventListener("click", () => selectCommand(name));
  return button;
}

function buildEmbedEditor(embed, index) {
  const container = document.createElement("div");
  container.className = "embed-card";

  const header = document.createElement("div");
  header.className = "card-header";
  const title = document.createElement("strong");
  title.textContent = `Embed ${index + 1}`;
  const remove = document.createElement("button");
  remove.className = "danger";
  remove.textContent = "Remove";
  remove.addEventListener("click", () => {
    const command = state.data.commands[state.currentCommand];
    command.embeds.splice(index, 1);
    render();
  });
  header.append(title, remove);

  const grid = document.createElement("div");
  grid.className = "embed-grid";

  const titleInput = createInput("Title", embed.title || "", (value) => {
    embed.title = value;
    syncRawJson();
  });
  const descInput = createTextarea(
    "Description",
    embed.description || "",
    (value) => {
      embed.description = value;
      syncRawJson();
    }
  );
  const colorInput = createHexInput("Color", embed.color ?? 0, (value) => {
    embed.color = value;
    syncRawJson();
  });
  const palette = buildColorPalette(embed, colorInput);
  const urlInput = createInput("URL", embed.url || "", (value) => {
    embed.url = value;
    syncRawJson();
  });
  const imageInput = createInput("Image URL", embed.image || "", (value) => {
    embed.image = value;
    syncRawJson();
  });
  const thumbInput = createInput(
    "Thumbnail URL",
    embed.thumbnail || "",
    (value) => {
      embed.thumbnail = value;
      syncRawJson();
    }
  );
  const footerText = createInput(
    "Footer Text",
    embed.footerText || "",
    (value) => {
      embed.footerText = value;
      syncRawJson();
    }
  );
  const footerIcon = createInput(
    "Footer Icon URL",
    embed.footerIconUrl || "",
    (value) => {
      embed.footerIconUrl = value;
      syncRawJson();
    }
  );
  const authorName = createInput(
    "Author Name",
    embed.authorName || "",
    (value) => {
      embed.authorName = value;
      syncRawJson();
    }
  );
  const authorIcon = createInput(
    "Author Icon URL",
    embed.authorIconUrl || "",
    (value) => {
      embed.authorIconUrl = value;
      syncRawJson();
    }
  );

  grid.append(
    titleInput,
    colorInput,
    palette,
    urlInput,
    imageInput,
    thumbInput,
    footerText,
    footerIcon,
    authorName,
    authorIcon
  );

  const fieldSection = document.createElement("div");
  fieldSection.className = "card";
  const fieldHeader = document.createElement("div");
  fieldHeader.className = "card-header";
  const fieldTitle = document.createElement("strong");
  fieldTitle.textContent = "Fields";
  const addField = document.createElement("button");
  addField.className = "ghost";
  addField.textContent = "Add field";
  addField.addEventListener("click", () => {
    embed.fields = embed.fields || [];
    embed.fields.push({ name: "", value: "", inline: false });
    render();
  });
  fieldHeader.append(fieldTitle, addField);

  const fieldList = document.createElement("div");
  fieldList.className = "list";
  (embed.fields || []).forEach((field, fieldIndex) => {
    const row = document.createElement("div");
    row.className = "field-row";
    const fieldName = createInput("Name", field.name || "", (value) => {
      field.name = value;
      syncRawJson();
    });
    const fieldValue = createInput("Value", field.value || "", (value) => {
      field.value = value;
      syncRawJson();
    });
    const inlineToggle = document.createElement("input");
    inlineToggle.type = "checkbox";
    inlineToggle.checked = Boolean(field.inline);
    inlineToggle.addEventListener("change", (event) => {
      field.inline = event.target.checked;
      syncRawJson();
    });
    const removeField = document.createElement("button");
    removeField.className = "danger";
    removeField.textContent = "Remove";
    removeField.addEventListener("click", () => {
      embed.fields.splice(fieldIndex, 1);
      render();
    });
    row.append(fieldName, fieldValue, inlineToggle, removeField);
    fieldList.appendChild(row);
  });

  fieldSection.append(fieldHeader, fieldList);
  container.append(header, descInput, grid, fieldSection);
  return container;
}

function buildColorPalette(embed, colorInput) {
  const wrapper = document.createElement("div");
  const label = document.createElement("label");
  label.textContent = "Palette";
  const palette = document.createElement("div");
  palette.className = "color-palette";

  colorPalette.forEach((color) => {
    const swatch = document.createElement("button");
    swatch.className = "color-swatch";
    swatch.type = "button";
    swatch.style.backgroundColor = `#${color.toString(16).padStart(6, "0")}`;
    swatch.title = `#${color.toString(16).padStart(6, "0")}`;
    swatch.addEventListener("click", () => {
      embed.color = color;
      colorInput.querySelector("input").value = toHexColor(color);
      syncRawJson();
    });
    palette.appendChild(swatch);
  });

  wrapper.append(label, palette);
  return wrapper;
}

function createInput(labelText, value, onChange) {
  const wrapper = document.createElement("div");
  const label = document.createElement("label");
  label.textContent = labelText;
  const input = document.createElement("input");
  input.value = value;
  input.addEventListener("input", (event) => onChange(event.target.value));
  wrapper.append(label, input);
  return wrapper;
}

function createTextarea(labelText, value, onChange) {
  const wrapper = document.createElement("div");
  const label = document.createElement("label");
  label.textContent = labelText;
  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.addEventListener("input", (event) => onChange(event.target.value));
  wrapper.append(label, textarea);
  return wrapper;
}

function createHexInput(labelText, value, onChange) {
  const wrapper = document.createElement("div");
  const label = document.createElement("label");
  label.textContent = labelText;
  const input = document.createElement("input");
  input.type = "text";
  input.inputMode = "text";
  input.placeholder = "#RRGGBB";
  input.value = toHexColor(value);
  input.addEventListener("input", (event) => {
    const parsed = parseHexColor(event.target.value);
    if (parsed !== null) {
      onChange(parsed);
    }
  });
  wrapper.append(label, input);
  return wrapper;
}

function toHexColor(value) {
  const number = Number(value || 0);
  return `#${number.toString(16).padStart(6, "0")}`;
}

function parseHexColor(value) {
  if (!value) return null;
  const trimmed = value.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(trimmed)) return null;
  return parseInt(trimmed, 16);
}

function syncRawJson() {
  elements.rawJson.value = JSON.stringify(state.data, null, 2);
  renderPreview();
}

function renderCommandList() {
  elements.commandList.innerHTML = "";
  const filter = elements.commandFilter.value.trim().toLowerCase();
  getCommandNames()
    .filter((name) => name.toLowerCase().includes(filter))
    .forEach((name) => {
      elements.commandList.appendChild(buildCommandItem(name));
    });
}

function renderEditor() {
  const commandName = state.currentCommand || getCommandNames()[0];
  if (!commandName) return;
  ensureCommand(commandName);
  state.currentCommand = commandName;

  const command = state.data.commands[commandName];
  elements.commandTitle.textContent = commandName;
  elements.commandText.value = command.text || "";
  const initialText = state.initial.commands?.[commandName]?.text ?? "";
  elements.resetMessage.disabled = command.text === initialText;
  elements.embedList.innerHTML = "";

  (command.embeds || []).forEach((embed, index) => {
    elements.embedList.appendChild(buildEmbedEditor(embed, index));
  });
}

function getPreviewContext() {
  return {
    "user.tag": "User#0001",
    "user.id": "1234567890",
    "user.name": "User",
    "user.mention": "@User",
    "user.createdAt": "2024-01-01",
    "user.joinedAt": "2024-01-10",
    "guild.name": "Example Server",
    "guild.id": "9876543210",
    "guild.memberCount": "42",
    "guild.createdAt": "2023-05-12",
    "guild.owner": "Owner#0001",
    "channel.name": "general",
    "channel.id": "123123",
    prefix: "!",
    latency: "52",
    apiLatency: "84",
    displayName: "User",
    activities: "- Playing: Example Game",
    "avatar.url": "https://cdn.discordapp.com/embed/avatars/0.png",
    "spotify.track": "Example Track",
    "spotify.artist": "Example Artist",
    "spotify.album": "Example Album",
    "spotify.image": "attachment://spotify.png",
    "remind.time": "10m",
    "remind.message": "Example reminder",
  };
}

function replaceVariables(text, values) {
  if (!text) return "";
  return text.replace(/\{([^}]+)\}/g, (match, key) => {
    return values[key] ?? match;
  });
}

function renderPreview() {
  const command = state.data.commands[state.currentCommand];
  if (!command) return;

  const values = getPreviewContext();
  elements.previewMessage.textContent = replaceVariables(
    command.text || "",
    values
  );
  elements.previewEmbeds.innerHTML = "";

  (command.embeds || []).forEach((embed) => {
    const card = document.createElement("div");
    card.className = "embed-preview";
    if (embed.color) {
      card.style.borderLeftColor = `#${Number(embed.color)
        .toString(16)
        .padStart(6, "0")}`;
    }
    const title = document.createElement("h4");
    title.textContent = replaceVariables(embed.title || "", values);
    const desc = document.createElement("p");
    desc.textContent = replaceVariables(embed.description || "", values);
    card.append(title, desc);
    elements.previewEmbeds.appendChild(card);
  });
}

function applyRawJson() {
  try {
    const parsed = JSON.parse(elements.rawJson.value);
    state.data = parsed;
    if (!state.data.commands) state.data.commands = {};
    render();
  } catch (error) {
    alert("Invalid JSON");
  }
}

function render() {
  renderCommandList();
  renderEditor();
  syncRawJson();
}

async function init() {
  const data = await fetchData();
  state.data = data;
  state.initial = JSON.parse(JSON.stringify(data));
  if (!state.data.commands) state.data.commands = {};
  state.currentCommand = getCommandNames()[0] || null;
  render();
}

elements.commandFilter.addEventListener("input", renderCommandList);
elements.commandText.addEventListener("input", (event) => {
  const command = state.data.commands[state.currentCommand];
  command.text = event.target.value;
  syncRawJson();
});

elements.resetMessage.addEventListener("click", () => {
  const name = state.currentCommand;
  if (!name) return;
  const initialText = state.initial.commands?.[name]?.text ?? "";
  state.data.commands[name].text = initialText;
  elements.commandText.value = initialText;
  syncRawJson();
  render();
});

elements.addCommand.addEventListener("click", () => {
  const name = prompt("New command name?");
  if (!name) return;
  if (state.data.commands[name]) {
    alert("Command already exists");
    return;
  }
  state.data.commands[name] = { text: "", embeds: [] };
  selectCommand(name);
});

elements.deleteCommand.addEventListener("click", () => {
  if (!state.currentCommand) return;
  if (!confirm("Delete this command?")) return;
  delete state.data.commands[state.currentCommand];
  state.currentCommand = getCommandNames()[0] || null;
  render();
});

elements.addEmbed.addEventListener("click", () => {
  const command = state.data.commands[state.currentCommand];
  command.embeds = command.embeds || [];
  command.embeds.push({
    title: "",
    description: "",
    color: 0,
    url: "",
    image: "",
    thumbnail: "",
    footerText: "",
    footerIconUrl: "",
    authorName: "",
    authorIconUrl: "",
    fields: [],
  });
  render();
});

elements.saveButton.addEventListener("click", async () => {
  try {
    await saveData(state.data);
    alert("Saved!");
  } catch (error) {
    alert("Save failed");
  }
});

elements.rawJson.addEventListener("change", applyRawJson);

init().catch(() => {
  alert("Failed to load data.");
});
