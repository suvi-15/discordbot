const fs = require("node:fs");
const https = require("node:https");
const os = require("node:os");
const path = require("node:path");
const { createCanvas, loadImage, GlobalFonts } = require("@napi-rs/canvas");

const NUNITO_FAMILY = "Nunito";
const NUNITO_TTF_URL =
  "https://github.com/google/fonts/raw/main/ofl/nunito/Nunito%5Bwght%5D.ttf";
let nunitoReady = false;

async function fetchBuffer(url) {
  if (typeof fetch === "function") {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch image: ${response.status}`);
    }
    return Buffer.from(await response.arrayBuffer());
  }

  return new Promise((resolve, reject) => {
    https
      .get(url, (res) => {
        if (res.statusCode !== 200) {
          reject(new Error(`Failed to fetch image: ${res.statusCode}`));
          res.resume();
          return;
        }

        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => resolve(Buffer.concat(chunks)));
      })
      .on("error", reject);
  });
}

async function ensureNunitoFonts() {
  if (nunitoReady) return;
  const fontDir = path.join(os.tmpdir(), "discord-bot-fonts");
  fs.mkdirSync(fontDir, { recursive: true });

  const fontPath = path.join(fontDir, "Nunito[wght].ttf");
  if (!fs.existsSync(fontPath)) {
    const buffer = await fetchBuffer(NUNITO_TTF_URL);
    fs.writeFileSync(fontPath, buffer);
  }

  GlobalFonts.registerFromPath(fontPath, NUNITO_FAMILY);

  nunitoReady = true;
}

function getSpotifyImageUrl(assets) {
  if (!assets?.largeImage) return null;

  const imageId = assets.largeImage.replace("spotify:", "");
  if (!imageId) return null;

  return `https://i.scdn.co/image/${imageId}`;
}

function truncateText(text, maxLength) {
  if (!text) return "";
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength - 3)}...`;
}

function formatTime(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

async function buildSpotifyCard(activity) {
  const width = 900;
  const height = 320;

  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  await ensureNunitoFonts();

  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, "#050505");
  gradient.addColorStop(1, "#0b3d1c");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
  ctx.fillRect(24, 24, width - 48, height - 48);

  const artUrl = getSpotifyImageUrl(activity.assets);
  let artImage = null;
  if (artUrl) {
    const artBuffer = await fetchBuffer(artUrl);
    artImage = await loadImage(artBuffer);
  }

  const artSize = 220;
  const artX = 48;
  const artY = 50;

  if (artImage) {
    ctx.drawImage(artImage, artX, artY, artSize, artSize);
  } else {
    ctx.fillStyle = "#111";
    ctx.fillRect(artX, artY, artSize, artSize);
  }

  ctx.fillStyle = "#e6f7ee";
  ctx.font = `700 28px ${NUNITO_FAMILY}`;
  ctx.fillText("SPOTIFY", 300, 78);

  const title = truncateText(activity.details || "Unknown track", 36);
  const artist = truncateText(activity.state || "Unknown artist", 40);
  const album = truncateText(activity.assets?.largeText || "Unknown album", 40);

  ctx.fillStyle = "#ffffff";
  ctx.font = `700 32px ${NUNITO_FAMILY}`;
  ctx.fillText(title, 300, 130);

  ctx.fillStyle = "#bfead1";
  ctx.font = `600 24px ${NUNITO_FAMILY}`;
  ctx.fillText(artist, 300, 170);

  ctx.fillStyle = "#8dd8b0";
  ctx.font = `400 20px ${NUNITO_FAMILY}`;
  ctx.fillText(album, 300, 205);

  const startRaw = activity.timestamps?.start ?? null;
  const endRaw = activity.timestamps?.end ?? null;
  const start = startRaw instanceof Date ? startRaw.getTime() : startRaw;
  const end = endRaw instanceof Date ? endRaw.getTime() : endRaw;
  if (start && end && end > start) {
    const now = Date.now();
    const progress = Math.min(1, Math.max(0, (now - start) / (end - start)));

    const barX = 300;
    const barY = 235;
    const barWidth = 520;
    const barHeight = 10;

    ctx.fillStyle = "#1e2a22";
    ctx.fillRect(barX, barY, barWidth, barHeight);

    ctx.fillStyle = "#1db954";
    ctx.fillRect(barX, barY, barWidth * progress, barHeight);

    ctx.fillStyle = "#d8f7e6";
    ctx.font = `400 16px ${NUNITO_FAMILY}`;
    ctx.fillText(formatTime(now - start), barX, barY + 30);
    ctx.fillText(formatTime(end - start), barX + barWidth - 50, barY + 30);
  }

  return canvas.toBuffer("image/png");
}

module.exports = {
  buildSpotifyCard,
};
