const { config, xpToNextLevel } = require("./config");
const { getUser, saveUser } = require("./db");

/**
 * Dodaje XP użytkownikowi, obsługuje level-upy i zwraca info.
 * @returns {{leveledUp:boolean, oldLevel:number, newLevel:number, totalXp:number}}
 */
function addXp(guildId, userId, amount) {
  const u = getUser(guildId, userId);
  const gained = Math.floor(amount * config.globalMultiplier);
  u.xp += gained;

  const oldLevel = u.level;
  // sprawdzamy ile poziomów awansował (możliwe wiele naraz)
  while (u.xp >= cumulativeXpForLevel(u.level + 1)) {
    u.level++;
  }
  saveUser(u);
  return {
    leveledUp: u.level > oldLevel,
    oldLevel,
    newLevel: u.level,
    totalXp: u.xp,
    gained,
  };
}

// XP wymagane SUMARYCZNIE aby osiągnąć dany poziom
function cumulativeXpForLevel(level) {
  let total = 0;
  for (let i = 1; i <= level; i++) total += xpToNextLevel(i);
  return total;
}

// Info o postępie (do komendy /level)
function progress(totalXp, level) {
  const start = cumulativeXpForLevel(level);
  const end = cumulativeXpForLevel(level + 1);
  return {
    xpIntoLevel: totalXp - start,
    xpForNext: end - start,
    xpRemaining: end - totalXp,
  };
}

module.exports = {
  addXp,
  cumulativeXpForLevel,
  progress,
};
