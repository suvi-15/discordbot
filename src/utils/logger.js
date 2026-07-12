const fs = require("node:fs");
const path = require("node:path");

function ensureLogDir() {
  const logDir = path.join(process.cwd(), "logs");
  if (!fs.existsSync(logDir)) {
    fs.mkdirSync(logDir, { recursive: true });
  }
  return logDir;
}

function logError(error, context = {}) {
  try {
    const logDir = ensureLogDir();
    const logPath = path.join(logDir, "errors.log");
    const payload = {
      timestamp: new Date().toISOString(),
      message: error?.message || String(error),
      stack: error?.stack || null,
      context,
    };

    fs.appendFileSync(logPath, `${JSON.stringify(payload)}\n`);
  } catch (loggingError) {
    console.error("Failed to write error log", loggingError);
  }
}

module.exports = {
  logError,
};
