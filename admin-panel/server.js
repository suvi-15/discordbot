const express = require("express");
const fs = require("node:fs");
const path = require("node:path");

const app = express();
const PORT = process.env.ADMIN_PORT || 3000;

const dataFile =
  process.env.ADMIN_DATA_FILE ||
  path.join(__dirname, "..", "data", "commands.json");
const dataDir = path.dirname(dataFile);

function ensureDataFile() {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  if (!fs.existsSync(dataFile)) {
    fs.writeFileSync(dataFile, JSON.stringify(getDefaultData(), null, 2));
  }
}

function getDefaultData() {
  return {
    commands: {
      help: {
        text: "Utilities: help, ping, avatar, spotify, activity, userinfo, serverinfo, remind.",
        embeds: [],
      },
      ping: {
        text: "Pong! Latency: {latency}ms. API: {apiLatency}ms.",
        embeds: [],
      },
      avatar: {
        text: "{user.tag} avatar: {avatar.url}",
        embeds: [],
      },
      spotify: {
        text: "{displayName} is listening to {spotify.track} by {spotify.artist}.",
        embeds: [
          {
            title: "{spotify.track}",
            description: "{spotify.artist} — {spotify.album}",
            color: 1947988,
            image: "{spotify.image}",
          },
        ],
      },
      activity: {
        text: "{displayName} activities:\n{activities}",
        embeds: [],
      },
      userinfo: {
        text: "Tag: {user.tag}\nID: {user.id}\nCreated: {user.createdAt}\nJoined: {user.joinedAt}",
        embeds: [],
      },
      serverinfo: {
        text: "Name: {guild.name}\nID: {guild.id}\nMembers: {guild.memberCount}\nCreated: {guild.createdAt}\nOwner: {guild.owner}",
        embeds: [],
      },
      remind: {
        text: "Reminder set for {remind.time} from now.",
        embeds: [],
      },
    },
  };
}

function readData() {
  ensureDataFile();
  const raw = fs.readFileSync(dataFile, "utf8");
  return JSON.parse(raw);
}

function writeData(payload) {
  ensureDataFile();
  fs.writeFileSync(dataFile, JSON.stringify(payload, null, 2));
}

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/config", (req, res) => {
  try {
    const data = readData();
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: "Failed to read data." });
  }
});

app.post("/api/config", (req, res) => {
  try {
    writeData(req.body);
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: "Failed to write data." });
  }
});

app.listen(PORT, () => {
  console.log(`Admin panel running on http://localhost:${PORT}`);
});
