const { config } = require("./config");

/**
 * Przyznaje rangi za poziomy wg config.levelRoles.
 * Jeśli stackRoles=false — usuwa stare role poziomowe i nadaje tylko najwyższą zdobytą.
 */
async function applyLevelRoles(member, level) {
  const entries = Object.entries(config.levelRoles)
    .map(([lvl, id]) => ({ lvl: Number(lvl), id }))
    .filter((e) => e.id && !e.id.startsWith("ID_ROLI_"))
    .sort((a, b) => a.lvl - b.lvl);

  if (entries.length === 0) return;

  const earned = entries.filter((e) => level >= e.lvl);
  if (earned.length === 0) return;

  try {
    if (config.stackRoles) {
      for (const e of earned) {
        if (!member.roles.cache.has(e.id)) await member.roles.add(e.id).catch(() => {});
      }
    } else {
      const highest = earned[earned.length - 1];
      // usuń pozostałe role poziomowe
      for (const e of entries) {
        if (e.id !== highest.id && member.roles.cache.has(e.id)) {
          await member.roles.remove(e.id).catch(() => {});
        }
      }
      if (!member.roles.cache.has(highest.id)) {
        await member.roles.add(highest.id).catch(() => {});
      }
    }
  } catch (err) {
    console.warn("Nie udało się ustawić rang:", err?.message);
  }
}

module.exports = {
  applyLevelRoles,
};
