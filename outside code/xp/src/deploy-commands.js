import "dotenv/config";
import { REST, Routes } from "discord.js";
import { readdirSync } from "fs";
import { fileURLToPath, pathToFileURL } from "url";
import path from "path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const commands = [];
const dir = path.join(__dirname, "commands");
for (const file of readdirSync(dir).filter((f) => f.endsWith(".js"))) {
  const mod = await import(pathToFileURL(path.join(dir, file)).href);
  commands.push(mod.default.data.toJSON());
}

const rest = new REST().setToken(process.env.DISCORD_TOKEN);

const route = process.env.GUILD_ID
  ? Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID)
  : Routes.applicationCommands(process.env.CLIENT_ID);

console.log(`Rejestruję ${commands.length} komend...`);
await rest.put(route, { body: commands });
console.log("✅ Gotowe.");
