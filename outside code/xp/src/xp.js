import { config, xpToNextLevel } from "../config.js";
import { getUser, saveUser } from "./db.js";

/**
 * Dodaje XP użytkownikowi, obsługuje level-upy i zwraca info.
 * @returns {{leveledUp:boolean, oldLevel:number, newLevel:number, totalXp:number}}
 */
export function addXp(guildId, userId, amount) {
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
export function cumulativeXpForLevel(level) {
  let total = 0;
  for (let i = 1; i <= level; i++) total += xpToNextLevel(i);
  return total;
}

// Info o postępie (do komendy /level)
export function progress(totalXp, level) {
  const start = cumulativeXpForLevel(level);
  const end = cumulativeXpForLevel(level + 1);
  return {
    xpIntoLevel: totalXp - start,
    xpForNext: end - start,
    xpRemaining: end - totalXp,
  };
}
